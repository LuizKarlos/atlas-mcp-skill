# Verificação, recibos e revisão

## O que cada retorno prova
- `FAILED` + `exit_code != 0` + assinatura: a suíte rodou e falhou; Red não tem `receipt_id`.
- `CHECK_EXECUTION_VERIFIED` + `receipt_id`: passou no container e foi assinado.
- `chain_verified`: vale para o **projeto**; confira `receipts`/`ledger_blocks` do escopo da missão antes de citar.

## Par Red → Green
Guarde dos dois lados: `run_id`, `verdict`, `exit_code`, `snapshot_sha256`, `test_tree_sha256`, `stdout_tail`.
- `red.test_tree_sha256 == green.test_tree_sha256` prova que os testes não mudaram.
- `red.snapshot_sha256 != green.snapshot_sha256` prova que o código mudou.
- `verify_red_green_pair(red, green)` avalia isso offline; exige `exit_code` no topo do item.
- Teste alterado entre Red e Green invalida a prova: refaça o Red.

## Revisão independente
1. `atlas.claim_task` na tarefa de revisão → `execution_id` próprio.
2. `atlas.submit_task_review` com `review_execution_id` diferente do implementador. Mesma key ⇒ `same_account_review=true`.
3. `atlas.export_evidence` → recibos de implementação e revisão, `chain_verified`.

## Missão DAG (t_impl -> t_review)
Concluiu `t_impl` com Green? Encadeie já `claim_task` -> `submit_task_review` -> `submit_task_result` em `t_review`.
Feche com `export_evidence`; não faça loops intermediários de consulta entre as duas tarefas.

## Fluxo granular
1. `atlas.health` (liveness, não conta como uso).
2. `atlas.create_project` → `project_id`.
3. `atlas.register_check_manifest` com `checks` tipados.
4. `atlas.create_mission` com `tasks`/`dependencies`.
5. `atlas.claim_task` → quatro ids; `begin_upload` + `complete_upload`.
6. `atlas.request_verification(wait_timeout_seconds=30)`; `get_verification` se `PENDING`.
7. `atlas.submit_task_result` e `atlas.export_evidence`.
