#!/usr/bin/env python3
"""Gera atlas/references/surface.md a partir das assinaturas reais do kernel."""
from __future__ import annotations

import argparse
import os
import re
import subprocess
import sys
from pathlib import Path

EXPECTED = (
    "health", "create_account", "issue_api_key", "rotate_api_key", "list_api_keys",
    "revoke_api_key", "create_project", "list_projects", "get_project", "archive_project",
    "register_check_manifest", "list_check_manifests", "create_mission", "list_missions",
    "get_mission", "archive_mission", "claim_task", "renew_task_lease", "submit_task_result",
    "submit_task_review", "begin_upload", "complete_upload", "request_verification",
    "get_verification", "verify_and_attest", "export_evidence", "get_usage",
)
ADMIN = ("create_account", "issue_api_key", "rotate_api_key", "list_api_keys", "revoke_api_key")
TOOL_RE = re.compile(
    r'@server\.tool\(name="atlas\.([a-z_]+)",\s*description="([^"]*)"\)\s*'
    r'async def atlas_\w+\((.*?)\)\s*->',
    re.S,
)


def parse(kernel_repo: Path) -> dict[str, tuple[str, str]]:
    source = (kernel_repo / "runtime" / "atlas_mcp_server.py").read_text(encoding="utf-8")
    tools = {}
    for name, description, params in TOOL_RE.findall(source):
        clean = re.sub(r"\s+", " ", params).strip().rstrip(",").replace("|", "\\|")
        tools[name] = (description.strip(), clean)
    missing = [name for name in EXPECTED if name not in tools]
    extra = sorted(set(tools) - set(EXPECTED))
    if missing or extra or len(tools) != 27:
        raise SystemExit(f"surface drift: missing={missing} extra={extra} total={len(tools)}")
    return tools


def kernel_sha(kernel_repo: Path) -> str:
    try:
        head = subprocess.run(["git", "-C", str(kernel_repo), "rev-parse", "HEAD"],
                              capture_output=True, text=True, check=True).stdout.strip()
        return head[:8]
    except Exception:  # noqa: BLE001 - kernel pode nao ser um repo git
        return "unknown"


def render(tools: dict[str, tuple[str, str]], sha: str) -> str:
    lines = [
        "# Superficie Atlas v1 (gerada)",
        "",
        f"Kernel `{sha}`; {len(tools)} tools. Nao editar a mao: `python3 scripts/gen_surface.py`.",
        "",
        "## USER",
        "",
        "| Tool | Parametros |",
        "|---|---|",
    ]
    for name in EXPECTED:
        if name in ADMIN:
            continue
        _, params = tools[name]
        lines.append(f"| `atlas.{name}` | {params or '-'} |")
    lines += ["", "## ADMIN (fora do caminho padrao)", "", "| Tool | Parametros |", "|---|---|"]
    for name in ADMIN:
        _, params = tools[name]
        lines.append(f"| `atlas.{name}` | {params or '-'} |")
    lines += ["", "ADMIN cria conta e mexe em key; nao le projeto. O caminho padrao usa so USER.", ""]
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--kernel-repo", default=os.environ.get("ATLAS_KERNEL_REPO", "/srv/megabrain-dev/repository"))
    parser.add_argument("--out", default=str(Path(__file__).resolve().parents[1] / "atlas" / "references" / "surface.md"))
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    kernel = Path(args.kernel_repo)
    rendered = render(parse(kernel), kernel_sha(kernel))
    out = Path(args.out)
    if args.check:
        current = out.read_text(encoding="utf-8") if out.is_file() else ""
        if current != rendered:
            print(f"surface.md is stale: run python3 scripts/gen_surface.py", file=sys.stderr)
            return 1
        print("surface.md ok")
        return 0
    out.write_text(rendered, encoding="utf-8")
    print(f"wrote {out} ({len(rendered.splitlines())} lines)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
