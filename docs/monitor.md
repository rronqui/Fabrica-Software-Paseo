# Monitor da Fábrica no Paseo

[Início](../README.md) · [Instalação](installation.md) · [Paseo](paseo.md) · [Recuperação](recovery.md) · [Métricas](metrics.md)

O Monitor V2 reúne os projetos acessíveis no host do Paseo para localizar uma intervenção, examinar a tarefa e conferir o desfecho. A consulta é somente leitura. As decisões e a execução continuam na [CLI](cli.md) e no Paseo. O [aceite nativo](monitor-ensaio.md) desta revisão está pendente.

## Primeira abertura

1. Use a [instalação completa](installation.md#decidir-sobre-o-monitor-no-host) no computador que hospeda as demandas. Uma instalação atende aos projetos do host. Confira a origem antes de permitir código local e reveja o inventário se precisar ligar o suporte global a plugins.
2. Confira `monitor.status` e `monitor.probe`. A resposta `empty` confirma comunicação com catálogo vazio. A resposta `read` confirma também a leitura de uma demanda pelo host. O `--check` do instalador verifica os arquivos.
3. No Desktop, abra **Fábrica** pelo cabeçalho ou comando do projeto. No Android conectado ao mesmo host, use [Ações do projeto](#abrir-a-fábrica-no-android). Confira **Configurações > Plugins > Permitir neste dispositivo**. Uma recusa no aparelho mantém a decisão do host.
4. Confira a primeira resposta em cada cliente. Uma lista vazia válida difere de falha de acesso ou busca sem resultados. Para comparar a execução, abra o workspace autorizado do alvo, mesmo que a coordenação trabalhe em outra pasta.

<a id="conferir-o-registro"></a>

## Conferir o registro da demanda

No início e no encerramento, volte ao agora e compare o registro com `node bin/factory.mjs track ALVO ID check` na distribuição usada. Confira o projeto, a edição e a geração. Alias e horário ajudam na busca, mas podem coincidir entre demandas. Depois de trocar de host, selecione o projeto novamente.

Em atividade manual, confira etapa, papel e resultado informado. O encerramento da coordenação leva a demanda às encerradas. Se uma tarefa continua bloqueada ou uma etapa conserva uma espera ou falha, o cartão e o detalhe mostram **Encerrada · impedimento pendente**. As tarefas ficam fora da fila de prontas e o Progress mantém o impedimento. Uma pendência de validação continua visível mesmo que outra etapa avance. Retomar a própria etapa resolve uma espera. Após uma falha, confira a aprovação dessa etapa. Na promoção, o **Responsável** decide se autoriza a entrega. Para reconhecer entrega local, procure o recibo. Sessões de agentes, provas e promoções do motor conservam registros próprios.

Se a leitura ficar atrasada, consulte `track ALVO ID history` mesmo offline. Ao recuperar a conexão, use [`track ALVO ID sync`](cli.md#sincronizar-o-acompanhamento). A CLI confere a leitura do Monitor e tenta atualizar o Progress de forma independente. Abrir ou atualizar uma tela preserva os recibos da CLI.

## Onde precisam de atenção?

Comece por **Projetos**. Para ampliar a consulta, use **Todos os projetos**. Confira a cobertura antes de interpretar totais. A busca aceita nomes sem acento. Limpe os filtros para distinguir uma lista vazia de uma consulta sem correspondência.

| Pergunta | Percurso |
|---|---|
| Qual projeto precisa de mim? | Filtre por **Atenção**. No cartão do projeto, escolha **Demandas** para ver os pedidos ou **Tarefas** para examinar o trabalho planejado. |
| Quem pode desbloquear a fila? | Em **Operação → Fila**, confira motivo, papel responsável, impacto e espera. Em **Decisões**, filtre pelo papel de quem deve decidir. O impacto conta as sucessoras que a ação indicada pode liberar diretamente. Se outra tarefa aguarda correção de prova, suas sucessoras só entram nessa conta se a decisão for a última condição pendente. Sem impacto confirmado, a contagem fica ausente. |
| O que já pode começar? | Em **Projetos**, abra **Tarefas prontas** ou use **Com prontas**. Em **Tarefas**, compare **Prontas** e **Backlog**. Abra a tarefa para conferir dependências, sucessoras e impedimentos. O motor confirma o despacho. |
| Quais tarefas pertencem a uma onda? | Em **Tarefas**, abra os filtros e escolha **Onda conhecida** na demanda desejada. A onda inclui as tarefas da fatia desde sua seleção, mesmo antes do envio ou após a conclusão. O filtro **Agente** exige uma execução ativa. |
| Quem está trabalhando? | **Agentes** mostra execuções ativas com início confirmado. Abra a execução para conferir a tentativa. Uma reserva ocupa uma vaga antes de haver atividade confirmada. |
| Como conferir o avanço? | Em **Indicadores**, escolha o período, abra **Ver amostra** e, com a leitura completa e atual, use **Conferir tempos e qualidade**. Veja [como interpretar as medidas](metrics.md#conferir-os-indicadores-do-projeto). |

No exemplo fictício de Orla, três demandas incluem uma ainda sem início. Em **Tarefas**, há onze itens e seis futuros. Filtre pela demanda Conciliação para ver nove itens, cinco futuros. Use **Voltar** para rever o projeto. O pedido sem plano continua no backlog de demandas até o início.

## Como ler o trabalho

Quando o grafo nativo muda, a fila mostra a edição vigente e oferece **Edição anterior** no cartão da demanda. Abra o atalho para consultar o histórico correspondente. Uma edição substituída com vínculo confirmado fica fora dos totais de demandas, tarefas e indicadores. A edição nova requer aceites próprios. Duas demandas com o mesmo título continuam independentes. Consulte [como registrar a substituição](cli.md#substituir-o-grafo-de-uma-demanda).

No Histórico, cada revisão do plano indica se estava pendente, parcial ou confirmada. **Plano registrado** indica que o fato antigo não informa essa situação.

No detalhe da demanda, confira fase, frentes simultâneas, próxima ação e papel responsável. A fila e o detalhe usam a mesma ação quando mostram a mesma edição e geração. Se houver uma decisão e uma falha de prova na mesma demanda, a decisão orienta a resposta e o detalhe conserva os dois impedimentos. Entre demandas, a ordem padrão prioriza bloqueios de prova, promoção, revisão ou revalidação, seguidos de decisões, outros bloqueios, cobertura parcial ou desconhecida, trabalho normal e encerradas. Cada etapa de coordenação ainda pendente mostra sua origem, o papel da etapa e o tempo de espera ou de falha. No Histórico, o tempo termina no quadro consultado. Se faltar um horário confiável, o início aparece sem confirmação. Uma decisão humana usa a idade da própria decisão. Entre bloqueios simultâneos, a fila considera o início comprovado mais antigo.

Quando o servidor confirma o plano junto com a leitura individual, o detalhe atualiza a geração, as tarefas e a próxima ação sem esperar a carteira inteira. O Monitor suspende a atualização da lista oculta. Ao voltar, você reencontra a seleção, os filtros e a posição da lista enquanto o Monitor confere a carteira. Se essa consulta demorar, a última leitura fica identificada como desatualizada. Em servidores v1, o detalhe continua usando os dados disponíveis na versão instalada.

Em **Dados do ciclo**, confira a rota, o limite e a autonomia definidos na abertura. A autonomia inicial indica se o operador autorizou avanço e recuperação, apenas avanço ou condução manual. Edições sem esse registro mostram **Não informada**. Consulte os indicadores para saber se houve intervenção durante a execução. **Último veto confirmado** indica que o motor impediu um novo despacho por limite, capacidade, espaço de trabalho, alvos ou política. O veto pode ocorrer antes da reserva. A ausência de execução, por si só, não comprova veto.

Uma demanda com veto aparece em **Atenção** e **Pendências**. Uma tarefa **Pronta tecnicamente** continua no **Backlog** com o motivo do veto e fica fora de **Prontas**. Tarefas e agentes já em execução permanecem visíveis. Se a geração seguinte retirar o veto e a tarefa continuar pronta, ela reaparece em **Prontas**.

Em **Histórico**, filtre por **Despacho impedido** e abra o registro para conferir a causa do veto naquele ponto. Ao pausar ou voltar a uma geração anterior, o detalhe mostra o motivo confirmado para aquela geração, mesmo sem plano e mesmo que a carteira já mostre uma retomada ou outro veto. Use **Voltar ao agora** para conferir a situação atual. Se o servidor antigo informar apenas o impedimento, a causa fica sem confirmação.

Ao parar a reprodução em uma geração com decisão manual, confira a próxima ação e o papel responsável daquele momento. **Carregar mais** consulta os eventos do corte. Uma tentativa histórica pode ser investigada, mas **Abrir agente** só fica disponível ao vivo com vínculo autorizado na geração atual.

Em **Tarefas sucessoras**, confira o impacto da tarefa aberta. Num plano manual confirmado, se A e B aguardam decisões e C depende só de A, resolver A pode liberar C. Uma tarefa que ainda depende de A e B fica fora dessa conta até restar uma única predecessora pendente. Na execução nativa, a contagem da ação priorizada vem do motor e considera também impedimentos adicionais. Quando o corte não permite verificar a liberação de outra tarefa, o detalhe indica que falta confirmação.

| Visão | Percurso e interpretação |
|---|---|
| Fluxo | Siga as fases e abra a atividade. Use **Fluxo completo** para ver os ramos e **Comparar** para confrontar plano e realizado. Sem prazo confirmado, evite inferir atraso. |
| Agentes | Confira reservas, tentativas, reconciliações e provas. Uma conclusão coletada ainda pode depender de integração. A escolha de modelo, por si só, não comprova qual foi usado. |
| Qualidade | Confira os critérios e o aceite da tarefa separadamente. Em execuções nativas, percorra **Provas da fatia**. Na leitura atual, use **Examinar tarefa** para conferir dependências e reaberturas. Três ou mais falhas encadeadas com o mesmo motivo podem aparecer agrupadas. |
| Histórico | Alterne entre Gantt e lista. Filtre por fase, agente, fatia ou incidente. Selecione um evento, avance ou retroceda, pause ou mude a velocidade. **Voltar ao agora** recupera a ponta confirmada. |

Para investigar uma entrega, escolha a geração em **Histórico** e abra **Qualidade**. Em cada fatia nativa, confira os critérios pelo número e acompanhe os testes RED, a implementação GREEN, a integração, os pareceres técnico e de requisitos, a segurança, a validação e o recibo. Selecione o registro disponível de uma etapa para conferir sua origem. **Voltar à origem** recupera a leitura do mesmo corte. Use **Voltar ao agora** para consultar a geração atual.

Uma prova produzida ainda pode aguardar aceite. Confira se ela foi aceita, recusada ou invalidada. Uma prova ausente e um controle de segurança que não se aplica têm indicações distintas. Quando a fonte permite, a tela compara a revisão de cada etapa com a da integração e mostra quantas alterações foram autorizadas e quantas ficaram fora do escopo. Os registros usam referências internas e preservam o conteúdo privado dos arquivos e pareceres. Em planos manuais, confira as provas registradas por critério e por tarefa.

Na visualização anterior, procure **Processo**, **Agentes** e **Tempo**. Uma lista paginada pode mostrar cobertura parcial. Confira **Carregar mais** ou **Atualizar lista** antes de interpretar a contagem.

Em **Agentes**, procure pelo modelo da tentativa ativa. O Monitor só mostra o nome quando a execução tem início confirmado, vínculo autorizado e identificação pública do modelo. A indicação de indisponibilidade também pode significar que o modelo solicitado ainda não foi confirmado.

Em Atlas, A libera B e C. D precisa das duas. Abra D, percorra os predecessores e confira as provas. A aprovação de B sozinha não libera D. Quando B e C compartilham D, o impacto agregado conta D uma vez. Uma reabertura pode reduzir o número de integradas. No detalhe, confira papel, executor comprovado, tentativa, duração, motivo, evidência e próxima condição. **Abrir agente** só leva a uma sessão existente com vínculo atual. Se o vínculo expirou, os detalhes continuam disponíveis enquanto autorizados.

No replay, o painel carrega até 50 quadros de cada vez. Avance e volte dentro da página ou salte para outro evento. Se uma página tiver expirado, aguarde a nova conferência. Se a edição mudar ou a sequência deixar de coincidir, volte à lista e selecione a demanda novamente. O resumo de uma execução antiga mostra a geração realmente lida, mesmo acima de 1, sem navegação, reprodução ou comparação.

Se a atualização do Monitor interromper **Carregar mais** com aviso de vínculo expirado, atualize a lista, selecione a demanda e reabra **Histórico**. A paginação de eventos V2 recomeça na primeira página porque o novo cursor identifica também o último ponto lido. A paginação v1 permanece compatível.

O filtro de papel considera quem precisa agir sobre o impedimento. A legenda da atividade identifica quem fez o último registro, que pode ter atuado em outra etapa. Por exemplo, se a coordenação precisa resolver uma prova recusada, filtre a demanda por Coordenador. A tarefa continua identificada pelo papel de quem executa o trabalho.

**Pausar a visualização** mantém o quadro em leitura e separa as novidades. O motor continua. Em **O que mudou**, abra tanto o início quanto a resolução de um impedimento. Volte ao resumo antes de **Marcar como visto**. A referência fica na memória desta superfície do cliente, vinculada à edição. Ao reabrir a demanda, o histórico de novidades começa depois da geração marcada. A confirmação retira o aviso dessa demanda até chegar uma nova geração. A primeira visita oferece histórico datado. Consultar a fila ou rever um corte antigo não consome novidades. Uma lacuna torna o histórico parcial.

Em **Balanço**, confira o desfecho, as decisões, as correções e uma pergunta para retrospectiva. Só um recibo confirmado indica entrega local. Um encerramento adverso conserva as provas sem indicar sucesso. A pergunta não cria issue, mensagem ou retrospectiva.

## Como interpretar os tempos

Com uma previsão válida, o Monitor compara o tempo restante até o prazo com a faixa estimada na última confirmação. **Risco de atraso** informa se parte da faixa ou até o tempo mínimo ultrapassa o prazo. **Prazo vencido** indica que a data passou com a demanda ainda aberta.

Compare **Última mudança** com a última conferência. Em **Balanço**, abra os dois marcos de uma espera para identificar se o início ou o fim foi recortado pela janela. Confira [tempos, esforço e previsão](metrics.md#interpretar-o-tempo-no-monitor) antes de somar períodos simultâneos ou interpretar uma estimativa.

## Conexão, acesso e retorno

Cada tela suspensa conserva sua própria posição. Ao voltar, o Monitor reconfirma o acesso antes de recuperar a demanda. Uma interrupção na consulta dos projetos pode adiar a retomada. A primeira carga das páginas estabelece a referência para os avisos de mudança. Ao retornar da suspensão, confira também as mudanças ocorridas durante a pausa. Consultar uma demanda não consome os avisos das outras. No Android, o foco do Histórico aguarda o posicionamento do controle na janela. Se você iniciar outro toque, a reposição automática é cancelada. Em **Qualidade**, ao voltar da inspeção de uma tarefa, aguarde a reposição da lista antes de continuar com o TalkBack.

**Última mudança** data o fato. **Conferido há** indica o tempo desde a verificação. Uma demanda longa pode continuar atual sem novos eventos. O selo depende de vínculo inequívoco e confirmação recente. Na queda, desaparece a indicação ao vivo. Após 15 segundos sem confirmação, os contadores ficam congelados e a previsão some. Ao retomar, aguarde nova leitura. No Android, ao retornar a um histórico pausado com o TalkBack, o Monitor solicita foco em **Voltar ao agora** depois de reconfirmar a mesma edição e geração. O aplicativo não informa ao Monitor o último item lido pelo TalkBack. Uma troca de edição ou perda de acesso elimina o contexto anterior.

Se o canal individual deixar de responder, o Monitor passa a consultar a demanda periodicamente. Quando o canal volta a confirmar a leitura, essas consultas param.

| Situação | O que fazer |
|---|---|
| Lista vazia | Confirme o host e o workspace do alvo. Abrir o painel não inicia uma execução. |
| Leitura parcial ou formato antigo | Confira a data e a cobertura. Um resumo legado pode não admitir histórico, navegação ou comparação. A leitura não migra arquivos. |
| Acesso negado, versão incompatível ou falha de leitura | Reabra o alvo autorizado, confira versões e consulte o guia de recuperação. Não aumente privilégios nem tente corrigir checkpoints pelo painel. |
| Geração atrasada ou atualização pendente | [Recupere o acompanhamento](recovery.md#recuperar-o-acompanhamento). Se a revisão anterior ainda estiver ativa, confira a origem e repita a instalação gerida. Uma desativação individual exige nova decisão para reativar. |
| Falha parcial ou registro divergente | Preserve as cópias referenciadas. Confira a opção do Monitor em Configurações → Plugins. Não desligue os demais plugins para recuperar o Monitor. |

Para desfazer a integração, consulte a [instalação](installation.md) e a [reconciliação por host](recovery.md#reconciliar-o-monitor). Preserve cópias e recibos até confirmar a origem.

## Experiência nativa e protocolo de aceite

Confira o [roteiro da revisão](monitor-ensaio.md) para Desktop e Android. Faltam as observações nativas, medições e a validação de uso da revisão integrada. Consulte também os [limites das fontes](monitor-ensaio.md#fontes-e-aceites-em-aberto) antes de atribuir chamadas de ferramentas ou estimar custos.

<a id="consolidacao-014"></a>
## Compatibilidade com instalações anteriores

Para atualizar sem preparar `.omp`, siga a [preservação dos dados locais](installation.md#atualizar-sem-preparar-estado-legado). Os casos da 0.14 continuam no [roteiro de regressão](monitor-ensaio.md#preparação-e-referência-independente).

Para conferir uma retomada, pause na geração 50 de 101 e consulte outra demanda. Ao voltar à primeira, reconfirme o acesso e a edição. Se a ponta tiver avançado para 111, a reprodução pausada deve continuar em 50 de 101. Use **Voltar ao agora** para ver 111. Se marcou 101 como vista, confira em **O que mudou** os fatos posteriores a 101.

## Abrir a Fábrica no Android

No projeto que deseja acompanhar, abra **Ações do projeto** no topo e toque em **Fábrica**. O painel deve aparecer no mesmo projeto, inclusive se uma conversa estiver aberta. Um novo toque revela a aba existente. Para voltar à conversa, toque no contador de abas e selecione a conversa. No computador, o botão e o comando **Abrir Fábrica** continuam abrindo a aba do projeto.

Se o menu fechar e a conversa continuar visível, confira o projeto e a revisão do Monitor em execução no host. Use o seletor de abas para escolher **Fábrica** no projeto correto, se a aba já estiver aberta. Registre a falha de abertura no ensaio do cliente.
