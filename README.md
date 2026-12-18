# Fábrica de Software com Paseo

A Fábrica coordena agentes de código para levar uma demanda dos critérios de aceite até uma revisão verificável. O coordenador escolhe o que delegar. O Paseo executa as sessões. O núcleo em Node.js registra o que aconteceu e confere se o trabalho pode avançar.

**[Primeira demanda](#primeira-demanda) · [Uso no Paseo](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/paseo.md) · [42 capacidades, 10 skills e 12 papéis](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/catalogo.md) · [Arquitetura e compatibilidade](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/arquitetura.md)**

| Quero… | Por onde começar |
|---|---|
| Pedir uma mudança no meu projeto | Abra **o projeto que receberá a mudança** no Paseo e use o [pedido de exemplo](#primeira-demanda). |
| Entender como os agentes cooperam | Veja o [fluxo de uma mudança](#fluxo-de-uma-mudança) e o [contrato de execução](contracts/interface-contract.md). |
| Escolher um modelo ou avaliar outro ADE | Consulte a [matriz de compatibilidade](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/arquitetura.md#compatibilidade). |
| Retomar uma demanda interrompida | Consulte [estado e retomada](#estado-e-retomada) antes de reenviar trabalho. |
| Contribuir com a própria Fábrica | Veja [desenvolvimento](#desenvolvimento) e o [guia de releases](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/releases.md). |

## O que está disponível

A distribuição atual está na versão [0.7.0](package.json) (com F4–F9 entregues; adoção comprovada para **demandas locais acompanhadas**). O piloto inicial na 0.1.0 verificou a integridade de um pacote e detectou uma cópia alterada em um único bit. Consulte o [histórico das provas](docs/execucao.md) e a [decisão de adoção](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/piloto.md).

- **Escolha por demanda.** Os papéis descrevem responsabilidades. O plano informa as opções permitidas de provedor, modelo e esforço. O adaptador consulta o catálogo do Paseo antes de delegar.
- **Execução recuperável.** Cada envio tem identidade, escopo e revisão. O registro local permite investigar uma interrupção ou entregar a coordenação a outra pessoa.
- **Qualidade verificável.** Na mudança comportamental, o teste precisa falhar pelo motivo esperado e passar após a implementação. Dois revisores examinam a mesma revisão sob ângulos diferentes. Uma terceira instância valida as provas.
- **Entrega controlada.** O modo local funciona sem Git. O modo Git transfere o resultado ao [Ship](ship/SKILL.md). Publicação, release, implantação e operação de host têm autorizações próprias.

A CLI executa uma fatia de comportamento por demanda com testes Node `*.test.mjs`. O projeto oferece procedimentos adicionais para diagnóstico, arquitetura e operação. O único adaptador de execução incluído é o [Paseo](adapters/paseo.mjs). Há provas com Codex e OpenCode em Windows. Para outros ambientes, confira a matriz antes de assumir suporte.

## Primeira demanda

### Se a Fábrica já está disponível na sessão

Abra a pasta do **alvo** no Paseo. Se o harness reconhecer o atalho `$fabrica`, use-o no início do pedido. Caso contrário, indique ao coordenador o caminho da Fábrica e peça que leia este README e a [skill de alinhamento](alignment/SKILL.md). Exemplo para uma função que já existe no alvo:

> Use a Fábrica neste projeto. Para a função `ativos(itens)` em `ativos.mjs`, quero uma lista nova apenas com os itens cujo campo `ativo` seja `true`, na mesma ordem e sem modificar a entrada. Uma lista vazia deve produzir outra lista vazia.
>
> Antes de enviar trabalho, mostre as opções disponíveis no Paseo, os modos de acesso e o limite de envios. Restrinja as alterações a `ativos.mjs` e `ativos.test.mjs`. Use dados fictícios e execute `node --test ativos.test.mjs`. Entrega local. Pare se faltar autorização, se o requisito mudar ou se a revisão bloquear.

Confira o plano e autorize apenas as opções necessárias. O pedido em linguagem natural orienta o coordenador. A execução da CLI começa quando ele registra o plano. O [passo a passo no Paseo](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/paseo.md) traz o JSON, os comandos e os resultados esperados.

### Se você acabou de clonar o repositório

Use uma versão do Node aceita por [`engines`](package.json). A referência de teste é Node 22.23.2. Na raiz da Fábrica, confira a versão e o catálogo disponível. Para a consulta ao catálogo, tenha o [Paseo](https://paseo.sh/docs) em execução com a CLI acessível e um provedor configurado.

```sh
node --version
node bin/factory.mjs --version
paseo --json provider ls
```

A CLI da Fábrica usa módulos nativos do Node. Você pode executá-la a partir do clone. Em Windows, o adaptador usa o Paseo Desktop instalado no local padrão do usuário. O instalador abaixo é opcional e copia a distribuição para uma **pasta real já existente**, separada do código-fonte e do alvo. Substitua `DESTINO` pelo caminho escolhido.

```sh
node install.mjs --dest DESTINO --check
node install.mjs --dest DESTINO
node install.mjs --dest DESTINO --check
```

A primeira conferência pode sair com código 1 por arquivos ausentes. Leia o diagnóstico antes de instalar. A segunda deve indicar ausência de divergências. O instalador não registra automaticamente o comando `fabrica`, o atalho `$fabrica` ou as skills em cada harness. De dentro da distribuição, use `node bin/factory.mjs`. Para reverter a instalação, preserve `.factory-install` e execute `node install.mjs --dest DESTINO --rollback` a partir da origem. O `--rollback` restaura o estado original dos arquivos gerenciados e pode remover a CLI se o destino estava vazio. Ele não seleciona uma versão anterior.

<details>
<summary>Referência rápida da CLI para quem está com a distribuição local</summary>

Use este roteiro com qualquer versão a partir da v0.3.0 (que inclui a F5). Comece com uma pasta separada e uma função já importável em `ativos.mjs`, como `export function ativos(itens) { return itens; }`. Deixe `ativos.test.mjs` ausente no alvo inicial para o cenário de arquivo novo. Salve o plano fora do alvo. Substitua as opções em maiúsculas pelo que foi autorizado e verificado com `paseo --json provider models -- PROVEDOR`. Este exemplo usa uma opção elegível para todas as fases. Prefira acrescentar uma opção restrita a leitura com perfil `review` para as revisões.

```json
{
  "runId": "ativos-1",
  "capacity": 1,
  "limit": 5,
  "allowedProviders": ["PROVEDOR"],
  "options": [
    {
      "provider": "PROVEDOR",
      "model": "MODELO",
      "effort": "ESFORCO",
      "mode": "MODO",
      "capabilities": ["read", "write", "test"],
      "profile": "development"
    }
  ],
  "demand": {
    "goal": "Filtrar itens em ativos(itens) de ativos.mjs.",
    "criteria": ["Manter só ativo === true, em ordem, numa lista nova sem modificar a entrada, inclusive vazia."],
    "risk": "low",
    "delivery": "local"
  },
  "tests": ["ativos.test.mjs"],
  "sources": ["ativos.mjs"]
}
```

Prefixe cada ação com `node bin/factory.mjs`. Execute uma etapa por vez. O limite cobre cinco envios sem repetição. Os nomes de atribuição abaixo correspondem à primeira tentativa.

| Ação | Decisão antes de avançar |
|---|---|
| `begin ALVO ativos-1 PLANO.json` | Exigir `READY`. Se houver perguntas, usar `answer ALVO ativos-1 respostas.json` com pares de pergunta e resposta em uma lista. |
| `status ALVO ativos-1` | Confira a execução. No início da fatia, a Fábrica registra o escopo no checkpoint, preserva automaticamente os originais e identifica as ausências iniciais pelo inventário. Se a preparação falhar, siga [estado e retomada](#estado-e-retomada). |
| `request ALVO ativos-1 RED` e `collect ALVO ativos-1 SliceRED` | Conferir a falha por asserção e obter revisão independente do teste. |
| `accept ALVO ativos-1 RED "PARECER" "REVISOR"` | Informar a justificativa e a identidade reais. A prova executa os testes autorizados. |
| `request ALVO ativos-1 GREEN` e `collect ALVO ativos-1 SliceGREEN` | Conferir o escopo e o mesmo teste aprovado. |
| `accept ALVO ativos-1 GREEN "MOTIVO"` e `integrate ALVO ativos-1` | Conferir a revisão integrada antes de solicitar leituras. |
| `review ALVO ativos-1 technical` | Usar `collect ALVO ativos-1 Review-technical` e reconciliar a atribuição antes do próximo eixo. |
| `review ALVO ativos-1 requirements` | Usar `collect ALVO ativos-1 Review-requirements`. Conferir os dois pareceres na mesma revisão antes de validar. |
| `validate ALVO ativos-1` e `collect ALVO ativos-1 Validate` | Conferir os dez controles e as provas do validador. |
| `promote ALVO ativos-1` e `summary ALVO ativos-1` | Exigir `current.status` igual a `APPROVED`. |

A Fábrica informa a ambos os eixos os caminhos de leitura da base e as ausências iniciais. Cada revisor lê pessoalmente os arquivos e identifica em `evidence` o arquivo, um detalhe verificável exclusivo da base e a diferença na candidata. Para um arquivo novo, registre a ausência inicial e o acréscimo. Compare os relatos com a cópia íntegra e a revisão candidata correspondente. Com capacidade 1, recolha o primeiro parecer antes de solicitar o segundo. [Guia do Paseo](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/paseo.md#preserve-a-base-para-os-revisores).

Para a rota completa, consulte o [contrato](contracts/interface-contract.md) e as [instruções do orquestrador](tdd-orchestrator/SKILL.md) antes do primeiro envio. A base precisa estar preservada antes de draft. O orçamento deve incluir os três envios de preparação da rota completa, além dos cinco deste roteiro curto.

</details>

## Fluxo de uma mudança

```mermaid
flowchart TD
  A[Objetivo e critérios de aceite] --> B{Alinhamento}
  B -->|Questão aberta| C[Registrar decisão]
  C --> B
  B -->|Rota curta| D[Teste RED]
  B -->|Rota completa| E[Especificação e análise independente]
  E --> D
  D --> F[Revisar teste e implementar GREEN]
  F --> G[Integrar a revisão local]
  G --> H[Revisão técnica]
  G --> I[Revisão de requisitos]
  H --> J[Validação independente]
  I --> J
  J --> K{Promover revisão aprovada}
  K -->|local| L[Entrega no alvo]
  K -->|git| M[Passagem ao Ship]
```

- **Rota curta** para uma mudança localizada de baixo risco com critérios claros. **Rota completa** se o risco for alto ou a demanda pedir análise. A segunda acrescenta especificação, plano, tarefas, contrato e guia antes do primeiro teste.
- **Documentação simples** pode seguir a via direta do Ship, com revisão e evidências proporcionais. Para defeitos, comece pelo [diagnóstico](bug-diagnosis/SKILL.md). O diagrama descreve a rota comportamental. Para escolher o tipo pelo efeito real e conferir a prova aplicável, consulte o [guia de tipos do Ship](#f7--abrir-e-entregar-por-tipo).
- **Limites** de escrita, orçamento e concorrência precisam ser definidos antes do envio. As instruções ajudam a controlar o trabalho. O isolamento real depende das permissões do ambiente. Testes executam código do alvo.

## Estado e retomada

Na raiz da Fábrica, substitua `ALVO` pelo caminho original do projeto atendido e `ID` pelo identificador da demanda.

```sh
node bin/factory.mjs summary ALVO ID
node bin/factory.mjs status ALVO ID
```

Consulte `current.status` e `handoff.nextAction` na síntese. Um resultado histórico pode estar desatualizado. Se houver envio pendente, use `collect ALVO ID ATRIBUICAO` com o identificador registrado. Em caso de `STALE`, investigue a diferença antes de reutilizar provas.

O estado oficial fica em `ALVO/.factory/runs/ID/`. Preserve a pasta e o caminho do alvo. O painel Progress, quando usado pelo coordenador, ajuda a acompanhar o trabalho. Os checkpoints da CLI guardam a execução. Não publique o histórico operacional ou dados confidenciais.

Com F5, uma reabertura reutiliza a base íntegra. Uma execução legada pode avançar quando seus originais preservados conferem com `baseline.files`. Se a captura parar depois do checkpoint inicial, consulte `status` e `summary` com o mesmo ID. O ID fica ocupado e outro `begin` é recusado. Cópias preexistentes sem checkpoint não servem de base para uma nova demanda. Se faltar uma cópia esperada ou o hash divergir, o envio fica bloqueado. Preserve os registros e reconcilie atribuições anteriores. Para recuperar fora do fluxo de `begin`, obtenha autorização e comprove a origem dos bytes e o SHA-256 inicial no caminho canônico. Preserve a cópia divergente antes de restaurar e confira a base antes de retomar. O conteúdo de GREEN fica excluído como fonte de restauração. Se os bytes originais forem irrecuperáveis, abandone a tentativa e abra outra demanda com novo ID sobre a base reconciliada. Se somente o leitor reportar acesso insuficiente com `BLOCKED` e `findings` vazio, use as regras vigentes de recuperação de revisão após reconciliar a tentativa. [Contrato da F5](contracts/interface-contract.md#10-f5--base-preservada-da-fatia).

## Desenvolvimento

No clone da Fábrica, execute `npm ci --ignore-scripts`, `npm run hooks:install` e `npm test`. A prova isolada dos hooks usa `npm run test:bootstrap`. O pacote é privado. Para seguir a entrega, consulte o [guia de contribuição e versões](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/releases.md).

| Documento | O que consultar |
|---|---|
| [Especificação e matriz de paridade](spec.md) | Critérios de aceite e decisões sobre cada capacidade do UsefulSkills. |
| [Plano](plan.md) e [tarefas](tasks.md) · F0 a F3 | Da prova de conceito à adoção local acompanhada. |
| [Plano de evolução](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/evolucao.md) e [tarefas](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/tarefas-evolucao.md) · F4 a F9 | Entregas independentes, trabalho em paralelo, critérios de aceite e publicação por fase. |
| [Contrato](contracts/interface-contract.md) | Responsabilidades, compatibilidade, concorrência e transferência de uma entrega. |
| [Política de qualidade](tdd-orchestrator/references/quality-policy.md) | Provas exigidas, documentação, segurança e revisão. |
| [Licença](LICENSE) e [atribuições](NOTICE) | Origem dos materiais e condições de uso. |

**F6 entregue na v0.7.0 (ativação opt-in por repositório).** Projetos sem adesão mantêm a proteção padrão com `quality`. Ao ativar a F6 via `release-bootstrap/scripts/f6.mjs`, o repositório passa a exigir também `fabrica/review` e `fabrica/validation`, mantendo a integração automática dos PRs comuns elegíveis após três resultados `success` e reconferência da revisão. A decisão sobre a versão continua separada e manual. A ativação depende de ensaio e autorização por repositório. Consulte [requisitos](spec.md#f6--governança-automática-de-prs), [tarefas e gates](tasks.md#f6) e [implantação e retorno](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/releases.md#f6).

## F4 · Abrir e entregar uma demanda com suas provas

**Disponível desde a v0.2.0.** Execute a partir da raiz do alvo. Para a demanda `demanda-a`, prepare `.factory/runs/demanda-a/quality.json` com a prova de planejamento vigente e `quality-context.json` com o digest do contexto do relatório aprovado de forma independente. Inclua no relatório de planejamento os campos do digest da política vigente, entre eles `revision`, `changes`, `documentation`, `security.checks` e `security.findings`. Em um clone da Fábrica que também seja o alvo, abra a demanda.

```powershell
node ship/bin/ship.mjs new --feat "Melhorar busca" --run demanda-a
```

Na branch criada, prepare a prova de entrega e seu contexto na mesma pasta, preservando o histórico de planejamento. Confirme o ID, a branch completa no contexto aprovado e a promoção Git vigente da execução antes de entregar.

```powershell
node ship/bin/ship.mjs ship "Melhorar busca" --run demanda-a
```

Passe `--run demanda-a` antes ou depois da descrição. Por exemplo, `ship Ajustar --run demanda-a` seleciona a demanda e usa o título `Ajustar`. Se uma chamada legada usava `--run` como parte do texto, passe a descrição literal inteira em um só argumento, como em `ship "Ajustar --run demanda-a"`. Essa forma segue o modo legado. Em `new`, informe a opção em par com o ID. Texto embutido em valores válidos como `--desc "Ajustar --run demanda-a"` permanece literal. Use `--run <id>` uma única vez, com ID válido e sem caminhos explícitos de qualidade na mesma chamada.

Para a próxima demanda, escolha seu próprio ID e seu próprio par de provas. A migração para a opção dispensa editar `ship.config.json`. Se a CLI indicar prova ausente, divergente ou obsoleta, confira o par da execução e a base. Na entrega, confira também a branch e a promoção Git.

Na consolidação de A+B, prepare um relatório que cubra da base de A à saída de B e obtenha seu contexto aprovado de forma independente. Para relatórios independentes ou consolidados, use `plan --target BRANCH --report RELATORIO --context CONTEXTO` para conferir a prova e `ship` com `--quality-report RELATORIO --quality-context CONTEXTO` para a entrega autorizada. `plan --target BRANCH --run ID` continua sendo uma conferência somente leitura de uma execução com promoção Git. Na versão instalada anterior à F4, se o bootstrap antigo bloquear `new`, use a abertura assistida autorizada com a prova de planejamento e a base conferidas. Para a entrega, use os caminhos explícitos e preserve a conferência da promoção quando exigida. Consulte o [contrato do Ship por demanda](contracts/interface-contract.md#9-f4--seleção-de-provas-no-ship) para os bloqueios da proposta.

## F5 · Preservar a base da fatia automaticamente

**Disponível desde a v0.3.0.** O [roteiro da primeira demanda](#primeira-demanda) demonstra a preservação automática da base da fatia. Na rota completa a base antecede a escrita de draft. Na curta antecede RED. O coordenador retoma a demanda e verifica a comparação dos dois eixos na mesma candidata. O procedimento de [estado e retomada](#estado-e-retomada) cobre cópias perdidas ou divergentes e execuções antigas. [Escopo e aceites](spec.md#f5--preservar-a-base-da-fatia-automaticamente) · [Evolução da F5](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/tarefas-evolucao.md#f5).

## F7 · Abrir e entregar por tipo

Use os novos comandos com uma versão que inclua F7. Em um clone da Fábrica que seja também o alvo, trabalhe da raiz com a árvore limpa e as provas de planejamento vigentes. Para mudanças apenas no guia, escolha `docs`. Para reorganização de código com comportamento preservado, escolha `refactor` e rode a regressão proporcional. Para dependência ou infraestrutura sem efeito funcional, escolha `chore`, avalie o risco e rode a regressão pertinente.

Uma atualização apenas de instruções exige revisão semântica independente e conferência de links e exemplos, sem teste de comportamento artificial. Atualizar o guia **e acrescentar uma opção funcional** exige `--feat "Adicionar opção de busca"`, com TDD para a lógica e revisão do guia. Uma correção de comportamento, inclusive urgente, exige `--bug`, TDD com prova de regressão e gates completos. Classifique pelo efeito real. [Matriz normativa AC7.2](spec.md#f7--tipos-de-demanda-do-ship).

```powershell
node ship/bin/ship.mjs new --desc "Revisar as instruções de uso" --type docs "Atualizar guia" --run demanda-a
```

Mantenha tipo e título juntos e informe cada opção uma vez. O comando gera a issue `[docs] Atualizar guia` e, se o número for 42, a branch `docs/42-atualizar-guia`. Se a consulta funcionar e `documentation` estiver ausente, o Ship avisa e abre a issue sem o rótulo. Se a consulta falhar, a abertura para antes da issue. `refactor` e `chore` têm rótulos opcionais homônimos. Os rótulos `bug` e `enhancement` continuam obrigatórios. `--type fix`, `--type feat`, seleção dupla, título vazio após normalização e opção entre o tipo e o título são inválidos.

Se a abertura falhar, confira se houve falha confirmada sem criação ou se o resultado ficou sem confirmação após o pedido de criação. Um erro ou uma resposta inválida após o pedido pode ocorrer mesmo com a issue criada. Confira no repositório autorizado título, autor, horário, corpo, número, estado e branch correspondente, quando houver. Repita somente após confirmar a ausência. Se encontrar a issue correspondente, reconcilie a abertura de modo assistido com o mesmo número e vínculo e reaproveite a branch existente. Se a dúvida persistir, pare.

Na branch criada, prepare a prova de entrega e seu contexto independente. Com `--run demanda-a`, confirme a branch completa no contexto aprovado e a promoção Git vigente da execução. Em seguida, faça a entrega autorizada.

```powershell
node ship/bin/ship.mjs ship "docs: atualizar guia" --run demanda-a
```

O Ship usa o tipo da branch, inclusive se já existia. Nesse exemplo, o commit novo é `docs: atualizar guia (#42)` e o PR novo é `docs: atualizar guia` com `Closes #42`. Com PR existente, retome a mesma entrega e confira `quality` na revisão corrente. Auto-merge continua sujeito ao gate. O [guia de provas](#f4--abrir-e-entregar-uma-demanda-com-suas-provas) cobre argumentos literais, caminhos explícitos e `plan`. Uma integração puramente documental pode encerrar sem mudança de versão. A capacidade acrescentada ao Ship nesta F7 é `feat`.

Nas cinco rotas, `new` valida a descrição normalizada, conserva o título bruto após o prefixo da issue e passa o mesmo texto bruto a `slugify`. Para formar os títulos do commit e do PR, `ship` normaliza apenas a descrição recebida na entrega e consome no máximo um prefixo de tipo reconhecido pela rota. Por exemplo, se a issue receber o número 42, `new --type docs "feat!: Guia"` gera `[docs] feat!: Guia` e `docs/42-feat-guia`. Nessa branch, `ship "feat!: guia"` gera o commit `docs!: guia (#42)` e o PR `docs!: guia` com `Closes #42` no corpo. O Ship não converte a caixa automaticamente. Na entrega, escreva o assunto em minúsculas para respeitar a regra `subject-case` do hook local `commit-msg`. Aqui, `!` serve apenas para exemplificar uma quebra de compatibilidade.

Nas rotas novas, a normalização consome um prefixo convencional inicial de qualquer dos cinco tipos e aplica as regras de `!` do contrato. Em `--bug`, `--feat`, `fix/` e `feat/`, só consome `fix` e `feat`. Por exemplo, `new --feat "docs:"` aceita o título literal. Em `feat/`, `ship "docs!: guia"` gera `feat: docs!: guia` no PR novo e preserva o `!` como parte do texto.

Se precisar voltar à versão anterior, preserve a issue, a branch, os commits e o PR existente. Para terminar um dos novos tipos, use o fluxo assistido autorizado com o mesmo tipo e vínculo, a revisão e as provas vigentes, promoção Git quando exigida, hooks, CI e `quality`. Confira o PR existente antes de retomar e suspenda a entrega se a prova não conferir. [Plano de volta](plan.md#f7--arquitetura-dos-tipos-do-ship) · [Contrato da F7](contracts/interface-contract.md#11-f7--tipos-de-demanda-do-ship).

## F8 · Operação e recuperação

**Pacote.** A CLI sem serviço dispensa endpoint e banco. Antes de atualizar, preserve o pacote anterior aprovado (ex.: `0.6.0`), seu hash de referência e o registro `.factory-install`. Para voltar a uma versão anterior, suspenda a adoção e a promoção e proteja as alterações locais. Confira o hash do pacote com o valor aprovado e extraia-o à parte. Se a versão anterior possuir menos arquivos gerenciados do que a atual (como ao voltar da `0.7.0` para a `0.6.0`), instale em um **destino isolado novo** com `node install.mjs --dest NOVO_DESTINO` (o `install.mjs` da versão anterior recusa manifestos que contenham arquivos gerenciados novos). Execute `node install.mjs --dest DESTINO --check` sem divergências e confirme `node DESTINO/bin/factory.mjs --version`. Se faltar prova ou houver divergência, interrompa. Não retome automaticamente. [Desfazer a instalação](#se-você-acabou-de-clonar-o-repositório) com `--rollback` não seleciona uma versão anterior. A reinstalação afeta apenas o pacote. Confira o serviço manualmente.

**Dados persistentes.** Antes de uma implantação incompatível, o responsável pelos dados deve verificar o backup, apresentar prova de restauração, identificar até onde a mudança é reversível e registrar a decisão de prosseguir ou parar. Sem qualquer prova aplicável, limite conhecido ou decisão favorável, bloqueie essa implantação. Um snapshot sozinho não comprova restauração. Voltar a revisão do serviço não desfaz uma migração de dados.

**Serviço.** Na versão com F8, siga o [guia do Ship](ship/SKILL.md) somente com autorização específica. Leia a última linha `DEPLOY ` conforme o [contrato](contracts/interface-contract.md#12-f8--resultado-do-deploy). Confira a saída, as versões por etapa, a causa, a duração e a ação. Restrinja o acesso aos logs e diagnósticos, que podem conter dados privados.

- `CONFIRMED` indica que a candidata respondeu com a versão esperada. Acompanhe o serviço. `UNVERIFIED` indica atualização sem sondagem. Se houver serviço, verifique a saúde manualmente antes de anunciá-la.
- `BLOCKED` deixa a atualização por fazer. Corrija a pré-condição. Em `FAILED` com `NOT_ATTEMPTED`, confira manualmente o estado antes de retomar.
- `FAILED` continua sendo falha mesmo com `recovery` igual a `CONFIRMED`. Os usuários têm a versão anterior confirmada na sondagem. Mantenha-a e investigue antes de repetir.
- Com `PENDING`, a versão ativa é incerta e pode haver indisponibilidade. Suspenda a promoção e abra incidente. Não repita automaticamente a reversão nem use o start como prova de saúde.

## F9 · Balanço de ciclos

Salve o exemplo como `entrada.json` e execute `node bin/factory.mjs balance entrada.json` ou, após instalar, `fabrica balance entrada.json`. O exemplo mostra apenas o formato de um ensaio.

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

A saída traz uma linha em `drills` com retrabalho zero. Só `kind: "real"` entra em `real` e na cobertura. Anonimize alvo, fonte, observador e ID antes de usar o comando. Esses quatro aliases são públicos. Mantenha a correspondência com os registros de fechamento em local privado. Prefira um extrato mínimo de `summary`.

Para conferir um ciclo, localize o par alvo e ID na fonte e compare a linha com os registros originais na janela inclusiva.

- Subtraia `opened` de `accepted` para obter o tempo de entrega. Confira separadamente `finished − started` do resumo para o tempo local. Ambas as durações são em milissegundos. Sem o par confirmado a duração é desconhecida.
- Reconcilie `interventions` com as intervenções imprevistas, excluindo aprovações previstas. Em `summary.metrics.rework`, conte cada par de `taskId` e `reentryId` uma vez. Sem identidade ou motivo (`reason`), a contagem é desconhecida.
- Informe `defects` somente com aceite, contando defeitos confirmados e vinculados entre o mais recente de `from` e `accepted` e o fim da janela. Sem acompanhamento, omita a medida.
- Confira `incident.failed` na janela e subtraia da restauração confirmada em `incident.restored`. Restauração ausente ou posterior à janela gera `PENDING`. Use `"incident": "none"` para ausência observada de incidente (`NA`). Se vários incidentes impedirem uma medida única, omita o campo e registre a limitação na fonte.

Zero é observado e `null` indica desconhecido. O balanço não estima custos nem decide adoção. Para voltar, consulte `fabrica summary ALVO ID` e o fechamento individual, sem migração.
