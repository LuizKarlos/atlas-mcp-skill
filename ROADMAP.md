# Companion Atlas v1 — roadmap

**Contrato:** 27 tools `atlas.*` no servidor Atlas (`3a10b116`). Este pacote é o mapa da LLM até essas tools.
**Baseline anterior:** `4f819dd` descrevia 36 tools `megabrain.*`, CLI de missão, roles e aliases. Esse mapa não bate no socket.

## 1. Por que reescrever

Nos pares A/B de entrega (loja e teatro), o braço A recebeu este pacote + MCP no ar. Resultado: handshake/keepalive, zero `atlas.*`. Ligar ≠ usar.

Causas:

1. Skills ensinavam `megabrain.orchestrate` / `mcp__megabrain__*`. O servidor expõe `atlas.*`. Hermes registra `mcp__atlas__atlas_health`.
2. `When to Use` falava em missão soberana/swarm, não em prova (hold, CSV, recibo).
3. O brief de produto pedia app local e proibia API externa. Sem um passo que só o Atlas assina, o modelo escreve `app.py`.

## 2. Feito nesta fatia

- [x] Catálogo das 27 tools `atlas.*` em `atlas/references/surface.md`.
- [x] Fluxo `health → project → manifest → mission → claim → upload → request_verification → get_verification → submit → export_evidence`.
- [x] Identidade canônica: `USER` / `ADMIN`. Sem roles Atlas (`mission_compiler`, etc.).
- [x] Sem aliases `megabrain.*`. Sem `grant_approval`, checkpoint, swarm, AST/UI no servidor.
- [x] CLI `call` aceita `atlas.<tool>` e `atlas_<tool>`.
- [x] Setup grava servidor `atlas`, não `megabrain`.

## 3. Aberto

- [x] Publicar o pacote: `@cli_atlas/cli@4.0.1` no npm público (PR #42); o A/B fixa essa versão.
- [ ] Publicar `@cli_atlas/cli@4.1.0` sincronizado ao servidor v3.1.40 (`697202c1`): `allow_sensitive_files`, Red → Green, boletim auditado e invariantes do adapter.
- [ ] Pin do commit deste pacote no A/B (`docs/ALPHA_EVALUATION.md` do Atlas) depois do merge.
- [ ] Próximo par A/B: brief com passo insubstituível (recibo/`chain_verified`). Gate `NO_USE` se A não chamar `atlas.*` de trabalho.
- [ ] Reduzir o companion a instalador mínimo (SPEC §14): `login`/`status`/`call` de missão saem quando o harness nativo cobrir o call.

## 4. Aceite do companion

Instalação limpa copia a skill única (`atlas/`) e os scripts e configura endpoint/key sem executar tool. Exemplos passam contra servidor v1 e não citam tool removida. Hermes com `mcp_servers.atlas` descobre 27 names `mcp__atlas__atlas_*`.

## 5. Ciclo v4.3.0 — invariantes defensivos e matriz 1:1

Contrato: [`SPEC-v4.3.0.md`](SPEC-v4.3.0.md). Fase 1 estritamente documental: nenhum `SKILL.md` editado, nenhum publish, nenhum PR.

Objetivo: fechar o buraco entre "a skill lista invariantes" e "o agente congela testes que os cobrem". A skill continua com três arquivos; o teto passa a **115 linhas / 6.200 B** (baseline 76 / 4.426).

- [x] **S0 — Gate 1 documental:** `SPEC-v4.3.0.md` publicada com os cinco invariantes, a matriz 1:1 (5 × 4 categorias), as respostas determinísticas aos três sinais e o orçamento medido; issue atômica aberta.
- [ ] **S1 — Invariantes:** substituir o bloco de seis linhas pelos cinco itens executáveis (inteiro estrito, bool ≠ int, atomicidade, entrada imutável/import limpo, path literal).
- [ ] **S2 — Matriz:** publicar `tests/INVARIANT_MATRIX.md` modelo e referenciar a matriz na skill, com `(a)` tipo, `(b)` rollback, `(c)` `threading.Barrier(8)`, `(d)` pureza/injeção.
- [ ] **S3 — Playbook:** instruções determinísticas para `BLOCKED_AST_GUARD`, `MUTANT_SURVIVED`, `MUTATION_GATE_NO_SITES` e `REJECT`/`NEEDS_WORK`.
- [ ] **S4 — Orçamento e release:** medir `wc -lc`, subir `package.json`/frontmatter para 4.3.0, teste `tests/skill_v430.test.js` e paridade das três peças.
- [ ] **S5 — Gate 2:** suíte verde, orçamento dentro do teto, 27 tools intactas e revisão independente.
