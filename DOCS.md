# Documentação — @cli_atlas/cli (Atlas v1)

Índice único para leitura por agentes. Todos os caminhos são relativos à raiz deste repositório.

## Links canônicos

- Endpoint MCP: `https://mcp.atlascommand.dev/mcp`
- Portal (conta, plano e API key): `https://app.atlascommand.dev`
- Servidor: [`LuizKarlos/atlas`](https://github.com/LuizKarlos/atlas)
- Guia oficial de onboarding (Claude Code, Codex, Cursor, Hermes): [`README.md`](README.md)

## Ordem de leitura

1. `README.md` — onboarding em 3 passos, configuração por cliente, comandos e matriz de sub-skills.
2. `SPEC.md` — contrato da superfície: 27 tools `atlas.*`, identidade e limites.
3. `ROADMAP.md` — estado do pacote e cobertura documentada.
4. `atlas-surface/SKILL.md` — catálogo completo das 27 tools, aliases, transporte e erros.
5. Skills operacionais:
   - `atlas-orchestrate/SKILL.md`
   - `atlas-pipeline/SKILL.md`
   - `atlas-review/SKILL.md`
   - `atlas-audit/SKILL.md`
   - `atlas-context/SKILL.md`
   - `atlas-ui/SKILL.md`
6. Referências profundas:
   - `atlas-orchestrate/references/mission-lifecycle.md`
   - `atlas-orchestrate/references/swarm-coordination.md`
   - `atlas-pipeline/references/dag-decomposition-rules.md`
   - `atlas-pipeline/references/topological-waves.md`
   - `atlas-pipeline/references/auto-healing-patterns.md`
   - `atlas-review/references/dual-blind-adjudication.md`
   - `atlas-review/references/anti-slop-patterns.md`
   - `atlas-review/references/voice-calibration.md`
   - `atlas-audit/references/merkle-ledger-spec.md`
   - `atlas-audit/references/receipt-ed25519-verification.md`
   - `atlas-audit/references/time-travel-replay.md`
   - `atlas-context/references/ast-virtualization.md`
   - `atlas-context/references/openapi-contract-synthesis.md`
   - `atlas-ui/references/visual-tdd-methodology.md`
   - `atlas-ui/references/design-tokens-spec.md`
   - `atlas-ui/references/wcag-target-sizes.md`

## Regras de leitura

- Trate cada documento como contrato: nomes de tools, assinaturas e limites são normativos.
- O servidor canônico é `https://mcp.atlascommand.dev/mcp`; o endpoint local é `http://127.0.0.1:<porta>/mcp`.
- Não use `atlas.*` nem `mcp__atlas__*`: a superfície atual é somente `atlas.*`.
- Exemplos `atlas call ...` assumem CLI autenticada; não há credenciais neste repositório.
- Em conflito entre um exemplo e uma assinatura, a assinatura da seção da tool prevalece.
