<p align="center">
  <img src="docs/assets/fabrica.svg" alt="Fábrica de Software com Paseo" width="100%">
</p>

<h1 align="center">Coordene agentes de código do pedido ao pull request</h1>
<p align="center"><strong>Testes, revisão independente e um histórico de cada decisão.</strong></p>
<p align="center"><strong>Português</strong> · <a href="README.en.md">English</a></p>

[![CI](https://github.com/rronqui/Fabrica-Software-Paseo/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/rronqui/Fabrica-Software-Paseo/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/rronqui/Fabrica-Software-Paseo?color=3371b8)](https://github.com/rronqui/Fabrica-Software-Paseo/releases/latest)
[![Node.js](https://img.shields.io/badge/Node.js-20%20%7C%2022%20%7C%2024%2B-287858)](package.json)
[![MIT](https://img.shields.io/badge/license-MIT-5e55b5)](LICENSE)

**[Experimente](#primeira-demanda) · [Como funciona](#como-funciona) · [Governança de PRs](#governança-automática-de-pull-requests) · [Instalação](#instalação) · [Guias](#documentação) · [Contribua](#como-contribuir)**

A Fábrica ajuda equipes que usam agentes de código a responder três perguntas antes de aceitar uma mudança. **Qual requisito foi atendido? Qual teste comprova o resultado? Quem revisou os arquivos que serão entregues?**

O Paseo gerencia as sessões. A Fábrica coordena o trabalho entre elas, define e confere o escopo de cada tarefa e registra as provas da entrega. As permissões de escrita dependem do executor. Você pode começar em uma pasta local e adotar o fluxo de GitHub quando o projeto estiver preparado.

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

Para executar a mudança e conferir as provas, siga o [tutorial com o Paseo](docs/paseo.md). Os envios reais usam a cota do provedor escolhido.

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

Substitua `ALVO` pela pasta original e `ID` pelo identificador da demanda. Confira `handoff.nextAction` e `current.status` antes de reenviar qualquer tarefa.

```sh
node bin/factory.mjs summary ALVO ID
node bin/factory.mjs status ALVO ID
```

Mantenha `.factory/runs/` fora do Git. Essa pasta pode conter cópias do código e registros privados. [Como retomar com segurança](docs/recovery.md).

## Como contribuir

Encontrou um erro ou tem uma proposta? [Abra uma issue](https://github.com/rronqui/Fabrica-Software-Paseo/issues/new/choose) com um exemplo reproduzível. O [guia de contribuição](CONTRIBUTING.md) explica os testes e o fluxo de PRs. Para vulnerabilidades, use o [canal privado de segurança](SECURITY.md).

**Comunidade e créditos.** Acompanhe as [discussões nas issues](https://github.com/rronqui/Fabrica-Software-Paseo/issues) e conheça os [contribuidores](https://github.com/rronqui/Fabrica-Software-Paseo/graphs/contributors). Agradecemos a quem mantém o [UsefulSkills](https://github.com/rronqui/UsefulSkills) e os projetos de origem descritos nos [avisos de terceiros](NOTICE).

## Licença

[MIT](LICENSE) · Copyright © 2026 rronqui.
