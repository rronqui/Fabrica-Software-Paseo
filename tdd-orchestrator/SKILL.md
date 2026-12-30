---
name: tdd-orchestrator
description: Coordena uma fatia de comportamento em TDD com revisão independente, validação e retomada por atribuição.
---

# Coordenação de TDD

Siga o [contrato de execução](../contracts/interface-contract.md) e a [política compartilhada de qualidade](references/quality-policy.md). O coordenador propõe a sequência e os recursos. Apenas o núcleo grava o progresso e autoriza avanços. O adaptador concentra descoberta, despacho e observação. Nenhum executor aprova o próprio trabalho.

## Entrada e retomada

Para planos locais v2, siga a [CLI por fatias](../docs/cli.md). Confira `autonomy` na prévia e abra uma vez com `run`. Antes de implementar, confirme o [registro da demanda](../docs/cli.md#registro-da-demanda) com `track ALVO ID check` e confira a geração no Monitor do projeto ou pelas RPCs de catálogo e leitura. Na retomada, leia `summary`, `status` e `track ALVO ID history` antes de usar `resume` pelo mesmo ID no fluxo nativo. Em `manual`, a retomada preserva o estado local e pode atualizar o detalhe vinculado. Confira fase, responsável e próxima ação. Não confunda ausência de atualização do painel com ausência de sessão.

1. Consulte a demanda com `openRun(root, runId).read()` em [store.mjs](../core/store.mjs). A versão zero indica ausência de checkpoint. Se houver histórico, confira a revisão do produto e reconcilie as atribuições pendentes antes de planejar novos envios.
2. Em uma demanda nova, confirme objetivo, critérios, risco, limites, modo local ou Git e decisões já tomadas. Capture o inventário inicial. Planeje fatias de comportamento verificáveis, dependências e recursos de escrita. Valide o plano antes de iniciar. No modo local, preserve o estado Git.
3. Na política 3, use [factory-dispatch.mjs](../core/factory-dispatch.mjs) por meio da onda. No fluxo legado, use [dispatch.mjs](../core/dispatch.mjs) para registrar intenção e reserva antes do envio. Vincule demanda, tarefa, tentativa, fase, atribuição, papel, revisão e partição à execução observada. Confirme permissões, orçamento e disponibilidade. Registre a escolha e as diferenças observadas. Só execute em paralelo com dependências satisfeitas, capacidade e escopos de escrita disjuntos.
4. Na reconciliação, acompanhe a execução ativa e conserve a reserva. Colete o término uma vez, inclusive em caso de falha. Só autorize novo envio após ausência comprovada e revalidação dos limites. Na dúvida, preserve a reserva e bloqueie o reenvio. Tempo esgotado e listagem vazia são inconclusivos.

Preserve as versões em `.factory/runs/<runId>/checkpoints/`. Grave com a versão que leu. Se outro escritor avançou, releia e reconcilie. Se houver corrupção, interrompa o avanço e preserve as provas. O checksum protege a integridade do registro. Confira separadamente a revisão do produto, a origem do retorno e os arquivos alterados.

Em abertura manual conduzida por fora, registre cada atividade real com `track ALVO ID CHAVE ETAPA PAPEL RESULTADO`, incluindo o início antes da implementação e o desfecho. Preserve a chave ao repetir o mesmo evento. Não duplique atribuições nativas. Ao concluir, reconfirme o histórico e a geração no Monitor. Com perda de visibilidade, informe a limitação e preserve o registro local.

## Acompanhamento automático no Paseo

Em demanda real da regra 2, preserve a sessão de coordenação e o workspace de origem. Remova FABRICA_PROGRESS herdada antes de iniciar. O sincronizador descobre o destino e cria o acompanhamento em painel livre. As atribuições de execução, revisão e validação não recebem o vínculo. Leia [acompanhamento e recuperação](../docs/cli.md) antes de operar.

Na abertura, após cada etapa e no encerramento, confira tracking. Se um canal ficar pendente, preserve a geração local e recupere o acompanhamento com `track ALVO ID sync` sem repetir a operação. Confira que Monitor e Progress confirmaram a mesma geração e que tracking.complete é verdadeiro. Registre artefatos autorizados antes do fechamento.

### Reserva explícita em painel compartilhado

Se a coordenação já mantém um painel para a demanda, use o [vínculo do Progress](../contracts/interface-contract.md#progress-automatico) para reservar um ticket exclusivo. Não use o mesmo ticket para duas demandas. Só a coordenação faz a reserva.

1. Antes de mudar para a distribuição ou para o alvo, obtenha da própria sessão de coordenação a pasta do painel. Use `realpathSync` para obter `panelRoot` e, separadamente, a raiz `root` do alvo aprovado. Em cada pasta, use `lstatSync(pasta,{bigint:true})` de `node:fs` e guarde `[String(stat.dev),String(stat.ino)]` como `panelRootId` e `rootId`, respectivamente. Com o lançador confiável, confira em `paseo-progress show` nessa primeira pasta o único Worktree e o título integral do seu painel.
2. Para uma nova abertura, gere uma única vez `marker = randomBytes(16).toString('hex')` com `node:crypto`. Ao organizar o painel pelas ferramentas normais de coordenação, reserve um ticket de nome exato `Fábrica [MARCA]`, substituindo MARCA por `marker`. Guarde o número devolvido como `ticket`. Confirme com novo `show` o número, o nome único e o estado Working. Associe em privado na sessão esses dados, o título `title`, as pastas e suas identidades ao `runId` original. Nunca deduza uma reserva de um nome visível, do primeiro ticket ativo ou de dados do projeto, agentes ou ambiente herdado.
3. Lance a CLI da distribuição confiável com argumentos separados e sem shell. Remova qualquer `FABRICA_PROGRESS` herdada. Somente no ambiente do processo vinculado, forneça `FABRICA_PROGRESS` com o resultado de `JSON.stringify({version:2,root,rootId,runId,panelRoot,panelRootId,title,ticket,marker,edition})`. Use `edition = 'open'` exclusivamente na abertura por `run` ou `begin`. Não copie a variável para arquivo, perfil, plano ou log. O sincronizador mantém seu próprio diário privado de confirmação.
4. Após confirmar o sucesso da abertura correspondente, use `const run = openRun(root,runId)` do [leitor local](../core/store.mjs) e conserve na sessão `edition = progressEdition(run,run.read())` da [projeção](../core/progress-projection.mjs). Em conflito ou dúvida sobre a abertura, descarte a reserva. Para retomar, exija a associação original e reconfirme pastas, edição, título e ticket. Nunca renove uma edição divergente ou recrie o vínculo a partir do painel.
5. Forneça o mesmo contexto confirmado a `resume`, `wave next`, `wave resume`, `collect`, `answer`, `accept` de RED, `request`, `retry-absent`, repetição de revisão ou validação e `promote`. Respeite os limites de cada operação. Sem reserva segura ou se o painel falhar, prossiga localmente. Use `report` para conferir o estado. Não repita um despacho para atualizar o detalhe.

## Ciclo por comportamento

Na execução local por fatias, use a [onda](../core/factory-wave.mjs) para reservar, coletar e integrar. Em `shared`, os autores entregam propostas e o núcleo aplica e executa as provas dos passos abaixo. Exija em RED a falha de asserção no título literal do critério. Antes de GREEN, um revisor distinto confere a atribuição e o digest atuais e registra `accept ALVO ID RED FATIA decisao.json`.

1. **RED.** O [autor de testes](../agents/test-author.md) liga cada aceite executável a uma asserção observável. Execute antes da solução. Revise a intenção do teste, o comando e a saída. Exija falha pelo comportamento ausente. Erros de preparação, sintaxe ou importação invalidam a prova. Fixe o conteúdo dos testes aprovados. Se já passam, verifique a cobertura e registre o comportamento existente sem alegar uma falha anterior.
2. **GREEN.** O [desenvolvedor](../agents/backend-developer.md) confere a prova RED e implementa o comportamento completo no escopo permitido. Exija a execução dos testes pelo responsável do modo de trabalho. Confira o delta contra o inventário da atribuição e confirme que os testes permaneceram intactos. Registre comandos, resultados, revisão produzida e impacto documental.
3. **Refatoração e documentação.** Registre o benefício concreto e reconfirme a suíte após refatorar. Se dispensada, registre o motivo. Atualize a documentação afetada antes de fixar a revisão para avaliação. Critérios exclusivamente normativos exigem classificação justificada e validação semântica independente. Separe critérios mistos antes de implementar.
4. **Revisão.** Aplique o [protocolo dos dois eixos](../deep-review/SKILL.md) à revisão produzida. Verifique inclusive a qualidade dos testes e a correspondência com os aceites. Recuse autoria própria, cobertura incompleta, parecer antigo ou duplicado. Apenas P0/P1 demonstráveis justificam `BLOCKED`; pareceres com apenas P2/P3 devem retornar `PASS` preservando `findings` para follow-up. Ao abrir fatia de correção pós-revisão, informe `reviewRound` e `parentRunId` no plano; respeite o teto mecânico de **2 rodadas** (`maxReviewRounds = 2`) antes de escalar para replanejamento.
5. **Validação.** O [validador independente](../agents/validator.md) confere os controles da política na mesma revisão. Exija provas atuais de cada controle aplicável antes de avançar. Término técnico, validade do retorno e aprovação são decisões separadas.

## Encerramento local

Na regra 2, exija `promote` explícito após os dois pareceres e a validação da mesma revisão. Confira o recibo e a revisão entregue. O Ship exige autorização própria.

Na entrega local, o TDD é o dono da [retrospectiva](../retro/SKILL.md). Com propostas, leia `followUp` de `retro` e apresente estado e próxima ação por item. A CLI prepara localmente, sem rede. Use `node bin/factory.mjs retro-issues prepare "ALVO" ID` só para recuperar o preparo. Sem checkpoint, siga o [protocolo portátil](../retro/references/protocol.md) com `followUp` de `validateRetro`. Peça decisão explícita por proposta elegível. Registre no relatório final cada decisão ou pendência e os links confirmados, sem dados privados. Só o operador humano pode chamar `publish` no canal protegido. Na entrega Git, a triagem e o preparo pertencem ao Ship. [Operações](../docs/cli.md#recomendacoes-da-retrospectiva)

## Correções

Na [recuperação seletiva](../docs/recovery.md#correção-seletiva-na-regra-2), confira a evidência privada antes de atribuir a causa. Preserve o teste aprovado diante de falha de implementação. Somente um teste comprovadamente inválido com correção autorizada permite voltar de GREEN a RED na fatia afetada. Exija nova falha e outro aceite independente. Preserve provas independentes válidas, revalide os consumidores em ordem e renove os controles globais.

Preserve o diagnóstico e encaminhe a causa ao responsável. Para corrigir um teste, exija `RED_REVISION` com mapa anterior preservado, novo teste e falha própria vinculada ao aceite antes de `GREEN_FIX`. Em `TOOLING_FIX`, reproduza a falha da ferramenta, limite o delta à configuração ou ferramenta e repita o controle e a suíte. Divergência de contrato exige esclarecimento antes da mudança.

A tentativa da tarefa começa em zero. Cada reentrada de correção ou repetição conta uma vez. Ao atingir três, bloqueie e aguarde decisão explícita. Troca normal de fase, reconexão e coleta repetida preservam o contador. O histórico por tarefa de execução começa em um e admite até três registros. Preserve ambos e o contador separado da integração.

## Referências conforme o escopo

Para uma [fatia comportamental](references/behavior-slices.md), confronte a [especificação com o código](references/spec-code-consistency.md). Em mudanças visuais, leia [design e acessibilidade](references/frontend-design.md). Em aplicações correspondentes, selecione as referências úteis de [React e Next](references/react-next.md) ou [PostgreSQL](references/postgresql.md).
