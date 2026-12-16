import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const BIN = fileURLToPath(new URL('../bin/atlas.js', import.meta.url));
const VALID = {
  'src/app.py': 'def add(a, b):\n    return a + b\n',
  'tests/test_app.py': 'from app import add\n\ndef test_add():\n    result = add(2, 3)\n    assert result == 5\n',
};

function project(files) {
  const dir = mkdtempSync(join(tmpdir(), 'atlas-preflight-'));
  for (const [rel, content] of Object.entries(files)) {
    const path = join(dir, rel);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }
  return dir;
}

function runPreflight(files, args = ['--json']) {
  const dir = project(files);
  try {
    const result = spawnSync(process.execPath, [BIN, 'preflight', dir, ...args], { encoding: 'utf8' });
    let report = null;
    try { report = JSON.parse(result.stdout); } catch {}
    return { ...result, report };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function codes(report) {
  return (report?.findings || []).map((f) => f.code);
}

test('PREFLIGHT_OK: valid project passes all stages', () => {
  const r = runPreflight(VALID);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.report.ok, true);
  assert.equal(r.report.code, 'PREFLIGHT_OK');
  assert.deepEqual(r.report.stages, { ast: 'pass', collect: 'pass', run: 'pass' });
});

test('SYNTAX_ERROR: aborts before pytest', () => {
  const r = runPreflight({ ...VALID, 'src/app.py': 'def broken(:\n    pass\n' });
  assert.equal(r.status, 1);
  const f = r.report.findings.find((item) => item.code === 'SYNTAX_ERROR');
  assert.ok(f, JSON.stringify(r.report));
  assert.equal(f.stage, 'ast');
  assert.equal(f.file, 'src/app.py');
  assert.equal(f.line, 1);
  assert.equal(r.report.stages.collect, 'skipped');
  assert.equal(r.report.stages.run, 'skipped');
});

test('SKIPPED_TEST_MARKER: pytest.mark.skip and pytest.skip are rejected', () => {
  const marker = runPreflight({
    ...VALID,
    'tests/test_skip.py': 'import pytest\n\n@pytest.mark.skip(reason="later")\ndef test_marked():\n    result = 1 + 1\n    assert result == 2\n',
  });
  assert.equal(marker.status, 1);
  assert.ok(codes(marker.report).includes('SKIPPED_TEST_MARKER'));

  const call = runPreflight({
    ...VALID,
    'tests/test_skip_call.py': 'import pytest\n\ndef test_skip_call():\n    pytest.skip("later")\n',
  });
  assert.equal(call.status, 1);
  assert.ok(codes(call.report).includes('SKIPPED_TEST_MARKER'));
});

test('TRIVIAL_TEST: pass-only test is rejected', () => {
  const r = runPreflight({ ...VALID, 'tests/test_noop.py': 'def test_noop():\n    pass\n' });
  assert.equal(r.status, 1);
  assert.ok(codes(r.report).includes('TRIVIAL_TEST'));
});

test('TRIVIAL_TEST: constant assertion assert 1 == 1 is rejected', () => {
  const r = runPreflight({ ...VALID, 'tests/test_const.py': 'def test_const():\n    assert 1 == 1\n' });
  assert.equal(r.status, 1);
  assert.ok(codes(r.report).includes('TRIVIAL_TEST'));
});

test('EMPTY_TEST_SUITE: directory without tests is rejected', () => {
  const r = runPreflight({ 'src/app.py': 'def add(a, b):\n    return a + b\n' });
  assert.equal(r.status, 1);
  assert.ok(codes(r.report).includes('EMPTY_TEST_SUITE'));
});

test('NO_PYTHON_FILES: directory without python is rejected', () => {
  const r = runPreflight({ 'README.md': 'nothing here\n' });
  assert.equal(r.status, 1);
  assert.ok(codes(r.report).includes('NO_PYTHON_FILES'));
});

test('PYTEST_COLLECTION_ERROR: import failure during collection', () => {
  const r = runPreflight({
    ...VALID,
    'tests/test_bad_import.py': 'import no_such_module_384938\n\ndef test_never():\n    value = compute()\n    assert value == 2\n',
  });
  assert.equal(r.status, 1);
  assert.ok(codes(r.report).includes('PYTEST_COLLECTION_ERROR'));
  assert.equal(r.report.stages.collect, 'fail');
  assert.equal(r.report.stages.run, 'skipped');
});

test('PYTEST_FAILURE: runtime assertion failure', () => {
  const r = runPreflight({
    ...VALID,
    'tests/test_fail.py': 'def test_fail():\n    result = 1 + 1\n    assert result == 3\n',
  });
  assert.equal(r.status, 1);
  assert.ok(codes(r.report).includes('PYTEST_FAILURE'));
  assert.equal(r.report.stages.run, 'fail');
});

test('--no-pytest: stage 2 only, collect/run skipped', () => {
  const r = runPreflight(VALID, ['--json', '--no-pytest']);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.report.code, 'PREFLIGHT_OK');
  assert.equal(r.report.stages.ast, 'pass');
  assert.equal(r.report.stages.collect, 'skipped');
  assert.equal(r.report.stages.run, 'skipped');
});

test('pytest.warns is a valid assertion oracle', () => {
  const r = runPreflight({
    ...VALID,
    'tests/test_warns.py': 'import warnings\nimport pytest\n\ndef test_warns():\n    with pytest.warns(UserWarning):\n        warnings.warn("boom", UserWarning)\n',
  }, ['--json', '--no-pytest']);
  assert.equal(r.status, 0, r.stderr);
});

test('invalid --timeout exits 2', () => {
  const dir = project(VALID);
  try {
    const r = spawnSync(process.execPath, [BIN, 'preflight', dir, '--timeout', '0'], { encoding: 'utf8' });
    assert.equal(r.status, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('.atlas_tools directory is ignored by discovery and AST', () => {
  const r = runPreflight({
    ...VALID,
    '.atlas_tools/broken.py': 'def nope(:\n',
  }, ['--json', '--no-pytest']);
  assert.equal(r.status, 0, r.stderr);
});
