# Verificação, recibos e revisão

## O que cada retorno prova
- `verdict: FAILED` + `exit_code != 0` + assinatura: prova que a suíte rodou e falhou. Não existe `receipt_id` de conclusão no Red.
- `CHECK_EXECUTION_VERIFIED` + `receipt_id`: prova que a suíte passou no container e o resultado foi assinado.
- `chain_verified`: calculado sobre a cadeia do **projeto**; confira `receipts`/`ledger_blocks` no escopo da missão antes de citar.

## Par Red → Green
Guarde dos dois lados: `run_id`, `verdict`, `exit_code`, `snapshot_sha256`, `test_tree_sha256`, `stdout_tail`.
- `red.test_tree_sha256 == green.test_tree_sha256` prova que os testes não mudaram.
- `red.snapshot_sha256 != green.snapshot_sha256` prova que o código mudou.
- `verify_red_green_pair(red, green)` avalia isso offline; ele exige `exit_code` no topo do item.
- Teste alterado entre Red e Green invalida a prova: refaça o Red.

## Revisão independente
1. `atlas.claim_task(project_id, mission_id)` na tarefa de revisão → `execution_id`, `lease_id`, `fence_token`, `nonce` próprios.
2. `atlas.submit_task_review(project_id, mission_id, task_id, execution_id, review_execution_id, verdict, rationale)`.
   `review_execution_id` deve ser diferente do implementador. Mesma key ⇒ `same_account_review=true`.
3. `atlas.export_evidence(project_id, mission_id)` → recibos de implementação e revisão, `chain_verified`.

## Fluxo granular
1. `atlas.health` (liveness; não conta como uso).
2. `atlas.create_project` → `project_id`.
3. `atlas.register_check_manifest` com `checks` tipados.
4. `atlas.create_mission` com `tasks`/`dependencies`.
5. `atlas.claim_task` → quatro ids.
6. `atlas.begin_upload` + `atlas.complete_upload` (`session_id`).
7. `atlas.request_verification(wait_timeout_seconds=30)` → `run_id`; `get_verification` se `PENDING`.
8. `atlas.submit_task_result` com o mesmo lease/fence/nonce.
9. `atlas.export_evidence`.
10. Sem `chain_verified: true` e `receipt_id`, a entrega não está atestada.
