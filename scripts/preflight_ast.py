#!/usr/bin/env python3
"""Deterministic AST gate for `atlas preflight` (stdlib only)."""
from __future__ import annotations

import ast
import json
import os
import sys
from pathlib import Path

EXCLUDED_DIRS = {
    ".git", ".venv", "venv", "__pycache__", "pycache",
    "node_modules", ".pytest_cache", ".atlas_tools",
}
SKIP_NAMES = {
    "pytest.mark.skip", "pytest.mark.skipif", "pytest.skip",
    "unittest.skip", "unittest.skipIf", "unittest.skipUnless",
}
ORACLES = {"pytest.raises", "pytest.warns", "pytest.fail", "self.fail"}


def finding(code: str, file: str, line: int, message: str) -> dict:
    return {"stage": "ast", "code": code, "file": file, "line": line, "message": message}


def iter_python_files(target: Path) -> list[str]:
    found: list[str] = []
    for dirpath, dirs, names in os.walk(target):
        dirs[:] = sorted(d for d in dirs if d not in EXCLUDED_DIRS and not d.endswith(".egg-info"))
        for name in sorted(names):
            if not name.endswith(".py"):
                continue
            full = Path(dirpath) / name
            if full.is_symlink() or not full.is_file():
                continue
            found.append(full.relative_to(target).as_posix())
    return found


def dotted(node: ast.AST) -> str:
    parts = []
    while isinstance(node, ast.Attribute):
        parts.append(node.attr)
        node = node.value
    if isinstance(node, ast.Name):
        parts.append(node.id)
        return ".".join(reversed(parts))
    return ""


def call_name(node: ast.AST) -> str:
    return dotted(node.func if isinstance(node, ast.Call) else node)


def pass_or_ellipsis(stmt: ast.stmt) -> bool:
    if isinstance(stmt, ast.Pass):
        return True
    value = stmt.value if isinstance(stmt, ast.Expr) else stmt
    return isinstance(value, ast.Constant) and value.value is Ellipsis


def trivial_assert(test: ast.expr) -> bool:
    if isinstance(test, ast.Constant):
        value = test.value
        if value is True:
            return True
        if isinstance(value, bool):
            return False
        if isinstance(value, (int, float, complex)):
            return value != 0
        return isinstance(value, str) and value != ""
    if isinstance(test, ast.Compare):
        return isinstance(test.left, ast.Constant) and all(
            isinstance(item, ast.Constant) for item in test.comparators
        )
    return False


def own_body(node: ast.AST):
    stack = list(getattr(node, "body", []))
    while stack:
        current = stack.pop()
        yield current
        if isinstance(current, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef, ast.Lambda)):
            continue
        stack.extend(ast.iter_child_nodes(current))


def is_oracle(node: ast.Call) -> bool:
    name = dotted(node.func)
    if name in ORACLES:
        return True
    return name.startswith("self.assert") and name != "self.assert"


def test_functions(tree: ast.Module) -> list[ast.AST]:
    found: list[ast.AST] = []
    for node in tree.body:
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name.startswith("test_"):
            found.append(node)
        elif isinstance(node, ast.ClassDef) and node.name.startswith("Test"):
            for child in node.body:
                if isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef)) and child.name.startswith("test_"):
                    found.append(child)
    return found


def lint_test_file(tree: ast.Module, rel: str, findings: list[dict]) -> int:
    for node in ast.walk(tree):
        if isinstance(node, ast.Call) and call_name(node) in SKIP_NAMES:
            findings.append(finding("SKIPPED_TEST_MARKER", rel, node.lineno,
                                    f"skip marker: {dotted(node.func)}"))
        elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            for decorator in node.decorator_list:
                if call_name(decorator) in SKIP_NAMES:
                    findings.append(finding("SKIPPED_TEST_MARKER", rel, decorator.lineno,
                                            f"skip marker: {call_name(decorator)}"))
    funcs = test_functions(tree)
    for func in funcs:
        if func.body and all(pass_or_ellipsis(stmt) for stmt in func.body):
            findings.append(finding("TRIVIAL_TEST", rel, func.lineno,
                                    "test body is only pass/ellipsis"))
            continue
        asserts = []
        oracle = False
        for child in own_body(func):
            if isinstance(child, ast.Assert):
                asserts.append(child)
            elif isinstance(child, ast.Call) and is_oracle(child):
                oracle = True
        if not asserts and not oracle:
            findings.append(finding("TRIVIAL_TEST", rel, func.lineno,
                                    "test has no assertion or oracle"))
        elif asserts and all(trivial_assert(item.test) for item in asserts):
            findings.append(finding("TRIVIAL_TEST", rel, asserts[0].lineno,
                                    "test asserts only constants"))
    return len(funcs)


def main() -> int:
    if len(sys.argv) != 2:
        print("usage: preflight_ast.py TARGET_DIR", file=sys.stderr)
        return 2
    target = Path(sys.argv[1]).resolve()
    rels = iter_python_files(target)
    findings: list[dict] = []
    if not rels:
        findings.append(finding("NO_PYTHON_FILES", "", 0, "no Python files found"))
        print(json.dumps({"findings": findings}))
        return 0

    test_func_count = 0
    for rel in rels:
        source = (target / rel).read_bytes().decode("utf-8", errors="replace")
        try:
            tree = ast.parse(source, filename=rel)
        except (SyntaxError, ValueError) as exc:
            findings.append(finding(
                "SYNTAX_ERROR", rel, getattr(exc, "lineno", 0) or 0,
                getattr(exc, "msg", None) or str(exc),
            ))
            continue
        base = os.path.basename(rel)
        if base.startswith("test_") or base.endswith("_test.py"):
            test_func_count += lint_test_file(tree, rel, findings)

    if test_func_count == 0:
        findings.append(finding("EMPTY_TEST_SUITE", "", 0, "no test_* functions found"))

    unique = {(item["file"], item["line"], item["code"], item["message"]): item for item in findings}
    ordered = [unique[key] for key in sorted(unique)]
    print(json.dumps({"findings": ordered}, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
