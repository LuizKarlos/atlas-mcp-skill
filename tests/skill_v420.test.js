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

test('BUDGET_SKILL_DEFAULT', () => {
  assert.ok(lines(skill) <= 120, `lines=${lines(skill)}`);
  assert.ok(bytes(skill) <= 4500, `bytes=${bytes(skill)}`);
  assert.ok(Math.ceil(bytes(skill) / 3.7) <= 1200, 'token estimate over 1200');
});

test('BUDGET_REFERENCES', () => {
  assert.ok(lines(verification) <= 50 && bytes(verification) <= 2000);
  assert.ok(lines(surface) <= 90 && bytes(surface) <= 4000);
  assert.ok(lines(all) <= 260, `total lines=${lines(all)}`);
  assert.ok(bytes(all) <= 10500, `total bytes=${bytes(all)}`);
});

test('REQUIRED_INVARIANTS', () => {
  for (const token of ['test_tree_sha256', 'testzip', '.env', 'submit_task_review',
                       'review_execution_id', 'verify_and_attest', 'Red', 'Green', 'Boletim']) {
    assert.ok(all.includes(token), `missing ${token}`);
  }
  assert.match(verification, /receipt_id/);
  assert.match(verification, /chain_verified/);
});

test('PORTABLE_TEXT', () => {
  assert.doesNotMatch(all, /Hermes|hermes|~\/\.hermes|\/home\//);
  assert.match(skill, /atlas\.<ação>/);
  assert.ok(skill.indexOf('mcp__atlas__') === -1 || /prefix/i.test(skill));
});

test('SURFACE_GENERATED_AND_COMPLETE', () => {
  const check = spawnSync('python3', ['scripts/gen_surface.py', '--check'], { cwd: root, encoding: 'utf8' });
  assert.equal(check.status, 0, check.stderr);
  const tools = [...surface.matchAll(/^\| `atlas\.([a-z_]+)` \|/gm)].map((m) => m[1]);
  assert.equal(tools.length, 27, `tools=${tools.length}`);
  const admin = surface.slice(surface.indexOf('## ADMIN'));
  for (const name of ['create_account', 'issue_api_key', 'rotate_api_key', 'list_api_keys', 'revoke_api_key']) {
    assert.ok(admin.includes(`atlas.${name}`), `admin missing ${name}`);
    assert.ok(!surface.slice(0, surface.indexOf('## ADMIN')).includes(`atlas.${name}`), `admin leaked ${name}`);
  }
});
