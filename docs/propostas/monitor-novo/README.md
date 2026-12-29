# Reconstrução do Monitor da Fábrica

**Segunda rodada · Proposta de produto e execução · 28/12/2026 · Desktop e Android**

[Abrir o protótipo](prototipo.html) · [Progress obrigatório](progress.md) · [Arquitetura e métricas](arquitetura.md) · [Testes e aceite](aceite.md)

A primeira pergunta do operador é **“Em qual projeto precisam de mim e qual é a decisão?”** A segunda é “O que posso deixar seguir sozinho?”. A interface deve responder às duas sem exigir que o operador abra uma conversa, interprete identificadores técnicos ou acompanhe agentes um por um.

Este pacote planeja a reconstrução. A demonstração usa dados fictícios. O código instalado e os contratos atuais permanecem inalterados. Durante o planejamento a mudança de configurações por projeto chegou a origin/main em 5e1f14d. A árvore de arquivos coincide com a revisão e6a0b46 analisada. A release 0.15.0 (c479b73) atualizou apenas metadados de versão e histórico de lançamento. Confirmar a base de entrega antes de desenvolver. Nenhuma data ou versão de lançamento está atribuída a este plano.

## O que estamos contando

**Projeto → demanda → tarefa → tentativa.** Projeto reúne resultados de um produto. Demanda é o resultado pedido, por exemplo, impedir estorno duplicado. Tarefa é uma unidade de resultado do plano confirmado. Na rota nativa, a frente que corrige uma regra inclui seu teste e integração. A validação global é outra tarefa. Preparar dados só é tarefa separada quando tem resultado e aceite próprios no plano. A fase organiza tarefas com propósito comum. Uma frente agrupa atividades de uma parte da mudança. Onda é um conjunto programado pelo motor. Tentativa é uma execução concreta da tarefa. Um segundo agente corrigindo o mesmo teste não cria outra demanda.

O backlog de demandas contém pedidos registrados abertos ainda sem início de produção. Uma demanda pode estar registrada em planejamento antes da confirmação de suas tarefas de produção. O backlog de tarefas inclui trabalho planejado ainda sem início, inclusive de demandas já em andamento. Separar prontas, aguardando e sem prontidão conhecida. Não somar essas duas filas. Itens reservados e reabertos ficam identificados à parte. Não inventar solicitações de um sistema externo. Se a instalação só conhece planos abertos, informar “Somente demandas registradas na Fábrica”.

Cada cartão de projeto responde o que está em execução, qual agente ou papel atua, o que travou, a causa comprovada, o responsável pela próxima ação, o marco e as contagens de backlog, tarefas concluídas e entregas. Os totais abrem as listas correspondentes. Para evitar números incomparáveis, indicar período e cobertura. Exemplo com quatro tarefas, três concluídas e uma bloqueada, resulta em uma demanda aberta e zero entregas.

## Decisões de produto

1. **Monitor e Progress são obrigatórios para a Fábrica inteira.** A coordenação deve abrir ou reutilizar o acompanhamento da demanda e conferir os dois canais do início ao fim, sem depender de lembretes. Entregar o [contrato P01–P07](progress.md) primeiro. A falha de um canal não pode silenciar o outro. A liberação do conjunto exige ambos.
2. **Começar pelos compromissos dos projetos.** A entrada geral mostra Projetos com exceções no topo, próximo marco, decisão, trabalho retido e mudanças desde a última consulta. A entrada de um workspace mantém seu projeto. Operação permite percorrer demandas, tarefas futuras e etapas. Uma ação filtra o que requer atenção.
3. **Kanban para enxergar acúmulo.** A visão Etapas responde onde se concentra o trabalho. Cada demanda ocupa um lugar segundo a fase registrada. Decisão e bloqueio são sinais visíveis na fase, inclusive quando há trabalho em paralelo. Arrastar cartões sugeriria que a interface controla o motor. Por isso o quadro é de consulta. No Android, agrupar verticalmente com contagem por etapa, acesso direto a um grupo e opção de recolher. A fila continua disponível.
4. **Fluxo para entender causalidade.** Dentro da demanda, mostrar o que avança, o que espera e o que libera a próxima frente. Revisão, decisão humana, segurança e publicação só aparecem se aplicáveis à rota real. Uma entrega local termina com seu recibo.
5. **Evidência antes de interpretação.** Mostrar o que os agentes fizeram, quais entradas e resultados permitidos foram registrados e qual controle falhou. Preservar incerteza. Três tentativas podem ser legítimas. Não atribuir intenção, raciocínio privado ou “alucinação” a partir de contagens.
6. **Indicadores para comparar.** Comparar projetos, períodos e etapas com cobertura explícita. Investigar um número até chegar à amostra e ao evento. Não classificar equipes ou modelos pelo volume bruto. Só mostrar finanças como valores quando a origem for válida.
7. **Sem comandos de produção no Monitor.** Abrir a sessão que contém uma decisão ou uma evidência autorizada é útil. Aprovar, cancelar, alterar configuração, promover ou iniciar sessão permanecem nas interfaces responsáveis. O editor de projeto permanece independente.

