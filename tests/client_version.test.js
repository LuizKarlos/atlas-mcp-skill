import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { callTool } from '../src/client.js';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('CLIENT_INFO_VERSION: clientInfo.version equals package.json.version', async () => {
  const seen = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    seen.push(body);
    return new Response(JSON.stringify({ jsonrpc: '2.0', id: body.id, result: { ok: true } }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };
  try {
    await callTool('atlas.health', {}, { endpoint: 'https://example.invalid/mcp', token: 'test-token' });
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.equal(seen.length, 1);
  const clientInfo = seen[0].params._meta['io.modelcontextprotocol/clientInfo'];
  assert.equal(clientInfo.version, pkg.version);
});

test('CLI_VERSION: atlas --version equals package.json.version', () => {
  const bin = fileURLToPath(new URL('../bin/atlas.js', import.meta.url));
  const result = spawnSync(process.execPath, [bin, '--version'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), pkg.version);
});

test('README_VERSION: no stale @cli_atlas/cli@4.1.0 references', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.ok(!readme.includes('@cli_atlas/cli@4.1.0'));
});
