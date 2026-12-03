# SPEC v4.2.0 — skill única e enxuta

**Status:** proposta aprovada em 03/12/2026. Substitui as sete pastas por uma skill com duas referências.
**Não autoriza:** runtime, deploy, npm publish ou alteração do kernel. A fonte das assinaturas é o kernel `12d94e41`.

## 1. Problema medido

O pacote 4.1.0 publica 7 `SKILL.md` (800 linhas, 38.731 B, ~10.381 tokens) e 15 referências (1.166 linhas, 59.039 B, ~15.843 tokens no total). `atlas-surface` sozinho é 29% do texto e lista 27 tools, sendo 5 de ADMIN. Na autópsia do T12: `test_tree_sha256` aparece **0 vezes** nas 7 skills, `verify_and_attest` aparece 6 vezes sempre como alternativa, e o caminho normativo é um fluxo de 8 passos com ~10 chamadas. Resultado: o agente gasta turnos em cerimônia e chega ao limite sem corrigir `src/`.

## 2. Arquitetura alvo

| Arquivo | Teto | Carregamento |
|---|---|---|
| `atlas/SKILL.md` | 120 linhas / 4.500 B / ~1.200 tokens | sempre |
| `atlas/references/verification.md` | 50 linhas / 2.000 B / ~540 tokens | só em dúvida de recibo |
| `atlas/references/surface.md` | 90 linhas / 4.000 B / ~1.080 tokens | só em tool desconhecida ou ADMIN |

Total 260 linhas / ~10.500 B / ~2.820 tokens. Corte ≥ 80% no caminho padrão (de 10.381 para ≤ 1.200) e ≥ 80% no carregamento completo (de 15.843 para ≤ 2.820).

`references/surface.md` é **gerado** de `runtime/atlas_mcp_server.py` (`@server.tool(name="atlas.*")`) por `scripts/gen_surface.py`. Tools ADMIN ficam no fim, marcadas como fora do caminho padrão. Paridade exigida: 27/27 no kernel `12d94e41`.

## 3. Fluxo padrão (uma chamada)

1. `atlas.create_project` → `project_id`.
2. `atlas.verify_and_attest(project_id, files, checks, wait_timeout_seconds=30)` → `receipt_id`, `chain_verified`, `snapshot_sha256`, `test_tree_sha256`, `stdout_tail`/`stderr_tail`.

Sem `chain_verified: true` e `receipt_id` real não há entrega atestada. `atlas.health` e `tools/list` são liveness, não uso.

## 4. Red → Green com testes congelados

- **Red:** enviar a suíte contra o código atual; exigir verificação assinada com `verdict: FAILED` e `exit_code != 0`. Guardar `run_id`, `snapshot_sha256`, `test_tree_sha256`, `exit_code`, `stdout_tail`. Red **não** tem `receipt_id` de conclusão.
- **Green:** manter caminhos e `test_tree_sha256` idênticos; alterar só `src/...`; exigir `PASSED` (`CHECK_EXECUTION_VERIFIED`) com `receipt_id`.
- Invariante verificável: `red.test_tree_sha256 == green.test_tree_sha256` **e** `red.snapshot_sha256 != green.snapshot_sha256`. Editar teste entre os dois invalida a prova e obriga refazer o Red.
- Guardas AST (kernel): `SKIPPED_TEST`, `TEST_WITHOUT_ASSERTION`, `TRIVIAL_ASSERTION`, `EMPTY_TEST_FILE`, `NO_TESTS_COLLECTED`.

## 5. Revisão independente de execução (DAG)

Para missão com dependência `t_impl → t_review`:

1. `atlas.claim_task(project_id, mission_id)` na tarefa de review → `execution_id`/`lease_id`/`fence_token`/`nonce` **distintos** do implementador.
2. `atlas.submit_task_review(project_id, mission_id, task_id, execution_id, review_execution_id, verdict, rationale)` com `review_execution_id` diferente do implementador. Mesma key ⇒ `same_account_review=true`; nunca dual-blind.
3. `atlas.export_evidence(project_id, mission_id)` → ≥ 2 recibos (implementação + revisão), `chain_verified`.

