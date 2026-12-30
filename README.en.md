# From request to reviewed code

<a id="coordinate-coding-agents-from-request-to-pull-request"></a>

![Fábrica de Software com Paseo](docs/assets/fabrica.svg)

[Português](README.md) · **English** · [Latest release](https://github.com/rronqui/Fabrica-Software-Paseo/releases/latest)

Fábrica coordinates coding agents in Paseo. You define the request, the files agents may change and the acceptance criteria. Fábrica records which tests demonstrate the change, who reviewed it and what decision is still needed for delivery.

[Try it now](#first-run) · [Installation](#installation) · [How it works](#how-it-works) · [Guides](#documentation)

## Configure a project in Paseo

Open **Configurar Fábrica neste projeto** on desktop or Android. Check the project and inherited settings, then review the impact before applying changes. The [project editor](docs/configuracoes.md) requires Paseo 0.23.0 or later. The installer sets it up in interactive mode and with `--paseo` for automation.

In **Atividades e risco**, choose the activity and tap **Trocar provedor, modelo ou esforço**. Owners can [authorize the combination in the editor](docs/configuracoes.md#cadastrar-uma-combinação-no-projeto) for the current project. To view the options available in the open folder, use **Modelos e dados → Explorar Paseo**. Check [compatibility before reverting to an earlier version](docs/recovery.md#retornar-ao-formato-anterior-do-projeto).

## Installation

1. Use Node.js `^20.19.0`, `^22.12.0` or `>=24.0.0`.
2. Download the `.tgz` package from the [latest release](https://github.com/rronqui/Fabrica-Software-Paseo/releases/latest), verify its SHA-256 and extract it. Enter the folder containing `package.json`.
3. Run the demo below or follow the [installation and rollback guide](docs/installation.md#manter-uma-cópia-separada). To integrate the editor and Monitor V2 with Paseo, check that your distribution includes the reader and RPC client for this revision. The published version may follow a different procedure.

## First run

With a [supported Node.js version](#installation), run this command from the root of the extracted distribution or clone. The demo uses synthetic data and works offline without an account or provider.

```sh
node examples/demo.mjs
```

<img src="docs/assets/demo.svg" alt="Demo demo-1 with a ready plan, pending execution and zero dispatches." width="620">

**Output for `demo-1` (route `short`).** `READY` means the request is defined. `PENDING` and zero dispatches mean no agent has started work. The next step, `Preparar RED`, is to write a test that demonstrates the failure. The demo removes its temporary folder when it finishes.

### Try it in Paseo

After [configuring Paseo](docs/installation.md#habilitar-o-uso-com-agentes), open the project containing `ativos.mjs`. Use `$fabrica` if available or tell the agent where you installed Fábrica. Try this request.

> Fix `ativos(itens)`. Return a new list containing the items whose `ativo` field is exactly `true`, preserving order and the original input. Test the empty list too. Only change `ativos.mjs` and `ativos.test.mjs`. Run `node --test ativos.test.mjs`. Show me the models, permissions and dispatch limit before delegating. Deliver locally.

Check the workspace and permissions before the [first dispatch](docs/cli.md#primeiro-envio). Live sessions use your provider quota.

### Track a request

The coordinator [registers the request](docs/cli.md#registro-da-demanda) in the original project and checks the workspace before implementation. For real work under rule 2, Fábrica attempts to update the session’s Progress panel and verify the Monitor after changes. If `tracking.complete` is `false`, keep the ID, read `node bin/factory.mjs track "TARGET" ID history` and [sync tracking](docs/cli.md#sincronizar-o-acompanhamento) without repeating the work.

In Paseo, open **Fábrica** or **Todos os projetos**. [Monitor V2](docs/monitor.md) helps you find a blocked task and see who can unblock it. Opening the panel is optional. Read-only access makes no model calls and uses no agent credits. Integration runs local code on the host and requires authorization. [Desktop and Android acceptance tests](docs/monitor-ensaio.md) are pending.

<a id="why-use-fábrica"></a>

## How it works

```mermaid
flowchart TD
    A[Request and acceptance criteria] --> B[Plan and scope]
    B --> C[Test and implementation]
    C --> D[Technical review]
    C --> E[Requirements review]
    D --> F[Independent validation]
    E --> F
    F --> G[Local delivery or authorized PR]
```

- **Parallel work.** Independent slices can move forward together when capacity and file ownership allow.
- **Resuming work.** Fábrica checks the recorded state before continuing. A lost response may require reconciliation.
- **Targeted fixes.** With `recover`, Fábrica can correct the affected part when it has enough evidence and authorization. Answering requirements, accepting the initial test and promoting the change require explicit decisions.

## Current workflow

Check your copy with `node bin/factory.mjs --version`. Run the commands below from the distribution root. Replace `TARGET` with your project folder and `ID` with the original request ID.

### Who uses the field you want to change?

In Paseo, ask “Add a classification to customer records and keep existing customers working. Show me who uses the API before editing files.” The coordinator prepares the inputs within the authorized scope. You decide whether to include additional consumers without filling in JSON.

To try this offline, prepare the [two modules and sample request](docs/cli.md#v013-analise-local). Replace `PEDIDO.json` with the path to your private copy outside the project.

```sh
node bin/factory.mjs impact map "TARGET" "PEDIDO.json"
```

Look for `form.mjs` in `result.impacts`. Line 1 shows its direct dependency on `api.mjs`. The map reads static ESM within the permitted scope without executing the project or starting sessions. Investigate dynamic imports in `result.gaps`. For requests opened with a map, use `impact compare` after integration to check coverage for that revision.

Local memory is optional and off by default. To reuse decisions, confirm the sources and current authorization through an independent channel in each session. Without confirmation, inspect the permitted material directly. Keep queries and excerpts out of dispatches and reports.

### Start and resume a request in slices

Prepare the [disposable profile and sample file](docs/installation.md#configurar-a-condução-local). The test profile uses synthetic data and keeps your personal settings separate. Use the [local v2 plan](examples/plano-012.json). Check that the preview shows `manual` before opening the request.

```sh
node bin/factory.mjs config preview "TARGET" "examples/plano-012.json"
node bin/factory.mjs run "TARGET" "examples/plano-012.json"
node bin/factory.mjs summary "TARGET" simples-012
node bin/factory.mjs status "TARGET" simples-012
node bin/factory.mjs resume "TARGET" simples-012
node bin/factory.mjs report "TARGET" simples-012
```

In the default `manual` mode, `run` opens the request once and stops before reserving work. `resume` reads the local state and `report` shows the latest confirmed record. Check `result.nextAction`. To advance through authorized routine steps with `advance`, see [autonomy and limits](docs/cli.md#conduzir-e-retomar-uma-demanda-local).

In Paseo, Fábrica automatically updates the [ticket reserved by the coordinator](docs/paseo.md#acompanhar-uma-demanda-por-fatias), even in `manual` mode or when the panel is in another folder. Follow the slices, remaining dispatch budget and next action without configuring the panel. Updates preserve the autonomy setting. If the link cannot be verified or the panel fails, check `report` locally.

<a id="assignment-preference"></a>

### Assignment preference

For `routing: {}`, configure the [private registry](docs/installation.md#proteger-o-perfil-e-a-configuração) at `~/.config/fabrica/routing.json`. The default strategy is `balanced`. Save the [sample query](examples/consulta.json) as `CONSULTA.json`. Set `assignment` and `dataClass` to the authorized stage and data class.

```sh
node bin/factory.mjs routing simulate "TARGET" ID "CONSULTA.json"
```

The [simulation](docs/cli.md#simular-e-configurar-o-envio) may query the catalog without reserving work. If you see `modeVerification: "unverified"`, the catalog did not confirm the mode ID. Check the ID before dispatch. If blocked, read `error` and check the [contract](contracts/interface-contract.md#v090-routing-decision).

To set per-step preferences for new runs, add [`preferByAssignment`](docs/cli.md#preferencia-por-atribuicao) to the personal registry. The request preference comes first, followed by the map, project, global preference and default. Back up the previous registry and resume each run with a [compatible distribution](docs/recovery.md#escolher-a-distribuição-para-retomar).

## Local routing drill

Use a disposable target and the [sample registry](examples/cadastro-ficticio.json) in a separate profile. Follow the [drill setup](docs/cli.md#ensaio-local-t16).

```sh
node bin/factory.mjs begin "TARGET" demo-roteado "examples/plano-roteado.json"
node bin/factory.mjs summary "TARGET" demo-roteado
```

<a id="architecture-and-agents"></a>

## Documentation

Detailed guides are in Portuguese.

- [CLI](docs/cli.md) · [Paseo Progress](docs/paseo.md#acompanhar-uma-demanda-por-fatias) · [Reports and F9 export](docs/metrics.md)
- [Catalog](docs/catalogo.md) · [Architecture](docs/arquitetura.md) · [Specification](spec.md)
- [Deployment and recovery](docs/recovery.md#implantação-e-recuperação) · [Execution history](docs/execucao.md)
- [Roadmap](ROADMAP.md) · [Release history](https://github.com/rronqui/Fabrica-Software-Paseo/releases)

### Resume work

Check `summary` and `status` in private. For local v2 plans using rule 2, use `resume` with the original ID to continue the native workflow. For earlier workflows, see the [recovery instructions](docs/cli.md#revisar-e-retomar).

```sh
node bin/factory.mjs summary "TARGET" ID
node bin/factory.mjs status "TARGET" ID
```

Keep `.factory/runs/` out of Git. It can contain source code and private records.

<a id="retrospective-recommendations"></a>

### Retrospective recommendations

The [retrospective](retro/SKILL.md) covers only the delivered product. Use `prepare` to recover interrupted preparation and `status` to check local proposals.

```sh
node bin/factory.mjs retro-issues prepare "TARGET" ID
node bin/factory.mjs retro-issues status "TARGET" ID
```

Only the operator, using a terminal and account separate from the agents, may run `node bin/factory.mjs retro-issues publish "TARGET" ID PROPOSTA`. First check the [destination, permissions and per-proposal confirmation](docs/cli.md#recomendacoes-da-retrospectiva). Verify the `factory:retrospective` label and type the proposal ID only if you approve the text.

## Automated pull request governance

On this project's `main` branch, [Ship](ship/SKILL.md) requires `quality`, `fabrica/review` and `fabrica/validation` for the current revision. Merging a release requires a human decision. Deployment needs separate authorization. [Governance](docs/governance.md) · [Delivery and releases](docs/releases.md)

## Compatibility

For `options`, follow the [legacy tutorial](docs/paseo.md). To resume earlier work, [choose a compatible distribution](docs/recovery.md#compatibilidade).

## Contributing

[Open an issue](https://github.com/rronqui/Fabrica-Software-Paseo/issues/new/choose) and read the [contribution guide](CONTRIBUTING.md) and [documentation policy](docs/documentation-policy.md). Report vulnerabilities through the [private channel](SECURITY.md).

## License

[MIT](LICENSE) · Copyright © 2026 rronqui. Thanks to [UsefulSkills](https://github.com/rronqui/UsefulSkills) and the [upstream projects](NOTICE).
