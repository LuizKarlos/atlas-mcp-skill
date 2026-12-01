---
name: atlas-orchestrate
version: "4.1.0"
description: "Run Atlas v1 missions: claim, verify, submit, and export evidence via atlas.* MCP tools."
allowed-tools: ["mcp__atlas__*", "terminal"]
---

# Atlas Orchestrate

Use Atlas to govern a mission you execute in this harness: project, DAG, exclusive lease, Docker verification, and signed evidence. Atlas does not write your files. You do. Atlas attests what it verified.

## When to Use

- The user needs a receipt, ledger, or verified check that the sandbox cannot sign.
- Work has more than one task with a real dependency (implement then review).
- A later claim must not steal a live lease.

## NOT for

- Building an app that only needs local HTTP and SQLite. Disk replaces Atlas there.
- AST slicing (`atlas-context` local scripts).
- WCAG or visual TDD (`atlas-ui` local scripts).
- Inventing `chain_verified: true` without `atlas.export_evidence`.

## Workflow

Call the Hermes tool `mcp__atlas__atlas_<action>` (server name `atlas`). Equivalent CLI: `atlas call atlas.<action>` with a JSON object. The parser rejects non-objects.

Ordem obrigatória quando a tarefa exige verificação:

`claim → begin_upload/complete_upload → request_verification → get_verification → submit_task_result → export_evidence`

Submeter antes de `CHECK_EXECUTION_VERIFIED` devolve `VERIFICATION_REQUIRED` e preserva o lease.

### Red → Green (obrigatório para funcionalidade nova)

Dois passos no mesmo projeto, com os testes congelados entre eles:

1. **Red.** Submeter a especificação e `tests/...` contra o código atual e exigir recibo `FAILED` antes de implementar. Teste que já passa não prova código novo.
2. **Green.** Manter caminhos e SHA-256 dos arquivos `tests/...` idênticos, implementar só em `src/...` e exigir `PASSED` (`CHECK_EXECUTION_VERIFIED`).

Guarde `receipt_id`, `snapshot_sha256`, `exit_code` e `stdout_tail` dos dois recibos: o par é a prova. Atlas não guarda estado de "Red pendente" e não compara snapshots entre runs.

O adapter `python.pytest` roda com `-v` por padrão (cada `test_... PASSED` em `stdout_tail`); suíte com 0 testes falha como `NO_TESTS_COLLECTED` (exit 5 nunca passa) e `test_*.py` vazio ou sem função/classe de teste é recusado com `EMPTY_TEST_FILE`.

### Boletim de Entrega Auditada

Nunca despeje o JSON do kernel ao usuário final. Encerre com:

```text
Boletim de Entrega Auditada
- O que foi feito: ...
- O que foi testado na prática: ...
- Prova de execução real: FAILED -> PASSED em ...s, exit_code ...
- Selo e limite: receipt ...; não cobre ...
```

Os cenários saem dos nomes reais em `stdout_tail`. A última linha sempre nomeia o que não foi testado (layout visual, APIs externas sem rede, aceite de negócio — NG3/NG4).

### Snapshot e segredos

`.env`, `.env.*`, `*.pem`, `*.key`, `id_rsa*`, `id_ed25519*`, `.netrc`, `.aws/credentials` e `.npmrc` são recusados por padrão com `SENSITIVE_FILES_PRESENT` e a lista de paths; `.env.example` passa. `allow_sensitive_files=True` é override auditado no run e no receipt — não use para "fazer funcionar".

```bash
# 1. Liveness. Runtime devolve HEALTHY.
atlas call atlas.health '{}'

# 2. Isolated project. project_id is required on later calls.
atlas call atlas.create_project '{"name":"Alpha"}'

# 3. Typed check manifest. No free-form shell.
atlas call atlas.register_check_manifest '{"project_id":"proj_alpha","manifest_id":"man_py","manifest_payload":{"checks":[{"name":"unit","adapter":"python.pytest","args":["-q"]}]}}'

# 4. Acyclic DAG. prompt/idempotency_key/workspace_root are not Atlas fields.
atlas call atlas.create_mission '{"project_id":"proj_alpha","mission_id":"mis_hold","tasks":[{"task_id":"t_impl","manifest_id":"man_py"},{"task_id":"t_review"}],"dependencies":[{"task_id":"t_review","depends_on_task_id":"t_impl"}]}'

# 5. Claim: execution_id, lease_id, fence_token, nonce. Work locally.
atlas call atlas.claim_task '{"project_id":"proj_alpha","mission_id":"mis_hold"}'

# 6. Bytes in, hash on the server.
atlas call atlas.begin_upload '{"project_id":"proj_alpha","mission_id":"mis_hold","task_id":"t_impl","execution_id":"ex_1","lease_id":"lease_1","fence_token":1,"nonce":"n1"}'
atlas call atlas.complete_upload '{"project_id":"proj_alpha","session_id":"up_1","data_text":"ok"}'

# 7. Snapshot the work. Worker signs. Client never writes the verdict.
atlas call atlas.request_verification '{"project_id":"proj_alpha","mission_id":"mis_hold","task_id":"t_impl","execution_id":"ex_1","snapshot_b64":"UEsDBBQAAAAAAD19bF2iim3vFwAAABcAAAAIAAAAY2hlY2sucHlpbXBvcnQgc3lzCnN5cy5leGl0KDApClBLAQIUAxQAAAAAAD19bF2iim3vFwAAABcAAAAIAAAAAAAAAAAAAACAAQAAAABjaGVjay5weVBLBQYAAAAAAQABADYAAAA9AAAAAAA="}'
atlas call atlas.get_verification '{"project_id":"proj_alpha","run_id":"run_1"}'

# 8. Same lease/fence/nonce. Then export.
atlas call atlas.submit_task_result '{"project_id":"proj_alpha","lease_id":"lease_1","fence_token":1,"nonce":"n1","result_status":"COMPLETED"}'
atlas call atlas.export_evidence '{"project_id":"proj_alpha","mission_id":"mis_hold"}'
```

Renew before expiry: `atlas.renew_task_lease`. Do not call `megabrain.orchestrate`, `coordinate_mission_swarm`, `create_checkpoint` or `rollback_checkpoint`: they are not on this server. Sem evidence_bundle o kernel antigo bloqueava IMPLEMENTATION com INSUFFICIENT_EVIDENCE; no Atlas v1 a prova é `request_verification` + `export_evidence`. Sem worker o run fica PENDING, não SUCCESS. Sem executor o kernel antigo devolvia NOT_EXECUTED; o CLI não envia callable JSON.

## UX & Operational Rules

- **Anti-Context-Dumping**: Dispatch minimal context packets (pacotes mínimos delimitados). Never dump full workspace trees.
- **Structured Communication**: Return project_id, mission_id, lease_id, run_id, and `chain_verified`.

## References

- Mission lifecycle: [references/mission-lifecycle.md](references/mission-lifecycle.md)
- Swarm removed: [references/swarm-coordination.md](references/swarm-coordination.md)