## A rotina de quem gere a produção

| Quando | Decisão | Informação mínima |
|---|---|---|
| Começo do dia | Onde intervir primeiro? | Compromisso por projeto, prazo acordado, pendência, há quanto tempo, quantas tarefas ficam retidas, quem pode liberar. |
| Entre reuniões | O que mudou e o que ainda depende de mim? | Incidentes novos e resolvidos, decisões abertas, entregas e diferença em relação à última visita confirmada. |
| Planejamento | Posso começar mais trabalho? | Fila pronta e futura, capacidade real por recurso, concorrência por arquivos, dependências e marcos. Não atribuir vaga global a partir de saldos locais. |
| Antes de entregar | O que aceito e que risco permanece? | Critérios sem prova vigente, revisão independente, regressão, veto, correção e evidência de entrega. |
| Fim do ciclo | O que devo mudar? | Espera predominante, correções, autonomia, custo e resultado por projeto em períodos comparáveis. |

**Regra de prioridade.** Mostrar a decisão que remove um impedimento e o trabalho que continua possível em paralelo. Diferenciar tarefas dependentes de tarefas que ficariam prontas imediatamente. Por exemplo, corrigir B reduz o risco da entrega de Orla, mas D ainda espera C. Em Atlas, aceitar o cenário libera a condição de produto, sem garantir disponibilidade de agente. Exibir prazo contratado, previsão e duração como grandezas distintas. Sem prazo conhecido, não inferir atraso. Se um prazo venceu e o marco continua aberto, mostrar atraso confirmado. Se a faixa de previsão cruza o prazo, indicar risco e explicar a comparação.

## Como avaliar a segunda rodada

O [protótipo navegável](prototipo.html) traz 24 projetos fictícios, 27 demandas e 47 tarefas. A visão gerencial usa uma linha por projeto com situação, responsável ou condição, agentes e acessos distintos a Demandas e Tarefas. O nome expande os detalhes. Não é preciso expandir a linha para abrir uma das duas listas.

| Pergunta de gestão | Experimento no protótipo | Resposta para conferir |
|---|---|---|
| Onde precisam de mim? | Em Projetos, abrir Pendências. Voltar e selecionar Atenção. Ordenar por Nome A–Z ou buscar “zenite”. | Três pendências, em Orla, Atlas e Zênite. O projeto de índice 24 sobe por prioridade mesmo estando no fim do catálogo. |
| O que está parado? | Expandir Orla e examinar a pendência. Abrir o critério e o histórico, retroceder para 14:14 e voltar ao presente. | A falha de estorno exige conferência da coordenação. A frente C continua. Há 2 de 9 tarefas aceitas na demanda de conciliação. |
| O que está planejado? | Expandir Orla. Comparar Backlog de demandas e Todo o backlog de tarefas. | Um pedido registrado ainda sem plano de tarefas, Agenda de liquidações. Seis tarefas futuras pertencem às outras duas demandas. Abertas inclui o pedido. |
| Quem trabalha no projeto? | Em Orla → Tarefas, mudar o estado para Em execução, depois Intervenção. Conferir também Agentes. | Das 11 tarefas, 2 estão ativas com AG-04 e AG-11, 1 pede intervenção, 6 aguardam e 2 terminaram. Não houve entrega de Orla neste recorte. |
| Onde está a dependência? | Orla → Demandas → Conciliação de pagamentos → Tarefas da demanda → Validar conciliação → Revisar implementação → D → B. Voltar até D e abrir C. | Exatamente 9 tarefas da demanda, sem as de Extrato. A aprovação de B deixa C pendente. C tem um de dois critérios aceitos. |
| O que pode começar? | Selecionar Tarefas prontas no topo e conferir Atlas. Abrir a tarefa e sua demanda de origem. | Oito tarefas prontas sem agente. Em Atlas, Preparar dados de teste pertence a Importação de clientes. |
| A fila faz sentido sem registros? | Buscar Vila e abrir cada um dos dois acessos. | Projeto sem demandas, com as duas entradas visíveis. Só a ausência de registros verificada pode produzir esse estado. |
| Onde melhorar? | Abrir Indicadores, conferir a amostra e entrar em uma das filas de projeto. | O recorte histórico ilustrativo inclui só Orla, Atlas e Norte e tem janela própria de 30 dias. A mediana de espera na revisão é 18 minutos. Não extrapolar para os 24 projetos. |

