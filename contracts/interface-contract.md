# Contrato mínimo de execução

**Referência v0.3** · [Contrato F7 v0.5 proposto](#11-f7--tipos-de-demanda-do-ship) · [Contrato F5 v0.4 proposto](#10-f5--base-preservada-da-fatia) · [Situação da execução](../docs/execucao.md) · [Plano](../plan.md) · [Critérios](../spec.md) · [Tarefas](../tasks.md)

Os campos abaixo definem o significado dos dados necessários. Em G0, escolher a interface e mapear os nomes reais do provedor. Conservar os formatos existentes quando suficientes.

## 1. Quem decide e quem executa

| Responsável | Atribuição | Limite |
|---|---|---|
| Responsável pelo produto | Define escopo, orçamento, dados permitidos, prioridades e adoção | Uma aprovação não amplia o escopo de outra |
| Agente coordenador | Interpreta requisitos, propõe arquitetura, decompõe tarefas, avalia risco e escolhe entre candidatos elegíveis | Solicita ações e interpreta falhas. Não pode substituir os controles de avanço por uma opinião |
| Núcleo determinístico | Filtra candidatos pelas restrições verificáveis, confere dependências, recursos, tentativas, autoria, revisão e provas. Registra e autoriza transições válidas | Único escritor do progresso oficial. Verifica a existência e validade do parecer sem arbitrar seu mérito técnico |
| Adaptador Paseo | Descobre recursos, traduz dados, despacha após autorização, observa, recupera ou cancela a execução | Único ponto que conhece comandos, caminhos e eventos próprios do Paseo. Preserva a origem das observações |
| Executor especializado | Implementa, revisa ou valida conforme a atribuição | Não aprova trabalho próprio, não altera o progresso nem amplia permissões |

**Fluxo de decisão.** O coordenador propõe uma ação. O núcleo verifica a proposta contra o estado atual e registra a intenção antes do despacho. O adaptador executa e devolve observações. O núcleo confere essas observações e os pareceres necessários antes de promover a tarefa. As decisões de adoção e as permissões externas permanecem com o responsável. Em F0, o responsável técnico usa as ferramentas e os validadores disponíveis para avaliar esse fluxo. Em F1, a decisão técnica precisa ser verificável no código.

**Escolha em G0.** Começar com as operações existentes do Paseo. Avaliar uma interface por vez. Se a integração escolhida recuperar identidade, resultado e estado após interrupção, encerrar a comparação. Se faltar uma informação necessária, testar a alternativa oficial apenas para essa lacuna. A CLI documenta que a opção de resposta por esquema não pode ser combinada com a opção de retorno imediato. Não presumir que todo provedor ou interface suporta os mesmos campos. Referências para conferência no piloto — [orquestração](https://paseo.sh/docs/orchestration.md), [CLI](https://paseo.sh/docs/cli.md), [perfis](https://paseo.sh/docs/agent-profiles.md) e [SDK de agentes](https://paseo.sh/docs/sdk/agents.md).

## 2. Tarefa, fase e execução

Uma tarefa pode passar por várias fases e envolver vários agentes na mesma tentativa. A chave `runId`, `taskId` e `attempt` identifica o ciclo da tarefa. Dentro dele, distinguir a fase e o ID da atribuição, inclusive quando dois revisores atuam na mesma fase. Registrar essa associação antes do envio e vinculá-la à instância e à execução observadas quando chegarem.

Reutilizar IDs, estado e evidências existentes. Os campos abaixo são informações recuperáveis em conjunto. Não exigir que cada agente repita o contrato nem acrescentar chaves a formatos fechados.

| Campo lógico | Origem e regra |
|---|---|
| `runId` | Identidade estável da demanda em execução, preservada na retomada |
| `taskId` | Tarefa do plano, ligada aos critérios, dependências e escopo de escrita |
| `attempt` | Contador de reentradas da tarefa no progresso TDD, iniciado em zero |
| `phase` | Etapa atual, como RED, GREEN ou REVIEW. Vincular o retorno à fase que originou o trabalho |
| `assignmentId` | Identidade da atribuição planejada, distinta por responsabilidade e partição. Mantida ao reconectar |
| `role` | Função atribuída. O papel identifica a especialidade e o ID de instância identifica quem executou |
| `executionId` | Trabalho efetivo identificado pelo adaptador, correlacionado ao host, workspace e instância. Se o turno não for identificável, usar sessão exclusiva para aquele despacho. Sem correlação inequívoca, bloquear reenvio |
| `status` | Estado de execução observado. Manter separados o estado técnico, a validação do resultado e a aprovação da tarefa |
| `revision` | Referência exata ao conteúdo. Conservar a base da atribuição e o resultado produzido. Parecer e validação apontam para o resultado avaliado |
| `artifacts` | Arquivos, alterações ou parecer esperados para o papel, com localizadores verificáveis |
| `evidence` | Referências à saída, verificação ou revisão que sustenta a decisão, sem dados privados desnecessários |
| `blockers` | Impedimentos conhecidos e próxima ação. Uma lista vazia sozinha não comprova sucesso |

**Contadores preservados do UsefulSkills 0.5.0**

| Escopo | Quando muda | Limite |
|---|---|---|
| Progresso da tarefa | Incrementar uma vez por reentrada de correção ou repetição prevista no protocolo, independentemente da causa. Uma transição normal, reconexão ou coleta repetida mantém o valor | Ao atingir 3, registrar `BLOCKED`, preservar diagnóstico e aguardar decisão explícita |
| Histórico de execução | Ao usar o validador de execução original, o primeiro registro da tarefa de execução tem índice 1. Uma repetição autorizada após término ganha nova instância e novo job | Até três registros por tarefa de execução. Preservar o histórico e o vínculo com a tarefa TDD |
| Integração da onda | Incrementar `integration.attempt` a cada integração, separadamente das tarefas | A terceira integração pode ser aprovada. Se não passar, bloquear as tarefas afetadas e escalar |

**Exemplo.** RED → GREEN → REVIEW → VALIDATE pode envolver quatro agentes com `task.attempt = 0`. Se o parecer exigir correção, a reentrada eleva o contador para 1. Reabrir o coordenador para recolher o resultado mantém 1. Os despachos de fases diferentes não são repetições da mesma tarefa de execução. Em T-010, mapear esses escopos separadamente, sem copiar o índice do histórico para o progresso nem criar IDs para contornar limites.

Fontes da referência congelada — [validação do progresso](https://github.com/rronqui/UsefulSkills/blob/946bb59e554bcfc871d724861c07aca67a3d1b44/tdd-orchestrator/lib/state.mjs#L551), [integração da onda](https://github.com/rronqui/UsefulSkills/blob/946bb59e554bcfc871d724861c07aca67a3d1b44/tdd-orchestrator/lib/state.mjs#L686) e [histórico de execução](https://github.com/rronqui/UsefulSkills/blob/946bb59e554bcfc871d724861c07aca67a3d1b44/tdd-orchestrator/lib/execution.mjs).

**Três decisões distintas.** Primeiro, o adaptador informa se a execução terminou. Depois, o núcleo confere origem, formato, identidade, revisão, resultados esperados e artefatos. Por fim, a tarefa só avança com os critérios, parecer independente e validação aplicáveis. Um agente pode terminar com um resultado válido que relata testes falhos. Nesse caso, preservar o diagnóstico e impedir a aprovação.

**Exemplo.** O desenvolvedor entrega B e o parecer cobre A. Mesmo com testes verdes em B, falta o parecer de B. Se apenas o registro operacional mudou, a revisão do produto continua a mesma.

## 3. Escolha de modelo e esforço

Os perfis são preferências reutilizáveis. O papel canônico especifica o trabalho e os recursos necessários. A associação com um modelo concreto ocorre no ambiente de execução.

| Perfil opcional | Quando preferir |
|---|---|
| `economy` | Trabalho delimitado de baixo risco |
| `development` | Desenvolvimento, testes e refatoração |
| `reasoning` | Decisões arquiteturais, diagnóstico complexo ou alta incerteza |
| `review` | Revisão crítica independente com permissões apropriadas |

1. Respeitar provedores, dados, permissões, orçamento e preferências definidos pelo usuário. Classificar o risco e a capacidade necessária para a tarefa.
2. Consultar perfis locais e opções disponíveis. Se não houver perfil adequado, usar o catálogo permitido. O núcleo elimina combinações incompatíveis. Disponibilidade no catálogo por si só não comprova execução.
3. O coordenador escolhe entre as alternativas elegíveis. Com capacidade e preferências equivalentes, preferir o menor custo conhecido comparável. Sem preço confiável, registrar a incerteza e respeitar o limite verificável. Se o teto for monetário e não puder ser garantido, suspender o despacho.
4. Registrar o solicitado, o resolvido e o observado, incluindo esforço quando exposto. Manter desconhecido o que não foi observado. Só elevar esforço ou trocar de modelo por motivo explícito. Acesso, cota e configuração pedem diagnóstico próprio. Antes de mudar de provedor, revalidar a autorização para os dados e o orçamento.

## 4. Retomada sem duplicação

Persistir a intenção e os recursos reservados antes de chamar o adaptador. Registrar a identidade retornada assim que disponível. Se o coordenador parar entre esses dois eventos, procurar a execução pela correlação disponível. Não inventar uma identidade, presumir cancelamento ou repetir a chamada às cegas.

| Situação observada | Decisão do núcleo |
|---|---|
| Ativa, inclusive esperando permissão | Reconectar e acompanhar a mesma tentativa. Manter a reserva |
| Terminada, inclusive com falha ou cancelamento | Recuperar e validar o resultado uma vez. Só liberar recursos após confirmar o término. Aplicar as regras de repetição quando cabíveis |
| Ausência comprovada de execução para a intenção | Registrar o fato e permitir novo despacho dentro dos limites, após revalidar as precondições |
| Desconhecida, ambígua ou com sinais contraditórios | Bloquear o reenvio, manter a reserva e reconciliar. Outras tarefas independentes podem continuar |

Tempo esgotado ou ausência em uma listagem parcial não comprovam inexistência. Um retorno repetido idêntico da mesma execução não produz novo avanço. Dois resultados conflitantes bloqueiam a decisão. Aplicar os limites de cada escopo da [seção 2](#2-tarefa-fase-e-execução). Retomar não reinicia contadores.

## 5. Estado, concorrência e integração

Manter o progresso em uma única fonte durável, inicialmente em arquivos locais. Preservar a compatibilidade com o estado TDD 2.3 e as migrações já suportadas quando aplicáveis. Separar resultado de execução de aprovação da tarefa. O registro de passagem é uma síntese do estado, sem autoridade adicional.

O inventário atual ignora somente .git, .omp e node_modules. Para o piloto, manter a evidência operacional fora da árvore inventariada quando o consumidor permitir. Para o produto, decidir em T-007 como separar o estado sem excluir código ou documentos do inventário. Conferir captura, comparação com a baseline e leitura das provas em T-007. Revalidar o consumo pelo Ship em T-018.

Programar em paralelo apenas tarefas prontas, independentes, com capacidade observada e benefício esperado. Se o custo de coordenar superar o ganho provável, executar em série. Conferir diretórios reais, arquivos compartilhados, portas, bancos, caches e saídas de teste pertinentes. Worktrees separam árvores Git. Recursos compartilhados em conflito exigem serialização. Se faltar uma restrição obrigatória de permissão, bloquear a atribuição.

Promover a onda apenas com todos os resultados esperados, sem duplicatas ou revisões obsoletas, integração concluída, revisão independente e validação do conjunto. O integrador resolve conflitos mecânicos. Mudança de comportamento volta ao responsável com o teste correspondente. O núcleo confere o escopo autorizado antes de qualquer commit ou publicação pelo fluxo.

## 6. Qualidade e entrega

Aplicar os controles originais de testes, rastreabilidade, Spec Kit, cobertura, lint, tipos, build, segurança, contrato e integridade Git conforme o trabalho. Reutilizar relatórios da mesma revisão e contexto. Uma única execução pode suprir vários controles. Inaplicabilidade exige motivo objetivo. A indisponibilidade de uma ferramenta necessária deixa o controle pendente.

Para mudanças funcionais, confrontar a baseline com o delta real, critérios, testes e documentação afetada. Manter revisão técnica e de requisitos separáveis, com cobertura dos arquivos atribuídos e revisão fixada. No caminho Ship, até duas rodadas automáticas de correção e revisão. Persistindo P0/P1 válido, interromper a entrega e registrar a decisão necessária.

Em modo local, nenhuma publicação implícita. No modo externo, o TDD entrega ao Ship o resultado e suas provas. O Ship revalida o conteúdo antes dos efeitos autorizados. O PR de release mantém decisão manual. Após a entrega revalidada, apenas um responsável conduz a triagem de retrospectiva.

## 7. Reversão

Preservar o original e trabalhar em destino separado. Antes de mudar a adoção, guardar revisão do produto, trabalho pendente, versão do pacote e evidência de validação. Para voltar, interromper novos despachos, reconciliar os ativos, preservar alterações e retomar pelo fluxo original no último ponto compatível. Quando o estado não puder ser importado, fornecer a passagem documentada e revalidar o necessário. Não apagar histórico nem presumir retomada automática entre formatos incompatíveis.

## 8. Preparação estrutural e passagem para entrega

Se faltar evidência de leitura numa revisão, a coordenação fornece o material autorizado e registra o motivo. Uma segunda instância pode repetir apenas o eixo com retorno terminal BLOCKED sem achados, na mesma revisão e antes da validação. A nova atribuição conserva o papel, guarda a ligação com a anterior e consome os limites da tarefa e da demanda. Achados, aprovação prévia e alteração do produto impedem essa repetição.

**Decisão da F2 para AC-014, AC-015 e AC-018.** A rota completa mantém uma única fonte de progresso. A opção de produzir documentação em um segundo projeto foi descartada porque separaria o parecer da revisão implementada. No mesmo alvo autorizado, `documents` identifica os quatro artefatos SDD e o guia. O autor documental escreve nesse escopo. O leitor de requisitos e o arquiteto avaliam a mesma revisão em instâncias independentes. O primeiro verifica significado e exemplos. O segundo verifica contratos, consumidores, falhas e reversão. Os pareceres devem ser completos e a mesma documentação deve acompanhar a implementação. Divergência ou ausência impede iniciar RED.

A rota curta dispensa essa preparação. Ambas propagam decisões do alinhamento até os consumidores. A implementação pode usar frontend ou backend. A revisão por eixo usa o revisor dedicado quando disponível e conserva o fallback de pares para a rodada inteira. O modo Git transfere a revisão local e as provas ao Ship. A promoção da onda não executa efeitos no servidor. A configuração anterior continua legível, inclusive para o planejamento fora de Git. Para reverter, preserve o registro e reconcile os resultados em andamento antes de retomar na última revisão compatível.

## 9. F4 · Seleção de provas no Ship

**Proposta em construção.** Os públicos são operadores e coordenadores que abrem ou entregam demandas. Os consumidores são chamadas manuais e automações da CLI, a skill e os guias de entrega. O Ship consome o relatório de qualidade, o registro independente que aprova o digest de seu `context` e, na entrega de uma execução Git, a promoção vigente da Fábrica. Os campos `context.run_id` e `context.environment.branch` pertencem ao relatório. O relatório de planejamento com contexto inclui os campos exigidos pelo digest da política vigente, entre eles `revision`, `changes`, `documentation`, `security.checks` e `security.findings`.

| Comando | Entradas e verificações | Saídas e efeitos |
|---|---|---|
| `new (--bug <título> \| --feat <título>) [--desc <texto>] [--run <id>]` | Com ID, política vigente obrigatória na etapa de planejamento e `context.run_id` igual ao ID. A vinculação à branch futura e a promoção da entrega são inaplicáveis nessa etapa porque a issue ainda será criada. Validar antes da troca e atualização da branch default e repetir após a atualização, antes de criar a issue. | Mantém a saída normal de issue e branch. Se a revalidação falhar, segue a recuperação existente da branch original e bloqueia a criação da issue. |
| `ship <descrição> [--body-file <arquivo>] [--run <id>]` | Com ID, política vigente obrigatória na etapa de entrega, `context.run_id` igual ao ID, `context.environment.branch` aprovada igual à branch corrente completa e `verifyGitHandoff` vigente. Aplicar na primeira validação e em cada revalidação existente. | Mantém o fluxo autorizado de commit, push e PR, inclusive a retomada de PR existente e os controles de auto-merge. Bloqueia o próximo efeito quando a verificação falha. |

**Invariantes e erros.** Uma ocorrência de `--run`, com valor aceito pela validação de ID da Fábrica. A opção seleciona exclusivamente `.factory/runs/<id>/quality.json` e `.factory/runs/<id>/quality-context.json` na raiz do alvo. A seleção lê as provas sem alterar configuração, contexto, promoção ou checkpoints. Em `ship`, qualquer argumento exatamente igual a `--run` é opção, antes ou depois da descrição. Consumir o par antes de montar a descrição. `ship Ajustar --run demanda-a` e `ship --run demanda-a Ajustar` selecionam `demanda-a` e usam o título `Ajustar`. `ship "Ajustar --run demanda-a"` recebe um único argumento de descrição literal e segue o modo legado. Em `new`, `--run` é um par opção/valor e texto embutido em valores válidos de título ou descrição permanece literal. As formas `--` e `--run=` ficam fora da sintaxe do seletor. Rejeitar ID vazio, ausente, inválido ou repetido, assim como `--run` com `--quality-report` ou `--quality-context` na mesma entrega. `new` preserva seu conjunto de opções, acrescido apenas do seletor. Retornar falha com diagnóstico quando a prova estiver ausente, inválida, trocada ou obsoleta, o contexto divergir ou a promoção exigida faltar ou perder vigência. A igualdade do inventário é insuficiente para a igualdade da branch.

**Compatibilidade.** Para migrar uma chamada legada de `ship` que tinha um token isolado `--run` no texto, passar a descrição literal inteira como um único argumento. Sem a opção, conservar o comportamento legado, inclusive `ship` com caminhos explícitos para relatórios independentes e consolidações. `plan` conserva seu contrato somente leitura e sua verificação de promoção Git com `--run`. Os formatos da política de qualidade e as proteções de versão, hooks e CI permanecem vigentes.

## 10. F5 · Base preservada da fatia

**Contrato F5 v0.4 proposto para a versão que incluir a fase.** Operadores e coordenadores iniciam e retomam a fatia. Revisores técnicos e de requisitos consomem os originais por leitura local autorizada. O validador e o coordenador do piloto consomem os pareceres e as provas vinculadas à revisão. A CLI e automações existentes mantêm comandos e formatos. [Critérios AC5.1, AC5.2 e AC5.3](../spec.md#f5--preservar-a-base-da-fatia-automaticamente).

| Operação | Entradas | Saídas e efeitos |
|---|---|---|
| Início da fatia | Raiz do alvo, `runId`, escopo canônico autorizado de `tests`, `sources` e `documents` e inventário inicial. | Validar o escopo inteiro e recusar cópias órfãs preexistentes. Antes de `initialize`, exigir grafia canônica única para cada prefixo compartilhado em qualquer nível da união de `tests`, `sources` e `documents`, inclusive para diretórios ainda ausentes. Recusar um prefixo usado como arquivo e diretório. Por exemplo, com o diretório ainda ausente, `Novo/valor.test.mjs` e `novo/valor.mjs` juntos geram erro de escopo inválido em `begin`, com versão zero e zero gravações, envios ou reservas. Caminhos com grafia única continuam aceitos quando satisfazem as demais validações vigentes. Fixar `runId`, escopo e inventário na versão 1 do checkpoint existente via `initialize`. Após a gravação bem-sucedida, preservar cada original sob `.factory/runs/<runId>/base/<caminho>` antes de admitir escrita de draft ou RED. Manter o retorno existente de `begin`. A cópia fica fora do inventário e as escritas de preservação ficam no diretório da base. |
| Retomada e despacho | Escopo e `baseline.files` do checkpoint, cópias existentes, revisão e regras de reserva da fase. | Derivar o conjunto esperado e as ausências iniciais. Reutilizar cópias íntegras e conferir novamente cada despacho da fatia, após operações assíncronas e antes da reserva. Só avançar com base íntegra e com os controles vigentes da fase satisfeitos. |
| Revisão independente | Mesma revisão integrada, caminhos preservados e ausências iniciais, acesso de leitura já autorizado. | Os dois eixos recebem a instrução de ler pessoalmente base e candidata e relatar em `evidence` arquivo, detalhe verificável exclusivo da base e diferença na candidata. Para arquivo novo, informar a ausência inicial e o que foi acrescentado. A instrução inclui caminhos e ausências e deixa o conteúdo da comparação a cargo do leitor. Identidade, revisão, status e achados seguem o protocolo existente. |

**Invariantes.** Um caminho do escopo é original quando é chave própria de `baseline.files`. Sua cópia deve ter SHA-256 igual ao registrado. Ausência inicial corresponde à falta dessa chave e é indicada explicitamente, sem cópia representando a ausência. A verificação local exige identidade canônica na origem e no destino, inclusive antes da classificação de ausência. Recusa aliases de caixa e links. O acesso à base é somente leitura para revisores e fica fora do escopo de escrita dos agentes. Disponibilidade local e leitura efetiva são condições distintas. Nenhuma permissão nova decorre da instrução.

**Erros e recuperação.** Escopo inválido, caminho inseguro, falha de acesso local ou cópia exigida ausente ou divergente bloqueiam com diagnóstico da causa e do caminho aplicável, antes de nova reserva ou envio. Falha no checkpoint inicial deixa a base sem novas escritas. Falha parcial posterior conserva a versão 1, o ID e as cópias gravadas. Outro `begin` com o mesmo ID falha. `status` e `summary` continuam lendo o checkpoint inicial nesse cenário. A recuperação externa autorizada exige origem comprovada, caminho canônico e hash inicial correspondente. Preservar cópias e checkpoints, inclusive a evidência da divergência antes de restaurar. Revalidar a base antes de despachar. Excluir conteúdo de GREEN como fonte de reconstrução. Sem confirmação dos bytes, abandonar a execução e iniciar outra demanda com novo ID sobre base reconciliada. Caso somente o leitor encontre acesso insuficiente, retorna `BLOCKED` com `findings` vazio. Reconciliar a tentativa e aplicar as condições da revisão vigente antes de nova leitura.

**Compatibilidade.** Execuções legadas com cópias verificáveis podem retomar. As demais exigem recuperação para voltar a despachar. `status` e `summary` continuam consultando o histórico mesmo com a base indisponível. API genérica sem fatia, CLI, formato dos resultados, contadores, capacidade e independência de identidades continuam regidos pelas seções anteriores. Efeitos externos são inaplicáveis à F5 porque a preservação e a prova ocorrem localmente. A modalidade Git prepara apenas a passagem local ao Ship.

## 11. F7 · Tipos de demanda do Ship

**Contrato F7 v0.5 proposto.** Incremento sobre o histórico documentado até a proposta F5 v0.4, aplicável à versão do Ship que incluir F7 após aceite. Operadores, coordenadores e automações consomem a CLI. Git e GitHub consomem branches, commits, issues e PRs. Revisores e validador conferem o vínculo, a qualidade e a classificação. Hooks, CI e Release Please consomem os formatos e provas vigentes. [Critérios](../spec.md#f7--tipos-de-demanda-do-ship) · [Guia](../README.md#f7--abrir-e-entregar-por-tipo).

**Entradas.** `new (--bug <título> | --feat <título> | --type <tipo> <título>) [--desc <texto>] [--run <id>]`. Em `--type`, aceitar somente `docs`, `refactor` ou `chore` com valor exato e título no argumento seguinte. `--desc` e `--run` podem ficar antes ou depois do bloco de seleção, uma vez cada. Preservar a interpretação e o texto literal de argumentos legados, inclusive texto embutido em um valor válido. A F7 complementa a sintaxe histórica de `new` na seção 9. `ship` mantém a entrada vigente, inclusive descrição, `--body-file` e modalidades de provas. Obtém tipo e número da branch corrente, inclusive para uma branch existente. `--type` é seletor de `new`.

| Chave | Seleção em `new` | Prefixo da issue | Rótulo da issue | Prefixo da branch e tipo convencional |
|---|---|---|---|---|
| `fix` | `--bug` | `[bug]` | `bug` obrigatório | `fix` |
| `feat` | `--feat` | `[feat]` | `enhancement` obrigatório | `feat` |
| `docs` | `--type docs` | `[docs]` | `documentation` opcional | `docs` |
| `refactor` | `--type refactor` | `[refactor]` | `refactor` opcional | `refactor` |
| `chore` | `--type chore` | `[chore]` | `chore` opcional | `chore` |

**Saídas e efeitos.** `new` mantém as linhas de saída da issue e da branch, com prefixo seguido do título na issue e branch `tipo/N-slug`. A consulta de rótulo ocorre antes da criação da issue. Se encontrar o rótulo esperado, aplique-o à issue. Se a consulta bem-sucedida indicar ausência de um opcional, avise e crie a issue sem ele. A criação de rótulos fica fora da operação. `ship` mantém o preflight na primeira entrega e o fluxo vigente de commit, push, PR, edição de corpo quando aplicável e auto-merge sujeito a `quality`. O preflight para PR novo conserva a verificação dos rótulos obrigatórios nas rotas legadas. Nas rotas novas, a consulta do rótulo opcional serve à abertura da issue. A retomada aproveita os commits e o PR existentes conforme os controles vigentes.

**Texto bruto e normalização.** Nas cinco rotas, `new` valida a descrição normalizada, conserva o título bruto após o prefixo da issue e passa o mesmo texto bruto a `slugify`. Para formar os títulos do commit e do PR, `ship` normaliza apenas a descrição recebida na entrega e consome no máximo um prefixo de tipo reconhecido pela rota. Por exemplo, se a issue receber o número 42, `new --type docs "feat!: Guia"` gera `[docs] feat!: Guia` e `docs/42-feat-guia`. Nessa branch, `ship "feat!: guia"` gera o commit `docs!: guia (#42)` e o PR `docs!: guia` com `Closes #42` no corpo. O Ship não converte a caixa automaticamente. Na entrega, escreva o assunto em minúsculas para respeitar a regra `subject-case` do hook local `commit-msg`. Aqui, `!` serve apenas para exemplificar uma quebra de compatibilidade.

**Invariantes.** Usar uma fonte de tipos e resolver somente chaves próprias. Em `--bug`, `--feat`, `fix/` e `feat/`, consumir somente os prefixos convencionais iniciais `fix` e `feat`. Nas três rotas novas, consumir o prefixo convencional inicial de qualquer um dos cinco tipos. Preservar as regras vigentes de quebra para o prefixo reconhecido com `!`, a marca inicial `!:` após o consumo e `BREAKING CHANGE:`. O tipo emitido nos títulos convencionais vem da branch. `new --feat "docs:"` aceita o título literal. Em `feat/`, `ship "docs!: guia"` gera `feat: docs!: guia` no PR novo e `feat: docs!: guia (#N)` no commit novo, sem promover o `!` interno. O título convencional tem até 72 caracteres, reservando espaço para `(#N)` quando o Ship cria commit. O PR novo tem título convencional e corpo com `Closes #N` para a mesma issue. As regras existentes de validação e mescla de corpo continuam vigentes. Na branch `docs/42-atualizar-guia` da issue 42, `ship "docs: atualizar guia"` usa `docs: atualizar guia (#42)` no commit novo e `docs: atualizar guia` no PR novo, com `Closes #42` no corpo. AC7.2 rege a classificação humana e as provas exigidas pelo efeito real.

**Erros.** Recusar antes de efeitos a falta de seleção ou de valor, título ausente ou vazio após normalização, posição inválida, argumentos extras, opções desconhecidas ou duplicadas, seleções conflitantes, `--type fix`, `--type feat`, tipos desconhecidos e nomes herdados como `constructor`. Na entrega, branch não reconhecida ou descrição normalizada vazia bloqueia os efeitos de entrega. Falha na consulta de rótulo opcional é erro com diagnóstico e bloqueia a abertura antes da issue. Preserve diagnósticos e bloqueios dos rótulos obrigatórios, provas, origem, base, versão e vínculo. Falha parcial segue as compensações existentes. Se a branch falhar após a criação da issue, preservar o diagnóstico sobre o resultado da tentativa de fechamento. Se o push falhar, preservar o commit local e reconciliar a tentativa antes de retomar.

**Resultado da criação da issue.** Uma falha confirmada sem criação permite repetir após corrigir a causa e conferir a ausência. Erro ou resposta ausente ou inválida após enviar a solicitação pode deixar a criação sem confirmação, inclusive se a branch local tiver sido restaurada. Antes de repetir, confira no repositório autorizado título, autor, horário, corpo, número, estado e branch correspondente, quando houver. Repita somente após confirmar a ausência da issue. Se ela existir, reconcilie a entrega em modo assistido com o mesmo número e vínculo e reutilize a branch correspondente quando existir. Se a situação continuar incerta, pare. A reconciliação é manual.

**Compatibilidade.** Comandos legados, `plan` somente leitura, seleção `--run` e caminhos explícitos de qualidade mantêm seus contratos. A revalidação, a retomada e a política de versão usam os mesmos controles. Migração de dados é inaplicável porque formatos de configuração, qualidade e checkpoints permanecem os mesmos. A versão anterior aceita as rotas legadas. Para branches dos novos tipos, a [volta assistida](../plan.md#f7--arquitetura-dos-tipos-do-ship) preserva os registros e a entrega sob os controles vigentes.

## 12. F8 · Resultado do deploy

Contrato de produto v0.6 da issue #16, consolidado sobre v0.5. Operadores e automações de entrega consomem o código de saída e a linha final de `deploy`. Após identificar a raiz Git, cada término normal ou falha controlada emite exatamente uma linha final com o prefixo literal `DEPLOY ` e um objeto JSON compacto de nove campos obrigatórios. Usar stdout para 0 e stderr para 1. Fora de raiz Git permanece o diagnóstico de inicialização anterior, sem exigência de resumo.

**Entradas e efeitos.** Manter argumentos e configuração existentes. Antes de qualquer efeito capturar revisão, comandos e configuração anterior, incluindo `versionCheckUrl`, `versionCheckUnit` (padrão `.` com URL), versão validada e `versionCheckTimeoutMs`. Após pull revalidar fontes e configuração da candidata. Sem URL naquela etapa não inferir unidade. Preservar controles de parada, backup, atualização, build e início do serviço.

**Alvo fixo (Q23 A).** Build e start não podem redefinir `expected`. Após essas etapas, antes de sondar a candidata para confirmação, revalidar as fontes da unidade e comparar a versão com o alvo fixado após o pull. Se a versão mudar, mesmo com manifesto e `package.json` coerentes entre si, encerrar a etapa com `FAILED` e causa `VERSION_SOURCE`. Preservar o alvo original e `observed` igual a `null` sem sondagem. Aplicar a regra de retorno conforme a tentativa de parada.

| status | Saída | recovery | Condição e ação |
|---|---|---|---|
| `CONFIRMED` | 0 | `NOT_REQUIRED` | HTTP 2xx com versão exata da unidade pós-pull. Acompanhar o serviço. |
| `UNVERIFIED` | 0 | `NOT_REQUIRED` | Atualização concluída sem URL. Saúde desconhecida, verificar manualmente se houver serviço. |
| `BLOCKED` | 1 | `NOT_ATTEMPTED` | Pré-condição negada antes da fase de alterações. Corrigir o impedimento. |
| `FAILED` | 1 | `NOT_ATTEMPTED` | Falha de execução sem tentativa de parada. Verificar o estado manualmente. |
| `FAILED` | 1 | `CONFIRMED` | Retorno comprovado. Manter a anterior e investigar antes de repetir. |
| `FAILED` | 1 | `PENDING` | Retorno sem comprovação. Suspender promoção e abrir incidente. |

**Invariantes.** Desde a primeira tentativa de parada, mesmo parcial, a falha exige aguardar um único retorno. Após qualquer tentativa de start novo, mesmo parcial, reconfirmar quiescência antes do reset. Preservar a alternativa de parada anterior. Se esta funcionar, manter o diagnóstico da parada falha e exigir a mesma confirmação. Sem quiescência, parar antes do reset. Só confirmar após quiescência, reset da revisão anterior, build aplicável, start e HTTP 2xx com versão exata usando os dados anteriores capturados. Comando necessário ausente, erro impeditivo ou sinal anterior ausente, inválido ou divergente deixam o retorno pendente. Preservar o erro original e a saída 1. Nunca inferir restauração de dados.

- `expected` é a versão validada da unidade pós-pull quando resolvida, inclusive em falha posterior. Antes da resolução vale `null`. `recoveryExpected` só informa a versão anterior resolvida com sinal configurado e tentativa de retorno, senão `null`.
- `observed` e `recoveryObserved` guardam separadamente a última SemVer estrita extraída pelo extrator existente de corpo HTTP 2xx em cada etapa, ou `null` se nenhuma. Os quatro campos de versão usam strings sem `v` ou `null`. Divergência não identifica versão ativa saudável. Cada etapa tem janela independente de até 20 tentativas com o timeout daquela configuração e até 19 intervalos de 100 ms. Encerrar na primeira confirmação.
- `durationMs` é o tempo total numérico em milissegundos por relógio monotônico até o resultado, inclusive recuperação. Os tempos de sondagem do [ensaio](../plan.md#f8--arquitetura-da-recuperação) são externos.
- `cause` é categoria curta estável da falha original ou bloqueio, `null` nas duas saídas 0. `action` é orientação curta em português. Excluir dados privados, URL, unidade, corpo, erro bruto, texto de exceção, comando e caminho. Manter mensagens legadas compatíveis sem anunciar restauração pelo start. Restringir acesso a diagnósticos e logs de subprocessos, fora da garantia do resumo. Demais rotas inalteradas.

**Exemplos ilustrativos** de êxito, divergência com retorno confirmado e divergência com retorno sem resposta, respectivamente.

```text
DEPLOY {"status":"CONFIRMED","expected":"1.1.0","observed":"1.1.0","cause":null,"durationMs":820,"recovery":"NOT_REQUIRED","recoveryExpected":null,"recoveryObserved":null,"action":"Acompanhe o serviço."}
DEPLOY {"status":"FAILED","expected":"1.1.0","observed":"9.9.9","cause":"VERSION_MISMATCH","durationMs":3510,"recovery":"CONFIRMED","recoveryExpected":"1.0.0","recoveryObserved":"1.0.0","action":"Mantenha a versão anterior e investigue a falha antes de tentar novamente."}
DEPLOY {"status":"FAILED","expected":"1.1.0","observed":"9.9.9","cause":"VERSION_MISMATCH","durationMs":20500,"recovery":"PENDING","recoveryExpected":"1.0.0","recoveryObserved":null,"action":"Suspenda a promoção e abra incidente."}
```

## 13. F9 · Balanço local v1

`balance({from, to, records})` em `core/summary.mjs` é pura. `fabrica balance ENTRADA.json` lê um único JSON local uma vez antes de abrir qualquer execução e imprime o resultado. Falha encerra com código 1 e mensagem genérica. Sem acesso a checkpoints, persistência ou telemetria.

Cada item de `summary.metrics.rework` deve ser um objeto JSON. Arrays e itens nulos são inválidos. Quando presentes e não nulos, `taskId`, `reentryId` e `reason` devem ser strings. Qualquer tipo incorreto invalida a entrada, mesmo após um item parcial. Se algum desses campos faltar, for nulo, vazio ou apenas espaços, a contagem fica desconhecida (`null`) após validar toda a lista. Uma lista vazia conta como zero.

A janela fechada exige instantes ordenados em ISO 8601 com segundos, milissegundos opcionais e fuso Z ou ±hh:mm. Cada item da lista não vazia exige `kind` (real ou drill) e aliases públicos `target`, `source`, `observer` e `summary.runId` conforme `^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$`. Datas de entrega e execução podem anteceder a janela e vão até `to`. Contagens fornecidas exigem inteiros seguros não negativos. Ver [apuração e campos opcionais](../README.md#f9--balanço-de-ciclos).

A saída `{from,to,real,drills,coverage}` conserva a primeira ocorrência de cada par exato de alvo e ID. Projeções iguais contam uma vez. Divergências de atribuição, período, medida ou tipo invalidam a entrada. Cada linha expõe somente os quatro aliases com `runId` no nível da linha e as medidas `deliveryMs`, `localMs`, `interventions`, `rework`, `defects` e `recoveryMs`. Para cada medida, `coverage` conta apenas ciclos reais em `observed` (inclui zero), `unknown` (null), `na` (NA) e `pending` (PENDING).
