# Retomar e recuperar

[Início](../README.md) · [Instalação](installation.md) · [Referência da CLI](cli.md) · [Governança](governance.md)

## Antes de escolher a CLI

Identifique a raiz, o ID e a presença de `impact` no plano aceito. Confira a origem da cópia e execute `node bin/factory.mjs --version` na pasta dessa distribuição. Para responder, retomar, reenviar ou promover, use o caminho explícito da [distribuição compatível](#escolher-a-distribuição-para-retomar). Se não puder comprovar a compatibilidade, pare antes de operar a demanda.

A 0.12.0 recusa o plano com mapa na abertura. Uma chamada direta antiga pode, porém, aceitar um checkpoint da regra 2 e ignorar o mapa. Preserve o campo, o estado e as provas. Nunca use duas distribuições sobre a mesma demanda.

## Retomar pelo ID na regra 2

Use a pasta original e o `runId` do plano. Consulte `node bin/factory.mjs report "ALVO" ID` e confira geração, pendências e próxima ação. `node bin/factory.mjs resume "ALVO" ID` preserva o checkpoint em `manual`, mas pode sincronizar o acompanhamento. Nos demais modos pode retomar efeitos autorizados. Confira a [matriz da CLI](cli.md) antes de continuar.

| Situação | Próximo passo |
|---|---|
| `RUN_NOT_FOUND` ou `OPENING_ABANDONED` sem checkpoint | Confira o ID e o alvo. Para solicitar a abertura, repita `run` com o plano original. O núcleo só assume uma trava íntegra da mesma raiz, ID, host e geração zero, com titular comprovadamente inativo e sem pendências ou publicação inconclusiva. |
| `OPENING` ou posse incerta | Aguarde o titular e consulte novamente. Em `RECOVERY_REQUIRED`, preserve a trava, as reservas de abertura (`.opening-*`) e as evidências. Se dois processos tentarem recuperar a mesma abertura, confira o resultado do vencedor antes de repetir o comando. Idade e silêncio não provam abandono. |
| Checkpoint publicado e cópia da base incompleta | A geração publicada prevalece. Suspenda os envios. Restaure apenas com autorização e originais comprovados pelo inventário inicial. Se faltarem, preserve o ID antigo e replaneje sobre a base reconciliada. |
| Ctrl+C, queda ou resposta perdida | A sessão externa pode continuar. Reconcilie a mesma intenção com `resume`. A atividade confirmada não tem prazo total. Após 120 s contínuos de incerteza com pendências, `waiting_execution` conserva a vaga. Não reenvie por lista vazia ou silêncio. |
| Transferência de promoção interrompida | Confira autorização original, lote, revisão, origem e destino. Somente o responsável usa `wave resume ALVO ID` explicitamente para concluir ou desfazer a transferência. |

## Recuperar o acompanhamento

Volte à sessão de origem no Paseo, com o mesmo host, workspace e pasta da demanda. Na distribuição usada para a execução, substitua `ALVO` e `ID` e comece pelas leituras.

```sh
node bin/factory.mjs track "ALVO" ID history
node bin/factory.mjs track "ALVO" ID check
```

O histórico pode ser lido localmente. `check` verifica o registro e a visibilidade no workspace. Mesmo com o registro válido, `MONITOR_PENDING` indica que a leitura do plugin ativo ainda precisa de confirmação. A conferência não publica no Progress nem grava recibo de leitura. Em `REGISTRATION_CHANGED`, releia a geração e confira a edição antes de prosseguir.

| Sinal | Como recuperar |
|---|---|
| `PROGRESS_ORIGIN` ou `PROGRESS_CONFLICT` | Confira sessão, pasta de origem do painel, workspace, edição e reserva. Em coordenação externa, preserve a origem mesmo quando o alvo é outro. Não assuma o painel de outra sessão. |
| `PROGRESS_UNCONFIRMED` | Confira o efeito no painel. Marcador ausente, repetido ou truncado pode impedir a reconciliação. Preserve a intenção e esclareça a divergência antes de reenviar um entregável ou encerrar. |
| `PROGRESS_BLOCKED` | Resolva os bloqueios e confira compromissos ainda abertos com os respectivos responsáveis. |
| Veto vigente | Consulte o motivo na demanda. Confira os limites e as autorizações na origem. Não repita o despacho enquanto persistir o impedimento. Uma tarefa com dependências satisfeitas ainda pode estar impedida pela política da demanda. |
| `PROGRESS_STALE`, `PROGRESS_UNAVAILABLE` ou `PROGRESS_INVALID` | Releia a geração, confira a disponibilidade do Progress na origem e valide o vínculo e os artefatos enviados. |
| Entregável enviado durante indisponibilidade | Se o vínculo da origem e o pedido de reserva com marcador já foram registrados, a referência pode aguardar no diário da demanda. Mantenha o arquivo no caminho original. Retome com `track ALVO ID sync` na mesma sessão e confira o ticket. A publicação exige validar a reserva e a origem novamente. |
| `VISIBILITY_LOST` ou `EDITION_UNKNOWN` | Confira o workspace autorizado, o projeto e a edição. Preserve o histórico se a pasta mudou. |
| `MONITOR_STALE` ou `MONITOR_UNAVAILABLE` | Confira a geração lida e [reconcilie o Monitor](#reconciliar-o-monitor) no mesmo host. O Progress pode já estar confirmado. |

Depois da correção, execute `node bin/factory.mjs track "ALVO" ID sync`. Se precisar apresentar os entregáveis, use o [arquivo de artefatos](cli.md#sincronizar-o-acompanhamento). Compare `tracking.progress` e `tracking.monitor` com a geração atual. Só `tracking.complete: true` confirma os dois canais para o mesmo estado. Repita a sincronização quando necessário, sem repetir a mutação que já foi registrada.

Preserve `progress.json` e `monitor-receipt.json` em `.factory/runs/<id>/`. O primeiro guarda o vínculo, intenções e confirmações do Progress. O segundo registra até onde a CLI confirmou a leitura do Monitor. Mantenha esses arquivos privados e sem edições manuais.

## Recuperar a análise local

| Sinal | Como prosseguir |
|---|---|
| `IMPACT_STALE` antes de abrir | Refaça o mapa no recorte autorizado. Compare os consumidores antigos e novos, reconfirme as decisões afetadas e faça a prévia de uma nova cópia do plano com o comprovante atualizado. |
| `IMPACT_STALE` em demanda aberta | Preserve o plano e confira as decisões vinculadas. Uma mudança material exige plano sucessor. Não force o reenvio. |
| `IMPACT_NOT_AVAILABLE` | A demanda foi aberta sem mapa. Siga o fluxo original, sem inserir um comprovante no checkpoint. |
| `WORKTREE_BASE_MISMATCH` na comparação | Suspenda o uso do resultado e confira a base e a posse da árvore global. Após promoção, compare na raiz original com o recibo confirmado. |
| `MEMORY_UNAUTHORIZED`, `MEMORY_UNAVAILABLE` ou `MEMORY_STALE` | Suspenda o uso da memória afetada. Consulte diretamente fontes permitidas. Confira identidade, autorização, vigência e revogações em canal independente. Corrija a fonte e o manifesto quando necessário e reconstrua somente com autorização atual. |
| `MEMORY_BUSY` ou conteúdo desconhecido na pasta do índice | Preserve arquivos e travas. Confirme a titularidade e a ausência de escritor antes de recuperar. Releia o estado antes de repetir. Nunca apague uma trava por idade ou sobrescreva uma demanda antiga. |

Em [memória local](cli.md#v013-analise-local), `memory remove` retira o ID apenas da geração atual. Para impedir o retorno após reconstrução, retire a autorização no manifesto e conserve o histórico de substituições. Revogar uma sucessora não reativa a decisão anterior. Perder o índice preserva as pendências materiais e o plano congelado.

## Recuperar uma onda da política 3

Consulte `wave status ALVO ID`. Uma tentativa incerta ocupa vaga. Use `wave resume ALVO ID` para procurar a correlação original e conferir o diário sem reservar sessões. Esse comando manual pode aplicar arquivos, integrar ou retomar uma transferência já autorizada. Para apenas ler, use `wave status`. Após falta de espaço, libere espaço fora dos materiais da execução e repita a retomada. Se o destino reaparecer, preserve a versão encontrada, a cópia e os dados preparados. Mesmo conteúdo não comprova a identidade de uma criação. Não apague travas, arquivos ignorados ou workspaces pendentes.

Em caso de ausência comprovada, use `retry-absent ALVO ID ATRIBUIÇÃO`. Para corrigir uma fase elegível, use `request ALVO ID RED FATIA MOTIVO` ou `request ALVO ID GREEN FATIA MOTIVO`. Uma correção autorizada invalida provas dependentes e pareceres globais. Confira a nova revisão e as vagas antes de avançar. Uma edição externa divergente exige reconciliação e não autoriza uma correção automática.

### Correção seletiva na regra 2

Confira `reason`, `owner` e a referência de evidência em privado. O diagnóstico orienta a decisão. Para agir automaticamente, inclusive após queda durante uma correção, é preciso `recover`, prova atual, vínculo e orçamento para toda a sequência. `advance` pausa antes de repetir ou corrigir. Ambiguidade, contradição ou mudança de escopo exige reconciliação ou replanejamento.

- Se o comportamento falhou, preserve o RED aprovado e corrija GREEN. Só um teste comprovadamente inválido permite voltar a RED. Resolva as intenções e o diário da onda, preserve a versão falha e confira a base anterior à tentativa. Uma edição externa impede a restauração automática. Renove o aceite independente apenas da fatia afetada antes de retomar GREEN.
- Após integração, se A falhou, preserve B independente com provas válidas e revalide os consumidores de A em ordem de dependência. Renove integração, ambos os pareceres e validação na revisão final.
- Cada reserva durável consome saldo, inclusive após ausência ou veto posterior. Confira separadamente os limites de três tentativas por atribuição, três reentradas por tarefa, três tentativas de integração por onda e duas rodadas de revisão por padrão. Retomar não zera contadores.

## Localizar o run e a atribuição

Abra a CLI da distribuição compatível. Use a raiz original do projeto e o ID exato usado em `begin` ou extraído do plano por `run`. Consulte `summary` para uma visão local e `status` em privado para localizar o `assignmentId` registrado. No legado, consulte também `handoff.nextAction`, `current.status` e `handoff.jobs`. No roteado, a projeção confirmada mostra os estados das etapas. Os detalhes privados ficam em `status`. Mantenha o alvo original, `.factory/runs/` com checkpoints, histórico e cópias do código sob acesso restrito e fora do Git. [Contrato da CLI roteada](../contracts/interface-contract.md#v090-t15-contrato)

Para coletar, passe a raiz e o ID originais, seguidos do `assignmentId` exato, a `collect`. Esse ID é o da atribuição registrada pela Fábrica. Guarde em privado os identificadores, os resultados e os detalhes de conexão. A coleta roteada também serve para uma atribuição terminal e verifica o vínculo da execução.

### Identidade

No roteado, restabeleça primeiro a conexão com a autoridade original e confira adaptador, host, workspace, raiz e classe de dados da intenção registrada. Use o ambiente confiável da operação, com `FABRICA_ROUTING_HOST_ID` e `FABRICA_ROUTING_DATA_CLASS` válidos, e a conexão Paseo original, vinculada ao `PASEO_HOME` autorizado. A CLI usa os vínculos e a prova oficiais. Uma sessão com nome parecido ou uma configuração fornecida pelo projeto é informação insuficiente para recuperar a autoridade. [Contrato de identidade](../contracts/interface-contract.md#v090-execution-identity)

<a id="resposta-incerta"></a>

## Decidir pela evidência disponível

| Estado | Ação |
| --- | --- |
| `active` ou pendência legada com atribuição | Acompanhe ou colete pelo ID registrado. Preserve a reserva enquanto a execução estiver ativa ou o retorno estiver pendente. |
| `uncertain` no roteado | A intenção está reservada em `intent` ou `unknown`. Suspenda novo envio para a etapa e reconcilie o ID original pela via autorizada. Sessão fora da listagem, timeout, busca vazia, ambiguidade e refutação isolada são insuficientes para comprovar ausência. |
| `absent` no roteado | Confirme a ausência com `collect` pelo ID original. A prova vem de uma desistência local registrada antes de invocar ou de uma prova definitiva do adaptador pela autoridade original. Paseo v1 carece dessa prova remota. O encerramento da chamada local, por si só, mantém a situação incerta. |
| `completed`, `failed` ou `invalid` no roteado | Confira a prova e a revisão vigentes. `completed` descreve o job. `failed` pode permitir correção pela entrada explícita da etapa se suas guardas a autorizarem. Em `invalid`, preserve o histórico e bloqueie o avanço baseado na prova inválida. |
| `unconfirmed` no roteado | Preserve a geração encontrada e restabeleça a leitura e sua confirmação na distribuição compatível antes de decidir. |

Após um erro de envio, inclusive de modo, ou perda de resposta depois de invocar o início, preserve a reserva e colete a mesma tentativa. A coleta reconfirma a autoridade original após observar uma sessão vinculada ou uma contradição verificável. Uma contradição na lista de workspaces tem confirmação própria de origem. Se a origem ficar inconclusiva, a reserva e a prova histórica são preservadas. Uma sessão `closed` exige vínculo inequívoco, histórico suficiente e envelope final válido, sem erro, cancelamento ou permissão pendente. [Resolução e coleta](../contracts/interface-contract.md#v090-resolucao-workspace) · [Estados e evidências](../contracts/interface-contract.md#v090-observacao-ac04)

Se a ausência da última tentativa da etapa estiver comprovada e a coordenação autorizar novo envio, use `retry-absent` com a raiz, o ID do run e o mesmo ID de atribuição. Esse comando pode enviar trabalho. A CLI revalida a cadeia, a revisão, a escolha original, a política vigente e os limites de fase, custo, capacidade e tentativas. A tentativa seguinte recebe novo ID e conserva o histórico. Cada nova intenção conta no limite do run. A retomada de uma correção conserva o motivo já gravado. Para uma ausência histórica de um ID anterior, use a coleta para consulta. [Contrato de ausência e retomada](../contracts/interface-contract.md#v090-routing-recovery)

| Diagnóstico | Ação |
| --- | --- |
| `ROUTING_DISPATCH_BLOCKED`, `ROUTING_CONTEXT_INVALID`, `ADAPTER_UNAVAILABLE` ou `ROUTING_IDENTITY_UNVERIFIED` | Confira as duas variáveis do ambiente, a instalação do adaptador e os vínculos originais. Se a conexão ou a autoridade continuarem incertas, mantenha a etapa suspensa. |
| `ROUTING_START_UNCONFIRMED` ou `ROUTING_COLLECTION_INCONCLUSIVE` | Preserve os efeitos já gravados. Releia `status` e, quando a conexão e a evidência permitirem, colete pelo mesmo ID. Se a coleta indicar `invalid`, preserve a primeira resposta e o bloqueio da prova. |
| `ROUTING_CHECKPOINT_INVALID` ou `ROUTING_RESERVATION_CONFLICT` | Preserve o checkpoint e a geração vencedora, inclusive uma gravação já visível. Restabeleça a leitura no runtime compatível. Evite repetir o envio após uma falha de confirmação. |
| `ROUTING_REQUEST_INVALID`, `ROUTING_STAGE_RESERVED` ou `ROUTING_EXECUTION_ATTEMPT_INVALID` | Confira a sintaxe, o ID exato e a última tentativa. Mantenha a reserva quando faltar prova ou quando a sequência gravada estiver incoerente. Preserve os contadores e marcadores originais. |
| `ROUTING_STALE`, `ROUTING_LIVE_VETO` ou `ROUTING_DISPATCH_LIMIT` | Confira revisão, provas, seleção, autorização e limites antes de prosseguir. Quando for preciso mudar a base ou a autorização congelada, reconcilie a origem e revalide o trabalho em um novo run autorizado. |

Leia o código de saída, o campo `error` do envelope roteado e stderr. Uma recusa antes da admissão sai com código 1 e diagnóstico em stderr. Após a admissão, preserve os efeitos registrados mesmo se a releitura falhar. Em revisão, `ROUTING_CHECKPOINT_INVALID` autenticado pode aparecer em stderr quando outro veto ocupa o campo de erro e não é repetido se já aparece no envelope. Uma coleta com `absent` e saída 0 confirma a prova de ausência. [Precedência e saídas](../contracts/interface-contract.md#v090-ac14-7-contrato)

No legado, trate `BLOCKED` com o responsável, confira a revisão e renove provas afetadas em `STALE`, e confirme a revisão e o modo de entrega em `APPROVED` antes da promoção. Em `PENDING`, trate a atribuição existente pelo seu ID antes de qualquer novo envio. Histórico importado fica disponível para leitura e reconciliação. [Compatibilidade](../contracts/interface-contract.md#v090-compatibilidade)

<a id="recoleta"></a>

### Recoleta de uma atribuição

Uma recoleta usa o `assignmentId` e a conexão autorizada da sessão original, mesmo para um job terminal. Timeout ou falha transitória de leitura pode retornar `ROUTING_COLLECTION_INCONCLUSIVE` sem retirar a prova anterior. Restabeleça a leitura ou a conexão e repita `collect` para o mesmo ID quando houver evidência suficiente. Para aceitar a prova, a coleta confere o vínculo, a resposta, a revisão, o inventário e o delta. Alterações legítimas após o resultado podem impedir sua reconfirmação. [Contrato de identidade](../contracts/interface-contract.md#v090-execution-identity)

<a id="conflito"></a>

### Conflito de evidências

Uma listagem ambígua ou ilegível mantém a coleta inconclusiva. Uma contradição verificável ou uma duplicata completa confirmada pela autoridade original pode invalidar o vínculo. Se duas coletas confirmarem respostas terminais diferentes para a mesma intenção e ID, preserve a primeira resposta. O vínculo conflitante deixa de sustentar aceite ou validação. [Contrato de coleta](../contracts/interface-contract.md#v090-e-transicao)

<a id="geracao"></a>

### Confirmação da geração

Mesmo quando a recoleta confirma a mesma resposta e dispensa gravação, a confirmação vale para a geração lida ao final. Se uma coleta concorrente invalidar a prova, a anterior pode ficar inconclusiva. Preserve o checkpoint e repita a leitura ou a coleta da mesma tentativa quando as condições de leitura e vínculo forem restabelecidas. [Contrato de confirmação](../contracts/interface-contract.md#v090-e-geracao-confirmacao)

<a id="transicao"></a>

### Estado após a reconciliação

Uma refutação confirmada pode levar uma tentativa ativa a `unknown`, com reserva, ou invalidar a prova de uma tentativa terminal, preservando o resultado histórico. Se o checkpoint vencedor já registrar conflito definitivo para a mesma execução, a coleta mantém o job `invalid` e a primeira resposta. Use a visão confirmada antes de decidir se a etapa pode avançar. [Contrato da reconciliação](../contracts/interface-contract.md#v090-e-transicao)

<a id="persistencia"></a>

### Falha de persistência

`ROUTING_RESERVATION_CONFLICT` também pode indicar falha de leitura ou gravação. Uma geração pode ficar visível antes de uma falha de sincronização. Preserve o estado visível e a reserva, restabeleça a leitura na distribuição compatível e, quando cabível, recolha pela conexão e pelo ID originais.

<a id="colisao"></a>

### Colisão de gravação

Em disputa entre coletores, o núcleo reavalia a evidência original sobre a geração vencedora. Se a disputa continuar ou a confirmação falhar, a chamada devolve `ROUTING_RESERVATION_CONFLICT`. Preserve a geração vencedora, inclusive qualquer gravação já visível, e confira `status` antes de nova coleta. [Contrato da disputa](../contracts/interface-contract.md#v090-e-transicao)

### Checkpoint

Em `ROUTING_CHECKPOINT_INVALID`, preserve os arquivos e verifique a leitura na [distribuição compatível](#compatibilidade). Após uma falha de confirmação, apenas outra chamada pode aproveitar um marcador ou uma ausência que ficou visível. Na via de ausência, a retomada exige a última intenção, base vigente, prova vinculada e sequência válida. Preserve contadores e marcadores quando a guarda recusar. [Precedência e confirmação](../contracts/interface-contract.md#v090-ac14-7-contrato)

<a id="historico"></a>

### Histórico de tentativas

Para ler a ausência de um ID anterior, use `collect` pelo próprio ID. A leitura verifica o trecho da cadeia que sustenta a prova e a exclusividade da atribuição, correlação e identidade da execução no checkpoint. Um vínculo conflitante invalida o uso da prova, mesmo que apareça em registro posterior. Em ambiguidade, preserve o histórico e a reserva. Retome somente pela última intenção com ausência comprovada. [Contrato de leitura histórica](../contracts/interface-contract.md#v090-t14-admissibilidade-contrato)

<details>
<summary><strong>Recuperar uma base ausente ou divergente</strong></summary>

O `begin` registra o inventário e preserva os originais do escopo antes da primeira escrita. Se a cópia falhar após o primeiro checkpoint, consulte o mesmo ID. A CLI recusa outro `begin` com esse ID. A retomada aceita cópias íntegras de execuções anteriores que correspondam a `baseline.files`.

Se faltar um original ou o hash divergir, preserve as evidências e reconcilie as atribuições. Com autorização, restaure no caminho canônico apenas bytes de origem comprovada com o SHA-256 inicial. Se os originais forem irrecuperáveis, abandone a tentativa e abra outra demanda sobre a base reconciliada. [Contrato de preservação da base](../contracts/interface-contract.md#10-f5--base-preservada-da-fatia)

</details>

<a id="compatibilidade"></a>

## Implantação e recuperação

Comece pela [escolha da distribuição compatível](#escolher-a-distribuição-para-retomar) com o estado preservado.

Suspenda novos envios e a promoção antes da troca de distribuição. Preserve o pacote aprovado, o hash de referência, a instalação compatível, `.factory-install`, os backups, a configuração pessoal e o estado original dos projetos. Faça cópias verificáveis e guarde-as fora dos destinos de instalação. Para desfazer a instalação, siga o [procedimento de reversão](installation.md#desfazer).

### Retornar ao formato anterior do projeto

**Antes de voltar à 0.16.0**, verifique se algum proprietário confirmou uma autorização na tela. Enquanto houver registros com `owner: true` na área privada de concessões, mantenha uma distribuição que os reconheça. A 0.16.0 recusa esses registros com `PROJECT_GRANT_INVALID`, inclusive se a autorização venceu, foi revogada ou o rascunho foi descartado. A conversão abaixo só trata o documento de configuração. Não apague nem edite o histórico de concessões. Se a versão antiga já estiver instalada e recusar a leitura, reinstale a distribuição compatível com esses registros.

Escolhas entre destinos pessoais podem continuar no documento v1. O primeiro cadastro local cria o documento v2. Retirar a última linha local ainda preserva o formato e o histórico estendidos. Antes de instalar uma versão antiga, confira todos os projetos e suas árvores vinculadas, inclusive as demandas encerradas que precisam continuar legíveis pelo Monitor. Preserve o perfil privado completo e os checkpoints originais.

1. Na versão que lê os dois formatos, suspenda novas demandas e reconcilie as abertas. Em um terminal local interativo, execute `node bin/factory.mjs config downgrade ALVO`. Com `PROJECT_DOWNGRADE_BLOCKED`, mantenha a distribuição compatível. Uma demanda com roteamento congelado v4 pode impedir o retorno mesmo depois de encerrada. Preserve o histórico.
2. Confira **Antes**, **Depois**, alertas e impactos. O assistente propõe o conjunto mais recente de exceções sem destinos locais ou o padrão herdado se não houver tal conjunto. Isso pode mudar outros ajustes. Cancele se a proposta não for adequada. Só digite `CONVERTER` depois de conferir o escopo. A conversão arquiva o documento anterior na área privada e grava o formato v1, com histórico compatível. Confira o resultado por `config read`.
3. Se a distribuição anterior puder ler todo o acervo, siga a [reversão da instalação](installation.md#desfazer). Preserve a cópia arquivada. A conversão do documento não troca o pacote do editor, os arquivos do Monitor nem a chave global de plugins.
4. Para retomar o formato estendido, reinstale a versão compatível e execute `node bin/factory.mjs config recover ALVO`. O assistente exige a mesma pasta e vínculo, a revisão imediatamente posterior à conversão e concessões válidas. Revise o conteúdo e confirme com `RECUPERAR`. Em conflito, preserve os dois estados e reconcilie as mudanças antes de qualquer nova tentativa.

### Retomar uma reversão interrompida

1. Na distribuição de origem, use `node install.mjs --dest "../fabrica-local" --check` para o destino do [exemplo](installation.md). Examine `drift` antes de reinstalar. Preserve edições locais, `.factory-install/manifest.json`, `.factory-install/backups/` e as cópias do Monitor. Não tente completar transações a partir de `.omp`.
2. Se o manifesto indicar `rolling-back`, apure a interrupção. Confira destino, originais, integridade de cada backup e ausência de redirecionamentos. Com a causa resolvida, retome `node install.mjs --dest "../fabrica-local" --rollback` pela mesma origem até `rolled-back`. Pare diante de conflito de identidade ou backup inválido.
3. Compare `restored` com os originais, `removed` com os arquivos criados pela instalação e `preserved` com as alterações mantidas. Examine divergências mesmo com `ok: true`. Preserve as cópias em uso. A operação de arquivos não seleciona uma versão anterior do plugin.

### Reconciliar o Monitor

Se `monitor.probe` falhar, confira os arquivos com `--check` a partir da mesma distribuição, inclusive o cliente RPC e o leitor gerados. Compare a revisão instalada com a revisão em execução. Após resolver acesso, origem e consentimentos, repita a [instalação gerida](installation.md#decidir-sobre-o-monitor-no-host) e confira `empty` ou `read`.

Após uma resposta perdida, confira o efeito antes de repetir. No mesmo host local e perfil, compare o inventário `paseo plugin ls --json` com a consulta individual `paseo plugin ls fabrica-monitor --json`. Para um registro existente, procure uma única entrada correspondente em cada resposta. Confira estado, preferência individual, origem de diretório, recibo do host em `.factory-install/monitor/receipts/` e versão e bytes da cópia por revisão. Na CLI 0.22.4, `path` e a identidade de instalação devem indicar a mesma pasta.

- Se a consulta individual divergir, preserve o registro mesmo que inventário e recibo concordem. Não altere, atualize, desative nem remova a cópia. Resolva a divergência com o responsável pelo host. O instalador reconfirma a posse imediatamente antes de cada alteração.
- Em troca interrompida, só restaure uma revisão própria íntegra com preferência anterior comprovada. Sem prova, deixe a integração pendente. No `--rollback`, a adesão à reversão do registro permite restaurar a anterior própria ou retirar o registro novo. A recusa mantém registro e cópias. A chave global pode continuar ligada. Confira os outros plugins sem alterar preferências de terceiros.
- Se o processo estiver ativo e o painel ausente, confira o host e as versões. No Android, verifique **Configurações > Plugins > Permitir neste dispositivo**. Respeite a recusa local. Após reconectar, confirme a primeira leitura v1 no cliente afetado. Em caso de acesso negado, reabra apenas um workspace autorizado. Use o [relatório local](cli.md) enquanto a integração estiver pendente.

### Ensaiar o retorno à 0.8.0

Em Windows ou Ubuntu, use pacotes verificados em área isolada e com alvo sintético. Compare uma cópia aprovada da 0.8.0 e a distribuição a verificar. Restrinja o ensaio à instalação e aos comandos locais de abertura e leitura. Confira antes o [ensaio roteado local](cli.md#ensaio-local-t16).

1. Confira o SHA-256 do pacote 0.8.0 contra o registro aprovado antes de extrair. Extraia a 0.8.0 e a distribuição a verificar em raízes distintas. Prepare destinos vazios separados das origens, do perfil e dos alvos. Preserve a referência da distribuição a verificar e leia sua versão na origem com `node bin/factory.mjs --version`.
2. Instale a 0.8.0 em um destino de ensaio seguindo os [comandos de instalação](installation.md#manter-uma-cópia-separada). Confira `--check` pela origem 0.8.0 e exija `0.8.0` em `--version` no destino antes de abrir um run sintético legado com `begin` e o plano `options` do pacote. Registre a leitura privada de `status` e o `summary` para o ID desse plano. Guarde cópias do estado e da instalação. Mantenha a raiz do alvo sintético no mesmo lugar para as leituras seguintes.
3. No destino de ensaio, faça uma edição sintética em um arquivo gerenciado presente nos dois pacotes, como `README.md`. Registre seu hash e confira que o `--check` da 0.8.0 sinaliza a edição. Atualize esse destino com o instalador da distribuição a verificar. Confira o backup da edição pelo caminho em `backups` e compare seus bytes com a cópia preservada. Confira `--check` pela origem da distribuição a verificar e compare a versão do destino com a lida nessa origem. Leia o mesmo run legado na distribuição a verificar e confira o ID e o estado registrados. Se abrir o exemplo roteado, use outro alvo e o [perfil descartável](installation.md#proteger-o-perfil-e-a-configuração).
4. Para retornar, execute a sequência abaixo a partir da raiz extraída da 0.8.0. Use uma pasta nova ao lado dessa raiz e confirme que o nome está livre antes de criá-la. Rode uma linha por vez e interrompa ao primeiro erro.

```sh
mkdir "../fabrica-retorno-080"
node install.mjs --dest "../fabrica-retorno-080"
node install.mjs --dest "../fabrica-retorno-080" --check
node "../fabrica-retorno-080/bin/factory.mjs" --version
```

5. Exija `ok: true`, `drift: []`, saída 0 na verificação e `0.8.0` no destino de retorno. Com essa CLI, leia `status` e `summary` do run legado na raiz e no ID originais. Confira o estado com o registro anterior, verifique os backups e o histórico preservados e registre o caminho da CLI selecionada. Se conteúdo, versão ou leitura divergirem, suspenda a retomada e conserve as duas distribuições e as evidências.

### Escolher a distribuição para retomar

| Estado preservado | Distribuição |
| --- | --- |
| Política 3, regra 2 com `impact` | Use a distribuição verificada que implementa o [contrato de impacto](../contracts/interface-contract.md#v013-contrato). Separe essas demandas das abertas sem mapa. |
| Política 3, regra 2 sem mapa | Para trabalhos da série 0.12.x, use a cópia original ou uma distribuição compatível verificada. A 0.11.2 recusa a regra 2. |
| Política 3, regra 1 | Use os comandos manuais compatíveis. A condução por `resume` e a leitura por `report` exigem regra 2. |
| Run legado compatível e histórico legado | Use a distribuição compatível verificada. Em caso de retorno à 0.8.0, use a cópia aprovada. Retome pelo caminho explícito da CLI de retorno após a leitura bem-sucedida e a conferência das autorizações. |
| Run roteado com checkpoint v2 | A distribuição que lê e opera o checkpoint original. A 0.8.0 recusa o envelope v2. Reconcilie o trabalho ativo na distribuição compatível e preserve o estado e os backups. |
| Cadastro ou checkpoint do formato experimental | Preserve os arquivos e a distribuição de origem. A distribuição vigente recusa `modeEvidenceRef` com `ROUTING_REGISTRY_INVALID` no cadastro ou `ROUTING_CHECKPOINT_INVALID` no checkpoint, que também pode sinalizar recibo obrigatório inválido ou ausente. Reconcilie qualquer intenção no ambiente e distribuição originais antes de abrir uma demanda equivalente com cadastro vigente. |
| Run roteado aberto com `preferByAssignment` | A distribuição que abriu o run. Distribuições anteriores recusam a política `version: 2`. Siga o [retorno da preferência](#retorno-da-preferencia). |
| Run cuja compatibilidade ainda é incerta | A distribuição original verificada para inspeção. Mantenha envios e promoção suspensos até confirmar a leitura e os vínculos. |

Para retornar à 0.12.0, suspenda novos envios e reconcilie as intenções ativas. Conclua ou suspenda as demandas com mapa na cópia compatível e preserve essa cópia para elas. Restaure os apontamentos, o manifesto e os arquivos gerenciados da instalação anterior somente para trabalhos compatíveis. Confira versão, skills, demonstração offline e retomada sem mapa. Preserve o histórico e as revogações. Uma falha restrita ao índice permite seguir sem memória.

Para retornar à 0.11.2, reduza `autonomy` para `manual`, suspenda novos envios e reconcilie as intenções pela distribuição compatível. Preserve as duas distribuições, as pastas de execução, o diário e as provas. Restaure a cópia anterior de `factory.json` sem o campo novo apenas para trabalhos compatíveis. Mantenha as revogações nos dois cadastros. Não converta checkpoints.

Se o trabalho roteado precisar passar para a 0.8.0, reconcilie primeiro a origem e abra um novo run legado após revalidar a base, o escopo e a autorização. Preserve o run original e evite converter checkpoints ou reutilizar registros como autorização. [Contrato de retorno](../contracts/interface-contract.md#v090-compatibilidade)

<a id="retorno-da-preferencia"></a>

### Retorno da preferência por atribuição

Um run aberto com `preferByAssignment` grava a política no formato `version: 2`. A distribuição que entrega o mapa lê e opera também os runs `version: 1` sem regravá-los. Uma distribuição anterior recusa o cadastro com o campo por `ROUTING_REGISTRY_INVALID` e o run `version: 2` por `ROUTING_CHECKPOINT_INVALID`. Não há conversão em nenhum sentido.

1. Suspenda envios e promoção.
2. Reconcilie os runs `version: 2` na distribuição que os abriu, até não restar intenção ativa.
3. Restaure a cópia privada do cadastro sem o campo, guardada conforme a [instalação](installation.md#preferencia-por-atribuicao).
4. Abra novos runs na distribuição anterior, preservando checkpoints, backups e histórico dos runs originais.

Editar ou remover só o mapa afeta os runs abertos depois. Recibos gravados continuam valendo com o mapa congelado. Antes de adotar o campo em uso real, ensaie esse retorno em Windows e Ubuntu. [Compatibilidade e retorno](../contracts/interface-contract.md#preferencia-por-atribuicao-retorno)

<a id="recomendacoes-pendentes"></a>

### Recomendações pendentes

As [recomendações da retrospectiva](cli.md#recomendacoes-da-retrospectiva) ficam registradas em `~/.config/fabrica/retro-issues/`, no perfil de quem executou a operação. Só o registro da conta do operador decide a publicação. Preserve esse diretório e a distribuição que o criou.

1. Consulte `status` no alvo e no run originais. Ele lista as ocorrências reservadas mesmo quando a entrega atual não confere mais.
2. Para `UNKNOWN`, repita `publish` com a mesma proposta na conta do operador. Autorize a leitura no repositório registrado, mesmo que a árvore ou o remoto local tenham mudado. A reconciliação nunca repete a criação. Mesmo com número conhecido, ela confere autor, marcador, título e corpo e exige que a issue tenha sido criada a partir de cinco minutos antes da intenção registrada. Zero ou várias correspondências, página incompleta, autor diferente ou falha de rede mantêm `UNKNOWN`.
3. Para `PARTIAL`, acrescente manualmente a label `factory:retrospective` à issue indicada e repita `publish`, que reconfere a mesma issue sem novo envio.
4. Se a resposta se perdeu e a label foi omitida, localize manualmente a issue pelo marcador do corpo, corrija a label e repita a reconciliação.

Para suspender, deixe de usar `publish`, preserve o registro privado e reconcilie por leitura os itens `UNKNOWN` e `PARTIAL`. Não apague, feche, reabra ou edite issues como reversão. Para voltar à distribuição anterior, que não conhece `retro-issues`, basta não usar o comando: ela ignora o registro e continua operando os runs. Um alvo movido ou recriado em outro caminho é outra origem: as ocorrências anteriores não são transferidas, e a publicação fica bloqueada com `RETRO_ANALYSIS_UNAVAILABLE`. Conclua as pendências antes de mover o projeto. [Retorno no contrato](../contracts/interface-contract.md#recomendacoes-da-retrospectiva-retorno)

### Dados persistentes e serviço

Antes de uma implantação incompatível, o responsável pelos dados deve registrar backup verificável, prova de restauração, limite de reversibilidade e decisão de prosseguir. Bloqueie a implantação se faltar evidência ou autorização aplicável. Um snapshot isolado é insuficiente. A restauração de dados exige procedimento próprio quando houver migração.

Com autorização específica, siga o [guia do Ship](../ship/SKILL.md#como-ler-o-resultado). Confira o código de saída e o resumo final `DEPLOY `. Restrinja o acesso aos demais logs. Com saída 0, acompanhe a versão `CONFIRMED`. Em `UNVERIFIED`, a saúde permanece desconhecida e requer conferência manual se houver serviço.

Com saída 1, interrompa a promoção. Corrija a pré-condição em `BLOCKED`. Em `FAILED`, verifique manualmente o estado se a parada ainda não tiver sido tentada. Mesmo uma parada parcial exige aguardar o único retorno. Se confirmado pela sondagem anterior, mantenha a versão anterior e investigue antes de repetir. Em `PENDING`, a versão ativa é incerta. Abra incidente e evite nova reversão automática.

## Catálogo e origens do Monitor 0.14.1

Se o catálogo expirar durante a leitura, confira a conexão e o host e escolha **Atualizar lista**. Uma mudança de acesso ou de publicação pode invalidar páginas anteriores. Se restarem leituras indisponíveis, consulte o projeto afetado separadamente. Preserve os checkpoints.

Se houver conflito de origem, confira o registro do Monitor, o destino de instalação e o recibo antes de tentar novamente. Mantenha os demais plugins e a chave global como estão. A presença de terceiros Git e npm com identidade válida é compatível com a instalação e a reversão.
