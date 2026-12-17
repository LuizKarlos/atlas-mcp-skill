import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { run } from "../src/commands/setup.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const LEGACY = [
  "atlas-orchestrate", "atlas-pipeline", "atlas-review",
  "atlas-audit", "atlas-context", "atlas-ui", "atlas-surface"
];

test("SETUP_V441: atlas setup --dest instala atlas/ e scripts/, sem as 7 legadas", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "setup-v441-"));
  const dest = path.join(tmp, "skills");
  const [prevLog, prevFetch] = [console.log, globalThis.fetch];
  console.log = () => {};
  globalThis.fetch = async () => new Response(JSON.stringify({ status: "ok" }), { status: 200, headers: { "content-type": "application/json" } });
  try {
    const report = await run({ flags: { dest, endpoint: "http://127.0.0.1:9000/mcp", json: true } });
    const skillMd = fs.readFileSync(path.join(dest, "atlas", "SKILL.md"), "utf8");
    assert.match(skillMd, /^version: "4\.4\.1"$/m);
    assert.match(fs.readFileSync(path.join(dest, "atlas", "references", "surface.md"), "utf8"), /^Kernel `f5b0b21b`/m);
    assert.ok(fs.existsSync(path.join(dest, "atlas", "references", "verification.md")));
    assert.ok(fs.existsSync(path.join(dest, "scripts", "preflight_ast.py")));
    assert.ok(report.installation.installed.includes("atlas"));
    assert.ok(report.installation.installed.includes("scripts"));
    assert.equal(report.installation.installed.length, 2);
    for (const legacy of LEGACY) {
      assert.ok(!report.installation.installed.includes(legacy), `legacy instalada: ${legacy}`);
      assert.ok(!fs.existsSync(path.join(root, legacy)), `pasta legada ainda no repo: ${legacy}`);
    }
  } finally {
    console.log = prevLog;
    globalThis.fetch = prevFetch;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
