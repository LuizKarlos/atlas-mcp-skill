---
name: atlas
version: "4.3.0"
description: "Use when a change needs an Atlas receipt: verify, attest, export signed evidence."
allowed-tools: ["*atlas*", "terminal"]
---

# Atlas — verificar e atestar

Atlas governa projeto, manifesto, DAG, lease, verificação em container e recibo Ed25519. Não escreve arquivos: atesta o que rodou.

## Quando usar
- A entrega precisa de recibo assinado ou veredito que o sandbox não assina.
- Há mais de uma tarefa com dependência real (implementar → revisar).

## Não use
- App que só precisa de HTTP/SQLite locais.
- Provar sem `receipt_id` real.

## Superfície
Chame a tool MCP `atlas.<ação>` (27 tools). O harness pode prefixar o servidor (`mcp__atlas__atlas_<ação>`); o sufixo `atlas.<ação>` é o contrato. `atlas.health` e `tools/list` são liveness, não uso. Catálogo: `references/surface.md`, só para tool específica.

## Caminho padrão
```bash
atlas call atlas.create_project '{"name":"alpha"}'
atlas call atlas.verify_and_attest '{"project_id":"proj_x","files":[{"path":"src/app.py","data_text":"print(1)\n"}],"checks":[{"name":"unit","adapter":"python.pytest","args":["-q"]}],"wait_timeout_seconds":30}'
```
`files` usa `path` + exatamente um de `data_text`/`data_base64`; caminho relativo, sem `..`. `checks` usa `adapter` ∈ `python.pytest|python.script|sh.script`.

Retorno: `receipt_id`, `chain_verified`, `snapshot_sha256`, `test_tree_sha256`, `stdout_tail`/`stderr_tail`. Sem `chain_verified: true` e `receipt_id` real, não há entrega atestada.

## Red → Green
1. **Red:** envie a suíte contra o código atual. Exija verificação assinada `FAILED` com `exit_code != 0`. Guarde `run_id`, `snapshot_sha256`, `test_tree_sha256`, `stdout_tail`. Red não tem `receipt_id`.
2. **Green:** mantenha caminhos e `test_tree_sha256` idênticos, altere só `src/...`, exija `PASSED` e `receipt_id`.
3. Prova: `red.test_tree_sha256 == green.test_tree_sha256` e `red.snapshot_sha256 != green.snapshot_sha256`. Editar teste invalida e obriga refazer o Red.

Guardas do kernel recusam `SKIPPED_TEST`, `TEST_WITHOUT_ASSERTION`, `TRIVIAL_ASSERTION`, `EMPTY_TEST_FILE` e `NO_TESTS_COLLECTED`.

## Revisão independente (DAG)
1. `atlas.claim_task` na tarefa de revisão → `execution_id` distinto do implementador.
2. `atlas.submit_task_review` com `review_execution_id` diferente; mesma key ⇒ `same_account_review=true`, nunca dual-blind.
3. `atlas.export_evidence` → ≥ 2 recibos (implementação + revisão) e `chain_verified`.

`verdict` ∈ `ACCEPT | REJECT | NEEDS_WORK`. O revisor não reescreve o teste: recusa a prova.

## Pacote e segredos
- Fora do zip: `.env`, `.env.*`, `*.pem`, `*.key`, `id_rsa*`, `id_ed25519*`, `.netrc`, `.aws/credentials`, `.npmrc`. `.env.example` passa.
- Antes do upload, monte o zip e rode `zipfile.testzip()` (ou equivalente); só envie se abrir limpo.
- Leia o arquivo inteiro antes de sobrescrever: harnesses recusam escrita sobre conteúdo não lido.
- `SENSITIVE_FILES_PRESENT` é bloqueio. `allow_sensitive_files=True` é override auditado, não conserto.

## Playbook
- `INVALID_MANIFEST` → reenvie `{"checks":[{"name","adapter","args"}]}`; sem `command`/`tests`.
- `INVALID_CHECK_ADAPTER` → use `python.pytest`, `python.script` ou `sh.script`.
- `INVALID_SNAPSHOT` → o zip não abre; reconstrua e rode `testzip()` antes de reenviar.
- `SENSITIVE_FILES_PRESENT` → remova `.env`/chaves do pacote; nunca use override.
- `VERIFICATION_REQUIRED` → só submeta após `CHECK_EXECUTION_VERIFIED`.
- `NO_TESTS_COLLECTED` → suíte vazia ou filtro errado; exit 5 nunca passa.

## Boletim
```text
O que foi feito: <2 linhas com arquivos>
O que foi testado na prática: <nomes reais do stdout_tail>
Prova de execução real: FAILED -> PASSED, exit_code <n>
Selo e limite: receipt <id>; não cobre <visual | rede | negócio>
```

## Invariantes de engenharia
1. Inteiro estrito: dinheiro, quantidade e saldo são `int`; sem `float`, `Decimal` implícito ou `/` no caminho monetário — `//` e resto explícito.
2. `bool` não é `int`: rejeite `bool` antes de validar `int` (`isinstance(x, bool)` primeiro; `type(x) is int` quando exigir exatidão).
3. Atomicidade: `BEGIN IMMEDIATE` + `ROLLBACK` em qualquer exceção; em memória, `threading.Lock` cobre leitura e escrita, não só a escrita.
4. Entrada imutável e `import` limpo: não mute lista/dict recebidos; importar não abre conexão, não lê ambiente e não cria arquivo.
5. Path literal: use o `path`/`tmpdir` injetado, aceite diretório fora do cwd e recuse só `..`; nunca expanda `~`.

## Matriz antes do Red
`tests/INVARIANT_MATRIX.md`: 5 invariantes x 4 categorias — (a) tipo (`bool`, negativo, `0`, `NaN`/`Inf`, string vazia), (b) rollback com exceção no meio da operação, (c) `threading.Barrier(8)`, (d) pureza e injeção de clock/rng/path. Célula vazia ou `N/A` sem razão não congela `test_tree_sha256`.

## Gates do verificador
- `BLOCKED_AST_GUARD: DOMAIN_* em <path>:<linha>`: corrija o padrão e reenvie; não desligue a flag, não mova o código, não altere o teste.
- `MUTANT_SURVIVED` (exit 65): o relatório traz só arquivo e operador; escreva o teste que distingue o comportamento, refaça o Red com novo `test_tree_sha256` e então o Green.
- `MUTATION_GATE_NO_SITES`: escopo errado do snapshot; revise `src/` antes de reenviar.
- `REJECT`/`NEEDS_WORK`: leia `rationale`, corrija e abra nova execução de revisão; não reuse `review_execution_id`.

## Apêndice: fluxo granular
`claim_task → begin_upload/complete_upload → request_verification(wait=30) → get_verification → submit_task_result → export_evidence`. Ids vêm da resposta anterior. Detalhes: `references/verification.md`.

## Empacotamento e terminalidade
- Snapshot via `pack_snapshot.py`; erro!=0: corrigir. Sem zip manual.
- Check nao fecha: chame submit_task_result e export_evidence apos ACCEPT.
