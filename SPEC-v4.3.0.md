# SPEC v4.3.0 — invariantes defensivos e matriz 1:1

**Status:** proposta da Fase 1 (documental) em 04/12/2026. Refina a skill única da v4.2.0 sem criar arquivo novo e sem alterar o kernel.
**Não autoriza:** runtime, deploy, `npm publish`, edição de `atlas/SKILL.md` ou abertura de PR. A fonte das assinaturas continua sendo o kernel `12d94e41`.

## 1. Problema medido

A skill 4.2.1 tem 76 linhas / 4.426 B e cabe no orçamento, mas os cinco invariantes de engenharia ocupam seis linhas de conselho e nenhuma instrução de teste. Nas autópsias do T1 o mesmo padrão se repete: `isinstance(x, int)` aceita `True`; soma monetária com `0.1 + 0.2`; `except Exception: pass` depois de escrita parcial; `import` abre conexão; e a leitura de `path` recusa o `tempdir` injetado pelo harness ou aceita `..` quando deveria recusar.

A skill não pode provar comportamento — isso é do kernel — mas pode impedir que o agente congele uma suíte que não cobre esses cinco modos de falha. Hoje ela não impede: `test_tree_sha256` é citado, e nenhuma linha obriga cobertura mínima antes do congelamento.

## 2. Arquitetura alvo

Mesmos três arquivos da v4.2.0; nenhuma referência nova.

| Arquivo | Teto atual | Teto v4.3.0 | Carregamento |
|---|---|---|---|
| `atlas/SKILL.md` | 120 linhas / 4.500 B | **115 linhas / 6.200 B** | sempre |
| `atlas/references/verification.md` | 50 linhas / 2.000 B | 50 linhas / 2.000 B | só em dúvida de recibo |
| `atlas/references/surface.md` | 90 linhas / 4.000 B | 90 linhas / 4.000 B | só em tool desconhecida |

O teto de linhas cai de 120 para 115 e o de bytes sobe de 4.500 para 6.200: o texto ganha densidade (matriz e playbook) sem virar lista de desejos. Baseline medida nesta branch: **76 linhas / 4.426 B**. Margem disponível: **+39 linhas / +1.774 B**.

Alocação prevista, medida com `wc -lc` depois de cada edição:

| Bloco | Linhas | Bytes | Destino |
|---|---:|---:|---|
| Invariantes reescritos (5 itens, um por linha) | 6 → 11 | +430 | substitui o bloco atual |
| Matriz 1:1 resumida (5 invariantes × 4 categorias) | +13 | +620 | nova seção curta |
| Respostas a `BLOCKED_AST_GUARD` / `MUTANT_SURVIVED` / `REJECT` | +9 | +520 | dentro de Red → Green e Revisão |
| Folga | +6 | +204 | margem para ajuste de frase |
| **Total** | **109** | **≈5.980** | dentro de 115 / 6.200 |

## 3. Os cinco invariantes, na forma que entra na skill

Cada item é uma regra executável, não um adjetivo. A redação final cabe em uma linha e substitui o bloco "Invariantes de engenharia" atual.

1. **Inteiro estrito:** dinheiro, quantidade e saldo são `int`; nenhum `float`, `Decimal` implícito ou divisão `/` no caminho monetário — use `//` e resto explícito.
2. **Bool não é int:** rejeite `bool` antes de validar `int` (`isinstance(x, bool)` primeiro; `type(x) is int` quando o contrato exige exatidão).
3. **Atomicidade:** uma transação por operação com `BEGIN IMMEDIATE` e `ROLLBACK` em qualquer exceção; em memória, `threading.Lock` cobrindo a leitura e a escrita, nunca só a escrita.
4. **Entrada imutável e import limpo:** não mute lista/dict recebidos; `import` não abre conexão, não lê ambiente e não cria arquivo.
5. **Path literal:** use exatamente o `path`/`tmpdir` injetado, aceite diretório externo ao cwd e recuse apenas `..` — nunca expanda `~`, nunca prefira o cwd.

A skill não repete o código do kernel: ela nomeia o padrão proibido e o teste que o pega.

## 4. Matriz 1:1 de invariantes, antes do Red

Antes de congelar `test_tree_sha256`, o artefato `tests/INVARIANT_MATRIX.md` precisa estar completo: uma linha por invariante e uma coluna por categoria obrigatória. Cada célula contém o `nodeid` de pelo menos um teste, ou `N/A: <razão>` quando a superfície não existe no artefato.

| Invariante | (a) Envenenamento de tipo | (b) Rollback sob exceção | (c) Concorrência real | (d) Pureza / injeção |
|---|---|---|---|---|
| I1 inteiro estrito | `True`, `-1`, `0`, `1.5`, `"10"`, `NaN`, `Inf` recusados com tipo correto | escrita inválida não deixa saldo parcial | 8 threads somam exatamente o total | mesma entrada ⇒ mesma saída; sem `float` no retorno |
| I2 bool ≠ int | `True`/`False` recusados antes de qualquer mutação | tipo inválido não abre transação | tentativas inválidas concorrentes não alteram estado | validação antes de qualquer efeito colateral |
| I3 atomicidade | entrada inválida no meio do lote ⇒ nada persiste | exceção na 2ª escrita ⇒ `rollback` chamado e estado intacto | `threading.Barrier(8)` sem lost update e sem saldo negativo | conexão/`store` injetado; nenhum banco ambiente |
| I4 imutabilidade | argumento não é mutado nem quando a operação falha | falha não deixa objeto de entrada alterado | entrada compartilhada entre threads permanece igual | `import` duas vezes não abre recurso nem escreve |
| I5 path literal | `""`, absoluto e `..` recusados; `tmp_path` externo aceito | falha de escrita não cria arquivo parcial | escritores concorrentes em arquivos distintos no mesmo diretório injetado | funciona fora do cwd, sem `~`, sem `os.chdir` |