**Leitura dos totais.** Os quatro atalhos no topo representam a carteira completa. Busca, filtro e ordenação de projetos refinam as linhas abaixo, com uma contagem própria. No projeto, Demandas conta o conjunto registrado e o acesso oferece os filtros Todas, Abertas, Atenção, Backlog e Entregues. Tarefas inclui todas as unidades registradas. A inclusão de um mesmo pedido em Abertas e Backlog não autoriza somar esses filtros. O exercício traz somente entregas com recibo e demandas abertas. A versão de produção deve manter também o histórico de encerramentos sem entrega.

**Limites.** O HTML usa horários fixos, filtros locais e um fluxo detalhado na primeira demanda. Os dados adicionais exercitam volume e estados de fila. Os demais projetos têm níveis de detalhe desiguais. A experiência de teste não demonstra sincronização em tempo real, integração com sessões, Gantt completo, atalhos de grupo e recolhimento do quadro móvel, autorização, desempenho nativo ou publicação automática. Os critérios continuam obrigatórios no plugin.

## Experiência proposta

| Superfície | Primeiro plano | Ao aprofundar |
|---|---|---|
| Projetos | Compromissos, exceções, próximo marco, prazo, trabalho pronto, mudanças | Abrir as demandas ou as tarefas daquele projeto. Mostrar também projetos sem atividade atual que tenham histórico. |
| Operação | Escopo, leitura recente ou incompleta, busca, contagem de pendências, demanda, projeto, situação, duração e papel | Todas as causas, efeito, ação seguinte e evidência. Filtros por papel, projeto, etapa, ensaio e desfecho. |
| Agentes | Sessões confirmadas por projeto, tarefa e tempo em execução. Falhas e reconciliações separadas. | Relação entre sessões, atribuições, chamadas registradas, tentativas e capacidade efetiva. |
| Demanda | Uma frase causal, próxima ação e responsável. Exemplo “O teste de B falhou. C continua. D aguarda ambas.” | Fluxo, Agentes, Qualidade e Histórico preservam a mesma seleção. Contexto técnico recolhido. |
| Indicadores | Período, cobertura, entregas, ciclo, qualidade e comparação por projeto | Amostra, custo, intervenção humana, retrabalho, tempos e tendências com acesso aos casos. |

**Desktop.** Exibir carteira em linhas compactas com expansão local. Manter demanda e tarefa em páginas focadas na decisão, com Voltar para a lista de origem. Nas telas amplas, distribuir as fases em colunas e as tarefas em grade. Colunas e cartões passam a uma lista conforme a largura real do painel do Paseo. Não selecionar nem substituir silenciosamente uma demanda. Preservar o recorte durante atualizações.

**Android.** Priorizar motivo e responsável na primeira tela. Uma coluna, fila → demanda → evidência. Voltar do sistema desfaz um nível por vez, preservando busca, filtros, posição e foco. Manter estado ao girar, reabrir o painel e voltar da sessão quando a identidade for válida. Se a aplicação perdeu o estado, reconstruir apenas o contexto reautorizado. Sem conteúdo importante exclusivo de hover, gesto de precisão ou menu oculto. O teclado virtual não pode encobrir a busca ou impedir voltar. Fluxo grande ganha lista hierárquica equivalente.