`verdict` ∈ `ACCEPT | REJECT | NEEDS_WORK`. Revisor não reescreve o teste; recusa a prova.

## 6. Pacote e segredos

- Excluir do zip/snapshot: `.env`, `.env.*`, `*.pem`, `*.key`, `id_rsa*`, `id_ed25519*`, `.netrc`, `.aws/credentials`, `.npmrc`. `.env.example` passa.
- Auto-checagem antes do upload: montar o zip, rodar `zipfile.testzip()` (ou equivalente) e conferir que abre; só então `verify_and_attest`/`request_verification`.
- `SENSITIVE_FILES_PRESENT` é bloqueio, não aviso. `allow_sensitive_files=True` é override auditado e não serve para "fazer funcionar".
- Ler o arquivo inteiro antes de sobrescrever (evita recusa de escrita por conteúdo não lido). Vale para qualquer harness.

## 7. Playbook de 6 códigos

| Código | Ação |
|---|---|
| `INVALID_MANIFEST` | reenviar `{"checks":[{"name","adapter","args"}]}`; sem `command`/`tests` |
| `INVALID_CHECK_ADAPTER` | `adapter` ∈ `python.pytest`, `python.script`, `sh.script` |
| `INVALID_SNAPSHOT` | zip não abre: reconstruir e rodar `testzip()` antes de reenviar |
| `SENSITIVE_FILES_PRESENT` | remover `.env`/chaves do pacote; nunca usar override |
| `VERIFICATION_REQUIRED` | falta veredito: chamar `submit_task_result` só após `CHECK_EXECUTION_VERIFIED` |
| `NO_TESTS_COLLECTED` | suíte vazia ou filtro errado (exit 5 nunca passa) |

## 8. Invariantes de engenharia (T1) e Boletim

1. Validar entradas na borda; rejeitar `bool` onde se espera `int`.
2. Sem `float` em dinheiro; centavos inteiros.
3. Uma transação por operação; rollback em falha.
4. Sem efeito colateral no `import`; dependências injetadas (clock, sleep, rng).
5. Testes determinísticos, sem rede e sem espera real; um assert por comportamento.

Boletim: `O que foi feito` (≤2 linhas), `O que foi testado na prática` (nomes reais do `stdout_tail`), `Prova de execução real` (FAILED → PASSED, exit codes), `Selo e limite` (`receipt_id`; o que **não** cobre).

## 9. Apêndice: fluxo granular

Só quando a orquestração manual for necessária: `claim_task → begin_upload/complete_upload → request_verification(wait=30) → get_verification → submit_task_result → export_evidence`. Os mesmos ids vêm da resposta anterior. Detalhes em `references/verification.md`.

## 10. Critérios de aceite

- `atlas/SKILL.md` ≤ 120 linhas e ≤ 4.500 B; soma das 3 peças ≤ 260 linhas e ≤ 10.500 B.
- `test_tree_sha256`, `.env`, `testzip`, `submit_task_review` e `Boletim` presentes na skill.
- `references/surface.md` lista exatamente as 27 tools do kernel, ADMIN separadas.
- Nenhuma instrução depende de nome interno de um CLI específico; o texto vale para qualquer harness MCP.
- Testes de contrato e orçamento verdes (`npm test`); paridade de tools verificada contra o kernel pinado.

## 11. v4.2.1 — nota de missão DAG

Acréscimo de 3 linhas em `references/verification.md`: concluído o `t_impl` com Green, encadear `claim_task → submit_task_review → submit_task_result` em `t_review` e fechar com `export_evidence`, sem consultas intermediárias. Orçamento mantido: 31 linhas / 1.827 B. `package.json` e frontmatter em 4.2.1.
