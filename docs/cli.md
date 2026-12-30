# Referência da CLI

[Roteiro vigente](../README.md#uso-vigente) · [Tutorial legado](paseo.md) · [Recuperação](recovery.md)

Execute a CLI da raiz da distribuição. Nas sintaxes abaixo, `ALVO` é a pasta original do projeto e `ID` é o identificador da demanda, igual a `runId` no plano. Coloque caminhos com espaços entre aspas. Use `node bin/factory.mjs --version` para ler a versão do [manifesto](../package.json).

## Instalação e verificação

Use `node install.mjs --dest "../fabrica-local"` com um [destino existente e separado](installation.md). A distribuição completa integra editor e Monitor no fluxo interativo ou com `--paseo`. Sem terminal nem essa opção, instala apenas os arquivos. O instalador escreve um JSON em stdout e envia perguntas e diagnósticos a stderr. O código 1 indica falha ou divergência de arquivos. O código 2 indica integração pendente. Use `--check` e `--rollback` separadamente, ambos sem `--paseo`.

Para ler, simular, revisar e aplicar os ajustes do projeto, veja [configurações por projeto](configuracoes.md#cli-e-recuperação). Após confirmar no painel, confira o resultado com `node bin/factory.mjs config read ALVO`.

| Modo | Resultado a conferir |
|---|---|
| Sem opção | `mode: "install"`, arquivos em `changed` e cópias em `backups`. A mesma forma atualiza o destino. |
| `--paseo` | Confira `editor.status`, `monitor.status` e `monitor.probe`. A [integração no host](installation.md#decidir-sobre-o-monitor-no-host) respeita a chave global e as preferências individuais. |
| `--check` | `mode: "check"`, `ok: true` e `drift: []` se houver correspondência com a origem. Não grava nem consulta o Paseo. |
| `--rollback` | `mode: "rollback"`, originais em `restored`, remoções em `removed` e divergências mantidas em `preserved`. A reversão do registro depende de uma decisão própria. |

O instalador mantém `client: "unverified"` mesmo se conseguir ler o catálogo no host. Confira a [primeira leitura](monitor-ensaio.md) em cada cliente.

## Reservar destinos no projeto

O proprietário também pode [autorizar e gerenciar combinações pelo editor](configuracoes.md#cadastrar-uma-combinação-no-projeto), sem abrir o terminal. Os comandos abaixo são uma alternativa para operadores. A revogação no editor atua sobre a autorização da própria conta. Na CLI, a revogação abrange todas as contas do projeto.

Na cópia instalada e no mesmo perfil do editor, use um terminal local interativo. Os assistentes exigem entrada, saída e diagnósticos ligados ao terminal. Eles recusam os marcadores conhecidos de CI e de agentes com `PROJECT_TERMINAL_REQUIRED`. Cada pergunta expira em 60 segundos. Enter na confirmação cancela a operação. Esses controles evitam acionamentos acidentais. O perfil do sistema continua sendo a fronteira de confiança.

| Comando | Quando usar |
| --- | --- |
| `node bin/factory.mjs config grant ALVO` | Reservar até 50 combinações por vez para uma conta humana proprietária do host. |
| `node bin/factory.mjs config grants ALVO` | Conferir IDs, conta, escopo, estado e validade das reservas. |
| `node bin/factory.mjs config revoke ALVO` | Escolher pelos números exibidos e digitar `REVOGAR` para retirar os IDs **de todas as contas do projeto**. |
| `node bin/factory.mjs config downgrade ALVO` | Examinar a conversão para o formato anterior e, se compatível, confirmar com `CONVERTER`. |
| `node bin/factory.mjs config recover ALVO` | Na distribuição compatível, examinar a cópia arquivada e confirmar com `RECUPERAR`. Confira as [condições de recuperação](recovery.md#retornar-ao-formato-anterior-do-projeto). |

Para conceder, o operador precisa estar conectado ao daemon local como conta humana com papel `owner`. Escolha outra conta humana proprietária ou a própria na lista verificada pelo Paseo. Se a identificação falhar com `PROJECT_HOST_UNVERIFIED`, confira o host, a conexão e o papel das contas. Uma permissão de gestão isolada não basta para criar reservas.

Escolha provedor, modelo, esforço e modo pelos números exibidos. Informe o serviço, a qualidade atestada de 1 a 3 e as classes de dados separadas por vírgula. Para um preço comprovado, use ponto decimal, moeda de três letras maiúsculas e unidade de cobrança. Deixe o preço vazio se desconhecido. Defina a validade em dias inteiros positivos, confira host, projeto, conta e todas as combinações e digite `CONCEDER`. O assistente reconfere a oferta e devolve os IDs reservados e o vencimento. Em `PROJECT_OFFER_UNVERIFIED`, confira os IDs anunciados na pasta do projeto.

Conclua o [cadastro no editor](configuracoes.md#cadastrar-uma-combinação-no-projeto). A concessão preserva o cadastro pessoal e não altera as preferências. A CLI de revisão comum continua disponível para ajustes locais sem consultar provedores. `config options` mostra o cadastro efetivo. Para consultar o catálogo da pasta, use o editor.

<a id="registro-da-demanda"></a>

## Registrar e acompanhar uma demanda no Paseo

Aqui, `fabrica` abrevia `node bin/factory.mjs` na distribuição. Mantenha um único `runId` no projeto original desde o início, inclusive em correção rápida ou release. Uma pasta com provas, uma issue ou um ticket do Progress não cria o checkpoint da demanda.

**Abertura.** Para trabalho real com dados internos autorizados, adapte o [plano de exemplo](../examples/plano-012.json) ao pedido, aos arquivos e aos critérios. Use `"routing": { "version": 2, "kind": "real", "dataClass": "internal" }` e `demand.delivery = "local"`. Confira a classe permitida no cadastro e a autonomia `manual` na prévia. A publicação exige autorização separada.

```sh
node bin/factory.mjs config preview ALVO PLANO.json
node bin/factory.mjs run ALVO PLANO.json
node bin/factory.mjs track ALVO ID check
```

Use em `ID` o `runId` do plano. **Antes de implementar**, exija que `check` confirme a cadeia atual pelo leitor do Monitor e o workspace do alvo visível no Paseo. Se houver vários workspaces visíveis na mesma raiz, a Fábrica exige que o identificador da sessão do Paseo corresponda a exatamente um deles. Se faltar o workspace, cadastre o projeto pela interface autorizada do Paseo quando permitido e repita a conferência. Em caso de erro de leitura, preserve os checkpoints e investigue a origem.

Na regra 2, `run`, `resume` e `wave next` verificam o registro antes de iniciar trabalho real. Se a abertura ficar bloqueada por falta de workspace após o primeiro checkpoint, corrija o acesso e retome o ID gravado. A coleta de trabalho pendente continua disponível.

Com `status: "ok"`, confira `reader: "verified"`, `generation`, `workspaceId` e `warnings`. Em demanda real, `check` também tenta confirmar a edição e a sequência no Monitor sem gravar recibo. `plugin: "running"` informa presença. **`MONITOR_PENDING` pode coexistir com o plugin ativo** quando a leitura ainda não confirma a geração. `VISIBILITY_LOST` indica falta de confirmação do plugin. Use [`sync`](#sincronizar-o-acompanhamento) para conferir os dois canais e guardar o resultado.

**Retomada.** Antes de agir, leia `fabrica summary ALVO ID`, `fabrica status ALVO ID` em privado e `fabrica track ALVO ID history`. Este último consulta os eventos locais e informa a visibilidade mesmo sem conexão. Confira o que já ocorreu e repita `check` antes de voltar a implementar. Preserve o ID e as tentativas.

- **Fluxo nativo.** Retome com `fabrica resume ALVO ID` e siga a [próxima ação do motor](#conduzir-e-retomar-uma-demanda-local). Os checkpoints já registram fases, atribuições, agentes e resultados. Evite duplicar esses eventos.
- **Coordenação externa.** Em uma abertura manual sem execução nativa, use `fabrica track ALVO ID CHAVE ETAPA PAPEL RESULTADO`. Registre o início antes de agir e cada espera, falha ou conclusão observada. Use uma chave única por evento, com 1 a 80 caracteres. Comece por letra ou dígito e use apenas letras ASCII, dígitos, `_` ou `-`. Se a resposta se perder, consulte o histórico e repita a mesma chave com os mesmos dados. Uma mudança de resultado exige outra chave.

| Campo | Valores |
| --- | --- |
| `ETAPA` | `planning`, `implementation`, `review`, `validation`, `delivery`, `release`, `deployment`, `closure` |
| `PAPEL` | `coordinator`, `developer`, `reviewer`, `validator`, `operator` |
| `RESULTADO` | `running`, `waiting`, `passed`, `failed` |

Registre a resolução na etapa de origem. Por exemplo, se a validação está em espera, retome a validação com `running` ou confirme seu sucesso com `passed`. Após uma falha, só `passed` na mesma etapa resolve a pendência. Aprovar a implementação ou registrar o encerramento deixa a pendência de validação aberta. Confira o painel antes de encerrar, pois o encerramento administrativo é definitivo.

Depois do primeiro evento, `COORDINATED_RUN` impede iniciar ondas nativas. Continue pelo histórico. Se o motor já assumiu a execução, `NATIVE_EXECUTION` impede acrescentar eventos externos.

Exemplo de dois momentos de uma correção externa. Execute a segunda linha somente depois de confirmar o resultado.

```sh
node bin/factory.mjs track ALVO ID ajuste-inicio implementation developer running
node bin/factory.mjs track ALVO ID ajuste-fim implementation developer passed
```

**Outra pasta na coordenação externa.** Antes de trabalhar nela, use `fabrica track ALVO ID link PASTA`. Passe ao processo externo `FABRICA_RUN_ROOT` com o caminho absoluto do **ALVO original** e `FABRICA_RUN_ID` com o mesmo ID. No [Ship controlado](releases.md), mantenha `report.context.run_id` igual ao ID. Se a pasta for substituída, confira a identidade e o vínculo antes de prosseguir.

Sem workspace confirmado, `WORKSPACE_UNAVAILABLE` bloqueia `check`, `link` e o início (`running`). Ainda é possível guardar o resultado observado de uma atividade iniciada. Se receber `REGISTRATION_CHANGED`, releia a cadeia e o histórico antes de repetir.

**Conclusão.** Registre o resultado real de cada etapa externa autorizada. Só depois da última, use `fabrica track ALVO ID fim closure coordinator passed` para encerrar a coordenação. Esse marco é administrativo. Não cria sessões, aprovações nem recibo de entrega. Confira o histórico e a confirmação dos dois canais. Informe a entrega e qualquer pendência de acompanhamento separadamente.

### Substituir o grafo de uma demanda

Antes de encerrar a coordenação, confira se há tarefas manuais bloqueadas, reservadas ou em execução. Resolva essas pendências e registre o resultado. Se uma etapa externa foi reprovada, registre a aprovação da própria etapa após corrigir e verificar o problema. Encerrar com pendências impede a substituição do grafo e a edição encerrada não aceita novos eventos.

Preserve o plano anterior. Com a edição encerrada e sem trabalhos ativos ou pendências, execute `fabrica track ALVO ID history` em privado. Copie `reference` e `generation` do resultado. Obtenha a autorização do responsável para o novo grafo e guarde a decisão com as provas da demanda.

No novo plano, escolha outro `runId` e inclua o objeto `replaces` na raiz. Preencha `runId` dentro desse objeto com o ID anterior, `reference` e `generation` com os valores copiados, `reason` com o motivo e `authorization` com o SHA-256 da decisão em hexadecimal minúsculo. Mantenha o projeto, o tipo e a classe dos dados. Confira a prévia e use a abertura normal. Se o vínculo já foi usado, a geração divergiu ou a edição mudou, confira o histórico da edição vigente antes de tentar outra abertura.

A nova edição começa sem aceites herdados. O Monitor mantém os históricos e conta uma demanda quando a relação está confirmada. Para mudar apenas um plano manual, use a revisão de produção descrita a seguir.

### Registrar tarefas de produção

Na coordenação manual da regra 2, use `track` para registrar a etapa e `production` para detalhar o plano de tarefas e seus aceites. Use o alvo original, com workspace visível e antes de iniciar execução nativa. Cada arquivo contém **um evento JSON** sem `generation`. A Fábrica atribui a geração. `revision` identifica a versão do plano de produção.

```sh
node bin/factory.mjs production ALVO ID EVENTO.json
```

Exemplo de primeira declaração parcial para uma demanda ainda sem plano de produção. Use títulos autorizados para exibição no Progress e no Monitor. Guarde o arquivo de entrada fora do inventário do produto.

```json
{
  "type": "plan",
  "key": "plano-1",
  "previous": null,
  "revision": 1,
  "status": "partial",
  "title": "Clientes ativos",
  "tasks": [
    {"id":"filtrar","title":"Filtrar clientes ativos","phase":"implementation","role":"developer","dependsOn":[],"criteria":["lista-vazia"]}
  ]
}
```

Em cada tarefa, use uma fase em `preparation`, `implementation`, `integration`, `review`, `validation`, `promotion` ou `delivery`. O papel pode ser `owner`, `coordinator`, `author`, `developer`, `reviewer`, `validator`, `architect` ou `operator`. Os títulos têm até 120 caracteres. Evite links, caminhos, endereços de e-mail e identificadores longos.

1. Para confirmar a lista do exemplo, envie outro `plan` com todas as tarefas, `key: "plano-2"`, `previous: 1`, `revision: 2` e `status: "confirmed"`. Descreva o motivo em `reason` e informe em `authorization` o SHA-256 da autorização efetiva em 64 dígitos hexadecimais minúsculos. Ambos são obrigatórios na confirmação e em toda revisão posterior à primeira. Um plano `pending` tem lista vazia. Um plano parcial ou confirmado exige tarefas com dependências sem ciclos. Após o início, toda revisão precisa ser confirmada. O prazo opcional `deadline` usa UTC, como `2027-01-15T18:00:00.000Z`.
2. Após a confirmação e a liberação das dependências, registre o início antes de agir. Para o exemplo, envie `{"type":"start","key":"inicio-1","revision":2,"task":"filtrar"}`. `ready` registra prontidão e `reserve` registra reserva. Só `start` marca o início da produção. Para `block`, informe `reason` entre `proof`, `dependency`, `review`, `resource`, `capacity`, `requirement`, `conflict` e `uncertain`.
3. Com a tarefa em execução, registre um `accept` por critério com `task`, `revision`, `criterion` e `proof`, o SHA-256 da prova. Após todos os critérios, envie outro `accept` sem `criterion` e com uma prova própria da tarefa. Use hashes distintos para os critérios da tarefa e para seu aceite final. `invalidate` recebe `task`, `revision` e `proof` para retirar o aceite e reabrir o trabalho dependente afetado. Ao revisar o escopo, preserve apenas provas reconferidas em `revalidated`, uma lista de objetos com `task`, `proof` e, quando aplicável, `criterion`.

Se uma predecessora perder o aceite, as sucessoras perdem as provas dependentes e a prontidão. Bloqueios, reservas e execuções continuam vinculados ao ID da tarefa, mesmo após renomeá-la. Refaça as verificações das predecessoras antes de registrar novos aceites. Para retirar uma tarefa pendente do plano, primeiro registre a resolução do trabalho.

Para cada novo evento, prefira uma `key` distinta. Repetir o mesmo conteúdo devolve a geração original. Reusar a chave com outro conteúdo gera `EVENT_CONFLICT`. Em `PRODUCTION_INVALID`, reveja a versão, as dependências e as provas. `NATIVE_EXECUTION` pede conferir se a execução ainda é manual, com cobertura completa e sem trabalho do motor. `RUN_CLOSED` impede novos eventos após o encerramento da coordenação. A produção manual não substitui a validação nem a promoção do motor.

### Sincronizar o acompanhamento

Para uma demanda real da regra 2, a CLI tenta publicar o Progress e verificar o Monitor nas operações de abertura, retomada, avanço, coleta, decisão, validação e promoção, e após registros válidos de `track` e `production`. Consulte `tracking` na resposta. `history`, `check`, `status` e `report` não publicam. Ensaios `drill` ficam fora dessa publicação automática.

```sh
node bin/factory.mjs track ALVO ID check
node bin/factory.mjs track ALVO ID sync
```

`sync` repete o acompanhamento sem executar tarefas, criar geração ou despachar agentes. Pode ser usado após o encerramento. Se o workspace estiver indisponível, a CLI ainda tenta recuperar o canal acessível. Compare `tracking.generation` com as gerações em `tracking.monitor` e `tracking.progress`. **`tracking.complete: true`** exige ambos em `confirmed` na mesma geração e uma nova conferência do registro. Isso comprova a publicação e a leitura no host. A tela de cada cliente exige verificação própria.

- Com `pending` ou `unavailable`, confira `reason` e a geração, que pode ser `null`. No Progress, uma geração anterior indica até onde houve confirmação. `checkedAt` e `recovery` acompanham a tentativa incompleta quando disponíveis. Em `REGISTRATION_CHANGED`, releia o registro.
- Quando um comando individual é recusado por conflito e a Fábrica acompanha o bloqueio na mesma geração, a saída padrão inclui `status` igual a `blocked` e o recibo `tracking`. O erro original segue na saída de erro e o código de saída continua 1. Confira os dois canais antes de repetir o acompanhamento com `track sync`.
- Se `resume`, `wave next` ou `wave resume` detectar uma divergência de inventário, reconcilie a árvore antes de retomar. O Progress conserva o impedimento da edição mesmo após indisponibilidade do painel. Repetir `sync` na mesma geração conserva o bloqueio até que a retomada confirme a resolução. Ao mudar de geração, vale a situação do novo registro.
- `track … sync` devolve `status: "pending"` e código 2 se faltar confirmação. Uma operação bloqueada devolve 1. Em `production`, `status: "pending"` com `result.generation` e código 0 significa que o evento foi registrado. Nas demais operações, procure também `TRACKING_PENDING` em `warnings`. Recupere o acompanhamento antes de repetir qualquer efeito.

**Artefatos.** Antes de encerrar a demanda, apresente os arquivos autorizados para revisão com `node bin/factory.mjs track ALVO ID sync artefatos.json`. O argumento é o caminho de um arquivo JSON com uma lista como a seguinte.

```json
[{"id":"guia","title":"Guia de conferência","path":"entregas/guia.md"}]
```

Use um `id` estável, como `guia`, e um `title` de até 100 caracteres, sem barras, colchetes ou quebras de linha. O `path` é relativo à **raiz do painel da coordenação**, que pode ser diferente de `ALVO`. Indique um arquivo regular existente, sem redirecionamento, fora de áreas privadas. Evite nomes reservados e componentes iniciados por `.factory`. Não inclua segredos nem caminhos absolutos.

Ao retomar, preserve o mesmo identificador, título e caminho. A sincronização pode reconciliar uma inclusão interrompida. O painel já encerrado e o vínculo antigo limitado ao detalhe impedem novas inclusões. A inclusão no Progress permite revisão e não autoriza publicação externa.

## Simular a entrega com o Ship

Na raiz da distribuição, substitua `../projeto` pelo projeto que já contém o relatório e o contexto independente da revisão.

```sh
node ship/bin/ship.mjs plan --root "../projeto" --target main
```

Com provas válidas, espere `PLANNED` e sete etapas `NOT_EXECUTED`. O plano não executa a entrega nem verifica a branch remota. Sem `--run` e sem seleção personalizada, o Ship procura `.factory/runs/release-bootstrap/quality.json` e `.factory/runs/release-bootstrap/quality-context.json`. Somente se ambos estiverem comprovadamente ausentes pode validar o par completo em `.omp/state/` em leitura. Um par parcial, inválido, inseguro ou inacessível bloqueia. Refaça a prova e obtenha o contexto independente da mesma revisão.

Para uma execução específica, `--run ID` restringe a seleção a `.factory/runs/ID/` e exige o vínculo da execução. Para caminhos personalizados relativos à raiz, informe o par com `--report` e `--context` em `plan` ou `--quality-report` e `--quality-context` em `ship`. Em `ship`, use essas opções sem `--run`. O contexto isolado `.omp/approved.json` não identifica a execução. A simulação com apenas `--context .omp/approved.json` deve falhar com código 1 mesmo com digest coincidente.

## Execução local por fatias

Na raiz da distribuição, use os [exemplos do guia](propostas/guia-0.11.0.md) com o cadastro `factory.json` e o plano com `routing.version = 2`. Planos com `options` ou roteamento anterior mantêm seus leitores. Para o exemplo de três fatias, confira a prévia antes de abrir o trabalho.

```sh
node bin/factory.mjs config validate
node bin/factory.mjs config preview ALVO onda.json
node bin/factory.mjs begin ALVO onda-011 onda.json
node bin/factory.mjs routing simulate ALVO onda-011 consulta.json
node bin/factory.mjs wave status ALVO onda-011
```

A prévia é local. A abertura congela grafo, limites e preferências sem iniciar sessões. A simulação consulta o catálogo. Com autorização e contexto do Paseo confirmados, use `wave next ALVO ID` para a fase elegível e `wave resume ALVO ID` para coletar e reconciliar as tentativas. Confira `pending` e `nextAction`. A intenção consome saldo mesmo se o envio for vetado após a reserva.

Em `shared`, os autores depositam propostas e o núcleo aplica e testa cada fatia. Em `worktree`, a origem Git precisa estar limpa e as árvores devem reproduzir a base e as dependências. O modo exige suporte a workspaces locais. Na preparação, uma conferência sem alterações exige os cinco documentos na ordem do plano e leitores independentes.

Em `redReview`, um revisor distinto confere a prova e registra `accept ALVO ID RED FATIA decisao.json`. Informe `assignmentId` e `proofDigest` da fatia atual, `reviewer` e `reason`. O plano simples usa `slice`. Avance as ondas até os dois pareceres e a validação dos dez controles. Achados P2 e P3 permanecem no parecer aprovado. A entrega exige `promote ALVO ID` explícito.

O histórico real pode ajustar apenas a capacidade inicial. Em `observe`, a recomendação fica na prévia. Em `auto`, a falta de cinco encerramentos comparáveis e completos ou uma janela adversa mantém a base. O ajuste por saturação depende de indicação booleana explícita do adaptador. Uma falha de teste ou mensagem de erro não comprova saturação.

<a id="conduzir-e-retomar-uma-demanda-local-na-0120"></a>

## Conduzir e retomar uma demanda local

Use um plano local com `routing.version = 2`, `runId` portátil e `demand.delivery = "local"`. Declare a classe de dados e identifique `routing.kind` como `drill` para ensaio ou `real` para trabalho real autorizado. Confira o alvo, o host e o workspace do Paseo e defina `FABRICA_ROUTING_HOST_ID` e `FABRICA_ROUTING_DATA_CLASS` no processo para operar sessões. O cadastro pessoal `factory.json` aceita `autonomy` na raiz. Deixe o campo de fora para começar em `manual`. Nulo, modo desconhecido e autonomia declarada no plano são recusados.

| Modo | Até onde a condução avança |
|---|---|
| `manual` | `run` abre e para antes de reservar. `resume` preserva o estado local. Ambos podem atualizar o [Progress vinculado](#acompanhar-pelo-progress) |
| `advance` | Também acompanha sessões, coleta e executa etapas ordinárias autorizadas. Para quando precisa repetir ou corrigir |
| `recover` | Também pode repetir ou corrigir com causa comprovada, autorização vigente e saldo para completar o trabalho |

Confira `autonomy`, limite, margem e primeira onda na prévia. A abertura congela o teto. Uma redução vigente restringe a condução imediatamente. Depois de levantar a restrição, invoque o comando de novo. Os comandos manuais continuam sujeitos às suas verificações próprias. O cadastro sozinho não autoriza envios.

```sh
node bin/factory.mjs config validate
node bin/factory.mjs config preview ALVO PLANO.json
node bin/factory.mjs run ALVO PLANO.json
```

Use o `runId` devolvido no lugar de `ID`. Para continuar uma demanda nativa já aberta, confira `summary ALVO ID` e `status ALVO ID` antes de executar `node bin/factory.mjs resume ALVO ID`. A repetição de `run` com ID publicado preserva a execução. Se a abertura caiu antes do primeiro checkpoint e a orientação confirma abandono, repita `run` com o plano original. Em `RECOVERY_REQUIRED` ou base incompleta, preserve os registros e siga a [recuperação](recovery.md). Não remova a trava nem refaça a base a partir de arquivos modificados. Para demandas anteriores à regra 2, use o fluxo manual da versão compatível.

Leia `result.status`, `reason`, `owner`, `nextAction`, `pending` e `remaining` no JSON. O `status` externo descreve o comando. Uma consulta bem-sucedida pode mostrar uma demanda pausada.

| Situação | Como proceder |
|---|---|
| `waiting_decision` | Responda requisitos com `answer ALVO ID respostas.json` antes das atribuições. Em RED, um revisor distinto usa `accept ALVO ID RED FATIA decisao.json` com os dados atuais indicados acima. Depois use `resume` |
| `waiting_execution` | Sessão confirmada pode durar mais de 20 minutos. Após 120 s contínuos sem atividade confirmável e com execução pendente, use `resume` para reconciliar a mesma intenção. Não reenvie por silêncio |
| `blocked` | Confira a causa, a evidência indicada e o responsável. Corrija apenas o que foi autorizado. Contradição ou escopo novo exige esclarecimento e replanejamento |
| `interrupted` | Ctrl+C preserva tentativas e provas. Consulte `report` e retome pelo ID. A sessão externa pode continuar ativa |
| `delivered` | Confira a revisão local. Trate Ship e cada proposta de retrospectiva separadamente |

Quando a ação indicada for `promote`, o responsável executa `promote ALVO ID` após os dois pareceres e a validação. Se a transferência foi interrompida, confira autorização, lote, revisão, origem e destino antes de usar `wave resume ALVO ID` explicitamente. Nenhum modo aceita RED, promove ou publica por conta própria. Saída 0 indica conclusão do comando ou pausa prevista, 1 indica recusa ou falha e 130 indica interrupção tratada. Só o recibo confirmado comprova entrega.

Os 120 s incluem o tempo das consultas durante a incerteza. Ao atingir o prazo, a condução para antes de consultar de novo. Se um controle independente confirmar erro no teste, confira a referência da prova antes de pedir novo RED. O novo teste ainda exige aceite independente.

Antes de reabrir RED, confira se o saldo cobre também as tentativas obrigatórias das outras fatias com prova reprovada. Se faltar saldo, o motor preserva o aceite e recusa a reserva. Se a causa global da correção foi refutada, ainda é possível coletar a intenção original. Mesmo com ausência comprovada, o motor impede novo envio, aplicação e integração dessa correção.

### Conferir o relatório e exportar para o balanço

`node bin/factory.mjs report ALVO ID` lê a geração confirmada sem sessões ou escrita. Confira `window.cutoff`, cobertura por medida e próxima ação. Enquanto faltar o término, a duração final permanece desconhecida. Uma medição parcial pode cobrir apenas parte da atividade real. Guarde a exportação fora do produto.

Se `run` ou `resume` encerrar com `ROUTING_DISPATCH_LIMIT` ou `INTEGRATION_CONFLICT` terminal, confira `error` e `result.reason` na saída 1. Uma consulta bem-sucedida sai com 0 mesmo após falha ou cancelamento. Um conflito de integração gravado sem restauração mantém a recuperação pendente. Uma transferência de promoção interrompida aparece como `waiting_decision` com ação manual `wave resume`. Uma edição externa posterior ao corte pode impedir a ação indicada. Preserve as versões e reconcilie antes de prosseguir.

Para exportar, prepare `metadados.json` com janela que cubra a execução e quatro aliases anônimos. O `runId` deste arquivo é o alias da demanda. Use letras e números ASCII, hífen ou sublinhado, até 80 caracteres, começando por letra ou número. Se faltar o tipo na origem, acrescente `kind` somente com classificação comprovada.

```json
{
  "from": "2026-12-01T00:00:00Z",
  "to": "2026-12-02T00:00:00Z",
  "target": "demo",
  "source": "motor",
  "observer": "equipe",
  "runId": "ensaio01"
}
```

```sh
node bin/factory.mjs report ALVO ID --f9 metadados.json > ENTRADA.json
node bin/factory.mjs balance ENTRADA.json
```

Use um destino novo em pasta privada e execute a segunda linha apenas se a primeira concluir com sucesso. Em sucesso, `--f9` imprime diretamente a [entrada do balanço](metrics.md). Uma reentrada sem causa comprovada mantém o par com `reason: null` e resulta em retrabalho desconhecido.

Uma correção comprovada conserva o motivo mesmo após nova reserva por ausência. Em caso de incidente único ainda aberto, o balanço mostra `PENDING` para a recuperação.

### Acompanhar pelo Progress

No Paseo, a Fábrica identifica a sessão coordenadora e o workspace de origem. Em uma demanda real da regra 2, pode abrir o painel livre, retomar a mesma edição ou usar uma reserva concedida pelo titular. O percurso normal dispensa definir `FABRICA_PROGRESS`. Em painel compartilhado, confira o ticket da demanda. O título global, o ticker e o encerramento do painel ficam com o titular. Ao substituir um plano manual, confira os itens vigentes. O Progress marca como puladas as entradas substituídas, inclusive as concluídas, e só conta os aceites válidos da versão atual. Se houver requisito pendente, a tarefa mantém o executor e indica a resposta esperada do responsável e quantas sucessoras dependem apenas dessa decisão.

Acompanhe fase, responsável, dependências, bloqueios e ação atual. O modo `manual` também publica o trabalho registrado. Apenas uma nova observação de atividade pode renovar o horário sem mudança no trabalho. A coordenação externa registra os fatos com `track`. Esperar, consultar o histórico ou repetir `sync` não demonstra atividade nova. O acompanhamento preserva autonomia, vagas e saldo.

Sem sessão confirmada ou com destino ambíguo, use `node bin/factory.mjs report ALVO ID` e a [recuperação dos canais](recovery.md#recuperar-o-acompanhamento). A tentativa seguinte relê o painel antes de repetir efeitos. Não use `resume` só para atualizar a tela, pois ele pode avançar a execução em `advance` e `recover`.

**Compatibilidade com a 0.12.0.** O vínculo explícito de `FABRICA_PROGRESS` usa `root`, `runId`, `title` e `ticket` e permite apenas atualizar o detalhe de um ticket já confirmado na raiz do alvo. A reserva v2 identifica também a edição, a raiz física do painel e o marcador. A CLI consome o vínculo antes de iniciar filhos. Mantenha esses dados privados. Consulte o [contrato anterior](../contracts/interface-contract.md#progress-automatico) para os formatos.

## Consultar sem delegar

```sh
node bin/factory.mjs --version
node bin/factory.mjs summary "ALVO" ID
node bin/factory.mjs status "ALVO" ID
node bin/factory.mjs balance "ARQUIVO_BALANCO"
```

`--version` imprime apenas a versão. No legado, `summary` inclui a próxima ação em `handoff.nextAction`. No modo roteado, `summary` retorna `version`, `revision`, `stages` e `promotion`. A revisão numérica é a geração confirmada do checkpoint. `promotion: "recorded"` indica que existe um registro de promoção. Consulte `status` em privado para ler o estado completo. `balance` lê [observações locais anonimizadas](metrics.md). Essas consultas dispensam o Paseo.

<a id="ensaio-local-t16"></a>

## Ensaio local de roteamento

Para o ensaio sem rede, use um alvo temporário vazio e um perfil descartável fora do alvo. Trabalhe da raiz de uma cópia descartável da distribuição, separada dos dois. O [ensaio de abertura no README](../README.md#ensaio-roteado) explica como passar os caminhos entre aspas e conferir a abertura e as leituras locais.

Aponte `HOME` em POSIX ou `USERPROFILE` no Windows para o perfil descartável desse processo. Use permissões privadas em POSIX e ACL privada no Windows. Copie [o cadastro fictício](../examples/cadastro-ficticio.json) para `.config/fabrica/routing.json` nesse perfil como arquivo regular, sem redirecionamento nem hardlink. Use [o plano roteado](../examples/plano-roteado.json) fornecido na distribuição.

Crie um arquivo temporário `balanco.json` fora do alvo com esta observação de ensaio.

```json
{
  "from": "2026-01-01T00:00:00Z",
  "to": "2026-01-01T00:00:00Z",
  "records": [
    {
      "target": "alvo-demo",
      "source": "ensaio-local",
      "observer": "operador-demo",
      "kind": "drill",
      "summary": {"runId": "demo-roteado"}
    }
  ]
}
```

Substitua `ALVO` e `ARQUIVO_BALANCO` pelos caminhos preparados.

```text
node bin/factory.mjs begin "ALVO" demo-roteado "examples/plano-roteado.json"
node bin/factory.mjs status "ALVO" demo-roteado
node bin/factory.mjs summary "ALVO" demo-roteado
node bin/factory.mjs balance "ARQUIVO_BALANCO"
```

Cada comando deve sair com código 0 e escrever um JSON em stdout. Se precisar guardar as saídas, grave cada uma em um arquivo separado na área privada fora do alvo.

| Comando | O que conferir |
| --- | --- |
| `begin` | Grava a abertura. O alinhamento privado tem `status: "READY"` e `route: "short"`. |
| `status` | `runId: "demo-roteado"`, `jobs: []` e `routing.policy.strategy: "balanced"`. |
| `summary` | `version: 1`, geração numérica em `revision`, oito etapas `pending` e `promotion: "pending"`. |
| `balance` | `real: []` e uma observação do run em `drills`. |

A [consulta fictícia](../examples/consulta.json) é uma entrada v1 para RED com classe `synthetic`. No ensaio offline de abertura, confira o arquivo sem consultar o catálogo. Ao concluir, encerre o processo e descarte o ambiente de ensaio.

| Diagnóstico de abertura | O que conferir antes de repetir |
| --- | --- |
| `ROUTING_REGISTRY_REQUIRED` | Presença do cadastro no perfil usado pelo processo. |
| `ROUTING_REGISTRY_UNTRUSTED` | Caminho fora do alvo, arquivo regular, dono e permissões privadas. |
| `ROUTING_REGISTRY_INVALID` | JSON UTF-8 estrito e esquema v1. |
| `ROUTING_PLAN_INVALID` | ID do run, escopo e ausência de `options` no plano com `routing`. |
| `ROUTING_POLICY_EMPTY` ou `ROUTING_COST_BASIS` | Interseção de restrições e base de preço única compatível com o teto. |

Essas recusas saem com código 1 antes da abertura. As entradas v1 têm limites de 1 MiB, 32 níveis, 512 itens por coleção e 32 saltos de alias quando aplicável. O legado continua aceitando [o plano com `options`](../examples/plano.json) e mantém seu formato de resumo. [Contrato do ensaio local](../contracts/interface-contract.md#v090-t16-contrato)

<a id="operacao-roteada"></a>

## Conduzir uma demanda

### Matriz de comandos

Para aderir ao roteamento, abra um novo run autorizado com `routing: {}` e sem `options`. O cadastro pessoal fica no perfil confiável do operador, fora do alvo. A política efetiva fica congelada na abertura e as concessões vigentes ainda podem vetar o envio. [Esquema e proteção do cadastro](../contracts/interface-contract.md#v090-routing-schema)

As sintaxes começam depois de `node bin/factory.mjs`. Colchetes indicam argumentos opcionais. Cada motivo é um único argumento com texto não vazio.

| Sintaxe | Acesso | Efeito |
| --- | --- | --- |
| `--version` ou `balance ARQUIVO` | Local | Lê versão ou observações. |
| `begin ALVO ID PLANO.json` | Local | Abre a demanda e registra o alinhamento privado. |
| `status ALVO ID` ou `summary ALVO ID` | Local | Lê o estado privado ou a projeção mínima do run roteado. |
| `answer ALVO ID RESPOSTAS.json` | Local | Registra respostas de alinhamento. |
| `accept ALVO ID RED "parecer" "revisor"` ou `accept ALVO ID GREEN "motivo"` | Local | Registra a decisão fundamentada sobre o resultado. |
| `integrate ALVO ID` ou `promote ALVO ID` | Local | Confere a mudança ou registra a promoção após a validação. |
| `retro ALVO ID ARQUIVO.json` | Local | Avalia a necessidade de retrospectiva. |
| `import ALVO ID ARQUIVO.json` | Local | Importa histórico legado para leitura e reconciliação. |
| `routing discover\|doctor\|simulate\|explain ALVO ID CONSULTA.json` | Diagnóstico | Pode consultar o catálogo do Paseo. Preserva o checkpoint e dispensa envio. |
| `prepare ALVO ID draft\|requirements\|architecture` | Paseo | Solicita uma etapa da rota completa. |
| `request ALVO ID RED\|GREEN [MOTIVO]` | Paseo | Solicita o teste que expõe a falha ou a implementação. |
| `collect ALVO ID ATRIBUIÇÃO` | Paseo | Reconcilia a atribuição exata, inclusive terminal. |
| `review ALVO ID [technical\|requirements\|both [MOTIVO_FALLBACK]]` | Paseo | Solicita revisão. O padrão é `both`. |
| `review ALVO ID technical\|requirements --retry MOTIVO` | Paseo | Solicita correção autorizada de um eixo após retorno terminal elegível. |
| `validate ALVO ID [MOTIVO]` | Paseo | Solicita a validação independente. |
| `retry-absent ALVO ID ATRIBUIÇÃO` | Paseo | Solicita nova tentativa após ausência comprovada no run roteado. |

Os seis verbos na categoria Paseo usam o adaptador. A coleta pode resolver localmente uma ausência já comprovada. No run roteado, esses verbos recusam argumentos excedentes e opções de destino ou provedor. `summary` roteado também exige a forma exata da tabela. Para o fluxo com `options`, siga o [tutorial legado](paseo.md#3-monte-um-exemplo-sem-dados-reais). A promoção Git legada deixa a publicação a cargo do [Ship](releases.md).

Cada intenção roteada consome uma unidade de `limit`, inclusive quando termina em ausência. O máximo é de três intenções por etapa. A `capacity` limita reservas simultâneas e `maxCost` limita o preço por execução. Etapa, revisão, permissões e disponibilidade de vaga continuam sujeitas às guardas. [Limites e recuperação no contrato](../contracts/interface-contract.md#v090-routing-recovery)

### Simular e configurar o envio

No cadastro privado `~/.config/fabrica/routing.json`, informe o ID nativo de modo fornecido pelo provedor. `defaultMode` confirma o ID padrão. Para confirmar um ID alternativo, use o inspetor de provedores existente. O campo `modes` apresenta títulos, dos quais a Fábrica não infere IDs. [Cadastro](../contracts/interface-contract.md#v090-routing-schema)

Em um run roteado local e `READY` com o inventário da abertura, use a [consulta fictícia](../examples/consulta.json) como referência para o JSON v1 com `version`, `assignment` e `dataClass`. Informe a etapa e a classe autorizada que pretende avaliar.

```sh
node bin/factory.mjs routing simulate "ALVO" ID "CONSULTA.json"
```

Consulte `decision`, `error` e `queries`. A saída 0 indica escolha hipotética com `observed: null`. A saída 1 indica bloqueio. Quando precisa do catálogo, a decisão consulta provedores uma vez e modelos até uma vez por provedor relevante. `queries` contém apenas `providers` e `models`, inclusive em erro. A simulação preserva o checkpoint e não reserva, cria workspace ou abre sessão. [Consulta e limites](../contracts/interface-contract.md#v090-routing-decision)

Em `decision.considered`, `modeVerification: "unverified"` indica que o destino chegou à avaliação de modo e o catálogo não confirmou seu ID, mesmo se o custo o excluir depois. Uma lista exaustiva válida de IDs que exclua o modo gera `MODE_INCOMPATIBLE`. Confira o ID cadastrado antes de prosseguir. A escolha hipotética não autoriza envio.

Em `ROUTING_QUERY_INVALID`, confira o verbo, os argumentos e o JSON. Em `ROUTING_RUN_INELIGIBLE`, confira a pasta original, o ID e o estado do run. Se o catálogo falhar, confira a conexão autorizada.

<a id="catalogo-e-modos"></a>

#### Catálogo e modos

Em demandas com roteamento congelado v4, modelos externos têm limite de 512 bytes UTF-8 e comparação literal. O modo precisa de confirmação pelo ID. A lista de esforços vazia por si só não comprova ausência de controle. Demandas anteriores mantêm a gramática e as regras de modo originais.

O catálogo compara IDs de modelo literalmente. Se `modelo-demo` e `modelo-demo[1m]` forem oferecidos, a configuração do primeiro continua escolhendo o ID simples. Se a oferta tiver apenas a variante, a configuração do modelo simples recebe `MODEL_ABSENT`. Em `CATALOG_ERROR`, confira na origem a estrutura da resposta e os IDs de modelo e de esforço antes de repetir a consulta. Para interpretar a verificação do modo, confira `decision.considered` conforme a seção acima. [Contrato do catálogo](../contracts/interface-contract.md#v090-ac07-g-contrato)

<a id="preferencia-por-atribuicao"></a>

#### Preferência por atribuição

O membro opcional `preferByAssignment` na raiz do cadastro privado indica um destino preferido por etapa. As chaves são exatamente `draft`, `requirements`, `architecture`, `RED`, `GREEN`, `review-technical`, `review-requirements` e `validate`, de 1 a 8 por cadastro. Cada valor é o ID ou alias de um destino cadastrado, e a mesma referência pode servir a várias chaves.

Por exemplo, acrescente o membro `"preferByAssignment": { "review-requirements": "revisor-ficticio" }` à raiz de um cadastro que já contenha esse destino ou alias.

O [cadastro por atribuição](../examples/cadastro-por-atribuicao.json) traz um exemplo completo, com dois destinos fictícios, um alias e o mapa parcial. Ele abre com o [plano roteado](../examples/plano-roteado.json) em um perfil descartável. A CLI recusa o campo em qualquer nível do plano, inclusive no legado. O arquivo `.factory/routing.json` do alvo, as entradas de `projects` e os padrões distribuídos também recusam o campo.

A consulta de `routing simulate` e `routing explain` continua no formato v1. Em um run aberto com o mapa, o envelope traz `version: 2` e `decision.preferences` lista cinco posições na ordem `demand`, `personalAssignment`, `personalProject`, `personalGlobal` e `defaults`, cada uma com apenas `origin` e `outcome`. `applied` indica a origem que restringiu a escolha. `incompatible` indica que o destino preferido não estava entre os elegíveis, inclusive quando foi excluído na abertura, e a escolha seguiu as origens seguintes e a classificação `balanced`. `absent` indica origem sem preferência para a etapa. Um bloqueio anterior à cadeia mantém a lista vazia. Antes de ler um snapshot válido, inclusive em erro, e em runs abertos sem o mapa, o envelope continua `version: 1`, com quatro posições. A saída não mostra o alias nem o seletor bruto.

| Código | Causa e ação |
| --- | --- |
| `ROUTING_REGISTRY_INVALID` | Mapa vazio, chave fora das oito ou com outra caixa, valor que não seja ID, ou membro repetido. Corrija o JSON do cadastro. |
| `ROUTING_REFERENCE_INVALID` | Valor que não nomeia destino ou alias cadastrado, inclusive ID de provedor, ou alias cíclico. Corrija a referência. Todas as chaves são conferidas, mesmo as que o run não usa. |
| `ROUTING_PLAN_INVALID`, `ROUTING_PROJECT_INVALID`, `ROUTING_DEFAULTS_INVALID` | O campo apareceu fora do cadastro pessoal. Remova-o dessa origem. |
| `ROUTING_CHECKPOINT_INVALID` | Snapshot, decisão ou recibo incoerente com o mapa congelado. Preserve os arquivos e siga a [recuperação](recovery.md#checkpoint). |

A preferência não amplia a autorização nem relaxa `exact`, piso, dados ou custo. Editar o mapa afeta apenas runs abertos depois. [Regras da preferência](../contracts/interface-contract.md#preferencia-por-atribuicao-contrato)

### Primeiro envio

Antes de operar sessões roteadas, defina `FABRICA_ROUTING_HOST_ID` e `FABRICA_ROUTING_DATA_CLASS` no ambiente confiável, com o ID do host real e a classe dos dados acessíveis. Confira o `PASEO_HOME` autorizado e o workspace existente na raiz canônica do alvo. A descoberta inicial só usa o `PASEO_WORKSPACE_ID` confiável para desempatar entradas da mesma raiz se o ID for válido e único na lista. Uma identidade inicial inconclusiva produz `ROUTING_IDENTITY_UNVERIFIED` antes da reserva. As próximas etapas usam o vínculo fixado pela primeira intenção. A admissão retorna `ROUTING_DISPATCH_BLOCKED` para host ou classe ausentes ou malformados e `ROUTING_CONTEXT_INVALID` se divergirem da intenção original. A autorização, a política, o orçamento e o veto vigente do cadastro continuam valendo. [Operação e contexto](../contracts/interface-contract.md#v090-t15-contrato) · [Resolução do workspace](../contracts/interface-contract.md#v090-resolucao-workspace)

Identifique a próxima etapa em `status` e use o verbo correspondente da [matriz de comandos](#matriz-de-comandos). A primeira reserva vincula a intenção ao contexto e à escolha autorizados. Se o envio ficar inconclusivo, preserve a reserva e [reconcilie a tentativa original](recovery.md#resposta-incerta).

### Revisar e retomar

As operações roteadas simples escrevem `version`, `operation`, `stage`, `status` e `error` em stdout após admissão. Recusas antes da admissão saem com código 1 e diagnóstico em stderr. `submitted` confirma uma nova intenção ativa e `completed` descreve o estado do job. Confira a prova e o parecer antes de aceitar o resultado. Um conflito terminal definitivo aparece como `invalid` na coleta e sai com código 1.

Se a releitura final detectar `ROUTING_CHECKPOINT_INVALID` autenticado e os campos `error` já preservarem outro veto, a CLI informa o erro complementar em stderr, com saída 1. Quando o código já aparece no envelope, não é duplicado em stderr. Preserve qualquer efeito gravado e reconcilie a tentativa original. [Precedência de erros](../contracts/interface-contract.md#v090-ac14-7-contrato)

Depois de integrar, `review both` tenta primeiro o eixo técnico e depois o de requisitos, respeitando a capacidade e a revisão integrada. O JSON informa `status` e `error` por eixo na mesma geração observada. A saída 1 inclui resultados parciais e pode deixar uma intenção gravada. A saída 0 indica que os dois eixos dessa revisão têm submissão confirmada, envio ativo ou conclusão válida, sem erro. A aprovação depende dos pareceres.

A releitura após falta de acesso usa `review` com um único eixo e `--retry`. Ela exige o retorno terminal comprovado com `BLOCKED`, `findings` vazio e evidência que começa com `ACCESS_UNAVAILABLE:`, além do motivo da coordenação e das guardas da rodada.

1. Use `status` no alvo e run originais. Localize em `jobs` a atribuição da etapa e copie seu `assignmentId` exato. Mantenha a saída privada. A CLI usa o ID interno em `collect` e `retry-absent`.
2. Se um eixo ficou `pending` e o outro foi submetido, resolva a recusa, confira a revisão e repita `review both` quando houver capacidade. A chamada preserva os eixos que já têm intenção. Para um eixo `uncertain`, preserve a reserva e use `collect` com o ID interno na conexão original. Faça a mesma coleta para reconferir um terminal quando necessário.
3. Se `collect` confirmar `absent` para a última intenção da etapa, use `retry-absent` com esse ID. A retomada exige a mesma escolha, incluindo destino, provedor, host, classe e workspace, sob a política e as provas vigentes. Se a escolha mudar ou a guarda recusar, preserve o estado. Quando houver uma sucessora, consulte `status` para obter o novo ID e colete por ele.
4. Com os dois pareceres válidos e aprovados na mesma revisão, solicite `validate`, colete pelo ID interno e registre `promote` após a aprovação da validação.

Lista vazia, timeout ou ambiguidade mantêm a reserva inconclusiva. O Paseo v1 carece de prova definitiva de ausência após invocar o início. A desistência local comprovada antes de invocar o início pode fundamentar a retomada.

Em `ROUTING_STALE`, confira inventário e revisão antes de retomar. Em `ROUTING_RESERVATION_CONFLICT`, interrompa a ação e confira a geração vencedora. Para leitura inválida ou retorno de versão, suspenda novos envios, preserve o checkpoint e reconcilie na distribuição compatível. [Compatibilidade e retorno](recovery.md#compatibilidade)

<a id="recomendacoes-da-retrospectiva"></a>

## Recomendações da retrospectiva

Quando `retro` grava uma análise com propostas, confira `followUp`. O preparo é automático e local. Use `prepare` para recuperar uma interrupção ou preparar uma análise anterior. Os comandos abaixo são operações independentes. Rode da raiz da distribuição confiável, substituindo `ALVO`, `ID` e `PROPOSTA`:

```sh
node bin/factory.mjs retro-issues prepare "ALVO" ID
node bin/factory.mjs retro-issues status "ALVO" ID
node bin/factory.mjs retro-issues publish "ALVO" ID PROPOSTA
```

`prepare` monta as prévias no registro privado `~/.config/fabrica/retro-issues/`, sem rede. `status` mostra a situação de cada proposta, sem rede e sem gravar. `publish` é interativo, por proposta, e só funciona no canal protegido do [operador da publicação](installation.md#operador-da-publicacao). A aridade é exata: `prepare` e `status` recebem três argumentos e `publish` quatro. Operação desconhecida, argumento ausente ou extra, ID do run não portátil ou ID de proposta inválido produzem `RETRO_REQUEST_INVALID`. O ID da proposta deve ser texto não vazio, sem espaços nas pontas, caracteres Unicode de controle ou formatação nem separadores de linha ou parágrafo. A mesma regra vale na análise e no registro.

A saída é uma única linha JSON com `version`, `operation`, `status` (`ok`, `skipped` ou `blocked`), `items` e `error`. Cada item traz `proposal`, `state`, `code`, `preview` (só em `AWAITING_APPROVAL`) e `issue` (só em `CONFIRMED` e `PARTIAL` com número conhecido). `prepare` e `status` saem 0 mesmo com pendências e com `skipped` quando a decisão dispensa análise, há opção de não participar ou não há propostas. `publish` sai 0 somente com `CONFIRMED` ou com recusa registrada em `SKIPPED`. Bloqueios saem 1.

| Estado | Próxima ação |
| --- | --- |
| `AWAITING_APPROVAL` | Prévia pronta. O operador executa `publish`. |
| `PENDING` | Resolva o motivo em `code` e repita `prepare`. |
| `SKIPPED` | Recusa registrada. Não é reapresentada. |
| `UNKNOWN` | Resultado incerto. Repita `publish` só para reconciliar por leitura. |
| `PARTIAL` | Issue criada sem a label. Acrescente a label manualmente e repita `publish`. |
| `CONFIRMED` | Número e link verificados. Repetir não cria nem comenta. |

| Código | Causa e ação |
| --- | --- |
| `RETRO_ANALYSIS_UNAVAILABLE`, `RETRO_DELIVERY_UNVERIFIED` | Falta run, triagem, análise ou prova atual, ou o alvo mudou de caminho. Confira a raiz e o ID originais do run. `retro-issues` não aceita raiz UNC. `prepare` e `status` retornam `RETRO_ANALYSIS_UNAVAILABLE` antes de resolver esse caminho. A revalidação também falha se os gatilhos ou `required` divergirem da triagem ou se o vínculo Git gravado não conferir com o [contexto da entrega](../contracts/interface-contract.md#recomendacoes-da-retrospectiva-vinculo). Conclua a retrospectiva no alvo original. |
| `RETRO_SCOPE_INVALID` | A análise tem item fora do produto, inclusive análise histórica. Ela fica preservada e não autoriza publicação. |
| `RETRO_STORE_UNTRUSTED` | Registro privado com link, junção, forma inválida, confirmação sem recibo ou vínculo válido, origem divergente ou sobreposição com o alvo ou a distribuição. Escritas suspensas. Verifique se o diretório do registro coincide com uma dessas raízes, contém uma delas ou está dentro dela. Mantenha o registro separado de ambas. Na CLI, `publish` verifica primeiro o canal e pode retornar `RETRO_OPERATOR_CHANNEL_UNAVAILABLE` antes de informar a sobreposição. |
| `RETRO_TARGET_UNRESOLVED` | Raiz não identificada, nenhum remoto GitHub aceito ou entrega Git sem vínculo. Confira a raiz do projeto, o remoto e a triagem do Ship. |
| `RETRO_TARGET_AMBIGUOUS` | Repositórios GitHub distintos, fork ou um único repositório GitHub reconhecido junto de uma origem incerta. Confira o destino e revise o `.git/config` em busca de URLs do GitHub não reconhecidas ou com credencial, aspas ou barras invertidas em qualquer posição da URL de um remoto (inclusive em caminhos locais do Windows), continuações de linha, `include`, `includeIf`, `insteadOf` ou `pushInsteadOf`. Também tornam a raiz incerta uma declaração de `core.worktree`, um valor de `core.bare` que não seja comprovadamente falso ou `extensions.worktreeConfig` que possa exigir configuração adicional. Elimine a ambiguidade e repita `prepare`. |
| `RETRO_TARGET_MISMATCH` | Destino ou identidade diferente do vínculo da entrega Git, repositório arquivado ou issues desativadas. Confira o remoto, o vínculo do Ship e as configurações do repositório. |
| `RETRO_REVIEW_REQUIRED` | Texto retido pela lista positiva. Menções a segurança, inclusive `security`, e indícios de link na ação ou no critério de sucesso, inclusive endereços sem esquema como `www.exemplo.invalid`, `exemplo.invalid` ou `192.0.2.1`, impedem a prévia. Revise a proposta em privado. |
| `RETRO_ACCESS_DENIED`, `LABEL_SETUP_REQUIRED`, `RETRO_NETWORK_FAILED` | Acesso negado, label `factory:retrospective` ausente ou rede, prazo ou limite antes da reserva. Um login inseguro na resposta também bloqueia a aprovação com `RETRO_NETWORK_FAILED`. Resolva e repita. |
| `RETRO_OPERATOR_CHANNEL_UNAVAILABLE`, `RETRO_READ_DECLINED`, `RETRO_APPROVAL_CANCELLED`, `RETRO_PREVIEW_CHANGED` | Sem canal protegido, leitura recusada, aprovação cancelada ou conteúdo, ator ou destino alterado depois da aprovação. Em pipe ou automação, `publish` retorna `RETRO_OPERATOR_CHANNEL_UNAVAILABLE` antes de resolver caminhos. Nada foi escrito. |
| `RETRO_RESULT_UNKNOWN`, `LABEL_REPAIR_REQUIRED`, `RETRO_CONSENT_REFUSED`, `RETRO_PROPOSAL_UNKNOWN` | Resultado incerto, label omitida, recusa registrada ou proposta inexistente. Veja a [recuperação](recovery.md#recomendacoes-pendentes). |

Mensagens não trazem credencial, caminho pessoal, evidência nem texto retido. [Regras e códigos](../contracts/interface-contract.md#recomendacoes-da-retrospectiva-contrato)

## Encerramento da retrospectiva

Quando a chamada retro grava uma análise com recomendações, confira followUp antes de encerrar. A CLI prepara os itens localmente. Se houver pendência de preparo, use a operação de recuperação indicada em [recomendações da retrospectiva](#recomendacoes-da-retrospectiva). Não repita um envio incerto. Apresente os itens ao operador, peça uma decisão por proposta e informe no relatório o estado de cada uma e os links confirmados. O preparo não publica. A recusa e a opção de manter um item privado devem ser respeitadas.

No canal do operador, publish verifica títulos de issues abertas e fechadas antes de pedir a aprovação e novamente antes de reservar. RETRO_DUPLICATE_FOUND impede a criação. Confira a issue existente e registre o link somente se corresponder à recomendação. Busca incompleta também impede criar. Títulos diferentes podem tratar do mesmo assunto. Revise o escopo antes de aprovar.

Para uma entrega portátil sem checkpoint, use o retorno followUp da validação positiva. Confirme o destino da entrega e confira possíveis duplicatas com leitura autorizada. Apresente somente o título e o critério seguros. Solicite aprovação individual e registre o link confirmado ou a pendência no relatório privado da entrega. Não invente um run nem uma aprovação para usar o registro integrado.

Se qualquer página indicar título equivalente, `RETRO_DUPLICATE_FOUND` mantém a proposta pendente. Confira a issue existente antes de decidir o próximo passo. Uma busca incompleta também impede a criação. Se a recomendação mudar durante a consulta final, `RETRO_PREVIEW_CHANGED` exige revisar a nova prévia antes de aprová-la. Se já houver intenção incerta, use a reconciliação prevista sem repetir a criação.

<a id="v013-analise-local"></a>

## Mapear consumidores e consultar decisões locais

Confira `node bin/factory.mjs --version` na distribuição escolhida. Os cinco comandos desta seção fazem parte do contrato da 0.13.0 e não existem na 0.12.0. Use a pasta original como `ALVO`, coloque caminhos com espaços entre aspas e guarde as entradas operacionais em área privada fora do produto e do pacote. Os exemplos usam arquivos sintéticos. Não é necessário abrir uma demanda para explorar impactos ou consultar memória.

No Paseo, peça “Adicione uma classificação ao cadastro de clientes e preserve os clientes antigos”. O coordenador prepara os arquivos a partir do objetivo e das fontes autorizadas. Se houver dois cadastros, indique qual deles. Confira a tela que usa a API, a exportação que depende da tela e o plugin de destino incerto. Decida se aceita ampliar o trabalho quando souber o efeito da recusa. O coordenador verifica a autorização separadamente. Você pode acompanhar sem preencher JSON.

### Descobrir quem usa a API

Para experimentar em uma pasta autorizada com apenas dois módulos, use `export const Cliente = {};` em `api.mjs` e `import { Cliente } from './api.mjs';` na primeira linha de `form.mjs`. Salve o pedido abaixo como `PEDIDO.json` fora dessa pasta. `.` permite enumerar os módulos diretamente na raiz. Para selecionar apenas arquivos conhecidos, liste-os em `files` e deixe `directories` vazio. Nesse caso, novos arquivos fora da lista ficam fora da análise.

```json
{
  "version": 1,
  "goal": "Adicionar classificação ao cadastro de clientes",
  "seeds": [{"path": "api.mjs"}],
  "scope": {"files": [], "directories": ["."]},
  "writes": ["api.mjs", "api.test.mjs", "form.mjs", "form.test.mjs"],
  "tests": [{"component": "form.mjs", "path": "form.test.mjs", "expected": "Aceitar cliente sem classificação"}],
  "coverage": [{"component": "form.mjs", "slice": "formulario"}]
}
```

```sh
node bin/factory.mjs impact map ALVO PEDIDO.json
```

Confira `result.project`, `files` e `impacts`. O formulário deve aparecer uma vez, na linha 1, a distância 1. O teste sugerido ainda precisa de prova. `gaps` indica lacunas e `extensions` identifica escritas que pedem autorização. A descoberta cobre imports estáticos, efeitos laterais e reexportações relativas literais com extensão em `.mjs` e nos `.js` declarados em `esm`. Para contratos e vínculos manuais use as [formas da seção 23](../contracts/interface-contract.md#v013-contrato). Investigue import dinâmico, serviço externo ou linguagem sem suporte. O mapa não executa o alvo nem depende de índice.

### Vincular ao plano e conferir o resultado

Com o escopo confirmado, inclua no pedido a propriedade `proposedPlan` com o objeto do plano aprovado, sem `impact`. Para a pasta de dois módulos, um exemplo de valor é o seguinte.

```json
{
  "runId": "cadastro",
  "routing": {"version": 2, "dataClass": "synthetic", "kind": "drill"},
  "demand": {
    "goal": "Adicionar classificação ao cadastro de clientes",
    "criteria": ["API preserva clientes antigos", "Formulário aceita classificação opcional"],
    "risk": "low",
    "delivery": "local"
  },
  "slices": [
    {"id": "api", "criteria": [1], "sources": ["api.mjs"], "tests": ["api.test.mjs"], "reads": [], "resources": [], "dependsOn": []},
    {"id": "formulario", "criteria": [2], "sources": ["form.mjs"], "tests": ["form.test.mjs"], "reads": ["api.mjs"], "resources": [], "dependsOn": ["api"]}
  ]
}
```

Repita `impact map`. O mapa exploratório sozinho não permite vincular o plano. Resolva pendências e exija `result.impact`. Copie o objeto de `proposedPlan` para `PLANO.json` privado e acrescente o comprovante como `impact` na raiz, preservando o original. Use o cadastro pessoal da execução local para a prévia. Leia saldo, primeira onda e modo de autonomia antes de autorizar a abertura.

```sh
node bin/factory.mjs config preview ALVO PLANO.json
```

Se a abertura estiver autorizada, abra com `node bin/factory.mjs begin ALVO cadastro PLANO.json` ou use `node bin/factory.mjs run ALVO PLANO.json` uma única vez. Em `manual`, a condução para antes de reservar. `advance` e `recover` mantêm as paradas e autorizações descritas neste guia. Uma decisão diferente, mudança no contrato ou novo módulo no recorte antes da abertura pode causar `IMPACT_STALE`. Refaça o levantamento e confira as diferenças. Se já abriu, preserve o plano congelado e prepare um sucessor para mudanças materiais. Retirar o índice não muda o plano.

Depois de integrar a candidata, use o identificador da mesma demanda.

```sh
node bin/factory.mjs impact compare ALVO cadastro
```

`impact map`, os comandos `memory` e a comparação em `shared` funcionam sem Git. Em `worktree`, antes da promoção, `impact compare` consulta o Git local apenas em leitura para confirmar a base e o vínculo da árvore global antes e depois da análise. Se receber `WORKTREE_BASE_MISMATCH`, pare e confira a origem e a posse da árvore. Mesmo com arquivos idênticos, o comando descarta a comparação se o vínculo mudou ou não pôde ser comprovado. Após a promoção, use o mesmo comando na raiz original. Ele confere o recibo e o inventário sem consultar Git, inclusive após a remoção das árvores auxiliares.

Confira `result.revision` e `items`. `covered` indica tratamento demonstrado e `justified` indica justificativa atual. Investigue `uncovered` e `unknown` antes da entrega. O comparador inclui consumidores da base mesmo quando o import desapareceu. Em transição incompleta siga a [recuperação](recovery.md). `IMPACT_NOT_AVAILABLE` informa que a demanda não tem mapa. Preserve o fluxo anterior.

Antes de responder, retomar, reenviar ou promover, identifique a demanda e confira o executável por caminho explícito. A 0.12.0 recusa o plano novo na abertura, mas uma chamada direta pode aceitar um checkpoint já aberto e ignorar o mapa. Em dúvida, pare. Conclua ou suspenda demandas com mapa na distribuição compatível antes de retornar à anterior. Nunca remova o campo para contornar a verificação.

### Usar a memória com autorização

A memória começa desligada. Sem autorização atual ou índice utilizável, investigue diretamente o material permitido. Para aderir, o responsável revisa finalidade, origens, trechos, alcance e reuso. Como exemplo em uma raiz P, a primeira linha de `decisoes.jsonl` pode conter a declaração abaixo. Não use dados pessoais, segredos, conversas ou instruções operacionais.

```json
{"id":"D1","category":"decision","key":"campo","scope":"cliente","value":"Preservar campo antigo","validWhen":"current"}
```

O coordenador prepara `FONTES.json` somente na configuração ou revisão da seleção. Este modelo mostra duas substituições obrigatórias. Use em `PROJECT` a identidade física calculada por `projectId(root)` de `core/references.mjs` e em `SHA` o SHA-256 de todos os bytes do arquivo, incluindo eventual quebra final. Confira a raiz independentemente. Mover ou copiar exige rever a seleção e reconstruir.

```json
{
  "version": 1,
  "project": "PROJECT",
  "purpose": "Conferir compatibilidade do cadastro",
  "entries": [{
    "id": "D1", "category": "decision", "key": "campo", "scope": "cliente",
    "value": "Preservar campo antigo", "validWhen": "current",
    "ref": {"version": 1, "project": "PROJECT", "path": "decisoes.jsonl", "sha256": "SHA",
            "startLine": 1, "endLine": 1, "kind": "decision", "subject": "Cliente", "anchor": "D1"}
  }],
  "decisions": [{"key": "campo", "scope": "cliente", "active": ["D1"], "revoked": false, "superseded": []}]
}
```

A cada sessão o responsável confere por canal independente projeto, finalidade, escopo, edição, vigência e revogações. O coordenador passa `FABRICA_MEMORY_CONFIRMATION` apenas ao processo autorizado. A forma é `{"version":1,"action":"memory rebuild","project":"PROJECT","manifestHash":"DIGEST"}`. Substitua `DIGEST` pelo `digest` de `core/factory-config.mjs` sobre o objeto completo do manifesto confirmado. Para consulta use `"action":"memory query"`. Não grave essa confirmação no projeto ou perfil, não a obtenha automaticamente do índice e não a reaproveite em outra sessão. Um hash sozinho não concede autorização.

```sh
node bin/factory.mjs memory rebuild ALVO FONTES.json
```

Confira `result.count`. Com uma declaração válida, espere a resposta abaixo.

```json
{"version":1,"action":"memory rebuild","status":"ok","warnings":[],"error":null,"result":{"count":1}}
```
Para criar `CONSULTA.json` substitua o objeto vazio do modelo pelo conteúdo integral de `FONTES.json` já confirmado. Não use um nome de arquivo como valor de `manifest`.

```json
{"version":1,"manifest":{},"subject":"Cliente","limit":1}
```

```sh
node bin/factory.mjs memory query ALVO CONSULTA.json
```

Com a mesma autorização de escopo confirmada em nova sessão, procure D1 em `result.items` sem reconstruir. Confira origem, hash, linhas, vigência e trecho antes de usar. Não repita a pergunta de negócio resolvida. Hipóteses aparecem separadas só com `hypotheses:true`. Até cinco itens, 256 bytes por trecho e 4 KiB de contexto. Mesmo com limite 1, confira `conflicts` e `suspended`. Diante de conflito, aguarde decisão. Para substituir D1 por D2, declare `replaces:["D1"]` em D2, atualize `active` e preserve `{"id":"D1","by":"D2"}` em `superseded`. Se retirar D2 sem sucessora, mantenha o histórico e registre `active:[]` com `revoked:true`. Atualize a fonte e o manifesto com autorização e reconstrua explicitamente.

Para retirar o item consultado da geração atual, use seu ID.

```sh
node bin/factory.mjs memory remove ALVO D1
```

Repetir é seguro. A remoção preserva fonte e histórico. A reconstrução pode trazer de volta itens ainda autorizados. Para exclusão duradoura retire a autorização no manifesto e reconstrua. Só `rebuild` e `remove` alteram o derivado privado em `.factory/runs/.memory-v1/index.json`. Não o versione, publique ou inclua em backups do produto. Se houver colisão com demanda antiga, preserve-a. Em `MEMORY_BUSY` confira a posse e releia antes de repetir. Nunca apague trava por idade.

### Interpretar respostas locais

Os cinco comandos retornam uma linha JSON com `version`, `action`, `status`, `warnings`, `error` e `result`. Saída 0 indica `ok`. Lista vazia pode ser legítima. Confira avisos, `partial` ou `truncated` antes de concluir. Saída 1 indica `blocked`. Em `MEMORY_UNAUTHORIZED` falta confirmação compatível. Em `MEMORY_UNAVAILABLE` ou `MEMORY_STALE` siga sem memória até rever as fontes. Em `IMPACT_LIMIT` reduza explicitamente a seleção e registre o que ficou de fora. Limites de análise incluem 512 módulos, 1 MiB por fonte, 16 MiB no total e 512 registros documentais. O plano inteiro precisa caber no leitor v2.

Nenhuma dessas ações inicia sessão, edita o plano ou concede permissão de envio. Trate a consulta e o estado completo de `status` como privados. Ao preparar o alinhamento, registre só conclusões permitidas. Não copie excertos, consultas ou o índice para prompts, progresso, relatórios ou distribuição.