**Sistema visual.** Usar tokens do tema do Paseo com superfícies neutras, azul de seleção, verde de confirmação, âmbar de decisão e vermelho de falha. Ícone, rótulo e texto reforçam cada estado. Um destaque principal por contexto. Corpo de referência 16, metadados 14, títulos 22–28, espaçamento em múltiplos de quatro e áreas de toque de pelo menos 48 × 48 dp. Suportar fonte a 200%, tema claro e escuro, contraste mínimo de 4,5 para 1 em texto comum e 3 para 1 em controles e texto grande. Manter foco visível, anunciar somente mudanças úteis, permitir reduzir movimento. Sem animação contínua sugerindo trabalho. Reduzir títulos e controles redundantes antes de diminuir o texto.

## Requisitos de produto e resultados exigidos

Os IDs abaixo são estáveis para a [matriz de verificação](aceite.md). Os requisitos com dados condicionais exigem o tratamento de ausência já na reconstrução. A medição completa depende das respectivas fontes e permanece identificada como pendência até ser comprovada.

| ID | Comportamento exigido |
|---|---|
| R01 | Catalogar demandas abertas e encerradas de todos os projetos acessíveis no host. Separar projeto, pasta de execução, edição, ensaio e execução real. Identificar homônimos por referência curta autorizada e abertura. Permitir ir do consolidado a um projeto e voltar. |
| R02 | Mostrar título público autorizado. Na ausência, usar projeto, alias, abertura e etapa. Procurar sem diferenciar acento ou caixa, filtrar por papel, estado e projeto. Exibir quantidade correspondente e forma de limpar filtros. |
| R03 | Mostrar uma linha por demanda, todos os motivos no detalhe e uma fila de decisões humanas. Ordenar por impacto conforme a regra da arquitetura. Indicar ação, responsável, duração e consequência. Uma espera normal não gera incidente. |
| R04 | Abrir pela entrada existente no workspace, no comando e no panorama. Preservar seleção, filtros, histórico de navegação e foco ao alternar visualização, orientação, tema e retorno da sessão. Se a demanda sumir, explicar e oferecer retorno. |
| R05 | Oferecer fila e quadro por fase calculados sobre o mesmo recorte. Mostrar contagem, maior espera comprovada e quantidade bloqueada por fase. Exibir atividades paralelas sem duplicar cartões. Movimentação vem do motor. |
| R06 | Mostrar rota, ondas conhecidas, fatias, tarefas globais, dependências, junções, reabertura e caminho até a causa. Selecionar um nó revela o que falta e quem depende dele. Disponibilizar mapa e leitura linear. |
| R07 | Mostrar agentes por projeto e por demanda. Distinguir papel, sessão confirmada, provedor e modelo observados, tentativa, reserva, reconciliação, execução, encerramento e vaga livre. Exibir capacidade efetiva e saldo separadamente. Permitir abrir somente sessão comprovada. |
| R08 | Manter coordenação externa legível com etapa, papel, resultado, instante e histórico. Diferenciar atividade registrada, fato nativo e informação ausente. Nunca inferir sessão, código entregue ou duração de agente a partir de registro manual. |
| R09 | Ligar requisito e critério a fatia, teste inicial, implementação, revisões técnica e de requisitos, controles de segurança aplicáveis, validação e recibo. Indicar produzida, aceita, recusada, invalidada, ausente ou inaplicável em cada prova. |
| R10 | Resumir alterações autorizadas, justificativa registrada, verificações, escopo e resultado por revisão. Para diferenças de código, encaminhar à visão autorizada existente quando comprovada. Destacar alteração fora do escopo e bloqueios reportados, sem revelar conteúdo sensível. |
| R11 | Exibir linha do tempo e Gantt com filtros, espera, correção, paralelismo, lacunas e comparação plano/realizado. Permitir pausa, velocidade, avanço, retorno a evento e ao presente, mudanças desde a visita e balanço do desfecho. |
| R12 | Sinalizar repetição sem avanço conforme regra publicada. Abrir sequência de tentativas, relação de delegação e duração de chamadas quando documentadas. Distinguir falha repetida de sessão sem confirmação. |
| R13 | Comparar entregas, pendências, espera, ciclo, aprovação inicial e retrabalho por projeto e período. Abrir a amostra de cada medida e retornar à comparação. Apresentar tendência somente entre recortes equivalentes e disponibilizar filtros de classe e rota. |
| R14 | Separar autonomia configurada, resolução sem intervenção, pausas humanas e esforço humano medido. Expor denominador, exclusões e lacunas. Mostrar previsão somente com base comparável válida. |
| R15 | Disponibilizar consumo por projeto, demanda, modelo e agente, custo por entrega, cache e orçamento quando registrados. Separar valores observados, estimativas, limites e saldo de tentativas. Sem dados, indicar a lacuna uma vez na área pertinente. |
| R16 | Distinguir carregamento, vazio, zero após filtro, sem conexão, incompleto, legado, edição trocada, acesso revogado, dado inválido e cliente incompatível. Dar próximo passo e horário confiável. Não transformar perda de leitura em sucesso. |
| R17 | Preservar o vínculo com o projeto na configuração da versão em desenvolvimento. Distinguir escolhas de abertura e restrições atuais comprovadas. Não editar no Monitor nem exigir acesso de gestão. |
| R18 | Garantir leitura sem efeitos de produção, minimização de dados, atualização consistente, instalação, atualização e reversão verificáveis. O motor opera com o Monitor ausente. |
| R19 | Desktop e Android entregam as mesmas decisões, evidências e histórico, com navegação adaptada, acessibilidade, limites de desempenho e tarefas cronometradas de usabilidade. |
| R20 | Manter Progress atualizado de modo independente em todos os percursos P01–P07, incluindo indisponibilidade e retomada. Exibir no diagnóstico o último estado de publicação confirmado quando o motor dispuser dele. |
| R21 | Mostrar tarefas desde a confirmação do plano, antes do primeiro envio. Separar planejada sem prontidão conhecida, aguardando condição, pronta confirmada, reservada, em curso, impedida, encerrada e reaberta. Filtros por fase, projeto, demanda, responsável, onda conhecida e estado. Exibir predecessoras, sucessoras, condições restantes, tarefas retidas e tarefas potencialmente liberadas. Navegar em ambos os sentidos e voltar ao ponto inicial. |
| R22 | Abrir panorama de gestão entre projetos com compromisso, próximo marco, prazo, previsão, mudança desde a visita, responsável e efeito da ação. Mostrar também demandas sem compromisso datado. Distinguir risco, atraso, ausência de dados e operação sem incidente. Recalcular indicadores no recorte selecionado. |
| R23 | Medir o plano aceito da demanda e os critérios aceitos de cada tarefa como frações independentes. Mostrar cálculo, versão e motivo de redução ou indisponibilidade. Separar aceitação, prazo e entrega. |
| R24 | Atualizar automaticamente Projetos, Demandas, Tarefas, fases, Agentes, provas e indicadores de todos os projetos autorizados conforme fatos confirmados. Cobrir outros workspaces, reconexão e retomada em primeiro plano. Exibir última confirmação real e estado da sincronização. Aplicar as metas da arquitetura. |
| R25 | Usar e conferir o Monitor em toda demanda, inclusive planejamento, correções rápidas, coordenação manual, execução nativa, atividades em pasta vinculada, retomada e encerramento. Registrar confirmação independente do Progress. Ausência de vínculo, indisponibilidade ou defasagem são incidentes de acompanhamento com recuperação obrigatória. Não declarar acompanhamento completo enquanto faltar confirmação de qualquer canal. |
| R26 | Exercitar cada aba, link, botão, campo, filtro e controle do Monitor em Desktop e Android. Manter inventário versionado com resultado e evidência por plataforma. Exigir novamente após mudança de interface. |
| R27 | O instalador da Fábrica deve instalar, atualizar, configurar, ativar e verificar o Monitor no host através das interfaces autorizadas do Paseo. Repetir sem duplicar, preservar ajustes e oferecer diagnóstico e reversão. |
| R28 | Oferecer caminhos diretos entre demanda e tarefas, separar as duas filas de backlog e garantir contagens e anúncios acessíveis iguais às linhas do recorte. Não transportar busca para novo projeto. |
| R29 | Em carteira com mais de 20 projetos, localizar pendência fora da primeira página, filtrar, ordenar, abrir detalhes e voltar sem perder contexto. Verificar o último projeto sem busca prévia. |

