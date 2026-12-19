# Arquitetura e compatibilidade

[Início](../README.md) · [Uso no Paseo](paseo.md) · [Catálogo](catalogo.md) · [Contrato](../contracts/interface-contract.md)

**Decisão da versão 0.1.0.** Os papéis não fixam provedor, modelo ou esforço. As regras de execução ficam em módulos Node. A CLI usa um único adaptador, o do Paseo. Trocar o modelo de uma nova demanda é uma decisão de configuração. Trocar o ambiente que gerencia as sessões exige integrar e validar outro adaptador.

## Quatro termos que mudam a decisão

| Termo | O que significa aqui | Exemplo |
|---|---|---|
| ADE | Ambiente de desenvolvimento com agentes. Organiza projetos, espaços, sessões e acompanhamento. | Paseo, T3 Code, Orca |
| Harness | Executor que conduz uma sessão de agente, oferece ferramentas e aplica modos de permissão. | Codex CLI, OpenCode, Claude Code |
| Provedor no Paseo | Integração que permite ao Paseo operar um executor. O identificador vai no campo `provider` do plano. | `codex` ou `opencode` |
| Modelo e esforço | Opções de inferência aceitas por aquela integração e permitidas pelo plano. | Um `id` e um item de `thinkingOptionIds` do catálogo local |

Um **papel** é a responsabilidade atribuída à sessão, como escrever um teste. A **instância** é a execução concreta, identificada por `executionId`. Duas instâncias podem usar o mesmo modelo. Para revisar, precisam ter identidade e contexto independentes dos autores.

## Componentes e fronteiras

```mermaid
flowchart TB
  U[Responsável pelo produto] -->|Escopo e permissões| C[Coordenador]
  S[Skills e papéis] -->|Procedimentos e critérios| C
  C -->|Plano e decisões| CLI[CLI da Fábrica]
  CLI --> K[Núcleo Node.js]
  K -->|Leitura e gravação| R[Checkpoints no alvo]
  K -->|Catálogo e atribuições| A[Adaptador Paseo]
  A --> P[CLI e daemon do Paseo]
  P --> H1[Sessão Codex]
  P --> H2[Sessão OpenCode]
  H1 -->|Arquivos autorizados| T[Projeto alvo]
  H2 -->|Leitura ou alterações autorizadas| T
  P -->|Identidade e resultados| A
  A -->|Observações| K
  K -->|Inventário e provas| T
  K -->|Revisão aprovada| C
  C -->|Entrega Git autorizada| G[Ship e GitHub]
```

As duas sessões são um exemplo. O fluxo pode usar o mesmo provedor em instâncias separadas. O projeto não requer um segundo daemon nem um banco de dados para registrar o progresso.

| Componente | Decisão ou controle | Implementação |
|---|---|---|
| Entrada | Interpreta o comando, abre a execução no caminho real e confere o ID. | [CLI](../bin/factory.mjs) |
| Alinhamento e preparação | Preserva decisões, bloqueia dúvidas e escolhe a rota. Na completa, verifica os cinco documentos e as leituras independentes. | [Alinhamento](../core/alignment.mjs) · [Preparação](../core/planning.mjs) |
| Seleção e concorrência | Filtra opções e verifica dependências, capacidade, tentativas, arquivos e recursos compartilhados. | [Seleção](../core/selection.mjs) · [Agendamento](../core/scheduler.mjs) |
| Envio e reconciliação | Reserva a intenção antes de iniciar a sessão, vincula identidade, confere o retorno e detecta mudanças fora do escopo. | [Despacho](../core/dispatch.mjs) · [Paseo](../adapters/paseo.mjs) |
| Mudança comportamental | Compara o conteúdo do alvo, executa os testes e vincula o RED e o GREEN ao mesmo teste. | [Fatia](../core/slice.mjs) · [Prova](../core/proof.mjs) |
| Integração | Fixa a revisão local, confere os dois eixos e os controles do validador, depois permite a promoção. | [Onda](../core/wave.mjs) · [Revisão](../core/review.mjs) · [Validação](../core/validation.mjs) |
| Persistência | Mantém checkpoints versionados, sintetiza resultados e permite consultar o histórico importado. | [Armazenamento](../core/store.mjs) · [Síntese](../core/summary.mjs) · [Importação](../core/legacy.mjs) |
| Entrega | Verifica a passagem para Git e a triagem pós-entrega. | [Passagem](../core/handoff.mjs) · [Ship](../ship/SKILL.md) · [Retrospectiva](../core/retro.mjs) |

