# Do pedido ao código revisado

<a id="coordene-agentes-de-código-do-pedido-ao-pull-request"></a>

![Fábrica de Software com Paseo](docs/assets/fabrica.svg)

**Português** · [English](README.en.md) · [Última versão publicada](https://github.com/rronqui/Fabrica-Software-Paseo/releases/latest)

A Fábrica coordena agentes de código no Paseo. Você define o pedido, os arquivos que podem mudar e os critérios de aceite. A Fábrica registra quais testes comprovam a mudança, quem a revisou e qual decisão falta para a entrega.

[Experimente agora](#primeira-demanda) · [Instalação](#instalação) · [Como funciona](#como-funciona) · [Guias](#documentação)

## Configurar um projeto no Paseo

Abra **Configurar Fábrica neste projeto** no computador ou Android. Confira o projeto e os valores herdados, edite e revise o impacto antes de aplicar. A [configuração por projeto](docs/configuracoes.md) requer Paseo 0.23.0 ou superior. O instalador prepara o editor no modo interativo e com `--paseo` em automação.

Em **Atividades e risco**, selecione a atividade e toque em **Trocar provedor, modelo ou esforço**. O proprietário pode [autorizar a combinação no próprio editor](docs/configuracoes.md#cadastrar-uma-combinação-no-projeto) só para o projeto atual. Para consultar a oferta da pasta, use **Modelos e dados → Explorar Paseo**. Confira a [compatibilidade antes de voltar à versão anterior](docs/recovery.md#retornar-ao-formato-anterior-do-projeto).

## Instalação

1. Use Node.js `^20.19.0`, `^22.12.0` ou `>=24.0.0`.
2. Baixe o pacote `.tgz` da [última release](https://github.com/rronqui/Fabrica-Software-Paseo/releases/latest), confira o SHA-256 e extraia o arquivo. Entre na pasta que contém `package.json`.
3. Rode a demonstração abaixo ou siga o [guia de instalação e reversão](docs/installation.md#manter-uma-cópia-separada). Para integrar o editor e o Monitor V2 ao Paseo, confira se a distribuição traz o leitor e o cliente RPC desta revisão. A versão publicada pode ter outro fluxo.

<a id="se-você-acabou-de-clonar-o-repositório"></a>

## Primeira demanda

Com [Node.js compatível](#instalação), execute na raiz da cópia extraída ou clonada. A demonstração usa dados fictícios e funciona sem rede, conta ou provedor.

```sh
node examples/demo.mjs
```

<img src="docs/assets/demo.svg" alt="Demonstração demo-1 com plano pronto, execução pendente e zero envios." width="620">

**Saída de `demo-1` (rota `short`).** `READY` indica que o pedido está definido. `PENDING` e zero envios indicam que nenhum agente começou a trabalhar. O próximo passo, `Preparar RED`, é escrever um teste que mostre a falha. A demonstração remove a pasta temporária ao terminar.

### Experimente no Paseo

Com o [Paseo configurado](docs/installation.md#habilitar-o-uso-com-agentes), abra o projeto que contém `ativos.mjs`. Use `$fabrica` se disponível ou informe o caminho da instalação ao agente. Experimente este pedido.

> Corrija `ativos(itens)`. Retorne uma nova lista com os itens cujo campo `ativo` seja exatamente `true`, mantendo a ordem e a entrada original. Teste também a lista vazia. Altere apenas `ativos.mjs` e `ativos.test.mjs`. Execute `node --test ativos.test.mjs`. Antes de delegar, apresente modelos, permissões e limite de envios. Entregue localmente.

Confira o projeto e as permissões antes do [primeiro envio](docs/cli.md#primeiro-envio). Sessões reais consomem a cota do provedor.

### Acompanhe uma demanda

A coordenação [registra a demanda](docs/cli.md#registro-da-demanda) no projeto original e confere o workspace antes de implementar. Em trabalho real na regra 2, a Fábrica tenta atualizar o Progress da sessão e conferir o Monitor após as mudanças. Se `tracking.complete` for `false`, preserve o ID, consulte `node bin/factory.mjs track "ALVO" ID history` e [sincronize o acompanhamento](docs/cli.md#sincronizar-o-acompanhamento) sem repetir o trabalho.

No Paseo, abra **Fábrica** ou **Todos os projetos**. O [Monitor V2](docs/monitor.md) permite localizar uma tarefa bloqueada e conferir quem pode liberá-la. Abrir o painel é opcional. A leitura não chama modelos nem consome créditos de agente. A integração executa código local no host e exige autorização. O [aceite no computador e no Android](docs/monitor-ensaio.md) está pendente.

<a id="por-que-usar-a-fábrica"></a>

## Como funciona

```mermaid
flowchart TD
    A[Pedido e critérios de aceite] --> B[Plano e escopo]
    B --> C[Teste e implementação]
    C --> D[Revisão técnica]
    C --> E[Revisão de requisitos]
    D --> F[Validação independente]
    E --> F
    F --> G[Entrega local ou PR autorizado]
```

- **Trabalho em paralelo.** Fatias independentes podem avançar juntas quando há capacidade e os arquivos permitem.
- **Retomada.** A Fábrica confere o estado registrado antes de prosseguir. Uma resposta perdida pode exigir reconciliação.
- **Correção seletiva.** Com `recover`, a Fábrica pode corrigir a parte afetada quando há evidência e autorização. Responder a requisitos, aceitar o teste inicial e promover a mudança exigem decisões explícitas.

## Uso vigente

Confira a versão da cópia em uso com `node bin/factory.mjs --version`. Os comandos abaixo partem da raiz da distribuição. Substitua `ALVO` pela pasta do projeto e `ID` pelo identificador original.

### Quem usa o campo que vai mudar?

No Paseo, peça “Adicione uma classificação ao cadastro de clientes e preserve os clientes antigos. Mostre quem usa a API antes de alterar arquivos”. O coordenador prepara os arquivos de entrada no escopo autorizado. Você decide se quer incluir consumidores adicionais, sem preencher JSON.

Para experimentar offline, prepare os [dois módulos e o pedido de exemplo](docs/cli.md#v013-analise-local). Substitua `PEDIDO.json` pelo caminho da cópia privada, fora do projeto.

```sh
node bin/factory.mjs impact map "ALVO" "PEDIDO.json"
```

Procure `form.mjs` em `result.impacts`. A linha 1 mostra a dependência direta de `api.mjs`. O mapa lê ESM estático no recorte permitido, sem executar o projeto ou abrir sessões. Investigue imports dinâmicos em `result.gaps`. Em demandas abertas com mapa, use `impact compare` após a integração para conferir a cobertura da revisão.

A memória local é opcional e começa desligada. Para reutilizar decisões, confirme as fontes e a autorização vigente por canal independente em cada sessão. Sem essa confirmação, consulte diretamente o material permitido. Mantenha consultas e trechos fora de envios e relatórios.

### Abrir e retomar uma demanda por fatias

Prepare o [perfil descartável e o módulo de exemplo](docs/installation.md#configurar-a-condução-local). O perfil de teste usa dados fictícios e mantém seu cadastro pessoal intacto. Use o [plano local v2](examples/plano-012.json). Confira se a prévia indica `manual` antes de abrir.

```sh
node bin/factory.mjs config preview "ALVO" "examples/plano-012.json"
node bin/factory.mjs run "ALVO" "examples/plano-012.json"
node bin/factory.mjs summary "ALVO" simples-012
node bin/factory.mjs status "ALVO" simples-012
node bin/factory.mjs resume "ALVO" simples-012
node bin/factory.mjs report "ALVO" simples-012
```

No padrão `manual`, `run` abre uma vez e para antes de reservar trabalho. `resume` consulta o estado e `report` mostra o último registro confirmado. Veja `result.nextAction`. Para avançar nas etapas ordinárias autorizadas com `advance`, consulte [autonomia e limites](docs/cli.md#conduzir-e-retomar-uma-demanda-local).

No Paseo, a Fábrica atualiza automaticamente o [ticket reservado pela coordenação](docs/paseo.md#acompanhar-uma-demanda-por-fatias), mesmo em `manual` e com o painel em outra pasta. Acompanhe as fatias, o saldo e a próxima ação sem configurar o painel. A atualização preserva a autonomia. Sem vínculo seguro ou se o painel falhar, consulte `report` localmente.

<a id="preferencia-por-atribuicao"></a>

### Preferência por atribuição

Para `routing: {}`, configure o [cadastro privado](docs/installation.md#proteger-o-perfil-e-a-configuração) em `~/.config/fabrica/routing.json`. A estratégia padrão é `balanced`. Salve a [consulta de exemplo](examples/consulta.json) como `CONSULTA.json`. Ajuste `assignment` e `dataClass` à etapa e aos dados autorizados.

```sh
node bin/factory.mjs routing simulate "ALVO" ID "CONSULTA.json"
```

A [simulação](docs/cli.md#simular-e-configurar-o-envio) pode consultar o catálogo sem reservar trabalho. Se aparecer `modeVerification: "unverified"`, o catálogo não confirmou o ID do modo. Confira o ID antes do envio. Em caso de bloqueio, leia `error` e consulte o [contrato](contracts/interface-contract.md#v090-routing-decision).

Para indicar preferências por etapa em novos trabalhos, acrescente [`preferByAssignment`](docs/cli.md#preferencia-por-atribuicao) ao cadastro pessoal. A preferência da demanda precede o mapa, seguido do projeto, da preferência global e do padrão. Guarde o cadastro anterior e retome cada trabalho com a [distribuição compatível](docs/recovery.md#escolher-a-distribuição-para-retomar).

## Ensaio roteado

Use um alvo descartável e o [cadastro fictício](examples/cadastro-ficticio.json) em um perfil separado. Siga a [preparação do ensaio](docs/cli.md#ensaio-local-t16).

```sh
node bin/factory.mjs begin "ALVO" demo-roteado "examples/plano-roteado.json"
node bin/factory.mjs summary "ALVO" demo-roteado
```

<a id="f8--operação-e-recuperação"></a>
<a id="f9--balanço-de-ciclos"></a>

<a id="arquitetura-e-agentes"></a>

## Documentação

- [CLI](docs/cli.md) · [Progress no Paseo](docs/paseo.md#acompanhar-uma-demanda-por-fatias) · [Relatórios e exportação F9](docs/metrics.md)
- [Catálogo](docs/catalogo.md) · [Arquitetura](docs/arquitetura.md) · [Especificação](spec.md)
- [Implantação e recuperação](docs/recovery.md#implantação-e-recuperação) · [Histórico de execução](docs/execucao.md)
- [Roadmap](ROADMAP.md) · [Histórico de versões](https://github.com/rronqui/Fabrica-Software-Paseo/releases)

### Estado e retomada

Confira `summary` e `status` em privado. Nos planos locais v2 da regra 2, use `resume` com o ID original para retomar o fluxo nativo. Para os fluxos anteriores, consulte o [guia de retomada](docs/cli.md#revisar-e-retomar).

```sh
node bin/factory.mjs summary "ALVO" ID
node bin/factory.mjs status "ALVO" ID
```

Mantenha `.factory/runs/` fora do Git. Pode conter código e registros privados.

<a id="recomendacoes-da-retrospectiva"></a>

### Recomendações da retrospectiva

A [retrospectiva](retro/SKILL.md) avalia somente o produto entregue. Use `prepare` para recuperar uma preparação interrompida e `status` para consultar propostas locais.

```sh
node bin/factory.mjs retro-issues prepare "ALVO" ID
node bin/factory.mjs retro-issues status "ALVO" ID
```

Somente o operador, em terminal e conta separados dos agentes, pode executar `node bin/factory.mjs retro-issues publish "ALVO" ID PROPOSTA`. Antes disso, confira [destino, permissões e confirmação individual](docs/cli.md#recomendacoes-da-retrospectiva). Verifique a etiqueta `factory:retrospective` e digite o ID da proposta somente se aprovar o texto.

<a id="f7--abrir-e-entregar-por-tipo"></a>

## Governança automática de pull requests

Na `main` deste projeto, o [Ship](ship/SKILL.md) exige `quality`, `fabrica/review` e `fabrica/validation` para a revisão atual. O merge de versão exige decisão humana. A implantação requer autorização separada. [Governança](docs/governance.md) · [Entrega e versões](docs/releases.md)

## Compatibilidade

Para `options`, siga o [tutorial legado](docs/paseo.md). Para retomar uma demanda anterior, [escolha uma distribuição compatível](docs/recovery.md#compatibilidade).

### Atalhos de versões anteriores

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

[Abra uma issue](https://github.com/rronqui/Fabrica-Software-Paseo/issues/new/choose) e consulte o [guia de contribuição](CONTRIBUTING.md) e a [política de documentação](docs/documentation-policy.md). Para vulnerabilidades, use o [canal privado](SECURITY.md).

## Licença

[MIT](LICENSE) · Copyright © 2026 rronqui. Agradecimentos ao [UsefulSkills](https://github.com/rronqui/UsefulSkills) e aos [projetos de origem](NOTICE).
