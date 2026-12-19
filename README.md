# Fábrica de Software com Paseo

**Coordene agentes de código no Paseo e confira o que foi testado, revisado e aprovado antes de entregar uma mudança.**

[![CI](https://github.com/rronqui/Fabrica-Software-Paseo/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/rronqui/Fabrica-Software-Paseo/actions/workflows/ci.yml) [Versões](https://github.com/rronqui/Fabrica-Software-Paseo/releases) · [Primeira demanda](#primeira-demanda) · [Como funciona](#como-funciona) · [Retomada](#estado-e-retomada) · [Guia do Paseo](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/paseo.md) · [Contribuição](#como-contribuir) · [Licença MIT](LICENSE)

A Fábrica é uma CLI em Node.js acompanhada de instruções para agentes. Você define o resultado esperado, os arquivos que podem mudar e o limite de envios. O coordenador distribui o trabalho pelo Paseo. A CLI registra as decisões e verifica se os testes, as revisões e a validação correspondem à mesma versão dos arquivos.

Por exemplo, ao pedir uma correção em um filtro, você pode conferir **qual teste reproduziu o defeito**, quem revisou a correção e se algo mudou depois da aprovação. Se a sessão cair, outra pessoa pode retomar a demanda pelo identificador.

| Antes de começar | O que considerar |
| --- | --- |
| Escopo | A [adoção validada](docs/execucao.md) cobre demandas locais acompanhadas. A CLI trabalha com uma mudança de comportamento por demanda e testes Node `*.test.mjs`. |
| Ambiente | O único adaptador incluído é o [Paseo](adapters/paseo.mjs). Há ensaios com Codex e OpenCode no Windows. Confira a [matriz de compatibilidade](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/arquitetura.md#compatibilidade) para outros ambientes. |
| Entrega | O modo `local` funciona sem Git. O modo `git` encaminha a revisão aprovada ao [Ship](ship/SKILL.md). Abrir PR, publicar uma versão ou implantar um serviço exige autorização própria. |

## Primeira demanda

Escolha **um** dos caminhos abaixo. Ambos usam a função `ativos(itens)` para mostrar como especificar uma mudança pequena e verificável.

### Se a Fábrica já está disponível na sessão

Abra no Paseo a pasta do **projeto que receberá a mudança**. Se o seu agente reconhecer `$fabrica`, use o atalho. Caso contrário, informe o caminho da Fábrica e peça que leia este README e a [skill de alinhamento](alignment/SKILL.md).

Para um projeto que já exporta a função em `ativos.mjs`, experimente este pedido.

> Use a Fábrica para corrigir `ativos(itens)`. Retorne uma lista nova com os itens cujo campo `ativo` seja exatamente `true`. Preserve a ordem e a entrada original. Para uma lista vazia, devolva outra lista vazia.
>
> Altere apenas `ativos.mjs` e `ativos.test.mjs`. Use dados fictícios e rode `node --test ativos.test.mjs`. A entrega é local. Antes de delegar, mostre o plano, os provedores, os modelos, as permissões e o limite de envios para eu aprovar.

Confira o plano antes do primeiro envio. Ao final, peça o identificador da demanda, o resultado dos testes e o estado da revisão. [Veja como conferir a entrega](#estado-e-retomada).

### Se você acabou de clonar o repositório

**Experimente a CLI sem chamar agentes.** Você precisa apenas do Node.js em uma versão aceita por [`engines`](package.json) (`^20.19.0 || ^22.12.0 || >=24.0.0`). O CI usa Node 22.23.2. A CLI usa módulos nativos e pode rodar direto do clone. Se já estiver na raiz do repositório, pule as duas primeiras linhas.

```sh
git clone https://github.com/rronqui/Fabrica-Software-Paseo.git
cd Fabrica-Software-Paseo
node --version
node bin/factory.mjs --version
```

O último comando imprime a versão definida em [`package.json`](package.json). Consulte as [notas de versão](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/CHANGELOG.md) para saber o que mudou.

**1. Prepare um projeto de ensaio.** Na raiz da Fábrica, crie uma pasta vizinha nova. Se `../demo-fabrica` já existir, escolha outro nome e ajuste os caminhos do exemplo.

```sh
mkdir ../demo-fabrica
mkdir ../demo-fabrica/alvo
```

Salve a função abaixo em `../demo-fabrica/alvo/ativos.mjs`. Ela ainda devolve todos os itens. Deixe `ativos.test.mjs` ausente.

```js
export function ativos(itens) {
  return itens;
}
```

**2. Defina a demanda.** Salve o JSON em `../demo-fabrica/plano.json`, fora do alvo. As opções em maiúsculas são fictícias e bastam para este ensaio.

```json
{
  "runId": "demo-1",
  "capacity": 1,
  "limit": 5,
  "allowedProviders": ["PROVEDOR"],
  "options": [{
    "provider": "PROVEDOR",
    "model": "MODELO",
    "effort": "ESFORCO",
    "mode": "MODO",
    "capabilities": ["read", "write", "test"],
    "profile": "development"
  }],
  "demand": {
    "goal": "Corrigir o filtro ativos(itens) em ativos.mjs.",
    "criteria": [
      "Manter apenas itens com ativo === true, na ordem original.",
      "Devolver outra lista sem alterar a entrada, inclusive quando vazia."
    ],
    "risk": "low",
    "delivery": "local"
  },
  "tests": ["ativos.test.mjs"],
  "sources": ["ativos.mjs"]
}
```

**3. Registre e confira.** Ainda na raiz da Fábrica, execute uma vez o `begin` e consulte o resumo.

```sh
node bin/factory.mjs begin ../demo-fabrica/alvo demo-1 ../demo-fabrica/plano.json
node bin/factory.mjs summary ../demo-fabrica/alvo demo-1
```

| Saída esperada | Significado |
| --- | --- |
| `begin` → `status: READY`, `route: short` | Os critérios estão definidos e a rota curta foi selecionada. |
| `summary` → `current.status: PENDING`, `handoff.jobs: []` | A demanda está registrada. Nenhuma sessão foi solicitada e a função continua intacta. |

**O ensaio termina aqui.** O plano fica registrado no início da demanda. Para delegar de verdade, use um novo ID e opções reais desde o início, conforme o [guia passo a passo](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/paseo.md).

<details>
<summary><strong>Preparar o Paseo para enviar trabalho real</strong></summary>

Com o [Paseo](https://paseo.sh/docs) em execução, a CLI acessível e um provedor configurado, consulte o catálogo. Troque `codex` pelo identificador do provedor autorizado. No Windows, o adaptador procura o Paseo Desktop no local padrão do usuário.

```sh
paseo --json provider ls
paseo --json provider models -- codex
```

Confira modelo, esforço, modo de acesso e cota. Prefira um perfil de leitura para os revisores. O validador precisa ler e testar. As capacidades declaradas no plano orientam a seleção, mas as permissões efetivas dependem do ambiente. Os testes executam código do alvo.

No exemplo, `capacity: 1` permite uma atribuição por vez. `limit: 5` cobre teste, implementação, duas revisões e validação, sem repetição. A rota completa acrescenta três envios de preparação. Cada envio real pode consumir cota do provedor. Consulte o [roteiro de delegação](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/paseo.md#4-delegue-e-confira-a-mudança) para seguir até a aprovação.

</details>

<details>
<summary><strong>Instalar a distribuição em outra pasta ou desfazer a instalação</strong></summary>

A instalação é opcional. Na raiz da Fábrica, substitua `DESTINO` por uma pasta existente, separada do clone e do alvo. Examine as diferenças antes de instalar.

```sh
node install.mjs --dest DESTINO --check
node install.mjs --dest DESTINO
node install.mjs --dest DESTINO --check
```

Na pasta vazia, a primeira conferência retorna código 1 e lista arquivos ausentes em `drift`. Depois da instalação, espere `ok: true` e `drift: []`. A partir do destino, use `node bin/factory.mjs`. O instalador não registra o comando `fabrica`, o atalho `$fabrica` ou as skills no seu agente.

Para desfazer, preserve `.factory-install` e execute `node install.mjs --dest DESTINO --rollback` na origem. O comando restaura os originais dos arquivos que ainda correspondem à instalação e pode remover a CLI se a pasta estava vazia. Confira `preserved` na saída para identificar alterações locais mantidas. Para voltar a uma versão anterior, siga o [procedimento de recuperação](#f8--operação-e-recuperação).

</details>

## Como funciona

```mermaid
flowchart TD
  A[Objetivo e critérios de aceite] --> B{Rota}
  B -->|Curta| C[Teste que demonstra a falha]
  B -->|Completa| D[Especificação e análise independente]
  D --> C
  C --> E[Revisão do teste e implementação]
  E --> F[Integração local]
  F --> G[Revisão técnica]
  F --> H[Revisão de requisitos]
  G --> I[Validação independente]
  H --> I
  I --> J{Promoção da revisão aprovada}
  J -->|local| K[Entrega no projeto]
  J -->|git| L[Passagem ao Ship]
```

- **Alinhamento.** Questões abertas bloqueiam o avanço. Uma mudança localizada de baixo risco segue a rota curta. Risco alto ou análise solicitada levam à rota completa, com especificação, plano, tarefas, contrato e guia.
- **Teste e implementação.** O teste deve falhar pelo motivo esperado (RED). Após a revisão do teste, a implementação precisa passar no mesmo teste (GREEN). Para um defeito, comece pelo [diagnóstico](bug-diagnosis/SKILL.md).
- **Revisão e validação.** Dois revisores independentes comparam a base e a mesma candidata. Um avalia a solução técnica e o outro confere os critérios de aceite. Uma terceira instância verifica os [dez controles de qualidade](tdd-orchestrator/references/quality-policy.md).
- **Decisão.** Achados P0 ou P1 bloqueiam a aprovação. P2 e P3 ficam registrados para acompanhamento. Desde a [versão 0.8.0](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/CHANGELOG.md), o limite padrão é de duas rodadas de revisão. Ao atingir o limite com bloqueios, replaneje com o responsável.

O diagrama descreve mudanças de comportamento. Uma alteração só de documentação segue a [rota documental](#f7--abrir-e-entregar-por-tipo).

## Estado e retomada

Na raiz da Fábrica, substitua `ALVO` pela pasta original do projeto e `ID` pelo identificador usado em `begin`. Se o comando `fabrica` estiver configurado, ele pode substituir `node bin/factory.mjs`.

```sh
node bin/factory.mjs summary ALVO ID
node bin/factory.mjs status ALVO ID
```

Leia `handoff.nextAction` e confira `current.status`. Uma aprovação antiga pode ter perdido a validade.

| Estado | Próxima ação |
| --- | --- |
| `PENDING` | Confira `handoff.jobs`. Para uma atribuição pendente, use `node bin/factory.mjs collect ALVO ID ATRIBUICAO` com o ID registrado antes de considerar outro envio. |
| `BLOCKED` | Leia o motivo ou as perguntas abertas. Resolva o bloqueio com o responsável. |
| `STALE` | Compare os arquivos atuais com a revisão avaliada e renove as provas afetadas. |
| `APPROVED` | Confira a revisão e o modo de entrega. A promoção registra a aprovação dos arquivos que já estão no alvo. |

O painel Progress acompanha o trabalho. Os registros oficiais ficam em `ALVO/.factory/runs/ID/`. Preserve a pasta, mantenha-a fora do Git e proteja o acesso ao histórico e às cópias do código. Uma sessão ausente na listagem do Paseo, por si só, não justifica reenviar a tarefa.

<details>
<summary><strong>Recuperar uma base ausente ou divergente</strong></summary>

O `begin` registra o inventário e preserva os originais do escopo antes da primeira escrita. Se a cópia falhar após o primeiro checkpoint, consulte o mesmo ID. Outro `begin` com esse ID será recusado. A retomada aceita cópias íntegras de execuções anteriores que correspondam a `baseline.files`.

Se faltar um original ou o hash divergir, preserve as evidências e reconcilie as atribuições. Com autorização, restaure no caminho canônico apenas bytes de origem comprovada com o SHA-256 inicial. Se os originais forem irrecuperáveis, abandone a tentativa e abra outra demanda sobre a base reconciliada. [Contrato de preservação da base](contracts/interface-contract.md#10-f5--base-preservada-da-fatia).

</details>

## Como contribuir

Abra uma [issue](https://github.com/rronqui/Fabrica-Software-Paseo/issues) com o problema ou a proposta e trabalhe em uma branch própria. No clone da Fábrica, instale as dependências de desenvolvimento e execute os testes. No Windows, o teste dos hooks (`test:bootstrap`) exige Git for Windows x64 2.54.0.windows.1.

```sh
npm ci --ignore-scripts
npm test
npm run test:bootstrap
```

Consulte os requisitos do [guia de contribuição](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/releases.md#preparar-um-clone) antes de instalar os hooks com `npm run hooks:install`. Use Conventional Commits e inclua `Closes #N` no PR com o número da issue. Remova segredos, dados pessoais e registros privados dos exemplos e diagnósticos.

| Para se aprofundar | Consulte |
| --- | --- |
| Escolher quem faz o quê | [Catálogo de 42 capacidades, 10 skills e 12 papéis](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/catalogo.md) |
| Entender os componentes | [Arquitetura](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/arquitetura.md) e [contrato de execução](contracts/interface-contract.md) |
| Conferir decisões e critérios de aceite | [Especificação](spec.md), [plano](plan.md) e [tarefas](tasks.md) |
| Acompanhar a evolução | [Histórico de versões](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/CHANGELOG.md) e [fases do projeto](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/evolucao.md) |

## Referência operacional

[Entrega pelo Ship](#f7--abrir-e-entregar-por-tipo) · [Recuperação](#f8--operação-e-recuperação) · [Balanço de ciclos](#f9--balanço-de-ciclos)

### F7 · Abrir e entregar por tipo

O [Ship](ship/SKILL.md) escolhe a rota pelo efeito da mudança. Use `--type docs` para documentação, `--type refactor` para reorganização sem mudar o comportamento e `--type chore` para manutenção sem efeito funcional. Documentação pura exige revisão semântica independente e conferência dos exemplos e links. Uma funcionalidade (`--feat`) ou correção (`--bug`) exige TDD, mesmo quando inclui documentação.

Com autorização para atuar no GitHub, prepare as provas antes de cada etapa. O seletor `--run ID` usa `quality.json` e `quality-context.json` em `.factory/runs/ID/` na raiz do alvo. Não combine o seletor com caminhos explícitos de provas. Se a criação de uma issue ficar sem confirmação, verifique se ela já existe antes de repetir.

Consulte o [roteiro de abertura e entrega](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/releases.md#abrir-e-entregar-por-tipo) e o [contrato do Ship](contracts/interface-contract.md#9-f4--seleção-de-provas-no-ship). A [governança de PRs](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/releases.md#f6) é opcional por repositório. Quando ativada, acrescenta `fabrica/review` e `fabrica/validation` ao controle `quality`.

### F8 · Operação e recuperação

**Pacote.** Antes de atualizar, guarde a distribuição aprovada, seu hash e `.factory-install`. Para voltar, suspenda a promoção, preserve alterações locais, confira o hash e extraia o pacote anterior à parte. Reinstale a partir dele. Use uma pasta nova se o instalador antigo não aceitar o manifesto atual. Confirme `node install.mjs --dest DESTINO --check` sem divergências e `node DESTINO/bin/factory.mjs --version` antes de retomar. [Guia de recuperação](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/releases.md#implantação-e-recuperação).

**Serviço.** A CLI da Fábrica dispensa servidor e banco. Para um serviço implantado pelo Ship, confira a última linha `DEPLOY` e o [resultado da implantação](contracts/interface-contract.md#12-f8--resultado-do-deploy). Em `UNVERIFIED`, verifique a saúde manualmente. Em `FAILED`, investigue mesmo se a recuperação estiver confirmada. Com recuperação `PENDING`, suspenda a promoção e abra um incidente.

**Dados persistentes.** Antes de uma mudança incompatível, o responsável pelos dados deve comprovar o backup e a restauração, definir o limite de reversibilidade e registrar a decisão de prosseguir. Se faltar qualquer prova ou autorização, bloqueie a implantação. Reverter o serviço não desfaz uma migração de dados.

### F9 · Balanço de ciclos

O comando `balance` lê um JSON local sem consultar os checkpoints. Anonimize o alvo, a fonte, o observador e o ID da demanda. Os quatro identificadores aparecem na saída. Mantenha os registros originais em local privado.

<details>
<summary><strong>Executar um ensaio e conferir as métricas</strong></summary>

Salve como `entrada.json` e rode `node bin/factory.mjs balance entrada.json` ou `fabrica balance entrada.json`.

```json
{
  "from": "2026-01-01T00:00:00Z",
  "to": "2026-01-02T00:00:00Z",
  "records": [{
    "target": "demo", "source": "registro", "observer": "equipe", "kind": "drill",
    "summary": {"runId": "exemplo", "metrics": {"rework": []}}
  }]
}
```

O resultado contém um ensaio em `drills` com `rework: 0`. Apenas ciclos com `kind: "real"` entram em `real` e na cobertura. Confira cada par de alvo e ID na fonte, dentro da janela inclusiva.

| Medida | Como verificar |
| --- | --- |
| Entrega e execução local | Calcule `accepted − opened` e, separadamente, `summary.finished − summary.started` em milissegundos. |
| Intervenções e retrabalho | Conte em `interventions` só intervenções imprevistas. Em `summary.metrics.rework`, conte cada par de `taskId` e `reentryId` uma vez, com o respectivo `reason`. |
| Defeitos | Informe `defects` apenas com aceite e acompanhamento. Conte defeitos confirmados e vinculados desde a data mais recente entre `from` e `accepted` até `to`. |
| Recuperação | Confira `incident.failed` e `incident.restored`. Restauração ausente ou posterior à janela gera `PENDING`. Use `"incident": "none"` para ausência observada de incidente (`NA`). Se vários incidentes impedirem uma medida única, omita o campo. |

Zero é uma observação. `null` indica dado desconhecido. O [contrato do balanço](contracts/interface-contract.md#13-f9--balanço-local-v1) detalha a entrada e a cobertura. Para investigar um ciclo, volte a `summary ALVO ID`.

</details>

## Licença

Distribuído sob a [licença MIT](LICENSE). A Fábrica incorpora adaptações do UsefulSkills e de outros projetos. Consulte os [créditos e avisos de terceiros](NOTICE).
