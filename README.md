# Coordene agentes de código do pedido ao pull request

<p align="center">
  <img src="docs/assets/fabrica.svg" alt="Fábrica de Software com Paseo" width="100%">
</p>

<p align="center"><strong>Testes, revisão independente e um histórico de cada decisão.</strong></p>
<p align="center"><strong>Português</strong> · <a href="README.en.md">English</a></p>

[![CI](https://github.com/rronqui/Fabrica-Software-Paseo/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/rronqui/Fabrica-Software-Paseo/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/rronqui/Fabrica-Software-Paseo?color=3371b8)](https://github.com/rronqui/Fabrica-Software-Paseo/releases/latest)
[![Node.js](https://img.shields.io/badge/Node.js-20%20%7C%2022%20%7C%2024%2B-287858)](package.json)
[![MIT](https://img.shields.io/badge/license-MIT-5e55b5)](LICENSE)

**[Roteiro vigente](#uso-vigente) · [Experimente](#primeira-demanda) · [Como funciona](#como-funciona) · [Governança de PRs](#governança-automática-de-pull-requests) · [Instalação](#instalação) · [Guias](#documentação) · [Contribua](#como-contribuir)**

A Fábrica ajuda equipes que usam agentes de código a responder três perguntas antes de aceitar uma mudança. **Qual requisito foi atendido? Qual teste comprova o resultado? Quem revisou os arquivos que serão entregues?**

O Paseo gerencia as sessões. A Fábrica coordena o trabalho entre elas, define e confere o escopo de cada tarefa e registra as provas da entrega. As permissões de escrita dependem do executor. Você pode começar em uma pasta local e adotar o fluxo de GitHub quando o projeto estiver preparado.

## Uso vigente

Na v0.9.0 R2, a escolha por atribuição começa com um novo plano autorizado em JSON v1 com `"routing": {}` e um cadastro pessoal no perfil confiável do operador. `balanced` favorece economia comparável na rotina, classe adequada no desenvolvimento e qualidade em arquitetura, revisão crítica e alto risco. Se você usa a distribuição 0.8.x, continue com o [plano legado](examples/plano.json), com `options` e sem `routing`. Uma sessão `closed` nesse fluxo fica `unknown` com a reserva preservada, mesmo arquivada e com envelope final válido. Preserve a atribuição original e não reenvie. Confira a distribuição com `node bin/factory.mjs --version`.

1. **Instale e configure em ambiente autorizado.** Preserve a distribuição em uso e seu perfil. Mantenha `~/.config/fabrica/routing.json` fora do alvo e protegido contra escrita de terceiros, redirecionamentos e links. Cadastre o ID nativo de modo informado pelo provedor. Antes do primeiro envio no piloto, confirme o ID. Use `defaultMode` para o padrão ou o inspetor de provedores existente para confirmar um ID alternativo. Para preferências pessoais em `projects`, use a grafia canônica nativa exata da pasta alvo. No Windows, duas raízes distintas podem diferir apenas em caixa. Confira a grafia antes de abrir nova demanda. Campos e limites estão no [contrato de abertura](contracts/interface-contract.md#v090-routing-schema).
2. **Simule.** A simulação consulta provedores e modelos e informa o motivo da escolha, sem abrir workspace ou sessão. Um catálogo que só apresenta títulos pode deixar o modo alternativo sem verificação automática. A opção que chega à avaliação de modo traz `modeVerification: "unverified"` quando seu ID fica sem confirmação, inclusive se depois for recusada por custo. Um modo ausente de uma lista completa de IDs é incompatível. Veja a [consulta e os exemplos](#v090-t16-uso).
3. **Envie somente com workspace existente.** A Fábrica compara a raiz real com caminhos locais absolutos completos. Em Windows, use unidade explícita com separador ou caminho UNC com servidor e compartilhamento, fora dos namespaces de dispositivo. Com várias entradas da mesma raiz na descoberta inicial, só o ID válido e único do contexto Paseo pode desempatar. A primeira intenção fixa a autoridade e o workspace para as etapas seguintes, mesmo se ficar `absent` ou se o ID de contexto mudar. Cada nova intenção grava o recibo interno da etapa. Se a resposta do envio apresentar outra grafia da mesma raiz Windows comprovada, a Fábrica confirma o ID válido e único na intenção original. Em `ROUTING_IDENTITY_UNVERIFIED`, confira a conexão autorizada e o workspace original. Em `ROUTING_LIVE_VETO`, confira o cadastro e as restrições vigentes antes de prosseguir. [Contrato de despacho](contracts/interface-contract.md#v090-routing-dispatch) · [Resolução e coleta](contracts/interface-contract.md#v090-resolucao-workspace).
4. **Recupere na origem.** Na rota R2, após `ROUTING_START_UNCONFIRMED` ou perda de resposta ao envio, preserve a reserva e use `status` em privado e `collect` com o ID da atribuição original, pela conexão autorizada. Somente na rota R2, uma sessão `closed` com `Archived` verdadeiro ou falso pode comprovar conclusão, com vínculo, histórico integral verificável e envelope válido, sem erro, cancelamento ou permissão pendente. Uma contradição vinculada à origem e ao ID pode invalidar a prova anterior, inclusive se a raiz observada for um arquivo regular. A abertura do histórico completo também pode vir como mensagem nativa em objeto, conforme [AC04](contracts/interface-contract.md#v090-observacao-ac04). Após observar uma sessão vinculada ou uma contradição verificável, a coleta reconfirma a autoridade original. A contradição na lista de workspaces mantém sua reconfirmação própria. Se a origem ou a identidade ficar inconclusiva, preserve a reserva e a prova histórica e aguarde a comprovação da mesma tentativa. Veja [reconciliação](contracts/interface-contract.md#v090-execution-identity).

A concessão de teste autoriza executar os testes da etapa. A Fábrica verifica o delta final na coleta e recusa alterações fora do escopo autorizado. Essa conferência não impede escrita durante a execução nem confina o sistema operacional. [Contrato da atribuição](contracts/interface-contract.md#v090-routing-dispatch)

Se uma releitura final acusar `ROUTING_CHECKPOINT_INVALID`, preserve o checkpoint e confira a distribuição compatível antes de retomar. No diagnóstico, a decisão fica nula e os contadores de provedores e modelos já consultados permanecem disponíveis. Para operação com reserva ou efeito já gravado, preserve o vínculo e consulte a tentativa original quando a leitura puder ser restabelecida. [Precedência e recuperação](contracts/interface-contract.md#v090-ac14-7-contrato)

**Instalação e recuperação do formato experimental.** `ROUTING_REGISTRY_INVALID` pode indicar um cadastro com `modeEvidenceRef`. Para iniciar trabalho na R2, prepare um cadastro novo no formato vigente e uma nova demanda. `ROUTING_CHECKPOINT_INVALID` pode indicar um checkpoint experimental com esse campo, recibo ausente ou inválido, ou motivos obsoletos. Preserve os arquivos e a distribuição original. Reconcilie qualquer intenção ou pendência no ambiente e na distribuição de origem antes de abrir execução equivalente. [Contrato de migração](contracts/interface-contract.md#v090-compatibilidade)

Para experimentar a rota local, use os [exemplos distribuídos](#v090-t16-uso). Este roteiro e o [contrato vigente](contracts/interface-contract.md#v090-t17-contrato) orientam o uso da candidata. As notas por fase registram a evolução.

## Primeira demanda

<a id="se-você-acabou-de-clonar-o-repositório"></a>

Com Git e Node.js 22.12 ou superior da série 22, rode o exemplo abaixo. Ele usa dados fictícios, funciona sem conta no Paseo e não consome cota de modelos.

```sh
git clone https://github.com/rronqui/Fabrica-Software-Paseo.git
cd Fabrica-Software-Paseo
node examples/demo.mjs
```

<img src="docs/assets/demo.svg" width="760" alt="Saída da demonstração. O plano demo-1 está pronto, a execução está pendente e nenhuma tarefa foi enviada.">

O [exemplo](examples/demo.mjs) cria uma versão incompleta da função de filtro em uma pasta temporária, registra o [plano](examples/plano.json), consulta o resumo e remove a pasta. `READY` indica que os critérios estão definidos. `PENDING` e zero atribuições mostram que a implementação ainda não começou.

### Experimente no Paseo

Abra a pasta do projeto que receberá a mudança. Se o agente reconhecer `$fabrica`, use o atalho. Caso contrário, informe onde está este repositório e indique a [skill de alinhamento](alignment/SKILL.md). Para um projeto com a função `ativos` em `ativos.mjs`, faça o seguinte pedido.

> Use a Fábrica para corrigir `ativos(itens)`. Devolva uma lista nova com os itens cujo campo `ativo` seja exatamente `true`, na ordem original. Preserve a entrada, inclusive quando vazia. Altere apenas `ativos.mjs` e `ativos.test.mjs`. Rode `node --test ativos.test.mjs`. Antes de delegar, apresente os modelos disponíveis, as permissões e o limite de envios. Entrega local.

Para executar a mudança e conferir as provas pela rota legada, siga o [tutorial com o Paseo](docs/paseo.md). Os envios reais usam a cota do provedor escolhido.

## Como funciona

```mermaid
flowchart TD
    A[Pedido e critérios de aceite] --> B{Exige análise?}
    B -->|Sim| C[Especificação e revisão do plano]
    B -->|Não| D[Teste que demonstra a falha]
    C --> D
    D --> E[Revisão do teste e implementação]
    E --> F[Revisão técnica]
    E --> G[Revisão de requisitos]
    F --> H[Validação independente]
    G --> H
    H --> I[Entrega local ou passagem ao Ship]
```

### Por que usar a Fábrica?

| Quando você precisa… | O que a Fábrica oferece |
| --- | --- |
| Alinhar uma mudança estrutural | Desenvolvimento orientado a especificações (SDD) com critérios, plano, tarefas, contrato e guia revisados antes de implementar. |
| Evitar que um defeito volte | Desenvolvimento orientado a testes (TDD). Primeiro o teste falha pelo motivo esperado. Depois a correção passa no mesmo teste. |
| Distribuir trabalho entre agentes | Escolha de provedor, modelo e esforço por demanda, com limites de concorrência e envios. |
| Separar autoria e aprovação | Dois revisores examinam a mesma alteração. Outra instância confere [dez controles de qualidade](tdd-orchestrator/references/quality-policy.md). |
| Continuar após uma interrupção | Histórico local com atribuições pendentes, arquivos originais e próxima ação. |
| Acompanhar a operação | Procedimentos de entrega e recuperação, métricas de retrabalho e retrospectiva com evidências. |

O diagrama mostra uma mudança de comportamento. Documentação simples passa por revisão de conteúdo, exemplos e links. Em caso de defeito, comece pelo [diagnóstico](bug-diagnosis/SKILL.md).

<a id="f7--abrir-e-entregar-por-tipo"></a>

## Governança automática de pull requests

O [Ship](ship/SKILL.md) vincula a entrega à issue e ao commit avaliado. A governança é opcional por repositório e está ativa na `main` deste projeto. Com ela, o GitHub exige três resultados.

| Controle | O que precisa passar |
| --- | --- |
| `quality` | CI do projeto. Aqui inclui segurança, testes no Linux e no Windows e conferência do pacote. |
| `fabrica/review` | Revisões técnica e de requisitos independentes dos autores, sem achados bloqueantes. |
| `fabrica/validation` | Verificação independente dos critérios, testes, documentação e demais evidências da revisão. |

O Ship confere a origem dos resultados e a revisão atual antes de solicitar integração automática para PRs comuns elegíveis. Se a base ou o conteúdo mudar, a aprovação pode perder a validade. **O merge de uma versão requer decisão humana.** A implantação de um serviço exige autorização separada.

[Configurar a governança](docs/governance.md) · [Entregar por tipo de mudança](docs/releases.md#abrir-e-entregar-por-tipo)

## Arquitetura e agentes

A [CLI em Node.js](bin/factory.mjs) recebe o plano. O [núcleo](core/slice.mjs) verifica o escopo e mantém os registros no projeto atendido. O [adaptador do Paseo](adapters/paseo.mjs) consulta o catálogo, abre as sessões e recolhe os resultados.

- **10 skills** orientam decisões como diagnosticar um erro, projetar uma API, resolver conflitos ou preparar uma entrega.
- **12 papéis** distribuem responsabilidades entre autor de testes, desenvolvedores, revisores, validador e outros participantes. Cada papel pode usar um modelo autorizado para a demanda.

O [catálogo de 42 capacidades](docs/catalogo.md) distingue os procedimentos conduzidos pelo coordenador das ações automatizadas pela CLI.

## Instalação

| Uso | Requisitos e compatibilidade |
| --- | --- |
| CLI local | Node.js `^20.19.0`, `^22.12.0` ou `>=24.0.0`. A execução usa módulos nativos. |
| Delegação | [Paseo](https://paseo.sh/docs) e provedor configurado. Há ensaios acompanhados com Codex e OpenCode no Windows. |
| Entrega pelo GitHub | Git, GitHub CLI autenticada, Actions e proteções configuradas para o destino. |

A CLI coordena uma mudança de comportamento por demanda com testes Node `*.test.mjs`. O Paseo é o único adaptador incluído. A [adoção comprovada](docs/execucao.md) cobre demandas locais acompanhadas. Para instalar em outra pasta ou conferir outros ambientes, consulte o [guia de instalação](docs/installation.md) e a [matriz de compatibilidade](docs/arquitetura.md#compatibilidade).

<a id="f8--operação-e-recuperação"></a>
<a id="f9--balanço-de-ciclos"></a>

## Documentação

| Objetivo | Guia |
| --- | --- |
| Experimentar uma demanda e escolher permissões | [Primeiros passos](docs/paseo.md) · [Referência da CLI](docs/cli.md) |
| Entender a coordenação | [Arquitetura](docs/arquitetura.md) · [Skills e agentes](docs/catalogo.md) · [Especificação](spec.md) |
| Publicar, implantar ou recuperar | [Governança](docs/governance.md) · [Versões](docs/releases.md) · [Recuperação](docs/recovery.md) |
| Avaliar uma entrega | [Métricas](docs/metrics.md) · [Retrospectiva](retro/SKILL.md) |
| Acompanhar o projeto | [Roadmap](ROADMAP.md) · [Histórico de versões](https://github.com/rronqui/Fabrica-Software-Paseo/releases) |

### Estado e retomada

Substitua `ALVO` pela pasta original e `ID` pelo identificador da demanda. No legado, confira `handoff.nextAction` e `current.status`. Para runs roteados, siga a [retomada na CLI](docs/cli.md#revisar-e-retomar).

```sh
node bin/factory.mjs summary ALVO ID
node bin/factory.mjs status ALVO ID
```

Mantenha `.factory/runs/` fora do Git. Essa pasta pode conter cópias do código e registros privados. [Como retomar com segurança](docs/recovery.md).

---

<a id="v090"></a>

## v0.9.0 · Coordenação durante a transição

Esta seção preserva os registros das fases da candidata anterior. Para abertura, modo, resolução e recuperação da R2, siga o [roteiro vigente](#uso-vigente).

Use uma distribuição confiável da **0.8.0** para coordenar a mudança, com Paseo e um plano legado baseado em `options`. A v0.9.0 está especificada em fases. Os exemplos da seção [Primeira demanda](#primeira-demanda) continuam usando o plano legado.

**Fase A.** No plano da rota completa, declare risco alto e use os cinco documentos na ordem de especificação, plano, tarefas, contrato e guia. Após registrar a demanda, use a CLI da 0.8.0 a partir da distribuição coordenadora. Substitua `ALVO` pela raiz original e `ID` pelo identificador usado em `begin`. Em cada `collect`, substitua o último argumento pelo `assignmentId` retornado pelo `prepare` da etapa correspondente.

```sh
node bin/factory.mjs prepare ALVO ID draft
node bin/factory.mjs collect ALVO ID ASSIGNMENT_ID_DRAFT
node bin/factory.mjs prepare ALVO ID requirements
node bin/factory.mjs collect ALVO ID ASSIGNMENT_ID_REQUIREMENTS
node bin/factory.mjs prepare ALVO ID architecture
node bin/factory.mjs collect ALVO ID ASSIGNMENT_ID_ARCHITECTURE
```

Aguarde o retorno válido de cada atribuição antes de avançar no exemplo. Cada retorno precisa cobrir os mesmos cinco documentos. Conferir a revisão da candidata, as duas leituras independentes e o modelo de ameaças integra G-A. A coordenação aprovou G-A e condicionou o RED da rodada 2 de B à revisão desta correção.

**Fase B histórica · G-B promovido em `54e49f8`.** O plano de `begin` aceita `"adapter": "paseo"` na raiz. Omitir o campo mantém o padrão `paseo`, inclusive para checkpoints antigos. `null`, nome desconhecido, caminho ou comando geram `INVALID_ADAPTER` em stderr com saída 1 antes de gravar estado ou consultar rede. `begin`, `status`, `summary`, `balance` e `--version` funcionam sem o módulo Paseo. Uma ação remota que precisa do módulo ausente retorna `ADAPTER_UNAVAILABLE` antes de reservar. Ao coletar uma tentativa inconclusiva, use o mesmo `assignmentId`. Lista vazia, timeout, ambiguidade ou falta de vínculo conservam `unknown` e a reserva. Cancelamento terminal identificado aparece como `failed`. Uma sessão arquivada `closed` só segue para validação com ID e logs vinculados, envelope final verificável e ausência de erro ou pendência. Uma mensagem de texto sem JSON ou com resposta parcial mantém `unknown` e a reserva. O mesmo vale se `inspect` indicar permissões pendentes ou se houver erro ou pendência na consulta ou nos logs, inclusive antes da última mensagem. Se o envelope verificável informar revisão divergente e houver prova de término, o núcleo invalida o resultado. [Contrato](contracts/interface-contract.md#v090)

**Fase C · abertura local.** G-C foi promovido em `f667919` e integrado à 0.8.1 em `fb666f3`. Para aderir, abra um novo run autorizado com `"routing": {}` no plano e retire `options`. Para seguir na rota 0.8, omita `routing`. Omitir `routing.strategy` herda `balanced`, que também pode ser declarado explicitamente. A distribuição fornece os padrões. Mantenha o cadastro obrigatório em `~/.config/fabrica/routing.json` no perfil confiável do operador, fora do alvo e sem redirecionamentos ou hardlinks. Escolha um alvo que mantenha fora dele tanto o homedir quanto o caminho real do cadastro. Apontar o alvo para `.config/fabrica` ou para um ancestral do cadastro causa `ROUTING_REGISTRY_UNTRUSTED`. Em POSIX, mantenha dono e escrita restrita ao operador. Em Windows, mantenha perfil e ACL privados. Reserve a escrita em `.factory/runs` ao operador, pelo coordenador e pela CLI instalada. Isole essa área do alvo e dos agentes por permissões do host. Sem esse isolamento, não use alvo não confiável. O arquivo opcional `.factory/routing.json` integra o inventário e só restringe permissões e limites. [Campos, erros e exemplo de execução](contracts/interface-contract.md#v090-routing-schema)

O `begin` retorna o alinhamento local em caso de sucesso. Nos dois percursos, use o diagnóstico sanitizado para escolher a próxima correção. No opt-in, `ROUTING_PLAN_INVALID` também indica falhas de escopo, como declarar um caminho de arquivo e um descendente dele, mesmo se ambos estiverem ausentes, ou grafar um prefixo com caixas diferentes. O run mantém o teto do plano e congela a política e as preferências. Corrija referências inválidas primeiro. Se a interseção das restrições estiver vazia, ajuste as fontes autorizadas antes de tentar novamente. Se a interseção for viável, o pedido exato ainda precisa passar pelos filtros e pelo teto. Preferências cedem como tuplas inteiras na ordem demanda, pessoal do projeto, pessoal global e padrão. Consulte `status` na distribuição compatível. Se a candidata devolver `ROUTING_CHECKPOINT_INVALID` por JSON ou UTF-8 indecifrável, preserve o checkpoint e os registros para recuperação. O código também vale para estado legado indecifrável. Os limites de arquivo, profundidade, itens e aliases valem para as entradas v1 opt-in. [Limites e diagnósticos](contracts/interface-contract.md#v090-routing-schema) A 0.8 recusa o checkpoint novo, e o despacho roteado permanece bloqueado até E.

**Fases D–G na R2.** Os diagnósticos usam o cadastro autorizado e a oferta observada. A coordenação confere a integração do workspace e do recibo em E, a distribuição e a documentação em F, e o piloto e a auditoria em G.

**Correção especificada para a próxima candidata de C.** Use plano estável durante `begin`. Até 1 MiB a captura fica em memória. Para planos grandes, mantenha disponível uma área temporária privada do operador fora do alvo, com `TEMP` confiável e ACL privada no Windows e permissões privadas em POSIX. O opt-in grande é classificado por blocos e recusado antes de carregar o plano inteiro. O legado grande usa os bytes da captura. Se a captura falhar, confira estabilidade do plano e condições da área temporária antes de repetir. Após encerramento forçado, confira se a área privada precisa de limpeza. [Captura e diagnósticos](contracts/interface-contract.md#v090-captura-plano)

**Falhas simultâneas no `begin` local de C (AC05.5).** Ao receber `Plano inválido.`, confira a leitura e estabilidade da origem, a codificação UTF-8 e a sintaxe JSON completa. Em plano legível e classificável, `INVALID_ADAPTER` aponta para a última ocorrência própria de `adapter` na raiz. Use `"adapter": "paseo"` ou omita o campo. Em opt-in, remova qualquer membro repetido. Por exemplo, `"adapter": null` com uma duplicata em `routing` retorna `INVALID_ADAPTER`. Corrigido o adaptador, a duplicata retorna `ROUTING_PLAN_INVALID`. Se houver vírgula final ou membro sem valor, corrija primeiro o JSON. Em plano legado grande sem `routing`, cada uma dessas falhas retorna `Plano inválido.` mesmo quando a consulta de isolamento do alvo é inconclusiva. Com plano grande e isolamento inconclusivo, a CLI classifica sem criar auxiliar. Em JSON bem formado com adaptador válido ou ausente, opt-in acima de 1 MiB retorna `ROUTING_PLAN_INVALID`, e legado retorna `Plano inválido.`. Confira o acesso ou a resolução do alvo antes de repetir. A recusa ocorre antes de gravar o run ou despachar e dispensa conversão de checkpoint. [Precedência e exemplos](contracts/interface-contract.md#v090-precedencia-plano)

Se `ROUTING_PLAN_INVALID` ocorreu na validação do plano opt-in, confira o ID portátil (por exemplo, use `demo-c`, pois `CON` é reservado) e remova decisões repetidas com a mesma pergunta e resposta, mesmo que as chaves apareçam em outra ordem. Resolva respostas conflitantes para a mesma pergunta deixando uma única decisão. Perguntas diferentes podem ter a mesma resposta. Classes de qualidade 1, 2 e 3 podem ser pedidas mesmo quando não há destino correspondente. A preferência facultativa fica incompatível e a próxima origem participa. Em política viável, a exigência exata sem candidato retorna `ROUTING_EXACT_UNSATISFIED`. Corrija ID ou alias inexistente ao receber `ROUTING_REFERENCE_INVALID`. [Exemplos](contracts/interface-contract.md#v090-routing-schema)

<a id="v090-d-uso"></a>

**Fase D especificada · diagnóstico local.** Na candidata integrada, use um run local com `routing` e inventário igual ao da abertura, como no [exemplo de abertura](contracts/interface-contract.md#v090-routing-schema). Em `consulta.json`, informe a atribuição lógica e uma classe de dados autorizada pelo cadastro. O risco já vem do alinhamento.

```json
{"version":1,"assignment":"draft","dataClass":"synthetic"}
```

```sh
node bin/factory.mjs routing discover ALVO demo-c consulta.json
node bin/factory.mjs routing doctor ALVO demo-c consulta.json
node bin/factory.mjs routing simulate ALVO demo-c consulta.json
node bin/factory.mjs routing explain ALVO demo-c consulta.json
```

Substitua `ALVO` pela raiz real do seu exemplo e `demo-c` pelo ID do run. A saída 0 traz a escolha e seus motivos. Um bloqueio retorna 1 com JSON. `observed: null` indica escolha hipotética. A leitura pode consultar o catálogo, sem criar ou alterar run, workspace ou sessão. Use `queries` para conferir quantas chamadas começaram. A coleta limita-se aos provedores pertinentes do snapshot C, até 512, com até quatro chamadas simultâneas e 90 s no total, incluindo espera. Cada chamada tem até 30 s dentro do prazo restante e 16 MiB por stream. Resposta acima do limite ou fora do prazo é descartada integralmente. Uma falha parcial permite manter opções qualificadas. Em sucesso ou erro, `queries` contém somente `providers` e `models`.

Com `ROUTING_STALE`, confira a base e abra novo run autorizado se o inventário mudou legitimamente. Com `ROUTING_QUERY_INVALID`, confira verbo, argumentos e arquivo da consulta. Com `ROUTING_RUN_INELIGIBLE`, confira raiz, ID portátil e alinhamento local `READY`. Para `ROUTING_CHECKPOINT_INVALID`, preserve os registros e use a distribuição compatível. Sob teto, verifique se o preço de cada opção está na base de unidade e moeda aceita. [Consulta e erros](contracts/interface-contract.md#v090-routing-decision)

**Checkpoint e diagnóstico.** A matriz de atribuições é fixa. `assignments` em `routing.policy` retorna `ROUTING_CHECKPOINT_INVALID` antes de consultar o catálogo. Consulta malformada tem precedência com `ROUTING_QUERY_INVALID`. Em caso de prazo esgotado, resultados tardios entram só na contagem das operações iniciadas. Opções já qualificadas continuam elegíveis. [Contrato D](contracts/interface-contract.md#v090-routing-decision)

<a id="v090-ac07-g-uso"></a>

**Fase G · Correção especificada para a próxima candidata.** Se o catálogo listar `modelo-demo` junto de `modelo-demo[1m]`, a consulta continua verificando o modelo simples pelo seu ID exato. Se vier apenas a variante, espere `MODEL_ABSENT` para o modelo simples. Use no cadastro somente IDs válidos de C. Se receber `CATALOG_ERROR` na candidata corrigida, confira a estrutura e os esforços na origem e repita a consulta após a correção. O run compatível dispensa migração. A simulação continua hipotética. [Contrato](contracts/interface-contract.md#v090-ac07-g-contrato)

<a id="v090-e1-uso"></a>

**Fase E1 · Histórico do primeiro envio interno.** D foi promovida em `7931f76`. A candidata experimental exigia prova de modo vinculada ao workspace. A R2 substitui esse vínculo pela resolução de leitura e, em E, pelo ID persistido e pelo recibo obrigatório. Os valores confiáveis de `FABRICA_ROUTING_DATA_CLASS`, `FABRICA_ROUTING_HOST_ID` e `PASEO_HOME` continuam sujeitos às guardas do contrato. Em revogação, divergência de raiz ou falha da autoridade, preserve o registro e confira a fonte autorizada. Com `active`, a reserva já se vincula ao handle declarado. Com `unknown`, preserve a reserva e colete a tentativa original. [Contrato](contracts/interface-contract.md#v090-routing-dispatch)

**Prova interna da tentativa.** A reserva grava juntos a intenção e o progresso oficial da tarefa no checkpoint. Por exemplo, a primeira reserva de `Review-technical` sem registro anterior grava `attempt: 0` no job e no progresso dessa tarefa. Quando os dois pareceres da mesma revisão forem válidos e estiverem concluídos, a validação interna usa essa mesma reserva roteada. Histórico ou prova ausente ou divergente bloqueia a validação. Preserve o checkpoint para recuperação. Se receber `ROUTING_CONTEXT_INVALID` ao avançar para outra etapa, confira os valores de host e classe fixados na primeira intenção. Em `ROUTING_RESERVATION_CONFLICT`, preserve a geração vencedora. A projeção externa de progresso segue E2. [Contrato E1](contracts/interface-contract.md#v090-routing-dispatch)

<a id="v090-e-identidade-uso"></a>

**Preço por opção e quantidade.** No plano roteado sem `exact`, se o único alvo custa 3 na base de preço e o teto `maxCost` é 2, `begin` recusa com `ROUTING_POLICY_EMPTY` antes de criar o run. Sob teto 3, a opção passa pelo filtro e pode iniciar se as demais guardas passarem. Se a concessão viva diminuir depois da abertura, espere `ROUTING_LIVE_VETO`. Em `ROUTING_DISPATCH_LIMIT`, confira a capacidade, o bloqueio da tarefa e o número de intenções em relação a `limit`. O teto de preço vale para cada opção.

**Recuperação interna prevista em T13.** Se o início ficar sem confirmação, preserve a reserva e a conexão local original. A coleta interna usa a atribuição original e confere adaptador, host, autoridade Paseo, workspace, raiz, correlação e ID, inclusive quando o ID já é conhecido. Mudanças nas preferências ou no catálogo deixam essa coleta vinculada à escolha original. Se o daemon conectado mudou, restabeleça a conexão autorizada original e mantenha a reserva enquanto faltar comprovação. Em toda coleta, inclusive com ID conhecido, o adaptador busca por labels e inspeciona a sessão original. Se dois runs receberem o mesmo handle preliminar, apenas a intenção com labels completas e correlação única confirmadas no daemon pode comprovar execução. A outra mantém `unknown` e a reserva, sem resultado aceito, contagem comprovada no resumo interno ou reenvio. Em ambiguidade, nenhuma das duas comprova execução. Use apenas integração que crie sessão nova por início e preserve as labels originais, sem edição. Para checkpoint antigo com apenas o handle, preserve a reserva e colete a sessão original para obter prova, sem conversão do arquivo. Quando a sessão original puder ser confirmada, o núcleo pode coletar o resultado sem novo início. Para aprovação, a observação precisa incluir provedor, modelo, esforço e modo, além das provas de revisão e delta. IDs nativos são sensíveis à caixa e pertencem à autoridade do daemon. A CLI roteada permanece bloqueada até E2b e a rota legada segue com `options`. A entrega roteada continua local, com a fronteira de Ship/F6 preservada. [Contrato e diagnósticos](contracts/interface-contract.md#v090-execution-identity) · [Recuperação e ameaças](plan.md#v090-e-identidade-threat-model)

**Validação interna prevista em T13.** Na mesma revisão integrada, os dois pareceres precisam de prova de execução correlacionada utilizável e do vínculo oficial de tentativa. Por exemplo, com os dois pareceres concluídos, se faltar apenas a prova do parecer técnico, `requestValidation` recusa antes de reservar ou iniciar a validação. Preserve o checkpoint e, quando a sessão original puder ser verificada, use a coleta interna correlacionada para comprovar a execução. O ensaio E1 representa a conclusão com prova e observação válidas somente na fixture privada. [Contrato e diagnósticos](contracts/interface-contract.md#v090-execution-identity) · [Validação local prevista](tasks.md#v090-e-red-revision)

<a id="v090-e-recoleta-uso"></a>

**Recoleta interna prevista na rodada 2/2 de T13.** Preserve o checkpoint, o `assignmentId` original e a conexão autorizada da mesma sessão. Se uma coleta de job terminal devolver `ROUTING_COLLECTION_INCONCLUSIVE`, a chamada ficou sem resultado confirmado. Por exemplo, um timeout mantém o parecer e a prova anteriores no checkpoint. Uma duplicata do ID do workspace, confirmada no daemon original, invalida a prova e o parecer deixa de contar como execução comprovada ou habilitar a validação. O diagnóstico é o mesmo nos dois casos.

Depois de restabelecer a conexão ou corrigir a condição de leitura ou de inventário, inicie uma nova coleta interna da sessão original. Uma confirmação positiva sem conflito fica inconclusiva se a geração mudar durante a coleta. Quando uma nova coleta completa confirmar o mesmo terminal em geração estável, a prova pode voltar a ser utilizável. Se uma coleta concorrente confirmar um digest terminal diferente para a mesma intenção e ID, o conflito é registrado mesmo se a prova já tiver sido invalidada. O job fica inválido, conserva a primeira resposta e a prova permanece bloqueada. Checkpoints compatíveis são lidos diretamente. Preserve a reserva e o histórico durante a recuperação. [Contrato](contracts/interface-contract.md#v090-execution-identity) · [Plano de recuperação](plan.md#v090-e-recoleta-threat-model)

<a id="v090-e-conflito-uso"></a>

**Recoleta interna prevista após v090-e-conflito.** Preserve o checkpoint, a conexão original e o `assignmentId`. Uma listagem com dois itens ilegíveis, ou com uma linha correta e outra ilegível, deixa a coleta inconclusiva e conserva a prova. Se houver uma contradição legível ou duas linhas completas, mesmo iguais, a autoridade confirmada permite refutar o vínculo. Se o início perder a resposta e duas coletas encontrarem X, uma contradição de X em inspeção ou logs pode invalidar a prova de X depois que a outra coleta a gravar. Um ID diferente conserva seu próprio estado. Uma falha de releitura do checkpoint retorna `ROUTING_RESERVATION_CONFLICT`. Preserve a geração vencedora.

Mesmo com a mesma resposta terminal e prova utilizável, a coleta confere as configurações, o envelope, o inventário e o delta. Por exemplo, se uma fase posterior alterar legitimamente um arquivo, a recoleta retorna `ROUTING_COLLECTION_INCONCLUSIVE` e conserva o primeiro resultado e a prova como estavam. Em falha transitória de leitura, restabeleça a leitura antes de iniciar nova coleta correlacionada da sessão original. Com saída válida e inventário original, a recoleta é idempotente em geração estável. Configurações ausentes ou divergentes impedem aprovação. Checkpoints compatíveis dispensam conversão. A CLI roteada segue bloqueada até E2b e o legado continua usando `options`. [Contrato](contracts/interface-contract.md#v090-execution-identity) · [Ameaças e recuperação](plan.md#v090-e-conflito-threat-model)

<a id="v090-e-geracao-uso"></a>

**Confirmação da recoleta sem gravação prevista em T13.** Mesmo com saída e digest iguais, a coleta confirma a geração depois de conferir as guardas de saída. Por exemplo, se outra coleta invalidar a prova durante o inventário, a confirmação anterior devolve `ROUTING_COLLECTION_INCONCLUSIVE`. Preserve o checkpoint e, depois de restabelecer as condições de leitura e vínculo, inicie nova coleta interna da sessão original com o mesmo `assignmentId`. Se houver conflito de digest para a mesma intenção e ID, o conflito tem prioridade e o job fica inválido. Se a releitura falhar ou o limite de repetições for atingido, `ROUTING_RESERVATION_CONFLICT` orienta a preservar a geração vencedora. A confirmação vale no instante da releitura final ou, havendo gravação, no CAS. Checkpoints compatíveis dispensam conversão. A CLI roteada continua guardada até E2b. [Contrato](contracts/interface-contract.md#v090-e-geracao-confirmacao) · [Ameaças e recuperação](plan.md#v090-e-geracao-threat-model)

<a id="v090-e-transicao-uso"></a>

**Estado vencedor na recoleta interna prevista em AC13.4.** Preserve o checkpoint, o `assignmentId` e a conexão autorizada da sessão original. Se uma refutação vinculada de X encontrar prova concorrente de X na leitura final, a coleta invalida essa prova por CAS. Em tentativa ativa, devolve `unknown` com reserva. Em terminal, devolve `ROUTING_COLLECTION_INCONCLUSIVE` e conserva o resultado no histórico. Um timeout também pode tornar a chamada inconclusiva e preserva a prova de uma confirmação concorrente. Planejamento, autoria, revisão, validação, promoção e contagem recusam prova invalidada.

Se o vencedor já registra conflito definitivo da mesma execução, a coleta devolve esse job inválido, preservando a primeira resposta. Em falha de leitura ou disputa que esgote as quatro decisões, `ROUTING_RESERVATION_CONFLICT` orienta a preservar o vencedor. Restabeleça a leitura e, quando cabível, faça nova coleta interna da sessão original em distribuição compatível. Checkpoints compatíveis dispensam conversão. A CLI roteada segue guardada até E2b. Prova de ausência remota e retry de execução pertencem a T14. [Contrato](contracts/interface-contract.md#v090-e-transicao) · [Ameaças e recuperação](plan.md#v090-e-transicao-threat-model)

<a id="v090-e-persistencia-uso"></a>

**Falha de persistência na coleta interna prevista em AC13.4b.** Se `reconcile` devolver `ROUTING_RESERVATION_CONFLICT` antes de ler o primeiro snapshot, a rota ainda é desconhecida. O mesmo diagnóstico pode indicar falha de gravação. Por exemplo, no POSIX, a geração nova pode ficar visível antes de falhar a sincronização. O erro deixa a durabilidade por confirmar. Preserve o checkpoint e a reserva. Restabeleça a leitura na distribuição compatível, confira o estado visível e, quando cabível, colete novamente a sessão original pela conexão autorizada e com o mesmo `assignmentId`. Mantenha todo estado publicado e evite repetir o envio.

Se outra coleta assentar conflito definitivo do mesmo vínculo durante uma guarda de saída que falha, a coleta devolve o job inválido vencedor e conserva a primeira resposta. Com geração estável, falha de guarda ou divergência de inventário na repetição retorna `ROUTING_COLLECTION_INCONCLUSIVE` sem escrita. Falha de leitura do checkpoint prevalece. A ausência pré-invocação assentada por E1 conserva sua prova. Os consumidores continuam verificando a prova utilizável no checkpoint. Checkpoints compatíveis dispensam conversão. A CLI roteada segue guardada até E2b e o legado identificado continua usando `options`. [Contrato](contracts/interface-contract.md#v090-e-transicao) · [Ameaças e recuperação](plan.md#v090-e-persistencia-threat-model)

<a id="v090-e-colisao-uso"></a>

**Colisão nativa na coleta interna prevista em AC13.4c.** Se dois coletores disputarem a geração 2 e o store confirmar a publicação íntegra do vencedor, a coleta perdedora pode reavaliar a geração com a evidência original, dentro das quatro decisões de AC13.4. Isso inclui `EPERM` de destino ocupado no Windows, além de `EEXIST` e `ENOTEMPTY` elegíveis. Falha sem confirmação da disputa ou falha de sincronização encerra a chamada com `ROUTING_RESERVATION_CONFLICT`. Preserve o checkpoint, inclusive uma publicação própria já visível após falha de sincronização. Restabeleça a leitura em distribuição compatível e, quando cabível, recolete a sessão original com o mesmo `assignmentId` pela conexão autorizada. A CLI roteada segue guardada até E2b. [Contrato](contracts/interface-contract.md#v090-e-transicao) · [Ameaças e recuperação](plan.md#v090-e-colisao-threat-model)

<a id="v090-e2-t14-uso"></a>

**Retomada interna prevista em T14.** Se o início ficar inconclusivo, preserve o checkpoint e use a reconciliação interna com o mesmo `assignmentId` pela conexão autorizada. Uma sessão confirmada segue para coleta sem novo início. Lista vazia, timeout e submissão ainda aberta mantêm a etapa reservada. Em Paseo v1, a única ausência aproveitável para retomada é a desistência local comprovada antes de invocar o início. A prova negativa remota pertence ao ensaio com dublê confiável.

Com ausência comprovada no último ID, a coordenação pode solicitar `retryAbsent(run, adapter, assignmentId)` pelo núcleo. Por exemplo, se a intenção inicial `Review-technical` com `executionAttempt: 1` estiver comprovadamente ausente, uma reserva autorizada cria `Review-technical2` com contador `2` e vínculo ao ID anterior, para o mesmo eixo, papel e destino. Reconcile pelo ID novo. Uma segunda ausência elegível admite `Review-technical3`, com contador `3`. A entrada comum devolve `ROUTING_STAGE_RESERVED`. Em `ROUTING_EXECUTION_ATTEMPT_INVALID`, preserve a reserva e o histórico. A guarda da sequência só vale para a via negativa ou para reservar um sucessor, inclusive de correção. Mesmo com o contador ausente ou inexato em E1, use o ID original para a coleta positiva conforme AC13 e consulte a prova vigente da última atribuição real cabível para avançar. A leitura e o resumo histórico seguem disponíveis. Preserve os contadores da tarefa e o checkpoint, sem preenchimento ou renumeração. Em `ROUTING_DISPATCH_LIMIT`, confira as três intenções por chave, o limite do run e a capacidade. Em `ROUTING_STALE`, confira inventário, dependências e a escolha vigente de D. Em `ROUTING_RESERVATION_CONFLICT`, preserve a geração visível e encerre a ação. Após falha de gravação, somente outra chamada pode aproveitar o marcador de encerramento do início ou a ausência. O núcleo precisa confirmar a durabilidade da geração vigente com `openRun(...).confirm(version)` e revalidar a tentativa e as guardas. Isso vale também para ausência local imediata, depois de reabrir o checkpoint ou em outro processo.

Ao reabrir o checkpoint, a desistência local só pode autorizar retomada se a intenção tiver `not-invoked` e nenhum marcador `startSettled`. No ensaio com dublê, a ausência definitiva exige o marcador com a correlação exata da própria intenção. O núcleo confere cada ausência que sustenta a cadeia antes de autorizar outro início. Por exemplo, se `Review-technical2` tiver prova remota mas o marcador estiver ausente ou pertencer a `Review-technical`, a coleta devolve `ROUTING_COLLECTION_INCONCLUSIVE` e a retomada devolve `ROUTING_STAGE_RESERVED`. A reserva fica preservada e `Review-technical3` não é criada. Preserve o registro sem preencher o marcador. Quando houver sessão original comprovável, use a coleta positiva pelo ID original conforme AC13. Se o contador da via negativa estiver incoerente, trate primeiro `ROUTING_EXECUTION_ATTEMPT_INVALID`.

Correções de RED/GREEN, releitura por falta de acesso sem achados e nova validação após falha usam suas entradas internas com motivo e prova vigente. A releitura roteada exige a evidência do leitor, por exemplo `{"status":"BLOCKED","findings":[],"evidence":"ACCESS_UNAVAILABLE: leitura da base indisponível"}` como parte do envelope vigente. O leitor usa esse prefixo apenas quando faltar acesso e não houver achados. A coordenação também precisa justificar a releitura. Falha terminal do SDD requer novo run autorizado. Os checkpoints compatíveis dispensam conversão. A CLI roteada segue guardada até T15, e o legado continua com `options`. [Contrato](contracts/interface-contract.md#v090-routing-recovery) · [Recuperação](plan.md#v090-e2-t14-threat-model)

**Retomada após reinício e resposta perdida (AC14.6).** Preserve o ID da tentativa original e use a reconciliação pela conexão autorizada. Uma resposta de início perdida ou inválida conserva a reserva em `unknown` com `startSettled` da própria intenção. Se `find` confirmar X e a inspeção ou os logs refutarem X, a coleta pode invalidar a prova de X mesmo que outro coletor a tenha publicado durante a disputa. Y e outras intenções ficam intactos. Sem prova conclusiva, preserve o marcador e a reserva.

Antes de reutilizar uma ausência ou reservar sucessor, o núcleo confere a correlação de cada tentativa usada no run e a cadeia até o ID consultado. Por exemplo, se `SliceRED2` for uma correção ausente do terminal `SliceRED`, preserve o `reentryId` que aponta para `SliceRED`, a revisão da saída, o motivo e o contador da correção. Após reabrir o checkpoint, uma retomada autorizada pode reservar `SliceRED3` sem cobrar a correção de novo. Se a prova do terminal tiver sido invalidada ou faltar o vínculo da correção em `SliceRED2`, a retomada retorna `ROUTING_STAGE_RESERVED` e mantém o checkpoint. Em registro E1 sem marcador, aplique AC13 pelo ID original. [Contrato](contracts/interface-contract.md#v090-routing-recovery) · [Critérios](spec.md#v090-ac14-6)

<a id="v090-ac14-7-uso"></a>

**Consulta e retomada previstas em AC14.7.** Consulte a ausência pelo ID original. Se `Review-technical2` tiver um contador de tarefa incoerente, a ausência já assentada de `Review-technical` ainda pode ser lida quando o prefixo e as cobranças até esse ID forem válidos e seus vínculos forem exclusivos no run. A coordenação só pode retomar pelo último ID, e o núcleo confere o progresso atual inteiro antes de assentar nova ausência ou reservar. Duas tentativas que repetem a mesma revisão indevida continuam sem autorização. A etapa fornece a revisão de origem, e só a saída comprovada de uma correção legal pode avançar essa base.

Em `ROUTING_STALE` na reserva, confira a revisão oficial da etapa e preserve o checkpoint. Em `ROUTING_EXECUTION_ATTEMPT_INVALID`, preserve o histórico e a reserva, inclusive quando outro veto à via negativa também se aplica. Uma busca vazia ou ambígua com marcador inválido e sem ID nem prova retorna `ROUTING_COLLECTION_INCONCLUSIVE` e conserva o motivo já gravado. Com sessão comprovável, use a coleta positiva AC13 pelo mesmo ID e conexão autorizada. Em POSIX, criar um diretório irmão durante a leitura da autorização deixa a leitura prosseguir se as demais guardas passarem. Troca de ancestral ou hardlink no arquivo continua bloqueando a leitura protegida. [Contrato](contracts/interface-contract.md#v090-ac14-7-contrato) · [Critérios](spec.md#v090-ac14-7)

**Ausência local comprovada em AC13.4.** Na coleta interna pelo ID original, uma ausência já assentada com tarefa, escopo, escolha e revisão oficiais continua legível sem consultar o adaptador. Se a sequência estiver válida e faltar a origem oficial da intenção, a coleta retorna `ROUTING_COLLECTION_INCONCLUSIVE` e preserva o checkpoint e a reserva. Preserve os registros para recuperação e confira a origem da intenção antes de tentar novamente. A CLI roteada continua guardada até T15. [Contrato](contracts/interface-contract.md#v090-ac14-7-contrato)

**AC14.7, rodada 2/2.** Se o host ou a classe mudar após a reserva e antes de `start`, a distribuição confirma a desistência local da reserva intacta e devolve `ROUTING_CONTEXT_INVALID`. Consulte a ausência pelo ID original. Em disputa ou falha de confirmação, conserve os registros e confira a geração vencedora na distribuição compatível. Para retomar, restabeleça o contexto e a autorização vigentes.

Se o contador total ou uma cobrança de `Review-technical2` estiver incoerente, a consulta da ausência assentada de `Review-technical` usa o prefixo e as cobranças consumidas. Uma colisão posterior com a identidade de terminal que fundamenta correção impede usar esse terminal. Para assentar ausência ou reservar, o progresso atual deve estar íntegro. Uma tentativa aberta com sucessora já registrada devolve `ROUTING_COLLECTION_INCONCLUSIVE` na via definitiva. Em `ROUTING_STALE`, confira a revisão da etapa ou, após ausência de correção, a saída comprovada do terminal que a fundamentou.

A retomada R2 exige origem oficial, decisão, workspace e recibo coerentes. Preserve os checkpoints experimentais e confira pendências na distribuição de origem. [Contrato](contracts/interface-contract.md#v090-ac14-7-contrato)

<a id="v090-t14-admissibilidade-uso"></a>

**Entrada e retomada internas previstas em T14.** Após uma ausência assentada, a chamada comum devolve `ROUTING_STAGE_RESERVED`, inclusive se a árvore mudou após a ausência de `draft` e o contexto de SDD segue válido. Preserve o checkpoint e use o último ID autorizado com `retryAbsent`. Se a árvore divergir da revisão autorizada, a retomada devolve `ROUTING_STALE`. Confira a revisão viva antes de retomar. Se precisar mudar a base autorizada, conserve os registros e siga a passagem para um novo run.

Na validação interna, com inventário intacto, a chamada comum e `retryAbsent` devolvem `ROUTING_STALE` se a prova AC13 de um parecer concluído consumido estiver ausente, refutada ou em conflito terminal definitivo. Vale para os dois eixos e para o parecer de falta de acesso que autorizou a única releitura. Por exemplo, se o parecer final passar mas houver conflito definitivo no parecer que autorizou a releitura, preserve o checkpoint. A validação recusa sem gravação, consulta ao adaptador ou envio. Quando AC13 permitir, confira a sessão original pela coleta autorizada. Parecer ausente, resposta incompleta, vínculo ou histórico inválido, bloqueio, limite de rodada e protocolo inválido mantêm os diagnósticos próprios.

**Leitura de histórico prevista em T14.** O núcleo escolhe jobs e cobranças até o marco consultado. Para cada prova usada, confere `assignmentId`, `correlation` e a tupla de adaptador, autoridade e ID nativo contra todos os demais jobs do mesmo checkpoint. Por exemplo, ao reler uma ausência de GREEN, uma duplicata posterior do `assignmentId` ou da `correlation` do terminal RED que originou a cobrança impede o consumo dessa prova. Mesmo sem cobrança, um job posterior sem `routingKey` que repita qualquer desses vínculos de uma prova usada na origem da revisão invalida seu uso. Um ID nativo `X` continua distinto de `x` sob a mesma autoridade, e o mesmo ID em outra autoridade continua distinto quando os demais vínculos são exclusivos. Fatos posteriores alheios à prova ficam fora da leitura histórica.

Em `ROUTING_COLLECTION_INCONCLUSIVE` por prova ambígua, preserve checkpoint, reserva e histórico. A leitura recusa sem gravar, consultar o adaptador ou enviar. Confira a sessão original pela coleta AC13 autorizada quando cabível e mantenha bloqueado o consumo enquanto a ambiguidade persistir. Checkpoints compatíveis dispensam conversão. O fluxo legado continua com `options` e a CLI roteada permanece guardada até T15. [Contrato](contracts/interface-contract.md#v090-t14-admissibilidade-contrato) · [Critérios](spec.md#v090-t14-admissibilidade) · [Recuperação](plan.md#v090-t14-consumo-threat-model)

<a id="v090-t15-uso"></a>

**Fase E2b · Operação roteada prevista em T15.** As notas anteriores de E registram o comportamento das respectivas fases. Quando a candidata T15 for validada, use a CLI da distribuição local com `FABRICA_ROUTING_HOST_ID` e `FABRICA_ROUTING_DATA_CLASS` definidos no ambiente confiável do operador. Em `ROUTING_DISPATCH_BLOCKED`, confira os dois valores antes de repetir. Em `ROUTING_CONTEXT_INVALID`, confira os vínculos da intenção original no estado privado. O diagnóstico D continua independente dessa guarda. Os comandos usam o adaptador fixo e a autorização vigente no run.

Para um run `demo-e` na pasta `.`, já aberto e integrado pelas etapas autorizadas, o fluxo de revisão usa estes comandos na ordem indicada.

```text
node bin/factory.mjs review . demo-e both
node bin/factory.mjs summary . demo-e
node bin/factory.mjs status . demo-e
```

`review both` informa os dois eixos na mesma geração final confirmada e confere a candidata antes e depois da confirmação. O retorno se refere ao instante em que o store confirmou essa geração. Uma edição persistente no inventário durante a confirmação gera saída 1 e `ROUTING_STALE` mesmo com a geração intacta. Se a confirmação falhar, os dois estados ficam `unconfirmed` e a saída é 1. A geração e os arquivos podem avançar após o ponto confirmado. A conferência dispensa migração. Preserve o run e use `status` e `collect` pelos IDs originais para reconciliar efeitos já gravados. Confira o inventário antes de retomar. Para uma nova base válida, siga a passagem para outro run autorizado. Se o técnico sair como `submitted` e requisitos sair como `pending`, corrija a recusa e repita `both`. Somente requisitos pode receber nova intenção. Se um eixo estiver `uncertain`, preserve a reserva e use `collect` com o ID interno mostrado em `status`, na conexão original. Uma reserva `intent` ou `unknown` pode continuar `uncertain` mesmo com prova invalidada. Faça a coleta também para reconferir um terminal. Conflito definitivo AC13 aparece como `invalid` em `collect` com saída 1, no `summary` e no painel, inclusive sem prova de execução. Consulte `status` em privado para inspecionar o vínculo. Se a coleta comprovar que a última intenção está `absent`, use explicitamente `retry-absent` com esse mesmo ID. Por exemplo, para a primeira tentativa de requisitos, depois de confirmar o ID no estado privado.

```text
node bin/factory.mjs collect . demo-e Review-requirements
node bin/factory.mjs retry-absent . demo-e Review-requirements
```

Se a retomada reservar uma sucessora, consulte o novo ID por `status` e colete essa tentativa. Quando os dois pareceres válidos da mesma revisão estiverem concluídos, solicite `validate . demo-e`. Colete a validação pelo ID interno e use `promote . demo-e` somente após a validação passar. Todos esses verbos usam o prefixo `node bin/factory.mjs`. Saída parcial ou bloqueada pede correção ou reconciliação. Preserve a geração vencedora em conflito e confirme o estado antes de retomar.

Use `summary` para a visão mínima do checkpoint confirmado. Se passar um argumento depois de `RUN`, a CLI roteada devolve `ROUTING_REQUEST_INVALID` e saída 1, sem ecoar o argumento nem chamar o adaptador. Repita com `node bin/factory.mjs summary . demo-e`. Trate `status` e o alinhamento retornado por `begin` como privados. A CLI padrão prescinde de painel. Um coordenador pode configurar seu destino idempotente antes de iniciar um novo run roteado, como no exemplo abaixo. Uma falha do consumidor preserva a operação local e pode deixar uma lacuna na projeção. [Comandos, saídas e integração](contracts/interface-contract.md#v090-t15-contrato) · [Ameaças e recuperação](plan.md#v090-t15-threat-model)

No código da integração local, `openRun` vem de `core/store.mjs` e `begin` de `core/slice.mjs`. Com `root` e `plan` do novo run, `scopeKey` mantida no ambiente privado e `destination` com `upsert` idempotente, use a mesma instância nas duas chamadas.

```js
const run = openRun(root, plan.runId, {progress: {scopeKey, destination}});
begin(run, root, plan);
```

A primeira gravação ocorre em `begin`. O destino recebe uma única oferta `opened` depois de a geração inicial ser gravada e confirmada. Após reiniciar, use a mesma chave de escopo e o mesmo destino para manter a projeção. Reabrir ou consultar o run não republica `opened`.

**Migração e retorno previstos.** Preserve a 0.8.0 aprovada, o hash do pacote e `.factory-install`. Suspenda novos despachos e reconcilie o trabalho pendente na distribuição que lê o checkpoint. Checkpoints com extensões T14 ou sucessoras devem ficar no runtime compatível. Preserve-os sem downgrade em lugar ou conversão. Retome no compatível e reconcilie antes de novos envios. Instale a versão de retorno em pasta separada se houver incompatibilidade. Confira a versão e o manifesto antes de retomar. Em F, confira a retirada dos módulos experimentais de versão do executor e prova de modo do manifesto. O diagnóstico D conserva os quatro comandos e informa apenas contadores de provedores e modelos. Para estado roteado incompatível, conserve os registros e use passagem explícita a um novo run autorizado. O piloto real via Paseo no Windows usa projeto descartável autorizado, dados fictícios e workspace existente. O piloto e a auditoria consolidada antecedem G-G, que por sua vez antecede qualquer release autorizado. [Visão do corte](spec.md#v090) · [Gates e recuperação](plan.md#v090-gates) · [Contrato](contracts/interface-contract.md#v090)

<a id="v090-t16-uso"></a>

#### Experimente o plano roteado localmente

Separe a distribuição, o alvo descartável e o perfil de ensaio. No perfil confiável descartável, copie o [cadastro fictício](examples/cadastro-ficticio.json) para `.config/fabrica/routing.json`, com as [proteções do cadastro](contracts/interface-contract.md#v090-routing-schema). Preserve o perfil ativo. Na pasta da distribuição, substitua `ALVO` pelo caminho da pasta descartável. Mantenha as aspas duplas em torno dos caminhos para que cada caminho com espaços seja passado como um único argumento.

```sh
node bin/factory.mjs begin "ALVO" demo-roteado examples/plano-roteado.json
node bin/factory.mjs summary "ALVO" demo-roteado
```

O [plano roteado](examples/plano-roteado.json) abre a demanda de filtragem do [plano legado](examples/plano.json). `begin` retorna alinhamento privado `READY` e rota `short`. `summary` mostra a visão mínima sem iniciar trabalho. Use `node bin/factory.mjs status "ALVO" demo-roteado` apenas em privado. A abertura e essas leituras funcionam sem o módulo Paseo. Para conferir `balance`, use a entrada fictícia e o comando do [ensaio local T16 da CLI](docs/cli.md#ensaio-local-t16).

A [consulta fictícia](examples/consulta.json) descreve a hipótese de avaliar RED com dados sintéticos. Para avaliar uma escolha com o catálogo da conexão autorizada, use `node bin/factory.mjs routing simulate "ALVO" RUN "CONSULTA.json"` com cadastro, run e consulta apropriados. Os IDs fictícios servem ao ensaio local. Para envio autorizado, confirme os IDs nativos. A ordem de preferências é demanda, projeto pessoal, global e padrão. Pedido exato indisponível bloqueia. [Decisão e contadores](contracts/interface-contract.md#v090-routing-decision)

Para atualizar ou retornar, preserve a distribuição de origem, o histórico e as personalizações. Confira a versão e use uma pasta separada para a versão de retorno. Leia checkpoints roteados na distribuição compatível e reconcilie tentativas pendentes nela antes de abrir trabalho equivalente. A rota `options` continua disponível para planos 0.8.x. Se houver diagnóstico complementar em stderr, preserve o JSON de stdout e consulte a tentativa original antes de retomar. [Instalação](docs/installation.md) · [Recuperação](docs/recovery.md) · [Erros e precedência](contracts/interface-contract.md#v090-ac14-7-contrato)

## Como contribuir

Encontrou um erro ou tem uma proposta? [Abra uma issue](https://github.com/rronqui/Fabrica-Software-Paseo/issues/new/choose) com um exemplo reproduzível. O [guia de contribuição](CONTRIBUTING.md) explica os testes e o fluxo de PRs. Para vulnerabilidades, use o [canal privado de segurança](SECURITY.md).

**Comunidade e créditos.** Acompanhe as [discussões nas issues](https://github.com/rronqui/Fabrica-Software-Paseo/issues) e conheça os [contribuidores](https://github.com/rronqui/Fabrica-Software-Paseo/graphs/contributors). Agradecemos a quem mantém o [UsefulSkills](https://github.com/rronqui/UsefulSkills) e os projetos de origem descritos nos [avisos de terceiros](NOTICE).

## Licença

[MIT](LICENSE) · Copyright © 2026 rronqui.
