#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { existsSync } from 'node:fs';
import process from 'node:process';
import { PKG_VERSION } from '../src/version.js';

if (typeof process.loadEnvFile === 'function' && existsSync('.env')) {
  try { process.loadEnvFile(); } catch {}
}

const { values: flags, positionals } = parseArgs({
  args: process.argv.slice(2),
  options: {
    json: { type: 'boolean' },
    endpoint: { type: 'string' },
    dest: { type: 'string' },
    'write-mcp': { type: 'boolean' },
    help: { type: 'boolean', short: 'h' },
    version: { type: 'boolean', short: 'v' },
    'no-pytest': { type: 'boolean' },
    timeout: { type: 'string' },
  },
  allowPositionals: true,
  strict: true,
});
if (flags.token !== undefined) { console.error('--token is not supported'); process.exit(1); }
if (flags.timeout !== undefined && !/^[1-9]\d*$/.test(flags.timeout)) {
  console.error('Invalid --timeout: expected positive integer seconds');
  process.exit(2);
}

const command = positionals[0];

if (flags.version || command === 'version') {
  console.log(PKG_VERSION);
  process.exit(0);
}

if (flags.help || command === 'help' || !command) {
  console.log(`Atlas CLI v${PKG_VERSION}

Usage:
  atlas <command> [options]

Commands:
  login       Authenticate with Atlas MCP server
  status      Check connection and server status
  call        Execute an MCP tool or pipeline task
  setup       Configure environment and harness integrations
  preflight   Validate a Python project locally before upload/verification
  version     Display CLI version
  help        Display help information

Options:
  -h, --help       Show help
  -v, --version    Show version
  --json           Output results in JSON format
  --dest <dir>     Destination directory for setup
  --write-mcp       Write MCP configuration during setup
  --endpoint <url> MCP server endpoint (default: $ATLAS_ENDPOINT or https://mcp.atlascommand.dev/mcp)
  --no-pytest      Preflight: run the AST gate only
  --timeout <s>    Preflight: pytest timeout in seconds`);
  process.exit(0);
}

const SUBCOMMANDS = new Set(['login', 'status', 'call', 'setup', 'preflight']);
if (!SUBCOMMANDS.has(command)) {
  console.error(`Unknown command: '${command}'. Run 'atlas --help' for available commands.`);
  process.exit(1);
}

// ponytail: direct file resolution for command modules; upgrade when complex routing needed.
const candidates = [
  new URL(`../src/commands/${command}.js`, import.meta.url),
  new URL(`../src/${command}.js`, import.meta.url),
];
const target = candidates.find((url) => existsSync(url));

if (!target) {
  console.error(`Command '${command}' is not yet implemented.`);
  process.exit(1);
}

try {
  const mod = await import(target.href);
  const handler = mod.run || mod.default || mod[command];
  if (typeof handler !== 'function') {
    throw new Error(`Command module '${command}' does not export a runnable function.`);
  }
  await handler({ positionals: positionals.slice(1), flags });
} catch (err) {
  console.error(`Error executing '${command}':`, err.message);
  process.exit(1);
}
