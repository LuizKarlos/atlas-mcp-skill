# SPEC v4.4.0 — Preflight local AST/pytest e higiene de versão

Base: `main @ f1a42e3` (`@cli_atlas/cli` 4.3.2), Kernel travado `v3.1.45` (`f5b0b21b`), 27 tools inalteradas.
Invariante de runtime: `dependencies: {}` (Node.js ESM stdlib + Python 3 stdlib `ast`).

## Escopo
1. `atlas preflight [target_dir] [--json] [--no-pytest] [--timeout <segundos>]`
   - Descoberta: varre `.py` ignorando `.git`, `.venv`, `venv`, `pycache`, `node_modules`, `.pytest_cache`, `.atlas_tools`; exige ao menos 1 `.py` (`NO_PYTHON_FILES`).
   - AST (`scripts/preflight_ast.py`): `SYNTAX_ERROR`, `EMPTY_TEST_SUITE`, `SKIPPED_TEST_MARKER`, `TRIVIAL_TEST`.
     - `SKIPPED_TEST_MARKER`: `pytest.mark.skip`, `pytest.mark.skipif`, `pytest.skip`, `unittest.skip`, `unittest.skipIf`, `unittest.skipUnless`.
     - `TRIVIAL_TEST`: corpo só `pass`/`...`; sem asserção válida; ou todas as asserções constantes (`assert True`, `assert 1 == 1`). Asserções válidas: `assert`, `pytest.raises`, `pytest.warns`, `pytest.fail`, `self.assert*`/`self.fail`.
   - Coleta e execução herméticas: `PYTHONPATH` sobrescrito com `target_dir` (+ `target_dir/src` se existir), `PYTHONDONTWRITEBYTECODE=1`; códigos `PYTEST_COLLECTION_ERROR`, `PYTEST_FAILURE`, `PYTEST_SKIPPED_RUNTIME`, `PYTEST_TIMEOUT`.
   - Exit codes: 0 `PREFLIGHT_OK`; 1 `PREFLIGHT_FAIL`; 2 erro de invocação/pré-requisito.
   - `--json`: `{ok, code, version, target, duration_ms, stages:{ast,collect,run}, findings:[{stage,code,file,line,message}]}`.
2. `src/version.js`: fonte única da versão (`PKG_VERSION`); `src/client.js` (`clientInfo.version`) e `bin/atlas.js` consomem o mesmo módulo.
3. Documentação: `atlas/SKILL.md` (version 4.4.0 + diretriz curta), `atlas/references/verification.md` (tabela de equivalência), `README.md` (sem `@cli_atlas/cli@4.1.0`, seção preflight).
4. Empacotamento: `package.json` 4.4.0, `dependencies: {}`, `files` cobrindo os novos módulos.

## Equivalência com guardas do benchmark (Bloco A)
| CLI v4.4.0 | Benchmark |
|---|---|
| `EMPTY_TEST_SUITE` | `EMPTY_TEST_FILE` / `NO_TESTS_COLLECTED` |
| `SKIPPED_TEST_MARKER` | `SKIPPED_TEST` |
| `TRIVIAL_TEST` | `TEST_WITHOUT_ASSERTION` / `TRIVIAL_ASSERTION` |
| `PYTEST_COLLECTION_ERROR` | `COLLECTION_ERROR` |

## Fora de escopo
Kernel Atlas, `surface.md`, 27 tools, auditor cego/loop R2, skills secundárias, `DOMAIN_BARE_EXCEPT_PASS`, pacotes externos.
