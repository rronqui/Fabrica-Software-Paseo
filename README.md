# Coordene agentes de código do pedido ao pull request

<p align="center">
  <img src="docs/assets/fabrica.svg" alt="Fábrica de Software com Paseo" width="100%">
</p>

<p align="center"><strong>Testes, revisão independente e um histórico de cada decisão.</strong></p>
<p align="center"><strong>Português</strong> · <a href="README.en.md">English</a></p>

**Execução local por fatias nesta árvore de desenvolvimento.** Consulte o [guia com dados fictícios](docs/propostas/guia-0.11.0.md) e a [referência dos comandos](docs/cli.md#execução-local-por-fatias). Use a CLI desta árvore para planos com `routing.version = 2`. A instalação 0.10.0 mantém o fluxo anterior.

[![CI](https://github.com/rronqui/Fabrica-Software-Paseo/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/rronqui/Fabrica-Software-Paseo/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/rronqui/Fabrica-Software-Paseo?color=3371b8)](https://github.com/rronqui/Fabrica-Software-Paseo/releases/latest)
[![Node.js](https://img.shields.io/badge/Node.js-20%20%7C%2022%20%7C%2024%2B-287858)](package.json)
[![MIT](https://img.shields.io/badge/license-MIT-5e55b5)](LICENSE)

**[Roteiro vigente](#uso-vigente) · [Experimente](#primeira-demanda) · [Como funciona](#como-funciona) · [Governança de PRs](#governança-automática-de-pull-requests) · [Instalação](#instalação) · [Guias](#documentação) · [Contribua](#como-contribuir)**

A Fábrica ajuda equipes que usam agentes de código a responder três perguntas antes de aceitar uma mudança. **Qual requisito foi atendido? Qual teste comprova o resultado? Quem revisou os arquivos que serão entregues?**

O Paseo gerencia as sessões. A Fábrica coordena o trabalho entre elas, define e confere o escopo de cada tarefa e registra as provas da entrega. As permissões de escrita dependem do executor. Você pode começar em uma pasta local e adotar o fluxo de GitHub quando o projeto estiver preparado.

## Uso vigente

Use a [instalação verificada](docs/installation.md#manter-uma-cópia-separada) ou execute a CLI na raiz da distribuição. Consulte `node bin/factory.mjs --version` para conferir a versão do [manifesto](package.json).

Para planos locais v2, siga o [ensaio por fatias](#abrir-e-retomar-uma-demanda-por-fatias). Para o roteiro com `routing: {}`, siga estes passos.

1. Rode a [demonstração offline](#primeira-demanda) e prepare a primeira solicitação no projeto atendido.
2. Abra um run de teste com o [ensaio roteado](#ensaio-roteado). Para usar a rota em trabalho autorizado, adapte o [plano distribuído](examples/plano-roteado.json) com `routing: {}` e prepare o [cadastro protegido](docs/installation.md#proteger-o-perfil-e-a-configuração) em `~/.config/fabrica/routing.json`.
3. Para conferir a seleção no run autorizado, prepare a entrada no formato da [consulta fictícia](examples/consulta.json) e execute `node bin/factory.mjs routing simulate "ALVO" ID "CONSULTA.json"`, com a raiz, o ID e a consulta do run. A simulação mostra a escolha hipotética e pode consultar o catálogo, sem reservar ou iniciar trabalho. Em caso de saída 1, leia `error` no JSON e siga o [diagnóstico da CLI](docs/cli.md#simular-e-configurar-o-envio). `modeVerification: "unverified"` indica que o catálogo não confirmou o ID do modo. Confira o ID antes de enviar. [Contrato de decisão](contracts/interface-contract.md#v090-routing-decision)
4. Antes do [primeiro envio](docs/cli.md#primeiro-envio), confirme autorização e workspace. Consulte o [estado e a retomada](#estado-e-retomada) para acompanhar o trabalho.

### Abrir e retomar uma demanda por fatias

Para ensaiar sem sessões, prepare o [cadastro de ensaio](docs/installation.md#configurar-a-condução-local) e uma pasta descartável com `filtro.mjs`. Use o primeiro bloco JSON do [guia](docs/propostas/guia-0.11.0.md#cadastro-fictício-para-uma-nova-instalação) como `~/.config/fabrica/factory.json` em um perfil de teste para preservar o cadastro de uso diário. O [plano local v2](examples/plano-012.json) usa dados sintéticos. Na raiz da distribuição, substitua `ALVO` pela pasta de teste. Confira se a prévia indica `manual` antes de abrir.

```sh
node bin/factory.mjs config preview "ALVO" "examples/plano-012.json"
node bin/factory.mjs run "ALVO" "examples/plano-012.json"
node bin/factory.mjs resume "ALVO" simples-012
node bin/factory.mjs report "ALVO" simples-012
```

Sem `autonomy` em `factory.json`, o padrão é `manual`. `run` abre uma vez e para antes de reservar trabalho. `resume` só consulta o ID nesse modo. Confira `result.nextAction` e use `report` para ler a última geração confirmada, inclusive após uma interrupção.

Em trabalho autorizado, `advance` acompanha as etapas ordinárias e `recover` também permite correções comprovadas dentro dos limites. Respostas a requisitos, aceite independente de RED e promoção local exigem decisões explícitas. Confira a [operação pela CLI](docs/cli.md), o [Progress opcional](docs/paseo.md#acompanhar-uma-demanda-por-fatias) e a [exportação F9](docs/metrics.md). A entrega local mantém o Ship e a publicação sob autorização separada.

<a id="preferencia-por-atribuicao"></a>

### Preferência por atribuição

Para preferir um destino em uma etapa sem mudar as demais, acrescente o membro `preferByAssignment` à raiz do cadastro privado `~/.config/fabrica/routing.json`. Cada chave é uma das oito atribuições, como `review-requirements`, e cada valor é o ID ou alias de um destino já cadastrado. Com o [cadastro fictício](examples/cadastro-ficticio.json), por exemplo, `"preferByAssignment": { "review-requirements": "destino-ficticio" }` afeta apenas a revisão de requisitos. Só o cadastro pessoal aceita o campo, e a mudança vale para runs abertos depois dela.

A preferência da demanda prevalece sobre o mapa, que prevalece sobre a preferência pessoal da raiz, a preferência global e o padrão distribuído. Se o destino preferido não for elegível, a escolha volta às demais preferências e à classificação `balanced`, sempre dentro das restrições, do piso, dos dados e do custo autorizados. A [simulação](docs/cli.md#simular-e-configurar-o-envio) mostra em `decision.preferences` o resultado de cada origem. Sem o campo, abertura, simulação e recibos seguem iguais.

Um run aberto com o mapa grava a política no formato `version: 2`, que uma distribuição anterior não lê. Antes de acrescentar o campo, guarde uma cópia privada do cadastro sem ele e confira [como escolher a distribuição para retomar](docs/recovery.md#escolher-a-distribuição-para-retomar). [Regras da preferência](contracts/interface-contract.md#preferencia-por-atribuicao-contrato)

<a id="recomendacoes-da-retrospectiva"></a>

### Recomendações da retrospectiva

A [retrospectiva](retro/SKILL.md) avalia somente o produto da demanda. Cada achado usa `category: "product"` e cada proposta usa `target: "product"`. Sugestões sobre agentes, roteamento da equipe, custos da execução ou orquestração ficam fora. Quando o produto é a própria Fábrica, uma melhoria verificável de funcionalidade entregue é elegível.

Com propostas válidas, `retro` prepara as prévias localmente e devolve `followUp`. Use `prepare` para recuperar uma interrupção ou uma análise anterior. Consulte a situação de cada proposta a qualquer momento, inclusive das já enviadas quando a entrega mudou depois. As duas operações são locais e não usam rede. Para publicar, vale a situação registrada na sua conta de operador.

```sh
node bin/factory.mjs retro-issues prepare "ALVO" ID
node bin/factory.mjs retro-issues status "ALVO" ID
```

Para criar uma issue no GitHub do projeto, abra um terminal na sua conta de operador, separada da conta dos agentes. Na raiz da distribuição instalada no seu perfil, execute `node bin/factory.mjs retro-issues publish "ALVO" ID PROPOSTA`. A label `factory:retrospective` já deve existir no repositório. Autorize a leitura, digite a credencial quando solicitado, confira o destino e o texto e aprove digitando o ID da proposta. Após a confirmação, repetir a operação devolve o mesmo link.

Na entrega Git, o destino deve ser o repositório que o Ship verificou. Se o remoto apontar para outro repositório, a proposta fica pendente. Mesmo com um único remoto GitHub válido, uma origem incerta no `.git/config` deixa a proposta pendente. Exemplos incluem uma URL do GitHub não reconhecida ou com credencial, um `include` ou uma continuação de linha. Aspas ou barras invertidas em qualquer posição da URL de um remoto também geram incerteza, inclusive em caminhos locais do Windows. Confira também se `core.worktree`, `core.bare` ou `extensions.worktreeConfig` deixam a raiz do projeto incerta.

Mantenha o registro privado do seu perfil separado do projeto e da distribuição. Se um desses diretórios se sobrepuser ao registro, `prepare` e `status` param com `RETRO_STORE_UNTRUSTED`, sem gravar. A CLI verifica primeiro o canal de `publish` e pode retornar `RETRO_OPERATOR_CHANNEL_UNAVAILABLE` antes de informar a sobreposição. Use uma raiz local para `ALVO`. Caminhos UNC não são aceitos. Em sessão de agente, pipe ou automação, `publish` recusa o canal antes de resolver caminhos, sem acesso à rede.

Se o resultado for `UNKNOWN`, repita `publish` apenas para consultar o repositório registrado na primeira tentativa. Mesmo que o projeto ou o remoto tenha mudado, a operação não cria outra issue. Conclua as pendências antes de mover o projeto. Em outro caminho, a CLI não encontra as propostas registradas e bloqueia a publicação.

[Comandos e códigos](docs/cli.md#recomendacoes-da-retrospectiva) · [Conta do operador](docs/installation.md#operador-da-publicacao) · [Recomendações pendentes](docs/recovery.md#recomendacoes-pendentes)

## Primeira demanda

<a id="se-você-acabou-de-clonar-o-repositório"></a>

Na raiz da distribuição, com uma [versão de Node.js compatível](#instalação) no `PATH`, rode a demonstração. Ela usa dados fictícios e funciona sem rede, conta ou provedor.

```sh
node examples/demo.mjs
```

Em automação, use caminhos absolutos para o Node e para `examples/demo.mjs` para rodar de qualquer diretório, inclusive com `PATH` vazio.

<img src="docs/assets/demo.svg" width="760" alt="Saída da demonstração. O plano demo-1 está pronto, a execução está pendente e nenhuma tarefa foi enviada.">

O [exemplo](examples/demo.mjs) prepara uma função de filtro incompleta em uma pasta temporária, registra o [plano](examples/plano.json), consulta o resumo e remove a pasta. A saída mostra `demo-1`, `READY`, `short`, `PENDING`, zero atribuições e `Preparar RED`. O próximo passo é preparar o teste que demonstra a falha.

### Experimente no Paseo

Abra a pasta do projeto que receberá a mudança. Se o agente reconhecer `$fabrica`, use o atalho. Caso contrário, informe onde está este repositório e indique a [skill de alinhamento](alignment/SKILL.md). Para um projeto com a função `ativos` em `ativos.mjs`, faça o seguinte pedido.

> Use a Fábrica para corrigir `ativos(itens)`. Devolva uma lista nova com os itens cujo campo `ativo` seja exatamente `true`, na ordem original. Preserve a entrada, inclusive quando vazia. Altere apenas `ativos.mjs` e `ativos.test.mjs`. Rode `node --test ativos.test.mjs`. Antes de delegar, apresente os modelos disponíveis, as permissões e o limite de envios. Entrega local.

Antes de delegar, confira a conexão e o workspace no [guia do primeiro envio](docs/cli.md#primeiro-envio). Os envios reais usam a cota do provedor escolhido.

## Ensaio roteado

Use uma distribuição local, um alvo descartável e um perfil de teste separado. Siga a [preparação do perfil](docs/installation.md#proteger-o-perfil-e-a-configuração) para copiar o [cadastro fictício](examples/cadastro-ficticio.json) no perfil descartável. Da raiz da distribuição, substitua `ALVO` pelo caminho da pasta de teste.

```sh
node bin/factory.mjs begin "ALVO" demo-roteado "examples/plano-roteado.json"
node bin/factory.mjs summary "ALVO" demo-roteado
```

O [plano roteado](examples/plano-roteado.json) abre a demanda de filtragem. `begin` retorna o alinhamento privado `READY` com rota `short`. `summary` mostra oito etapas `pending` e promoção `pending`. A abertura e as leituras locais dispensam o Paseo. Para conferir `status`, testar `balance` ou interpretar uma recusa de abertura, siga o [ensaio da CLI](docs/cli.md#ensaio-local-t16).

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
| Distribuir trabalho entre agentes | Escolha de provedor, modelo e esforço por demanda e por atribuição, com limites de concorrência e envios. |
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

A CLI coordena uma ou mais fatias por demanda local com testes Node `*.test.mjs`. O Paseo opera as sessões. A [adoção comprovada](docs/execucao.md) cobre demandas locais acompanhadas. Para instalar em outra pasta ou conferir outros ambientes, consulte o [guia de instalação](docs/installation.md) e a [matriz de compatibilidade](docs/arquitetura.md#compatibilidade).

<a id="f8--operação-e-recuperação"></a>
<a id="f9--balanço-de-ciclos"></a>

## Documentação

| Objetivo | Guia |
| --- | --- |
| Experimentar uma demanda e escolher permissões | [Primeiro envio](docs/cli.md#primeiro-envio) · [Referência da CLI](docs/cli.md) |
| Entender a coordenação | [Arquitetura](docs/arquitetura.md) · [Skills e agentes](docs/catalogo.md) · [Especificação](spec.md) |
| Publicar, implantar ou recuperar | [Governança](docs/governance.md) · [Versões](docs/releases.md) · [Recuperação](docs/recovery.md) |
| Avaliar uma entrega | [Métricas](docs/metrics.md) · [Retrospectiva](retro/SKILL.md) |
| Acompanhar o projeto | [Roadmap](ROADMAP.md) · [Histórico de versões](https://github.com/rronqui/Fabrica-Software-Paseo/releases) |

### Estado e retomada

Substitua `ALVO` pela pasta original e `ID` pelo identificador da demanda. No legado, confira `handoff.nextAction` e `current.status`. Na regra 2, use `resume` pelo ID original. Para a rota com `routing: {}`, siga a [retomada na CLI](docs/cli.md#revisar-e-retomar).

```sh
node bin/factory.mjs summary "ALVO" ID
node bin/factory.mjs status "ALVO" ID
```

Mantenha `.factory/runs/` fora do Git. Essa pasta pode conter cópias do código e registros privados. [Como retomar com segurança](docs/recovery.md).

---

## Compatibilidade

Para planos com `options`, siga o [tutorial legado](docs/paseo.md) e use o [plano distribuído](examples/plano.json). Para registros anteriores, confira [como escolher a distribuição](docs/recovery.md#compatibilidade). O texto das versões anteriores está nas [tags](https://github.com/rronqui/Fabrica-Software-Paseo/tags) e no [changelog](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/CHANGELOG.md).

<a id="v090"></a>

[Escolher uma distribuição compatível](docs/recovery.md#compatibilidade)

<a id="v090-d-uso"></a>

[Simular uma escolha](docs/cli.md#simular-e-configurar-o-envio)

<a id="v090-ac07-g-uso"></a>

[Conferir catálogo e modos](docs/cli.md#catalogo-e-modos)

<a id="v090-e1-uso"></a>

[Preparar o primeiro envio](docs/cli.md#primeiro-envio)

<a id="v090-e-identidade-uso"></a>

[Confirmar a identidade da tentativa](docs/recovery.md#identidade)

<a id="v090-e-recoleta-uso"></a>

[Recoletar uma atribuição](docs/recovery.md#recoleta)

<a id="v090-e-conflito-uso"></a>

[Tratar evidências conflitantes](docs/recovery.md#conflito)

<a id="v090-e-geracao-uso"></a>

[Confirmar a geração do checkpoint](docs/recovery.md#geracao)

<a id="v090-e-transicao-uso"></a>

[Ler o estado após a reconciliação](docs/recovery.md#transicao)

<a id="v090-e-persistencia-uso"></a>

[Recuperar de uma falha de persistência](docs/recovery.md#persistencia)

<a id="v090-e-colisao-uso"></a>

[Tratar gravações concorrentes](docs/recovery.md#colisao)

<a id="v090-e2-t14-uso"></a>

[Reconciliar uma resposta incerta](docs/recovery.md#resposta-incerta)

<a id="v090-ac14-7-uso"></a>

[Conferir um checkpoint](docs/recovery.md#checkpoint)

<a id="v090-t14-admissibilidade-uso"></a>

[Consultar uma tentativa histórica](docs/recovery.md#historico)

<a id="v090-t15-uso"></a>

[Operar um run roteado](docs/cli.md#operacao-roteada)

<a id="v090-t16-uso"></a>

[Executar o ensaio roteado](#ensaio-roteado)

## Como contribuir

Encontrou um erro ou tem uma proposta? [Abra uma issue](https://github.com/rronqui/Fabrica-Software-Paseo/issues/new/choose) com um exemplo reproduzível. O [guia de contribuição](CONTRIBUTING.md) explica os testes e o fluxo de PRs. Para vulnerabilidades, use o [canal privado de segurança](SECURITY.md).

**Comunidade e créditos.** Acompanhe as [discussões nas issues](https://github.com/rronqui/Fabrica-Software-Paseo/issues) e conheça os [contribuidores](https://github.com/rronqui/Fabrica-Software-Paseo/graphs/contributors). Agradecemos a quem mantém o [UsefulSkills](https://github.com/rronqui/UsefulSkills) e os projetos de origem descritos nos [avisos de terceiros](NOTICE).

## Licença

[MIT](LICENSE) · Copyright © 2026 rronqui.
