# Trabalhar com a Fábrica no Paseo

[Início](../README.md) · [Catálogo](catalogo.md) · [Arquitetura e compatibilidade](arquitetura.md) · [Releases](releases.md)

Para escolher o fluxo, consulte o [roteiro vigente](../README.md#uso-vigente) e a [referência da CLI](cli.md#matriz-de-comandos).

## Escolher um destino para uma atividade

Na Central de Comandos, abra **Configurar Fábrica neste projeto**. Confira a pasta e o risco. Em **Atividades e risco**, abra o destino da atividade e pesquise pelo modelo ou apelido. Se houver mais de um serviço, compare o ID, o preço e as classes de dados antes de escolher. Confira os efeitos no rascunho e revise antes de aplicar.

Se faltar uma combinação, use **Modelos e dados → Explorar Paseo**. Veja a idade da coleta e o motivo do bloqueio. Siga o [guia de configuração](configuracoes.md#consultar-a-oferta-e-fazer-uma-escolha) para atualizar o provedor ou preparar o cadastro. O proprietário pode autorizar a combinação pelo próprio editor. A reserva em terminal é opcional.

## Descobrir quem usa um campo

> Adicione uma classificação ao cadastro de clientes. Preserve os clientes antigos e mostre o que pode quebrar antes de dividir o trabalho.

O coordenador prepara o [pedido e o plano](cli.md#v013-analise-local) a partir do objetivo e dos arquivos permitidos. Você pode inspecionar as entradas privadas sem precisar escrever JSON. Se houver dois cadastros possíveis, indique qual deles pelo nome ou por um exemplo.

1. **Recupere decisões vigentes.** A memória é opcional. O coordenador prepara `FONTES.json` apenas na adesão ou revisão das fontes. O responsável confere a autorização por canal independente em cada sessão. Com essa confirmação, o coordenador prepara `CONSULTA.json` e verifica a decisão de preservar o campo antigo. Sem índice ou confirmação, investiga diretamente as fontes permitidas.
2. **Confira o mapa de impacto.** O coordenador prepara `PEDIDO.json` e executa `impact map`. Se o formulário importa a API e o exportador reexporta o formulário, a API tem dois consumidores, um direto e outro indireto. O destino dinâmico de um plugin continua em aberto. Confira como demonstrar que a exportação aceita clientes antigos.
3. **Decida o escopo.** Se for preciso alterar o exportador, avalie o custo de incluí-lo e o risco de deixá-lo de fora. A coordenação registra a resposta e confere separadamente a permissão de escrita. Sem autorização, mantém o limite e explica o que falta para entregar. Comprove dependências antes de ordenar as fatias.
4. **Confira a prévia.** Com decisões resolvidas, o coordenador vincula o resultado ao plano aprovado em cópia privada. Confira saldo, primeira onda e autonomia. Preparar as entradas não autoriza abrir a demanda. Em `manual` a abertura para antes da reserva. `advance` e `recover` preservam as intervenções obrigatórias.
5. **Confira a entrega.** Depois da integração, compare a cobertura com os pareceres da mesma revisão. Uma lacuna material exige prova ou novo planejamento antes de promover.

O mapa também funciona sozinho. Para uma consulta de memória sem mapa, restrinja o uso ao levantamento inicial. Mantenha manifesto, consultas, índice e trechos fora das sessões delegadas, do Progress e do balanço. Antes de retomar, confira o [executável compatível](recovery.md#escolher-a-distribuição-para-retomar).

## Acompanhar uma demanda por fatias

Ao abrir um plano local v2 no Paseo, a Fábrica reserva um ticket no painel da sessão de coordenação, que pode estar em outra pasta. Você não precisa abrir um terminal, configurar variáveis ou copiar identificadores. Fora do Paseo, o [ensaio manual](../README.md#abrir-e-retomar-uma-demanda-por-fatias) continua disponível sem painel.

Mesmo em `manual`, a abertura e a retomada podem atualizar o detalhe. O avanço e a coleta por ondas, as decisões e a promoção explícita também refletem o último estado confirmado. A atualização conserva a autonomia, as vagas e o saldo. Para sessões autorizadas em `advance` ou `recover`, continuam valendo os requisitos de host, classe de dados e workspace da [CLI](cli.md).

Por exemplo, se A executa GREEN e B aguarda A, confira a fase, as vagas ocupadas sobre a capacidade, o teto, o saldo e quem deve agir em seguida. O detalhe usa letras no lugar dos nomes das fatias e contagens para listas longas. Na pausa de RED, procure a indicação de revisão independente. A [estimativa](metrics.md#ler-a-geração-confirmada-e-exportar-f9) só aparece com histórico suficiente.

Se a reserva estiver ambígua, a sessão perder o vínculo ou o painel falhar, acompanhe pelo relatório local. O detalhe pode ficar desatualizado. A próxima operação vinculada confere o que já está visível antes de substituir o texto. Evite repetir qualquer envio. Confirme a entrega pelo recibo local.

O [vínculo explícito da 0.12.0](cli.md#acompanhar-pelo-progress) continua disponível em `run` e `resume` com avanço autorizado e painel na raiz do alvo. Nesse caminho, o aviso `PROGRESS_UNAVAILABLE` orienta a conferir o destino e consultar `report`.

## Encontrar um bloqueio no Monitor

Na [instalação](installation.md), decida a adesão individual ao Monitor no host do projeto. Se a chave global estiver desligada, avalie separadamente os outros plugins que poderão iniciar. No Android, confira **Configurações > Plugins > Permitir neste dispositivo**. Recusar no aparelho mantém a decisão do host. Acompanhe pela CLI se o painel estiver indisponível.

1. Entre no workspace do alvo e abra **Fábrica** pelo cabeçalho ou comando no computador e por **Ações do projeto** no Android. [Confira a geração da demanda](monitor.md#conferir-o-registro) ao começar e ao terminar. Com uma demanda ativa, confira **Agora**. Com várias, escolha a demanda. Se não houver ativas, consulte o histórico. O selo só aparece após confirmação recente de um vínculo inequívoco.
2. Em **Todos os projetos**, filtre por **Atenção**. No exemplo fictício, procure `nucleo` e abra **Ver bloqueio**. Decisões vêm antes dos bloqueios. Confira o projeto e a cobertura antes de interpretar a contagem. Use **Voltar** para recuperar busca, posição, foco e corte ainda válido. Trocar de host limpa o contexto.
3. Em **Processo**, selecione D e siga B e C. Em **Agentes**, confira a mesma seleção. Reserva ocupa vaga mesmo sem atividade confirmada. **Abrir agente** depende de uma sessão vigente. Em **Tempo**, compare eventos, pause a reprodução e use **Voltar ao agora**. Pausar a tela deixa o motor em execução.
4. Confira **O que mudou** antes de **Marcar como visto**. Essa referência vale só neste cliente e edição. Em **Balanço**, confira o recibo antes de concluir que houve entrega. Em queda, o indicador ao vivo some. Após 15 s sem confirmação, o tempo congela e a previsão desaparece. Aguarde nova leitura ao retornar.

O [guia do Monitor](monitor.md) detalha a navegação. O [ensaio nativo](monitor-ensaio.md) continua pendente.

## Tutorial legado com planos que usam `options`

Use este roteiro para experimentar a Fábrica com uma função pequena e dados fictícios. A primeira parte cria uma demanda local e permite consultar seu estado **sem solicitar uma sessão de agente**. A segunda envia trabalho real ao Paseo e pode consumir a cota do provedor.

A [demonstração do README](../README.md#primeira-demanda) remove a pasta temporária ao terminar. Aqui você vai criar um alvo persistente e abrir a demanda `ativos-1` com as opções autorizadas do seu ambiente.

## 1. Escolha onde trabalhar

| Local | O que fica ali |
|---|---|
| Fábrica | Clone ou distribuição com `bin/factory.mjs`, skills e papéis. Execute os comandos deste guia a partir dessa raiz. |
| Alvo | Projeto que recebe o teste e a implementação. É a pasta que o agente deve ver no Paseo. Pode estar fora de Git. |
| Plano da demanda | JSON fora do alvo, com o escopo, as opções permitidas e os limites aprovados. |
| Estado local | `.factory/runs/ativos-1/` dentro do alvo. Preserve o histórico e exclua essa pasta do versionamento. |

No Paseo Desktop, abra o alvo e inicie uma conversa com o coordenador. Se já houver uma conversa sobre a mesma demanda, informe o `runId` e peça a retomada. Para trabalhar por conversa, use o [pedido do README](../README.md#primeira-demanda). O coordenador pode executar a sequência abaixo. Escolha um só responsável por comandá-la para evitar dois envios da mesma tarefa.

Neste fluxo legado, o [adaptador](../adapters/paseo.mjs) procura um espaço com o mesmo diretório e pode criar um espaço local se ele não existir. Dois espaços pelo mesmo caminho tornam a escolha ambígua. Para a rota da candidata, confirme o workspace existente pelo [guia da CLI](cli.md#simular-e-configurar-o-envio). Um espaço local compartilha o sistema de arquivos e as permissões do processo.

## 2. Confira os recursos

```sh
node bin/factory.mjs --version
paseo --version
paseo --json provider ls
paseo --json provider models -- codex
```

O último comando usa `codex` como exemplo. Troque pelo identificador de um provedor autorizado, habilitado e disponível. Procure `id` do modelo e `thinkingOptionIds` para o esforço. Confira no provedor o modo de permissão adequado para cada tarefa. A presença de um modelo na lista não demonstra permissão de escrita, execução de teste ou custo.

Se o comando `fabrica` estiver instalado, ele pode substituir `node bin/factory.mjs` nos comandos da Fábrica. O atalho de conversa `$fabrica` depende da integração do harness. No clone puro, os comandos Node são suficientes para iniciar e consultar a demanda. A delegação exige o Paseo e o acesso ao provedor.

## 3. Monte um exemplo sem dados reais

Em uma pasta de ensaio fora da Fábrica, crie `ativos.mjs` com o conteúdo abaixo. Deixe `ativos.test.mjs` ausente para que o fluxo também cubra um arquivo novo. A função existe desde o começo para que a primeira falha seja uma asserção sobre o filtro.

```js
export function ativos(itens) {
  return itens;
}
```

Salve o plano abaixo em `plano.json` **fora do alvo**. Substitua os campos em maiúsculas com o catálogo observado e os modos autorizados. O plano mostra uma opção que pode escrever e testar e outra para leitura. Se a leitura usar outro provedor, inclua-o em `allowedProviders`.

```json
{
  "runId": "ativos-1",
  "capacity": 1,
  "limit": 5,
  "allowedProviders": ["PROVEDOR"],
  "options": [
    {
      "provider": "PROVEDOR",
      "model": "MODELO_DEV",
      "effort": "ESFORCO_DEV",
      "mode": "MODO_DEV",
      "capabilities": ["read", "write", "test"],
      "profile": "development"
    },
    {
      "provider": "PROVEDOR",
      "model": "MODELO_REVISAO",
      "effort": "ESFORCO_REVISAO",
      "mode": "MODO_LEITURA",
      "capabilities": ["read"],
      "profile": "review"
    }
  ],
  "demand": {
    "goal": "Filtrar itens em ativos(itens) de ativos.mjs.",
    "criteria": [
      "Incluir somente itens com ativo estritamente igual a true e manter a ordem.",
      "Retornar uma lista nova sem modificar a entrada, inclusive para uma lista vazia."
    ],
    "risk": "low",
    "delivery": "local"
  },
  "tests": ["ativos.test.mjs"],
  "sources": ["ativos.mjs"]
}
```

`capacity` limita atribuições simultâneas. `limit` conta reservas de envio, inclusive as ainda não reconciliadas. Cinco cobrem RED, GREEN, duas revisões e validação sem repetir tarefas. Um limite maior precisa estar autorizado antes do início. O perfil é uma preferência. O validador exige `read` e `test` e pode usar a primeira opção. Para limitar os privilégios efetivos, confira o modo real do executor e as opções elegíveis. As listas de capacidades são declarações.

Nos blocos seguintes, substitua `ALVO` e `PLANO.json` pelos caminhos reais, entre aspas se contiverem espaços. Em PowerShell, se o alvo for `D:\demo\alvo` e o plano estiver ao lado, a primeira linha equivale a `node bin/factory.mjs begin "D:\demo\alvo" ativos-1 "D:\demo\plano.json"`.

```sh
node bin/factory.mjs begin ALVO ativos-1 PLANO.json
node bin/factory.mjs summary ALVO ativos-1
node bin/factory.mjs status ALVO ativos-1
```

**Resultado esperado** — `begin` devolve `route: short` e `status: READY`. Em seguida, `current.status` é `PENDING`, com `handoff.jobs` vazio no resumo. O alinhamento foi concluído e o trabalho ainda não foi delegado. Essa verificação não garante que o catálogo aceite os valores do plano. Se quiser apenas conhecer o fluxo, pare aqui.

Para uma pergunta material, o plano pode incluir `demand.questions` como lista de textos. Em `BLOCKED`, responda antes de enviar trabalho com `node bin/factory.mjs answer ALVO ativos-1 respostas.json`. O arquivo contém uma lista como `[{"question":"Preservar a ordem?","answer":"Sim"}]`. Reproduza o texto da pergunta registrada. Editar o plano externo depois de `begin` não atualiza o checkpoint.

## 4. Delegue e confira a mudança

### Preserve a base para os revisores

`begin` valida o escopo e grava o checkpoint inicial antes de preservar automaticamente os originais autorizados em `.factory/runs/<runId>/base/<caminho>`, fora do inventário do produto. Isso ocorre antes de RED na rota curta e antes de draft na rota completa. Os arquivos novos ficam identificados pelas ausências iniciais em `baseline.files`. A Fábrica reconfere a base a cada despacho, inclusive depois das consultas ao catálogo e ao espaço de trabalho. Se a preparação falhar ou a base ficar indisponível, siga [as regras de retomada](#5-retomar-sem-duplicar-trabalho).

Os comandos a seguir são **pontos de decisão**. Depois de cada envio, aguarde a sessão, colete o resultado e examine a prova antes de avançar. Use o `assignmentId` devolvido, que pode mudar em novas tentativas. Um `collect` que retorna `active` ainda não concluiu a atribuição.

### Provar a falha

```sh
node bin/factory.mjs request ALVO ativos-1 RED
node bin/factory.mjs collect ALVO ativos-1 SliceRED
```

Confira se o agente escreveu apenas `ativos.test.mjs`, se o resultado é válido e se a falha demonstra o problema. Com `[{ativo:false},{ativo:true}]`, o esperado é uma lista com apenas o segundo objeto. Uma importação ausente, erro de sintaxe ou teste ignorado não comprova o requisito. Peça a uma pessoa ou instância independente que avalie o teste. Substitua as duas marcas abaixo pela justificativa e identidade reais.

```sh
node bin/factory.mjs accept ALVO ativos-1 RED "PARECER_DO_TESTE" "IDENTIDADE_DO_REVISOR"
```

### Implementar o mínimo

```sh
node bin/factory.mjs request ALVO ativos-1 GREEN
node bin/factory.mjs collect ALVO ativos-1 SliceGREEN
```

Confira se o teste aprovado permanece idêntico, se apenas a fonte autorizada mudou e se o teste passa. Registre em `MOTIVO` o que verificou e a decisão sobre refatoração. Cada `accept` executa de novo os testes autorizados no alvo.

```sh
node bin/factory.mjs accept ALVO ativos-1 GREEN "MOTIVO"
node bin/factory.mjs integrate ALVO ativos-1
```

### Revisar, validar e promover

Os dois eixos recebem os caminhos de leitura da [base preservada](#preserve-a-base-para-os-revisores) e as ausências iniciais. Cada revisor lê pessoalmente a base e a candidata e registra em `evidence` o arquivo, um detalhe verificável exclusivo da base e a diferença na candidata. Para um arquivo novo, registra a ausência inicial e o que foi acrescentado. Compare os relatos com a cópia íntegra e a mesma revisão candidata. Com a capacidade de 1 deste exemplo, reconcilie o primeiro parecer antes de pedir o segundo.

```sh
node bin/factory.mjs review ALVO ativos-1 technical
node bin/factory.mjs collect ALVO ativos-1 Review-technical
node bin/factory.mjs review ALVO ativos-1 requirements
node bin/factory.mjs collect ALVO ativos-1 Review-requirements
```

Com dois lugares livres, `review ALVO ativos-1` solicita as duas leituras. Se `deep-reviewer` estiver indisponível desde o início, `review ALVO ativos-1 both "MOTIVO"` seleciona `peer-reviewer` para a rodada. Em série, use o nome do primeiro eixo no lugar de `both`. O fallback vale para a rodada inteira.

Confira os dois pareceres na mesma revisão antes de pedir a validação. Siga o [protocolo de revisão](../deep-review/SKILL.md) para decidir o próximo passo.

- **Apenas P2 ou P3.** O parecer deve retornar `PASS` e manter os achados em `findings` para acompanhamento. Um `BLOCKED` só com essas prioridades viola o protocolo.
- **P0 ou P1 comprovado.** Interrompa a promoção e trate a causa. Para abrir uma segunda rodada de correção, use um novo `runId` e inclua `"reviewRound": 2` e `"parentRunId": "ativos-1"` na raiz do novo plano. Desde a versão 0.8.0, o limite padrão é de duas rodadas. Se o bloqueio persistir, replaneje com o responsável antes de prosseguir. O núcleo exige uma justificativa em `roundOverrideReason` para ultrapassar o limite configurado.
- **Falta de acesso à base.** Um parecer `BLOCKED` com `findings` vazio por esse motivo requer [recuperação do acesso](#5-retomar-sem-duplicar-trabalho).

Com os dois pareceres válidos e sem bloqueios, solicite a validação.

```sh
node bin/factory.mjs validate ALVO ativos-1
node bin/factory.mjs collect ALVO ativos-1 Validate
```

Examine os dez [controles de qualidade](../tdd-orchestrator/references/quality-policy.md). Exija evidência para cada resultado. Com validação aprovada, registre a promoção e confira se ela permanece vigente.

```sh
node bin/factory.mjs promote ALVO ativos-1
node bin/factory.mjs summary ALVO ativos-1
```

O resultado desejado é `current.status` igual a `APPROVED`. A implementação e o teste já estão na pasta do alvo. A promoção registra a aprovação dessa revisão. Não abre PR nem instala uma aplicação.

## 5. Retomar sem duplicar trabalho

Em uma sessão nova, informe a pasta original e o ID. Peça ao coordenador que leia `summary` e depois `status`. No painel Progress, quando disponível, acompanhe decisões e entregáveis. Para confirmar uma execução, use `handoff.jobs`, `handoff.nextAction` e `current`. A Fábrica usa os rótulos `run` e `assignment` para localizar sessões do Paseo.

| Sinal | Ação segura |
|---|---|
| `intent`, `active` ou `unknown` | Repita apenas `collect` com o ID da atribuição. Uma lista vazia não prova que o envio falhou. |
| `completed` | Confira `valid`, resultado, revisão, arquivos e evidência. Uma sessão ociosa pode ter devolvido um resultado inválido. |
| `No eligible candidate` | Compare permissões, catálogo, esforço, capacidade de teste e eventual teto de custo. Reavalie o plano com o responsável. |
| `Dispatch budget exhausted` | Preserve o histórico. Solicite decisão sobre o escopo e o orçamento antes de planejar outra execução. |
| Falha terminal corrigível | Verifique os limites. Para nova tentativa justificada, use `request ALVO ativos-1 RED "MOTIVO"`, `GREEN` na fase correspondente ou `validate ALVO ativos-1 "MOTIVO"`. Colete o novo ID. |
| Leitor com `BLOCKED` e `findings` vazio por falta de acesso à base | Reconcilie o retorno, restabeleça o acesso à base íntegra e use `review ALVO ativos-1 technical --retry "MOTIVO E LOCAL DA PROVA"` ou o eixo de requisitos. Uma repetição por eixo, antes de validar e com o conteúdo preservado. |
| `STALE` ou `Unexpected change` | Confira o inventário, inclusive arquivos novos. Preserve mudanças e histórico. Revalide a revisão afetada. |
| `Unknown run or root changed` | Confirme o ID e restaure o caminho original, incluindo `.factory/runs`. Não edite checkpoints à mão. |

Uma reabertura reutiliza a base íntegra, inclusive em execuções legadas com cópias que conferem com `baseline.files`. Se a captura parar após o checkpoint inicial, `status` e `summary` continuam disponíveis no mesmo ID. Outro `begin` com esse ID é recusado, assim como um `begin` com cópias órfãs preexistentes. Cópia esperada ausente ou divergente bloqueia nova reserva e envio. Preserve o histórico e reconcilie atribuições anteriores. Para recuperar, obtenha autorização externa ao fluxo de `begin` e comprove a origem dos bytes e o SHA-256 inicial no caminho canônico. Preserve qualquer cópia divergente como evidência antes de restaurar e confira a base antes de retomar. Somente bytes originais comprovados podem ser restaurados. Se forem irrecuperáveis, abandone a tentativa e inicie outra demanda com novo ID sobre a base reconciliada. [Contrato de preservação da base](../contracts/interface-contract.md#10-f5--base-preservada-da-fatia).

## Quando o exemplo curto não basta

**Mudança estrutural.** Use `demand.risk` igual a `high` ou `demand.requiresAnalysis` igual a `true`. Na raiz do plano, inclua `documents` com cinco caminhos Markdown distintos na ordem abaixo e reserve pelo menos mais três envios. Para interface, use `implementer` igual a `frontend-developer`. O padrão é `backend-developer`. Use `specialties` apenas quando a tecnologia justificar `react-next` ou `postgresql`.

```json
["spec.md", "plan.md", "tasks.md", "contracts/interface-contract.md", "README.md"]
```

Depois de `begin` e antes de RED, execute `prepare ALVO ID draft` e `collect ALVO ID draft`. Com os documentos completos, faça o mesmo para `requirements` e `architecture`. Os dois leitores podem trabalhar em paralelo quando houver capacidade. Exija `COMPLETE` e cobertura dos cinco arquivos nas três atribuições. Dúvidas materiais e divergências interrompem o avanço.

**Entrega Git.** Declare `demand.delivery` igual a `git`. Após a promoção, entregue ao Ship a revisão, o relatório de qualidade e o contexto aprovado independentemente. Na raiz da Fábrica, `node ship/bin/ship.mjs plan --root ALVO --target BRANCH --run ID` verifica a passagem. Para conferir um relatório independente sem vincular uma onda, use `--report .factory/runs/ID/quality.json --context .factory/runs/ID/quality-context.json` no lugar de `--run ID`. O plano descreve sete passos sem executá-los. Consulte [publicação e releases](releases.md).

**Histórico anterior.** `node bin/factory.mjs import ALVO novo-id progresso.json` preserva uma passagem para reconciliação. Confira o resultado em `status` antes de prosseguir. A aprovação anterior não migra para outro conteúdo.

**Depois da entrega.** A triagem usa `node bin/factory.mjs retro ALVO ID triagem.json` com o formato do [protocolo](../retro/references/protocol.md). O responsável é `tdd` na entrega local e `ship` após a entrega Git revalidada. A triagem registra propostas e não as implementa.