### Como uma atribuição atravessa o sistema

Considere o teste do [exemplo de filtro](paseo.md). `ativos-1` é o `runId` da demanda. A tarefa `slice` recebe a atribuição `SliceRED`. O agente escreve `ativos.test.mjs`. O campo `executionId` identifica a sessão criada no Paseo. Uma nova tentativa recebe outra identidade. O hash da revisão associa o resultado aos arquivos observados.

1. O coordenador define as opções permitidas e confere o acesso real. O núcleo solicita o catálogo e escolhe uma opção elegível. `requested` registra preferências, `choice` registra a escolha e `observed` preserva o que o adaptador conseguiu observar.
2. O núcleo grava `intent` antes do envio à sessão. Se faltar a resposta, `collect` tenta localizar a execução original pelo ID ou pelos rótulos e pelo espaço. Ambiguidade ou ausência de confirmação mantém a incerteza.
3. Durante a coleta, o adaptador inspeciona a execução e lê o retorno. O núcleo confere identidade, revisão e mudanças. Uma mensagem final precisa satisfazer o formato da atribuição. Um agente que terminou de responder pode ter produzido uma prova inválida.
4. Após a aceitação de GREEN, `integrate` fixa a revisão da fatia que já está na árvore local. A revisão técnica e a de requisitos podem ocorrer em paralelo. A validação aguarda as duas. Conteúdo alterado pode tornar o resultado `STALE`.

Os checkpoints em `.factory/runs/<id>/` permitem retomar uma demanda no alvo original. O registro do Progress e o histórico de mensagens ajudam a navegar pela execução. A CLI consulta os arquivos do alvo para decidir se a aprovação ainda vale. Um checkpoint não substitui uma cópia dos arquivos do produto.

## Compatibilidade

Leia as qualificações abaixo como evidência do **projeto**. As listas dos fabricantes descrevem o que cada ambiente oferece. A presença em uma dessas listas, isoladamente, não certifica a Fábrica.

### Ambientes de desenvolvimento

