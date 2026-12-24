# Coordinate coding agents from request to pull request

<p align="center">
  <img src="docs/assets/fabrica.svg" alt="Fábrica de Software com Paseo" width="100%">
</p>

<p align="center"><strong>Tests, independent review and a record of every decision.</strong></p>
<p align="center"><a href="README.md">Português</a> · <strong>English</strong></p>

**Local slice execution in this development tree.** Use this tree’s CLI for plans with `routing.version = 2`. See the [sample plans](docs/propostas/guia-0.11.0.md) and [command reference](docs/cli.md#execução-local-por-fatias) in Portuguese. Existing 0.10.0 installations keep their original workflow.

[![CI](https://github.com/rronqui/Fabrica-Software-Paseo/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/rronqui/Fabrica-Software-Paseo/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/rronqui/Fabrica-Software-Paseo?color=3371b8)](https://github.com/rronqui/Fabrica-Software-Paseo/releases/latest)
[![Node.js](https://img.shields.io/badge/Node.js-20%20%7C%2022%20%7C%2024%2B-287858)](package.json)
[![MIT](https://img.shields.io/badge/license-MIT-5e55b5)](LICENSE)

**[Current workflow](#current-workflow) · [Try it](#first-run) · [Workflow](#how-it-works) · [PR governance](#automated-pull-request-governance) · [Installation](#installation) · [Guides](#documentation) · [Contributing](#contributing)**

Fábrica helps teams using coding agents answer three questions before accepting a change. **Which requirement does it meet? Which test proves it? Who reviewed the files that will ship?**

Paseo manages agent sessions. Fábrica coordinates their work, defines and checks the scope of each task and records the evidence for each delivery. The executor controls write access. Start in a local folder and adopt the GitHub workflow when your project is ready.

## Current workflow

Use a [verified installation](docs/installation.md#manter-uma-cópia-separada) or run the CLI from the distribution root. Run `node bin/factory.mjs --version` to check the version in the [manifest](package.json).

For local v2 plans, follow the [slice drill](#start-and-resume-a-request-in-slices). For `routing: {}`, follow these steps.

1. Run the [offline demo](#first-run) and prepare your first request in the target project.
2. Open a test run with the [local routing drill](#local-routing-drill). For authorized work, adapt the [distributed plan](examples/plano-roteado.json) with `routing: {}` and prepare the [protected registry](docs/installation.md#proteger-o-perfil-e-a-configuração) at `~/.config/fabrica/routing.json`.
3. To check selection for an authorized run, prepare an input like the [sample query](examples/consulta.json) and run `node bin/factory.mjs routing simulate "ALVO" ID "CONSULTA.json"` with the run root, ID and query. The simulation shows the hypothetical choice and may query the catalog without reserving or starting work. On exit 1, read `error` in the JSON and follow the [CLI diagnostics](docs/cli.md#simular-e-configurar-o-envio). `modeVerification: "unverified"` means the catalog could not confirm the mode ID. Check the ID before dispatch. [Decision contract](contracts/interface-contract.md#v090-routing-decision)
4. Before the [first dispatch](docs/cli.md#primeiro-envio), confirm authorization and the workspace. See [how to monitor and resume work](#resume-work).

### Start and resume a request in slices

For a drill without sessions, prepare the [test registry](docs/installation.md#configurar-a-condução-local) and a disposable folder containing `filtro.mjs`. Save the first JSON block in the [guide](docs/propostas/guia-0.11.0.md#cadastro-fictício-para-uma-nova-instalação) as `~/.config/fabrica/factory.json` in a test profile to keep your regular registry intact. The [local v2 plan](examples/plano-012.json) uses synthetic data. From the distribution root, replace `TARGET` with the test folder. Check that the preview shows `manual` before opening the run.

```sh
node bin/factory.mjs config preview "TARGET" "examples/plano-012.json"
node bin/factory.mjs run "TARGET" "examples/plano-012.json"
node bin/factory.mjs resume "TARGET" simples-012
node bin/factory.mjs report "TARGET" simples-012
```

Omitting `autonomy` from `factory.json` selects `manual` by default. `run` opens the request once and stops before reserving work. In this mode `resume` only reads local state by ID. Check `result.nextAction` and use `report` to read the last confirmed generation, even after an interruption.

For authorized work, `advance` runs ordinary steps and `recover` also allows corrections backed by evidence within the existing limits. Answering requirements, independently accepting RED and promoting locally require explicit decisions. See the [CLI guide](docs/cli.md), [optional Progress panel](docs/paseo.md#acompanhar-uma-demanda-por-fatias) and [F9 export](docs/metrics.md). Ship and publication require separate authorization after local delivery.

<a id="assignment-preference"></a>

### Assignment preference

To prefer a target for one stage without changing the others, add the `preferByAssignment` member to the root of the private registry `~/.config/fabrica/routing.json`. Each key is one of the eight assignments, such as `review-requirements`, and each value is the ID or alias of a target that is already registered. With the [sample registry](examples/cadastro-ficticio.json), for example, `"preferByAssignment": { "review-requirements": "destino-ficticio" }` affects only the requirements review. Only the personal registry accepts the field, and a change applies to runs opened after it.

The demand preference takes precedence over the map, which takes precedence over the personal preference for the root, the global preference and the distributed default. If the preferred target is not eligible, the choice falls back to the other preferences and to `balanced` ranking, always within the authorized restrictions, floor, data and cost. The [simulation](docs/cli.md#simular-e-configurar-o-envio) shows the result of each origin in `decision.preferences`. Without the field, opening, simulation and receipts stay the same.

A run opened with the map records the policy as `version: 2`, which an earlier distribution cannot read. Before adding the field, keep a private copy of the registry without it and check [how to choose the distribution to resume](docs/recovery.md#escolher-a-distribuição-para-retomar). [Preference rules](contracts/interface-contract.md#preferencia-por-atribuicao-contrato)

<a id="retrospective-recommendations"></a>

### Retrospective recommendations

The [retrospective](retro/SKILL.md) evaluates only the product of the demand. Each finding uses `category: "product"` and each proposal uses `target: "product"`. Suggestions about agents, team routing, execution costs or orchestration stay out. When the product is the Factory itself, a verifiable improvement to a delivered feature is eligible.

With valid proposals, `retro` prepares previews locally and returns `followUp`. Use `prepare` to recover an interrupted operation or an earlier analysis. Check the situation of each proposal at any time, including those already sent when the delivery changed afterwards. Both operations are local and use no network. For publication, the situation recorded in your operator account is the one that counts.

```sh
node bin/factory.mjs retro-issues prepare "ALVO" ID
node bin/factory.mjs retro-issues status "ALVO" ID
```

To create an issue in the project's GitHub repository, open a terminal in your operator account, separate from the agents' account. From the root of the distribution installed in your profile, run `node bin/factory.mjs retro-issues publish "ALVO" ID PROPOSTA`. The `factory:retrospective` label must already exist in the repository. Authorize read access, enter the credential when prompted, check the destination and text, and type the proposal ID to approve. After confirmation, repeating the operation returns the same link.

For a Git delivery, the destination must be the repository Ship verified. If the remote points to a different repository, the proposal stays pending. Even with a single valid GitHub remote, an uncertain origin in `.git/config` leaves the proposal pending. Examples include an unrecognized GitHub URL, a GitHub URL with credentials, an `include` directive or a line continuation. Quotes or backslashes anywhere in a remote URL also make the origin uncertain, even in local Windows paths. Also check whether `core.worktree`, `core.bare` or `extensions.worktreeConfig` make the project root uncertain.

Keep the private store in your profile separate from the project and the distribution. If either directory overlaps the store, `prepare` and `status` stop with `RETRO_STORE_UNTRUSTED` without writing. The CLI checks the `publish` channel first and may return `RETRO_OPERATOR_CHANNEL_UNAVAILABLE` before reporting the overlap. Use a local root for `ALVO`. UNC paths are unsupported. In an agent session, a pipe or automation, `publish` rejects the channel before resolving paths, without network access.

If the result is `UNKNOWN`, repeat `publish` only to check the repository recorded on the first attempt. Even if the project or remote has changed, the operation does not create another issue. Resolve pending items before moving the project. At a different path, the CLI cannot find the recorded proposals and blocks publication.

[Commands and codes](docs/cli.md#recomendacoes-da-retrospectiva) · [Operator account](docs/installation.md#operador-da-publicacao) · [Pending recommendations](docs/recovery.md#recomendacoes-pendentes)

## First run

From the distribution root, with a [supported Node.js version](#installation) on `PATH`, run the demo. It uses synthetic data and runs offline without an account or provider.

```sh
node examples/demo.mjs
```

For automation, use absolute paths for Node and `examples/demo.mjs` to run from any directory, even with an empty `PATH`.

<img src="docs/assets/demo.svg" width="760" alt="Demo output. Plan demo-1 is ready, execution is pending and no agents have been dispatched.">

The [demo](examples/demo.mjs) prepares an unfinished filter function in a temporary directory, registers the [plan](examples/plano.json), reads the summary and removes the directory. The output shows `demo-1`, `READY`, `short`, `PENDING`, zero assignments and `Preparar RED`. The next step is to prepare the test that reproduces the failure.

### Try it in Paseo

Open the project that will receive the change. Use `$fabrica` if your agent recognizes it. Otherwise, provide the path to this repository and point the agent to the [alignment skill](alignment/SKILL.md). For a project that exports `ativos` from `ativos.mjs`, try this request.

> Use Fábrica to fix `ativos(itens)`. Return a new list of items whose `ativo` field is exactly `true`, in the original order. Preserve the input, including empty lists. Only change `ativos.mjs` and `ativos.test.mjs`. Run `node --test ativos.test.mjs`. Show me the available models, permissions and dispatch limit before delegating. Deliver locally.

Before delegating, check the connection and workspace in the [first dispatch guide](docs/cli.md#primeiro-envio). Live sessions can consume provider credits. Detailed guides and agent instructions are in Portuguese.

## Local routing drill

Use a local distribution, a disposable target and a separate test profile. Follow the [profile setup](docs/installation.md#proteger-o-perfil-e-a-configuração) to copy the [sample registry](examples/cadastro-ficticio.json) into the disposable profile. From the distribution root, replace `ALVO` with the path to the test directory.

```sh
node bin/factory.mjs begin "ALVO" demo-roteado "examples/plano-roteado.json"
node bin/factory.mjs summary "ALVO" demo-roteado
```

The [routed plan](examples/plano-roteado.json) opens the filter request. `begin` returns the private alignment with `READY` and route `short`. `summary` shows eight `pending` stages and `pending` promotion. Opening the run and reading its state require no Paseo connection. To inspect `status`, try `balance` or interpret a refusal to open the run, follow the [CLI drill](docs/cli.md#ensaio-local-t16).

## How it works

```mermaid
flowchart TD
    A[Request and acceptance criteria] --> B{Analysis required?}
    B -->|Yes| C[Specification and plan review]
    B -->|No| D[Failing test]
    C --> D
    D --> E[Test review and implementation]
    E --> F[Technical review]
    E --> G[Requirements review]
    F --> H[Independent validation]
    G --> H
    H --> I[Local delivery or handoff to Ship]
```

### Why use Fábrica?

| When you need to… | What Fábrica provides |
| --- | --- |
| Align on a structural change | Specification-driven development (SDD) with criteria, plans, tasks, contracts and a guide reviewed before implementation. |
| Prevent regressions | Test-driven development (TDD). A test fails for the expected reason, then the fix passes that same test. |
| Distribute work | Per-request provider, model and effort selection with concurrency and dispatch limits. |
| Separate authorship from approval | Two reviewers inspect the same change. A separate validator verifies [ten quality controls](tdd-orchestrator/references/quality-policy.md). |
| Resume interrupted work | A local history of pending assignments, original files and the next action. |
| Track delivery | Release and recovery procedures, rework metrics and evidence-based retrospectives. |

The diagram shows a behavioral change. Documentation-only updates require a review of content, examples and links. Start with [diagnosis](bug-diagnosis/SKILL.md) when fixing a defect.

## Automated pull request governance

[Ship](ship/SKILL.md) binds delivery to the issue and the evaluated commit. Governance is opt-in per repository and enabled on this project's `main`. GitHub requires three successful checks.

| Check | What it verifies |
| --- | --- |
| `quality` | Project CI. Here it covers security, Linux and Windows tests and package checks. |
| `fabrica/review` | Independent technical and requirements reviews with no blocking findings. |
| `fabrica/validation` | Independent verification of acceptance criteria, tests, documentation and other evidence. |

Ship checks the origin of results and the current revision before requesting automatic integration for eligible product PRs. Changes to the base or content can invalidate previous approvals. **Release PRs require a human decision to merge.** Deploying a service requires separate authorization.

[Configure governance](docs/governance.md) · [Choose a delivery type](docs/releases.md#abrir-e-entregar-por-tipo)

## Architecture and agents

The [Node.js CLI](bin/factory.mjs) receives a plan. The [core](core/slice.mjs) checks its scope and keeps records in the target project. The [Paseo adapter](adapters/paseo.mjs) reads the catalog, starts sessions and collects results.

- **10 skills** guide decisions such as diagnosing a defect, designing an API, resolving conflicts and preparing a release.
- **12 roles** split responsibilities among test authors, developers, reviewers, validators and other participants. Each role can use a model authorized for the request.

The [catalog of 42 capabilities](docs/catalogo.md) distinguishes procedures led by the coordinator from actions automated by the CLI.

## Installation

| Use | Requirements and compatibility |
| --- | --- |
| Local CLI | Node.js `^20.19.0`, `^22.12.0` or `>=24.0.0`. The CLI uses built-in modules. |
| Delegation | [Paseo](https://paseo.sh/docs) and a configured provider. Supervised trials used Codex and OpenCode on Windows. |
| GitHub delivery | Git, authenticated GitHub CLI, Actions and protections configured for the target repository. |

The CLI coordinates one or more slices per local request using Node `*.test.mjs` tests. Paseo handles sessions. [Verified adoption](docs/execucao.md) covers supervised local requests. See [installation](docs/installation.md) and the [compatibility matrix](docs/arquitetura.md#compatibilidade) for other environments.

## Documentation

| Goal | Guide |
| --- | --- |
| Run a request and select permissions | [First dispatch](docs/cli.md#primeiro-envio) · [CLI reference](docs/cli.md) |
| Understand coordination | [Architecture](docs/arquitetura.md) · [Skills and agents](docs/catalogo.md) · [Specification](spec.md) |
| Publish, deploy or recover | [Governance](docs/governance.md) · [Releases](docs/releases.md) · [Recovery](docs/recovery.md) |
| Assess delivery | [Metrics](docs/metrics.md) · [Retrospectives](retro/SKILL.md) |
| Follow the project | [Roadmap](ROADMAP.md) · [Release history](https://github.com/rronqui/Fabrica-Software-Paseo/releases) |

### Resume work

Replace `TARGET` with the original project folder and `ID` with the run identifier. For legacy runs, inspect `handoff.nextAction` and `current.status`. For rule 2, use `resume` with the original ID. For `routing: {}`, follow the [CLI recovery steps](docs/cli.md#revisar-e-retomar).

```sh
node bin/factory.mjs summary "TARGET" ID
node bin/factory.mjs status "TARGET" ID
```

Keep `.factory/runs/` out of Git. It can contain source copies and private records. See the [recovery guide](docs/recovery.md).

## Compatibility

For plans using `options`, follow the [legacy walkthrough](docs/paseo.md) and use the [distributed plan](examples/plano.json). For older records, see [how to choose a compatible distribution](docs/recovery.md#compatibilidade). Previous versions are documented in the [tags](https://github.com/rronqui/Fabrica-Software-Paseo/tags) and [changelog](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/CHANGELOG.md).

## Contributing

[Open an issue](https://github.com/rronqui/Fabrica-Software-Paseo/issues/new/choose) with a reproducible example or a proposal. The [contribution guide](CONTRIBUTING.md) covers tests and PRs. Report vulnerabilities through the [private security channel](SECURITY.md).

**Community and credits.** Join the [issue discussions](https://github.com/rronqui/Fabrica-Software-Paseo/issues) and meet the [contributors](https://github.com/rronqui/Fabrica-Software-Paseo/graphs/contributors). Thanks to the maintainers of [UsefulSkills](https://github.com/rronqui/UsefulSkills) and the upstream projects listed in the [third-party notices](NOTICE).

## License

[MIT](LICENSE) · Copyright © 2026 rronqui.
