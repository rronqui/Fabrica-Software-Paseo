# Arquitetura e compatibilidade

[Início](../README.md) · [Uso no Paseo](paseo.md) · [Catálogo](catalogo.md) · [Contrato](../contracts/interface-contract.md)

Desde a versão 0.1.0, os papéis descrevem responsabilidades e a escolha de provedor, modelo e esforço fica na configuração da execução. As regras ficam no núcleo Node.js. O Paseo é a única integração da CLI para operar sessões.

## Funcionamento no ambiente do usuário

**A Fábrica deverá funcionar sem depender de isolamento ou de permissões especiais de leitura, escrita e execução.**

O usuário deve poder instalar e operar a Fábrica com as permissões comuns do seu ambiente. O motor deve coordenar tarefas simultâneas e evitar conflitos de escrita sem exigir contas separadas, privilégios administrativos ou ambientes isolados por agente.

## Política por projeto

O [editor](configuracoes.md) roda como plugin do Paseo. O servidor valida a conta, a permissão de gestão e o workspace a cada operação. Painel e CLI usam `project-service.mjs` para prévia, confirmação e recuperação. O motor resolve o cadastro pessoal, o documento privado e as restrições do repositório em `project-config.mjs`. Uma revisão condiciona a escrita sob exclusão. A abertura de uma demanda e a gravação compartilham a trava do projeto. O Monitor continua somente para leitura.

### Catálogo e concessões

O plugin consulta a API do Paseo com a conta do chamador e a pasta aberta. `server/catalog.ts` separa provedores, modelos, esforços e modos, guarda apenas dados normalizados em memória e pagina a resposta. Uma worktree vinculada compartilha a política com a raiz principal. A consulta de oferta usa a própria pasta da worktree. Nenhum serviço adicional acompanha os provedores.

`core/project-catalog.mjs` reutiliza a política do roteamento para projetar atividades elegíveis no rascunho e comparar as configurações salva e proposta. A projeção representa uma hipótese estrutural, sem criar demanda. Para revisar e aplicar mudanças que requerem novos destinos, o servidor consulta a oferta fora da trava e o núcleo confere novamente a revisão e a prévia durante a escrita. O despacho continua responsável por verificar a oferta no contexto real.