## Atalhos obrigatórios de navegação

Em cada projeto, manter **Demandas** e **Tarefas** lado a lado com igual destaque, inclusive quando a contagem for zero. A expansão é opcional. A pendência principal e os dois backlogs oferecem caminhos próprios. Na demanda, abrir as suas tarefas diretamente. Na tarefa, abrir a demanda de origem. A fila distingue Em execução, Intervenção, Backlog, Prontas, Aguardando e Concluídas. Em produção, preservar ainda os estados de reserva, prontidão desconhecida, reconciliação e reabertura quando presentes. Etapas mostra o cartão uma vez. A etapa de backlog separa pedidos sem início.

**Navegação.** Um novo projeto inicia busca e filtros limpos. Voltar restaura seleção, aba, texto pesquisado, filtros, posição e foco do elemento acionado na origem. A navegação principal abre o conjunto geral da seção. O nome acessível de cada atalho numérico de projeto inclui o projeto e a unidade. O seletor global de demandas inclui projeto e referência da demanda. O histórico pausado conserva seu instante até retorno explícito ao presente. A região de anúncio acessível usa a mesma lista filtrada da tela e nomeia a unidade. Não anunciar demandas ao filtrar tarefas. Uma atualização automática nunca desloca o alvo do toque.

## Obrigação operacional

