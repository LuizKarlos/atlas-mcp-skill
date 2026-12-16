# Atlas Command — MCP para Claude Code, Codex, Cursor e Hermes

**MCP Endpoint:** `https://mcp.atlascommand.dev/mcp`
**Portal (Conta & API Key):** `https://app.atlascommand.dev`

> São dois endereços diferentes: o endpoint MCP é `mcp.atlascommand.dev/mcp`; o portal é `app.atlascommand.dev`. O portal **não** responde como MCP — apontar o cliente para ele devolve 404.

Pacote oficial de skills e CLI para o servidor Atlas Command (27 tools `atlas.*`). O servidor governa missões, leases, artifacts e verificação em contêiner; a IA executa o trabalho no seu próprio harness.

**O que você ganha em uma frase:** a IA não consegue dizer "os testes passaram" sem um recibo Ed25519 de uma execução real, isolada e reproduzível. Se o teste falhou, o recibo diz que falhou.

---

## Quickstart — 3 passos, menos de 5 minutos

### Passo 1 — Conta, plano e chave (~2 min)

1. Abra `https://app.atlascommand.dev` e entre com **GitHub OAuth**.
2. Ative o plano **Hosted Cloud — US$ 20/mês**. Sem BYOK, sem roteamento de modelo: o custo dos tokens da sua LLM é seu, pago direto ao seu provider.
   Enquanto o billing do portal não entra no ar (Frente 5 do roadmap), a ativação é feita pelo operador no onboarding assistido.
3. Copie a **API key** da conta. Ela aparece **uma única vez** e começa com `atlas_user_...`. Guarde no cofre de segredos; nunca commite.

Uma conta tem no máximo uma key ativa. Para trocar, use "Rotacionar" no portal — a anterior é revogada na mesma transação.

### Passo 2 — Cole a chave no chat (caminho principal, ~30 s)

Com a key em mãos, cole no chat do Claude Code, Codex, Cursor ou Hermes:

```text
Configure o servidor MCP do Atlas (https://mcp.atlascommand.dev/mcp) para mim com esta chave: <raw_key>
```

O harness edita `.mcp.json`, `~/.codex/config.toml` ou `config.yaml` sozinho. Você não instala CLI nem edita JSON para começar.

#### Alternativa avançada — CLI e bloco manual

```bash
# Node >=18
npm install -g @cli_atlas/cli@4.4.0

export ATLAS_ENDPOINT=https://mcp.atlascommand.dev/mcp
export ATLAS_TOKEN='<cole a raw_key exibida uma vez>'
atlas login
atlas --version
```