| ADE ou forma de uso | Situação na Fábrica | O que isso permite |
|---|---|---|
| [Paseo Desktop](https://paseo.sh/docs) no Windows | Integração exercitada com a versão 0.21.2 | Catálogo, espaços locais, envio, coleta, retomada, revisão e validação em demandas acompanhadas. Ver [provas](execucao.md) e [piloto](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/piloto.md). |
| Paseo em outro sistema | Caminho de CLI previsto pelo adaptador | Fora do Windows, ele chama `paseo` pelo PATH. CI no Ubuntu e ensaios no WSL não comprovam o ciclo completo com o daemon e todos os provedores nesses sistemas. |
| [T3 Code](https://github.com/pingdotgg/t3code) | Sem adaptador próprio no repositório | Pode servir para consultar os procedimentos. Executar a CLI atual em seu terminal ainda delega ao Paseo. |
| [Orca](https://orca.dev/) | Sem adaptador próprio no repositório | A existência de sessões e worktrees no ADE não implementa a passagem de identidades e provas da Fábrica. |
| Terminal sem Paseo | Uso parcial | Leitura dos documentos, testes do projeto, instalação, consulta de versão e operações locais como `begin` e `summary`. Os envios e a consulta de sessões dependem do adaptador. |

### Harnesses e provedores

| Executor | Evidência disponível | Limite da afirmação |
|---|---|---|
| Codex CLI 0.177.4 pelo Paseo | Parecer independente no ensaio T-008 e autoria de documentos da rota completa no laboratório. | A versão indica a máquina de referência. Confirme modelos, modos e esforço de cada sessão. |
| OpenCode 2.5.1 pelo Paseo | Parecer no mesmo ensaio e duas leituras independentes da documentação na preparação estrutural. | As permissões necessárias para implementar e testar devem ser verificadas à parte. |
| OMP | O [UsefulSkills](https://github.com/rronqui/UsefulSkills) é a referência de origem. A integração atual usa o adaptador Paseo. | Os perfis e a configuração originais do OMP não são pré-requisitos da Fábrica. A disponibilidade local de OMP não comprova o ciclo completo. |
| Claude Code, Pi, Copilot e outros executores | Avaliação por ambiente. Consulte os [provedores do Paseo](https://paseo.sh/docs/supported-providers) e o catálogo da instalação. | Sem prova de ponta a ponta neste projeto. Se a interface não fornecer os campos obrigatórios, a opção não será elegível. |

A versão dos executores acima é a registrada na [validação do laboratório](execucao.md). Não representa uma exigência de versão mínima ou uma garantia para versões posteriores. A prova de uma tarefa também não atesta o modelo físico usado pelo serviço remoto.

### Escolha de modelo e esforço

O coordenador fornece `allowedProviders` e `options` no plano. O núcleo compara a lista com o catálogo na hora do envio.

1. Elimina provedores sem autorização ou indisponíveis, pares de modelo e esforço ausentes, opções sem modo e opções sem as capacidades necessárias. As atribuições exigem leitura. As de escrita exigem `write`. RED, GREEN e validação exigem `test`.
2. Se houver `maxCost`, descarta opções sem custo informado ou com valor acima do teto. O campo filtra o custo declarado **por opção**. Não mede a fatura nem garante um orçamento total. Sem base de preço comparável, o coordenador deve preservar a incerteza.
3. Entre as elegíveis, prioriza o perfil solicitado, depois a preferência de provedor quando houver e, em seguida, o menor custo conhecido. `development`, `reasoning` e `review` são preferências de trabalho. Não definem a identidade nem o isolamento do executor.

**Exemplo.** Uma opção de leitura com perfil `review` pode avaliar o código. Para validar executando testes, é preciso também `test`. Se nenhuma opção cumprir a exigência, o envio para com `No eligible candidate`. Mudar o nome do papel não concede a permissão ausente.

### Verificar uma nova combinação

1. Registre SO, versões, provedor, modo e capacidades autorizadas. Confira `paseo --json provider ls` e `paseo --json provider models -- PROVEDOR`.
2. Em um alvo descartável, valide uma atribuição de leitura. Confira o diretório, a identidade, o formato da resposta e a revisão. Compare o solicitado com a escolha e os campos efetivamente observados.
3. Para anunciar suporte de escrita, rode o [exemplo completo](paseo.md) com teste real, revisão por instâncias distintas e validação. Retome uma atribuição após encerrar o processo do coordenador e confira que ela não foi duplicada.
4. Registre falhas, limites e condições de retorno. Para outro ADE, implemente e teste as operações equivalentes a `catalog`, `workspace`, `start`, `find`, `inspect`, `parseResult` e `cancel`. Integre a seleção do adaptador à CLI. Consulte [testes do adaptador](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/tests/paseo.test.mjs) e [testes do despacho](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/tests/dispatch.test.mjs).

## Limites operacionais

O projeto inclui guias para várias tecnologias. A prova comportamental automatizada desta CLI usa Node e arquivos `.test.mjs`. Um guia de PostgreSQL ou React não equivale a um executor universal de testes. O GitHub Actions valida o repositório em Windows e Linux, sem precisar abrir sessões pagas do Paseo.

Os testes de hospedagem e reversão ocorreram em ambientes isolados. A entrega de uma aplicação não concede acesso a um host. Deploy ou operação de infraestrutura exigem alvo, escopo, permissão e recuperação próprios. Consulte o [contrato](../contracts/interface-contract.md) para os limites de responsabilidade.
