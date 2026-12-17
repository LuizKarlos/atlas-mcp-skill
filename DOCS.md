# Documentação — @cli_atlas/cli (Atlas v1)

Índice único para leitura por agentes. Todos os caminhos são relativos à raiz deste repositório.

## Links canônicos

- Endpoint MCP: `https://mcp.atlascommand.dev/mcp`
- Portal (conta, plano e API key): `https://app.atlascommand.dev`
- Servidor: [`LuizKarlos/atlas`](https://github.com/LuizKarlos/atlas)
- Guia oficial de onboarding (Claude Code, Codex, Cursor, Hermes): [`README.md`](README.md)

## Ordem de leitura

1. `README.md` — onboarding em 3 passos, configuração por cliente, comandos e skill única.
2. `SPEC.md` — contrato da superfície: 27 tools `atlas.*`, identidade e limites.
3. `ROADMAP.md` — estado do pacote e cobertura documentada.
4. `atlas/SKILL.md` — skill única (v4.4.1): quando usar, fluxo Red → Green, preflight local e fechamento terminal.
5. Referências:
   - `atlas/references/surface.md` — catálogo completo das 27 tools, aliases, transporte e erros.
   - `atlas/references/verification.md` — verificação, atestação e leitura do recibo.

## Regras de leitura

- Trate cada documento como contrato: nomes de tools, assinaturas e limites são normativos.
- O servidor canônico é `https://mcp.atlascommand.dev/mcp`; o endpoint local é `http://127.0.0.1:<porta>/mcp`.
- Não use `atlas.*` nem `mcp__atlas__*`: a superfície atual é somente `atlas.*`.
- Exemplos `atlas call ...` assumem CLI autenticada; não há credenciais neste repositório.
- Em conflito entre um exemplo e uma assinatura, a assinatura da seção da tool prevalece.