`core/project-grants.mjs` lê reservas privadas por projeto. O editor verifica a conta proprietária pelo SDK do Paseo e confirma a oferta do host e da pasta. O núcleo valida a combinação na revisão vigente e reserva o ID. A CLI local continua disponível para o operador. A autorização para cadastrar pertence à conta. O destino confirmado passa a integrar a política compartilhada. A revogação altera a revisão efetiva e pode vetar efeitos futuros. O [contrato](../contracts/interface-contract.md#editor-do-projeto) descreve as operações e a [recuperação](recovery.md#retornar-ao-formato-anterior-do-projeto) trata formatos anteriores.

## Estado local e fronteira do Monitor

O motor continua responsável pelas transições em `.factory/runs/<id>/` no projeto. A instalação usa `.factory-install/` no destino para manifesto, originais, transações e cópias do plugin. Os [hooks](installation.md) usam a área de transações na raiz do projeto ou, para hooks externos autorizados, no pai do diretório de hooks. Nenhum desses fluxos exige preparar ou escrever em `.omp`. O [Ship](cli.md) conserva a leitura condicional de provas antigas.

Na regra 2, a [verificação de registro](../core/registration.mjs) confere a cadeia e a visibilidade do workspace antes do trabalho real. A [coordenação externa](cli.md#registro-da-demanda) e os [eventos de produção](../core/production.mjs) usam a mesma cadeia de gerações. O núcleo confere o plano e as dependências das tarefas. O registro manual preserva as atribuições e as provas do motor.

Após uma mutação real, a CLI tenta [sincronizar os canais](../core/monitor-sync.mjs) em paralelo. `tracking.complete` exige confirmação do Progress e do Monitor na mesma geração e nova conferência local do corte. A indisponibilidade de um canal deixa o acompanhamento incompleto. O checkpoint continua sendo a referência para o relatório e a exportação F9.

O [Monitor V2](monitor.md) usa o protocolo de leitura v1. No host selecionado, `monitor.portfolio` e `monitor.portfolio.watch` fornecem a visão de projetos. A CLI resolve a referência da edição com `monitor.resolve`, confere `monitor.read` e verifica gerações posteriores ao último recibo por páginas de até 50 quadros de `monitor.replay`. Só a sincronização pela CLI grava `monitor-receipt.json`. Consultar o painel, o catálogo ou o selo preserva o estado da demanda.

1. O servidor usa a capacidade atual do chamador. No SDK 0.22.4, percorre `entries` e `pageInfo` de `context.paseo.workspaces.list()` e confirma o alvo antes de ler e de responder ou emitir. A ausência de `account` e `origin` não identifica uma conta comum. Nome, alias, caminho recebido ou vínculo do Progress não conferem acesso.
2. Catálogo, assinaturas e referências de navegação ficam restritos ao chamador. Só saem campos públicos. Sem autorização comprovável, a resposta não traz dados. Uma revogação limpa a vista mesmo que a geração não tenha mudado. O encerramento da última assinatura libera os observadores.
3. O cliente descarta respostas atrasadas de outro host, contexto ou edição. Só um gesto explícito pode abrir uma sessão existente com vínculo reconfirmado. Aprovar, retomar e promover permanecem fora do [contrato de leitura](../contracts/interface-contract.md#monitor-014).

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
| Seleção e concorrência | Filtra opções pelo percurso do run e verifica dependências, capacidade, tentativas, arquivos e recursos compartilhados. | [Seleção legada](../core/selection.mjs) · [Decisão roteada](../core/routing-decision.mjs) · [Agendamento](../core/scheduler.mjs) |
| Envio e reconciliação | Reserva a intenção antes de iniciar a sessão, vincula identidade, confere o retorno e detecta mudanças fora do escopo. | [Despacho](../core/dispatch.mjs) · [Paseo](../adapters/paseo.mjs) |
| Mudança comportamental | Compara o conteúdo do alvo, executa os testes e vincula o RED e o GREEN ao mesmo teste. | [Fatia](../core/slice.mjs) · [Prova](../core/proof.mjs) |
| Integração | Fixa a revisão local, confere os dois eixos e os controles do validador, depois permite a promoção. | [Onda](../core/wave.mjs) · [Revisão](../core/review.mjs) · [Validação](../core/validation.mjs) |
| Persistência | Mantém checkpoints versionados, sintetiza resultados e permite consultar o histórico importado. | [Armazenamento](../core/store.mjs) · [Síntese](../core/summary.mjs) · [Importação](../core/legacy.mjs) |
| Entrega | Verifica a passagem para Git e a triagem pós-entrega. | [Passagem](../core/handoff.mjs) · [Ship](../ship/SKILL.md) · [Retrospectiva](../core/retro.mjs) |

### Da fonte autorizada à revisão integrada

A [referência local](../core/references.mjs) liga a raiz física do projeto ao caminho relativo, ao SHA-256 dos bytes e às linhas inclusivas da evidência. A leitura confere o escopo antes de abrir o arquivo e verifica a identidade durante a captura. Rejeita links, junções e caminhos privados. Uma captura pode servir à mesma verificação. Após uma espera ou troca de origem, confira de novo. Um hash identifica conteúdo e a autorização vem do responsável.

- O [mapa de impacto](../core/impact.mjs) percorre as dependências no sentido inverso para localizar consumidores diretos e transitivos. Enumera os módulos diretamente em cada pasta permitida. Declare subpastas separadamente. A lista de arquivos exatos não detecta adições fora dela. O leitor de ESM estático e contratos declarados nunca executa o alvo. Relações incertas ficam em `gaps`.
- A [memória local](../core/memory.mjs) é opcional e independente do mapa. O responsável confere o manifesto e as revogações por canal independente em cada sessão. O índice privado e reconstruível fica fora do inventário em `.factory/runs/.memory-v1/index.json`. A escrita usa exclusão própria e troca de arquivo. A consulta revalida a origem e resolve substituições, revogações e conflitos antes de limitar resultados. Texto recuperado é evidência e nunca comanda ferramentas.
- A [cobertura](../core/impact-coverage.mjs) vincula o campo opcional `impact` ao plano local v2, ao recorte, às relações e às decisões. A abertura reconfere a base sob exclusão antes de salvar. Após a abertura, o plano fica congelado. A retomada preserva as decisões vinculadas e dispensa o índice. A comparação mantém as obrigações originais mesmo quando uma importação desaparece.

O mapa, a memória e a comparação em `shared` dispensam Git. Em `worktree`, antes da promoção, a comparação consulta o Git local em leitura para conferir base e posse da árvore global antes e depois da análise. Inventários idênticos não bastam. Após a promoção, valem a raiz original, o recibo e o inventário confirmado, sem exigir Git ou árvores auxiliares.

Permissões comuns permitem operar offline. Outro processo sob a mesma conta pode interferir nos arquivos ou no ambiente. A CLI não autentica a decisão externa nem detecta sozinha uma revogação. Sem prova atual, prossiga sem memória. Preserve consultas, manifesto, índice e excertos fora do plano, dos envios e da distribuição. Consulte os [limites e formatos](../contracts/interface-contract.md#v013-contrato) e a [análise de ameaças](../plan.md#v013-ameacas).

### Condução local por geração

Na abertura de um plano local v2 por `run` ou `begin`, a política v3 registra a regra 2 e o teto de autonomia. O [condutor](../core/factory-run.mjs) consulta a fase, as pendências e a próxima ação. O [agendador](../core/factory-scheduler.mjs) conserva a seleção por dependências, recursos e vagas. Sob exclusão, o núcleo reconfirma a geração, os vínculos, a revisão e a política vigente antes de produzir efeitos. Se outro processo avançou, relê a geração vencedora. O diário protege a aplicação dos lotes.

A [recuperação](../core/factory-recovery.mjs) separa a causa comprovada da permissão para agir. A intenção durável mantém a vaga enquanto houver incerteza. O condutor libera a exclusão durante a espera e antes de atualizar o [Progress](../adapters/progress.mjs). O [relatório](../core/factory-report.mjs) usa as transições confirmadas até o corte da leitura. A projeção não cria checkpoints e o histórico de capacidade continua separado por regra.

O [sincronizador do Progress](../core/progress-sync.mjs) usa a [projeção](../core/progress-projection.mjs) da geração confirmada. No Paseo, identifica a sessão, o workspace e a pasta de origem pelo contexto do agente e confere o inventário do host local e a identidade física da pasta. O [vínculo explícito](../contracts/interface-contract.md#progress-automatico) pode indicar uma reserva na pasta da coordenação, distinta da raiz do alvo. A CLI consome `FABRICA_PROGRESS` antes de iniciar filhos. Uma observação de atividade pode atualizar o detalhe em modo manual sem autorizar trabalho.

A exclusão entre processos da Fábrica cobre primeiro a demanda e depois a pasta canônica do painel, inclusive antes de existir um ticket. O adaptador reconfirma a origem antes da escrita. Título, ticket e marca visível única permitem conferir a resposta por releitura. O arquivo `progress.json` registra atomicamente intenções e confirmações para [recuperação](recovery.md#recuperar-o-acompanhamento). Leitura e escrita no Paseo são operações separadas. Uma troca externa nesse intervalo pode passar despercebida. A marca pública pressupõe coordenação e lançador confiáveis.

Em `shared`, os autores entregam propostas e o núcleo confere as escritas com permissões comuns. `worktree` é opcional. Esse controle detecta divergências observáveis e pressupõe máquina e operador confiáveis. Um processo com os mesmos direitos pode ler provas locais ou alterar o ambiente. Consulte as [fronteiras de confiança](../plan.md) e o [contrato](../contracts/interface-contract.md) §22.

### Como uma atribuição legada atravessa o sistema

Considere o teste do [exemplo de filtro](paseo.md). `ativos-1` é o `runId` da demanda. A tarefa `slice` recebe a atribuição `SliceRED`. O agente escreve `ativos.test.mjs`. O campo `executionId` identifica a sessão criada no Paseo. Uma nova tentativa recebe outra identidade. O hash da revisão associa o resultado aos arquivos observados.

1. O coordenador define as opções permitidas e confere o acesso real. O núcleo solicita o catálogo e escolhe uma opção elegível. `requested` registra preferências, `choice` registra a escolha e `observed` preserva o que o adaptador conseguiu observar.
2. O núcleo grava `intent` antes do envio à sessão. Se faltar a resposta, `collect` tenta localizar a execução original pelo ID ou pelos rótulos e pelo espaço. Ambiguidade ou ausência de confirmação mantém a incerteza.
3. Durante a coleta, o adaptador inspeciona a execução e lê o retorno. O núcleo confere identidade, revisão e mudanças. Uma mensagem final precisa satisfazer o formato da atribuição. Um agente que terminou de responder pode ter produzido uma prova inválida.
4. Após a aceitação de GREEN, `integrate` fixa a revisão da fatia que já está na árvore local. A revisão técnica e a de requisitos podem ocorrer em paralelo. A validação aguarda as duas. Conteúdo alterado pode tornar o resultado `STALE`.

Os checkpoints em `.factory/runs/<id>/` permitem retomar uma demanda no alvo original. O registro do Progress e o histórico de mensagens ajudam a navegar pela execução. A CLI consulta os arquivos do alvo para decidir se a aprovação ainda vale. Um checkpoint não substitui uma cópia dos arquivos do produto.

## Compatibilidade

As provas históricas valem para os ambientes e as tarefas registrados. A elegibilidade roteada é avaliada para cada destino e atribuição. O catálogo do fornecedor informa a oferta disponível.

### Ambientes de desenvolvimento

| ADE ou forma de uso | Situação na Fábrica | O que isso permite |
|---|---|---|
| [Paseo Desktop](https://paseo.sh/docs) no Windows | Integração legada exercitada com a versão 0.21.2 | Catálogo, espaços locais, envio, coleta, retomada, revisão e validação em demandas acompanhadas. Ver [histórico de execução](execucao.md#g1-aprovado-no-escopo-local-da-f1). |
| Paseo em outro sistema | Caminho de CLI previsto pelo adaptador | Fora do Windows, ele chama `paseo` pelo PATH. CI no Ubuntu e ensaios no WSL não comprovam o ciclo completo com o daemon e todos os provedores nesses sistemas. |
| T3 Code e Orca | Sem integração de sessões com a Fábrica | Os guias podem ser consultados nesses ambientes. A CLI continua usando Paseo para operar sessões. |
| Terminal sem Paseo | Operações locais | Instalação, versão, abertura e retomada manuais de ensaio, histórico local de `track` e leituras como `report`, `status`, `summary` e `balance`. Diagnósticos que consultam o catálogo e operações de sessão dependem do adaptador. |

### Harnesses e provedores

| Executor | Evidência disponível | Limite da afirmação |
|---|---|---|
| Codex CLI 0.177.4 pelo Paseo | Parecer independente no ensaio T-008 e autoria de documentos da rota completa no laboratório. | A versão indica a máquina de referência. Confirme modelos, modos e esforço de cada sessão. |
| OpenCode 2.5.1 pelo Paseo | Parecer no mesmo ensaio e duas leituras independentes da documentação na preparação estrutural. | As permissões necessárias para implementar e testar devem ser verificadas à parte. |
| OMP | O [UsefulSkills](https://github.com/rronqui/UsefulSkills) é a referência de origem. A integração atual usa o adaptador Paseo. | Os perfis e a configuração originais do OMP não são pré-requisitos da Fábrica. A disponibilidade local de OMP não comprova o ciclo completo. |
| Claude Code, Pi, Copilot e outros executores | Avaliação por ambiente. Consulte os [provedores do Paseo](https://paseo.sh/docs/supported-providers) e o catálogo da instalação. | Sem prova de ponta a ponta neste projeto. Se a interface não fornecer os campos obrigatórios, a opção não será elegível. |

A versão dos executores acima é a registrada na [validação do laboratório](execucao.md). Não representa uma exigência de versão mínima ou uma garantia para versões posteriores. A prova de uma tarefa também não atesta o modelo físico usado pelo serviço remoto.

### Seleção legada

O coordenador fornece `allowedProviders` e `options` no plano. O núcleo compara a lista com o catálogo na hora do envio.

1. Elimina provedores sem autorização ou indisponíveis, pares de modelo e esforço ausentes, opções sem modo e opções sem as capacidades necessárias. As atribuições exigem leitura. As de escrita exigem `write`. RED, GREEN e validação exigem `test`.
2. Se houver `maxCost`, descarta opções sem custo informado ou com valor acima do teto. O campo filtra o custo declarado **por opção**. Não mede a fatura nem garante um orçamento total. Sem base de preço comparável, o coordenador deve preservar a incerteza.
3. Entre as elegíveis, prioriza o perfil solicitado, depois a preferência de provedor quando houver e, em seguida, o menor custo conhecido. `development`, `reasoning` e `review` são preferências de trabalho. Não definem a identidade nem o isolamento do executor.

**Exemplo.** Uma opção de leitura com perfil `review` pode avaliar o código. Para validar executando testes, é preciso também `test`. Se nenhuma opção cumprir a exigência, o envio para com `No eligible candidate`. Mudar o nome do papel não concede a permissão ausente.

## Roteamento local

Abra um novo run autorizado de entrega local com `"routing": {}` e omita `options`. A estratégia herdada é `balanced`. Sem `routing`, a CLI usa a seleção legada por `options`. O único adaptador aceito é `paseo`, também usado quando o plano omite `adapter`. Confira a abertura com os exemplos fictícios em um perfil descartável. A abertura local grava a política congelada e ainda deixa o run sem jobs. [Ensaio local](../README.md#ensaio-roteado) · [Contrato do ensaio](../contracts/interface-contract.md#v090-t16-contrato)

### Política, seleção e executor

| Responsabilidade | Fontes e limites |
|---|---|
| Política | Os padrões vêm da distribuição confiável. O cadastro pessoal em `~/.config/fabrica/routing.json` define os destinos aprovados. A abertura cruza as restrições por interseção, aplica os limites mais restritivos e congela política e preferências. O plano e o arquivo opcional `.factory/routing.json` do alvo podem restringir a autorização. Mudanças nas fontes vivas podem vetar envios. |
| Seleção | O núcleo cruza o snapshot com a etapa, o escopo, o risco, a classe de dados e a oferta. `exact` é obrigatório quando declarado. As preferências seguem a ordem demanda, preferência pessoal por atribuição, quando o cadastro a declara, preferência pessoal para a raiz, preferência pessoal global e padrão. [Precedência por atribuição](#precedencia-por-atribuicao) `balanced` usa custo comparável na rotina, classe adequada no desenvolvimento e qualidade em arquitetura, revisão crítica e alto risco. |
| Executor | O adaptador Paseo observa a oferta e o workspace. O núcleo confere a conexão e autoriza apenas a escolha feita, sujeita a veto nas guardas de envio. A reserva grava a decisão antes de iniciar. A coleta usa o vínculo original entre tentativa, sessão e revisão. |

Mantenha o cadastro regular no perfil privado e confiável do operador, fora do alvo, sem links ou redirecionamentos, com dono e escrita restrita em POSIX ou ACL privada em Windows. O snapshot e seu digest registram a política e sua integridade. A autorização para efeitos depende das guardas e das fontes confiáveis vigentes. O alvo e as observações do executor são entradas não confiáveis. [Abertura e fontes](../contracts/interface-contract.md#v090-routing-schema) · [Despacho](../contracts/interface-contract.md#v090-routing-dispatch)

O operador declara o ID do host em `FABRICA_ROUTING_HOST_ID` e a classe dos dados acessíveis ao executor em `FABRICA_ROUTING_DATA_CLASS`. Na descoberta inicial, a Fábrica lista workspaces existentes e compara raízes canônicas na autoridade autorizada. Com várias entradas para a mesma raiz, só o ID válido e único do contexto confiável do Paseo pode desempatar. A primeira intenção fixa autoridade, raiz e workspace. Cada nova intenção registra o recibo da etapa e os envios seguintes validam o mesmo vínculo, inclusive após ausência comprovada. A coleta confere o retorno observado, inclusive provedor, modelo, esforço e modo, antes de aceitar a execução. [Resolução e coleta](../contracts/interface-contract.md#v090-resolucao-workspace) · [Contrato de operação](../contracts/interface-contract.md#v090-t15-contrato)

### Oito atribuições roteadas

As instruções limitam o trabalho de cada atribuição ao escopo concedido. A escrita, quando prevista, cobre os arquivos autorizados da etapa. A permissão de teste é específica da etapa. Na coleta, a Fábrica compara o estado final e recusa alterações indevidas. Essa conferência não restringe as operações no sistema nem detecta efeitos transitórios. A distribuição fixa a matriz e os nomes dos pisos. O snapshot preserva os valores dos pisos e das restrições do run. [Matriz normativa](../contracts/interface-contract.md#v090-routing-decision)

| Atribuição | Resultado e momento | Escrita | Teste | Preferência de classificação em risco baixo |
|---|---|---|---|---|
| `draft` | Produz os documentos da rota completa. | Documentos | Vedado | Economia |
| `requirements` | Confere os documentos contra o pedido. | Vedada | Vedado | Economia |
| `architecture` | Confere os documentos quanto a fronteiras e compatibilidade. | Vedada | Vedado | Qualidade |
| `RED` | Demonstra a falha esperada antes da implementação. | Testes | Exigido | Classe mais próxima de 2 |
| `GREEN` | Implementa o comportamento com o teste aprovado preservado. | Fontes | Exigido | Classe mais próxima de 2 |
| `review-technical` | Examina riscos técnicos da revisão integrada. | Vedada | Vedado | Qualidade |
| `review-requirements` | Confere a revisão integrada contra os requisitos. | Vedada | Vedado | Qualidade |
| `validate` | Executa os controles da revisão com os dois pareceres vigentes. | Vedada | Exigido | Classe mais próxima de 2 |

Risco alto eleva o piso conforme a política e prioriza qualidade entre as opções ainda elegíveis após as preferências. A classificação usa menor custo quando os preços do grupo comparado têm a mesma unidade e moeda. Empates restantes seguem a ordem do cadastro. Os papéis de cada etapa estão no [catálogo](catalogo.md#os-doze-papéis).

<a id="precedencia-por-atribuicao"></a>

### Precedência por atribuição

Sem `preferByAssignment` no cadastro pessoal, a abertura congela o snapshot `version: 1` e a cadeia tem quatro origens. Com o mapa válido, a abertura resolve cada alias, confere todas as entradas e congela em `assignmentPreferences` o ID canônico de cada chave. Uma referência válida cujo destino não sobreviveu às restrições, ao `exact` ou ao custo da abertura fica marcada como indisponível, sem copiar dados do destino excluído. O snapshot passa a `version: 2`, e o digest cobre o mapa.

| Posição | Origem | Entrada |
| ---: | --- | --- |
| 1 | `demand` | Preferência explícita da demanda |
| 2 | `personalAssignment` | Destino do mapa congelado para a etapa solicitada |
| 3 | `personalProject` | Preferência pessoal da raiz canônica |
| 4 | `personalGlobal` | Preferência geral do operador |
| 5 | `defaults` | Preferência distribuída |

A decisão filtra primeiro escopo, dados, piso e teto, consulta a oferta uma única vez e remove os rejeitados. Sobre os elegíveis, cada origem restringe o conjunto quando a interseção não é vazia (`applied`). Caso contrário, mantém o conjunto anterior (`incompatible`). Origem sem preferência para a etapa fica `absent`. Nenhuma origem posterior reintroduz um destino descartado. O restante é classificado por `balanced`, como na [matriz das atribuições](#oito-atribuições-roteadas). Simulação, explicação, despacho e verificação de recibos usam a mesma função pura, e o histórico é julgado com o mapa congelado, sem o catálogo nem o cadastro atuais. O veto ao vivo continua comparando as restrições vigentes, independentemente da preferência. [Decisão por chave](../contracts/interface-contract.md#preferencia-por-atribuicao-decisao)

### Diagnóstico e recuperação

- Na abertura, confira perfil, permissões e formato ao receber `ROUTING_REGISTRY_REQUIRED`, `ROUTING_REGISTRY_UNTRUSTED` ou `ROUTING_REGISTRY_INVALID`. Com `ROUTING_PLAN_INVALID`, confira a presença de `routing`, a ausência de `options` e o escopo declarado. Interseção vazia ou base de preço incompatível exige corrigir as fontes autorizadas. [Erros de abertura](../contracts/interface-contract.md#v090-routing-schema)
- O diagnóstico `routing` avalia uma hipótese de um run local roteado em `READY` com a base preservada. Consulta apenas provedores e modelos quando necessário. O cadastro informa o ID nativo. Títulos do catálogo não confirmam o ID alternativo, indicado por `modeVerification: "unverified"` quando a avaliação fica inconclusiva. Se uma lista completa de IDs válidos excluir o modo, o destino recebe `MODE_INCOMPATIBLE`. [Uso do diagnóstico](cli.md#simular-e-configurar-o-envio) · [Contrato de diagnóstico](../contracts/interface-contract.md#v090-routing-decision)
- Um envio exige alinhamento `READY`, inventário e revisão válidos, dependências, escopo, capacidade e limite de despachos. Cada intenção reservada conta no limite, inclusive se ausente. São até três intenções por etapa, sujeitas aos demais limites. O teto de custo filtra o preço declarado por opção em base comparável. Fatura e gasto total ficam fora dessa medida. Os limites de entradas v1 e de coleta estão no contrato. [Entradas](../contracts/interface-contract.md#v090-routing-schema) · [Coleta](../contracts/interface-contract.md#v090-routing-decision) · [Retomada](../contracts/interface-contract.md#v090-routing-recovery)
- Em operação parcial, incerta ou desatualizada, confira `status` em privado e reconcilie com `collect` pelo ID interno original. `review both` consulta os dois eixos na mesma revisão e preserva intenções existentes. Uma lista vazia ou um timeout no Paseo mantém a reserva. Use `retry-absent` somente para a última intenção com ausência comprovada. O Paseo atual permite comprovar a desistência local antes de `start`. A prova definitiva após `start` inconclusivo exigiria suporte do adaptador. Correção terminal tem guardas próprias para RED, GREEN, revisão de um eixo e validação. Falha terminal de preparação exige novo run. [Operação roteada](cli.md#operacao-roteada) · [Ausência e correção](../contracts/interface-contract.md#v090-routing-recovery)
- Diante de `ROUTING_CHECKPOINT_INVALID`, preserve os arquivos e investigue a leitura na distribuição compatível. Para trocar de distribuição, suspenda os envios e siga a [recuperação de checkpoints](recovery.md#checkpoint) e as [regras de compatibilidade](recovery.md#compatibilidade).

### Verificar uma nova combinação

1. Confira a oferta com `paseo --json provider ls` e `paseo --json provider models -- PROVEDOR`. Confirme o ID nativo com o provedor antes de cadastrá-lo e simule a escolha para a atribuição e classe de dados autorizadas.
2. Antes do envio, confirme a autorização e o workspace existente. Na coleta, confira diretório, identidade, revisão e destino observados pela tentativa registrada. Se o retorno ficar inconclusivo, preserve a reserva e [reconcilie a mesma tentativa](recovery.md#decidir-pela-evidência-disponível).

<a id="escopo-da-retrospectiva"></a>

## Escopo da retrospectiva

A retrospectiva avalia somente o produto da demanda. O validador compartilhado [`checkProductScope`](../retro/lib/control.mjs) exige `category: "product"` em cada achado e `target: "product"` em cada proposta. `checkAnalysis` o aplica antes de gravar a análise, `validateRetro` o aplica na biblioteca portátil, e `prepare` e `publish` o reaplicam à análise lida. A declaração é necessária, não suficiente: o coordenador confere o sentido de cada item contra o objetivo, os critérios e a evidência do produto entregue. Gestão de agentes, roteamento da equipe, custos da execução, orquestração, ambiente e instruções da Fábrica ficam fora. Quando o produto é a própria Fábrica, uma funcionalidade entregue é elegível. Nenhuma lista de palavras decide a pertinência. Gatilhos, dono por rota e o limite de três propostas não mudam, e uma análise gravada com forma anterior fica preservada sem autorizar publicação.

A publicação das recomendações separa três autoridades. O coordenador do dono atual, TDD na entrega local e Ship na entrega Git, grava a análise e chama o preparo local, que nunca usa rede. O operador humano, em conta própria e canal verificado, consente a leitura, digita a credencial e aprova cada item. O GitHub só recebe a criação depois da aprovação e da reserva durável no registro privado do operador.

| Componente | Decisão ou controle | Implementação |
|---|---|---|
| Leitura atual | Revalida a entrega e reproduz a decisão gravada, inclusive o vínculo da entrega Git, sem gravar. | [`currentRetro`](../core/retro.mjs) |
| Operações | Aridade, canal do operador, preparo, consulta, publicação e reconciliação. | [Recomendações](../core/retro-issues.mjs) |
| Destino | Candidato lido do `.git/config` da raiz do run, sem executar Git. | [Projeto](../core/retro-issues-project.mjs) |
| Registro privado | Prévias, recusas, reserva exclusiva e recibos fora do alvo e da distribuição. | [Registro](../core/retro-issues-store.mjs) |
| GitHub | Host fixo, sem redirecionamento, prazos e seis métodos de leitura ou criação. | [Adaptador](../adapters/github-issues.mjs) |
| Texto | Modelo fixo e lista positiva de retenção. | [Prévia](../retro/lib/issues.mjs) |

[Escopo no contrato](../contracts/interface-contract.md#recomendacoes-da-retrospectiva-escopo) · [Ameaças](../plan.md#recomendacoes-da-retrospectiva-ameacas)

## Limites operacionais

O projeto inclui guias para várias tecnologias. A prova comportamental automatizada desta CLI usa Node e arquivos `.test.mjs`. Um guia de PostgreSQL ou React não equivale a um executor universal de testes. O GitHub Actions valida o repositório em Windows e Linux, sem precisar abrir sessões pagas do Paseo.

Os testes de hospedagem e reversão ocorreram em ambientes isolados. A entrega de uma aplicação não concede acesso a um host. Deploy ou operação de infraestrutura exigem alvo, escopo, permissão e recuperação próprios. Consulte o [contrato](../contracts/interface-contract.md) para os limites de responsabilidade.