Regras de preenchimento:

- `(a)` exige ao menos um caso por classe aplicável: `bool`, negativo, zero, não finito (`NaN`/`Inf` quando numérico), string vazia.
- `(b)` exige injeção de exceção **no meio** da operação, não na borda: chamada que falha depois de uma escrita bem-sucedida.
- `(c)` exige `threading.Barrier` com **≥ 8 threads** e resultado agregado exato; `sleep` para "dar tempo" não conta como sincronização.
- `(d)` exige relógio/rng/path injetados e ausência de efeito no `import`; teste que depende de `time.time()` real é reprovado.
- `N/A` só é aceito para `(b)` quando o artefato não tem operação mutável e para `(c)` quando não há estado compartilhado; a razão precisa citar o brief.
- Célula vazia, `assert True` ou teste que não exercita o invariante não conta. A matriz é pré-requisito do Red, não do Green: teste escrito depois do código não prova nada.

## 5. Red → Green com a matriz congelada

1. Preencher `tests/INVARIANT_MATRIX.md` e escrever os testes correspondentes.
2. **Red:** suíte contra o código atual, `verdict: FAILED`, `exit_code != 0`, `test_tree_sha256` registrado.
3. **Green:** alterar só `src/...`, manter bytes de teste, exigir `PASSED` e `receipt_id`.
4. Mudar teste depois do Green invalida a prova: novo Red, novo `test_tree_sha256`. Não existe "ajuste de teste" no Green.

Quando `strict_domain_guards` ou `mutation_gate` estiverem ligados no manifesto, o Green só é aceito com os gates aprovados: `BLOCKED_AST_GUARD` e `MUTANT_SURVIVED` são falha de entrega, não ruído.

## 6. Respostas determinísticas aos três sinais

| Sinal | O que a skill manda fazer | O que é proibido |
|---|---|---|
| `BLOCKED_AST_GUARD: <CODE> em <path>:<linha>` | abrir o arquivo na linha, corrigir o padrão (`float`, `except ... pass` sem `raise`/`rollback`, `isinstance(x, int)` sem guarda de bool, sintaxe), reenviar | desligar `strict_domain_guards`, mover o código para outro arquivo, "corrigir" o teste |
| `MUTANT_SURVIVED` com `survivors[].path` e `operator` | escrever o teste que distingue aquele comportamento, refazer o Red com novo `test_tree_sha256` | adivinhar linha/diff, reenviar o mesmo snapshot, aumentar `min_kill_ratio` |
| `REJECT` / `NEEDS_WORK` no review | ler `rationale` com path/linha, corrigir, abrir **nova** execução de revisão | reenviar o mesmo `review_execution_id`, reescrever o teste do revisor |

`MUTATION_GATE_NO_SITES` (nenhum sítio mutável) é tratado como escopo errado do snapshot: revisar `src/` antes de reenviar, nunca como aprovação.

## 7. Pacote, segredos e superfície

Sem mudança: mesmas listas de `.env`/chaves, mesmo `testzip()`, mesmas 27 tools, `same_account_review=true` continua não sendo dual-blind. A v4.3.0 não cria tool, referência ou campo de manifesto novo; consome os dois campos opt-in definidos em SPEC §22 do kernel.

## 8. Orçamento e medição

- Medir com `wc -lc atlas/SKILL.md` a cada edição; o gate é `linhas ≤ 115 && bytes ≤ 6200`.
- Contar bytes, não caracteres: acento em UTF-8 custa 2 B e o teto é de bytes.
- Se estourar, cortar primeiro o Apêndice e depois o Playbook — nunca a matriz nem os invariantes.
- `package.json` e frontmatter sobem para `4.3.0` na Fase 2, junto do teste de contrato `tests/skill_v430.test.js`.

## 9. Critérios de aceite (Fase 2)

- `atlas/SKILL.md` ≤ 115 linhas e ≤ 6.200 B, com os cinco invariantes em uma linha cada e a matriz referenciada.
- `tests/INVARIANT_MATRIX.md` modelo presente nos artefatos de exemplo, com as 4 categorias e a regra de `N/A`.
- Playbook cobre `BLOCKED_AST_GUARD`, `MUTANT_SURVIVED`, `MUTATION_GATE_NO_SITES` e `REJECT`/`NEEDS_WORK`.
- `test_tree_sha256`, `.env`, `testzip`, `submit_task_review` e Boletim continuam presentes.
- Nenhuma linha depende de nome interno de CLI; vale para qualquer harness MCP.
- `npm test` verde, incluindo o teste de orçamento da skill.

## 10. Não-objetivos

- Não criar quarta referência, `docs/` novo ou skill separada.
- Não alterar `atlas/references/surface.md` (27 tools) nem o texto de ADMIN.
- Não prometer que a skill impede bug: ela impede congelar suíte sem cobertura mínima; a prova continua no kernel.
- Não editar `atlas/SKILL.md` nesta fase: a fusão é Fase 2, após o Gate 1.

## Empacotamento fail-closed e terminalidade

- O snapshot é produzido exclusivamente por `.atlas_tools/pack_snapshot.py`; montagem manual de ZIP/base64 é proibida.
- No Green, `src/` não pode estar vazio; o packer valida `zipfile.testzip()` e `base64(validate=True)` antes de imprimir e sai != 0 em qualquer falha.
- A resposta final só é aceita após `submit_task_result` e `export_evidence`; parar em texto sem submit é tarefa não entregue.
