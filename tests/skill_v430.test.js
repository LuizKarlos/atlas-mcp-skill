import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const skill = read('atlas/SKILL.md');
const verification = read('atlas/references/verification.md');
const surface = read('atlas/references/surface.md');
const all = skill + verification + surface;
const bytes = (text) => Buffer.byteLength(text, 'utf8');
const lines = (text) => text.trimEnd().split('\n').length;

test('V430_BUDGET', () => {
  assert.ok(lines(skill) <= 115, `lines=${lines(skill)}`);
  assert.ok(bytes(skill) <= 6200, `bytes=${bytes(skill)}`);
  assert.ok(lines(all) <= 260, `total lines=${lines(all)}`);
  assert.ok(bytes(all) <= 10500, `total bytes=${bytes(all)}`);
});

test('V430_FIVE_INVARIANTS', () => {
  for (const token of ['Inteiro estrito', '`bool` não é `int`', 'BEGIN IMMEDIATE',
                       '`import` limpo', 'Path literal']) {
    assert.ok(skill.includes(token), `missing invariant: ${token}`);
  }
});

test('V430_MATRIX_BEFORE_RED', () => {
  assert.ok(skill.includes('INVARIANT_MATRIX'), 'matrix artifact missing');
  assert.match(skill, /threading\.Barrier\(8\)/);
  assert.match(skill, /NaN/);
  assert.match(skill, /test_tree_sha256/);
  const matrix = skill.slice(skill.indexOf('## Matriz antes do Red'));
  assert.ok(matrix.indexOf('test_tree_sha256') > 0, 'matrix must gate the frozen hash');
});

test('V430_GATE_PLAYBOOK', () => {
  for (const token of ['BLOCKED_AST_GUARD', 'DOMAIN_*', 'MUTANT_SURVIVED', 'exit 65',
                       'MUTATION_GATE_NO_SITES', 'NEEDS_WORK', 'review_execution_id']) {
    assert.ok(skill.includes(token), `missing gate token: ${token}`);
  }
});

test('V430_VERSION', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.version, '4.3.0');
  assert.match(skill, /^version: "4\.3\.0"$/m);
  assert.match(pkg.scripts['test:skill'], /skill_v430\.test\.js/);
});

test('V430_SURFACE_UNCHANGED', () => {
  const check = spawnSync('python3', ['scripts/gen_surface.py', '--check'], { cwd: root, encoding: 'utf8' });
  assert.equal(check.status, 0, check.stderr);
  const tools = [...surface.matchAll(/^\| `atlas\.([a-z_]+)` \|/gm)].map((m) => m[1]);
  assert.equal(tools.length, 27, `tools=${tools.length}`);
});