Em todo projeto que use a Fábrica, o caminho normal deve incluir registro, confirmação do Monitor e publicação conferida no Progress. Incorporar essa rotina no motor, na CLI, no instalador da Fábrica, nos guias e nos procedimentos de coordenação distribuídos. Incluir o Monitor na verificação de prontidão da instalação. Respeitar os consentimentos de execução de plugins e as permissões de cada dispositivo. Nunca ativar código em silêncio. Uma instalação sem confirmação deve informar a pendência e a ação para resolvê-la.

Em indisponibilidade, manter o motor, os registros locais e o canal saudável em funcionamento. Mostrar o diagnóstico no canal disponível e na CLI. A coordenação deve tentar a recuperação e provar que a última geração chegou ao canal afetado. Distinguir “entrega local confirmada” de “acompanhamento pendente”. Não tratar contingência como forma normal de operação. Não exigir que uma pessoa mantenha a janela aberta.

## Ordem de execução

| Marco | Trabalho e responsabilidade | Condição de saída |
|---|---|---|
| M0 · Base | Coordenação confirma revisão pós-#91, contratos, versão do SDK e dados disponíveis. Prova o caminho da CLI até o RPC autorizado do Monitor e cobre a diferença de instalação entre o modo interativo e `--paseo`. Reproduz incidentes, guarda comparação de tarefas do Monitor atual, inventaria consumidores, compatibilidade e fontes. | Bases e discrepâncias documentadas, sem misturar a pasta antiga com o código integrado. |
| M1 · Progress | Motor e adaptador cobrem registro externo e nativo. Coordenador integra artefatos e decisões. | P01–P07 verificados sem Monitor, inclusive após falha. Capacidade de entrega independente. |
| M2 · Informação | Responsável pelo núcleo projeta fatos e lacunas. Responsável pelo plugin mantém RPCs, catálogo, desambiguação, autorização e estados de erro. Integrar atualização ao vivo e verificação obrigatória. | Ensaios de compatibilidade, seleção, catálogo e recuperação completos. |
| M3 · Operação | Interface entrega panorama de projetos, fila de tarefas previstas, visão por etapas, busca, alertas, detalhe e navegação multiplataforma. | Avaliação formativa compara fila e quadro. Ajustar o desenho antes de expandir. |
| M4 · Investigação | Integrar fluxo, agentes, critérios, provas, tempo, repetição, alterações e desfecho. | Cada conclusão abre uma evidência ou declaração objetiva de ausência. |
| M5 · Gestão | Medidas por projeto, amostra e consumo. Instrumentação adicional só para lacunas com origem autorizada e verificada. | Valores conferidos independentemente, limites explícitos para dados indisponíveis. |
| M6 · Substituição | Revisores independentes de requisitos e técnica verificam a revisão integrada, depois validador ensaia instalação, reversão e uso cronometrado pelo gestor nos dois clientes. | Todos os bloqueios da matriz resolvidos. Registrar lacunas remanescentes e decisão de liberação. |

Cada marco funcional começa por um teste de comportamento que falha, segue com implementação mínima e verificação da correção. Um dono por conjunto de arquivos compartilhados. Manter o Monitor anterior utilizável enquanto se comprova a substituição. Acompanhar M0–M6 também pelo Progress. Não há mudança automática em outros projetos, instalação ou publicação autorizada por este documento.