Cole o bloco abaixo na configuração MCP do seu cliente (Claude Code: `.mcp.json`; Cursor: `.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "atlas": {
      "type": "http",
      "url": "https://mcp.atlascommand.dev/mcp",
      "headers": {
        "Authorization": "Bearer <SUA_API_KEY>"
      }
    }
  }
}
```

Codex (`~/.codex/config.toml`) e Hermes (`config.yaml`) usam o mesmo conteúdo em TOML/YAML:

```toml
[mcp_servers.atlas]
url = "https://mcp.atlascommand.dev/mcp"
bearer_token_env_var = "ATLAS_TOKEN"
```

```yaml
mcp_servers:
  atlas:
    url: https://mcp.atlascommand.dev/mcp
    headers:
      Authorization: Bearer <SUA_API_KEY>
```

No Hermes as tools aparecem como `mcp__atlas__atlas_<action>`. Em qualquer cliente, handshake `POST /mcp` **não** conta como uso: uso é `tools/call` de uma tool `atlas.*`.

Instalação por projeto, se preferir não usar global:

```bash
atlas setup --dest .agents/skills --endpoint https://mcp.atlascommand.dev/mcp
atlas call atlas.health '{}'
```

Rollback por reinstalar versão anterior (`npm install -g @cli_atlas/cli@4.0.0`) — mas 4.0.0 e 4.0.1 ensinam 26 tools e não deve ser usado com o servidor atual.

### Passo 3 — Primeiro ciclo governado (~1 min)

Cole este prompt no seu agente, sem editar nada:

```text
Use o servidor MCP "atlas".
1. Crie um projeto chamado "primeiro-recibo" com atlas.create_project e guarde o project_id.
2. Rode atlas.verify_and_attest com esse project_id, files e checks:
- files: [{"path": "tests/test_soma.py", "data_text": "def test_soma():\n    assert 1 + 1 == 2\n"}]
- checks: [{"adapter": "python.pytest", "args": ["tests/test_soma.py"]}]
3. Me mostre receipt_id, chain_verified, status e o exit code real.
Se falhar, mostre failure_reason e stderr_tail.
```

O que deve voltar: `chain_verified: true`, um `receipt_id` real e exit code 0. Se o teste falhar, volta `status: "FAILED"` com `failure_reason` e as últimas linhas de `stderr` — e a tarefa **não** conclui. Isso é o produto funcionando.

Para conferir o recibo sem servidor, use o verificador offline do pacote do servidor (`atlas-verify`, em `LuizKarlos/atlas`) com a chave pública ancorada. Ele devolve `VALID`/exit 0 ou `INVALID`/exit 1.

---

## Compatibilidade `ATLAS_*` e legado

`ATLAS_ENDPOINT` e `ATLAS_TOKEN` são as variáveis canônicas, e `atlas` é o único comando oficial. Instalações antigas que ainda definem `MEGABRAIN_ENDPOINT` / `MEGABRAIN_TOKEN` continuam funcionando: a CLI lê as novas primeiro e, se ausentes, cai silenciosamente nas antigas. O binário `megabrain` não é mais instalado — reinstale o pacote para obter `atlas`. As sete pastas de skill agora são `atlas-*`; o pacote npm segue `@cli_atlas/cli` e a superfície segue `atlas.*`.

---

## Se der errado

| Sintoma | Causa | Correção |
|---|---|---|
| `401 Unauthorized` | Colou o hash da key, não a chave crua | Gere/rotacione no portal e cole a string `atlas_user_...` |
| `404 Not Found` | Apontou para `https://app.atlascommand.dev` | Use `https://mcp.atlascommand.dev/mcp` |
| Aparecem 26 tools | Pacote `4.0.0`/`4.0.1` (desatualizado) | `npm install -g @cli_atlas/cli@4.4.0` → 27 tools |
| Conecta mas nada acontece | Handshake não é uso | Peça uma tool de trabalho (`atlas.create_project`) |
| `TRUST_ROOT_MISSING` | Servidor sem chave de verificador ativa | Operador: `register-verifier` (RUNBOOK do repo do servidor) |
| `VERIFICATION_REQUIRED` | Submeteu resultado antes da verificação | Rode `request_verification`/`verify_and_attest` primeiro |
| `SENSITIVE_FILES_PRESENT` | Snapshot com `.env`, `*.pem` ou `*.key` | Remova o arquivo ou use `allow_sensitive_files=true` com risco assumido |

---

## Fronteira de dados — leia antes de enviar

- **Sobe só o que você listar** em `files`. O servidor calcula hash e tamanho; não interpreta conteúdo.
- **Filtro padrão de sensíveis:** `.env`, `.env.*`, `*.pem`, `*.key`, `id_rsa*`, `id_ed25519*`, `.netrc`, `.aws/credentials` e `.npmrc` são recusados com `SENSITIVE_FILES_PRESENT` e a lista de paths; `.env.example` passa. O snapshot inteiro é rejeitado — o servidor não "limpa" bytes, porque o hash é contrato. `allow_sensitive_files=True` é override explícito, gravado no run e no receipt; use só com risco assumido.
- **Retenção:** o snapshot de verificação é efêmero e apagado ao fim do run, inclusive em erro. Ledger e receipts são imutáveis e preservados; purge remove bytes de artifact, nunca a trilha criptográfica.
- **Chave do verificador:** confirme o `fingerprint_sha256` por canal independente (release assinada ou operador). Chave recebida pelo mesmo canal do snapshot não vale como âncora.

---

## Red → Green — como não aceitar teste falso

Entrega de funcionalidade nova usa dois passos no mesmo projeto:

1. **Red:** envie a especificação e os `tests/...` contra o código atual e exija recibo `FAILED` antes de implementar. Teste que já passa não distingue código novo de código ausente.
2. **Green:** mantenha caminhos e SHA-256 dos `tests/...` idênticos, implemente só em `src/...` e exija `PASSED` (`CHECK_EXECUTION_VERIFIED`).

Alterar teste entre os passos invalida a prova. Depois do Green, rode `atlas.submit_task_review` com `review_execution_id` distinto (`same_account_review=true`, nunca dual-blind). O revisor reprova com path e linha: `assert True` trivial, `pytest.mark.skip`/`skipif`/`xfail`, mock que substitui o alvo, menos asserções entre Red e Green, ou teste que não exercita o caminho novo.

O adapter `python.pytest` roda com `-v` por padrão (cada `test_... PASSED` aparece em `stdout_tail`); `-q`/`--quiet` desliga. Suíte com 0 testes falha como `NO_TESTS_COLLECTED` (exit 5 nunca passa) e `test_*.py` vazio ou sem função/classe de teste é recusado com `EMPTY_TEST_FILE`.

## Boletim de Entrega Auditada

A IA não despeja o JSON do kernel no usuário. Toda entrega termina com:

- **O que foi feito:** até 2 linhas com arquivos criados/alterados.
- **O que foi testado na prática:** cenários traduzidos dos nomes reais em `stdout_tail`.
- **Prova de execução real:** `FAILED → PASSED`, tempo e `exit_code`.
- **Selo e limite:** `receipt_id` e 1 frase sobre o que não foi testado (layout visual, APIs externas bloqueadas por `--network none`, aceite de negócio — NG3/NG4).

## Continuidade sem RAG

Entre uma entrega e a próxima, o estado vem do SQLite: `atlas.get_mission`, `atlas.list_missions`, `atlas.export_evidence`, `receipt_id` e `snapshot_sha256`. Não há banco vetorial, embeddings nem retenção de código por 24 h no servidor; indexação é local (Claude Code, Codex, Cursor, Hermes).

## Atlas MCP vs. CI tradicional

| | Atlas MCP | CI tradicional |
|---|---|---|
| Quando roda | Dentro do loop da IA, antes de ela afirmar que terminou | Depois do commit/push, no Git |
| O que impede | A IA declarar sucesso sem execução; dois agentes mexerem na mesma tarefa (lease/fence) | Merge de código quebrado na branch principal |
| Prova | Recibo Ed25519 portátil, verificável offline | Log da pipeline, preso ao provedor |
| Depende de | Sua conta e o endpoint MCP | Repositório, runner e permissões de CI |

Os dois coexistem: o Atlas fecha o buraco entre "a IA disse" e "alguém executou", antes do commit; o CI continua sendo a esteira pós-commit.

---

## O que o recibo prova — e o que não prova

**Prova:** que o manifest fixado (`python.pytest`, `python.script` ou `sh.script`) rodou integralmente, sobre o snapshot exato enviado, em contêiner rootless (`--network none`, usuário `65534:65534`), com exit code real, e que a atestação foi assinada por chave registrada.

**Não prova:**

- cobertura de testes, nem que algum teste foi omitido;
- qualidade das asserções (um teste que só faz `assert True` passa);
- que o código atende requisito de negócio não codificado;
- que o snapshot não continha segredo que você decidiu enviar.

Suíte verde significa "os testes presentes passaram naquele snapshot". Nada além.

---

## Quando **não** usar

- Projeto solo em que você mesmo revisa tudo e não precisa de prova externa — o recibo vira burocracia.
- Ambiente sem rede que não pode falar com `mcp.atlascommand.dev`.
- Necessidade de análise semântica de cobertura ou de revisão de requisito de negócio — isso é revisão humana, não recibo.
- Necessidade de rotear modelos ou gerenciar chaves de LLM — o Atlas não faz isso, por contrato.

---

## Sub-skills incluídas

| Sub-skill | Escopo |
|---|---|
| `atlas-orchestrate` | Fluxo completo: projeto, missão, claim, verify, submit, evidência |
| `atlas-pipeline` | DAG acíclico em `atlas.create_mission` / `atlas.get_mission` |
| `atlas-review` | `atlas.submit_task_review`; mesma conta, não dual-blind |
| `atlas-audit` | `atlas.export_evidence`; ledger e receipts do servidor |
| `atlas-context` | Upload de bytes; AST/OpenAPI no harness local |
| `atlas-ui` | Visual/WCAG no harness local; não são tools MCP |
| `atlas-surface` | Catálogo das 27 tools, identidade USER/ADMIN, transporte |

Contrato da superfície: 27 tools `atlas.*`, schema fechado, sem alias `atlas.*`. Identidade é a API key: conta `USER` opera projetos; conta `ADMIN` só gerencia keys e não lê conteúdo.

---

## Preflight local (antes do upload)

Rode `atlas preflight [dir]` antes de `atlas.begin_upload`/`atlas.request_verification` para barrar erro de sintaxe, suíte vazia, skip, teste trivial e falha de coleta/execução.

```bash
atlas preflight . --json
atlas preflight . --no-pytest --timeout 30
```

Flags: `--json` (relatório), `--no-pytest` (só AST), `--timeout <s>` (padrão 30 coleta / 60 execução). Exit codes: `0` OK, `1` falha determinística, `2` invocação/pré-requisito. Códigos: `NO_PYTHON_FILES`, `SYNTAX_ERROR`, `EMPTY_TEST_SUITE`, `SKIPPED_TEST_MARKER`, `TRIVIAL_TEST`, `PYTEST_COLLECTION_ERROR`, `PYTEST_FAILURE`, `PYTEST_SKIPPED_RUNTIME`, `PYTEST_TIMEOUT`.

Equivalência com o benchmark: `EMPTY_TEST_SUITE` ↔ `EMPTY_TEST_FILE`/`NO_TESTS_COLLECTED`; `SKIPPED_TEST_MARKER` ↔ `SKIPPED_TEST`; `TRIVIAL_TEST` ↔ `TEST_WITHOUT_ASSERTION`/`TRIVIAL_ASSERTION`; `PYTEST_COLLECTION_ERROR` ↔ `COLLECTION_ERROR`.

## Scripts locais

- `dag_validator.js`: aciclicidade e ondas (`node scripts/dag_validator.js tasks.json`)
- `merkle_verify.js`: local SHA-256 chain only, não Ed25519 (`node scripts/merkle_verify.js ledger.json`)
- `ast_slice.js`: local regex outline — interfaces multilinha TS, assinaturas JS, `def`/`class` Python (não é AST semântico) (`node scripts/ast_slice.js src/server.ts`)
- `wcag_check.js`: contraste e target size a partir de JSON/flags; não é CSS headless (`node scripts/wcag_check.js --fg="#ffffff" --bg="#111827" --width=44 --height=44`)

Rodam no harness. Não substituem `atlas.request_verification` nem `atlas.export_evidence`.

---

## Repositórios vinculados

Este pacote e [`LuizKarlos/atlas`](https://github.com/LuizKarlos/atlas) (servidor MCP + portal em `https://app.atlascommand.dev`) são oficialmente vinculados: o pacote ensina as 27 tools `atlas.*` do servidor. Compatibilidade: `@cli_atlas/cli@4.4.0` ↔ servidor com 27 tools.

Este repositório não é o servidor. Para hospedar o seu, use o repositório `atlas`.
