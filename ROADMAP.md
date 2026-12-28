# Roadmap da Fábrica

[Início](README.md) · [Versões publicadas](https://github.com/rronqui/Fabrica-Software-Paseo/releases) · [Propostas abertas](https://github.com/rronqui/Fabrica-Software-Paseo/issues)

## Disponível hoje

| Objetivo | Onde experimentar |
| --- | --- |
| Planejar e testar uma mudança com agentes | [Tutorial do Paseo](docs/paseo.md) |
| Revisar e validar a mesma revisão antes do merge | [Governança automática](docs/governance.md) |
| Entregar por tipo de mudança e recuperar a distribuição | [Entrega](docs/releases.md) e [recuperação](docs/recovery.md) |
| Comparar ensaios e ciclos reais | [Balanço de ciclos](docs/metrics.md) |

## O que ainda precisa de evidência

- **[Catálogo por projeto](docs/configuracoes.md).** Conferir a oferta da mesma pasta no SDK, na CLI e nos dois clientes, inclusive com atualização dirigida. Exercitar concessão e revogação no host de laboratório, acessibilidade e [retorno compatível](docs/configuracoes-ensaio.md#catálogo-do-paseo).

- **[Monitor da Fábrica](docs/monitor.md).** O painel reúne o andamento de vários projetos, com instalação opcional e reversível. A operação dispensa a criação de `.omp`. O [protocolo de aceite](docs/monitor-ensaio.md) cobre computador Windows e Android Emulator oficial. iOS fica fora desta entrega.
- **Compatibilidade.** Para ampliar a [matriz de ambientes](docs/arquitetura.md#verificar-uma-nova-combinação), documentar uma execução acompanhada com provedor, versões, permissões e resultado verificável.
- **Adoção.** Para avaliar o efeito sobre o retrabalho, separar os [ensaios existentes](docs/execucao.md) dos ciclos reais e informar a cobertura das medidas.

Esses objetivos de validação não têm data de entrega definida. Para propor trabalho, descreva o caso de uso e o critério de aceite no [guia de contribuição](CONTRIBUTING.md). Consulte o [histórico de engenharia](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/evolucao.md) para acompanhar decisões anteriores.
