# Verificação, recibos e revisão

## Retornos
- `FAILED` + `exit_code != 0` + assinatura: a suíte rodou e falhou; Red não tem `receipt_id`.
- `CHECK_EXECUTION_VERIFIED` + `receipt_id`: passou e foi assinado.
- `chain_verified`: vale para o **projeto**; confira `receipts`/`ledger_blocks` da missão antes de citar.

## Par Red → Green
Guarde dos dois lados: `run_id`, `verdict`, `exit_code`, `snapshot_sha256`, `test_tree_sha256`, `stdout_tail`.
- `red.test_tree_sha256 == green.test_tree_sha256`: testes não mudaram.
- `red.snapshot_sha256 != green.snapshot_sha256`: código mudou.
- `verify_red_green_pair(red, green)` avalia offline; exige `exit_code` no topo.
- Teste alterado entre Red/Green invalida a prova: refaça o Red.

## Revisão independente
1. `atlas.claim_task` na tarefa de revisão → `execution_id` próprio.
2. `atlas.submit_task_review` com `review_execution_id` diferente; mesma key ⇒ `same_account_review=true`.
3. `atlas.export_evidence` → recibos de implementação/revisão, `chain_verified`.

## Missão DAG (t_impl -> t_review)
`t_impl` verde? Encadeie `claim_task` -> `submit_task_review` -> `submit_task_result` em `t_review`; feche com `export_evidence`, sem loops.

## Fluxo granular
1. `atlas.health` (liveness, não é uso).
2. `atlas.create_project` → `project_id`.
3. `atlas.register_check_manifest` com `checks` tipados.
4. `atlas.create_mission` com `tasks`/`dependencies`.
5. `atlas.claim_task` → quatro ids; `begin_upload` + `complete_upload`.
6. `atlas.request_verification(wait_timeout_seconds=30)`; `get_verification` se `PENDING`.
7. `atlas.submit_task_result` e `atlas.export_evidence`.

## Preflight
Antes do upload: `atlas preflight`.

|CLI|Benchmark|
|---|---|
|EMPTY_TEST_SUITE|EMPTY_TEST_FILE/NO_TESTS_COLLECTED|
|SKIPPED_TEST_MARKER|SKIPPED_TEST|
|TRIVIAL_TEST|TEST_WITHOUT_ASSERTION/TRIVIAL_ASSERTION|
|PYTEST_COLLECTION_ERROR|COLLECTION_ERROR|
