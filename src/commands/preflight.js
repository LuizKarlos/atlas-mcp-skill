import { spawnSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { delimiter, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PKG_VERSION } from '../version.js';

const AST_SCRIPT = fileURLToPath(new URL('../../scripts/preflight_ast.py', import.meta.url));
const DEFAULT_COLLECT_TIMEOUT = 30;
const DEFAULT_RUN_TIMEOUT = 60;

function emit(report, asJson) {
  if (asJson) {
    console.log(JSON.stringify(report));
    return;
  }
  console.log(`preflight ${report.code} (${report.target})`);
  for (const item of report.findings) {
    const loc = item.file ? ` ${item.file}${item.line ? `:${item.line}` : ''}` : '';
    console.log(`${item.stage}: ${item.code}${loc} - ${item.message}`);
  }
}

function finish(code, exitCode, asJson, startedAt, target, stages, findings) {
  const report = {
    ok: code === 'PREFLIGHT_OK',
    code,
    version: PKG_VERSION,
    target,
    duration_ms: Date.now() - startedAt,
    stages,
    findings,
  };
  emit(report, asJson);
  process.exitCode = exitCode;
  return report;
}

function precondition(message, asJson, startedAt, target, stages) {
  const finding = { stage: 'ast', code: 'PRECONDITION', file: '', line: 0, message };
  if (!asJson) console.error(message);
  return finish('PREFLIGHT_ERROR', 2, asJson, startedAt, target, stages, [finding]);
}

function tail(text, limit = 400) {
  const cleaned = (text || '').trim();
  return cleaned.length > limit ? cleaned.slice(-limit) : cleaned;
}

export async function run({ positionals = [], flags = {} } = {}) {
  const startedAt = Date.now();
  const asJson = Boolean(flags.json);
  const target = resolve(positionals[0] || '.');
  const stages = { ast: 'skipped', collect: 'skipped', run: 'skipped' };
  const findings = [];

  let timeout = null;
  if (flags.timeout !== undefined) {
    if (!/^[1-9]\d*$/.test(String(flags.timeout))) {
      return precondition('Invalid --timeout: expected positive integer seconds', asJson, startedAt, target, stages);
    }
    timeout = Number(flags.timeout);
  }

  if (!existsSync(target) || !statSync(target).isDirectory()) {
    return precondition(`target_dir not found or not a directory: ${target}`, asJson, startedAt, target, stages);
  }

  const env = { ...process.env, PYTHONDONTWRITEBYTECODE: '1' };
  const pythonPath = [target];
  if (existsSync(join(target, 'src'))) pythonPath.push(join(target, 'src'));
  env.PYTHONPATH = pythonPath.join(delimiter);

  const astRun = spawnSync('python3', [AST_SCRIPT, target], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (astRun.error || astRun.status !== 0) {
    return precondition(`python3 preflight AST failed: ${astRun.error?.message || tail(astRun.stderr)}`,
      asJson, startedAt, target, stages);
  }
  let astReport;
  try {
    astReport = JSON.parse(astRun.stdout);
  } catch {
    return precondition('python3 preflight AST returned invalid JSON', asJson, startedAt, target, stages);
  }
  for (const item of astReport.findings || []) findings.push(item);
  stages.ast = findings.length ? 'fail' : 'pass';
  if (stages.ast === 'fail') {
    return finish('PREFLIGHT_FAIL', 1, asJson, startedAt, target, stages, findings);
  }

  if (flags['no-pytest']) {
    return finish('PREFLIGHT_OK', 0, asJson, startedAt, target, stages, findings);
  }

  const versionRun = spawnSync('python3', ['-m', 'pytest', '--version'], {
    cwd: target, env, encoding: 'utf8', timeout: 10000,
  });
  if (versionRun.error || versionRun.status !== 0) {
    return precondition(`pytest unavailable: ${versionRun.error?.message || tail(versionRun.stderr || versionRun.stdout)}`,
      asJson, startedAt, target, stages);
  }

  const collectTimeoutMs = (timeout ?? DEFAULT_COLLECT_TIMEOUT) * 1000;
  const collect = spawnSync('python3', ['-m', 'pytest', '--collect-only', '-q'], {
    cwd: target, env, encoding: 'utf8', timeout: collectTimeoutMs, maxBuffer: 16 * 1024 * 1024,
  });
  if (collect.error?.code === 'ETIMEDOUT') {
    findings.push({ stage: 'collect', code: 'PYTEST_TIMEOUT', file: '', line: 0,
      message: `pytest collection timed out after ${collectTimeoutMs / 1000}s` });
    stages.collect = 'fail';
    return finish('PREFLIGHT_FAIL', 1, asJson, startedAt, target, stages, findings);
  }
  if (collect.status !== 0) {
    findings.push({ stage: 'collect', code: 'PYTEST_COLLECTION_ERROR', file: '', line: 0,
      message: tail(`${collect.stdout || ''}\n${collect.stderr || ''}`) || 'pytest collection failed' });
    stages.collect = 'fail';
    return finish('PREFLIGHT_FAIL', 1, asJson, startedAt, target, stages, findings);
  }
  stages.collect = 'pass';

  const runTimeoutMs = (timeout ?? DEFAULT_RUN_TIMEOUT) * 1000;
  const executed = spawnSync('python3', ['-m', 'pytest', '-q', '--tb=short'], {
    cwd: target, env, encoding: 'utf8', timeout: runTimeoutMs, maxBuffer: 16 * 1024 * 1024,
  });
  if (executed.error?.code === 'ETIMEDOUT') {
    findings.push({ stage: 'run', code: 'PYTEST_TIMEOUT', file: '', line: 0,
      message: `pytest execution timed out after ${runTimeoutMs / 1000}s` });
    stages.run = 'fail';
    return finish('PREFLIGHT_FAIL', 1, asJson, startedAt, target, stages, findings);
  }
  if (executed.status !== 0) {
    findings.push({ stage: 'run', code: 'PYTEST_FAILURE', file: '', line: 0,
      message: tail(`${executed.stdout || ''}\n${executed.stderr || ''}`) || 'pytest failed' });
    stages.run = 'fail';
    return finish('PREFLIGHT_FAIL', 1, asJson, startedAt, target, stages, findings);
  }
  const combined = `${executed.stdout || ''}\n${executed.stderr || ''}`;
  const skipped = combined.match(/\b(\d+) skipped\b/);
  if (skipped && Number(skipped[1]) > 0) {
    findings.push({ stage: 'run', code: 'PYTEST_SKIPPED_RUNTIME', file: '', line: 0,
      message: `pytest reported ${skipped[1]} skipped test(s)` });
    stages.run = 'fail';
    return finish('PREFLIGHT_FAIL', 1, asJson, startedAt, target, stages, findings);
  }
  stages.run = 'pass';
  return finish('PREFLIGHT_OK', 0, asJson, startedAt, target, stages, findings);
}
