# Coordinate coding agents from request to pull request

<p align="center">
  <img src="docs/assets/fabrica.svg" alt="Fábrica de Software com Paseo" width="100%">
</p>

<p align="center"><strong>Tests, independent review and a record of every decision.</strong></p>
<p align="center"><a href="README.md">Português</a> · <strong>English</strong></p>

[![CI](https://github.com/rronqui/Fabrica-Software-Paseo/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/rronqui/Fabrica-Software-Paseo/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/rronqui/Fabrica-Software-Paseo?color=3371b8)](https://github.com/rronqui/Fabrica-Software-Paseo/releases/latest)
[![Node.js](https://img.shields.io/badge/Node.js-20%20%7C%2022%20%7C%2024%2B-287858)](package.json)
[![MIT](https://img.shields.io/badge/license-MIT-5e55b5)](LICENSE)

**[Current workflow](#current-workflow) · [Try it](#first-run) · [Workflow](#how-it-works) · [PR governance](#automated-pull-request-governance) · [Installation](#installation) · [Guides](#documentation) · [Contributing](#contributing)**

Fábrica helps teams using coding agents answer three questions before accepting a change. **Which requirement does it meet? Which test proves it? Who reviewed the files that will ship?**

Paseo manages agent sessions. Fábrica coordinates their work, defines and checks the scope of each task and records the evidence for each delivery. The executor controls write access. Start in a local folder and adopt the GitHub workflow when your project is ready.

## Current workflow

Open a new authorized run using the [routing example](examples/plano-roteado.json) with `"routing": {}` and omit `options`. The default **`balanced`** strategy favors lower comparable cost for routine work, a suitable quality class for development, and higher quality for architecture, critical reviews and high-risk work. Preferences apply in this order: request, personal project, global, and default. An unavailable exact request blocks the choice. Authorization and budget limits still apply.

Run `node bin/factory.mjs --version` to check your distribution. The [legacy example](examples/plano.json) uses `options` and remains compatible with 0.8.x.

1. [Try the CLI offline](docs/cli.md#ensaio-local-t16) in a disposable environment without dispatching work.
2. Keep the authorized registry at `~/.config/fabrica/routing.json` in the trusted operator profile outside the target. Copy the native mode ID reported by the provider. Confirm the default ID with `defaultMode` or confirm an alternate ID in the existing provider inspector. See the [registry contract](contracts/interface-contract.md#v090-routing-schema).
3. Check the [command matrix](docs/cli.md#matriz-de-comandos) and [simulate the choice](docs/cli.md#simular-e-configurar-o-envio). The simulation reports only `providers` and `models` in `queries` and leaves the run unchanged. Titles in `modes` cannot establish an ID. An evaluated mode whose ID remains unconfirmed has `modeVerification: "unverified"`. A valid exhaustive ID list that excludes the mode yields `MODE_INCOMPATIBLE` for that destination. See the [current contract](contracts/interface-contract.md#v090-t17-contrato).
4. Dispatch only with authorization and an existing workspace for the target root. The first intent pins the authority and workspace. After a lost or inconclusive response, preserve the reservation and [collect the same attempt](docs/cli.md#revisar-e-retomar) through the original connection.

For rejected experimental records, preserve the original files and distribution. Reconcile pending work there before opening an equivalent run with a current registry and a new request. See [installation](docs/installation.md#proteger-o-perfil-e-a-configuração) and [recovery](docs/recovery.md#escolher-a-distribuição-para-retomar).

This workflow and the CLI reference take precedence over the [historical transition notes](README.md#v090). The CLI reference is in Portuguese.

## First run

With Git and Node.js 22.12 or later in the 22.x series, run the demo below. It uses synthetic data and requires no Paseo account or model credits.

```sh
git clone https://github.com/rronqui/Fabrica-Software-Paseo.git
cd Fabrica-Software-Paseo
node examples/demo.mjs
```

<img src="docs/assets/demo.svg" width="760" alt="Demo output. Plan demo-1 is ready, execution is pending and no agents have been dispatched.">

The [demo](examples/demo.mjs) creates an unfinished filter function in a temporary folder, registers the [plan](examples/plano.json), reads the summary and removes the folder. `READY` means the acceptance criteria are defined. `PENDING` and zero assignments mean implementation has yet to start. The next action, *Preparar RED*, is to prepare the failing test.

### Try it in Paseo

Open the project that will receive the change. Use `$fabrica` if your agent recognizes it. Otherwise, provide the path to this repository and point the agent to the [alignment skill](alignment/SKILL.md). For a project that exports `ativos` from `ativos.mjs`, try this request.

> Use Fábrica to fix `ativos(itens)`. Return a new list of items whose `ativo` field is exactly `true`, in the original order. Preserve the input, including empty lists. Only change `ativos.mjs` and `ativos.test.mjs`. Run `node --test ativos.test.mjs`. Show me the available models, permissions and dispatch limit before delegating. Deliver locally.

Follow the [legacy Paseo walkthrough](docs/paseo.md) to run the change and inspect the evidence. Live sessions can consume provider credits. Detailed guides and agent instructions are in Portuguese.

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

The CLI coordinates one behavioral change per request using Node `*.test.mjs` tests. Paseo is the only bundled adapter. [Verified adoption](docs/execucao.md) covers supervised local requests. See [installation](docs/installation.md) and the [compatibility matrix](docs/arquitetura.md#compatibilidade) for other environments.

## Documentation

| Goal | Guide |
| --- | --- |
| Run a request and select permissions | [Getting started](docs/paseo.md) · [CLI reference](docs/cli.md) |
| Understand coordination | [Architecture](docs/arquitetura.md) · [Skills and agents](docs/catalogo.md) · [Specification](spec.md) |
| Publish, deploy or recover | [Governance](docs/governance.md) · [Releases](docs/releases.md) · [Recovery](docs/recovery.md) |
| Assess delivery | [Metrics](docs/metrics.md) · [Retrospectives](retro/SKILL.md) |
| Follow the project | [Roadmap](ROADMAP.md) · [Release history](https://github.com/rronqui/Fabrica-Software-Paseo/releases) |

### Resume work

Replace `TARGET` with the original project folder and `ID` with the run identifier. For legacy runs, inspect `handoff.nextAction` and `current.status`. For routed runs, follow the [CLI recovery steps](docs/cli.md#revisar-e-retomar).

```sh
node bin/factory.mjs summary TARGET ID
node bin/factory.mjs status TARGET ID
```

Keep `.factory/runs/` out of Git. It can contain source copies and private records. See the [recovery guide](docs/recovery.md).

## Contributing

[Open an issue](https://github.com/rronqui/Fabrica-Software-Paseo/issues/new/choose) with a reproducible example or a proposal. The [contribution guide](CONTRIBUTING.md) covers tests and PRs. Report vulnerabilities through the [private security channel](SECURITY.md).

**Community and credits.** Join the [issue discussions](https://github.com/rronqui/Fabrica-Software-Paseo/issues) and meet the [contributors](https://github.com/rronqui/Fabrica-Software-Paseo/graphs/contributors). Thanks to the maintainers of [UsefulSkills](https://github.com/rronqui/UsefulSkills) and the upstream projects listed in the [third-party notices](NOTICE).

## License

[MIT](LICENSE) · Copyright © 2026 rronqui.
