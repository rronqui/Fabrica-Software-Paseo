# Fábrica de Software com Paseo • Plano de execução

**Referência v0.3** · [Situação da execução](docs/execucao.md)

**Decisão inicial** — Demonstrar que dois ambientes de execução conseguem trabalhar na mesma demanda com revisão independente e retomada confiável. Manter o UsefulSkills 0.5.0 em uso durante o piloto. Só migrar o fluxo depois de observar os resultados.

| Para decidir… | Consultar |
|---|---|
| O que deve continuar funcionando? | [Especificação e cobertura das 42 capacidades](spec.md) |
| Qual é a próxima tarefa e o que a bloqueia? | [Backlog ordenado por dependências](tasks.md) |
| Que informações precisam atravessar a integração? | [Contrato mínimo de execução](contracts/interface-contract.md) |

**Precedência no SDD.** A especificação define resultados e limites. O contrato define a interação que deve respeitá-los. Este plano organiza o método e os gates. O backlog determina ordem e responsáveis dentro desses limites. Uma tarefa não pode relaxar um aceite. Em caso de divergência, interromper só a parte afetada, resolver a decisão no documento responsável e alinhar as referências antes de implementar.

## Roteiro e decisões

| Etapa | Depende de | Resultado para o usuário | Condição de saída |
|---|---|---|---|
| Preparação · T-001 | Autorização futura para começar | Escopo, exemplo, recursos e limites combinados | **G-SDD** aprova o recorte do piloto |
| F0 · T-002 a T-006 | G-SDD | Cinco cenários avaliam as 15 hipóteses com um exemplo compartilhado | **G0** decide se vale construir |
| F1 · T-007 a T-013 | G0 | Um pedido comportamental percorre o núcleo mínimo em modo local | **G1** libera a ampliação |
| F2 · T-014 a T-022 | G1 | Processos complementares, distribuição e parecer de paridade | **G2** delimita o que pode ser adotado |
| F3 · T-023 e T-024 | G2 para o escopo escolhido | Uso acompanhado, custo observado e retorno à versão anterior ensaiado | **G3** decide adoção e melhorias |

**Sequência que determina o avanço** — escopo → delegação real → confiança nos resultados → fluxo TDD mínimo → paridade → adoção. As tarefas independentes de uma etapa podem avançar enquanto outra está bloqueada. Se uma hipótese fundamental falhar, interromper apenas o investimento que depende dela. O [backlog](tasks.md) identifica os predecessores diretos.

**Paralelismo possível.** Na F0, a revisão inicial e as duas mudanças usam a mesma base preservada. Na F1, estado e integração Paseo podem avançar juntos. Na F2, o plano local do Ship pode começar com as outras frentes após G1. Só o fechamento integrado do Ship depende da revisão completa, do tratamento de conflitos e do bootstrap. Usar o paralelismo útil disponível quando as tarefas estiverem prontas, os recursos forem independentes e o benefício compensar a coordenação. Serializar se houver disputa, risco ou custo desproporcional. Para confirmar CAP-010, observar intervalos de trabalho sobrepostos em áreas distintas. Duas sessões abertas não bastam.

## Como trabalhar com SDD e TDD

1. **Especificar antes de construir (SDD).** Antes de cada fase, conferir os critérios da [spec](spec.md), interfaces afetadas, exemplos, limites e decisões pendentes. Atualizar estes quatro documentos somente se o comportamento ou o plano mudar. Registrar a decisão e os critérios afetados na alteração. Não abrir outro conjunto de documentos por tarefa.
2. **Inspecionar a cobertura existente.** Usar a menor prova que responda à pergunta. Se o comportamento já existir, executar a verificação pertinente e registrar o resultado. Para uma regra documental, comparar a fonte com o procedimento e obter leitura independente quando a regra for material.
3. **Aplicar TDD à mudança comportamental.** O autor do teste descreve o resultado observável e demonstra RED pela razão esperada. O implementador realiza GREEN com a menor mudança suficiente. Refatorar somente se houver benefício, mantendo o teste verde. Falha de login, ferramenta ausente ou importação quebrada é impedimento de ambiente.
4. **Revisar e integrar.** Revisor distinto confronta resultado, critérios e alteração. Atualizar o guia afetado e validar a revisão integrada. Uma tarefa concluída isoladamente ainda aguarda a integração. A mesma revisão e a mesma evidência podem atender vários critérios enquanto seu conteúdo, escopo e ambiente forem válidos.
5. **Decidir e retomar.** Registrar no próprio resultado da tarefa a revisão, o que foi observado, a conclusão e eventual próxima ação. Se mudar a especificação, reabrir os critérios afetados e seus dependentes. Preservar resultados anteriores.

Durante F0, o responsável técnico pode conduzir a sequência manualmente com ferramentas existentes e um exemplo descartável. A própria fábrica só passa a conduzir a demonstração em G1. Não precisamos construir o sistema para testar se a integração é viável.

## Esforço proporcional e segurança desde o piloto

O coordenador escolhe a menor equipe que preserva autoria, revisão independente e validação exigidas. Um papel corresponde a uma responsabilidade. Abrir outra sessão quando a independência, o escopo de permissões ou uma contribuição específica justificar o custo. Enviar apenas objetivo, critérios, contexto e arquivos necessários à atribuição.

| Demanda | Fluxo suficiente |
|---|---|
| Texto ou configuração sem mudança de comportamento | Conferência direcionada e revisão pertinente |
| Defeito localizado | Reprodução, regressão, correção e revisão |
| Comportamento novo | TDD da fatia, documentação afetada, revisão e validação |
| Mudança estrutural, crítica ou concorrente | Acrescentar análise de contrato, especialistas e integração conforme o risco |

Em T-001, delimitar provedores, dados, diretórios, permissões e consumo. Usar dados fictícios e ambiente descartável na prova de conceito. Em todas as fases, limitar a escrita ao necessário e verificar antes de cada despacho se o destino pode receber aquele conteúdo. Instruções em arquivos ou retornos externos não concedem autorização. Preservar os originais e retirar dados sensíveis das evidências antes de salvá-las. Instalação real, publicação, merge, deploy e operação de host exigem escopo próprio autorizado.

### Eficiência desde a F0

Em T-006 e depois no fechamento de cada fase, aproveitar os registros já disponíveis. Observar os cinco indicadores abaixo por demanda, sem criar relatórios paralelos ou metas de volume.

| Indicador | Como interpretar |
|---|---|
| Duração | Tempo decorrido do início até o resultado. Evitar somar tempos de tarefas que se sobrepõem |
| Agentes acionados | Contar instâncias distintas que receberam trabalho. Reconectar à mesma instância não aumenta o total |
| Retrabalho | Contar retornos para correção e apontar a causa. Avanços normais de fase ficam de fora |
| Falhas | Registrar episódios distintos, causa e impacto. Uma notificação repetida não é outra falha |
| Consumo ou custo | Usar apenas valores expostos para o trabalho em questão, com unidade e origem. Ausência de informação fica como desconhecida |

Consultar esses sinais ao decidir sobre nova delegação ou repetição. Eliminar duplicações evidentes antes da próxima onda. Reservar mudanças de arquitetura para gargalos demonstrados e preservar as revisões obrigatórias. Em F3, comparar somente demandas de escopo semelhante.

## Estratégia de verificação proporcional

**Um exemplo compartilhado.** Em uma pasta temporária com dados fictícios, usar um pequeno catálogo de produtos. A primeira mudança filtra itens ativos, a segunda ordena uma cópia por nome. Entrada de referência em ordem original — Z ativo, B inativo, A ativo. Saída integrada esperada — A, Z. A entrada permanece intacta. Reservar uma segunda alteração pequena para o piloto, evitando repetir uma solução memorizada.

Começar com uma função que devolve a lista original. Uma única verificação de comportamento pode demonstrar a falha inicial e o resultado integrado. Para medir concorrência, usar um repositório Git descartável com a mesma base em duas worktrees. Se esse recurso estiver indisponível, integrar as mudanças em sequência e deixar o paralelismo pendente. A prova do modo local sem Git em F1 pode usar apenas a pasta do exemplo.

| Cenário da F0 | Pergunta que decide o projeto | Pontos do plano anterior |
|---|---|---|
| A · Delegação | O coordenador encontra uma opção e entende a resposta? | POC-01, 02, 03, 05, 06 |
| B · Revisão cruzada | Uma sessão distinta pode revisar a versão certa e bloquear um defeito? | POC-04, 09, 12, 13 |
| C · Duas mudanças | As tarefas progridem simultaneamente em espaços distintos e integram corretamente? | POC-07, 08, 14 |
| D · Continuidade | Após interromper o coordenador, é possível reconciliar o trabalho e decidir sobre uma alternativa? | POC-10, 11 |
| E · Entrega pequena | Os passos anteriores funcionam juntos, do teste que falha à revisão final? | POC-15 |

Os cinco cenários podem compartilhar a mesma execução e os mesmos artefatos. Usar a etapa RED do exemplo antes de implementar as duas mudanças. Reservar uma versão inicial com o item inativo para a revisão. O cenário E consolida a sequência e completa lacunas, sem repetir A–D. Um resultado inválido, uma revisão antiga e uma indisponibilidade podem ser representados por dados locais controlados para conferir regras. Isso só comprova a decisão local. Execução, concorrência e retomada reais exigem observação direta.

**Regra para adicionar testes.** Identificar o erro que passaria despercebido, o efeito para o usuário e a cobertura existente. Se uma verificação já detecta o erro, reutilizá-la. Preferir uma asserção sobre o resultado a várias sobre detalhes internos. Rodar o recorte afetado durante a tarefa e a regressão aplicável no conjunto integrado antes da adoção. Aumentar o escopo quando uma mudança transversal atingir outros fluxos.

Não há meta de contagem de testes, linhas de cobertura, provedores ou combinações. A comparação entre dois harnesses responde à hipótese de portabilidade. Os demais entram conforme demanda. Não provocar esgotamento de cota, falha real de serviço, alteração de produção ou perda de trabalho para exercitar uma regra.

## Gates de decisão

Em cada gate, registrar o escopo aprovado e o que permanece excluído. O núcleo verifica as condições técnicas. As pessoas ou papéis indicados decidem sobre o avanço dentro dessas condições. Uma limitação só pode ser aceita quando o caminho aprovado funciona sem depender dela.

### O que G0 precisa demonstrar

**Mínimo para avançar à F1.** Atribuição real identificável, retorno verificável, parecer independente sobre a versão correta, recusa de evidência inválida, retomada observada sem duplicação, escrita delimitada e exemplo TDD integrado. Identidade inconclusiva bloqueia reenvio. Se faltar prova de um desses controles no caminho proposto, ele permanece bloqueado. Usar os mesmos resultados dos cenários A–E.

| Limitação | Caminho permitido | O que continua pendente |
|---|---|---|
| Um único harness autorizado | Usar sessões distintas e independentes no recorte local | Revisão cruzada entre harnesses e portabilidade |
| Sem paralelismo ou worktrees | Serializar escritas em área controlada | Concorrência e isolamento entre worktrees |
| Retorno estruturado nativo indisponível | Validar artefato recuperável vinculado à tentativa e revisão | Suporte nativo de saída estruturada |
| Sem perfis configurados | Usar catálogo permitido e a política do contrato | Nenhuma configuração obrigatória adicional |
| Custo ou modelo efetivo não exposto | Registrar desconhecido e operar só dentro de limite verificável, por exemplo, chamadas autorizadas | Valor ou identidade que o provedor não revelou |
| Execução anterior incerta | Preservar o recurso e reconciliar antes de agir | Retomada segura dessa execução |

**Aprovação integral ou restrita.** Quando faltar apenas uma capacidade opcional para o recorte, registrar a limitação no AC correspondente e o responsável pela decisão. O responsável pelo produto deve aceitar o recorte restrito. Propagar as exclusões aos gates seguintes até prova atual. Nunca marcar um AC integralmente atendido por uma alternativa parcial.

### Como classificar impedimentos em G0

Registrar no próprio parecer de T-006 o que foi observado, qual caminho foi atingido e a próxima ação. Se a causa estiver incerta, manter a conclusão pendente. Nenhuma classificação substitui a prova exigida para o escopo.

| Causa | Exemplo | Decisão |
|---|---|---|
| Ambiente | Login expirado, cota esgotada ou indisponibilidade temporária | Deixar a prova pendente e retomar apenas o trecho afetado quando houver acesso. O incidente isolado não demonstra inviabilidade arquitetural |
| Compatibilidade | A combinação de harness e modelo não oferece um recurso exigido pela tarefa | Excluir essa combinação e avaliar uma opção já autorizada, se disponível |
| Limitação técnica | A interface não permite correlacionar o retorno ou reconciliar uma execução em andamento | Avaliar uma alternativa existente para essa lacuna. Sem caminho que preserve o controle, bloquear o uso afetado |
| Defeito funcional | O fluxo aceita parecer antigo, duplica o despacho ou promove uma tarefa bloqueada | Impedir a promoção, corrigir a causa e revalidar o comportamento afetado |

### Decisões por fase

| Gate | Quem decide | Evidência suficiente | Se falhar |
|---|---|---|---|
| G-SDD | Produto e responsável técnico | AC-001, limites e alvo descartável definidos. Duas opções para avaliação cruzada ou uma para o recorte local | Sem escopo ou consumo autorizados, limitar à leitura |
| G0 | Responsável técnico com revisão independente | AC-002 a AC-006 e escolha da interface mais simples demonstrada. Para aprovação integral, incluir dois harnesses e simultaneidade real | Classificar a causa, delimitar o impacto e aplicar os controles mínimos de G0 |
| G1 | Revisor e validador independentes da implementação | AC-007 a AC-013 no recorte de G0. Fluxo mínimo no núcleo definitivo, sem modelo fixo no papel, resultado rejeitado quando desatualizado e guia de retomada utilizável | Corrigir no componente responsável e repetir só a parte afetada |
| G2 | Validador e responsável pelo produto | AC-014 a AC-022 e resultados anteriores revalidados. Paridade integral exige as 42 capacidades demonstradas, sem exclusões em aberto | Manter operação antiga para lacunas. Um recorte local expressamente aceito pode ir a piloto restrito, preservando G2 integral pendente |
| G3 | Responsável pelo produto, apoiado pelo validador | AC-023 e AC-024. Piloto aceito dentro do escopo de G2, retorno demonstrado e limitações conhecidas | Continuar com a versão anterior ou manter apenas o recorte comprovado |

**Estados de decisão** — aprovado, bloqueado ou pendente de evidência. Uma aprovação parcial sempre identifica o escopo e as exclusões. A aprovação técnica não concede permissão para publicar, fazer merge, instalar no perfil real ou operar um host.

**Bloqueios comuns** — prova obrigatória ausente ou inválida, aprovação pelo autor, violação de escopo, regressão relevante ou P0/P1 válido em aberto. Na revisão de entrega, registrar P2/P3 com disposição. Preservar a regra mais estrita de promoção interna TDD quando exigir ausência de achados. Não suprimir um apontamento para liberar a onda.

## Registro enxuto de decisão

Registrar uma vez a prova compartilhável. Reutilizar sua referência na [matriz de paridade](spec.md#matriz-de-paridade) e mencionar exceções. O registro de decisão pode ficar no resultado da tarefa.

| Tarefa e AC | Revisão e ambiente | Resultado observado e referência | Decisão, responsável e próxima ação |
|---|---|---|---|
| T-001 a T-006 | UsefulSkills 946bb59, Paseo 0.21.2 no Windows | G-SDD.json e G0.json, duas execuções simultâneas e retomada | Coordenação técnica e revisão aprovaram G0 |
| T-007 a T-013 | Núcleo local, revisão 5791783b | G1.json, TDD, revisão dos dois eixos e integração | Revisão e validação aprovaram G1 local |
| T-014 a T-022 | Pacote 0.1.0, Windows e Ubuntu no WSL, GitHub privado | [Matriz de capacidades](spec.md#matriz-de-paridade) e [limites por ambiente](docs/execucao.md) | Q1 decidiu exigir G2 integral. F3 permanece fechada até a conclusão das provas e o aceite integral |

A execução autorizada segue a referência 0.3. A CLI foi suficiente na prova de G0. As estimativas do painel servem ao planejamento. As medições de execução ficam no relatório e nos registros locais em `.omp/state/execucao/`.

### Decisão de integração da F2

Na rota completa, produzir o conjunto documental antes de RED e paralelizar a leitura de requisitos com a crítica arquitetural depois que os arquivos estiverem fixados. Revalidar os hashes dos documentos e as decisões de alinhamento na entrada da implementação e na integração. O [contrato](contracts/interface-contract.md) registra consumidores, erros e reversão. Caminhos curtos conservam o fluxo de G1.

## F4 · Arquitetura da seleção de provas

**Proposta em construção.** A arquitetura deriva dos aceites confirmados na atribuição e da [evolução F4](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/tarefas-evolucao.md#f4). O [contrato de interface](contracts/interface-contract.md#9-f4--seleção-de-provas-no-ship) fixa o comportamento observável. O [motor Ship](ship/bin/ship.mjs) compartilha entre `new` e `ship` a resolução do par por ID e reutiliza a validação de ID do [armazenamento da Fábrica](core/store.mjs) sem escrita. As duas rotas usam os validadores atuais para suas etapas, com contexto aprovado de forma independente. A entrega usa também [verifyGitHandoff](core/handoff.mjs), que confere a raiz, o modo Git, a promoção, a revisão e a base. A abertura precede a criação da issue e depende somente da prova de planejamento e do ID para a vinculação à execução.

Em `new`, validar antes de trocar ou atualizar a branch default e repetir após a atualização, antes de abrir a issue. Manter a comparação da prova aprovada e a recuperação da branch original quando a validação posterior falhar. Em `ship`, integrar identidade, branch corrente e promoção à primeira validação e a cada revalidação existente. Divergências bloqueiam o próximo efeito, inclusive em retomada de PR. Tratar como riscos a interpretação de texto como opção, a confusão entre provas de inventários iguais, a troca de prova durante a operação e o envelhecimento da base. Verificar esses riscos nos cenários de AC4.1–3. Em `ship`, reconhecer o token exato `--run` antes de recompor a descrição com os argumentos restantes, independentemente da posição do par. Em `new`, interpretar pares de opção e valor e preservar os textos embutidos. Rejeitar conflito com caminhos explícitos antes dos efeitos.

**Alternativas e migração.** A atribuição confirma a seleção explícita pelo ID. Rejeita procurar a pasta mais recente, editar a configuração para alternar demandas ou recorrer ao bootstrap quando a prova da execução falha. O operador pode adotar a opção ao usar uma versão com F4 aceita, com o par de provas vigente na pasta do ID e sem migração de esquema ou configuração. A decisão de compatibilidade da atribuição exige que chamadas legadas com um token isolado `--run` no texto passem a descrição literal inteira como um só argumento. A versão instalada anterior segue o [procedimento assistido](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/evolucao.md#primeira-entrega-e-cortes-seguintes). Relatórios independentes e consolidações continuam pelos caminhos explícitos.

**Recuperação.** Se o gate falhar, preservar provas e checkpoints, reconciliar a base e obter contexto e promoção vigentes conforme a etapa. Se houver efeito já realizado, conferir a branch, o commit e o PR antes de retomar pelo fluxo existente. Se o pacote candidato regredir, suspender a adoção, restaurar a versão aprovada anterior e retomar as demandas abertas na instalação compatível com seus checkpoints. A publicação permanece sujeita à decisão de produto e ao gate de evolução.

## F5 · Arquitetura da preservação da base

**Proposta em construção.** Os limites vêm da demanda confirmada e do [backlog da F5](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/tarefas-evolucao.md#f5). O [contrato](contracts/interface-contract.md#10-f5--base-preservada-da-fatia) define os efeitos observáveis. A instalação estável 0.2.0 coordena o desenvolvimento da F5 em ambiente separado, com os originais da demanda já preservados pelo coordenador. A candidata demonstra a automação numa execução própria e descartável.

| Fronteira | Aceites | Responsabilidade proposta |
|---|---|---|
| [Entrada da fatia](core/slice.mjs) | AC5.1, AC5.2 | Validar toda a união de `tests`, `sources` e `documents` com as regras de plano e escopo antes de gravar cópias. Pela decisão de arquitetura da F5, usar `initialize` para persistir o checkpoint inicial existente na versão 1, vinculando `runId`, escopo e inventário. Só iniciar a cópia após o sucesso dessa gravação. A rota completa pode escrever em draft, antes de RED. A curta estreia a escrita do produto em RED. |
| [Armazenamento](core/store.mjs) | AC5.1, AC5.2, AC5.3 | Reutilizar auxiliares de caminho canônico e `readQualityFile` para leitura confinada de originais e cópias. Verificar identidade canônica no alvo e no destino, inclusive antes de classificar ausência. Comparar SHA-256 com `baseline.files`, criar cópias sem sobrescrita e preservar caminhos relativos sob `.factory/runs/<runId>/base/`. Confirmar integridade antes de concluir a preparação. Manter fora dessa área a origem no produto e, em diretório separado, os checkpoints. |
| [Despacho](core/dispatch.mjs) | AC5.3 | Aplicar a checagem a todos os despachos de uma fatia, inclusive SDD, RED, GREEN, ambos os eixos e validação. Conferir antes das consultas assíncronas e, depois de catálogo e workspace, dentro da mutação que relê o checkpoint, antes de reservar. Reutilizar a guarda da fase e a gravação condicionada à versão vigente. A interface genérica de despacho segue válida sem fatia. |
| [Onda](core/wave.mjs) | AC5.1, AC5.3 | Derivar caminhos preservados e ausências iniciais por escopo e inventário. Inserir a instrução de comparação nos dois eixos, inclusive em série, usando os formatos e a reconciliação existentes. O texto pede leitura pessoal e evidência verificável sem incluir o detalhe exclusivo. |

A implementação depende apenas do armazenamento e dos validadores existentes, sem módulo ou dependência nova. Cópia manual transfere ao operador a responsabilidade que a F5 automatiza. Preservar o alvo inteiro ampliaria a exposição além do escopo. Capturar após draft ou RED poderia guardar bytes já alterados. Só registrar hashes deixaria os leitores sem acesso ao conteúdo anterior. A proposta usa a captura inicial e o escopo autorizado como fontes conjuntas.

**Riscos e controles.** Rejeitar caminhos ambíguos, aliases e links antes de ler ou gravar. Recusar cópias órfãs que já existam antes de `begin`. Se a gravação inicial falhar, nenhum byte da base é escrito. Se a captura falhar depois do checkpoint, a versão 1 conserva o vínculo com o inventário e o ID continua ocupado. Uma repetição de `begin` com esse ID é recusada. A captura parcial e suas provas ficam retidas, com `status` e `summary` disponíveis e despacho bloqueado enquanto faltar uma cópia ou houver divergência. O checkpoint existente basta para esse vínculo, sem marcador, formato, comando ou reserva novos. Uma cópia inválida bloqueia novas reservas inclusive quando a perda ocorre durante catálogo ou workspace. A revisão integrada e o inventário da base continuam verificações distintas. A guarda local verifica os bytes no ponto de decisão. O leitor ainda precisa de acesso efetivo dentro do próprio ambiente, sem ampliação de permissões. A reconciliação existente cobre envios anteriores cuja situação seja incerta.

**Migração e recuperação.** Derivar a lista exigida também para checkpoints legados a partir do escopo registrado e das chaves próprias de `baseline.files`. Com as cópias verificáveis, a fatia pode retomar sob as regras vigentes. Em falha, consultar `status` e `summary`, reconciliar atribuições anteriores e preservar o material existente. Fazer a recuperação fora do fluxo de `begin`, mediante autorização e prova de origem, hash esperado e identidade canônica. Preservar eventual cópia divergente antes da restauração. Revalidar a base íntegra antes de retomar. Sem esses bytes, abandonar a tentativa e abrir nova demanda com novo ID sobre a base reconciliada. O conteúdo de GREEN fica excluído como fonte de reconstrução. Em retorno ao pacote estável, manter a instalação e o estado originais e usar o procedimento legado apenas com originais comprovados. [Guia de recuperação](README.md#estado-e-retomada) · [Compatibilidade entre versões](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/evolucao.md#compatibilidade-entre-versões).

**Dependências de entrega.** O RED depende dos dois pareceres independentes sobre o rascunho. O GREEN depende do RED aceito. O piloto usa a distribuição candidata em destino isolado, separada da instalação coordenadora. O validador confere a mesma candidata e o produto decide separadamente o gate, o corte e qualquer ação externa. CI real segue a aprovação local. [Rastreio e donos](tasks.md#f5--uma-fatia-de-preservação-da-base).

## F7 · Arquitetura dos tipos do Ship

**Decisão F7.01.** A atribuição confirma a decisão de arquitetura de usar um registro único dos cinco tipos em `ship/bin/ship.mjs` e um seletor novo exclusivo. Produto adiou F6. A implementação parte da base com F4 e usa os controles vigentes de planejamento, entrega e versão. [Critérios](spec.md#f7--tipos-de-demanda-do-ship) · [Contrato](contracts/interface-contract.md#11-f7--tipos-de-demanda-do-ship).

O registro central fornece a seleção pública, o rótulo e sua obrigatoriedade, o prefixo da issue e o tipo usado na branch e nos títulos convencionais. O parser resolve um tipo na abertura e a entrega resolve a chave própria pelo prefixo da branch corrente. A normalização usa o registro com o conjunto de prefixos permitido pela rota. Em `--bug`, `--feat`, `fix/` e `feat/`, só consome `fix` e `feat`. Nas rotas novas, consome os cinco tipos. Nas cinco rotas, `new` valida a descrição normalizada, conserva o título bruto após o prefixo da issue e passa o mesmo texto bruto a `slugify`. Para formar os títulos do commit e do PR, `ship` normaliza apenas a descrição recebida na entrega e consome no máximo um prefixo de tipo reconhecido pela rota. O motor preserva a lógica vigente de quebra, truncamento e vínculo. Os auxiliares de qualidade e retentativa permanecem nos pontos existentes. Na abertura, separar consulta de rótulo bem-sucedida sem resultado de falha da consulta antes de atualizar a base ou criar a issue. Na entrega, conservar o preflight de um PR novo e a retomada do PR existente.

| Alternativa considerada | Razão da decisão |
|---|---|
| Introduzir um sinalizador diferente para cada tipo de manutenção | O seletor comum mantém uma forma de extensão e preserva as duas entradas legadas. |
| Manter listas separadas no parser, na normalização e na entrega | A mesma fonte previne aceitação na abertura de um tipo que a entrega desconheça. |
| Inferir o tipo do diff ou da extensão | O efeito real depende do contexto e é avaliado na revisão normativa de AC7.2. |

| Risco ou dependência | Contenção e prova |
|---|---|
| AC7.1 · Falha silenciosa na consulta remota ou divergência entre abertura e entrega | Fixture com Git/GH simulados, dois RED independentes para `docs`, rótulos ausentes e erro de consulta exercitados separadamente. |
| Entrada legada interpretada como opção, tipo herdado do protótipo, título duplicado ou perda do vínculo | Conservar consumo de argumentos legados, exigir chave própria e conferir títulos, limite, commit, corpo e número, inclusive na retomada. |
| AC7.3 · Alteração inadvertida de guarda ou consumidor | Conferir motor, skill Ship, guia de releases, política de qualidade, hook de commit, validação do vínculo no CI e política do Release Please. Usar a regressão do motor e a cobertura existente do Vitest, sem duplicá-la. |
| AC7.3 · A criação de issue pode ter ocorrido mesmo sem resposta válida | Distinguir falha confirmada de ausência de confirmação. Fazer reconciliação assistida no repositório autorizado, conferindo título, autor, horário, corpo, número, estado e branch. Repetir só se confirmar ausência, reutilizar o vínculo se a issue existir e parar se a dúvida persistir. Seguir o contrato sem acrescentar automação. |
| AC7.2 · Uso de tipo documental para efeito funcional ou expectativa incorreta de versão | Conferir a matriz normativa com os cinco documentos, a skill e o guia de releases. O próprio incremento F7 é `feat`. A entrega puramente documental pode integrar sem versão. |

**Migração e volta assistida.** Aplicar o contrato F7 apenas na versão que o incluir. Automações legadas podem manter comandos e configuração. Demandas abertas preservam issue, branch, vínculo, commits e PR. Não há migração de formato de prova ou checkpoint. Em regressão, suspender a adoção da nova distribuição e restaurar a anterior aprovada pelo [procedimento de reversão da instalação](README.md#se-você-acabou-de-clonar-o-repositório). Confira a versão restaurada. Para um tipo novo já aberto, use validação e entrega assistidas autorizadas. Confira a issue, a branch inteira, o eventual PR existente, a base e a revisão vigente. Use `plan --target BRANCH_PADRÃO --run ID` quando a operação exigir promoção Git e confira a identidade da execução e da branch corrente no contexto aprovado. Para a modalidade explícita vigente, use `plan --target BRANCH_PADRÃO --report RELATORIO --context CONTEXTO` com o par aprovado para a revisão. Mantenha tipo, títulos e `Closes #N`, reutilize o PR existente e preserve hooks, revisão, CI, `quality` e política de versão. Sem prova válida, interrompa a entrega e reconcilie a revisão antes de retomar. Corrija a regressão em PR próprio sem reescrever o histórico.

**Ordem de entrega.** SDD e leituras independentes precedem RED. RED e GREEN usam a mesma suíte dirigida, com revisão completa antes do validador independente. A validação técnica é local. CI público e publicação dependem dos marcos e autorizações posteriores. [Tarefas e provas](tasks.md#f7--trabalho-e-provas).

## F8 · Arquitetura da recuperação

**Decisão de produto #16, v0.6.** Sobre 0.4.0, concentrar em `deploy` do Ship a captura da configuração e revisão anteriores, o relógio monotônico, o resultado de cada sondagem e a emissão terminal do [contrato](contracts/interface-contract.md#12-f8--resultado-do-deploy). Converter saídas controladas depois da raiz em uma finalização comum. Aguardar a compensação existente uma vez e conservar a falha primária. Reusar validação SemVer, extrator, timeout, parada alternativa anterior e controles de branch, snapshot, pull, build e start. Sem dependência adicional. Publicar o comportamento nos guias do Ship e de releases junto com a implementação.

**Riscos e alternativas.** Confiar no start pode ocultar uma instância errada. Reler apenas a configuração nova pode consultar outro serviço. Marcar a tentativa de parada antes de executá-la e invalidar a prova de quiescência antes de tentar iniciar a candidata. Sem nova prova quando necessária, bloquear reset e reinício. Um segundo mecanismo de rollback arriscaria efeitos duplicados. Separar diagnóstico restrito e resumo de campos fixos evita transportar exceções para consumidores. A janela adicional prolonga falhas e precisa de medição própria.

**Ensaio Q20.** Somente o coordenador opera no Windows em pasta descartável do projeto, com Git e origin locais, gh simulado apenas para descobrir repositório e branch main, serviço Node temporário em loopback com porta efêmera e rotas `/anterior` e `/nova`. Dados fictícios, unidade `.`, sem banco ou serviço existente. Começar cada caso com 1.0.0 verificada. Confirmar 1.1.0 no caso normal. Induzir divergência 9.9.9 na candidata e exigir retorno confirmado a 1.0.0 no caso de falha. Admitir simulação para falha do próprio retorno.

Medir externamente por etapa da primeira sondagem até 2xx com `v` e SemVer exata ou esgotamento. Para 20 tentativas somar 1.900 ms de intervalos e 5.000 ms de margem. Nova com 500 ms por tentativa tem 16.900 ms, anterior com 750 ms tem 21.900 ms. O padrão de 10.000 ms resulta em 201.900 ms antes da margem. Sem confirmação no prazo a etapa não passa. Limitar externamente cada cenário a 90 s incluindo Git e comandos. Em imprevisto interromper, restaurar se seguro, confirmar e abrir incidente na dúvida. Encerrar recursos próprios, remover somente o alvo temporário e preservar evidência local sanitizada.

**Migração e volta.** Sem conversão de configuração, dados ou checkpoints. Adaptar leitores da última linha ao resumo apenas na versão que o inclui. Preservar a instalação coordenadora das demandas abertas. Preservar previamente o pacote 0.4.0 aprovado, seu hash e o registro `.factory-install`. Em regressão, suspender adoção e promoção, preservar provas e proteger alterações locais. Seguir o [guia de retorno](README.md#f8--operação-e-recuperação) para verificar o hash aprovado, extrair à parte e reinstalar da origem 0.4.0 no mesmo destino. Exigir `--check` sem divergências e versão 0.4.0. [Desfazer a instalação](README.md#se-você-acabou-de-clonar-o-repositório) com `--rollback` restaura o estado original gerenciado e pode remover a CLI em destino inicialmente vazio. Não seleciona versão. Interromper se faltar prova ou houver divergência. Sem retomada automática. Antes de reativar consumidores legados, reconciliar serviço e dados separadamente e verificar o serviço manualmente, pois 0.4.0 não oferece o resumo.

<a id="f6"></a>
## F6 · Decisão de arquitetura para PRs

**F6.05 · Q55 B · AC6.2 e AC6.7.** O coordenador escolheu a opção A da Q55 para o P2 de [§14.1](contracts/interface-contract.md#f6). Em `ship/lib/f6-decision.mjs`, distinguir no exame comum de material o conjunto integral de `inventoryDiff` e sua projeção por presença e digest para o relatório local de produto. Aplicar o mesmo escopo em `decideF6` e `lostF6Controls`, preservando a ordem de recusa e a apuração independente de perdas em suspensão. Manter os verificadores de qualidade v1, revisão e promoções e o consumidor `ship/lib/f6-github.mjs` intactos.

Incluir o modo no relatório conflita com o validador v1. Filtrar a revisão ocultaria uma mudança de permissão. Sem dependência nova ou migração de dados, APIs, estados ou confiança. Para recuperar, restaurar a implementação anterior e reavaliar as provas originais, esperando a recusa anterior nesse caso. Não fabricar entradas nem reaproveitar elegibilidade.

**Q55 B · Seguimento dos dois P2 (AC6.2, AC6.4 e AC6.7).** Restringir a correção a `inspectLosses` e à apuração de presença em `ship/lib/f6-decision.mjs`. Em suspensão, confirmar recibo elegível, destino e identidade da prova original antes de usar os inventários reconstruídos da entrega. Derivar deles os caminhos de modo isolado. Conferir separadamente a cobertura de revisão e a presença das linhas de integração, mesmo após a primeira recusa. Somar as perdas às já apuradas sem alterar o diagnóstico.

Usar só `reference.changes` ocultaria as duas ausências. Converter todo `mismatch` em perda retiraria sucessos com dados de outra avaliação. Preservar o consumo pelo Ship conforme §14.3, sem nova interface, persistência ou migração. Se o seguimento regredir, reverter apenas essa correção, manter suspenso o avanço e reconferir as provas originais antes da retomada. A versão anterior pode omitir ambas as perdas.

**Q55 B · P2 de ausências cruzadas (AC6.2, AC6.4 e AC6.7).** Os pareceres técnico e de requisitos apontaram que exigir simultaneamente o validador atual e os retornos dos revisores em `inspectModePresence` pode interromper as duas conferências. Em `ship/lib/f6-decision.mjs`, conservar os vínculos comuns com o recibo e o relatório independente e os bloqueios por substituição comprovada. Reutilizar os caminhos reconstruídos e o isolamento por controle de `inspect`. Conferir a origem ainda identificável mesmo se faltarem os dados da outra, acumulando o resultado com `inspectPresence` conforme [§14.1](contracts/interface-contract.md#f6).

Manter a condição conjunta pode deixar um sucesso sem prova. Remover as verificações de identidade pode retirar sucesso de outra avaliação. Sem mudança no consumidor, nas dependências ou nos dados v1. Se necessário, reverter só este ajuste e manter a suspensão até reconferir ambas as origens, pois a versão anterior pode mascarar a segunda perda.

**Q55 B · P2 de retorno inutilizável (AC6.2, AC6.4 e AC6.7).** O parecer técnico de perdas cruzadas identificou que percorrer um objeto como lista interrompe `inspectModePresence` antes da conferência da integração. Capturar a exceção apenas no bloco comum mantém esse risco. Em `ship/lib/f6-decision.mjs`, restringir a iteração a listas de pareceres e isolar a identificação de revisores e validador. Preservar o bloqueio comum por execução estrangeira comprovada antes de conferir cada origem identificada, conforme [§14.1](contracts/interface-contract.md#f6).

Reutilizar o recibo e os indicadores v1 sem migração, dependência nova ou alteração em `f6-github.mjs` e `f6-publish.mjs`. Em caso de regressão, reverter só este ajuste, manter a suspensão e reconferir a autorização original antes da retomada.

**Planejamento sobre a v0.6.0, commit `128e67e`.** A F6 foi adiada antes da F7. Esta proposta substitui a atestação por comentário do proprietário e a conferência manual de cada PR comum. [Requisitos](spec.md#f6) · [Contrato](contracts/interface-contract.md#f6) · [Sequência](tasks.md#f6).

### Lacuna e escolha

A [promoção](core/wave.mjs) verifica a revisão da execução. O [handoff](core/handoff.mjs) liga a promoção a um relatório local. Hoje o servidor exige `quality`, que agrega segurança e suítes. Um PR aberto por fora não precisa apresentar os pareceres. O [Ship](ship/bin/ship.mjs) solicita auto-merge tanto em PR novo quanto na retomada. A F6 deve verificar a decisão completa antes de ambos os caminhos.

**Proposta.** O Ship da instalação confiável usa a CLI autenticada para publicar dois status de commit pelo coordenador. O servidor exige os dois mais o `quality` existente. Um status identifica a revisão e outro a validação. Eles permitem localizar a pendência, mas saem da mesma identidade. Os autores dos pareceres e o validador permanecem distintos na Fábrica.

**Dependência compartilhada.** Usar a política v1 de [§§14.2 e 14.4](contracts/interface-contract.md#f6). Em 05 conferir na distribuição extraída o consumo da política real do bootstrap, o bloqueio diante de regra ausente e a retenção enquanto houver reserva ou reconciliação, inclusive após a limpeza da adesão.

**Ordem da integração.** O Ship publica o par após a validação local, acompanha o CI por tempo limitado e só solicita integração automática do PR comum depois de três sucessos explícitos e nova conferência da revisão. O prazo acordado de 10 minutos por tentativa dá margem ao CI observado entre 122 e 188 segundos. Essa amostra não garante duração máxima. Em caso de expiração, retomar pelo PR existente. A integração pode ser imediata. O risco entre a última leitura e o merge permanece.

| Alternativa | Benefício | Limite e decisão |
|---|---|---|
| Comentário do proprietário | Identidade visível e histórico simples | Edição posterior e conferência humana recorrente. Retirar da F6. |
| Status por SHA via `gh` | Reaproveita proteção, CLI e revisão local. Sem infraestrutura permanente | Aceitável sob confiança nos escritores e no coordenador único, após ensaio. |
| GitHub App dedicada | Pode restringir a origem dos status a uma integração | Exige provisionamento e gestão de credenciais. Reavaliar ao ampliar a equipe ou exigir emissor exclusivo. Ainda exige tratar a validade por PR. |

### Decisão local e evolução dos consumidores

Em 02/04a, separar o destino esperado, fornecido pelo chamador confiável, do vínculo preservado com a prova (§14.1). Derivar ambos do relatório permitiria ao próprio candidato escolher a ponta aceita. Comparar apenas árvores também aceitaria commits distintos. O handoff atual valida execução, promoção, revisão e baseline. O Ship já valida qualidade e reconfere branch e digests na entrega. Nenhuma dessas verificações isolada estabelece o destino completo.

Manter a chamada de três argumentos usada no planejamento e na entrega com execução. Introduzir a comparação opcional no handoff e compor a decisão comum no limite entre núcleo e Ship. Reusar `validateShipQuality`, `status`, `checkReview` e `checkGates` sobre suas entradas originais. A rota direta dispensa checkpoint de promoção. A agregada requer a cadeia registrada e prova própria do conjunto. Se faltar vínculo independente, interromper e identificar o produtor afetado antes de ampliar seu contrato. Não inferir dados de provas antigas.

**F6.05 · Bases locais (AC6.2.1–3).** O coordenador preserva as capturas e projeta os recibos em dados privados de [§14.1](contracts/interface-contract.md#f6). O integrador inventaria o conjunto e o validador agregado confere a referência separadamente. O adaptador `f6-github` já repassa a prova externa, substitui o alvo esperado e reconstrói a entrega. Concentrar a seleção de perfil e a conferência por caminho em `ship/lib/f6-decision.mjs`, compartilhadas por `decideF6` e `lostF6Controls`, inclusive na verificação de presença. Extrair `ship/lib/f6-local.mjs` somente se isolar essa lógica reduzir duplicação. Reusar TDD, qualidade, revisão e gates existentes, sem dependência nova.

A referência local não cobre `review.authors`. Conferir a inclusão dos atores RED e GREEN das aprovações na lista usada por `checkParticipants` antes de aceitar o conjunto. Em `lostF6Controls`, separar o exame intrínseco de todas as promoções das comparações entre registros. Parar na primeira divergência pode ocultar uma reprovação. Reusar os verificadores sem reordenar o diagnóstico de `decideF6`.

A sequência Git continua exigindo destinos por etapa. Simular esses destinos para origens locais criaria vínculos falsos. Exigir continuidade linear apagaria o intervalo do SDD e a contribuição paralela do bootstrap. Usar diferenças relativas à fase permite reconstruir cada base sem reaplicar alterações alheias. Só a conferência independente do conteúdo resolve o risco de uma fusão descartar parte de um arquivo compartilhado. O bootstrap contribui com arquivos, sem mudar sua política ou consumir o formato privado.

**Migração e retorno.** Distribuir o leitor compatível antes de emitir a prova local. Preservar provas v1 e checkpoints. Para prova local com autoria incompleta, recompor a lista a partir das origens e do diff integral e renovar a revisão e a validação agregadas. Sem leitor compatível, referência confiável ou origem recuperável, suspender o envio conjunto, manter a distribuição anterior para fluxos compatíveis e reconstruir a prova dos registros preservados. Reabrir os controles afetados e repetir a avaliação integral antes de retomar. Nenhuma conversão automática para outra rota, alteração de autorização ou mudança de publicação.

A fatia 04a termina na decisão em memória. Em 04b, conectar os caminhos novo e de retomada ao protocolo remoto. Em 04d, avaliar separadamente a versão. Em falha antes da adesão, manter a instalação estável. Após adesão, recuperar o emissor ou restaurar e verificar a política antes de retirar a candidata (§14.4).

**F6.04c · Adesão e retorno.** Manter a decisão local em `decideF6` e `checkPolicy` e o transporte em `runF6`, com relógio e transporte simuláveis. Ler separadamente o projeto, as regras efetivas e a proteção clássica. Quando habilitada, consultar também a proteção clássica completa. Preservar a origem de `quality`. Distinguir os modelos da base e da candidata conforme as condições de confiança abaixo. Confirmar a integração no alvo antes de aplicar. Aplicar o delta autorizado sob reserva exclusiva e durável junto da política confiável, com a exceção de limpeza local de Q49 A abaixo. Reconferir o digest e as precondições antes de escrever e reler após cada efeito.

Comparar as proteções independentes em vistas temporárias da leitura, do registro e da reserva. Preservar os originais e as origens. Na retomada, comprovar a fronteira da reserva com o hash de `expected`, `record`, `ruleset` e `protection` do estado verificado. Se necessário, reproduzir somente a apresentação anterior dos checks que a evidência persistida permite comprovar. Manter os demais dados da leitura, inclusive o registro ausente após limpeza. Validar a nova proposta separadamente. Uma referência histórica incompleta exige reconciliação pelo responsável. Conservar a reserva e o emissor até confirmar a proteção e a ausência da adesão conforme [§14.4](contracts/interface-contract.md#144--contrato-do-release-bootstrap).

**F6.04d · Versão na fronteira comum.** O coordenador confirmou o perfil Node da raiz e a decisão de versão separada. A restrição a produto de 04a/04b vale na entrega comum. Para o PR gerado, usar apenas a retomada pelo URL e o [contrato comum](contracts/interface-contract.md#f6). A classificação precede qualquer escolha do legado. Indícios contraditórios bloqueiam. A configuração da base confiável determina as referências e o conjunto esperado. Uma lista fixa de branches ou arquivos aceitaria mudanças de comportamento dentro dos gerados.

- No adaptador existente do Ship, confrontar os dados atuais do PR e os blobs dos dois commits com a avaliação independente. Levar a comprovação dos gerados à decisão em memória, sem confiar em um indicador fornecido pelo candidato. Desde a primeira consulta de versão, preservar os dados de destino e de auto-merge para conferir o escopo do desarme. Se o título não for textual, sinalizar leitura inconclusiva e suspender a comparação do título. Interromper a leitura inteira deixaria um pedido armado. Comparar um valor substituto poderia invalidar os dois controles. Manter a leitura de produto e os transportes existentes, sem novas camadas ou dependências.
- Em `decideF6`, restringir a dispensa de RED/GREEN ao perfil direto comprovado, inclusive na análise de perdas. Manter verificadores v1, revisão, validação e recibos. O coordenador conserva as medições originais de AC6.3.2 e fornece os registros aninhados de §14.1 no JSON privado existente. Em cada leitura, comparar a prova inteira do ensaio com o vínculo da validação e, para reutilização, com o recibo. Na suspensão, distinguir a execução original da substituta pelo vínculo com o recibo. Ignorar toda divergência ocultaria perda na instalação original. Restringir esse tratamento à apuração de perdas do ensaio de versão, sem alterar elegibilidade. Identificadores soltos exigem nova prova. O Ship depende da origem confiável dessas medições e não repete a instalação. Duplicar a decisão num publicador de releases permitiria divergência entre avaliação e retirada.
- Na retomada de versão pelo publicador existente, separar a decisão de avançar do desarme e da retirada conforme [§14.3](contracts/interface-contract.md#f6). Cruzar as perdas com o histórico remoto de cada controle e o recibo. Esperar o par verde ou o desarme para apurar perdas deixaria um sucesso parcial inválido em vigor. Reconciliar cada efeito pela leitura remota. Revalidar antes do último verde e devolver o estado ao coordenador. Somente no simulador de `tests/f6-version.test.mjs`, representar a consulta externa à decisão e ao relógio antes e depois de `reconcile` para detectar mudanças durante a espera. Nenhum novo comando, serviço ou mecanismo de merge.

**Transição e recuperação.** Sem migração de política, relatórios, checkpoints ou recibos de produto. O bootstrap continua fornecendo proteção v1. Obter prova inédita para versão. Em interrupção, preservar intenções e recibos, reler efeitos e resolver a suspensão conforme §14.3. Se a distribuição anterior só reconhecer produto, reter a versão até recuperar uma distribuição compatível sem relaxar a proteção. Em 05 integrar e conferir o pacote efetivo. Em G6 verificar a operação autorizada. Até lá simular localmente PR, Git, relógio, pacote e retorno.

**Execução de 04b.** Substituir as duas chamadas incondicionais de `enableAutoMerge` por uma fronteira comum de entrega, também usada por `reconcile`. Separar relógio, armazenamento privado e transporte da decisão de 04a. Usar Node nativo e incluir os módulos em `package.json`. A CLI extraída chama `gh` e `git` reais na operação autorizada. Nos ensaios locais, simular ambos. Confiar na cópia do inventário avaliado ocultaria diferenças na entrega. Reconstruir a comparação pelos objetos conforme [§14.1](contracts/interface-contract.md#f6).

**Segunda rodada de 04b.** No adaptador GitHub, separar leitura de identidade, eventos e histórico do par da consulta de CI. Na publicação, persistir a suspensão assim que detectada, sob a reserva da ponta, antes de devolver uma recusa. Consultar só os PRs ainda abertos perderia a evidência de compartilhamento. Comparar o JSON bruto permitiria renovar uma aprovação por simples mudança de ordem. Usar o vínculo privado de [§14.2](contracts/interface-contract.md#f6) também no caminho de confirmação após merge.

**Retirada por origem em 04b (AC6.4).** Reutilizar as regras e a leitura segura do verificador v1 para distinguir as faltas no relatório independente. Interpretar a mensagem ou atribuir toda recusa de qualidade ao material comum pode invalidar uma validação íntegra. Antes da validação suplementar, conferir a cobertura dos mapas com os inventários disponíveis conforme [§14.3](contracts/interface-contract.md#f6). Percorrer só as entradas restantes oculta omissões. Acumular perdas simultâneas para a retirada sem reler o relatório nem mudar a decisão conjunta, a precedência dos erros ou os retornos dos consumidores v1.

Em `ship/lib/f6-decision.mjs`, reutilizar `verifyTarget` de `core/handoff.mjs` ao selecionar o recibo em `inspectLosses` e ao vincular o relatório em `inspectQuality`. A igualdade integral descarta recibos por anotações irrelevantes. Comparar diretamente `expected` com `proven` não confirma a identidade do recibo. Conservar o núcleo, os formatos e os dois caminhos do adaptador GitHub, inclusive `lostF6Controls` quando a reconstrução falhar.

Manter por efeito a intenção, o último estado confirmado e a resposta reconciliada. Uma falha de transporte na retirada não impede o desarme autorizado. Preservar a cadeia de recibos ao renovar. Se faltar evidência para atribuir um efeito anterior, suspender para reconciliação sem descartar o histórico. Manter a entrada inicial e os consumidores v1 sem migração. A reserva de publicação não substitui a de recuperação do bootstrap. Em 05, conferir a política produzida por 04c e a recomposição das árvores isoladas e da documentação na distribuição.

**Q59 A · Q60 A · Q61 A · Q62 A · Q63 A · Q64 A · Q65 A · AC6.4.** Em `ship/lib/f6-publish.mjs`, separar a intenção durável de retirada da autorização de cada POST. Reutilizar as leituras de PR, compartilhamento e histórico e a reconciliação do recibo de §§14.2–3. A leitura inicial fica obsoleta entre efeitos. Interromper o laço de publicações em caso de dúvida, preservando a tentativa independente de desarme no escopo vigente. A releitura reduz a janela de corrida sem garantir atomicidade. Recuperar pelo recibo v1, mesmo após perda da resposta.

Em `withdraw`, manter a invalidação de `observe` via `service.target` e `suspend(null)` para impedir reuso da prova vencida. Persistir merge e suspensão na própria leitura, pois a próxima pode falhar. Para 1c, o publicador indica explicitamente ao transporte de `ship/lib/f6-github.mjs` a retirada autorizada de sucesso confirmado. Inferir por `failure` confundiria a negativa inicial com a retirada. Classificar os bytes antes do JSON conforme §14.3. Separar a resposta de eventuais erros de `save()` no `finally`, que podem mascarar a divergência.

Em `ship/lib/f6-publish.mjs`, unificar a persistência de 1a, 1c e 1d em `observe` e `withdraw`, inclusive na reabertura e na confirmação recuperada por `reconcileHistory`. Guardar a imagem durável antes de mutar o recibo. Conferi-la sob reserva como condição de cada substituição desde a primeira, inclusive em `suspend(null)` e na recuperação. Após erro pontual, se ainda vigorar a imagem anterior, repetir de forma limitada apenas a persistência necessária à suspensão, revogação e pendência, mantendo o mesmo `suspendedAt` calculado para o evento. Se a substituição própria já ocorreu, reconhecê-la sem repetir a escrita. Condicionar a recuperação a `withdrawalResponseLost` deixaria o desarme dependente da resposta. Reservar o sinal à decisão de continuar após perda. Antes de reconciliar, distinguir a última intenção própria comprovadamente durável de alterações em memória, inclusive se falhou a gravação da resposta. Se falhar a gravação da intenção, da resposta ou da confirmação, interromper novos POSTs de status. Aproveitar o histórico disponível para confirmar efeitos. Em toda saída sem confirmação persistida, mesmo se a consulta falhar, realinhar o recibo usado no desarme à última imagem durável sob a mesma reserva. Aceitar apenas a imagem própria anterior ou a substituição própria comprovada por releitura, inclusive a confirmação com ID. Recuperar só a cópia da intenção deixaria `checkReceipt` comparar o disco com alterações voláteis. Restaurar às cegas perderia uma confirmação ou sobrescreveria mudança alheia. Em caso de divergência ou reserva perdida, suspender sem sobrescrever. Preservar a suspensão e passar pelo mesmo `checkReceipt` e pelas verificações de autoridade para desarmar e conferir o PR. Recuperar o restante por `reconcile` com histórico completo, sem reabrir o laço após nova gravação. Sem novas dependências, migração de política ou recibo v1 ou mudança de CLI. Manter os comparadores de §14.4.

Para 1e–1g, separar em `ensureReceipt` a construção em memória da gravação. Uma imagem provisória permitiria reutilizar a avaliação após falha. Em `suspend(null)`, aplicar a recuperação acima também à ausência comprovada. Em `observe`, identificar a confirmação recuperada por `reconcileHistory` antes de salvar e conservar a recusa específica após realinhar e tentar o desarme. Propagar conflitos de reserva ou recibo sem expor o erro bruto. Em `save`, incluir a preparação do temporário na limpeza, registrar a criação exclusiva e fechar antes de remover. Uma colisão de nome não dá propriedade. Manter separado o ciclo das reservas.

Q64 A (1e, 1f, 1h) tratou a ausência de recibo. S1 de Q65 A confirmou que um desarme real pode criar recibo inelegível sem suspensão. Condicionar a consulta à ausência deixa a prova antiga reutilizável após rearme. Em `observe`, manter `finish` para merge consumado e conferir proteção, emissor, PR interno, ponta, classe e componente de versão antes de autorizar o desarme. Mover a consulta comum a `service.target` e a comparação de geração para antes das saídas por `disarmAndStop` (§14.2). Uma chamada por observação evita leituras duplicadas com resultados divergentes. Preservar as reconferências por efeito em `withdraw` e as leituras de confirmação. Não antecipar a saída de elegíveis que precisam apurar perdas pelo histórico, mesmo em rascunho. Conservar versão manual, produto automático elegível e legado separado. Desarmar primeiro pode gravar uma imagem sem suspensão e bloquear nova tentativa após `EIO`. Reusar `suspend(null)` e a recuperação de §14.3 antes do desarme devido. Falha de leitura não libera publicação nem cancela esse desarme. No seguimento S3, compor o diagnóstico em todas as saídas da recuperação de `observe`. Conservar a recusa segura de `finish` ou a pendência da retirada histórica antes de realinhar com `store.check()`. Ao sair da releitura do desarme, mesmo com erro ou pedido ativo, conferir novamente imagem e propriedade sob a reserva. Consultar apenas o conflito já registrado perde mudanças durante `service.pull`. Conservar o merge observado e a orientação de suspensão antes de `save`, pois o conflito pode impedir a gravação. No desarme devido, preservar a ordem das verificações e a releitura obrigatória do PR mesmo se a escrita recusar o efeito. Incorporar a falta de confirmação quando aplicável (§14.3). Estender a composição até a saída de `delivery` para `ship` e `reconcile`. Uma exceção de `store.release()` no `finally` pode substituir toda a recusa de `publish`. Manter a limpeza sob verificação de propriedade e combinar sua eventual falha com o resultado anterior, inclusive nas demais recusas. Sem recusa anterior, a falha continua visível. Reusar as verificações e recusas existentes, sem nova infraestrutura. Compor apenas causas seguras, sem inferir efeitos, repetir operações ou alterar autorização, elegibilidade e reavaliação. Sem migração de política ou recibos v1. Retomar por `reconcile` após resolver a causa, sem repetir efeitos. Se a correção falhar, suspender a promoção, preservar recibos e reservas e retornar à base local conferida para revisão. Manter bloqueada a reutilização de provas afetadas até reavaliação vinculada (§14.2).

**F6.05 · S3 · Q66 A · Q66.1–4.** Na mesma fronteira local de publicação, aplicar a [tabela de §14.3](contracts/interface-contract.md#143--mudança-e-retirada). Em `withdraw`, conservar a causa segura e a pendência assim que surgir a incerteza. Construí-las só ao retornar de `disable` perde ambas se a tentativa falhar. Usar a mesma composição na retomada histórica e em `recover`. Tratar a falha de `service.pull` na confirmação do desarme mesmo sem retirada anterior. Filtrar apenas exceções de recusa deixa escapar a incerteza de transporte. Preservar merge observado antes da gravação e conferir ao sair mesmo se a recuperação falhar.

Em `checkOwner` e `verify`, separar a interrupção por leitura inconclusiva da constatação por ausência ou comparação efetiva. Pré-marcar perda ou divergência antes de ler produz falso conflito e pode impedir a limpeza legítima. Não adotar a imagem incerta. Em `release`, manter a prova independente de propriedade antes de remover, distinguindo erro nessa prova de erro ao remover. Conservar os avisos até a saída de `delivery`. Sem novas tentativas, dependências, infraestrutura ou migração v1. Permanecem Q26, Q45 e a recuperação acima. Em dúvida, preservar o estado, resolver a causa e reconferir antes de retomar.

**F6.05 · S3 · Estabilização após Q66 (I1–I7).** Restringir a refatoração a `ship/lib/f6-publish.mjs`. Em cada chamada de `delivery`, manter fatos transitórios separados do estado que decide efeitos. Em `observe` e `withdraw`, reter a causa antes de qualquer operação falível e capturar a recusa segura de `service.target` antes que o tratamento genérico a descarte. Atualizar pendências por controle e por desarme segundo as confirmações existentes, inclusive em `disable` e `recover`. Preservar os sinais que interrompem POSTs. Em `verify`, usar a imagem anterior e o tipo observado antes de classificar a falha inicial ou posterior. Sem leituras adicionais.

Conservar o prefixo de `finish` e os fatos de merge antes de salvar. Após a conferência final e `release`, compor uma vez na saída de `delivery` conforme [§14.3](contracts/interface-contract.md#143--mudança-e-retirada). Identificar cada fato por significado e contexto. Unir textos de exceções inteiras pode repetir trechos, perder a causa antes do desarme ou expor dados. Manter o retorno normal e a recusa pública consumidos por `ship/bin/ship.mjs`. Sem nova dependência ou migração. Em regressão, suspender promoção, retirar apenas a mudança local de diagnóstico e conservar recibos e reservas. A base ainda pode omitir avisos. Reconferir os fatos antes de retomar por `reconcile`.

**Corretiva única `d2aa6ec3`.** Registrar cada fato seguro na origem, antes da próxima operação falível. Depender de um `catch` específico perde causas quando a recuperação prossegue. Percorrer todos os consumidores até a composição única de `delivery`.

- Em `readProof`, reter o motivo seguro da inelegibilidade tanto em `observe` quanto em `confirmMerge`, sem antecipar nem repetir a leitura condicionada. Manter o prefixo de `finish` antes da primeira gravação e registrar o CI pendente ao receber `service.integrated`, antes de `save`. Conferir também retorno normal e falha na limpeza.
- Em `checkReceipt`, registrar a recusa de política quando comprovada, antes de lançar. Revisar chamadas diretas e `write` na entrada e dentro do `try` do desarme, incluindo gravação, retirada, desarme, merge e recuperação. Conservar interrupções, realinhamento e releitura.
- Em `verify`, só `image === undefined` indica imagem ainda indeterminada. `null` representa ausência comprovada. Aplicar a distinção em carga, conferência, primeira gravação, substituições e saída.

**F6.05 · Q67 A · Correções locais sobre 319b64e8.** Manter as três decisões nas fronteiras do [contrato F6](contracts/interface-contract.md#f6).

- **Q67.1** Em `ship/lib/f6-publish.mjs`, a saída de `observe` por `scheduled` ignora histórico e prova. Encaminhar o rascunho elegível à reconciliação e à apuração mesmo sem suspensão prévia. Encerrar pelo desarme devido também quando nada se perdeu. Apenas remover a saída arriscaria permitir avanço. Reutilizar as guardas de titularidade e a recuperação de §14.3.
- **Q67.2** Em `ship/lib/f6-decision.mjs`, a igualdade literal entre IDs interrompe a inspeção das duas origens. Comparar com o validador do recibo na apuração de perdas de modo. Normalização global relaxaria a concessão.
- **Q67.3** Em `release-bootstrap/scripts/f6.mjs`, separar falha da consulta de incompatibilidade comprovada na normalização. Preservar a classificação interna de `inspect` até a saída de `runF6`. Corrigir só a decisão pura deixaria a captura genérica apagar a causa. Não classificar por texto de exceção externa.

Sem migração de recibos, política ou CLI. Em regressão, suspender o fluxo afetado, preservar reservas e intenções e reconciliar o estado confirmado antes de retomar com versão compatível. Não reproduzir efeitos nem liberar proteção por reversão local.

O perfil S1 mediu cerca de 12,6 s dos 24,8 s nos casos 65–144. Separá-los em `tests/f6-suspension.test.mjs` e compartilhar os auxiliares de publicação com registro único como em `ship-run` reduz a carga por arquivo. Evitar que a importação registre a suíte vizinha ou compartilhe estado mutável. Medir a execução conjunta, pois o perfil anterior não garante o prazo. A divisão é interna à prova e preserva limites, processos reais e consumidores.

**F6.05 · Q68 A · Q68.1–2.** Sem reserva, a captura de `ProtectionError` em `runF6` projeta Q67.3 antes que `propose` ou `transitionPlan` veja o vínculo. Em `release-bootstrap/scripts/f6.mjs`, resolver a precedência na falha de `inspectProtection`, onde destino e política já são conhecidos. Reusar `readBinding` e a classificação existente de PID e pendência aplicável sem leitura completa, conforme [§14.4](contracts/interface-contract.md#f6). Limitar essa decisão a bloqueios. Um retrato parcial não sustenta proposta nem retomada.

Antecipar e reutilizar o vínculo no sucesso perderia mudanças durante as consultas. Manter as leituras válidas e a conferência final no lugar. Sem infraestrutura, dependência ou migração de estado v1. Em regressão, suspender a operação, preservar vínculo, reserva e emissor, reverter apenas a alteração Q68 e reconciliar antes de retomar.

**F6.05 · Q69 A · Q69.1–2.** Em `inspectProtection`, exigir que o par normalize após retirar `users` pressupõe divergência única. Uma diferença em `strict` ou nos emissores persiste e mascara o conflito. Em `release-bootstrap/scripts/f6.mjs`, preservar o sucesso de `normalizeProtection` e, só no diagnóstico da falha, separar validade individual de compatibilidade conforme [§14.4](contracts/interface-contract.md#f6). Reusar em memória a normalização de `lib/f6-policy.mjs` onde aplicável, respeitando os campos próprios de cada fonte. Completar lacunas com a outra fonte poderia converter insuficiência em divergência. Enumerar combinações repetiria o defeito.

Manter `ProtectionError`, a precedência de Q68 e a conferência final do vínculo no sucesso. Nenhuma projeção diagnóstica alimenta proposta, histórico ou autorização. Sem infraestrutura, dependência nova, consulta adicional ou migração v1. Em regressão, suspender a operação, preservar reserva, vínculo e emissor, reverter apenas a mudança Q69 e reconciliar antes de retomar.

**F6 · Q127 · DRAFT · P1 e P2 · AC6.3/4/7 · §14.3.** Proposta para revisão após bloqueio 140. Em `ship/lib/f6-publish.mjs`, usar uma decisão comum na preparação, entrega e recuperação das duas entradas, da consulta à gravação e confirmação.

- **Q127a** Antes de reservar pela ponta atual, procurar o PR em todos os recibos e níveis de `previous`. Selecionar a reserva original por merge ou intenção vigente e reconferir a imagem sob trava. Sem vínculo, reservar pela ponta e repetir a seleção. Separar dono da decisão e destino do desarme. Manter recibo mínimo e raiz para alvo próprio. Para destino distinto comprovado pelo desarme, usar `otherBaseMerge` inelegível, inclusive se mudar o PR. Nunca sobrescrever outro vínculo. Em conflito de armazenamento, recusar e escalar antes de ampliar escopo.
- **Q127b** Aplicar o contrato v1 por PR antes de escolher a ação. Usar só a última operação global oculta pendências ou recupera desarme encerrado. Manter o caminho da evidência para confirmação isolada e a decisão vigente para renovação via `ship/lib/f6-github.mjs`. Em falha reler sob reserva e reconciliar por leitura antes de qualquer efeito. Sem migração ou dependência nova.

**F6 · Q126 · DRAFT · P1 · AC6.3/4/7 · §14.3.** Em `.factory/runs/f6-operacao/`, `bloqueio139.json` e `antes-da-reserva139/{leituras,externo,externo-aprovado}.json` mostram reuso da aprovação e segundo desarme após merge.

- **Q126a** Em `ship/bin/ship.mjs`, manter a guarda de versão e a conferência antes de editar ou fazer push. Compartilhar entre preparação e entrega a localização do recibo e a reserva em `ship/lib/f6-publish.mjs`. Em `ship/lib/f6-github.mjs`, observar a identidade antes da classificação em `prepare`. Adiar até a entrega perde a divergência transitória.
- **Q126b** Em `recordMerge` e na recuperação sob reserva, conferir o destino integral da intenção de desarme externa de produto. Exigir pedido próprio excluiria esse caso. Aceitar só o número confundiria alvos. Conservar a raiz A e registrar B inelegível em `otherBaseMerge` quando só a base mudar. Com recibo mínimo, vincular B sem criar aprovação. Após falha, reler o recibo, respeitar a suspensão ou o merge terminal e consultar apenas o SHA faltante nesse destino. Sem migração ou nova dependência.

**F6 · Q125 · DRAFT · P2 · AC6.3/4/7 · §14.3.** Em `.factory/runs/f6-operacao/`, `bloqueio138.json` e `contraste-aberto138.json` mostram que a guarda de ponta interrompe Q124b antes dos eventos nas duas entradas. Omitir 42 no simulador mascara a falha.

Em `ship/lib/f6-publish.mjs`, sob a trava de Q124, restringir a leitura histórica em `recordMerge` à confirmação local do SHA ausente na evidência já vinculada. Em `ship/lib/f6-github.mjs`, compartilhar a validação real de destino, histórico e evento com a via ativa. Elegibilidade, publicação e pedido de merge exigem ponta exclusiva. O desarme protetivo autorizado independe dessa exclusividade e exige destino e autoridade vigentes. Uma exceção geral para PR integrado enfraqueceria as consultas ativas. Em falha, reler o recibo durável e repetir só a consulta. Sem migração, dependência nova ou mudança de v1, versão ou bootstrap.

**F6 · Q124 · DRAFT · P1 e P2 · AC6.3/4/7 · §14.3.** A coordenação autorizou um ciclo local sem promoção. Em `.factory/runs/f6-operacao/`, `bloqueio137.json`, `ameacas137.json` e `anterior137.json` registram novos desarmes e confirmação perdida após renovação.

**Q124a–b** Em `ship/lib/f6-publish.mjs`, sob a trava de `delivery`, compartilhar entre entradas e recuperação a busca por repositório e PR antes de `reserve`. A decisão atual pode ocultar integrações antigas. Percorrer toda a cadeia `previous`, inclusive `previous.previous`, verificando raiz e `otherBaseMerge` em cada nível. Manter a reserva original e o caminho da evidência separados da decisão vigente. Em `recordMerge`, validar alvo e histórico pelo serviço existente antes de completar somente essa evidência. Promover o registro antigo trocaria a decisão de PR. Em erro reler o estado durável e retomar por consulta sem repetir efeitos. Reusar v1 sem migração ou dependência nova. Preservar versão e bootstrap.

**F6 · Q123 · DRAFT · P1 e P2 · AC6.3/4/7 · §14.3.** A coordenação autorizou um ciclo local sem promoção. Em `.factory/runs/f6-operacao/`, `bloqueio136.json`, `ameacas136.json` e `raiz136.json` documentam quatro desarmes após troca de ponta e duas gravações de D contra evento C na raiz.

**Q123a–b** Em `ship/lib/f6-publish.mjs`, resolver sob trava em `delivery` o vínculo terminal pelo PR antes de `reserve`. Depender só de `pendingProduct` perde integrações na raiz e filtrar apenas por ponta confunde PRs. Em `recordMerge`, compartilhar a conferência tardia do alvo e histórico antes de preencher qualquer dos dois registros. Validar depois da gravação pode impedir a correção. Reusar serviço e recibo v1 sem migração ou dependência nova. Em erro recuperar o vínculo durável, preservar a classificação e retomar por leitura. Manter versão e bootstrap.

**F6 · Q122 · DRAFT · P1 · AC6.3/4/7 · §14.3.** A coordenação autorizou um ciclo local sem promoção. Em `.factory/runs/f6-operacao/`, `bloqueio135.json` e `ameacas135.json` apontam a dependência da base atual em `mergeKnown`. Em `termino135.json`, B conteve ações, mas A e C permitiram oito desarmes. Em `duplo135.json`, quatro recibos aceitaram outra integração.

**Q122a–b** Em `delivery` de `ship/lib/f6-publish.mjs`, centralizar a precedência do merge pelo PR vinculado nas vias normal e de erro. Reservar a comparação com o alvo exato para confirmar a evidência original em `recordMerge`. Corrigir só o desarme deixaria aberta a gravação de outro SHA. Reusar reserva e recibo v1, inclusive `otherBaseMerge`, sem migração ou dependência nova. Em falha, recuperar o vínculo durável e reconciliar por leitura, sem repetir efeitos. Preservar versão e bootstrap.

**F6 · Q121 · DRAFT · P1 · AC6.3/4/7 · §14.3.** A coordenação autorizou um ciclo local sem promoção. Em `.factory/runs/f6-operacao/`, `bloqueio134.json` e `ameacas134.json` identificam a lacuna na primeira releitura. `durante134.json`, `restaurado134.json` e `rearme134.json` documentam a sequência até o risco de novo auto-merge indevido.

**Q121a–b** Em `delivery` de `ship/lib/f6-publish.mjs`, decidir pela pendência v1 vigente a cada leitura sob reserva, inclusive em erro. O valor inicial de `resuming` descreve a entrada e perde intenções gravadas depois. Reusar guardas comuns sem forçar retomada global, que confundiria o alvo original com o do desarme após avanço da base. Em falha, reconciliar recibo durável e PR antes de repetir, preservando suspensão. Sem migração ou dependência nova. Manter demais retiradas e desarmes, posição de versão e bootstrap.

**F6 · Q120 · DRAFT · P1 e P2 · AC6.3/4/7 · §14.3.** A coordenação autorizou um ciclo local sem promoção. Em `.factory/runs/f6-operacao/`, `bloqueio133.json`, `ameacas133.json` e `pronto133.json` mostram que filtrar por `armed=false` perde a proteção após Q99.7 e permite desarme indevido ou anúncio alheio. Buscar qualquer tentativa antiga reabriria ações encerradas.

**Q120a–b** Em `delivery` de `ship/lib/f6-publish.mjs`, compartilhar entre seleção, releitura sob reserva e recuperação de erro a decisão v1 do contrato sobre o pedido vigente e seu histórico. Reusar Q119 desde a primeira observação, sem duplicar guardas por entrada. Se leitura ou gravação falhar, preservar suspensão e reconciliar recibo durável e estado remoto antes de repetir. Sem migração, dependência nova ou mudança em versão, bootstrap, corpo do PR ou envio da branch.

**F6 · Q119 · DRAFT · P1 e P2 · AC6.3/4/7 · §14.3.** A coordenação autorizou um ciclo local sem promoção sobre Q118, Q117, Q99.18, Q116 e Q99.17. Em `.factory/runs/f6-operacao/`, `bloqueio132.json` e `ameacas132.json` registram a divergência entre `repeticao132.json` e as entradas de `ship` em `entrada-ship132.json` e `cli-ship132.json`. Restringir a busca a `reconcile` expõe a primeira leitura a desarme indevido na recuperação de erro e anúncio alheio.

**Q119a–b** Em `delivery` de `ship/lib/f6-publish.mjs`, selecionar a intenção de produto pendente pelo PR antes da leitura comum. Reutilizar a seleção, reserva e reconferência do recibo v1 e a recuperação Q116–118 até confirmação, inclusive em erro e após desarmes sucessivos. Duplicar guardas por comando permite nova divergência. Em falha de leitura ou gravação, preservar a suspensão e retomar pelo recibo durável e estado remoto. Sem dependência nova ou migração. Preservar política, restrições de versão, preparação, entrega sem pendência, demais retiradas e desarmes, gestão do corpo e envio da branch.

**F6 · Q118 · DRAFT · P1 e P2 · AC6.3/4/7 · §14.3.** A coordenação autorizou um ciclo local sem promoção sobre Q117, Q99.18, Q116 e Q99.17. Em `.factory/runs/f6-operacao/`, `bloqueio131.json` e `ameacas131.json` apontam perda do vínculo na transição de `merge` para `disable`. `pendente131.json` e `repeticao131.json` mostram desarme indevido e anúncio alheio.

**Q118a–b** Em `ship/lib/f6-publish.mjs`, reconhecer em `pendingProduct` o pedido original até confirmação, inclusive após sucessivos desarmes pendentes vinculados. Selecionar e reconferir o recibo sob reserva. Reutilizar Q116 para observar identidade antes da classificação e Q117 para validar cada tentativa, inclusive em recuperação. Depender só da última operação exclui a retomada. Aceitar qualquer desarme capturaria retiradas independentes. Evitar guardas duplicadas e autoridade residual após erro. Sem dependência nova ou migração v1. Após falha de gravação ou leitura, retomar pelo recibo durável e estado remoto, sem inferir confirmação da resposta ao comando. Manter suspensão até reavaliação vinculada.

**F6 · Q117 · DRAFT · P1 · AC6.3/4/7 · §14.3.** A coordenação aprovou um ciclo local sobre Q99.18, Q116 e Q99.17 sem promoção. Em `.factory/runs/f6-operacao/`, `bloqueio130.json` e `ameacas130.json` identificam a recusa antecipada de Q116b. Em `avanco130.json`, duas retomadas deixam o pedido ativo apesar da suspensão. Em `avanco130-antes.json`, a primeira já o desarma. Sem avanço, ambas as revisões confirmam o pedido.

**Q117a–b** Em `ship/lib/f6-publish.mjs`, manter observação e suspensão sob reserva antes da classificação. Evitar que a recusa antecipada ou a igualdade integral na retomada impeçam alcançar o desarme v1 por avanço exclusivo. Reutilizar a validação do PR, a proteção atual e a reconfirmação de autoridade desse caminho. Ignorar o SHA revalidaria prova vencida e duplicar o desarme arriscaria divergir na recuperação. Sem migração de recibos ou consumidores. Após falha de gravação ou resposta incerta, reconciliar pelo estado durável e releitura remota, preservando a pendência sem presumir sucesso ou repetir efeito confirmado. Exigir reavaliação vinculada à geração atual para substituir a decisão suspensa.

**F6 · Q99.18 · DRAFT · P2 · AC6.4/7 · §14.3.** A coordenação registrou em `.factory/runs/f6-operacao/decisao129.json` regressão independente após Q116. Na mesma pasta, `q65-129-red.log` e `controles129-local.log` mostram zero consultas no caso Q65 1f, única falha em 755 casos.

Em `ship/lib/f6-publish.mjs`, limitar a correção à entrada de `delivery` em `reconcile`. Se o diretório interromper `findRequest`, usar a consulta existente do PR solicitado e encerrar com a recusa prevista. Ignorar a entrada permitiria avançar sem recibo confiável. Antecipar a consulta para todos duplicaria leituras ou perderia a observação sob reserva de Q116. Sem dependência nova ou migração v1. Em regressão, retirar só o ajuste local e manter o bloqueio, sem tocar nos recibos. Base cumulativa Q99.17 e Q116 sem promoção.

**F6 · Q116 · DRAFT · §§14.3–14.4.** Sobre Q99.17 sem promoção, a coordenação elevou Q116a de P2 para P1 e manteve Q116b em P2 conforme `.factory/runs/f6-operacao/bloqueio128.json`. Na mesma pasta, `ameacas128.json` registra a análise e `regra-ilegivel128.json`, `regra-local128.json` e `retoma-merge128.json` isolam os casos.

**Q116a · AC6.5/7** Em `ship/lib/f6-github.mjs`, alinhar a guarda das regras efetivas e a leitura comum das duas fontes. Aceitar qualquer valor verdadeiro pode liberar o legado. Recusar na primeira entrada inválida pode ocultar indícios de adesão nas demais. Preservar a precedência desses indícios antes de concluir sobre legibilidade.

**Q116b · AC6.3/4/7** Em `ship/lib/f6-publish.mjs`, reutilizar a observação Q115 e a suspensão sob reserva da intenção própria na retomada. Esperar a classificação perde evidência recusada. Concluir pelo estado integrado antes do confronto produz aviso falso. Associar por SHA isolado atingiria outro PR.

Sem nova dependência ou migração v1. Corrigir a fonte ilegível e repetir a conferência. Retomar pendência por `reconcile`, preservando suspensão e recuperação de gravação Q113. Manter Q26, Q45, Q105–115, Q99.17, bootstrap e versão separada.

**F6 · Q99.17 A · DRAFT · AC6.3/4/5/7 · §§14.3–14.4.** Após promoção 29 aprovada, a revisão integral bloqueou por dois P2. A coordenação delimitou um ciclo local em `.factory/runs/f6-operacao/decisao127.json`, com reproduções em `metadados127.json` e `aviso-integracao127.json` na mesma pasta.

**Q99.17a** Em `f6-github.mjs`, aplicar a mesma comparação integral sem distinção de caixa aos campos de contexto locais e remotos nos dois exames. Buscar trechos no JSON inclui URLs e sufixos. Manter guardas de leitura e precedência dos indícios reais. **Q99.17b** Em `f6-publish.mjs`, usar a divergência observada após pedido do produto para interromper antes de `finish`. Esperar por `recordMerge` permite aviso falso. Manter suspensão sob reserva e precedência do merge próprio.

Sem dependência nova, migração v1 ou alteração de versão e bootstrap. Preservar Q26, Q45 e Q105–115. Reconciliar adesão real, corrigir fontes ilegíveis e retomar por `reconcile` se faltar resposta, sem revalidar aprovação suspensa.

**F6 · Q115 A · DRAFT · AC6.3/4/7 · §14.3.** A coordenação delimita um ciclo local pelo P2 de `.factory/runs/f6-operacao/bloqueio126.json`, reproduzido em `ameacas126.json` e `merge-destino126.json` na mesma pasta. Em `ship/lib/f6-publish.mjs`, preferir ajustar apenas a ordem em `observeRequestDestination`. O retorno antecipado por `merged=true` oculta divergências e permite reutilizar aprovação vencida. Comparar primeiro os campos já observados pelo adaptador, sem depender do sucesso da classificação. Suspender por mera indisponibilidade bloquearia retomadas legítimas.

Sem dependência nova ou migração v1. Retomar por `reconcile` com destino e autoridade reconfirmados, respeitando a suspensão. Preservar Q26, Q45, Q105–114, inclusive incerteza e falha de gravação Q113, aviso local Q114, desarme e retirada independentes, filtro Windows e bootstrap.

**F6 · Q114 A · DRAFT · AC6.3/4/7 · §14.3.** A coordenação delimita um ciclo local sobre Q112 e Q113 sem promoção pelos dois P2 de `.factory/runs/f6-operacao/bloqueio125.json`, com evidências em `ameacas125.json`, `destino-adaptador125.json` e `desarme125.json` na mesma pasta.

**Q114a** Em `ship/lib/f6-github.mjs`, permitir ao publicador observar campos conhecidos na releitura pós-pedido antes de `classify`. Esperar o retorno de `pull` perde divergências na recusa. Usar a observação apenas para suspender sob reserva, sem relaxar a classificação nem suspender por falta de leitura.

**Q114b** Em `ship/lib/f6-publish.mjs`, separar falha de persistência de falha remota em `disable`. Aplicar a comparação de imagens próprias de Q113a, preservar o aviso e reler independentemente. Repetir a ação arriscaria duplicá-la. Retomar por `reconcile` com autoridade e destino reconfirmados. Sem dependência nova ou migração v1. Preservar Q26, Q45, Q105–113, filtro Windows, bootstrap e independência entre desarme e retirada.

**F6 · Q113 A · DRAFT · AC6.3/4/7 · §14.3.** A coordenação autoriza um ciclo local sobre Q112 ainda sem promoção. Os dois P1 e o P2 de `.factory/runs/f6-operacao/bloqueio124.json` vêm de `ameacas124.json` e `persistencia124.json` na mesma pasta.

**Q113a–b** Em `ship/lib/f6-publish.mjs`, sob reserva, comparar a releitura do recibo com as imagens próprias anterior e tentada. Aceitar qualquer imagem confundiria conflito com falha local. Manter a interrupção dos POSTs separada da gravação de perdas e da observação Q67.1. Abortar toda a recuperação pode impedir o desarme ou permitir nova solicitação após restaurar a prova.

**Q113c** Registrar a suspensão v1 ao detectar a divergência na releitura imediata. Só retornar pendência perde essa evidência entre chamadas. Preservar avanço da base, ausência de efeito, resposta incerta e posição de versão, Q26, Q45, Q105–112, filtro Windows e bootstrap. Sem nova dependência ou migração. Em regressão, parar, preservar recibo e histórico, reverter só a mudança Q113 e reconciliar sob as guardas vigentes sem reenvio incerto.

**F6 · Q112 A · DRAFT · AC6.2/3/4/7.** A coordenação mantém o bloqueio de `.factory/runs/f6-operacao/bloqueio123.json` e autoriza um ciclo local. Na mesma pasta, `ambiente123.json` mostra a retenção das seis grafias mistas no Windows e `apos-envio123.json` mostra confirmações indevidas após pedido simulado.

**Q112a** Centralizar em `ship/lib/f6-github.mjs` a cópia filtrada por comparação das chaves sem distinguir caixa. Aplicá-la também em `ship/bin/ship.mjs` desde a descoberta da raiz. Apagar só grafias canônicas ou depender da presença de política deixa dados acessíveis a hooks.

**Q112b–c** Em `ship/lib/f6-publish.mjs`, comparar a primeira releitura com o destino do recibo pelo fluxo comum, após verificar merge consumado. Comparar só SHAs admite outra base. Adiar a decisão para outra consulta pode ocultar divergência ou manter um rascunho armado. Reusar Q67.1 e as guardas de retirada e desarme, inclusive sob falha de gravação.

Sem protocolo, dependência ou migração v1 novos. Preservar Q26, Q45, Q105–111, Q99.14–16, retiradas, bootstrap e diagnósticos. Em regressão, suspender o avanço, preservar recibo e histórico, reverter só a mudança Q112 e reconciliar sem reenviar pedido incerto.

**F6 · Q111 A · DRAFT · AC6.3/4/7.** A coordenação mantém o bloqueio de `.factory/runs/f6-operacao/bloqueio122.json` e autoriza um ciclo local pelos contrastes de `identidade-final122.json` e `negativas-confirmadas122.json`. O transporte simulado demonstrou pedidos indevidos, sem comprovar integração real.

Em `f6-publish.mjs`, compartilhar `internal` na leitura final (Q111a) e reconstruir em `readProof` a captura fornecida pelo adaptador antes de comparar o recibo (Q111b). Só conferir IDs deixa passar nomes contraditórios. Deixar o recibo selecionar campos oculta supressões. Em `f6-decision.mjs`, conferir também os achados antes de registrar a execução (Q111c), sem antecipar a saída por ausência a ponto de ocultar formatos inválidos.

Sem nova dependência ou migração v1. Preservar Q26, Q45, Q105–110, Q99.14–16, desarme, retiradas, bootstrap e diagnósticos. Em regressão, suspender, preservar recibo e histórico, reverter somente Q111 e reconciliar efeitos antes de qualquer retomada autorizada.

**F6 · Q99.16 A · DRAFT · AC6.4/7.** A coordenação delimita em `.factory/runs/f6-operacao/decisao121.json` o segundo e último ajuste da mesma causa sob Q99. As seis transições de `transicao121.json` preservam Q99.15. O P2 único Q99.15-T1 de `ameacas121.json` e o contraste de `espacos121.json` mostram repetição indevida com lista artificial.

Restringir a correção a `compareLegacy` no adaptador GitHub, conforme a base pré-Q110 em `.factory/runs/f6-rotas-de-renovacao/base/ship/lib/f6-github.mjs:422` e §14.2. Verificar só o comprimento aceita brancos. Aparar o valor perde a identidade histórica. Preservar a comparação integral no publicador e a captura estrita Q110. Sem migração ou dependência nova. Em divergência, conservar recibo e intenção, conferir histórico via `reconcile` e bloquear reenvio enquanto faltar vínculo íntegro.

<a id="q99-15"></a>
**F6 · Q99.15 A · DRAFT · [AC6.4/7](spec.md#q99-15).** Em `.factory/runs/f6-operacao/decisao120.json`, a coordenação registra o P1 de Q110 resolvido e bloqueia a candidata pelo P2 de Q71.1/Q72.2. Primeiro ciclo sob Q99. Em `transicao120.json`, só a troca antigo → atual perde a repetição ou mantém pendência após confirmação. `identidades120.json` distingue renovação legítima de autoria incerta.

Isolar a [comparação histórica](contracts/interface-contract.md#q99-15) na releitura da negativa entre o adaptador GitHub e a conferência da primeira falha na publicação. Ignorar IDs mascara divergências e restaurar a captura antiga reabre o P1. Sem dependência nova, migração ou conversão do recibo. Se faltar evidência, conservar a intenção e recuperar pelo histórico em `reconcile` antes de qualquer repetição. Suspensões seguem [Q110](#q110).

<a id="q110"></a>
**F6 · Q110 A · DRAFT · [AC6.4/7](spec.md#q110).** A coordenação bloqueou a candidata por P1 em `.factory/runs/f6-operacao/bloqueio118.json`. De `identidades118-base.json` a `identidades118.json`, três renovações de origem incerta passaram de zero a quatro POSTs simulados. O caso `missing` sem suspensão não demonstra essa regressão. Preservar os controles de `contraprova118.json`, sem promover Q108, Q109 ou Q99.14. Após o timeout, a coordenação determinou em `ajuste119.json` nova preparação local sem aceite da tentativa anterior nem mudança funcional.

Em `ship/lib/f6-github.mjs`, aplicar o [contrato v1](contracts/interface-contract.md#q110) antes de converter caixa na captura e ao percorrer cada `previous` na renovação. Validar só na entrada deixa recibos antigos expostos. Aparar inventa equivalência e exigir três IDs em toda negativa impede retomadas lícitas. Manter as guardas de destino e efeito de [Q99.14](#q99-14). Sem novas dependências, migração ou regravação de recibos antigos. Em falha, conservar a suspensão e reconciliar ações e histórico. Só retomar com origem comprovada e nova avaliação vinculada. Se o P1 persistir ou surgir P0/P1, interromper o ciclo e devolver à coordenação.

<a id="q99-14"></a>
**F6 · Q99.14 A · DRAFT · [AC6.4/7](spec.md#q99-14).** Em `.factory/runs/f6-operacao`, `decisao117.json` registra os dois P2 de Q109 resolvidos e outro P2 em Q74.4 + Q108a. Em `retomada117.json`, a renovação completa falha com uma ou duas execuções anteriores e passa com três. Primeiro ciclo desta causa, sem promoção de Q108 ou Q109.

- Na renovação de `ship/lib/f6-github.mjs`, usar a origem da decisão e as identidades conservadas por `bindRejection` em cada elo segundo o [contrato v1](contracts/interface-contract.md#q99-14). O mínimo único bloqueia negativas legítimas. Ignorar elos curtos permitiria reutilizar o validador ou revisor. Manter a avaliação integral e a reconciliação de histórico e ações antes de substituir a referência.
- Sem migração, novos campos, dependências ou mudança de bootstrap. Em regressão, interromper a entrega, voltar à candidata local anterior ainda bloqueada, preservar recibos e intenções e reconciliar qualquer efeito incerto antes de repetir.

<a id="q109"></a>
**F6 · Q109 A · DRAFT · [AC6.4/7](spec.md#q109).** Em `.factory/runs/f6-operacao`, `contraprova116.json` preserva os 18 contrastes de Q108. A análise independente em `ameacas116.json` bloqueou a entrega por Q108-T1/T2, reproduzidos em `contrastes116.json` e registrados em `bloqueio116.json`. Examinar Q108 + Q109 desde `scope115.json`.

- Em `f6-decision.mjs`, inspecionar os formatos presentes antes das guardas conjuntas. Exigir o retorno completo ocultaria erros, e tratar toda falta como erro de formato geraria falsas rejeições.
- Em `f6-github.mjs`, reter localmente a versão assim que os gerados forem confirmados e passá-la via `lostF6Controls` a `inspectLosses` mesmo se a reconstrução falhar. Reusar os [vínculos v1](contracts/interface-contract.md#q109) sem reconstruir por declaração nem compartilhar estado entre tentativas. Preservar a decisão conjunta e proteger o publicador contra troca de alvo ou prova.
- Sem migração, mudança de bootstrap, dependências ou lock Q106. Em regressão, interromper a entrega, restaurar a candidata local Q108 ainda bloqueada, preservar histórico e intenções e reconciliar efeitos incertos antes de repetir.

<a id="q108"></a>
**F6 · Q108 A · DRAFT · [AC6.4/7](spec.md#q108).** Em `.factory/runs/f6-operacao`, a ponte `q107-links.json` preserva Q107. A aprovação local permanece no histórico. A revisão integrada em `bloqueio115.json` mantém a entrega bloqueada pelos três P2 de `contrastes115.json` e `adaptador115.json`.

- Em `ship/lib/f6-decision.mjs`, separar os predicados v1 de formato das comparações de participantes. Em `ship/lib/f6-github.mjs`, reutilizar a coleta Q107 sobre a avaliação vinculada independentemente de `inventory` concluir. Conservar a rejeição comprovada para o publicador mesmo sem chegar a `decideF6`. Só a reconstrução confiável fornece a entrega. Antecipar a decisão conjunta mudaria o diagnóstico e depender só de `onRejected` perderia os retornos precoces.
- Analisar [Q108a–c](contracts/interface-contract.md#q108) contra omissão seletiva, colisão presumida, entrega forjada, troca de alvo e repetição após resposta incerta. Separar evidência de formato da autorização de envio.
- Sem migração de dados ou mudança de bootstrap, dependências ou lock Q106. Em regressão, reter a candidata, restaurar a base local da ponte Q107 preservando histórico e intenções e reconciliar efeitos incertos antes de repetir.

<a id="q107"></a>
**F6 · Q107 A · DRAFT · [AC6.4/7](spec.md#q107).** Em `.factory/runs/f6-operacao`, `bloqueio114.json` registra os dois P2 e `contrastes114.json` mostra zero envios nos dois casos combinados com transporte simulado. A aprovação local de Q99.13 permanece no histórico. A entrega integral segue bloqueada.

- Em `ship/lib/f6-decision.mjs`, separar a coleta por origem da ordem do diagnóstico. Validar autores antes da guarda conjunta de `inspectPresence` e do filtro de participantes. Reusar os predicados de `revisionOf` em cada árvore acessível antes dos atalhos de `inventoryDiff`. Manter condicionais de comparação, vínculo e cálculo. Reordenar a decisão conjunta mudaria a primeira causa e ainda permitiria ocultar outra rejeição.
- Ameaças para análise independente [Q107a–c](contracts/interface-contract.md#q107) incluem ocultar formato inválido por omissão ou divergência, fabricar colisão por normalização, publicar por dados sem vínculo ou duplicar envio após resposta incerta. Exigir evidência direta, Q72 a cada POST e reconciliação de intenções pendentes.
- Sem migração de dados, mudança de bootstrap, dependências ou lock Q106. Se houver regressão, reter a candidata, restaurar a base local Q99.13 preservando histórico e intenções e reconciliar efeitos incertos antes de repetir.

<a id="q99-13"></a>
**F6 · Q99.13 · DRAFT · [AC6.4/7](spec.md#q99-13).** A decisão impeditiva P2 em `decisao113.json` e os três casos de `contrastes113.json` mostram a omissão na combinação. A decisão também registra a inversão. O escopo é o material comum recebido, distinto dos revisores Q102–104.

- Em `f6-decision`, compartilhar os predicados de `checkMaterialInputs` com a coleta de rejeições independentes da primeira negativa. Manter a ordem v1 da decisão. Antecipar a rejeição mudaria o erro público. Inferi-la de dados incompletos produziria falsos avisos.
- Conservar a [atribuição comum](contracts/interface-contract.md#q99-13) e a reconferência Q72 por envio para evitar omissão, duplicação ou publicação em destino vencido. Sem mudança de política, produto, bootstrap, dependências ou formatos. Não há migração de dados ou recibos.
- Em regressão, reter a candidata e retomar a base local anterior a Q99.13 com histórico e intenções preservados. Reconciliar efeitos incertos antes de qualquer repetição.

<a id="q99-12"></a>
**F6 · Q99.12 · DRAFT · [AC6.5](spec.md#q99-12).** A análise independente `ameacas111.json` (F1, P2) e `q111-proposta.json` localizam a exposição em `effective` e `previous` quando há proposta. A lista local explícita bloqueava esse caminho. A coordenação em `decisao111.json` mantém o bloqueio e distingue esta primeira correção da saída da proposta da causa já corrigida dos vetos.

- Projetar uma cópia pública uma única vez na saída de `runF6`, conforme o [contrato](contracts/interface-contract.md#q99-12). Filtrar só na CLI deixaria consumidores diretos expostos. Cobrir também cópias futuras no vínculo e na retomada.
- Resumir antes do hash ou modificar referências compartilhadas poderia igualar propostas distintas ou corromper a restauração. Manter originais em proposta privada, snapshot, reserva e efeitos durante cálculo, releitura e aplicação. Sem mudança em `f6-policy.mjs`, dependências ou migração de dados.
- Em regressão ou sigilo insuficiente, parar e reter a candidata. Recuperar a base local anterior a Q99.10 preservando reservas e recibos. Exigir nova [verificação cumulativa](tasks.md#q99-12) antes de promover. Simulação local não comprova atomicidade externa nem corrige relatórios já emitidos.

<a id="q99-11"></a>
**F6 · Q99.11 · DRAFT · Risco alto · Ameaças.** A coordenação registrou em `.factory/runs/f6-operacao/residual109.json` e nos contrastes `q109-com-projeto-todos.json` e `q110-revisores-conferidos.json` (substitui `q109-revisores.json`, que repetia o projeto presente) a omissão residual P2 de [Q99.10b](spec.md#q99-10).

- Em `release-bootstrap/scripts/lib/f6-policy.mjs`, condicionar o relato a `!project` oculta vetos e induz nova tentativa inviável. Em `adoptionDifferences`, usar a ausência de registro para pedir a `profileDifferences` os vetos remotos já reconhecidos por `compatible`. Manter o uso padrão na validação local e em `restore`. Duplicar a regra em `runF6` deixaria consumidores diretos de `decideF6` sem explicação.
- A arquitetura apontou antes de RED em `sdd110.json` a exposição comprovada por `q110-projecao-explicita.json` nas três operações. Com lista local vazia explícita, `runF6` agrega a comparação de projeto ao diagnóstico remoto. Omitir o parâmetro local no ensaio mascara a fuga. Em `projectDifferences`, comparar os valores originais e só então projetar as quantidades conforme o [contrato](contracts/interface-contract.md#q99-11). Comparar tamanhos ou remover a entrada poderia alterar `projectOK` e a autorização. Conferir a serialização integral. Preservar guardas anteriores e separar diagnóstico de autorização para evitar liberação indevida ou bloqueio adicional.

Sem nova dependência ou migração de dados, CLI ou política. Em regressão, suspender promoção, recuperar a base local anterior às duas origens com Q105 e recibos preservados e repetir a [validação cumulativa](tasks.md#q99-11) antes da retomada.

<a id="q99-10"></a>
**F6 · Q99.10 · DRAFT · Risco alto · Análise de ameaças.** A revisão integral de `dcd41e75` e os contrastes em `.factory/runs/f6-operacao/` (`review108.json`, `q108-diagnosticos-ativo.json`) fundamentam os três P2 dos [critérios](spec.md#q99-10).

- **Q99.10a** Em `ship/lib/f6-github.mjs`, uma guarda precoce mascara adesão e orienta a correção errada. Em cada `protection()`, separar identidade e reserva da validação de contextos do resumo habilitado no legado. Priorizar indícios antes de aplicar `readableProtectionSources` do módulo de política. Remover a guarda globalmente afrouxaria outras rotas.
- **Q99.10b** Em `release-bootstrap/scripts/lib/f6-policy.mjs`, confiar só na contagem oculta vetos humanos e pode induzir nova proposta incompatível. Em `profileDifferences`, refletir os dois vetos de `compatible` sem converter diferença em decisão de elegibilidade.
- **Q99.10c** Em `release-bootstrap/scripts/f6.mjs`, validar cada lista paginada separadamente em `releaseInfo` antes da busca. Ignorar itens pode simular ausência. Uma captura global perde provas independentes. Conservar `diagnoseRelease` e evitar registrar respostas brutas.

Sem nova dependência ou migração de dados, CLI ou política. Em regressão, suspender promoção, recuperar a base local mantendo Q105 e recibos, repetir os contrastes do [contrato](contracts/interface-contract.md#q99-10) antes de retomar. [Revisão pendente](tasks.md#q99-10).

<a id="q105"></a>
**F6 · Q105 A · DRAFT · Risco alto.** Coordenação classifica como P1 conforme Q56 após pareceres P2 sobre `a3e6a8d4d2d29f4ebc651c5aaa1771c032a754062b75f5b2e6d41d1d3ea4ebf1`. Em `.factory/runs/f6-operacao/`, `review107.json`, `q107-protecao-legado.json`, `q107-protecao-releitura.json` e `q107-contextos-conferidos.json` documentam pedidos indevidos no simulador.

- **Q105a · Ameaças.** Fontes igualmente malformadas podem concordar. Um detalhe trocado após a preparação pode invalidar a primeira leitura. Em `protection()` de `ship/lib/f6-github.mjs`, após verificar indícios e antes de liberar legado em cada consulta, aplicar à proteção habilitada `readableProtectionSources` de `release-bootstrap/scripts/lib/f6-policy.mjs` e manter a coerência Q56. Copiar o normalizador favorece divergência. Exigir elegibilidade de adesão excluiria controles legítimos de terceiros.
- **Q105b · Ameaças.** Verificar só o formato da lista permite ignorar exigências desconhecidas. Examinar cada entrada da regra efetiva nas duas leituras. Antecipar o erro de contexto pode ocultar indício F6 em outra entrada. Conferir essa combinação conforme o [contrato](contracts/interface-contract.md#q105).
- **Q105c · Recuperação.** Sem migração de dados, política ou CLI e sem nova dependência externa. Em regressão, suspender promoção, manter o merge bloqueado e recuperar a base local para diagnóstico, preservando histórico e recibos. Revalidar as duas consultas e os reinícios antes de retomar. [Aprovação independente pendente](tasks.md#q105).

<a id="q104"></a>
**F6 · Q104 A · DRAFT · Risco alto.** Demanda da coordenação sobre `b9fdacd6ea928790a987403cade574cfa3020d3f57d890003360bac1a1a208f0`. Requisitos identificou que o controle global de completude oculta a divergência de caixa. Os contrastes anteriores e atuais mostram zero POST para `t2` sem ID de R.

- **Q104a · Ameaças e controles.** Em `ship/lib/f6-decision.mjs`, reutilizar o mapa de IDs de Q103 e a revisão esperada. Exigir lista completa para toda comparação permite que uma omissão suprima o aviso devido. Rejeitar toda chave ausente cria falso aviso para T3. Separar grafia conhecida de ausência comprovada conforme o [contrato](contracts/interface-contract.md#q104).
- **Q104b · Limites.** Evitar que um retorno vencido contamine a comparação ou que o aviso substitua o diagnóstico v1. Conferir separadamente stderr e efeitos Q72 nos [seis casos](spec.md#q104). Sem nova dependência, chamada externa de prova ou migração de dados, CLI e recibos.
- **Q104c · Recuperação.** Em regressão, suspender promoção e restaurar a composição da base, preservando histórico, reservas e reconciliação. A análise deste plano depende de [aprovação independente](tasks.md#q104).

<a id="q103"></a>
**F6 · Q103 A · DRAFT · Risco alto.** Decisão da demanda sobre `4f81e97fa28928a1e88934be61c4b16986fdd288d876136633cd5effe0a7980a`. Técnica apontou a ausência de autores e requisitos a de evidência. Nos contrastes privados, quatro omissões ainda ocultam o envio devido.

- **Q103a** Em `ship/lib/f6-decision.mjs`, desacoplar as verificações do despacho das guardas conjuntas de listas e retornos completos. Reusar `resolveReviewer` e o protocolo v1 conforme o [contrato](contracts/interface-contract.md#q103). Manter a agregação existente para provas completas. Exigir completude global mascara erros e preencher lacunas pode fabricar rejeições.
- **Q103b** Conferir em separado a primeira causa e `onRejected.review` nos [12 cenários](spec.md#q103), preservando a decisão de envio do adaptador sob Q72.
- **Q103c** Sem nova dependência ou migração de dados, CLI ou recibos. Em regressão, suspender promoção e restaurar a composição da base, preservando histórico, reservas e reconciliação. Seguir os [limites do ciclo](tasks.md#q103).

<a id="q99-9"></a>
**F6 · Q99.9 · DRAFT · Risco alto.** Segunda correção de Q99 conforme Q102 A, base `460b2a382a757127d035bda258f4e6401c34d3fff4445c5eb0873ec7b588ca55`. Requisitos identificou a referência ausente, técnica o papel inválido e ambos a duplicidade. [Contrato v1](contracts/interface-contract.md#q99-9).

- **Q99.9a** Em `ship/lib/f6-decision.mjs`, impedir que o padrão de `checkParticipants` substitua a revisão esperada ausente na primeira negativa direta de versão. A concordância interna pode validar indevidamente uma opinião antiga. Manter a perda agregada separada da autorização de envio.
- **Q99.9b** Conferir o despacho independentemente das opiniões. Só contar retornos ou parar no vencido oculta rejeições. Confrontar as guardas com `reviewInputs` e `checkReview` de `core/review.mjs` e com `aggregatePeerInstances` e `resolveReviewer` de `deep-review/lib/protocol.mjs`. Reusar a resolução do papel do despacho, sem replicar o agregador ou fabricar pareceres.
- **Q99.9c** Sem dependência nova ou migração de dados, CLI ou recibos. Se os [controles](tasks.md#q99-9) falharem, suspender promoção, restaurar a composição da base e preservar histórico, reserva e recibos. Retomar reconciliação ou retorno no destino original com provas renovadas.

<a id="q99-8"></a>
**F6 · Q99.8 A · DRAFT · Risco alto.** Retomada da coordenação após [Q102](#q102) local, base `2e9093ce4d6e7c5215d820d2dfe15d5122062cb57b4ede5c823cc63606d67d30`. Em `review102.json`, técnica e requisitos identificam Q99.8a e técnica também Q99.8b. [Contrato](contracts/interface-contract.md#q99-8).

- **Q99.8a** Em `ship/lib/f6-decision.mjs`, separar a perda agregada de `hasReviewEvidence` da autorização de primeira negativa. O agregado examina cada parecer na própria revisão e pode gerar falso `failure`. Antes de atribuir rejeição por esse resultado, verificar a vigência da revisão e de todos os retornos frente à revisão esperada. Manter inspeções estruturais e individuais independentes. Interromper no primeiro vencido ocultaria rejeições válidas. Preservar o núcleo de retiradas e o envio por controle.
- **Q99.8b** Compartilhar a validação por papel de `release-bootstrap/scripts/f6.mjs` com `scripts/lib/f6-policy.mjs` do mesmo pacote. Aplicá-la antes do sucesso de `normalizeProtection` e da aceitação em `inspectProtection`. Validar só na divergência deixa dados ilegíveis virarem referência histórica. Exigir detalhe completo no resumo descartaria leituras válidas.
- **Q99.8c** Sem dependência nova ou migração de CLI, provas, política ou recibos. Se falharem os [controles](tasks.md#q99-8), suspender promoção, restaurar a composição da base, preservar histórico, reserva e recibos e retomar reconciliação ou retorno no destino original com provas renovadas.

<a id="q102"></a>
**F6.06–07 · Q102 A · Ship · DRAFT · Risco alto.** Decisão A da coordenação sobre `8f21e4f9b9e9f7ad12a23c3ed6e269b3a705382b51286e1a76ec86cf7fef2fcb`. Parecer técnico de [Q101](#q101) e contrastes locais mostram colisão em disco ocultada pela cópia privada. Aplicar o [contrato v1](contracts/interface-contract.md#q102).

- **Q102.1–2** Em `ship/lib/f6-decision.mjs`, manter a verificação da lista e do relatório privado em `inspectPresence`. Reaproveitar o relatório validado de `quality` no fluxo de `inspectQuality` antes que a comparação conjunta ou outra falta interrompa o exame. Confrontar cada origem vinculada com os retornos pelas regras de `checkOpinion`, isolando falhas e preservando a primeira causa e a coleta por controle de `f6-github`. Exigir acordo entre cópias perde colisões. Aceitar autor sem vínculo reprova indevidamente. Reler o disco introduz outra janela de mudança.
- **Q102.3** Sem dependência nova ou migração de CLI, provas ou recibo v1. [Comparar base e candidata](tasks.md#q102). Em regressão, suspender promoção, restaurar a composição da base, preservar provas, reserva, recibo e histórico e reconciliar no destino original.

<a id="q101"></a>
**F6.06–07 · Q101 A · Ship · DRAFT · Risco alto.** Decisão A da coordenação sobre `69f9d7d3abc84acb0559a6ed5ba47b9d410126e13ee9313de2c32d899ab24c83`. Técnica e requisitos apontaram a perda do diagnóstico, técnica também a autoria alheia. Contrastes locais de Q100 confirmam ambos. [Contrato](contracts/interface-contract.md#q101) sobre [Q100](#q100). GREEN limitado a estas fontes.

- **Q101.1** Em `ship/lib/f6-publish.mjs`, registrar em `saveSuspension` a falha de escrita esgotada da confirmação antes de convertê-la em aviso. Propagar a causa a `recordDisarm` e compor a pendência em `delivery` pela imagem própria reconciliada. Filtrar pela exceção final perde a origem e usar a ação em memória oculta pendência. Preservar conflitos e recuperação distinta da falha persistente.
- **Q101.2** Em `ship/lib/f6-decision.mjs`, verificar o vínculo interno antes de incluir o autor em `inspectPresence` para `checkOpinion`. Só a revisão externa admite autoria vencida. Exigir concordância global para considerar qualquer fonte ocultaria colisões independentes. Preservar a decisão conjunta e a coleta por controle usadas por `ship/lib/f6-github.mjs`.
- **Q101.3** [Comparar base e candidata](tasks.md#q101) sem nova dependência ou migração de CLI, provas ou recibo v1. Em regressão, suspender promoção, restaurar a composição da base, conservar reserva, recibo, provas e histórico e reconciliar no destino original antes de retomar.

<a id="q100"></a>
**F6.06–07 · Q100 A · Ship · DRAFT · Risco alto.** Base local `da940f12556b4767452b04e93f42d9593ecc03228b9a13da3a669dfec8bfe8af`. [Contrato](contracts/interface-contract.md#q100) sobre [Q99.6–7](#q99-6). GREEN restrito às duas fontes abaixo.

- **Q100.1** Em `ship/lib/f6-publish.mjs`, centralizar o registro da falha no ponto que persiste a confirmação de `recordDisarm`. Cobrir `confirmDisarm` direto (inclusive nova tentativa), retomada histórica e `saveSuspension` com sua recuperação. Compor avisos em `delivery` após reconciliação da imagem própria. Inferir pela exceção final ou por `action.confirmed` em memória confunde leitura e gravação ou oculta pendência. `ship/bin/ship.mjs` entrega os canais de ship e reconcile ao operador. Preservar recibo, histórico e efeitos no serviço.
- **Q100.2** Em `ship/lib/f6-decision.mjs`, na coleta de primeira negativa de `inspectPresence`, unir as identidades textuais comprovadas das duas fontes no conjunto normalizado usado por `checkOpinion`. Exigir a lista completa antes desse confronto perde evidência independente. Preservar validação conjunta, elegibilidade e demais usos de `lostF6Controls` e `decideF6` por `ship/lib/f6-github.mjs`. A reprovação comprovada seleciona o status de revisão sob as guardas atuais, sem mudar o erro da CLI nem atingir validação.
- **Q100.3** Comparar base e candidata pelo [passo 4](tasks.md#q100). Sem novas dependências ou migração de CLI, provas ou recibo v1. Em regressão, suspender promoção, preservar reserva, histórico, recibo e provas, restaurar a composição da base e reconciliar no destino original antes de retomar.

<a id="q99-6"></a>
**F6.06–07 · Q99.6–7 · Decisão A · Ship · DRAFT · Risco alto.** Continuação sobre `f6-aviso-na-retomada` em `30641958dbd273c194bc174e283e62ce7a01c4da527243e0becc7e22f13681e6`. Somente composição em `ship/lib/f6-publish.mjs` conforme o [contrato](contracts/interface-contract.md#q99-6).

- **Q99.6** Registrar a causa de persistência na origem ao salvar a confirmação de `disable`. Usar a recuperação existente para determinar a pendência. Inferir leitura pela ausência de avisos confunde substituição concluída com leitura falha. Preservar interrupção, causa específica e diagnóstico de leitura real.
- **Q99.7** O retorno normal de `delivery` pode contornar `diagnostics.message`. Compor o aviso histórico a partir da ação ainda pendente nos caminhos normal e de erro, inclusive limpeza. Usar só o estado agendado ocultaria a tentativa. Conservar a decisão, guardas, retiradas e canais de `ship/bin/ship.mjs`.
- Sem nova consulta ou escrita, mudança de dependências ou migração v1. Em regressão, suspender promoção, conservar recibo e evidências, comparar com esta base e seguir a [recuperação anterior](#q99-4).

<a id="q99-4"></a>
**F6.06–07 · Q99.4 · Decisão A · Ship · DRAFT · Risco alto.** Continuação local sobre `f6-destino-e-presenca` em `0eda942ba7eabf01e0dcddcd787520edd07ef2c8f4b493b571eebad657c99e57`. GREEN preservado sem promoção. As duas correções de [Q99](#q99) permanecem. Em Q92.1, o erro comum não entra em `facts.record` e o aviso histórico de `facts.disarm` ocupa a lista que acionaria `inconclusive` se vazia.

- **Q99.4** Em `ship/lib/f6-publish.mjs`, distinguir a falha de leitura na retomada da pendência recuperada do recibo. Ao compor `diagnostics.message` após recuperação, conservar a causa da leitura sem diagnóstico específico e somar o aviso histórico uma só vez, conforme o [contrato](contracts/interface-contract.md#q99-4).
- **Q99.5** Inferir erro de leitura de todo desarme pendente criaria falsos avisos. Conferir recusas, gravação, verificação da reserva, limpeza, retirada, CI e merge no retorno compartilhado por `ship` e `reconcile`. Sem alteração de decisão, transporte, persistência ou migração v1. Em regressão, deter promoção, preservar recibo e evidências, comparar com o GREEN acima e seguir a [recuperação original](#q99).

<a id="q99"></a>
**F6.06–07 · Q99 A · Ship · DRAFT · Risco alto.** [Critérios](spec.md#q99) · [Contrato](contracts/interface-contract.md#q99). Demanda confirmada sobre `39e91837`, dois P2 do parecer técnico Q98. Mapa para conferência por requisitos e arquitetura antes do RED.

- **Q99.1** Em `ship/lib/f6-publish.mjs`, `disable` fixa `disarmedTarget`. Comparar com `destination(pr)` no ponto comum de confirmação ainda pendente em `confirmDisarm`, tanto via `pullPR` quanto via `settleWithdrawals`, inclusive após gravação recuperada. Só `checkDestination` deixaria produto descoberto. Uma guarda global poderia impedir retiradas independentes. Conferir ação no recibo, suspensão, avisos e histórico em `ship` e `reconcile`, mantendo precedência do merge e tratamento do rearme.
- **Q99.2** Em `ship/lib/f6-decision.mjs`, inspecionar formatos por origem em `inspectPresence` na coleta da primeira negativa de versão. A verificação conjunta e `checkParticipants` podem parar na primeira falta. Reordená-los arriscaria trocar a causa de `decideF6`. Separar perdas de `lostF6Controls` da rejeição em `onRejected`, consumida por `f6-github.mjs` e depois por `f6-publish.mjs` na escolha e reconferência dos contextos antes do POST.
- **Q99.3** Sem migração de dados ou CLI. Manter recibos v1 e histórico sem reinterpretar ações antigas. Se houver regressão, interromper a entrega, preservar reserva e evidências, comparar com a base pelo [passo 4](tasks.md#q99) e, após correção, reconciliar o PR original pelo histórico antes de qualquer novo efeito.

<a id="q98"></a>
**F6.06–07 · Q98 · Ship · DRAFT · Risco alto.** [Critérios](spec.md#q98) · [Contrato](contracts/interface-contract.md#q98). Base `5c9b87ef`, P2 técnico de Q97.

- **Q98.1** Em `ship/lib/f6-publish.mjs`, reconhecer a recuperação da mesma imagem no limite comum de `saveSuspension` para intenções e confirmação. Preservar cada causa na origem e deduplicar nos avisos da chamada. Comparar só a exceção final com a da ampliação perde a gravação de `confirmDisarm` no `finally` de `preserveTitleLoss`. Evitar regras de ordem e classificação genérica que oculte leitura real.
- **Q98.2** Conferir perda inicial em `observe`, releitura em `pullPR`, suspensão inicial ou ampliação em `persistWithdrawal`, confirmação imediata ou posterior em `settleWithdrawals` e demais usos da gravação comum. Restringir a mudança ao diagnóstico desse fluxo. Manter verificação, interrupção, propagação de erros e histórico existentes, sem protocolo, dependência ou migração v1.
- **Q98.3** [Comparar decisões e efeitos](tasks.md#q98). Em regressão, parar, conservar recibo e histórico e retomar com `reconcile` após resolver o impedimento.

<a id="q97"></a>
**F6.06–07 · Q97 A · Ship · Risco alto.** [Critérios](spec.md#q97) · [Precedência](contracts/interface-contract.md#q97). Reusar a decisão e recuperação únicas de [Q96](#q96) em `ship/lib/f6-publish.mjs`, sem mudar o fluxo de efeitos.

- **Q97.1** Em `settleWithdrawals`, aproveitar a observação aceita para o destino da ação antes do envio. Só `action.confirmed` oculta rearme e o último `pr` bruto pode ser de outra ponta. Separar o aviso do estado persistido e do resultado do POST.
- **Q97.2** Em `preserveTitleLoss`, identificar pela operação a falha recuperada de `saveSuspension` na ampliação. Um tratamento genérico como leitura falseia a causa. Preservar erros independentes, interrupção e retomada pelo histórico.
- **Q97.3** [Comparar base e candidata](tasks.md#q97). Sem migração do v1, protocolo, dependência ou infraestrutura nova. Se houver regressão, parar o avanço, preservar recibo e histórico e retomar por `reconcile` após resolver impedimentos.

<a id="q96"></a>
**F6.06–07 · Q96 A · Ship · Risco alto.** [Critérios](spec.md#q96) · [Precedência](contracts/interface-contract.md#q96). Reusar em `ship/lib/f6-publish.mjs` a mesma decisão de `disable` e a recuperação existente, inclusive em `recover`.

- **Q96.1** Vincular a observação aceita à ação e ao destino conferido em `pullPR` e `settleWithdrawals`. Derivar recibo e aviso dessa decisão. Consultar o último `pr` na saída pode reabrir pendência com a ponta recusada por `checkDestination`.
- **Q96.2** Distinguir a leitura válida da falha posterior de `saveSuspension` em `preserveTitleLoss`. Tratar ambas como falha de leitura impede `confirmDisarm`. Após recuperar a imagem própria, reconferir guardas e aplicar a prova à mesma ação mantendo `interrupted`, sem novo protocolo ou efeito remoto.
- **Q96.3** Comparar pelo [passo 4](tasks.md#q96). Sem migração v1, dependência ou infraestrutura nova. Em regressão suspender avanço, preservar recibo e histórico e reconferir por `reconcile` após resolver o conflito.

<a id="q95"></a>
**F6.06–07 · Q95 A · Ship · Risco alto.** [Critérios](spec.md#q95) · [Precedência](contracts/interface-contract.md#q95). Em `ship/lib/f6-publish.mjs`, reutilizar a decisão de Q94 em operação e em `recover`.

- **Q95.1** Marcar `interrupted` na falha de `save` antes de qualquer recuperação. Limitar a interrupção a `settleWithdrawals` deixaria escapar a falha de `saveSuspension`. Guardar todos os POSTs até o fim da chamada, sem impedir recuperação local de Q91, ampliação das intenções ou desarme autorizado. Retomar pelo histórico sob nova conferência.
- **Q95.2** Usar as observações válidas do fluxo de retirada para atualizar a mesma ação de `disable` e compor os avisos após a reconciliação. Fixar a decisão na terceira leitura gera falsa pendência. Aceitar mera ausência sem conferir destino e autoridade pode confirmar outro pedido. Preservar a parada por merge ou conflito e a interrupção mesmo se falhar a gravação da confirmação.
- **Q95.3** Comparar pelo [roteiro existente](tasks.md#q95). Sem migração de v1, protocolo paralelo, dependências ou infraestrutura novas. Em regressão suspender avanço e preservar recibo e histórico para reconciliação.

<a id="q94"></a>
**F6.06–07 · Q94 A · Ship · Risco alto.** [Critérios](spec.md#q94) · [Precedência](contracts/interface-contract.md#q94). Sobre o mapa Q93, concentrar a decisão em `ship/lib/f6-publish.mjs`. Usar `f6-github.mjs` só se indispensável ao transporte existente.

- Aplicar a mesma guarda em `capturePR` antes da dispensa de produto, nas releituras e em `recover` após conferir disco. A ponta reserva a escrita, mas não identifica o PR. Em `recordMerge`, substituir o alvo apagaria A e recusar B sem gravar permitiria novo desarme. Conservar junto da imagem v1 de A evidência privada opcional por destino completo de B, independente da aprovação e do SHA de merge. Consultar na retomada antes de efeitos. Sem migração em lote, manter leitura antiga conforme Q93. Em conflito parar conforme Q91.4. Em reversão, preservar imagem e histórico e suspender efeitos até reconciliação por leitor compatível.
- Consumir perdas de cada releitura de `withdraw` e `disable` numa decisão comum. Uma lista inicial fixa omite revisão. Separar controles percorridos de tentativas efetivas e limitar o trabalho ao par e a um desarme, sem recursão ou repetição aberta. Em `confirmMerge`, reter a inelegibilidade e a causa antes da saída excepcional de `readProof`. Validar os caminhos normais e de erro pela [matriz finita](tasks.md#q94), sem alterar CLI ou dependências.

<a id="q93"></a>
**F6.06–07 · Q93 A · Ship · Risco alto.** [Critérios](spec.md#q93) · [Transições](contracts/interface-contract.md#q93). Mapa anterior ao RED em `ship/lib/f6-publish.mjs` para versão direta.

- `delivery` lê o PR antes de reservar pela ponta. Transportar a observação inicial até `publish`, conferir a imagem sob reserva e capturar antes de desviar para `finish`, invalidar ou reconstruir. Reserva indisponível impede escrita e avanço. O preparo em `f6-github.mjs` continua recusando versão e o ramo legado mantém suas verificações e retorno antes da reserva.
- Concentrar na mesma captura o retorno de `pullPR` (inclusive `refreshPR`, retirada e conferência antes de avançar) e o de `service.pull` direto em `disable`, antes de reconfirmar ou sair. Revalidar identidade a cada leitura. Em `recover`, conferir a imagem durável antes de eventual desarme. Em `stopAfterMerge` e `finish`, preservar a prioridade do merge inclusive se falhar a confirmação. Manter diagnóstico e recusa após liberar a reserva, retorno manual ou confirmação histórica conforme o contrato.
- Um resumo único perde a segunda divergência. Usar o digest pendente v1 e um indicador cumulativo de diferença, pois dois textos distintos não podem coincidir com o mesmo gerado. Separar merge observado de aprovação e de SHA conhecido. Reusar persistência Q91.4 só quando o estado mudar. Sem diário, novas consultas, dependências ou infraestrutura. Alterar o adaptador apenas se indispensável.
- Extensão privada opcional, sem migração em lote. Ler digest antigo como uma observação e conservar `integrated` válido. Em regressão, interromper efeitos, preservar recibos e histórico e bloquear destinos afetados até reconciliar com leitor compatível.

<a id="q92"></a>
**F6.06–07 · Q92 A · Ship · Risco alto.** [Critérios](spec.md#q92) · [Contrato](contracts/interface-contract.md#q92). Em `ship/lib/f6-publish.mjs`, unir captura, retomada e recuperação no fluxo existente do recibo sob reserva. Validar §14.1 antes de consumir estado e aplicar a mesma precedência em erro. Reusar a comparação dos gerados e a confirmação histórica, ajustando `f6-github.mjs` só se indispensável.

Memória volátil perde o título ao sair. Usar apenas a presença do SHA permite desarme tardio. Estender apenas o estado privado opcional v1, sem conversão em lote, dependências, infraestrutura ou via paralela. Recuperar gravações por [Q91.4](#q91). Em regressão, parar envios e preservar recibos e histórico. Após reversão, manter destinos afetados bloqueados até reconciliar com leitor que entenda as pendências.

<a id="q91"></a>
**F6.06–07 · Q91 A · Ship · Risco alto.** [Cenários](spec.md#q91) · [Contrato](contracts/interface-contract.md#q91). Concentrar a correção em `f6-publish` com reserva, histórico e recibo v1 existentes.

- **Q91.1** Nos dois pares, guardar o texto inicial vinculado antes da releitura. A última leitura isolada mascara perda. Comparar tão logo haja título confiável dos gerados, sem tomar esse dado por prova válida. Só ajustar `f6-github` se indispensável para separar essas informações.
- **Q91.2** Filtrar só confirmações locais esquece o envio sem resposta. Persistir suspensão e intenção de apuração antes da reconfirmação falível. Na retomada, reconciliar ações e histórico paginado sob autoridade atual antes de resolver a retirada, inclusive com recibo suspenso.
- **Q91.3** Validar destino completo e propagar merge observado ou registrado até a recuperação de erros antes de qualquer efeito. Confiar só no PR atual permite desarme ou retirada tardios. Encaminhar ambos os retornos contraditórios à confirmação por leitura.
- **Q91.4** Persistir a imagem inicial do merge pela recuperação de §14.3. Sob a mesma reserva e propriedade comprovada, reler após erro, aceitar imagem nova própria ou repetir de forma limitada apenas sobre a anterior própria. Em conflito, dúvida ou perda da reserva, parar com diagnóstico. Preservar confirmação normal e CI.

Sem infraestrutura, dependência ou migração de contrato. Em regressão, interromper envios, reverter só o delta e preservar recibos, suspensões e histórico. Retomar por `reconcile` conforme a precedência vigente.

<a id="q90-ship"></a>
**F6.06–07 · Q90 A · Ship · Risco alto.** [Critérios](spec.md#q90-ship) · [Contrato](contracts/interface-contract.md#q90-ship). Reusar em `f6-publish` prova vinculada, reserva e recibo v1.

- **Q90.1** Conservar a observação inicial antes que `observe` substitua o PR. Validar vínculo ao destino e comparar com o título dos gerados pela regra comum. Conferir só o tipo em `checkTitle` perde a divergência transitória. Acionar a suspensão e as intenções de Q85–89 antes da reconfirmação falível. Só agir remotamente com autoridade atual e exclusividade, sem ampliar a primeira negativa.
- **Q90.2** Na saída de `refreshBeforeAdvance`, dar precedência ao merge identificado antes da guarda genérica de `post`. Propagar o resultado terminal de `finish` até o chamador, como na via final, sem duplicar confirmação ou voltar ao laço. Esperar nova chamada deixa o recibo sem SHA. Preservar verificações de identidade e proteção.

Sem dependência nova ou migração de dados, CLI ou bootstrap. Em regressão, interromper envios e reverter apenas este delta. Conservar histórico, SHA, suspensão e intenções. Retomar por `reconcile` com autoridade reconfirmada e exigir renovação da prova perdida.

<a id="q90-bootstrap"></a>
**Q90 A · Bootstrap · [Critérios](spec.md#q90-bootstrap) · [Contrato](contracts/interface-contract.md#q90-bootstrap).** Risco alto de persistir uma base inválida. Sobre Q89 `df472c7a`, concentrar Q90.3 na decisão pura de `release-bootstrap/scripts/lib/f6-policy.mjs`, na compatibilidade do ruleset efetivo para adesão, antes de autorizar proposta ou efeito. Usar a mesma condição do Ship sem importar seu fluxo. Validar só na gravação deixaria a proposta incorreta. Restringir a guarda à adesão para não alterar a comparação do projeto, `check` ou `restore`.

Q90.4 depende apenas da fixture Q50 A e da precedência Q68.1. Variar o destino sem mudar PID, proteção ou modo de chamada. Sem produção para esse controle. Sem dependência nova ou migração v1. Em bloqueio, preservar vínculo e histórico, reconciliar a origem e repropor. Em regressão, suspender adesões e reverter só o delta de produção Q90.3, sem reescrever políticas anteriores.

<a id="q89"></a>
**F6.06–07 · Q89 A · [Critérios](spec.md#q89) · [Mapa](contracts/interface-contract.md#q89).** Risco alto. Manter as fronteiras de Q88.

- **Q89.1** Em `f6-publish`, tratar a falha de leitura da proteção na reconfirmação comum das retiradas. Limitar o tratamento a `confirmPR` deixa descoberta a leitura em `withdraw` sem rearme. Registrar incerteza em `facts` sem duplicar avisos nem substituir a causa. Preservar persistência prévia, autoridade por efeito, baixa individual e desarme independente.
- **Q89.2** Em `f6-decision`, separar em `inspectGateVerdicts` a validação por descritores dos campos disponíveis das restrições condicionadas ao status explícito. Preencher PASS com origem cria rejeição artificial. Ignorar a entrada inteira oculta formato inválido. Manter a varredura independente para `onRejected`, sem mudar `checkGates` v1, perdas ou vínculo em `f6-github`.

Sem dependência nova ou migração de CLI, provas, recibos ou bootstrap. Em regressão, suspender envios, reverter apenas o delta Q89, preservar histórico, suspensão e intenções. Reconfirmar destino e autoridade antes de reconciliar pendências, sem renovar aprovações automaticamente.

<a id="q88"></a>
**F6.06–07 · Q88 A · [Critérios](spec.md#q88) · [Mapa](contracts/interface-contract.md#q88).** Risco alto. Duas regras compartilhadas nas fronteiras existentes.

- **Q88.1** Em `f6-publish`, compartilhar entre `refreshBeforeAdvance` e `withdraw` o registro idempotente em `facts` da causa e dos controles afetados. Antecipá-lo a `persistWithdrawal` e `confirmPR`. Esperar a saída normal perde o aviso em exceções. Conservar gravação local Q87, reconfirmação mesmo em erro, recuperação pela imagem própria e baixa individual por confirmação. A intenção local não confere autoridade remota.
- **Q88.2–4** Em `f6-decision`, separar a coleta para `onRejected` do percurso v1 de elegibilidade e perdas. Classificar ausência, formato presente e vínculo por campo antes de atribuir veredictos. Em `inspectLosses`, aplicar à verificação conjunta os mesmos vínculos de etapa de `inspectReleaseVerdicts`. Filtrar todo o ensaio por `currentTrial` oculta formato inválido e aceitar qualquer erro de `checkRelease` importa falha alheia. Nos gates, examinar descritores de cada registro independentemente, preservando `readGates` inline. Reordenar erros altera a primeira causa sem resolver a atribuição.

Sem novas dependências ou migração de CLI, provas, recibos ou bootstrap. Em regressão, suspender envios, preservar histórico, suspensão e intenções, reverter só o delta Q88 e reconciliar sob autoridade atual antes da renovação.

<a id="q87"></a>
**F6.06–07 · Q87 A · [Critérios](spec.md#q87) · [Mapa](contracts/interface-contract.md#q87).** Risco alto. Manter as fronteiras da [Q85](#q85).

- **Q87.1** Em `f6-publish`, esperar o retorno de `refreshPR` perde a observação se `currentProtection` lançar. Nas duas releituras de avanço, confirmar identidade e destino pela leitura do PR, comparar o título textual com `releaseTitle` e reutilizar a persistência local de `withdraw` antes da consulta. Separar essa gravação da execução remota. Conservar a suspensão na saída excepcional e em `recover`. Reconciliar por controle com histórico e guardas atuais, inclusive componente, mantendo o desarme independente e o tratamento de negativas pendentes.
- **Q87.2–3** Em `f6-decision`, manter o percurso v1 de `decideF6`. Na coleta para `onRejected`, separar a exigência de texto da leitura segura dos gates estruturados em `inspectValidationVerdicts`. Conservar `readGates` para inline. Aplicar o vínculo de cada veredicto em `inspectReleaseVerdicts` e impedir que `checkRelease` em `inspectLosses` atribua à execução atual a rejeição alheia. Preservar perdas e demais rejeições independentes. Apenas inverter comparações mudaria a causa v1.

Sem dependência nova ou migração de CLI, provas e recibos. Em regressão, interromper envios, preservar histórico, suspensões e intenções, reverter só a mudança Q87 e reconciliar sob autoridade atual antes de renovar a aprovação invalidada.

<a id="q85"></a>
**F6.06–07 · Q85 A · [Critérios](spec.md#q85) · [§14](contracts/interface-contract.md#q85).** Risco alto de reutilizar aprovação vencida ou sinalizar reprovação indevida.

- **Q85.1 primeiro.** Em `ship/lib/f6-publish.mjs`, tratar a observação do título nas releituras de versão pelo mesmo ponto de decisão. Confirmar identidade e destino antes de comparar com `releaseTitle` da prova elegível. Separar essa perda comum da substituição de negativa pendente em `invalidateReplacement`. Antes de sair por divergência, persistir suspensão e encaminhar os dois contextos à retirada existente, filtrando cada sucesso atribuível. Só interromper o avanço deixaria o recibo reutilizável.
- **Q85.2–4.** Em `ship/lib/f6-decision.mjs`, manter o percurso de elegibilidade de `decideF6`. Para `inspectLosses` com `onRejected`, separar em `inspectPresence` as três fontes de validação e decompor as verificações de `checkRelease` por veredicto. Reusar regras de `core/validation.mjs` e vínculos de cada prova. Inspecionar descritores próprios antes da comparação. Subordinar apenas comparações conjuntas à completude. Reordenar exceções de `requireValidation`, `gateReports` ou do ensaio deslocaria o primeiro erro e ainda ocultaria causas independentes.

Sem dependência nova ou migração de CLI, provas e recibos. Preservar Q26, Q45, Q71–84, §14 e bootstrap. Em regressão, suspender envios, conservar histórico, intenções e suspensões, reverter só Q85 e reconciliar efeitos sob as guardas vigentes. Exigir renovação da avaliação invalidada antes de retomar.

<a id="q82"></a>
**F6.05 · Q82 A · [Q82.1](spec.md#q82) · [Mapa](contracts/interface-contract.md#q82).** Risco alto. Em `tdd-orchestrator/lib/quality.mjs`, limitar a mudança à comparação de independência em `contextFromJSON`. Na ordem v1 (d2e20351), após o caminho canônico vêm estrutura do relatório e controles, controle nulo, colisão e conteúdo do contexto. Conservar o primeiro erro. Antes de classificar o conteúdo, comparar também cada caminho textual de evidência dos achados, sem distinguir caixa, percorrendo apenas listas e tolerando itens e campos ausentes ou nulos.

Comparar hashes excluiria arquivos distintos. Ampliar `proofArtifactPaths` mudaria a elegibilidade das fontes de recibos. Preservar esse conjunto, as demais origens e a reconferência de `validateQualityReportFile` antes de `onLosses`. Sem novas leituras, dependências ou migração de dados, CLI ou recibos. Em regressão, suspender envios, preservar provas e histórico, reverter só Q82 e reconciliar status sob as guardas vigentes antes de retomar.

<a id="q81"></a>
**F6.05 · Q81 A · [Critérios](spec.md#q81) · [Mapa](contracts/interface-contract.md#q81).** Risco alto. Corrigir em `tdd-orchestrator/lib/quality.mjs` sem alterar consumidores.

- **Q81.1** Rever saídas antecipadas de `contextFromJSON`. Guardar a primeira causa e conferir o caminho canônico contra relatório e recibos disponíveis com acesso seguro mesmo sem controle. Classificar o contexto distinto por Q80 e acumular violações antes de devolver o erro original. Retornar na primeira falta oculta C. Ignorar colisões atribuiria ao contexto bytes de outra origem. Manter `recordProof` e `revalidateProofs` em `validateQualityReportFile` até a transmissão por `onLosses`.
- **Q81.2** Em `checkChanges`, conservar o valor original até a comparação funcional. Normalizar todo valor fora de lista para `[]` deixa só o padrão `rejected` de `verdict`. Usar `fail` no ponto v1 sem antecipar a causa, lançar ou interromper verificações independentes. Conservar `documentationUpdated` para listas.

Sem nova dependência ou migração de formatos, recibos ou CLI. Em regressão suspender envios, preservar histórico e provas, reverter só Q81 e reconciliar efeitos sob as guardas vigentes antes de retomar.

<a id="q80"></a>
**F6.05 · Q80 A · [Critérios](spec.md#q80) · [Mapa](contracts/interface-contract.md#q80).** Risco alto. Corrigir na origem em `tdd-orchestrator/lib/quality.mjs`.

- **Q80.1** Em `contextFromJSON` separar as violações estruturais da escolha da causa. Em `validateQualityReportFile` acumular as observações com as já existentes e manter a guarda de `revalidateProofs` até a inspeção. Derivar a rejeição só de `error.cause` perde violações simultâneas.
- **Q80.2** Em `checkChanges` sinalizar a interrupção da comparação no ponto v1 ao canal de primeira causa de `validateQualityInternal`. Os erros implícitos de `reject` não fixam essa causa e `verdict` usa `rejected` por omissão. Pular o elemento perde o diagnóstico, antecipá-lo ignora o curto-circuito e lançar interrompe a coleta.

Sem dependência nova ou migração de formatos, provas ou consumidores. Em regressão suspender envios, preservar histórico e provas, reverter só Q80 e reconciliar sob as guardas vigentes antes de retomar.

<a id="q79"></a>
**F6.05 · Q79 A · [Critérios](spec.md#q79) · [Contrato](contracts/interface-contract.md#q79).** Risco alto. Concentrar as duas correções em `tdd-orchestrator/lib/quality.mjs`.

- **Q79.1** Na saída antecipada de `validateQualityReportFile`, considerar também a causa do contexto que pode alimentar a inspeção. Condicionar a reconferência apenas a perdas anteriores ou conflito deixa passar uma rejeição sem prova estável. Reutilizar `recordProof` e `revalidateProofs` sobre o conjunto consumido. Em falha, conservar o erro inicial e propagar indisponibilidade pelo canal de Q78. Conferir o percurso até `inspectLosses` e alterar `ship/lib/f6-decision.mjs` só se necessário. Descartar toda coleta ausente ocultaria recusas legítimas.
- **Q79.2** Em `checkChanges`, `checkSecurity` e mensagens dependentes, selecionar texto seguro antes de compor o rótulo, sem modificar o dado validado. Capturar genericamente a exceção ou abandonar o item perderia verificações independentes.
- **Q79.3** Corrigir só as referências internas do mapa. Sem nova dependência, migração de provas ou mudança para CLI, adaptador e publicador. Em regressão suspender envios, preservar provas e histórico, reverter apenas Q79 e reconciliar efeitos sob as guardas vigentes antes de retomar.

**F6.05 · Q77 A · [Critérios](spec.md#q77) · [Mapa canônico](contracts/interface-contract.md#q77).** Risco alto. Conservar a sequência de diagnóstico de `decideF6` e a leitura compartilhada por decisão. A coleta paralela de motivos em `inspectLosses` usa os mesmos verificadores sobre os dados disponíveis.

- **Q77.1** Em `ship/lib/f6-decision.mjs`, conferir a independência dos retornos vinculados antes de perder a multiplicidade no conjunto de participantes ou parar em `checkReviewScope`. Reutilizar a regra de `core/review.mjs`, alterando esse módulo somente se necessário para compartilhá-la. Conservar a cobertura na aprovação agregada.
- **Q77.2** Em `tdd-orchestrator/lib/quality.mjs`, alinhar os coletores estruturais das duas cópias. Propagar a categoria de cada verificador ao acumulador da origem antes dos retornos dependentes. O booleano de presença perde a distinção entre falta e rejeição. Inferir rejeição pelo diagnóstico global criaria publicações indevidas.
- **Q77.3** Vincular o conflito detectado por `recordProof` ao conjunto de leituras daquela avaliação, antes da exceção. Exigir ausência de conflito e reconferência final nos dois caminhos de entrega a `onLosses`. Comparar só a última imagem aceita A/B/A indevidamente. Uma marca global bloquearia avaliações futuras.
  **Q78 dentro de Q77.3.** Em `tdd-orchestrator/lib/quality.mjs`, separar a disponibilidade da coleta do primeiro diagnóstico. Preservar essa distinção internamente na passagem por `validateShipQuality` e na leitura fixada por `readQuality` em `ship/lib/f6-decision.mjs`. Apenas suprimir o callback deixa `quality.losses` ausente. Nesse caso, uma referência inválida anterior ao conflito pode fazer `checkQuality` lançar `rejected:quality` também na inspeção e `inspectLosses` marcar perda e rejeição comuns. Conservar a causa para a decisão principal e excluir apenas a contribuição conflitante na inspeção, sem generalizar a exclusão a toda coleta ausente. Trocar a causa por `inconclusive` quebraria o diagnóstico v1.

Sem listas de exceções, segundo validador, infraestrutura ou dependências novas. Os consumidores mantêm interfaces e persistência v1, sem migração de recibos. Em regressão, suspender envios, preservar provas, intenções e histórico, reverter só a correção Q77 e reconciliar efeitos sob as guardas vigentes antes da retomada.

**F6.05 · Q76 A · [Critérios](spec.md#q76) · [Tabela de decisão](contracts/interface-contract.md#q76).** Risco alto. Separar a coleta de reprovações da sequência de diagnóstico v1. Um retorno antecipado pelo primeiro erro esconde falhas e transformar toda perda em rejeição cria POSTs indevidos.

- **Q76.1** Em `ship/lib/f6-decision.mjs`, conservar a conferência de vínculo e revisão dos retornos. Reutilizar as regras do protocolo para apurar o veredito próprio de cada retorno antes da cobertura em `checkReviewScope`. Manter `checkReview` para a aprovação agregada, sem fabricar inventário.
- **Q76.2–3** Em `tdd-orchestrator/lib/quality.mjs`, reutilizar verificadores estruturais nas duas cópias. Separar presença e validade por campo antes de comparar identidades, ler referências ou calcular `qualityContextDigest`. Um digest impossível impede sua comparação, mas deve preservar a apuração de segurança. Evitar que `fieldCause` aplicado ao grupo apague uma reprovação. Sem segundo validador ou exceções por cenário.
- **Integração** Após `revalidateProofs`, preservar o repasse por `onLosses` em `validateShipQuality`. A decisão agrega por controle em `onRejected`, o adaptador confere o destino e a publicação mantém as guardas existentes. Releitura inconclusiva impede transmitir rejeições dessa prova.

Sem novas dependências, migração de recibos ou alteração de CLI, formatos e bootstrap. Preservar Q26, Q45, Q71–75 e §§14.1–3. Em regressão, suspender a operação, preservar recibo, intenção e histórico, reverter só a correção Q76 e reconciliar efeitos antes de retomar.

**F6.05 · Q75 A · [Critérios](spec.md#q75) · [Contrato](contracts/interface-contract.md#q75).** Risco alto. Os pareceres de eeb96642 delimitam duas correções nas fronteiras existentes.

- **Q75.1** Em `f6-publish.mjs`, `checkReceipt` pode lançar antes de `currentProtection`. Sem conflito registrado, a recuperação alcança `disable` com confirmação antiga. Invalidar antes da consulta e distinguir a trava constatada do erro de leitura. Na recuperação, separar a verificação de escopo da autoridade ainda a reconfirmar para que a guarda antecipada de `inScope` não elimine Q74.1. Só a confirmação atual pode liberar o efeito. Tratar toda exceção como conflito permitiria desarme indevido.
- **Q75.2–3** Em `f6-decision.mjs`, separar o formato dos participantes da cobertura por `checkReviewScope` e condicionar à rota apenas as classificações que dela dependem em `checkPromotions`. A contagem de duas promoções permite alcançar a recusa local espúria. Em `tdd-orchestrator/lib/quality.mjs`, distinguir ausência de dado e reprovação explícita em cada verificador estrutural e transmitir origens comprovadas após `revalidateProofs` via `onLosses` e `validateShipQuality`. Filtrar pela primeira causa perde a reprovação comum. Inferir rejeição de toda perda cria negativas falsas. Preservar o vínculo de `onRejected` com os controles em `f6-github.mjs`.

Sem migração de recibos, formatos ou dependências. Se a confirmação falhar, manter a entrega suspensa, conservar histórico e intenção e reconciliar conforme §14.2 após restabelecer acesso e conferir os efeitos. Nunca repetir envio incerto.

**F6.05 · Q74 A · [Critérios](spec.md#q74) · [Contrato](contracts/interface-contract.md#q74).** Risco alto. A comparação P1 em 49729153 mostra o pedido ainda armado, sem desarme nem releitura. A revisão técnica apontou quatro P2. Requisitos também identificou os de inventário e relatório. Usar as fronteiras atuais e alterar só as fontes necessárias e atribuídas.

1. **Q74.1** Em `f6-publish.mjs`, `currentProtection` revoga a autoridade antes de uma leitura que pode esbarrar na trava local. Distinguir o conflito de escrita de `checkReceipt` da reconfirmação de autoridade. Detectar a reserva antes de iniciar a atualização para retirada, conservar a intenção e o diagnóstico Q72 e manter o caminho independente de desarme com suas guardas vigentes. Não restaurar autoridade por exceção nem acrescentar releitura redundante. Uma consulta iniciada e inconclusiva deixa a autoridade revogada.
2. **Q74.2** Na inspeção por origem de `f6-decision.mjs`, condicionar a classificação dependente de `decisionTarget` à rota presente e usar `checkReviewScope` antes de interpretar `checkParticipants`. Continuar verificações independentes. Parar no primeiro erro esconderia outra reprovação.
3. **Q74.3** Na leitura de qualidade, conservar internamente a origem da rejeição onde a regra existente a determina e levá-la à inspeção. A desigualdade entre perdas descarta a causa comum quando ambas são verdadeiras. Reusar o verificador sem duplicar a regra de schema. Manter `decideF6` público e o vínculo por controle de `f6-github.mjs` até a publicação.
4. **Q74.4** Em `f6-publish.mjs`, `unresolved` trata a intenção sem ação como efeito pendente e impede ler a renovação. Após reconciliar ações e histórico, distinguir a ausência comprovada de envio em todas as guardas de pendência. Usar a sucessão de recibos de §14.2 somente com renovação válida. Apagar a intenção perderia autoria e liberar por histórico vazio isolado arriscaria duplicação.

**Migração e recuperação.** Sem conversão de dados v1, dependência nova ou mudança de bootstrap. Reabrir recibos sob reserva, preservar suspensão e efeitos confirmados. Em divergência, interromper efeitos, conservar provas e reconciliar antes de retomar. Se a correção regredir, bloquear promoção e voltar à última implementação validada sem restaurar recibo antigo nem rearmar o pedido.

**F6.05 · Q73 A · [Critérios](spec.md#q73) · [Contrato](contracts/interface-contract.md#q73).** Risco alto. Em d5db4361 a revisão técnica identificou falsa negativa e desarme indevido. Requisitos identificou reativação da avaliação anterior. Correção local nas fronteiras existentes de `ship/lib`.

1. **Q73.1** Combinar recusa global com `affectedControls` confunde perda com reprovação. Em `f6-decision.mjs`, aproveitar as verificações por origem para identificar rejeições explícitas, inclusive simultâneas. Usar só o primeiro erro ocultaria a segunda. Em `f6-github.mjs`, levar essa distinção interna com a prova vinculada, sem replicar validadores nem alterar a saída pública de `decideF6`. Em `f6-publish.mjs`, selecionar e reconferir por controle, reservando a perda para retirada.
2. **Q73.2** A igualdade instantânea em `checkFirstFailure` volta a passar após restauração. Na publicação, reconciliar efeitos e registrar no recibo, sob reserva, a invalidação da avaliação ao constatar troca em qualquer leitura, antes de sair ou continuar para outro controle. Reusar a suspensão persistente e a renovação existentes. Comparar identidade da prova e título observado com os vínculos originais, sem deduzir troca de erro de leitura. Verificar a invalidação também ao tratar intenções pendentes antes de qualquer repetição.
3. **Q73.3** Política igual pode sobreviver ao avanço da base. Centralizar a reconferência do PR e proteção atuais, revogando a autoridade anterior antes da leitura. Para versão, exigir a referência completa de `versionRef(current)` antes de restabelecer autoridade em todo caminho de desarme, inclusive recuperação de erro. Separar essa decisão da divergência de destino que impede publicar.

Sem dependência nova ou migração v1. Conservar recibos antigos e bloquear envio sem comprovação atual. Em falha de persistência ou regressão, parar envios, preservar reserva, recibo e histórico conforme §14.3, conferir efeitos via `reconcile` e exigir resolução da pendência antes de reavaliar. Não restaurar estado anterior à invalidação.

**F6.05 · Q72 A · [Q72.1–3](spec.md#q72) · [§§14.1–3](contracts/interface-contract.md#q72).** Na revisão local 4b8bceb7, técnica e requisitos identificaram a recusa de rota antes de `decisionTarget`. Requisitos também apontou que `outstanding` precede a guarda de suspensão e que `checkTitle` aceita qualquer texto. Comparar só o recibo criado de `expected` reproduz o destino observado. Mover toda retirada para depois da guarda arriscaria conservar sucessos perdidos.

Em `ship/lib/f6-github.mjs`, separar da decisão pública a comprovação interna por `verifyTarget` de `core/handoff.mjs` entre destino observado e `proven` original, mesmo no erro de rota e em produto nas rotas `direct`, `single` e `consolidated`. Derivar o título esperado da base e da versão validada por `inventory`. Disponibilizar esses dados à publicação sem alterar precedência, motivo, elegibilidade ou apuração independente de perdas em `f6-decision.mjs`.

Em `ship/lib/f6-publish.mjs`, reconciliar o histórico e distinguir a origem por controle antes de retentar. Aplicar a condição única do contrato no caminho comum de envio, inclusive em `outstanding`. Reconsultar PR e prova a cada tentativa e confrontar com a decisão original. Suspensão veta a tentativa antes de usar qualquer avaliação para autorizá-la. Conservar o caminho próprio de retirada e desarme. Sem continuidade demonstrável, manter a pendência para reconciliação, sem fabricar vínculo retroativo.

Sem nova dependência, migração de recibos v1 ou mudança de CLI, Q26, Q45 e bootstrap. Em regressão, suspender envios, preservar reserva, intenções e histórico, reverter só o ajuste Q72 nos dois módulos e reconferir efeitos e guardas antes de retomar.

**F6.05 · Q71 A · Q71.1–2 · [§§14.2–3](contracts/interface-contract.md#q71).** Na revisão deba94b5, `withdrawLoss` aplica o filtro de sucesso a toda versão e suprime a negativa inicial. Em produto, `renew` exige prova favorável e deixa a negativa ligada ao destino parcial de `newReceipt`. A comparação integral impede a escrita e bloqueia a recuperação seguinte.

Concentrar a correção em `ship/lib/f6-publish.mjs`. Reusar observação do PR, decisão, histórico completo e persistência sob reserva. Resolver intenções anteriores primeiro. Identificar a origem da decisão pelo recibo e ações confirmadas. Para desarme isolado, estabelecer a primeira decisão com os dados já conferidos e encadear o recibo anterior antes de persistir a negativa. Manter a renovação de suspensões separada. Filtrar por sucesso atribuível na retirada. Classificar pela classe do PR ou apenas pela inelegibilidade confunde pendência e primeira decisão. Relaxar a igualdade de destino arrisca escrever em outra revisão.

Sem dependência nova, migração de v1 ou mudança de CLI, bootstrap e perfis Q26/Q45. Em regressão, parar publicações, preservar reserva, recibos e histórico, reverter apenas o ajuste Q71 e reconferir antes de reconciliar. Se já houver intenção vinculada a destino incompleto, manter o bloqueio e encaminhar à coordenação sem reatribuição automática.

**F6.05 · Q70 A · Q70.1–2.** Em e7ee60e9 o espelho do resumo perde o padrão de `enabled` ao substituir o objeto parcial. Mesmo comparar uma fonte consigo pelo normalizador aplica vetos de adesão a revisões válidas. Corrigir só o espelho deixaria a segunda causa ativa.

Em `release-bootstrap/scripts/f6.mjs`, manter intacta a decisão normal de `inspectProtection`. Só no diagnóstico da falha, isolar uma verificação estrutural em memória por papel conforme [§14.4](contracts/interface-contract.md#f6). Verificar cada entrada original com seus próprios requisitos antes de classificar o conflito. Reusar apenas verificações estruturais independentes da adesão nessa etapa. Evitar espelhos de outro papel, preenchimento cruzado e exceções por combinação. Preservar `ProtectionError`, política compartilhada, Ship e salvaguardas de Q68–69.

Sem dependência nova ou migração de consumidores e histórico v1. Se a classificação regredir, suspender, preservar reserva, vínculo e emissor, desfazer só o ajuste Q70 e reconciliar antes de retomar.

**F6.05 · Integração local.** No fluxo comum de publicação do Ship, separar a suspensão do avanço da apuração pelo recibo original conforme [§14.3](contracts/interface-contract.md#f6). Retornar cedo por reabertura no mesmo destino ou desarme ineficaz de pedido externo deixaria um sucesso inválido visível até outra chamada. Reconciliar cada efeito pendente sem repetir o confirmado.

Em `ship/lib/f6-publish.mjs`, manter a comparação do contexto que exige suspender e bloqueia o avanço. Só para reconhecer reabertura, selecionar a referência anterior conforme [§14.3](contracts/interface-contract.md#f6) antes de atualizar a suspensão. O recibo é localizado pela ponta, mas os eventos pertencem ao PR. Cortar a lista pelo tamanho da geração de outro PR pode ocultar a perda até a chamada seguinte. Preservar a recusa de `reconcile` e os recibos v1 sem migração. Após interrupção, reler os status e concluir apenas retiradas pendentes.

No bootstrap, concentrar a conferência de que o repositório e a regra permitem o squash usado pelo Ship na inspeção de política reutilizada pela CLI (§14.4). Verificar só na ativação permitiria gravar uma adesão incompatível. Se houver mudança após efeito parcial, manter a reserva para reconciliação conforme o protocolo existente. Retomar com nova proposta ou restaurar o delta autorizado. Sem migração de política, recibos ou consumidores v1.

**F6.05 · Q49 A · Decisão do coordenador.** A variável desaparece no reinício e o recibo por ponta não alcança outra revisão. Compartilhar a descoberta por destino de [§14.4](contracts/interface-contract.md#f6) entre `runF6` e o adaptador `f6-github` em `release-bootstrap/scripts/lib/f6-binding.mjs`. Incluir o módulo em `files` de `package.json`. Resolver o diretório pessoal da conta confiável sem depender da instalação. Evitar corrida entre políticas diferentes com criação exclusiva e releitura do vínculo sob reserva antes dos efeitos. Interrupção ou escrita incompleta exige reconciliação, nunca substituição automática.

**F6.05 · Q50 A · P1 definido pelo coordenador.** Criar o lock primeiro deixa a primeira releitura de `setup` invisível ao Ship sem caminho explícito. Usar o próprio vínculo como sinal durável antes do lock. A guarda interna de `runF6` serializa escritores e não serve à descoberta. Estender o leitor compartilhado para reconhecer a aquisição inclusive sobre política anterior, sem serviço ou máquina de estados paralela.

Reutilizar a proposta, a guarda de retomada e a reserva de [§14.4](contracts/interface-contract.md#144--contrato-do-release-bootstrap). Separar a vista usada para reconferir o digest original da leitura real usada para verificar a posse. Converter a aquisição em vínculo estável somente com lock confirmado e recuperável. Assim uma queda antes da conversão permite retomar a aquisição e uma queda depois usa a retomada comum. Em desfazimento comprovado, retirar o lock próprio antes do sinal de aquisição. Manter o fluxo de migração abaixo, inclusive quando o único delta for criar o vínculo.

**Q51 A · Cenário 7, decisão do coordenador.** Em `runF6`, antes da primeira releitura sob reserva, manter em memória o alvo original, `expected` com as origens de `requiredChecks` e `record` inclusive ausente. Reusar `equal` para confrontá-los com a releitura antes de desfazer, além de verificar a posse atual. Conferir apenas o disco contra a leitura mais recente aceitaria um registro concorrente e o indicador de conflito de PR não detecta troca de emissor. Na divergência de origem, preservar a descoberta para reconciliação conforme §14.4. Manter a autorização original em `--resume`. Sem migração adicional, novos arquivos, estados, formatos, flags, efeitos ou dependências.

**Recuperação Q49 A definida pelo coordenador.** Retirar o vínculo primeiro deixaria a reserva invisível. Liberar a reserva sem prova durável impediria distinguir limpeza pendente de vínculo órfão. Após confirmar o retorno sob reserva, atualizar atomicamente o vínculo com o marcador de [§14.4](contracts/interface-contract.md#f6). Reutilizar a normalização das proteções para o digest da fronteira e a guarda de retomada para excluir escritores até a retirada final. Com reserva, conservar a retomada habitual. Sem ela, limitar a recuperação comprovada à limpeza local.

Na projeção do bootstrap, obter a origem esperada da política apenas para nomes F6 canônicos presentes sem restrição de aplicativo e manter a evidência do emissor separada. Compartilhar a distinção entre indício e nome válido com o Ship. Na entrada de `ship/bin/ship.mjs`, resolver a raiz física do Git como no Node antes do handoff, preservando a comparação estrita no núcleo e a leitura de `plan`.

**Migração e recuperação.** Atualizar os dois leitores juntos. Para adesão v1 anterior sem vínculo, manter o caminho explícito e propor sua inclusão pelo fluxo autorizado antes de dispensar essa configuração. Uma reserva antiga sem qualquer referência externa não é localizável automaticamente. Recuperar o caminho confiável original e reconciliar antes de prosseguir. Em falha, manter os leitores compatíveis e retomar pelo §14.4. Só voltar a uma distribuição que ignora o vínculo após retorno confirmado e limpeza verificada.

**F6.05 · Q49 B · Decisão do coordenador.** Preservar a descoberta, o diagnóstico e a raiz Windows de A. No fluxo comum de `ship/lib/f6-publish.mjs`, aplicar [§§14.2–3](contracts/interface-contract.md#f6) antes de aceitar renovação. Preencher a suspensão sem destino antes de comparar os eventos pode ocultar a reabertura. Reutilizar a seleção por destino e prefixo e o caminho de retirada da primeira observação. Conservar a renovação normal quando não houve reabertura.

Para AC6.3.2–3 (Q52 A, decisão do coordenador), limitar a mudança a `ship/lib/f6-publish.mjs` e reutilizar as leituras de `ship/lib/f6-github.mjs`. Invalidar a confirmação em memória ao iniciar cada observação, antes de qualquer leitura. Só habilitar o desarme após reconfirmar proteção, política ativa, autoridade e identidade interna conforme [§14.3](contracts/interface-contract.md#f6). Aplicar a mesma condição ao tratar erros. Reusar o PR inicial ou repetir a consulta em `catch` pode ocultar perda de autoridade. Conferir só a base admite origem externa. Exigir título conclusivo impediria proteger o alvo interno. Reconciliar desarme e retirada separadamente, sem condicionar uma tentativa ao sucesso da outra. Na dúvida de escopo, suspender até nova observação por `reconcile`. Preservar v1 e os limites de confiança, sem migração, estado persistente adicional, interface, serviço ou dependência nova. Fixar o prazo no publicador assim que confirmar o par para acompanhamento, antes de consultar resultados de CI, e propagar o mesmo vencimento ao transporte e à espera. Iniciar no primeiro intervalo deixaria a latência inicial fora do limite. Reutilizar a classificação de `quality`.

Sem migração de recibos ou política, dependências novas ou alteração de CLI. Em interrupção, preservar suspensão e intenções, reconciliar pelo mesmo PR e concluir só efeitos pendentes. Reavaliar a geração antes de renovar. Após expiração, conferir o par antes de iniciar outra tentativa.

**F6.05 · Q53 A · Decisão do coordenador.** Manter as fronteiras de [§§14.2–4](contracts/interface-contract.md#f6) e os controles Q52.

- No bootstrap, `issuer` verifica colisões nas páginas antes de selecionar os últimos estados, como no Ship. Filtrar primeiro por igualdade exata esconderia falhas. Manter separada a projeção da proteção.
- No Ship, usar os dois vereditos de `gateReports` e o resultado do validador na apuração de perdas de `inspectPresence`. Antecipar comparações pode mascarar reprovação. Preservar a ordem de `decideF6`.
- Compartilhar a regra de componente de `generatedVersion` com a confirmação anterior ao desarme, lendo a base protegida vigente. O prefixo aceita outro componente e exigir o diff inteiro para desarmar impediria conter pedidos indevidos. Preservar transporte compartilhado e retirada independente.
- Para PR novo, separar abertura autorizada e reconciliação conforme [passo 5](ship/SKILL.md). Sem migração de dados, novas opções ou dependências. Se faltar confirmação, suspender, rever origem, configuração e provas e reconciliar o destino observado sem repetir efeitos confirmados.

**F6.05 · Q54 A · AC6.1 e AC6.5.** Aplicar a regra do coordenador em [§14.2](contracts/interface-contract.md#f6) apenas em `ship/lib/f6-github.mjs`. Reusar a seleção por SHA em `results` e `quality`, inclusive no push integrado. Separar a detecção de colisões e grafias da avaliação do resultado escolhido. Filtrar por nome exato ou emissor antes da contagem oculta colisões. Juntar páginas de SHAs distintos cria falsos bloqueios. Preservar vínculos, diagnósticos, prazos, retirada independente e fluxo de versão. Sem migração ou mudança de bootstrap, v1, interfaces, autorização, alcance ou dependências. Corrigida a origem, reconciliar o PR observado sem repetir efeitos.

**F6.05 · Q55 A · Decisão do coordenador.** Em `ship/lib/f6-github.mjs`, reutilizar a paginação, a validação de nomes de `statusHistory` e `qualityCandidate` por SHA. Em `ship/lib/f6-publish.mjs`, aplicar a inspeção antes de devolver `legacy` a `deliverProduct` e na confirmação por `finish` e `integrated` ([§§14.2 e 14.4](contracts/interface-contract.md#f6)). Ler só um tipo de resultado oculta homônimos. Repetir a seleção pré-merge confundiria o squash com o temporário. Reservar `quality` na confirmação ao push integrado. Se faltar evidência, interromper, corrigir a origem e reler o mesmo PR conforme a adesão, sem repetir efeitos. Sem migração, novas dependências ou mudanças em v1, retirada, prazos, autorização e versão.

**Seguimento Q55 A · Dois P2 do coordenador.** Em `ship/lib/f6-github.mjs`, compartilhar a comparação de cada `head_sha` com o SHA da consulta entre `results` e `inspectChecks`. Validar só o candidato escolhido deixa passar respostas contraditórias em árvores sem CI obrigatório. Manter a seleção e as verificações de `quality`, inclusive o diagnóstico de origem. Em `ship/lib/f6-publish.mjs`, contextualizar a recusa em `finish`, onde o merge é conhecido. Um tratamento global poderia anunciar merge antes de ocorrer. Preservar a causa segura, a suspensão e a prioridade dos erros de retirada. Sem alteração de confiança, política, dependências, prazos ou migração de recibos v1. Corrigir a leitura e retomar conforme o guia. O único ajuste auxiliar é a resposta paginada do simulador legado no GREEN.

**Q55 A · P2 de precedência autorizado pelo coordenador.** Em `ship/lib/f6-github.mjs`, separar a coleta paginada da verificação de identidade. Em `inspectChecks`, validar estrutura e nomes, guardar o resultado de `qualityCandidate` e conferir o SHA de todos os checks antes de devolvê-lo, mesmo sem candidato. Rejeitar o SHA na coleta oculta colisões entre páginas. Preservar a verificação em `results` antes do avanço, o legado e a retirada independente. Reusar a mesma leitura, sem dependências novas ou migração v1. Em caso de recusa, manter a suspensão e retomar pelo guia após corrigir a origem.

**F6.05 · Q56 A · Decisão do coordenador ([§14.4](contracts/interface-contract.md#144--contrato-do-release-bootstrap)).** Em `ship/lib/f6-github.mjs`, a busca textual de indícios não prova completude. Em cada passagem por `protection` sem política, após a recusa por indícios e antes de devolver o legado, reutilizar a validação de leitura de `normalizeProtection`. Comparar recursivamente a informação exigida pelo resumo conforme §14.4. Igualdade integral descartaria detalhes legítimos e uma exceção para `restrictions` deixaria outros controles sem cobertura. Manter separadas as condições exclusivas de adesão.

**Q58 A · Decisão do coordenador.** No caminho legado de `protection`, verificar a coerência interna de cada lista de controles comuns em ambas as leituras de dados (`summary` e `full`), inclusive onde o resumo não exige correspondência. Repetir na reconferência. A busca de `coversControl` pode terminar no primeiro candidato válido e ocultar conflito. Preservar o pareamento distinto e verificar também os demais registros da mesma identidade na lista correspondente. Um índice global confundiria controles independentes. Sem heurísticas de nomes, dependências novas, mudanças de API ou migração v1. Em caso de conflito, reconciliar a origem e repetir a leitura antes do pedido.

**Q59 A · AC6.5 e AC6.7.** Compartilhar os comparadores puros de cobertura e coerência de identidades em `release-bootstrap/scripts/lib/f6-policy.mjs`, já empacotado. Consumir em `ship/lib/f6-github.mjs`. Manter normalização, precedência dos erros e efeitos nos respectivos consumidores. Duplicar a comparação favorece divergência e importar Ship no bootstrap inverteria a dependência. Sem infraestrutura nova nem migração de política ou recibos. Uma contradição antes aceita pode bloquear a adesão. Reconciliar a origem, reler e renovar a proposta sem reescrever a referência histórica.

Em `release-bootstrap/scripts/lib/f6-policy.mjs`, validar nomes antes de comparar em minúsculas como `normalizeRules` do Ship. Aplicar a unicidade na compatibilidade de adesão do projeto e da regra efetiva. Em `decideF6`, reutilizar a validação de compatibilidade de `projectDifferences` quando houver projeto em `setup` ou `upgrade`. Preservar a precedência dos diagnósticos e barrar a incompatibilidade antes da proposta ou do primeiro efeito. Depender apenas da CLI deixaria a decisão pura livre para salvar `preparing` com projeto inválido. Manter a CLI e a decisão sem projeto. Preservar a comparação histórica de `restore`. Sem migração v1 ou nova infraestrutura. Corrigir a fonte e reler antes de prosseguir. Após efeito parcial, conservar a reserva e o emissor e seguir a retomada de §14.4. Preservar Q26, Q45 e Q55 A e B.

### Condições de confiança

**Q25 e Q26 aprovadas pelo responsável.** O perfil abaixo delimita a aceitação do risco residual. O coordenador é o único operador autorizado para ensaio e ativação após os gates correspondentes. A autorização de versão continua independente.

Na leitura do repositório pessoal em 14/12/2026, `main` exigia PR, zero aprovações humanas obrigatórias, atualização estrita e `quality` da integração Actions. Auto-merge estava habilitado. O modelo da base definia apenas o nome de `quality`. Na candidata, o [modelo de ruleset](release-bootstrap/templates/github/ruleset.json) fixa `integration_id: 15368` do Actions, também verificado no destino observado. Revalidar no alvo, sem copiar IDs de outra instalação.

Admitir inicialmente um repositório por vez, uma branch padrão protegida, mudanças internas, um coordenador de entrega e identidades de escrita confiáveis. Inventariar também integrações com escrita. Preservar regras mais fortes. Aprovação humana obrigatória preexistente, fork, fila de merge ou política de organização incompatível deixam a automação fora do perfil homologado. Não relaxar proteção para obter compatibilidade.

O GitHub avalia o status por repositório, SHA e contexto. Um mesmo commit pode aparecer em mais de um PR. A proteção estrita reduz o risco de base desatualizada, sem vincular o recibo ao número do PR. A validade por PR é conferida pelo Ship. Outra identidade autorizada pode publicar no mesmo contexto ou integrar por fora após os verdes. Não há transação entre publicar dois resultados, observar a base e realizar o merge. Se for obrigatório impedir essas situações inclusive fora do Ship, **reter a ativação** e rever o mecanismo. Não apresentar essa garantia como testada.

### Fronteiras e impacto previsto

| Área | Alteração planejada | Preservar |
|---|---|---|
| Fábrica, TDD e Deep Review | Reutilizar as decisões de [revisão](core/review.mjs), [validação](core/validation.mjs), promoção e qualidade. Só ampliar o produtor se a análise demonstrar dado indispensável ausente. | Checkpoints, identidades, cobertura, dois eixos, dez controles e limites de correção. |
| Ship | Uma decisão compartilhada entre abertura, PR existente, recuperação e versão. Separar avaliação local dos efeitos remotos. Ajustar a orientação de falha do auto-merge e os dois pontos que o solicitam. | Tipos da F7, vínculo de issue, modo local, planejamento sem escrita, deploy e recuperação da F8. |
| Release-bootstrap | Diagnosticar capacidades, gerar proposta de alteração mínima, aplicar com autorização e conferir o estado efetivo. Alinhar skill, modelos, guia e política real. | Hooks, checks e regras extras, origem de `quality`, exceções legítimas e configuração personalizada. |
| GitHub e Release Please | Manter `quality` do CI. Configurar os dois status no ruleset somente depois da prova. O Ship avalia o PR de versão gerado. | Nenhum segredo novo no CI de PR, nenhuma execução privilegiada de código candidato, nenhuma dependência circular entre CI e status. |
| Distribuição e documentação | Se houver módulo novo, incluir na lista do pacote e testar a CLI extraída. Atualizar as duas skills, guias e exemplos quando implementados. | Sem novo daemon, plugin ou perfis. A versão 0.6.0 continua utilizável em projetos sem a F6. |

**Custo e decisão de implantação.** Uma decisão positiva nova requer duas publicações de pendência e duas de sucesso, além das leituras de confirmação. Na retomada, reutilizar o par vigente e as provas atuais sem repetir a revisão ou a varredura. O perfil é de risco alto por alterar proteção e publicar decisões de confiança. O [roteiro de implantação](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/releases.md#f6) separa ensaio, ativação, versão e retorno. Nenhuma alteração remota é consequência deste planejamento.

<a id="v090"></a>

## v0.9.0 · Plano da evolução

**Decisão e sequência R2.** O responsável e o comitê aprovaram a emenda de risco alto. A autoria é do papel de SDD. Alignment preserva o objetivo, Architecture decide fronteiras e a coordenação libera RED após as duas leituras independentes da mesma revisão. A–G seguem em ordem. B–E compõem uma única mudança integrada e cada revisão intermediária avalia somente o incremento autorizado. Os marcos anteriores da candidata experimental registram o histórico. [Critérios](spec.md#v090) · [Provas](tasks.md#v090) · [Contrato](contracts/interface-contract.md#v090)

**Regra vigente do mapa por atribuição.** A arquitetura de quatro origens e do snapshot `version: 1` continua exata para runs sem `preferByAssignment`. A quinta origem e o snapshot `version: 2` seguem o [plano da preferência por atribuição](#preferencia-por-atribuicao-plano).

| Fase | Arquitetura e dependências | Alternativa e consequência |
| --- | --- | --- |
| A | Consolidar a matriz, contrato, tarefas e guia com a fronteira de ameaças ratificada, antes do RED. | Decidir por leitura do código experimental faria os requisitos herdarem regras aposentadas. |
| B | Expor `resolveWorkspace(root)` no adaptador local e reutilizar a verificação de identidade em `core/routing-authority.mjs`. O adaptador lê o catálogo de workspaces existente e a sessão vinculada. A operação `workspace(cwd)` permanece legada. O núcleo decide reserva, revisão e resultado. | Usar a operação legada para resolver poderia criar workspace. Usar só o ID do contexto poderia enviar para outra pasta. Uma cauda de logs pode ocultar erro anterior. |
| C | Manter v1 de entrada, snapshot fechado, precedência e abertura separada de `options`. Recusar o formato experimental nos validadores existentes. | Conversão ou tolerância silenciosa perderia a proveniência da intenção e poderia duplicar envio. |
| D | Usar um coletor e decisão compartilhados pelos diagnósticos e E. Consultar provedores e modelos, interpretar IDs inequívocos e sinalizar ausência de verificação do modo. | Deduzir ID pelo título ou exigir ensaio físico introduziria uma autoridade que a fonte consultada não oferece. |
| E | Na primeira seleção, reaproveitar `authority()` e `resolveWorkspace(root)` de B. Depois, usar `authority()` e `lookupWorkspace(root, id)` nas seleções e barreiras, pelo vínculo fixado na primeira intenção roteada, inclusive `absent`. CAS único grava intenção, correlação, recibo e progresso oficial da tarefa. Na coleta, confirmar vínculo e resultado. | Resolver outra vez por raiz ou reaplicar o desempate do ambiente permitiria trocar o workspace do run. Reescolher o destino na retomada ou reenviar após erro de modo, timeout ou busca vazia arriscaria duplicação. |
| F–G | Conferir consumidores, empacotar, validar instalação, atualização e retorno em separado. Depois executar piloto e auditoria da mesma candidata. | Trocar a distribuição durante trabalho inconclusivo pode tornar a intenção ilegível e induzir envio duplicado. |

**Fronteira da Fábrica.** Usar interfaces públicas existentes do Paseo pelo adaptador local. Sem dependência, perfil ou serviço novo. Alterações no Paseo, daemon, perfis, configurações e workspaces ficam fora da entrega. A fase B comprova a fronteira com dublê local, sem daemon ou rede. A integração com despacho e recibo cabe a E. B–E só podem ser promovidas em conjunto. Registros de rodadas subsequentes neste capítulo descrevem a candidata experimental quando exigem prova de poder ou versões. Permanecem válidas as guardas de entrada, identidade, revisão, estado e efeitos compatíveis com R2.

**AC04 · Arquitetura e recuperação na rodada 2.** A coordenação ratificou a validação do caminho completo antes da resolução local, com a raiz gravada como referência. Reutilizar a comparação da Fábrica em `core/routing-authority.mjs` e as operações existentes em `adapters/paseo.mjs`. Resolver um caminho ambíguo primeiro incorporaria o volume corrente à identidade. Tratar toda falha de comparação como contradição invalidaria prova por mera indisponibilidade. A reconfirmação excepcional de autoridade limita o custo a uma consulta adicional por contradição de workspace na coleta. A fase E integra as barreiras de despacho, a estabilidade antes do envio e a consulta final do conjunto completo da sessão após `find` e logs. A correção de B dispensa migração de configuração, workspace ou checkpoint. Em caso inconclusivo, conservar a reserva e restabelecer a conexão autorizada para recoletar a tentativa original. O núcleo aplica os efeitos duráveis de AC13. [Contrato](contracts/interface-contract.md#v090-observacao-ac04)

**E parte 1 · Aplicação da fronteira ratificada.** Proteger dados e escopos, autoridade, raiz, workspace, revisão, correlação, recibo, reserva e orçamento. As fontes autorizadas são o cadastro protegido e o ambiente do operador. Alvo, plano e observações externas passam pelas guardas de entrada, classe de dados, escopo, orçamento, redirecionamento, identidade, revisão e veto vivo. Reusar a decisão de D sem consulta de versão nem arquivo de prova. Conferir o workspace nas três posições de despacho, manter a reserva diante de incerteza após invocação e recusar recibo ausente, adulterado ou fora do vínculo na releitura. A verificação do delta compara estados finais e a contenção do sistema operacional fica fora de sua garantia. Revogação após invocar pode deixar a tentativa pendente até reconciliação conclusiva. A coordenação libera RED pela fronteira já ratificada. A revisão intermediária se limita ao incremento autorizado. A prova de segurança da candidata e a homologação ficam nos gates finais. [Provas e dependências da fatia](tasks.md#v090-e-r2-parte-1) · [Contrato de despacho](contracts/interface-contract.md#v090-routing-dispatch)

<a id="v090-e-coleta-r2-threat-model"></a>

**E · Coleta R2 · Modelo de ameaças (threat-model).** A coordenação ratificou a fronteira antes da liberação de RED. Ativos protegidos: dados, escopo, orçamento, identidade de autoridade/host/home/workspace/raiz, correlação, reserva, prova e histórico. Cadastro privado e operador são confiáveis. Alvo e observações são entradas não confiáveis. Cobrir troca de autoridade, pasta, workspace ou escopo, abertura enganosa e duplicação após resposta de início perdida. Manter guardas de entrada, dados, orçamento, redirecionamento e revogação. A conferência do delta compara estados finais e o confinamento do SO fica fora da garantia. Prova de segurança e homologação da versão ficam nos gates finais.

Reusar as operações existentes do adaptador e do núcleo. Aplicar a barreira final descrita no [contrato AC13](contracts/interface-contract.md#v090-execution-identity) antes da transição durável. Reaproveitar a reconfirmação específica da contradição de workspace. Confiar só na leitura inicial admitiria resposta de outra origem; repetir no laço CAS consumiria consultas sem confirmar o ponto original da observação. Preservar a ordem e as guardas de AC14.7, o esquema do checkpoint e `options` da 0.8.x. Checkpoints compatíveis dispensam migração. Em dúvida após `start`, conservar correlação e reserva e recuperar pela conexão autorizada da mesma sessão. No ensaio Windows da coordenação, a sessão sintética permaneceu `unknown` apesar do vínculo e de histórico completo com abertura em objeto. A comprovação da recuperação fica pendente de nova consulta da mesma sessão sem reenvio. [Provas](tasks.md#v090-e-coleta-r2-provas)

**Evidência de entrada da decisão.** A coordenação observou no Windows `modes` com títulos e `defaultMode` com ID. Sete sessões históricas `closed` sem arquivamento exibiam envelopes na forma esperada, algumas acompanhadas de erros. A coordenação também registrou uma sessão `idle`, cuja tradução segue a convenção vigente. Num ensaio sintético relatado pela coordenação, a interrupção só do coordenador e a retomada por correlação em outra instância resultaram em `completed` com revisão, configurações e resultado válidos, sem segundo envio. São insumos para AC04 e AC07–08. Homologação e segurança da candidata permanecem em F–G.

**Histórico da abertura.** A coordenação confirmou a base `de54de4` e o delta documental desde `487f43d`, restrito a `README.md`, `docs/paseo` e `docs/releases`. A abertura anterior usou a rota completa legada da 0.8.0 com `options` em uma distribuição coordenadora separada.

**Histórico · Ratificações e decisões em aberto.** Na demanda confirmada, o coordenador ratificou a interface de AC03 e o limite de prova de AC04, registrados no contrato. A prova positiva de ausência em dublê é suficiente em B. A tradução Paseo mantém a incerteza diante de lista vazia, timeout, ambiguidade ou vínculo insuficiente. Na rodada 2 da fase B (`v090-b-r2`), dois pareceres apontaram o link relativo da distribuição e a aceitação de texto livre como prova de encerramento. O coordenador ratificou AC03–04 e aprovou G-A. A autorização de B continua condicionada à revisão desta correção antes do RED. Naquele momento, versões de modo, fontes externas, pisos, preços, formatos diagnósticos, compatibilidade do estado roteado e autorizações concretas do piloto ficaram para fases posteriores. A ratificação de C abaixo fecha os pisos, a representação inicial do custo e a compatibilidade do checkpoint. A comprovação de modo e a observação de preço seguem para D. Registrar decisões com dono, fonte, revisão e consequência nos documentos canônicos. [Contrato](contracts/interface-contract.md#v090) · [Decisões pendentes](tasks.md#v090-decisoes)

**Histórico · Decisões da fase C.** A coordenação promoveu G-B em `54e49f8` e ratificou o modelo abaixo, a autoridade pessoal externa ao alvo, o papel exclusivamente restritivo do projeto, os padrões distribuídos, o snapshot imutável e a precedência atômica. A ratificação em `d098c4e9` fecha a precedência dos erros, os limites de entrada e a fronteira de escrita do estado. A CLI discrimina a entrada legada, o núcleo valida e materializa a política antes de persistir e `core/store.mjs` vincula o envelope v2 ao snapshot íntegro. Reutilizar inventário, gravação transacional e controle de versão. Manter o v1 para o legado e usar v2 para o opt-in, pois reutilizar v1 no roteado permitiria leitura pela 0.8. O manifesto inclui os novos módulos e os padrões. O contrato fixa os formatos e os erros. D decide a fonte verificável de modo, saída diagnóstica e avaliação de opções. E decide revogação e despacho. [Contrato C](contracts/interface-contract.md#v090-routing-schema)

**Rodada 2 de C (`v090-c-checksum`).** Em `26d3eea`, a coordenação ratificou o contrato vigente e o modelo de ameaças. A leitura incremental da CLI identifica a rota antes de materializar a entrada acima do teto v1. A rodada estabeleceu a prioridade sobre falha de alvo, hoje regida pela tabela de AC05.5. No opt-in, a validação de escopo antecede a resolução da política e mantém a abertura do estado na ordem vigente. A fronteira de leitura do armazenamento sanitiza JSON e UTF-8 indecifráveis antes de classificar o envelope; a versão identificável conserva suas guardas. Reutilizar as validações e os consumidores existentes. A correção dispensa migração de estado e alteração de formato. [Ordem e diagnósticos](contracts/interface-contract.md#v090-routing-schema) · [Provas da rodada](tasks.md#v090-provas-c-r2)

**Novo ciclo de C após v090-c-fix.** G-C foi bloqueado em `aa2cc6d` com duas rodadas consumidas. Os pareceres de arquitetura e requisitos e a triagem local motivaram o replanejamento registrado em `.factory/runs/v090-c-fix/replanejamento.md` e `.factory/runs/v090-c-fix/triagem.log`. A demanda confirmada superou a espera por autorização desses registros. A coordenação ratificou as decisões abaixo e autorizou novo ciclo SDD/TDD vinculado ao bloqueio, com teto de duas rodadas, preservando a rodada anterior.

**Arquitetura da correção.** O leitor de planos da CLI classifica os bytes efetivamente capturados. Usa memória limitada até o teto e, para entrada grande, copia os bytes em blocos pequenos para uma captura temporária privada, com controle exclusivo, nome aleatório, fora do alvo e sob a área temporária confiável do operador. Depende de leitura regular da origem, verificação de metadados pelo descritor e limpeza em `finally`. Reler a origem após classificar permite consumir outra versão. Materializar todos os planos antes de classificar viola o limite do opt-in. Aplicar o teto ao legado quebraria a compatibilidade. O núcleo valida a estrutura e o ID portátil, resolve identidades cadastradas e só então aplica os filtros. A validação de entrada opt-in recusa a repetição do par `[question, answer]` pela igualdade dos valores, qualquer que seja a ordem das chaves. Preservar a regra de conflito de `core/alignment.mjs` sem alteração ou contorno e usar o diagnóstico da entrada opt-in em ambas as recusas. A coordenação ratificou essa distinção em `v090-c-captura` e manteve as demais decisões de `d862c9d`. Reutilizar a guarda de portabilidade usada pelo armazenamento e manter a prioridade de adaptador. [Contrato](contracts/interface-contract.md#v090-captura-plano)

**Rodada 2 do ciclo replanejado de C.** A coordenação ratificou AC05.4 e o modelo de ameaças na demanda sobre a candidata `c87f812`, após os dois pareceres convergirem sobre a precedência legada (P1) e a cobertura da sonda (P2). A falha na consulta ao alvo usada por `captureParent` em `core/plan-capture.mjs` atualmente encerra a abertura com `Plano inválido.` antes de validar o adaptador. Ratificou-se a classificação excepcional apenas para diagnóstico, sobre o descritor já aberto, por blocos e com memória limitada. A classificação mantém as verificações da origem e identifica o opt-in e o último adaptador próprio na raiz. A alternativa de abortar antes da classificação perde o diagnóstico legado. Criar o auxiliar sob isolamento incerto expõe os bytes, e reabrir a origem permite diagnosticar uma entrada diferente. Materializar o plano inteiro no percurso excepcional elimina o limite de memória. O fluxo normal mantém a captura única privada. A correção da sonda depende de normalizar URLs com `fileURLToPath` e demonstrar que o acesso real aos padrões incrementa a contagem. [Contrato da captura](contracts/interface-contract.md#v090-captura-plano) · [Provas e liberação](tasks.md#v090-provas-c-alinhamento)

**Ciclo de causa raiz sobre `62fc23f`.** G-C ficou bloqueado em `v090-c-precedencia`. O responsável determinou conservar `INVALID_ADAPTER` quando identificável e delegou os replanejamentos técnicos seguintes à coordenação, com os gates vigentes. A coordenação ratificou AC05.5 e as fronteiras de C, com até duas rodadas. O registro `.factory/runs/v090-c-precedencia/diagnosticos.log` mostra estrutura opt-in mascarando adaptador inválido e o percurso excepcional aceitando prefixos de JSON inválido como classificação. O histórico de `.factory/runs/v090-b-r2/execucao-v090.md` registra 29 provas da rodada e 91 anteriores aprovadas na base.

**Arquitetura do diagnóstico.** Separar coleta de fatos sintáticos da seleção do erro. Preferir um leitor sintático por blocos compartilhado pela classificação em memória, pela captura privada e pelo percurso excepcional, sem dependências novas. Validar UTF-8, tokens, separadores, valores, fechamento e escapes através de fronteiras dos blocos. Registrar presença de `routing`, último `adapter` próprio da raiz e recusas opt-in alcançáveis. Exceder limite de esquema v1 não encerra por si só a classificação sintática. Se as guardas impedirem concluir com segurança, falhar fechado. Só aplicar a tabela após verificar leitura, estabilidade, sintaxe e fatos de raiz. Materializar apenas o que o fluxo de abertura permite, conforme o contrato. Abortar no primeiro erro de esquema perde o diagnóstico ratificado. Manter analisadores diferentes para cada percurso aumenta o risco de divergência, e materializar o opt-in grande viola o limite. Preservar descritor, escopo temporário, guardas legadas e ordem das fases seguintes. [Precedência vigente](contracts/interface-contract.md#v090-precedencia-plano) · [Provas e decisão do responsável](tasks.md#v090-provas-c-multierro)


**Integração e recuperação.** A correção dispensa conversão dos envelopes v1 e v2. Se a captura falhar, corrigir a origem ou as precondições do diretório temporário e repetir a abertura após a limpeza. Encerramento forçado pode exigir limpeza pelo operador na área temporária privada antes da repetição. A integração com as mudanças documentais externas da v0.8.1 é uma atividade separada, após promoção. A coordenação confirma compatibilidade com 0.8 na candidata. [Provas cumulativas](tasks.md#v090-provas-c-fix)

<a id="v090-threat-model"></a>

### Modelo de ameaças (threat-model)
O responsável e o comitê ratificaram esta fronteira para a R2 antes do RED. O cadastro privado, a distribuição, o ambiente do operador e o estado protegido são fontes confiáveis com as guardas abaixo. O alvo e os dados observados no catálogo, sessão, logs e resultados são não confiáveis.

| Item | Fronteira R2 e controle |
| --- | --- |
| Ativos | Autorização de dados e destino, raízes e workspace, autoria e revisão, checkpoint, correlação e reserva, orçamento e resultado. |
| Substituição de identidade | Conferir autoridade e home confiáveis. Comparar identidade canônica da raiz em descoberta, envio e coleta. Rejeitar raiz diferente, ID duplicado, contexto de outra pasta usado como desempate e troca de workspace, autoridade ou escopo. Conferir as labels da execução original. |
| Entrada e redirecionamento | Conservar esquemas fechados, limites, captura e guarda de caminhos, redirecionamentos e links. Restrições do projeto só reduzem concessões. Sanitizar diagnósticos e proteger perfil e estado com permissões do host. |
| Catálogo e falsa conclusão | Ignorar títulos como fonte de ID. Conferir as quatro configurações observadas, identidade, revisão, envelope e delta. Cauda possivelmente truncada, erro, pendência, cancelamento ou vínculo insuficiente bloqueiam conclusão. |
| Revogação, concorrência e duplicação | Revalidar política, dados, escopo, orçamento e autoridade antes da reserva e do início. CAS e correlação ligam a tentativa. Dúvida após invocação conserva reserva até reconciliação conclusiva. |
| Exclusões e riscos aceitos | Inventário compara estados finais. Efeitos transitórios, acesso externo e comprometimento do host ou da fronteira confiável ficam fora da garantia. A reconciliação pode permanecer pendente indefinidamente. A disponibilidade de IDs completos de modo e do histórico depende das interfaces existentes. |
**Ativos.** Código, documentos e dados da demanda, segredos e prompts, autoridade de despacho, permissões efetivas, limites por opção e de quantidade, histórico, identidades de sessão e integridade das provas de revisão e validação.

**Fronteiras.** A distribuição coordenadora confiável e a política pessoal ficam fora do controle do alvo. Plano e arquivo do projeto são entradas de escopo, não provas de autoridade. A passagem do núcleo para o adaptador e o provedor é a fronteira de envio. Catálogo, resultados, logs e estado de sessão externos são observações a vincular e validar. O checkpoint preserva a decisão local, sujeito à verificação de revisão, caminhos, snapshot e concorrência. O operador é o único escritor autorizado de `.factory/runs`, pelo processo coordenador e pela CLI instalada. Isolamento e permissões do host devem proteger a área contra escrita do alvo e de agentes. Sem essa precondição operacional, não usar alvo não confiável. Revisores e validador têm autoridades e identidades distintas das dos autores.

| Vetor no escopo | Tratamento e prova proporcional |
| --- | --- |
| Seleção de caminho ou comando, carga transitiva e resolução de módulo indevida | Em B, apenas o literal `paseo` no registro fechado, com origem nos módulos distribuídos do pacote aprovado e carga tardia. Provar localmente módulo ausente, seleção inválida antes de escrita ou rede e ação remota bloqueada antes da reserva (AC03). |
| Ampliação pelo alvo, confusão de identidade, declaração falsa de modo ou envio excessivo | Em C, projeto só restritivo, raiz real, interseção e escopo de dados por destino. O ID nativo de modo fica congelado no destino autorizado. D consulta a oferta e sinaliza modo não verificável pelo catálogo quando aplicável. E controla o envio e confere a configuração observada. |
| Redirecionamento do cadastro, troca de arquivo, dados malformados, referências faltantes ou saturação de regras | Cadastro físico fora do alvo no homedir confiável, recusa de links e identidade inconclusiva, vínculo de bytes com o inventário do alvo, esquemas fechados, limites v1 antes de percursos caros, validação de duplicatas e detecção de ciclos. Provar entradas positivas e negativas em fixture isolada. |
| Colisão de escopo, alvo ancestral do cadastro, seleção tardia da rota em plano grande ou checkpoint indecifrável | Em C, recusar escopo incoerente antes de consultar política, conferir a contenção canônica antes de ler o cadastro, limitar a memória da identificação do opt-in e emitir erro fixo para falha de decodificação do estado. A coordenação manteve as fronteiras e exclusões de C na rodada 2. [Provas](tasks.md#v090-provas-c-r2) |
| Troca do plano entre classificação e leitura, uso excessivo de memória e exposição da captura | Consumir apenas bytes capturados, recusar alteração detectada na origem e limitar memória para opt-in grande. Criar temporário exclusivamente na área privada do operador fora do alvo, usando `TEMP` confiável em Windows e permissões privadas em POSIX. Limpar em `finally`, inclusive na falha, sem registrar conteúdo ou caminhos. Provar com dublê de sistema de arquivos, inclusive chave tardia e troca após classificação. [Provas](tasks.md#v090-provas-c-fix) |
| Isolamento inconclusivo por falha de consulta ao alvo e erro legado mascarado | A coordenação ratificou para a rodada 2 do ciclo replanejado as fronteiras e os riscos aceitos de C. Com host, distribuição e ambiente do operador confiáveis, tratar plano, projeto e dados externos como não confiáveis. Proteger bytes do plano, política e integridade do run. Sem confirmação do isolamento, impedir qualquer auxiliar. Identificar rota e precedência em blocos sob as guardas da origem, sem consultar política, abrir estado, preservar base ou despachar. Provar com falha de consulta injetada e conferir a fronteira em revisão independente antes da liberação expressa de RED. [Provas](tasks.md#v090-provas-c-alinhamento) |
| Sintaxe parcial ou ambígua, valor ou chave escapados, saturação e combinação de falhas | AC05.5 exige classificação segura de toda a sintaxe e UTF-8 antes de diagnosticar. Em particular, duplicatas, limites opt-in e erros de alvo não podem mascarar o adaptador identificável. Usar memória limitada e sem efeito de abertura, inclusive na leitura excepcional. A revisão independente confere os controles e as exclusões ratificadas antes de qualquer liberação de RED. [Matriz](contracts/interface-contract.md#v090-precedencia-plano) |
| Confusão entre classe e identidade, duplicação ou conflito de decisão e ID reservado | Validar faixa de classe como domínio do filtro, conferir referências cadastradas separadamente, recusar pares repetidos e conflitos de resposta à mesma pergunta, e recusar ID não portátil antes de acessar política ou runs. |
| Retomada em leitor antigo, política mutável, vazamento por erro ou despacho prematuro | Envelope v2 recusado pela 0.8, snapshot e digest verificados, guarda antes da carga de adaptador e códigos fixos sem eco de entrada. Conferir ausência de efeitos e preservação de limites, inclusive após mudança das fontes. |
| Catálogo falso ou incompleto, falha parcial, disponibilidade ou preço desconhecido | Isolar a falha, conservar a origem e recusar quando faltar observação ou custo exigido. Aplicar o sinal mínimo ao modo não verificável e impedir efeitos em diagnóstico (AC07–10). |
| Resposta perdida, identidade trocada, cancelamento ambíguo, arquivamento, revogação, envio duplicado ou conflito de estado | Em B, provar ausência positiva no dublê e traduzir resultados Paseo com correlação de ID, workspace e logs, conservando a reserva em `unknown` quando faltarem provas (AC04). Uma mensagem final pode coexistir com permissões pendentes, falhas de consulta e sinais de erro ou pendência em entradas anteriores dos logs. Conferir `inspect` e os logs vinculados antes de aceitar o término. O núcleo invalida envelope com revisão divergente. Em E, congelar política, revalidar revogação, vincular intenção antes do envio e exigir prova para repetir (AC12–14). |
| Caminho ambíguo ou troca de origem durante observação (AC04) | Proteger a identidade da raiz e do workspace, a prova durável e a reserva. Cadastro e ambiente do operador são confiáveis. Tratar o alvo e as respostas como dados não confiáveis. O volume implícito e o namespace de dispositivo são excluídos da comparação. Validar a pasta contra redirecionamento e reconfirmar a origem de uma contradição de workspace antes de refutar a prova. Leituras sucessivas não oferecem atomicidade. A recuperação fica restrita à tentativa original, sob as guardas existentes de entrada, dados, escopo, orçamento e revogação. A revisão anterior ao RED confere este recorte. A prova de segurança e a homologação pertencem aos gates finais. [Provas](tasks.md#v090-ac04-r2) |
| Autoaprovação, revisão parcial incompleta, contestação de revisão ou exposição por diagnóstico/evidência | Conferir identidades e revisão, separar os eixos, sanitizar e deduplicar progresso e preservar rastreabilidade (AC11, AC13, AC15, AC18–19). |

**Limites da garantia R2.** O recibo vincula workspace, host, destino e concessão da etapa. O delta controla aceitação dos arquivos resultantes. Confinamento do SO e infraestrutura de segurança nova ficam fora da entrega. Uma identidade inconclusiva suspende o efeito. A coordenação revisa as guardas da fase concedida e reserva a evidência de segurança e homologação para a candidata integrada.

**Aceite da fase C.** A coordenação considera confiáveis o SO, a distribuição e o ambiente do operador, inclusive a resolução do homedir. Projeto, plano e observações externas são não confiáveis como fontes de autoridade. Os ativos de C são a política, sua proveniência, o inventário, os limites, a integridade do run e a confidencialidade das entradas. Em POSIX, a candidata verifica dono e escrita restrita. Em Windows, a privacidade da ACL do perfil é responsabilidade do operador, com recusa de redirecionamentos e hardlinks pela candidata. Comprometimento do host, do operador ou do armazenamento protegido e adulteração coerente por quem pode gravar ficam fora da garantia local. O checksum verifica integridade e carece de autenticação. Em E, revalidar concessões e identidade em fontes externas confiáveis antes de qualquer efeito. O checkpoint sozinho jamais autoriza efeitos. No novo ciclo, a coordenação ratificou a área temporária privada como precondição junto com host, distribuição e ambiente do operador confiáveis. O plano, o projeto e os dados externos continuam não confiáveis. A checagem de metadados cobre alterações detectáveis durante a captura. Encerramento forçado pode impedir o finally e deixar uma captura residual na área privada, risco aceito pela coordenação. A abertura de C é local e mantém o despacho roteado bloqueado. O gate exige verificar as guardas na revisão candidata do SDD antes de liberar RED. [Contrato C](contracts/interface-contract.md#v090-routing-schema) · [Provas C](tasks.md#v090)

<a id="v090-d-threat-model"></a>

### Fase D · Arquitetura e modelo de ameaças (threat-model)

A R2 atualiza a decisão ratificada em D. A correção histórica permanece registrada abaixo.
**Decisão ratificada.** A coordenação aprovou a simulação local e a fronteira de confiança na demanda D sobre a integração 0.8.1 de G-C. Reusar leitura do store, inventário, limites v1, normalização de referências e snapshot C. A CLI valida consulta e revisão, um coletor de leitura normaliza o catálogo de provedores e modelos, e o núcleo puro calcula elegibilidade, preferências e escolha. A matriz declarativa versionada acompanha a distribuição e é compatível com o formato C. E reutiliza a decisão pura e os fatos normalizados após aplicar suas precondições de efeitos. D depende de G-C, da interface de descoberta do Paseo e dos IDs nativos registrados pelo operador, sem depender da implementação E, piloto G ou novo pacote de dependências. [Campos e erros](contracts/interface-contract.md#v090-routing-decision)

**Alternativas.** Selecionar na CLI e repetir a regra no despacho criaria divergência. Consultar por destino duplicaria chamadas para provedores compartilhados. Conservar cache entre decisões mascararia alteração da oferta. Usar rótulo de modo como autorização confundiria a opção do executor com poderes efetivos. Usar a política atual em vez do snapshot mudaria o sentido do run. A combinação aprovada é coleta por provedor a cada decisão, verificação de modo quando o catálogo permite e decisão pura, com inventário conferido antes e depois. Na revisão `c2f5d818`, a coordenação ratificou o contrato D e confirmou os fechamentos de custo, coleta limitada e precedência. A CLI resolve sintaxe e elegibilidade antes da coleta. O coletor usa relógio monotônico e concorrência limitada, reutiliza `execFile` do Paseo com limites por chamada e interrompe admissões ao fim do prazo global, sem retry. A abertura C continua responsável por estabelecer a base única e excluir destinos sem preço sob teto. D aplica o piso sobre os destinos congelados e conserva a verificação defensiva de custo.

| Fronteira ou vetor no escopo | Ativo e controle |
| --- | --- |
| Host, distribuição, ambiente do operador, relógio, identidade local e armazenamento privado confiáveis. Projeto, consulta, catálogo e texto externo não confiáveis. | Integridade do snapshot e das decisões. Conferir estado, alvo e inventário, tratar respostas externas como observações, aceitar autoridade apenas do cadastro autorizado e do snapshot congelado. Projeto só restringe. |
| Campo extra em `routing.policy` de checkpoint v2, inclusive matriz canônica com integridade válida | Integridade de armazenamento e autoridade da política. Validar a forma fechada de C antes da coleta. A matriz fixa de D é definida pela distribuição. O campo declarativo é opcional e exclusivo de `config/routing.defaults.json`. |
| Catálogo parcial, duplicado ou adulterado, oferta ausente, modo não verificável, consulta de provedor vedado e saturação por volume ou demora | A autorização do provedor e dos dados permanece interna. Validar e isolar observações, distinguir ausência e erro, limitar a 512 provedores de C, quatro chamadas em curso e 90 s monotônicos incluindo espera. Recusar conteúdo parcial, deduplicar a coleta e preservar as opções já comprovadas. |
| Confundir título com ID nativo ou modo observado com concessão da etapa | Proteger o cadastro pessoal com as guardas de C, usar apenas IDs inequívocos para confirmar modo e conservar as guardas próprias de dados, escopo, escrita e teste. |
| Obsolescência, custo sem base, baixa qualidade em risco alto e vazamento por mensagens | Comparar inventários e versão do checkpoint, recusar preço incerto sob teto e aplicar pisos. Projetar somente códigos, IDs locais autorizados e contagens. Nenhum caminho, texto externo ou prova na resposta. |
| Simulação confundida com permissão ou execução | Sem chamada de workspace/start, tentativa ou reserva. Manter a guarda de despacho de C. E confirma identidade do workspace e revalida antes de efeitos. |

**Exclusões e riscos aceitos pela coordenação.** Comprometimento do host, distribuição, operador ou área privada fica fora da garantia local. A avaliação é uma observação pontual. Alteração externa após a coleta ou mudança indetectável entre amostras exige controle antes de efeitos em E. D não confirma o ID do workspace atual e permanece sem efeitos. Piloto real do fluxo e distribuição do pacote estão fora desta fatia. Antes de liberar RED, a coordenação recebe as leituras independentes e confirma esta fronteira na mesma revisão dos cinco documentos.

**Histórico · Correção 2/2 de v090-d-catalogo (`e755976`).** A coordenação ratificou os controles acima para esta rodada. Preservar a separação entre o leitor de checkpoint C, o coletor com prazo global e a decisão pura. Aceitar a matriz no snapshot foi descartado porque daria ao estado persistido uma entrada reservada à distribuição. O parecer técnico localizou essa aceitação na validação de `routing.policy`. Os dois pareceres também pediram provas mais específicas sobre prazo, ambiguidade, modo, precedência das preferências e sintaxe da consulta. Executar apenas a documentação nesta atribuição. A confirmação da fronteira pela coordenação e as leituras independentes na mesma revisão precedem a liberação de RED. [Provas e responsáveis](tasks.md#v090-d-correcao-2)

**Migração e recuperação.** Ler snapshots C e preservar v1 legado e v2 roteado, sem regravação. Se o checkpoint v2 contiver o campo extra, preservar a origem e usar um checkpoint válido na distribuição compatível, ou abrir novo run autorizado se a recuperação exigir nova abertura. Usar o guia para corrigir a consulta, conferir o ID de modo no cadastro ou restaurar o inventário autorizado. Se a revisão mudou legitimamente, preservar o run anterior e abrir outro autorizado para a nova base. Repetir o diagnóstico atualiza as observações. Em retorno, usar distribuição compatível com o checkpoint e guardar origem e registros. Os quatro comandos só estão disponíveis na candidata D após implementação. [Guia](docs/cli.md#simular-e-configurar-o-envio)

<a id="v090-ac07-g-threat-model"></a>

#### Fase G · Arquitetura e modelo de ameaças da correção AC07

A coordenação ratificou a decisão e a fronteira de risco alto sobre `12976b2`. Alterar somente a normalização de `listModels` em `core/routing-catalog.mjs`, reutilizando a função `id` de C para os componentes e o mapa por chave exata. A coleta e os consumidores existentes de diagnóstico e despacho continuam usando os mesmos fatos. Ampliar `id` em C afetaria cadastro e despacho. Remover o sufixo criaria colisão com o modelo base. Descartar linhas silenciosamente esconderia entradas inválidas. A aceitação limitada ao catálogo conserva a distinção entre observação e autorização.

**Ativos e fronteiras.** Proteger disponibilidade da decisão, integridade das chaves e da política, confidencialidade dos dados e autoridade sobre seleção e envio. Host, distribuição e ambiente privado do operador são confiáveis. Projeto e dados externos, inclusive respostas do catálogo, são não confiáveis. Cadastro protegido e snapshot continuam sujeitos às guardas vigentes. A observação de modo segue a R2.

**Vetores e riscos aceitos.** Uma variante legítima pode ocultar o modelo simples se toda a lista for recusada. Chaves adulteradas, colisões por caixa ou sufixo, duplicatas e esforço inválido podem distorcer a oferta. Validar todas as linhas, comparar chaves literalmente e isolar falhas pelo provedor e ambiguidades pela chave conforme o [contrato](contracts/interface-contract.md#v090-ac07-g-contrato). Catálogo jamais concede poderes. O catálogo malformado ainda pode indisponibilizar o próprio provedor, e a observação pode envelhecer antes do despacho. Valem as barreiras existentes antes de efeitos. Comprometimento do host, da distribuição ou do ambiente confiável está excluído. A revisão documental da fronteira na mesma revisão precede a liberação expressa de RED pela coordenação.

**Migração e recuperação.** Sem conversão de cadastro ou checkpoint e sem mudança de formato. Preserve o run e repita o diagnóstico na candidata corrigida após integrar e revalidar o pacote. Em retorno à distribuição anterior compatível, preserve os registros e considere que o mesmo catálogo pode voltar a produzir `CATALOG_ERROR`. A coordenação confere a simulação com a CLI real depois de empacotar. Piloto AC18, segurança e publicação seguem seus próprios gates.

<a id="v090-e1-threat-model"></a>

### Fase E1 · Arquitetura e modelo de ameaças (threat-model)

> Registro da candidata experimental. A emenda R2 prevalece sobre as exigências anteriores de ensaio de modo, consulta de versão e recibo opcional.


**Ratificação.** Na demanda confirmada de E1, a coordenação ratificou o despacho interno, o veto vivo e este modelo de risco alto sobre D promovida em `7931f76`. Os ativos são dados acessíveis e prompts, escopos e poderes, autorização e limites por opção e de quantidade, identidade do workspace e da sessão, revisão, histórico e disponibilidade da reserva. Host, relógio, distribuição, ambiente privado do operador, conexão local estável, armazenamento protegido, chamadores internos e adaptador injetado são confiáveis. O projeto, plano e dados externos são não confiáveis como fontes de autoridade. O cadastro pessoal é lido sob as guardas de C. A oferta observada segue D. Observações do catálogo e do adaptador passam por validação e vínculo. [Critérios](spec.md#v090-e1-criterios)

| Vetor no escopo | Controle |
| --- | --- |
| Confundir papel, dados ou modo com autorização, ou carregar código indicado pelo alvo | Resolver chave e poderes pela etapa real, validar o escopo e os fatos de catálogo de D, usar classe declarada pelo operador e manter registro fechado de adaptadores. |
| Conectar ao daemon ou workspace errado, usar oferta ambígua ou trocar o alvo | Conferir `serverId`, `home` e os estados dos daemons no `status` JSON, e a unicidade do ID fixado e a raiz canônica exata na lista JSON de workspaces em segundo plano. Vincular o `home` ao `PASEO_HOME` absoluto no ambiente estável do operador. Rejeitar dados inconclusivos ou divergentes nas barreiras. Aplicar coleta limitada de D e manter o destino escolhido. |
| Revogar concessões durante esperas, trocar projeto, workspace ou revisão, ou apertar limites | Conferir as fontes locais e o estado depois da última espera em cada fronteira, manter o snapshot e vetar incompatibilidade em qualquer alvo congelado. |
| Corrida de reserva, perda da resposta ou alegação indevida de ausência | CAS, correlação única, envio único e prova pré-invocação vinculada à intenção intocada. Incerteza conserva a reserva. |
| Histórico incompleto ou tentativa divergente liberando validação | Vincular job e progresso oficial da tarefa na mesma geração. Manter as guardas de histórico, vínculo e revisão dos dois eixos em `wave`. |
| Exposição por erro, aviso nativo ou evidência persistida | Projetar campos autorizados e códigos fixos. Restringir detalhes de identidade ao estado privado e ao adaptador. |

**Arquitetura e dependências.** `core/dispatch.mjs` concentra o caminho roteado de `planning`, `slice` e `wave`. Reusar guardas, inventário, base, store e CAS, e `routingCandidates`, `collectCatalog` e `decideRouting` de D. Validar cadastro antes de observar catálogo. Confirmar autoridade e resolver por leitura o workspace da primeira escolha. Nas demais verificações, conferir pelo ID fixado. Revalidar em duas barreiras de efeito, com releitura local síncrona após a última espera em cada uma. Na retomada de E1, a coordenação ratificou a integração com os retornos observados na CLI Paseo local. Reusar a invocação JSON da distribuição com `execFile` para que o adaptador traduza `status` e `workspace ls --background` conforme o contrato. A mesma conexão e o `PASEO_HOME` absoluto e estável vêm do ambiente confiável do operador. O catálogo é a observação única da avaliação. As barreiras revalidam as guardas da intenção e do estado autorizados. A coleta confere provedor, modo, modelo e esforço observados na sessão. [Ordem e formatos](contracts/interface-contract.md#v090-routing-dispatch)

**Alternativas decididas.** Copiar ranking para o despacho criaria divergência com D. Escolher pelo cadastro vivo permitiria ampliação fora do snapshot. Criar workspace no caminho roteado introduziria efeito antes da reserva e perderia a identidade provada. Repetir após timeout permitiria duplicação. A coordenação ratificou reutilizar a decisão D, verificar restrições vivas como veto, observar workspace existente e reservar antes de envio único.

**Rodada 2/2 sobre `19aad8a`.** A coordenação ratificou novamente a fronteira de confiança e fechou a correção de AC12.2. O CAS inicial em `core/routing-dispatch.mjs` grava intenção e progresso oficial da tarefa juntos. Reusar o registro e contador do estado lido, sem incrementar, zerar ou duplicar. A gravação separada deixaria uma geração observável sem prova de tentativa. Admitir contador implícito em `observed` aceitaria histórico incompleto. Preservar o consumidor de `core/wave.mjs` e suas guardas de parecer, prova e revisão. Dois pareceres concluídos que passem por essas guardas habilitam a validação pela mesma reserva E1. Falta ou divergência de prova bloqueia o fluxo. Projeção externa e reentradas ficam em E2. O escopo de teste inclui falha real de CAS, identidade nas três verificações, limites, contexto fixado e concessões posteriores.

**Exclusões e riscos aceitos.** Comprometimento do host, distribuição, operador, adaptador confiável ou área privada está fora da garantia. Aceitam-se alteração externa indetectável entre amostras, a natureza pontual do catálogo, retenção de reserva inconclusiva e ausência de revogação instantânea após envio. Piloto e publicação dependem dos gates posteriores. Os leitores independentes conferem a cobertura documental e o modelo na mesma revisão, com até 10 linhas de achados por faixa, antes da liberação expressa de RED pela coordenação. [Tarefas](tasks.md#v090-e1-provas)

**Migração e recuperação.** Ler checkpoints C válidos diretamente e preservar schema C e registros legados. A primeira intenção fixa as identidades de ambiente nos registros de job e materializa a prova oficial da tarefa na mesma geração. Preservar histórico E1 já gravado. Se um parecer anterior carecer dessa prova, a validação permanece bloqueada e o operador conserva o checkpoint para recuperação na distribuição compatível. Se a recusa anteceder a reserva, corrigir o insumo ou abrir novo run autorizado quando a base ou a política congelada exigir. Se houve intenção, preservar o estado, inclusive a geração vencedora do CAS e após retorno para distribuição anterior. Manter a etapa bloqueada até a reconciliação interna de AC13 comprovar o vínculo da sessão. G-E mantém o gate integral abaixo. [Guia](docs/cli.md#primeiro-envio)

<a id="v090-e-identidade-threat-model"></a>

### Fase E · Arquitetura e modelo de ameaças (threat-model)

**Decisão e origem.** Na demanda confirmada `draft`, a coordenação ratificou o replanejamento T11–T13 que o usuário delegou após o bloqueio de `v090-e-local`. O registro do bloqueio permanece histórico, com as rodadas consumidas. Este ciclo mantém limites e gates. Sobre `66f20be4`, a coordenação ratificou a fronteira de exclusividade por run e a comprovação por observação correlacionada. A tentativa une autorização de uma opção, intenção durável, início e reconciliação de uma sessão. C aplica o teto por opção antes de abrir o run. Com alvo único a preço 3 e teto 2, sem `exact`, C retorna `ROUTING_POLICY_EMPTY`. Com teto 3 e guardas válidas, E pode iniciar. A redução da concessão viva é `ROUTING_LIVE_VETO`. Capacidade, bloqueio de tarefa e quantidade de intenções são as condições de `ROUTING_DISPATCH_LIMIT`. O desenho dispensa saldo financeiro agregado.

**Arquitetura e dependências.** Reusar C/D, a reserva CAS de E1, o registro fechado de adaptadores, o inventário e as guardas legadas de resultado e revisão. No núcleo, `reconcile` seleciona o adaptador originalmente vinculado ao job e protege o vínculo com CAS na gravação do resultado. No adaptador Paseo, compor a observação a partir de autoridade e workspace originais, `find` correlacionado, `inspect` e logs. O dublê cumpre o mesmo contrato normalizado. Consumidores internos usam a chave de execução em confirmação, coleta, autoria de slice, planejamento, revisão, validação, promoção e contagem. O ID nativo continua cru para consultas e provas. Trocar fonte de decisão, chavear por ID sem autoridade, normalizar caixa e confiar em ID conhecido sem confirmar labels rompem os vínculos. Uma sessão já iniciada é recuperada por observação, pois repetir o envio após timeout pode duplicar o efeito. O núcleo guarda a prova versionada no mesmo job, por CAS, conforme o contrato. A checagem inicial é local ao run, assim como as guardas de independência. A alternativa de mutex ou armazenamento global fica fora da arquitetura. A criação de sessão nova por início e a vinculação estável das labels entre runs cabem ao adaptador e ao daemon. [Contrato](contracts/interface-contract.md#v090-execution-identity)

**Revisão técnica 1 de 2 do replanejamento de `v090-e-local`.** Preservar o mapa inicial e a ratificação de AC11–13 nas cinco fontes em `2a36497`. Em `v090-e-correlacao`, o RED em `9846837` foi aprovado com 55 asserções e quatro controles. Os 107 testes E1 passaram separadamente na base. GREEN ainda não ocorreu. A incompatibilidade é a conclusão sintética de E1 sem prova, que o contrato AC13 passa a recusar. A decisão ratificada é adaptar apenas a fixture temporária de conclusão e acrescentar a contraprova na rota completa durante RED_REVISION. A alternativa de aceitar essa conclusão sem prova no núcleo enfraquece a guarda de validação e é vedada, inclusive com dublês. A prova é privada e a autoria dos testes fica com o autor RED. GREEN depende do reconhecimento independente de RED_REVISION e implementa AC13 completo. [Sequência de provas](tasks.md#v090-e-red-revision)

**Ativos e confiança.** Proteger dados, prompts, provas, revisões, identidade nativa e correlação, escopos de escrita, autorização, reserva e disponibilidade. Host, distribuição, relógio, estado privado, ambiente e conexão estável do operador, adaptador instalado, daemon local e declaração do coordenador são confiáveis. O estado é privado por run. O daemon mantém uma única associação imutável das labels da intenção por agente, sem reuso, reetiquetagem ou edição por terceiros. As respostas externas, inclusive o handle de `start` e os dados de listagem e inspeção, passam pelas verificações do contrato. Projeto, plano e dados externos, incluindo conteúdo de sessões e observações ainda sem vínculo, são tratados como entradas não confiáveis. Informações protegidas de C/D mantêm suas guardas.

| Vetor no escopo | Controle |
| --- | --- |
| Opção acima do teto ou redução de concessão entre verificações | Filtrar pelo preço em C. Conferir snapshot e veto vivo antes de cada efeito de envio. |
| Troca de daemon, workspace, raiz ou associação por rótulo ambíguo | Validar a autoridade antes de consultar sessão. Exigir uma correspondência exata e verificar ID e raiz pelo adaptador, inclusive com ID conhecido. |
| Perda da resposta, coletas concorrentes, substituição de resultado ou reuso de sessão | Conservar a reserva, reencontrar pela correlação e confirmar por CAS contra a mesma intenção. Aplicar digest terminal, idempotência, conflito fechado e unicidade canônica. |
| Mesmo handle retornado a dois runs | Conferir o conjunto de labels e a correlação da intenção em toda coleta. Só a associação única no daemon pode produzir prova. Ambiguidade bloqueia as duas, com reserva mantida. |
| Resultado incompleto, autoria própria, aprovação de revisão errada ou parecer concluído sem prova utilizável | Exigir configurações observadas e revisar envelope, revisão, delta, prova e independência dos consumidores. Recusar a validação antes do despacho se qualquer parecer roteado falhar nessa guarda. |
| Vazamento por diagnóstico | Manter vínculos no estado privado e sanitizar erros e evidência compartilhada. |

**Exclusões e riscos aceitos.** Comprometimento do host, da distribuição, do operador, do adaptador confiável ou da conexão estável está fora da garantia. Aceitam-se retenção da reserva sob incerteza, ausência de revogação instantânea após início e o custo de `find` e `inspect` em toda coleta, inclusive com ID conhecido. Se o adaptador ou daemon violar a vinculação estável, a observação pode atribuir a sessão à intenção errada. Provedor incapaz de garantir sessão nova e labels estáveis ou uso com edição de labels pelo operador fica fora do suporte. A entrega roteada é local. Ship conserva a fronteira, critérios e contrato F6. A CLI segue bloqueada até E2b. Reentradas e projeção externa ficam fora desta fatia. A coordenação confirma esta fronteira e libera RED expressamente após as leituras independentes na mesma revisão.

**Migração e recuperação.** Ler C e o legado sem conversão e preservar E1. Derivar a chave dos vínculos completos já gravados. O novo registro opcional distingue prova correlacionada de um handle preliminar. Estado antigo sem esse registro exige nova observação da sessão original para comprovação e conserva a reserva enquanto inconclusivo. Para recuperar início inconclusivo, manter a distribuição compatível e restabelecer a conexão original autorizada. Preservar a geração vencedora em conflito e consultar a mesma sessão, sem repetir `start`. Se não for possível restabelecer o vínculo, preservar a origem para recuperação pelos gates vigentes. [Guia](docs/recovery.md#identidade) · [Tarefas](tasks.md#v090-e-identidade-provas)

<a id="v090-e-recoleta-threat-model"></a>

#### Fase E · Rodada 2/2 de recoleta: arquitetura e modelo de ameaças

A coordenação ratificou na demanda `draft` as decisões de AC13.2–3 sobre `v090-e-prova` (`0e977fc`), após os pareceres técnico e de requisitos. A ratificação cobre a distinção entre incerteza e refutação, a barreira de geração e a sanitização. O contrato de identidade rege os efeitos e os erros. [Contrato](contracts/interface-contract.md#v090-execution-identity)

**Ativos e fronteiras de confiança.** Proteger prova e resultado históricos, intenção e reserva, revisão, independência, contagem, autorização de escrita e dados privados. Host, distribuição instalada, estado privado do run e ambiente do operador são confiáveis. Valem as premissas de daemon e adaptador do modelo de ameaças de E. Projeto, inventário derivado do alvo, respostas e dados externos são entradas não confiáveis. A identidade da origem antecede a classificação de divergência e a consulta à sessão. [Modelo de E](#v090-e-identidade-threat-model)

| Vetor no escopo | Controle |
| --- | --- |
| Retorno histórico entregue como confirmação da chamada sem observação terminal atual | Distinguir retenção do checkpoint de sucesso da coleta. Manter o caminho terminal idempotente somente com evidência atual. |
| Duplicata, contradição de raiz ou troca de autoridade | O Paseo separa internamente refutação verificada de leitura inconclusiva. O núcleo classifica após verificar a conexão original. O despacho mantém o erro E1. |
| Reordenação de coletas ou CAS repetido com observação anterior à invalidação | Capturar a geração antes da primeira leitura externa e aplicar em toda releitura a ordem do contrato. Verificar a mesma intenção e ID, resolver primeiro conflito terminal e aplicar a barreira de geração à observação positiva sem conflito. Uma refutação confirmada ainda pode invalidar a mesma intenção que avançou pela coleta concorrente. |
| Erro de inventário ou delta expondo caminho ou deixando gravação parcial | Preparar conclusão no estado de trabalho antes do CAS. Traduzir a falha na fronteira da coleta roteada com diagnóstico fixo. |

**Componentes, dependências e alternativas.** Reusar o checkpoint versionado e o CAS, o registro de adaptadores, a observação Paseo e os validadores de prova, resultado e independência. A projeção do workspace fornece a distinção semântica ao núcleo, e a fronteira de despacho mantém o diagnóstico E1. Preservar a geração inicial ao repetir o CAS. Comparar somente a intenção ou a presença atual de `invalidated` deixa passar uma invalidação seguida de restauração entre leituras. A coordenação ratificou, em `v090-e-recoleta`, o descarte conservador da observação positiva sem conflito quando a geração divergir antes da publicação ou no CAS, sem marcador adicional. Em toda releitura da mesma intenção e ID, inclusive no retry após invalidação concorrente, aplicar primeiro a detecção de conflito entre digests terminais e usar a transição durável e a saída comuns do contrato. A nova coleta sequencial plenamente confirmada e estável conserva a idempotência. O desenho usa o estado privado do run e dispensa dependência nova ou coordenação global.

**Exclusões, migração e recuperação.** Mantêm-se as exclusões de comprometimento do ambiente confiável, as garantias de sessão e labels e o risco aceito de manter reserva sob incerteza. CLI roteada, reentradas, projeção e Ship/F6 ficam fora da mudança. Ler checkpoints existentes sem conversão ou preenchimento. Histórico com prova ausente ou invalidada requer coleta completa da sessão original para tornar a prova utilizável, conforme o contrato. Em regressão, suspender a coleta afetada, preservar as gerações e reconciliar na distribuição compatível depois de restabelecer o vínculo. Conservar conflitos definitivos e reservas. As leituras independentes devem confirmar esta fronteira na mesma revisão antes da liberação expressa de RED pela coordenação. [Guia](docs/recovery.md#recoleta) · [Predecessores](tasks.md#v090-e-recoleta-provas)

<a id="v090-e-conflito-threat-model"></a>

#### Fase E · Arquitetura e modelo de ameaças após v090-e-conflito

A coordenação ratificou a decisão estrutural e esta fronteira sobre `42724e3`, no novo ciclo autorizado por delegação. Reusar o registro de adaptadores, as guardas de E1, o checkpoint versionado, o inventário de saída, o validador e o CAS do run. [Critérios](spec.md#v090-e-conflito-criterios) · [Contrato](contracts/interface-contract.md#v090-execution-identity)

1. **Obter evidência.** Capturar intenção e geração antes da primeira consulta externa. Conferir host, autoridade, conexão e workspace e classificar todas as linhas de `find`. Reter o ID efetivamente confirmado ao cruzar `inspect` e logs, inclusive quando a leitura posterior refutar o vínculo. Sem identificação observada ou ID original aplicável, a refutação fica limitada ao vínculo original.
2. **Calcular a transição.** Sobre a geração vigente, confrontar intenção e ID, aplicar a precedência do conflito de digest, decidir refutação ou obsolescência e reaplicar as guardas de saída em cópia de trabalho. Fornecer à decisão os dados de inventário e validação obtidos nessa chamada. Comparar o inventário atual com o registrado no primeiro terminal para distinguir resultado histórico de sucesso atual.
3. **Confirmar.** Publicar somente a transição autorizada por CAS. Se a disputa permitir retry, reler com erro sanitizado e recalcular a decisão sobre a geração vencedora, conservando a evidência e a geração inicial. O caminho idempotente deixa o checkpoint intacto.

**Ativos e fronteiras.** Proteger identidade, intenção, reserva, resultado e inventário originais, prova, autorização de escrita, revisão, independência, contagem e dados privados do operador. Host, distribuição instalada e ambiente do operador são confiáveis. O checkpoint privado é protegido pelo host. Mantêm-se as garantias do adaptador instalado e da autoridade Paseo original quanto a sessão nova e labels estáveis. O projeto, o inventário derivado do alvo e as respostas e dados externos são não confiáveis.

| Vetor no escopo | Controle |
| --- | --- |
| Linha ilegível, contradição em linha posterior e duplicata completa | Classificar somente após comprovar a origem. Aplicar refutação verificável antes de concluir formato insuficiente. |
| Início sem resposta, troca de ID e CAS concorrente | Vincular a refutação à identidade observada. Revalidar a intenção vigente, conservar a precedência do conflito terminal e recusar confirmação antiga sem conflito. |
| Mesmo digest com configurações ausentes, inventário alterado ou delta indevido | Validar a saída atual em cópia e exigir inventário original em repetição. Preservar o histórico em recusa por leitura, cálculo ou inventário divergente. |
| I/O em releituras ou CAS com falha | Diagnóstico fixo e preservação da geração vencedora. Retry depende de releitura bem-sucedida que confirme mudança de geração. |

**Alternativas e riscos aceitos.** Decidir pelo tamanho da lista confundiria formato insuficiente com refutação. Recuperar o ID somente do terminal descartaria evidência válida de `find`. Reusar a saída histórica pelo digest dispensaria guardas sobre o produto atual. A decisão adotada dispensa armazenamento global, dependência nova ou alteração de esquema. Aceita-se manter reserva sob incerteza e recusar recoleta do mesmo terminal quando fases posteriores tiverem mudado legitimamente o produto. Comprometimento do host, da distribuição ou do ambiente do operador e integrações que violem as garantias de sessão e labels ficam fora da fronteira. A guarda da CLI permanece até E2b. Reentradas, projeção externa, mudanças no legado e publicação Ship/F6 ficam fora da fatia.

**Migração e recuperação.** Ler checkpoints compatíveis diretamente. Preservar o primeiro resultado, a reserva e a prova ou invalidação gravada. Para falha transitória, restabelecer a conexão autorizada e a leitura e coletar em nova chamada da mesma sessão. Inventário alterado por etapa posterior preserva o histórico e impede novo aceite naquela coleta. Em regressão, suspender a coleta afetada e preservar as gerações para uso na distribuição compatível. Leitores independentes conferem cobertura e esta fronteira na mesma revisão antes de a coordenação liberar RED expressamente. [Tarefas](tasks.md#v090-e-conflito-provas) · [Guia](docs/recovery.md#conflito)

<a id="v090-e-geracao-threat-model"></a>

#### Fase E · T13 rodada 2/2 · Arquitetura e modelo de ameaças

A coordenação ratificou a decisão e esta fronteira sobre `12ff48d`. Reusar a observação correlacionada, as guardas de saída e a leitura versionada e o CAS do checkpoint privado. Conservar a geração inicial e os vínculos da evidência durante as repetições. Obter dados de I/O antes do trecho final de decisão determinística. Para retorno sem gravação, a releitura sanitizada é a barreira depois das guardas. Para transição com escrita, usar CAS. Se uma barreira revelar divergência, reaplicar a ordem contratual ao vencedor, inclusive a precedência de conflito da mesma intenção e ID. Após a verificação que autoriza o retorno, a decisão restante opera só em memória, sem I/O nem chamada ao adaptador. [Critérios](spec.md#v090-e-geracao-criterios) · [Contrato](contracts/interface-contract.md#v090-e-geracao-confirmacao)

**Ativos e fronteiras.** Proteger a reserva, a intenção vinculada, o resultado original, a prova e sua invalidação, a revisão, a autorização de escrita e os dados privados do operador. Host, distribuição instalada e ambiente do operador são confiáveis. O host protege o checkpoint privado. O projeto, o inventário do alvo e os dados externos são não confiáveis. A evidência da sessão atravessa a fronteira pelas verificações de autoridade, workspace e correlação vigentes.

| Vetor no escopo | Controle |
| --- | --- |
| Invalidação ou restauração concorrente durante inventário, delta, parsing ou outra guarda | Confirmar a geração ao fim do percurso sem escrita e aplicar o descarte conservador. Dados anteriores à invalidação jamais restauram a prova. |
| CAS concorrente com troca de correlação sob o mesmo ID | Revalidar intenção e ID antes de considerar digest ou refutação. Preservar o vencedor e recusar a coleta terminal antiga. |
| Falha ou disputa persistente na releitura | Usar erro fixo sem detalhes do host e limitar a três repetições após a tentativa inicial. |

**Alternativa e riscos aceitos.** Usar apenas a leitura anterior às guardas deixa aberta a corrida desta rodada. Escrever em toda recoleta idempotente introduziria um efeito durável desnecessário. A barreira escolhida confirma a geração no ponto observado. Mudanças depois da última releitura ou do CAS são risco residual aceito. Comprometimento do host, da distribuição ou do ambiente do operador e integrações que violem a garantia de sessão e labels ficam fora da fronteira.

**Migração e recuperação.** Sem dependência nova nem alteração de schema. Ler checkpoints compatíveis diretamente e manter a CLI roteada guardada até E2b. Preservar a geração vencedora, a reserva e o histórico. Em falha transitória, restabelecer a leitura e a conexão autorizada e iniciar nova coleta da sessão original. Em regressão, suspender a coleta afetada e preservar o estado para recuperação em distribuição compatível. Revisores independentes conferem a fronteira antes da liberação expressa de RED pela coordenação. [Provas e predecessores](tasks.md#v090-e-geracao-provas) · [Guia](docs/recovery.md#geracao)

<a id="v090-e-transicao-threat-model"></a>

#### Fase E · T13 · Transição única e modelo de ameaças

A coordenação ratificou esta decisão e a fronteira na demanda `draft`, após o teto de `v090-e-geracao`, sob delegação do responsável. Reusar `routing-observation` para obter a evidência original, `routing-transition` para decidir de forma pura sobre o snapshot vencedor e `routing-reconcile` para I/O, guardas, CAS e orçamento. `dispatch` e `execution-identity` fornecem as guardas e vínculos existentes. A transição recebe fatos de guardas apurados em cópia isolada quando necessários. O reconciliador executa a decisão e usa a mesma regra na leitura de confirmação e após disputa. A lógica de precedência pertence à transição. [Critérios](spec.md#v090-e-transicao-criterios) · [Contrato](contracts/interface-contract.md#v090-e-transicao)

**Ativos e fronteiras.** Proteger intenção, reserva, geração, autorização de escrita, revisão, identidade, prova, primeira resposta e dados privados do operador. Host, distribuição instalada e ambiente do operador são confiáveis. A conexão autorizada e a garantia de sessão nova com labels estáveis de AC13.1 sustentam a vinculação. O checkpoint fica no armazenamento privado protegido pelo host. Projeto, inventário e dados externos, inclusive saídas do adaptador, são não confiáveis e atravessam as guardas de origem, vínculo e resultado antes de produzir efeitos.

| Vetor no escopo | Controle |
| --- | --- |
| ID ou intenção trocados, evidência ambígua ou origem incerta | Conferir vínculo integral antes da precedência. Só refutação verificada do mesmo vínculo invalida prova. |
| Confirmação concorrente durante retorno idempotente ou CAS, positiva obsoleta e conflito de digest | Reaplicar a matriz à geração vencedora com a evidência original. Conflito terminal vinculado prevalece. Refutação segue aplicável a X. Positiva antiga e incerteza preservam o vencedor fora do conflito. |
| Resultado forjado, inventário alterado, falha ou disputa persistente | Guardas vigentes em cópia isolada, escrita por CAS, quatro decisões totais e erro de checkpoint sanitizado. |

**Alternativas e riscos aceitos.** Rejeitar toda troca de geração descartaria refutação aplicável. Manter regras distintas no retorno e no retry de CAS reproduziria a divergência. A garantia vale no ponto do CAS ou da leitura de confirmação. Alterações posteriores e indisponibilidade sob disputa persistente são riscos aceitos. Comprometimento do host, distribuição, ambiente do operador ou da integração confiável, e prova de ausência remota e retry de execução de T14 ficam fora da fatia.

**Migração e recuperação.** Checkpoints compatíveis são lidos diretamente. Preservar histórico, prova opcional e esquema C, sem dependência nova. Sob falha transitória, conservar o vencedor, restabelecer a leitura ou conexão autorizada e, quando cabível, iniciar nova coleta interna da sessão original. Em regressão, suspender a coleta afetada e preservar o checkpoint para uma distribuição compatível. Leitores independentes conferem esta fronteira antes da liberação expressa de RED pela coordenação. [Provas](tasks.md#v090-e-transicao-provas) · [Guia](docs/recovery.md#transicao)

<a id="v090-e-persistencia-threat-model"></a>

#### Fase E · T13 rodada 2/2 · AC13.4b · Arquitetura e modelo de ameaças (threat-model)

A coordenação ratificou as decisões e esta fronteira na demanda `draft` após o parecer técnico PASS e o de requisitos BLOCKED de AC13.4. As decisões anteriores continuam no histórico. Reusar o store versionado para classificar a origem da falha, `dispatch.reconcile` para tratar a leitura antes da seleção de rota, `routing-reconcile` para executar as barreiras e `routing-transition` para aplicar a matriz ao vencedor com os fatos das guardas. Dependências existentes são o armazenamento privado, a publicação atômica por `rename`, a sincronização prevista pela plataforma, as guardas de saída e a observação original. Classificar no chamador pela mudança de geração confundiria concorrência com falha real, inclusive da própria gravação que publicou. A alternativa de reverter após erro de sincronização descartaria estado já observável. A decisão preserva a geração publicada e informa o erro.

| Elemento | Fronteira ou controle |
| --- | --- |
| Ativos | Intenção, reserva, gerações publicadas, prova de execução ou de ausência E1, autorização de escrita, revisão, primeira resposta e dados privados do operador. |
| Confiança | Host, distribuição e ambiente do operador são confiáveis. O checkpoint pertence ao armazenamento privado protegido pelo host. A conexão autorizada e o vínculo da sessão seguem AC13.1. Projeto, arquivos de saída, inventário derivado e dados externos, inclusive do adaptador, são não confiáveis. O sinal de perda de versão é produzido pelo store ou pelo dublê controlado no seu limite. |
| Falha de I/O junto de mudança concorrente ou publicação própria | Exigir classificação na origem e mudança confirmada para repetir. Sanitizar o resto e preservar gerações publicadas. Aplicar quatro decisões no total mesmo sob contenção. |
| Guarda que falha enquanto outro coletor assenta um conflito | Registrar a falha como fato da avaliação corrente. Confirmar a geração e reaplicar a matriz AC13.4 antes de responder. Falha de leitura do checkpoint prevalece. |
| Leitura inicial impossível e vazamento de detalhes | Falhar com diagnóstico fixo na entrada interna, antes de consultar adaptador ou classificar a rota. |
| Exclusões e riscos aceitos | Comprometimento da fronteira confiável, CLI roteada até E2b, prova de ausência remota e retry de execução de T14 ficam fora da fatia. Aceitar indisponibilidade sob I/O ou disputa persistente e durabilidade incerta após falha de sincronização. Uma geração visível pode não sobreviver a interrupção do host. |

**Migração e recuperação.** Ler checkpoints compatíveis diretamente, sem mudar schema, envelope ou dependências. Na falha, preservar histórico, reservas e gerações visíveis. Restabelecer o armazenamento e a leitura na distribuição compatível, conferir a geração legível e, quando cabível, iniciar nova coleta interna da sessão original com a conexão autorizada. Evitar reverter a geração ou repetir o início. Em regressão, suspender a coleta afetada e preservar o checkpoint. O gate exige leituras independentes da mesma revisão, incluindo esta fronteira, antes da liberação expressa de RED pela coordenação. [Critérios](spec.md#v090-e-persistencia-criterios) · [Contrato](contracts/interface-contract.md#v090-e-transicao) · [Provas](tasks.md#v090-e-persistencia-provas) · [Guia](docs/recovery.md#persistencia)

<a id="v090-e-colisao-threat-model"></a>

#### Fase E · T13 · AC13.4c · Colisão nativa e modelo de ameaças (threat-model)

A coordenação ratificou em `draft` o reconhecimento no store versionado. Os checkpoints são gerações sequenciais em diretórios imutáveis. O store tem o erro nativo do `rename` e a leitura íntegra do checkpoint para confirmar a disputa. Reusar o reconciliador, a observação original e a matriz AC13.4. Ampliar genericamente os erros elegíveis ou inferir disputa só pelo avanço encobriria falhas reais. A lista fechada e a confirmação de avanço permitem distinguir a colisão Windows observada das falhas de I/O.

| Elemento | Fronteira ou controle |
| --- | --- |
| Ativos | Gerações publicadas, reserva, vínculo da sessão, primeira resposta, prova e dados privados do operador. |
| Confiança | Host, distribuição e ambiente do operador são confiáveis. O armazenamento privado e o erro nativo do sistema ficam do lado confiável. Projeto, inventário e dados externos, inclusive saídas do adaptador, são não confiáveis e passam pelas guardas de AC13.4. |
| Vetores no escopo | Disputa de publicação, leitura ausente ou inválida, códigos de acesso ou I/O junto de concorrência e falha de sincronização. Exigir código elegível e avanço confirmado pelo store, preservar gerações e sanitizar a falha na coleta. Reavaliar com a evidência original dentro do orçamento vigente. |
| Exclusões e riscos aceitos | Comprometimento do host, distribuição ou ambiente confiável e T14 seguem fora da fatia. A coordenação aceita indisponibilidade sob I/O ou disputa persistente e durabilidade incerta após falha de sincronização. |

**Migração e recuperação.** Sem novo schema, dependência ou conversão de checkpoint compatível. Em falha definitiva, preservar o vencedor e toda publicação própria já visível. Restabelecer a leitura em distribuição compatível e, quando cabível, recoletar a sessão original pelo vínculo autorizado. Em regressão, suspender a coleta afetada e conservar o checkpoint. A coordenação libera RED expressamente após a nova leitura independente das cinco fontes e desta fronteira. [Critérios](spec.md#v090-e-colisao-criterios) · [Provas](tasks.md#v090-e-colisao-provas) · [Guia](docs/recovery.md#colisao)

<a id="v090-e2-t14-threat-model"></a>

#### Fase E2 · T14 · Arquitetura e modelo de ameaças (threat-model)

A coordenação ratificou AC14 e a fronteira abaixo sobre `9585f86`. `core/routing-recovery.mjs` concentra a autorização explícita por ausência. Reusar os geradores e guardas de `planning`, `slice` e `wave`, a seleção D, as barreiras de `routing-dispatch`, a observação/transição AC13 e o CAS de `store`. As entradas de correção continuam em `slice` e `wave`. A autorização interna depende de checkpoint e caminho confiável do núcleo, sem poderes derivados de campos do pedido. Confirmar o mais recente, o vínculo e o orçamento no CAS que reserva o sucessor. O vencedor passa ainda pela barreira E1 anterior ao início. A via de releitura roteada em `wave` instrui o leitor a sinalizar falta de acesso e exige o retorno definido no contrato, além da justificativa da coordenação. Verificar a disponibilidade do caminho sem contar duas vezes a própria reserva, preservando toda a história para os limites.

| Fronteira | Decisão ratificada |
| --- | --- |
| Ativos | Identidade e autoria, baseline, revisões, provas de execução e ausência, checkpoint e seus contadores, destino e escopos, independência de revisores e validador, integridade da promoção local. |
| Confiança | Host, distribuição instalada, ambiente/perfil e área de estado privada do operador são confiáveis. Cadastro e ensaio protegidos, conexão verificada e código do adaptador confiável compõem essa fronteira. O dublê confiável fornece a afirmação definitiva de ausência no ensaio. Projeto, plano, respostas externas, listagens e envelopes são entradas não confiáveis sujeitas a vínculo e validação. |
| Vetores no escopo | Pedido forjado, replay de prova e ID, mistura entre runs, gerações ou tentativas, substituição de destino ou workspace, retorno perdido, envio ainda em curso, disputa de CAS, refutação ou conflito terminal, revogação e mudança de inventário, contorno de orçamento e de independência, dados privados em diagnósticos. Aplicar o [contrato AC14](contracts/interface-contract.md#v090-routing-recovery). |
| Exclusões e riscos aceitos | Comprometimento do host, da distribuição, do ambiente do operador ou do adaptador confiável, e revogação instantânea após início. Aceitar indisponibilidade quando a ausência ou a durabilidade não puder ser confirmada, inclusive após queda entre a invocação e a gravação do seu encerramento. Paseo v1 não atesta ausência remota. CLI roteada, dupla parcial e projeção externa aguardam T15. |

**Durabilidade.** Estender `openRun` com `confirm(version)` síncrono. Em POSIX, reaplicar a sincronização dos diretórios de publicação do checkpoint até a raiz do projeto, inclusive, entre verificações de integridade e identidade da mesma geração vigente. O `save` já sincroniza o arquivo e o staging antes da publicação. Em Windows, aplicar as verificações e a releitura estável do store, pois `fsync` de diretório está indisponível. A coordenação aceita o risco residual de perda de metadados recém-publicados em queda física no Windows. Tratar método ausente, erro e disputa como conflito sanitizado e bloquear reenvio. Acoplar a confirmação ao consumo do marcador ou da prova, inclusive entre processos, mantendo as validações de vínculo e o CAS do núcleo.

**Sequência das intenções.** A coordenação fechou na ratificação de `dce45d0` a lacuna de arquitetura sobre o contador. E1 já grava `executionAttempt: 1` em `core/routing-dispatch.mjs`. Aplicar a guarda de sequência por `routingKey` e o diagnóstico `ROUTING_EXECUTION_ATTEMPT_INVALID` somente à via negativa ou à reserva de sucessor, inclusive de correção, preservando a reserva. A coleta positiva AC13, seus consumidores, a leitura e o resumo histórico operam mesmo com `executionAttempt` ausente ou inexato em E1. Continuam valendo o ID, a última atribuição real cabível, a prova vigente e os contadores da tarefa onde aplicáveis. Inferir o contador por ID ou posição permitiria aceitar histórico inexato e contornar o limite.

**Alternativas.** A coordenação adotou retomada explícita com intenção nova e histórico intacto. Inferir ausência por timeout ou lista vazia deixaria uma submissão tardia duplicar trabalho. Reusar ID ou sobrescrever a intenção destruiria a prova consultada. Selecionar outro destino ampliaria a autorização da etapa. Uma releitura simples deixa escapar falha de sincronização pós-publicação. Um motivo da coordenação sem evidência do leitor não comprova falta de acesso.

**Migração e recuperação.** Ler C e checkpoints roteados compatíveis diretamente, com campos opcionais nos jobs. Uma desistência E1 válida é reaproveitável com a sequência confirmada. Em checkpoint anterior com contador ausente ou inexato, preservar o histórico e a reserva, sem completar, renumerar ou converter o registro. Um início inconclusivo anterior sem marcador de encerramento mantém a reserva e aceita somente o caminho positivo de AC13. Se uma gravação falhar, conservar o checkpoint e o vencedor, inclusive geração visível com durabilidade incerta. Encerrar a chamada que sofreu falha de `save`. Em nova chamada que pretenda usar `startSettled` ou ausência, confirmar a geração vigente na distribuição compatível e revalidar tentativa e guardas. Recoletar pela conexão original e pelo ID histórico. No retorno de versão, suspender envios. Checkpoints com extensões T14 ou sucessoras só podem ser operados em runtime compatível. Preservar o checkpoint original, sem downgrade em lugar ou conversão, e reconciliar no compatível antes de autorizar novos envios. Para mudar base, autorização ou política congelada, usar passagem explícita a novo run autorizado, preservando a origem e sem copiar prova como autorização. A leitura independente da fatia e a liberação expressa da coordenação precedem RED. [Critérios](spec.md#v090-e2-t14) · [Provas](tasks.md#v090-e2-t14-provas)

**Revisão AC14.2–5 · decisão da coordenação.** O SDD de `v090-e-vigencia` foi aprovado e o RED `9bed71c` aceito. O GREEN parcial sobre T13 `9585f86` ficou bloqueado em 104/105 pelo dublê de AC14.4. A inspeção também confirmou que `confirmAbsence` aceita prova definitiva sem `startSettled` e aceita `not-invoked` com marcador. A coordenação ratificou a revisão cumulativa do T14 parcial e a correção dessas lacunas antes de T15. Compartilhar a verificação de origem e vínculo entre a coleta, a leitura de ausência assentada e a autorização de sucessor, reusando o validador de sequência e a confirmação da geração. Conferir cada ausência da cadeia na própria tentativa e validar a última tentativa como candidata à reserva. Revisores conferem o [contrato](contracts/interface-contract.md#v090-routing-recovery) e a [matriz de provas](tasks.md#v090-e2-t14-revisao).

**Fronteira ratificada para a revisão.** Permanecem protegidos a reserva, o orçamento, a história, as provas e a unicidade de execução. Host, distribuição instalada e ambiente do operador permanecem confiáveis. Projeto e dados externos continuam sujeitos a validação. Na fronteira da prova, cobrir marcador ausente, trocado ou misturado com origem local, inclusive em reabertura e sucessão. Confirmar uma geração íntegra é necessário. Confiar só na persistência ou validar apenas a última prova permitiria reaproveitar uma cadeia incoerente. Aceitar indisponibilidade e manter a reserva se a origem ou a geração não puder ser comprovada. Comprometimento da fronteira confiável permanece excluído e Paseo v1 continua sem atestar ausência definitiva remota.

**Dependências, migração e retorno da revisão.** O pacote possui lista explícita de arquivos. Incluir no GREEN_FIX todos os módulos novos de T14, inclusive `core/routing-absence.mjs`, `core/routing-attempt.mjs`, `core/routing-history.mjs`, `core/routing-recovery.mjs` e `core/routing-reentry.mjs`, conferindo o conjunto contra a base T13 e a base desta rodada. Checkpoint compatível continua legível sem migração. Preservar registros incoerentes sem completar marcadores nem converter provas. Na recuperação, suspender envios, usar o runtime compatível e reconciliar o ID original pela conexão autorizada, observando AC13 para via positiva. Aplicar o retorno de versão acima. A execução de RED_REVISION depende de leitura independente do SDD e liberação expressa da coordenação.

<a id="v090-ac14-6-threat-model"></a>

#### T14 · AC14.6 · Rodada 2/2 e modelo de ameaças (threat-model)

A coordenação ratificou o fechamento dos quatro P1 e a fronteira desta fatia. A coleta mantém a observação original de `routing-observation` e classifica a refutação AC13 antes da via negativa em `routing-reconcile`, com a matriz de `routing-transition` e CAS do store. Reaplicar o vínculo às gerações concorrentes dentro das quatro decisões. Centralizar a guarda da cadeia ao lado das verificações de tentativa e ausência, reutilizada na coleta, retomada e reserva de correção, inclusive na geração que embasa o CAS. Depende das provas AC13, do progresso oficial da tarefa, das entradas de correção de `slice` e `wave` e das barreiras D/E1. A alternativa de conferir só contadores e jobs ausentes deixa passar antecessoras abertas ou correções forjadas. Uma segunda consulta para resolver a disputa trocaria a evidência que embasou a decisão original.

| Aspecto | Fronteira ratificada |
| --- | --- |
| Ativos | Checkpoint privado, gerações, reserva, vínculo sessão–intenção, prova de execução, revisão, poderes, autoria e orçamento de envios e correções. |
| Fronteiras de confiança | Host, distribuição e ambiente do operador confiáveis, com isolamento do store e conexão autorizada conforme E1/AC13. Projeto e dados externos não confiáveis, inclusive retornos, logs e dados do alvo. A prova definitiva remota só existe no dublê confiável do ensaio. |
| Vetores no escopo | Resposta perdida ou inválida, refutação durante confirmação de X, troca por Y ou por outra intenção, disputa de geração, correlação duplicada, antecessora aberta ou inválida, vínculo de correção fabricado, contorno de revisão ou cobrança e exposição em diagnóstico. Aplicar vínculo, precedência, CAS, guarda compartilhada e erros sanitizados do contrato. |
| Exclusões e riscos aceitos | Comprometimento do host, distribuição ou ambiente do operador, prova definitiva remota em Paseo v1, abertura da CLI e T15 fora da fatia. Preservar os riscos residuais de I/O, disputa persistente e durabilidade já aceitos em T14. |

**Migração e recuperação.** Sem dependência nova ou conversão. Reabrir na distribuição compatível, preservar os registros e confirmar a geração para uso negativo. Reconciliar pelo ID original com a conexão autorizada. Checkpoint E1 sem marcador mantém AC13 e registros incoerentes permanecem reservados. Em regressão ou retorno de versão, suspender os inícios afetados, preservar o checkpoint e reconciliar no runtime compatível antes de voltar a enviar. Leitura independente da mesma revisão e liberação expressa da coordenação antecedem RED.

[Critérios](spec.md#v090-ac14-6) · [Contrato](contracts/interface-contract.md#v090-routing-recovery) · [Provas](tasks.md#v090-ac14-6-provas)

<a id="v090-ac14-7-threat-model"></a>

#### T14 · AC14.7 · Origem da autorização e modelo de ameaças (threat-model)

A coordenação ratificou as decisões e aceitou esta fronteira no replanejamento delegado após duas rodadas de `v090-e-cadeia`. O [contrato AC14.7](contracts/interface-contract.md#v090-ac14-7-contrato) rege a nova fatia.

| Aspecto | Fronteira ratificada |
| --- | --- |
| Ativos | Checkpoint privado e sua geração vencedora, reserva e vínculos, revisão e prova, identidade da escolha, escopos e poderes, progresso e limites de despacho e correção. |
| Fronteiras de confiança | Host, distribuição e ambiente do operador confiáveis, incluindo o store privado e a conexão autorizada. Projeto, pedidos e dados externos ou retornados pelo adaptador entram como dados não confiáveis. A ausência remota definitiva continua restrita ao dublê confiável do ensaio. |
| Vetores no escopo | Atribuições ou revisões coerentes entre si mas sem origem oficial, troca de alvo ou poderes, replay de vínculo, cobrança omitida ou duplicada, registro posterior contaminando consulta, marcador inválido, disputa de CAS, troca de diretório ou arquivo e interferência legítima de diretório irmão em POSIX. Diagnósticos sanitizados preservam os dados privados. |
| Exclusões e riscos aceitos | Comprometimento do host, distribuição, ambiente do operador ou adaptador confiável. Continuam aceitos os riscos residuais de durabilidade de T14 e a indisponibilidade em caso de prova inconclusiva ou disputa persistente. Paseo v1 não atesta ausência remota. CLI roteada, projeção externa e T15 ficam fora desta fatia. |

**Arquitetura e dependências.** Extrair a regra da etapa dos chamadores oficiais de E1, de `assignments` e dos escopos oficiais. Fazer o despacho e a verificação da cadeia consumirem essa regra. A identidade registrada deve corresponder à escolha do snapshot e aos vínculos da tentativa. Ancorar revisão e correção nas guardas de preparação, slice, revisão e validação, na prova AC13 e no progresso oficial. A leitura histórica usa o prefixo consultado e a confirmação de geração. Assentamento e reserva usam progresso atual completo e a geração que embasa o CAS. Antes de iniciar, reaplicar E1, incluindo inventário, revogação e escolha corrente D. Manter a matriz de observação e transição AC13.

**Leitura confiável.** Os registros locais de `v090-e-cadeia` mostram 289/296 no Ubuntu paralelo e 296/296 serial. A sonda POSIX registra mesmo dispositivo e inode com `nlink` do ancestral mudando de 2 a 3 e veto de `readSource`. Distinguir identidade de diretório de identidade e estabilidade de arquivo no leitor protegido. Reaplicar as verificações de caminho e permissões em cada inspeção. O serial serve como evidência do diagnóstico, e a validação inclui execução paralela.

**Alternativas e riscos.** Comparar a cadeia com seu primeiro job permite que um erro compartilhado se torne autorização. Usar o progresso completo também na leitura histórica cria falso veto por eventos posteriores. Aceitar revisão do antecessor como guarda permite uma base sem prova. Descartar as verificações de identidade do caminho aceita substituição de origem. A regra canônica e o recorte por operação preservam as fontes de autoridade e evitam esses efeitos.

**Migração e recuperação.** Usar o formato E1 e os checkpoints compatíveis sem converter, preencher ou renumerar. Um registro incoerente permanece preservado e não sustenta a via negativa ou uma nova reserva. AC13 continua disponível conforme suas guardas. Após falha de leitura, recuperar a origem protegida e reavaliar na distribuição compatível. Em retorno de versão, suspender inícios, preservar o checkpoint e reconciliar pelo ID original no runtime compatível antes de autorizar novos envios. Nenhuma dependência nova. As leituras independentes desta revisão e a liberação expressa da coordenação antecedem RED.

[Critérios](spec.md#v090-ac14-7) · [Provas e predecessores](tasks.md#v090-ac14-7-provas)

**Passagem de AC14.7 para GREEN_FIX.** A coordenação aceitou o RED de `cbc98eb` e identificou antes do GREEN uma fixture de ausência AC13.4 sem tarefa, escopo ou revisão oficiais. O modelo de ameaças ratificado acima rege também RED_REVISION. A prova revisada conserva o mapa anterior, prepara apenas o caso positivo com uma origem E1 válida e demonstra separadamente a recusa de ausência sem origem oficial. GREEN_FIX consome a mesma atribuição canônica no despacho e na verificação, inclui os novos módulos na lista explícita de `package.json` e mantém a fronteira de leitura POSIX. A coordenação verifica Ubuntu nativo em paralelo após a integração. [Sequência e recibo do RED pai](tasks.md#v090-ac14-7-red-revision)

#### T14 · AC14.7 · Rodada 2/2

**Modelo de ameaças ratificado pela coordenação.** Os ativos são o checkpoint privado e sua geração, a reserva, a prova de não invocação, a identidade e as cobranças de correção e os poderes vinculados ao workspace. Host, distribuição, store isolado e ambiente do operador são confiáveis. Projeto, pedidos e dados externos entram como dados não confiáveis. No escopo ficam mudança de contexto após reserva, substituição de workspace ou modo, revisão obsoleta, colisão de identidade no sufixo, cobrança sem prova exclusiva, CAS disputado e assentamento de intenção superada. Comprometimento do perímetro confiável e reconstrução de histórico integralmente adulterado ficam fora da garantia. Aceitam-se os riscos residuais de durabilidade e contenção de T14. Paseo v1 segue sem prova de ausência remota definitiva.

**Arquitetura e dependências.** A desistência usa a imagem reservada, os fatos apurados na reserva, CAS e confirmação. A cadeia histórica usa etapa oficial, decisão D e cobranças consumidas, com consulta ao run inteiro para exclusividade, inclusive dos terminais de `validCharges`. Assentamento e sucessão usam progresso integral e vigência da intenção. Despacho aplica as guardas de revisão antes do gerador e nas barreiras E1, e grava o recibo R2, que vincula alvo, workspace, host e concessão da etapa, junto da intenção. Reusar decisão D, verificação de identidade e workspace E1, matriz AC13 e persistência T14, sem dependência nova.

**Alternativas e riscos.** Reconsultar modo, inventário ou contexto para a desistência pode reter uma intenção cuja não invocação está comprovada. Validar todo o sufixo pode bloquear um prefixo válido. Restringir a exclusividade ao prefixo permite identidade ambígua. Arquivar o registro integral de modo amplia a exposição de dados privados.

**Migração e recuperação.** Ler E1 compatível diretamente, sem preencher recibos retroativos nem converter o esquema C. Operar checkpoints com recibo em distribuição compatível. Em falha ou disputa, preservar a reserva, o vencedor e qualquer geração própria já visível. Conferir a geração vigente antes de retomar. Recoletar pelo ID original e conexão AC13 autorizada quando aplicável. Em retorno de versão, suspender inícios e reconciliar no compatível. Leitura independente do contrato e da fronteira antecede a liberação expressa de RED pela coordenação. [Contrato](contracts/interface-contract.md#v090-ac14-7-contrato) · [Provas](tasks.md#v090-ac14-7-r2-provas)

<a id="v090-t14-admissibilidade-threat-model"></a>

#### T14 · Admissibilidade, identidade global e modelo de ameaças (threat-model)

**Fronteira ratificada pela coordenação.** Os ativos são a reserva e geração do checkpoint privado, a revisão autorizada, a prova AC13, a identidade da execução e as cobranças. Host, distribuição, store isolado e ambiente do operador são confiáveis. Projeto, pedidos e dados externos são não confiáveis. A fatia cobre inventário divergente mascarando reserva, uso de parecer com prova obsoleta e colisão de identidade fora do prefixo histórico, inclusive em job sem `routingKey`. Comprometimento do perímetro privado e adulteração arbitrária de checkpoints ficam fora do escopo. A coordenação aceita os riscos residuais de durabilidade e contenção já registrados para T14.

**Rodada 2/2 sobre `0bc06d6`.** A coordenação ratificou a fronteira acima para AC14.8.2–3. Os vetores desta rodada são a perda da prova do parecer final ou do parecer de falta de acesso consumido, o conflito definitivo que invalida o parecer e a colisão no sufixo sobre a origem histórica da revisão. A guarda comum das oito entradas e a autorização da retomada mantêm o protocolo ratificado.

**Arquitetura e dependências.** Na validação roteada comum, na retomada e nas barreiras aplicáveis, distinguir histórico estrutural, elegibilidade AC13 da prova e resultado do parecer. Reconhecer o conflito terminal definitivo vinculado ao parecer consumido antes da checagem genérica de `valid`. Reusar AC13, a origem de etapa T14 e o agregador vigente. Cadeia, `validCharges` e `stageRevision` selecionam provas e contabilizam cobranças pelo prefixo, com exclusividade pelo run completo. Propagar esse contexto às leituras de `planningProof`, `preparedRevision` e `verifyProof` usadas na origem de SDD, RED, GREEN e integração. Dados de tarefas futuras ficam fora da avaliação histórica, salvo a comparação de identidade definida no contrato. Poder vivo continua nas barreiras de reserva e envio. O ajuste usa as dependências existentes.

**Alternativas e riscos.** Capturar exceções ou comparar mensagens do agregador apagaria diagnósticos de revisão. Usar `valid` como primeiro filtro da prova confundiria conflito definitivo com retorno incompleto. Usar o prefixo também para exclusividade deixaria passar uma duplicata que invalida a revisão mesmo sem cobrança. Reconstituir todos os fatos com o run integral sujeitaria a origem histórica a alterações legítimas posteriores. Preservar os diagnósticos dos controles separados e a matriz da coleta positiva AC13.

**Migração e recuperação.** Ler checkpoints compatíveis sem conversão ou preenchimento retroativo. Em recusa, preservar geração e reserva. Para ausência, usar o último ID autorizado em `retryAbsent`, depois de conferir a base vigente. Para prova obsoleta, conferir a sessão original pela coleta AC13 autorizada, quando cabível. Em conflito definitivo ou identidade ainda ambígua, preservar o histórico e manter bloqueado o consumo da prova. Em retorno de versão, suspender envios e reconciliar no runtime compatível. A fronteira ratificada e a revisão documental independente antecedem a liberação de RED pela coordenação. [Critérios](spec.md#v090-t14-admissibilidade) · [Contrato](contracts/interface-contract.md#v090-t14-admissibilidade-contrato) · [Provas](tasks.md#v090-t14-admissibilidade-provas)

<a id="v090-t14-consumo-threat-model"></a>

##### T14 · Consumo histórico de prova e modelo de ameaças (threat-model)

**Fronteira ratificada pela coordenação.** Os ativos são a prova AC13, a revisão autorizada, as cobranças e a geração, reserva e histórico do checkpoint privado. Host, distribuição, store isolado e ambiente do operador são confiáveis. Projeto e dados externos são não confiáveis. O vetor no escopo é a colisão de atribuição, correlação ou tupla nativa em registro posterior, inclusive sem `routingKey`, que pode fazer aceitar uma cobrança ou revisão histórica com prova ambígua. Comprometimento do perímetro privado e adulteração arbitrária do checkpoint ficam fora do escopo. A coordenação aceita os riscos residuais de durabilidade e contenção já registrados em T14.

**Arquitetura e dependências.** Em `ba4f7fe`, os dois pareceres identificaram uma única causa. `correlatedProof` em `core/execution-identity.mjs:22` usa o prefixo nos dois vínculos escalares e a lista integral na tupla. Concentrar nessa função as três comparações na lista integral de jobs já propagada, com o job canônico do prefixo pertencente ao mesmo checkpoint. O prefixo continua responsável pela resolução do job e pela contagem das cobranças. Conferir as chamadas reais de `checkRoutingChain` para `validCharges` e `stageRevision`, incluindo a passagem por `planningProof`, `preparedRevision` e `verifyProof`. Conferir também os consumidores que já recebem o estado integral e a coleta AC13. Reusar as dependências existentes.

**Alternativas e riscos.** Consultar somente o prefixo deixa passar colisões posteriores. Consumir todos os fatos do run para derivar a origem histórica permite que fatos futuros alheios à identidade alterem a leitura. Comparar registros por valor ou pelo ID que se está verificando pode excluir a própria duplicata. A prova deve excluir apenas o registro canônico e preservar autoridade e caixa do ID nativo.

**Migração e recuperação.** Ler checkpoints compatíveis diretamente com os campos existentes. Prova ambígua bloqueia seu consumo, preservando checkpoint, geração, reserva e histórico. Preserve a sessão original e use a coleta AC13 autorizada quando cabível. Enquanto a ambiguidade persistir, mantenha o bloqueio. Para retorno de versão, suspenda envios, conserve o checkpoint T14 em runtime compatível e reconcilie antes de voltar a enviar. A revisão documental independente da fronteira e a liberação expressa da coordenação antecedem RED. [Contrato](contracts/interface-contract.md#v090-t14-admissibilidade-contrato) · [Provas](tasks.md#v090-t14-consumo-provas)

<a id="v090-t15-threat-model"></a>

#### Fase E2b · T15 · Arquitetura e modelo de ameaças (threat-model)

**Decisão e ativos.** A coordenação ratificou na demanda `draft` a fronteira abaixo. Proteger conteúdo de plano, dados e credenciais do operador, identidade e independência dos executores, reservas, cobrança, limite de tentativas, geração vencedora, evidências privadas e autorização de entrega. O host, a distribuição instalada e o ambiente do operador são confiáveis. O projeto, o plano, arquivos, dados externos, respostas do adaptador e conteúdo de pareceres são entradas não confiáveis. Preservar o isolamento e os controles de escrita existentes para o estado do operador. A CLI local é a fronteira entre as operações privadas e a saída de progresso sanitizada. O destino injetado recebe somente a projeção pública e não tem autoridade sobre o run.

| Vetor no escopo | Controle |
| --- | --- |
| Credenciais ou destino induzidos por plano, árvore, argumentos ou checkpoint anterior | Contexto do ambiente conferido antes do adaptador. Reusar identidade, política, revogação e origens E1–T14. Sem flags de destino, mudança de provedor ou carga de módulo do projeto. |
| Sessão terminal falsamente aceita ou execução duplicada em corrida, interrupção ou resposta perdida | Coletar sempre pela AC13. Reobservar a geração antes e depois de cada eixo, conferir `integratedRevision` contra o inventário após cada tentativa e confirmar a visão final comum. Usar as guardas de reserva e recuperação existentes. Recusar candidata divergente e impedir sucesso com parecer refutado na revisão dupla. Classificar terminal com conflito definitivo como inválido na coleta, no resumo e no painel. |
| Edição persistente de arquivo inventariado durante a confirmação final, sem avanço da geração | Conferir `integratedRevision` no mesmo inventário da candidata imediatamente antes de confirmar a geração final e novamente após `confirmRouting` bem sucedido. A segunda conferência protege o ponto já observado pelo store. Uma divergência recusa sucesso pela regra R2. |
| Vazamento por argumento excedente, campo aninhado, mensagem inesperada, hash externo ou ID que imita metadado | Construir a projeção com constantes e valores originados no núcleo. Aceitar erros somente de origem e lista conhecidas. Tratar `status` e alinhamento de `begin` como inspeção local privada. Recusar argumento excedente de `summary` na admissão da CLI, com código fixo e sem alcançar o adaptador. |
| Evento antes da durabilidade, repetição, concorrência ou queda do consumidor | Publicar após confirmação da geração específica. Derivar chave estável de escopo privado independente do plano e da revisão externa. Consumidor aplica upsert por chave. Isolar falhas do destino e manter o checkpoint como autoridade. |

**Exclusões e riscos aceitos.** Comprometimento do host, distribuição, ambiente privado ou código do destino injetado fica fora da garantia. O integrador escolhe código de destino confiável e protege a chave de escopo. A entrega de eventos é de melhor esforço. Queda após confirmação, concorrência, indisponibilidade e falta de destino podem deixar lacunas. Destinos podem receber chamadas fora da ordem de conclusão e precisam aplicar a revisão da projeção para apresentar a visão mais recente. Não há garantia de entrega remota ou exatamente uma chamada. Para a visão dupla, a coordenação aceita avanço da geração e alterações depois do ponto confirmado, além de edição transitória desfeita entre observações. Sob escrita externa arbitrária, o inventário pode combinar observações de arquivos feitas em instantes distintos. A garantia exclui atomicidade entre arquivos.

**Arquitetura e dependências.** `bin/factory.mjs` valida a entrada local e usa as operações de planejamento, fatia, despacho, onda e recuperação. A composição de dois eixos trabalha sobre o store, sem estado próprio, e fixa a revisão integrada durante a chamada. Na R2, conservar por eixo o retorno da tentativa e sua correlação interna, classificar ambos a partir de uma única geração final e confirmar essa geração após as verificações. Preservar as provas AC13 e a cadeia de T14. O módulo `core/routing-operation.mjs` concentra a composição da CLI. O módulo `core/progress-projection.mjs` deriva dados seguros de dois checkpoints adjacentes no fluxo de gravação e usa a confirmação existente do store. A classificação pública consulta origem, reserva e conflito definitivo pela semântica do núcleo, em comum com resumo e painel. Na candidata experimental, catálogo e prova de modo compartilhavam constantes de SemVer, com reexport no módulo de prova. Em R2, F confere a retirada dos consumidores de versão e de prova de modo e das entradas correspondentes do manifesto. O adaptador Paseo continua restrito às operações oficiais. A projeção depende do store, das chaves fixas e de primitivas locais do runtime. O destino é composição opcional de outro coordenador. Para a abertura, o integrador configura a projeção em `openRun` antes de passar o mesmo run a `begin` de `core/slice.mjs`. A primeira gravação ocorre em `begin`. O núcleo aplica a mesma barreira de confirmação antes da oferta `opened`. [Contrato](contracts/interface-contract.md#v090-t15-contrato)

**Replanejamento de AC11.3.** A coordenação ratificou a validação otimista após o teto de R2, quando ambos os revisores de `v090-e-projecao` apontaram o mesmo P1. O store confirma a geração do checkpoint e o inventário real sustenta `integratedRevision`. Uma confirmação isolada da geração deixa aberta a janela entre a primeira varredura e a confirmação. Em `core/routing-operation.mjs`, classificar os dois eixos no snapshot oficial, conferir a candidata, confirmar a geração uma vez com `confirmRouting` e, somente após sucesso, conferir novamente o mesmo inventário contra a mesma revisão fixada. Preservar as barreiras por tentativa e o tratamento R2 de falha e divergência. O custo adicional é uma varredura na barreira comum bem sucedida. Um lock global exigiria cooperação dos escritores externos. Outra confirmação deslocaria a janela e exigiria nova conferência. A segunda varredura protege o ponto da confirmação anterior e a operação termina sem recursão ou nova tentativa.

**Alternativas e riscos operacionais.** Chamadas simultâneas de reserva dificultam distinguir corrida, pendência e fallback. A ordem de reserva é sequencial, com execução dos leitores independente. Confirmar cada eixo isoladamente produziria uma visão que pode combinar gerações incompatíveis. A conferência final comum elimina essa composição. Inicializar D via outro entrypoint só mascararia a dependência cíclica para consumidores diretos. Expor o objeto atual de `summary` espalha conteúdo privado. A CLI usa projeção explícita. Uma fila durável imporia nova autoridade de estado e recuperação. Usar o checkpoint confirmado com upsert externo torna aceitável a perda de notificações sem interferência na entrega local.

**Migração e recuperação.** Ler checkpoints compatíveis C, E1, T13, T14 e legados diretamente. Não converter, preencher contadores ou alterar provas privadas. Aplicar a guarda de contexto inclusive ao histórico anterior. Se houver perda de resposta, preservar o run e recolher o ID original na conexão autorizada. R2 e o replanejamento de AC11.3 mantêm formatos e dispensam migração. Em divergência, conservar efeitos e reconciliar os IDs originais. Se o inventário válido mudou, seguir a passagem explícita a outro run autorizado. Para voltar de versão, suspender envios, manter os checkpoints e reconciliar no runtime que os lê antes de retomar. Quando necessário, usar passagem explícita a novo run autorizado. Para continuidade da projeção após reinício, usar o mesmo segredo de escopo e o mesmo destino. Destino novo ou segredo trocado inicia outra projeção. [Guia](docs/cli.md#operacao-roteada)

**Liberação.** Antes de RED, dois leitores independentes conferem a mesma revisão do SDD, incluindo ativos, fronteiras, vetores, riscos aceitos, exemplos e compatibilidade. Para AC11.3, a classificação coerente dos dois eixos, a edição persistente durante a confirmação e a condição de confirmação falha fazem parte dessa conferência. A coordenação resolve impedimentos materiais e autoriza RED expressamente. Após GREEN, G-E requer revisão técnica e de requisitos, validação independente consolidada sobre a base de E, aberta sobre D integrado em `7931f76`, e provas da coordenação. [Predecessores](tasks.md#v090-t15-provas)

#### Integração final E da R2

A coordenação ratificou a [fronteira de ameaças R2](#v090-e-coleta-r2-threat-model) e a precedência de [AC14.7 item 7](contracts/interface-contract.md#v090-ac14-7-contrato). Proteger dados, orçamento, escopo, autoridade, workspace, correlação, reserva e prova. Cadastro privado e operador são confiáveis. Alvo e observações são entradas não confiáveis. Recusar troca de autoridade, pasta, workspace ou escopo, corrupção do checkpoint e duplicação após resposta perdida. Manter as guardas de entrada, dados, orçamento, redirecionamento e revogação. O delta confere estados finais. Confinamento do SO e efeitos transitórios ficam fora da garantia. Aceitar reserva pendente enquanto faltar prova conclusiva da tentativa original.

Reutilizar `routingErrorCode` nas releituras de operação e diagnóstico se o RED demonstrar a perda do código. Preservar as causas e canais existentes. Migrar os consumidores antes de retirar `core/mode-evidence.mjs` e `core/routing-version.mjs` do disco e do manifesto. Manter os módulos como alternativa prolongaria o formato experimental recusado pela R2. Em E, o pacote mínimo retira só o campo aposentado do cadastro fictício. F confere guias e instalação, e G faz a homologação.

Ler diretamente checkpoints compatíveis e preservar o percurso `options` da 0.8.x. Preservar registros incompatíveis e reconciliar intenções na distribuição e ambiente de origem antes de abrir demanda equivalente no formato vigente. A revisão anterior a RED avalia este incremento e as ameaças ratificadas. Prova de segurança e homologação permanecem nos gates finais. [Provas](tasks.md#v090-e-integracao-final-provas)

<a id="v090-t16-threat-model"></a>

#### Fase F · T16 · Arquitetura e fronteira de ameaças

**Decisão da coordenação.** E aprovada em `8a2dfa4`, base de desenvolvimento 0.8.1. Distribuir os três arquivos estáticos do [contrato T16](contracts/interface-contract.md#v090-t16-contrato) por inclusão explícita em `package.json#files`. A CLI, os leitores v1 e a política padrão existentes são as dependências. A prova usa `packageFiles(root)` e o processo real da CLI em uma cópia isolada sem módulo Paseo. Incluir todo o diretório de exemplos ampliaria o manifesto a arquivos incidentais. Instalar automaticamente o cadastro criaria conflito com o perfil do operador e atravessaria a fronteira de confiança. A cópia de prova é manual, limitada ao perfil descartável.

**Modelo de ameaças ratificado.** Proteger o manifesto e a integridade da distribuição, os cadastros e credenciais do operador, a política congelada, os checkpoints e os dados e registros locais. Host, distribuição e ambiente do operador são confiáveis. Projeto e dados externos são não confiáveis. Separe distribuição, perfil descartável e alvo, com as permissões de host previstas no [contrato de cadastro](contracts/interface-contract.md#v090-routing-schema). O projeto fornece dados aos validadores existentes e pode apenas restringir a política. Catálogo e demais dados externos nunca conferem autoridade.

**Vetores e limites.** Cobrir inclusão acidental de segredos, destinos reais ou dados operacionais, leitura de cadastro redirecionado ou sob o alvo, entradas malformadas, mistura de legado com opt-in e confusão entre cadastro fictício, observação e permissão. Uma entrada recusada não grava run. O ensaio usa dados sintéticos e processo isolado, sem rede ou adaptador. A coordenação aceita o risco residual de host, distribuição ou ambiente confiável comprometido e de operador com acesso de escrita ao perfil. Sem as permissões de isolamento, a prova com alvo não confiável fica fora do ambiente admitido. Envio, instalação real, publicação e piloto ficam fora de T16.

**Compatibilidade e recuperação.** Nenhuma migração de arquivos ou estado. O opt-in começa em novo run e o exemplo legado continua utilizável. Corrigir a entrada na área descartável antes de repetir. Preservar checkpoints cuja leitura falhe. A 0.8.0 não lê o checkpoint roteado v2. Para retorno, preservar o estado e a distribuição compatível, reconciliar eventual trabalho anterior nela e ensaiar a volta em pasta separada, com preservação das alterações locais. Antes de liberar RED, leitores independentes conferem este modelo e as cinco fontes. A coordenação decide a liberação e, após T17, executa G-F sobre a mesma candidata isolada em Windows e Ubuntu. [Critérios](spec.md#v090-t16) · [Sequência](tasks.md#v090-t16-provas)

<a id="v090-t17-plano"></a>

#### Fase F · T17 · Conferência da distribuição

A coordenação confirmou G-E e o reaproveitamento dos módulos, manifesto, exemplos e provas de T16. F valida a interface distribuída. As dependências são o manifesto explícito, `packageFiles(root)`, os leitores e a CLI existentes e o dublê local do catálogo. Conferir apenas a árvore de trabalho deixaria escapar arquivos ou links ausentes no pacote. Usar catálogo real tornaria a prova focal dependente da conexão. A prova usa cópia montada pelo manifesto e dados sintéticos.

**Modelo de ameaças (threat-model) ratificado pela coordenação.** Os ativos são a integridade da distribuição, do cadastro privado, da política congelada, das reservas e checkpoints, dos dados autorizados, do orçamento e do vínculo de execução. Operador e cadastro privado são confiáveis. Alvo e observações são não confiáveis. As guardas de entrada, autorização de dados, orçamento, redirecionamento e revogação continuam obrigatórias. Rejeitar troca de autoridade, pasta, workspace ou escopo. Preservar o vínculo e a reserva da mesma tentativa para impedir duplicação. Títulos de catálogo e exemplos fictícios não conferem autoridade. A conferência do delta observa o inventário final e não confina o sistema operacional. Comprometimento do host ou operador confiável fica no risco residual ratificado. F não altera o Paseo nem cria workspaces. Antes de liberar RED, os leitores conferem este incremento e suas fronteiras. Prova de segurança e homologação permanecem nas fases finais.

**Migração e recuperação.** A recusa experimental exige cadastro e demanda novos. Preservar e reconciliar pendências no ambiente e na distribuição de origem antes de trabalho equivalente. Após interrupção, manter a reserva e recuperar pela atribuição e pelo workspace persistido na conexão autorizada. A coordenação ensaia em cópias temporárias no Windows e no Ubuntu, conferindo versão, manifesto, links, instalação, atualização, retorno, histórico e personalizações. Manter distribuição compatível para os checkpoints roteados e a rota `options` da 0.8.x. Revisão do delta desde G-E e validação independente conferem os registros da mesma candidata. [Critérios](spec.md#v090-t17) · [Provas](tasks.md#v090-t17-provas)

<a id="v090-gates"></a>

<a id="v090-g-r2-plano"></a>

#### Fase G · Rodada 2 de homologação e modelo de ameaças (threat-model)

**Escopo e autoria da decisão.** A emenda R2 aprovada pelo responsável e pelo comitê preserva `options` da 0.8.x e a identidade nativa no Windows. A coordenação ratificou o escopo corretivo e a fronteira abaixo a partir dos pareceres cumulativos de requisitos e técnico. O incremento é local e exclusivo da Fábrica, sem interfaces novas, dependências ou mudanças no Paseo, no host, em perfis, configurações ou workspaces. A resolução usa somente workspaces existentes. [Cenários](spec.md#v090-g-r2-criterios) · [Tarefa e predecessores](tasks.md#v090-g-r2-tarefa)

**Ativos e fronteiras de confiança.** Proteger cadastro privado, dados autorizados, orçamento, política congelada, raiz, autoridade, workspace, escopo, reserva, correlação, ID e prova de execução. Operador e cadastro privado são confiáveis. Alvo, respostas de início e observações de sessão e logs são entradas não confiáveis. As guardas vigentes de entrada, dados, orçamento, redirecionamento e revogação continuam obrigatórias.

| Vetor no escopo | Arquitetura, dependências e alternativa descartada |
| --- | --- |
| AC04 · Sessão fechada com cauda que omite falha ou pendência | O adaptador mantém `closed` legado em `unknown`. O núcleo só valida resultado quando há observação elegível. A coleta roteada conserva as verificações de vínculo e histórico integral. Usar o envelope final de uma cauda como prova permite consumir resultado indevido. |
| AC06 · Preferência de outra raiz ou I/O induzida pelo cadastro | Em `core/routing-config.mjs`, usar a forma canônica nativa do alvo, comparada literalmente às chaves declaradas canônicas. Aplicar a mesma identidade à guarda de repetição, preservando a recusa de membros JSON repetidos. Igualdade literal de chaves já canônicas identifica a mesma raiz declarada. Reduzir caixa funde diretórios distintos. Resolver chaves vindas do cadastro acrescenta acesso a caminhos alheios e muda o contrato. Manter as guardas de contenção e redirecionamento dos demais caminhos. |
| AC13 · Troca de pasta, autoridade, workspace ou escopo, ou duplicação do envio | Reusar `compareObservedRoot` de `core/routing-authority.mjs` na confirmação inicial em `core/routing-dispatch.mjs`, com a raiz original da intenção. Igualdade de texto sozinha rejeita grafia equivalente. Normalizar caixa sozinha pode fundir raízes. Preservar guardas pré-envio, unicidade, CAS, correlação, reserva e reconciliação. |
| AC17 · Concessão de teste interpretada como barreira de escrita | A etapa autoriza executar testes. A coleta compara o delta final contra o escopo e recusa alterações indevidas. O catálogo auxiliar deve orientar o operador conforme esse limite. |

**Riscos aceitos e exclusões.** A conferência do delta observa os estados finais e não confina o SO. Acesso externo, efeitos transitórios entre inventários e comprometimento do host ou operador confiável continuam fora da garantia. Uma observação inconclusiva pode manter uma tentativa reservada até haver prova. Revisão intermediária cobre somente o incremento autorizado. Prova de segurança, pacote, piloto e homologação integral da candidata ficam com a coordenação na fase G. As evidências anteriores permanecem como histórico e insumo para a conferência final.

**Compatibilidade, migração e recuperação.** Manter esquemas e consumidores existentes de plano, cadastro, recibo e checkpoint, inclusive `options` e os diagnósticos vigentes. Se uma declaração de `projects` usava grafia aproximada, o operador deve conferir a forma canônica nativa ao preparar o cadastro para novas demandas. Snapshots e registros existentes não são reescritos. Preservar a reserva após início inconclusivo e reconciliar a mesma atribuição na distribuição compatível e conexão original. Para o formato experimental incompatível, conservar distribuição, cadastro e estado originais, reconciliar a pendência na origem e preparar cadastro e demanda novos. [Contrato de compatibilidade](contracts/interface-contract.md#v090) · [Guia](README.md#uso-vigente)

### Gates e recuperação

| Gate | Predecessor | Decisão da coordenação |
| --- | --- | --- |
| **G-A** | A com os cinco documentos | Conferir AC01–02, modelo de ameaças e duas leituras independentes da mesma revisão. Liberar RED de B expressamente. |
| **G-B** | G-A e liberação de RED | Conferir AC03–04 pelo dublê local e adaptador. Resolver e coletar sem daemon real. B termina com revisão do incremento. |
| **G-C** | B conferida | Conferir AC05–06, recusa experimental, veto vivo, autoridade de dados e compatibilidade `options`. |
| **G-D** | C conferida | Conferir AC07–10, simulação, modos, paridade, custos, falha parcial e contadores. |
| **G-E** | D conferida e B–E integradas | Conferir AC11–15, incluindo interrupção, reserva, recibo, retomada, revisão dupla, validação independente e progresso. Executar `npm test` integral antes de promoção. |
| **G-F** | G-E, GREEN documental e provas de pacote na mesma candidata | Validar AC16–17 e conferir os registros de Windows e Ubuntu sobre manifesto, instalação, atualização, retorno, histórico e personalizações. |
| **G-G** | F conferida | Validar AC18–19 no piloto Windows com projeto descartável autorizado, dados fictícios e workspace existente, e auditar os dez controles na mesma candidata. Provar segurança e dependências por via autorizada. Publicação depende da conclusão integral e de autorização própria. |

**Migração e recuperação.** Preserve a distribuição de origem e os registros experimentais e 0.8.x. Cadastro experimental com o campo aposentado exige cadastro novo e demanda nova. Reconcile intenções e pendências antigas no ambiente e distribuição de origem antes de abrir ação equivalente. Em interrupção, preserve reserva, conexão autorizada e ID da atribuição original. Recupere pela correlação e pelo workspace persistido. Se a interface pública não comprovar a conclusão, mantenha pendente. F ensaia retorno em destino separado, verificando versão, manifesto, registros e personalizações. Cópia ou conversão de checkpoint para retomar envio fica fora do retorno. [Contrato de migração](contracts/interface-contract.md#v090-compatibilidade) · [Guia](README.md#uso-vigente)

**Evidência de segurança.** A coordenação identifica antes do RED a via autorizada possível para `npm audit --audit-level=high` sobre o lockfile da candidata final. O job `security` existente pode fornecer essa prova se autorizado e com equivalência da revisão verificada. Sem via ou prova suficiente, registrar a pendência e manter a publicação bloqueada. Auditoria anterior e ausência de dependências de execução não substituem essa prova. Verificar também contenção do cadastro, sanitização, autorização de dados, veto vivo e identidade de workspace.

<a id="guias-permanentes-plano"></a>

## Guias de uso permanentes · Plano

**Decisão.** Manter dois READMEs orientados ao uso atual e levar cada explicação operacional ao guia que já a abriga. Não criar guia de migração, glossário de versões nem regra editorial automática. Entrega documental de risco baixo, sem mudar produção. A destinação de cada tipo de informação é única e vive no [mapa de destinos](contracts/interface-contract.md#guias-permanentes-destinos). [Critérios](spec.md#guias-permanentes) · [Contrato](contracts/interface-contract.md#guias-permanentes-contrato) · [Provas](tasks.md#guias-permanentes-provas)

| Alternativa | Decisão | Motivo e limite |
| --- | --- | --- |
| Guia de migração novo | Recusada. Usar CLI, instalação e recuperação. | Evita uma segunda fonte de orientação. |
| Regras editoriais por padrão de texto | Recusada. Testar comando, exemplo, link, âncora e marcador. | Texto livre não prova comportamento. Um título muda sem afetar o leitor. |
| IDs de âncora com versão em destinos novos | Recusada. Os IDs antigos permanecem como compatibilidade. | Um ID com versão envelhece com o uso. |
| Reescrever o histórico | Recusada. Preservar o texto da época nas tags e o changelog no repositório. | O registro continua verificável e os links guardados continuam válidos. |
| Número de versão fixo nos guias | Recusada. Ler o manifesto. | Um número copiado diverge da distribuição instalada. |

**Arquitetura da documentação.** Cada tipo de informação tem um destino. O README e o README em inglês levam do início à primeira demanda e apontam para os guias. A CLI registra entradas e resultados. A arquitetura registra a política. Instalação e recuperação cobrem migração, backup, compatibilidade e retorno. O contrato concentra as regras normativas. O guia de operação identifica a distribuição pelo manifesto e guarda o histórico de execução. Explicações operacionais que vivem em notas de transição vão para o guia de destino, sem duplicar o texto. Versão é pertinente quando altera uma ação do leitor.

<a id="guias-permanentes-links"></a>

**Migração dos links.** A [tabela de atalhos](contracts/interface-contract.md#atalhos-de-compatibilidade) é a fonte única. A ordem é: criar as seções canônicas nos guias existentes, manter cada ID antigo como âncora de compatibilidade próxima a um atalho visível, apontar os links internos ao destino canônico e conferir. Os cinco documentos do SDD já usam o destino canônico, em 25 das 28 referências. Os guias ajustam as três restantes, em `README.en.md`, `docs/arquitetura.md` e `docs/cli.md`. As âncoras canônicas novas que o SDD cita, como `README.md#ensaio-roteado`, passam a existir na entrega dos guias (GREEN). Até lá o SDD as cita como destinos planejados, conferidos pela tabela. A prova de resolução vale a partir do GREEN. Um registro histórico que dependa do texto antigo aponta à tag da época. A conferência cobre links relativos, âncoras geradas por títulos, âncoras explícitas e referências externas conhecidas.

**Dependências e ordem.** Preparação, RED, GREEN, revisão e validação são sequenciais, conforme as [tarefas](tasks.md#guias-permanentes-provas). O manifesto `package.json#files` já lista os guias, os exemplos e os cinco documentos do SDD. Nenhum guia novo é criado e `docs/execucao.md` já consta do manifesto, que por isso não muda nesta entrega. A versão muda apenas pelo processo de release. T02 amplia `tests/documentation.test.mjs` com casos novos, sem alterar os casos existentes. Os demais testes, incluindo pacote, roteamento do pacote e instalação, são apenas regressão e permanecem sem edição. No GREEN, todos os testes e os cinco documentos ficam congelados.

| Risco | Controle |
| --- | --- |
| Guia obsoleto ou pacote incompleto | Instalar em diretório limpo, rodar o tutorial sem rede e comparar manifesto, arquivos e destinos. |
| Link ou âncora quebrados | Inventário de 16 âncoras e 28 referências, prova de links no repositório e no conteúdo distribuído, IDs antigos mantidos. |
| Divergência entre português e inglês | Leitura semântica pareada: mesmas ações, comandos, ordem e destinos. |
| Instrução de comportamento não distribuído | Revisão por distribuição. O guia descreve só o que a distribuição faz. |
| Demonstração que depende do diretório ou do `PATH` | O comando relativo `node examples/demo.mjs` vale na raiz com o Node no `PATH`. A prova usa caminhos absolutos para o Node e para o script, em outro diretório e com `PATH` vazio. |
| Teste que mede grafia | RED por comportamento observável da documentação instalada. Sem regra de título. |
| Perda de histórico | Realocar sem apagar. Tag da época e changelog como destino do registro antigo. |

<a id="guias-permanentes-ameacas"></a>

**Ameaças e limites.** Risco baixo. A mudança não toca autorização, dados, credenciais, persistência nem efeito remoto, por isso não exige fronteira de ameaças própria. Exemplos e comandos copiáveis usam dados fictícios, não acessam a rede e gravam só em área temporária. Nenhum guia ou exemplo contém caminho pessoal, segredo ou política privada. A prova não acessa links externos.

**Migração e recuperação.** Só texto e âncoras. Não há dados, estado ou formato a converter. O retorno restaura a revisão anterior dos guias. Distribuições anteriores mantêm seus próprios guias e as tags preservam o texto da época. Links guardados continuam resolvendo pelos IDs antigos.

<a id="preferencia-por-atribuicao-plano"></a>

## Preferência por atribuição · Plano

**Decisão.** Acrescentar uma origem pessoal, o mapa `preferByAssignment` do cadastro privado, à cadeia de preferências, entre a demanda e a preferência pessoal da raiz. A seleção continua sendo uma única função pura sobre os elegíveis, chamada na decisão ao vivo, na simulação, na explicação e na verificação histórica. O formato v1 fica intacto sem mapa. O formato v2 existe só sob mapa válido e congelado. Risco alto por persistência, compatibilidade de histórico e recuperação. [Critérios](spec.md#preferencia-por-atribuicao) · [Contrato](contracts/interface-contract.md#preferencia-por-atribuicao-contrato) · [Provas](tasks.md#preferencia-por-atribuicao-provas) · [Ameaças](#preferencia-por-atribuicao-ameacas)

| Alternativa | Decisão | Motivo e limite |
| --- | --- | --- |
| Reordenar destinos no cadastro | Recusada | Arquitetura e as duas revisões compartilham a classificação por qualidade e mudariam juntas. |
| Mapa no plano por demanda | Adiada | Uma origem atende ao pedido. A preferência geral da demanda já antecede o mapa. Exceção exclusiva de um run fica fora. |
| Lista de substitutos por chave | Recusada | A alternativa vem do restante da cadeia e de `balanced`, sem segunda lista configurável. |
| Seis origens ou mapa por projeto em `projects` | Recusada | Cinco origens bastam e `projects` não ganha o campo. |
| Gravar v2 em todo run | Recusada | Consumidores validam quatro posições fixas. Reinterpretar uma saída v1 em silêncio invalidaria recibos. |
| Converter cadastros ou snapshots | Recusada | A leitura de v1 não grava conversão e o retorno não rebaixa v2. |
| Segunda coleta para a alternativa | Recusada | A coleta existente já cobre todos os candidatos permitidos. |

**Arquitetura e fronteiras.** O mapa referencia somente destinos já cadastrados, por ID ou alias. Não copia credenciais nem parâmetros de provedor, por isso não cria autoridade concorrente.

| Fronteira | Alteração prevista | Prova |
| --- | --- | --- |
| Entrada | `core/routing-schema.mjs` aceita `preferByAssignment` apenas em `validateRegistry`. `core/routing-config.mjs` resolve aliases antes de filtrar, valida todas as entradas e normaliza para IDs canônicos. `config/routing.defaults.json` não ganha o campo e serve de controle. | Recusas de AC04 sem efeito. |
| Decisão | `core/routing-policy.mjs` monta a cadeia de cinco origens a partir do mapa congelado e da chave lógica. `core/routing-decision.mjs` usa a mesma cadeia e a mesma classificação em `decideRouting` e `archivedTarget`. | Matriz de AC03 e paridade de AC07. |
| Persistência | `routingForBegin` grava `version: 2` com `assignmentPreferences` somente sob mapa válido. `validateRoutingCheckpoint` aceita v1 e v2 por forma fechada. `core/store.mjs`, `core/routing-dispatch.mjs`, `core/routing-reconcile.mjs`, `core/routing-operation.mjs`, `core/wave.mjs` e projeções leem os dois sem alterar a identidade de execução. | Vetores v1 e v2 de AC08. |
| Diagnóstico | `core/routing-diagnostics.mjs`, `core/routing-query.mjs` e `bin/factory.mjs` mantêm a consulta v1 e emitem envelope v2 só para snapshot v2 validado. `core/routing-catalog.mjs` mantém o número de chamadas. | Contagem de consultas e ausência de efeitos. |
| Distribuição | `package.json#files` passa a incluir o exemplo novo. O adaptador Paseo e a lista de modelos não mudam. | `package` e `install`. |

**Sequência e dependências.** Preparação (T06), RED (T07), GREEN em duas partes na mesma atribuição (T08 leitores e verificação histórica, T09 escritor, decisão compartilhada, diagnóstico, guias e exemplo), revisões (T10) e validação (T11), em ordem, conforme as [tarefas](tasks.md#preferencia-por-atribuicao-provas). Os leitores v1 e v2 são implementados e provados antes do escritor. O escritor grava v2 apenas na presença do mapa válido, sem chave de ativação nova. Nenhum cadastro instalado é alterado. O uso real depende de o operador acrescentar o campo depois de T11. A base de T06 é a aprovação dos guias permanentes, conferida pelo digest.

**Consumidores e migração.**

| Consumidor ou dado | Comportamento |
| --- | --- |
| Run v1 existente | A nova distribuição lê, valida e opera sem regravar nem converter. |
| Cadastro sem o campo | Abre v1 idêntico ao atual. |
| Cadastro com o campo na distribuição anterior | Recusado por `ROUTING_REGISTRY_INVALID` pelo leitor estrito. |
| Run v2 na distribuição anterior | Recusado por `ROUTING_CHECKPOINT_INVALID`. Reconciliar na distribuição que o abriu. |
| Diagnóstico | Consulta v1 em todos os casos. Envelope v2 só sob snapshot v2 validado. Consumidores externos que esperam quatro posições continuam recebendo v1 enquanto o operador não adotar o mapa. A compatibilidade de consumidores externos estritos é hipótese a validar em T10. |
| `status`, `summary`, `balance` e operações roteadas | Conservam seus envelopes e leem v1 e v2. |

**Destinos das novidades.** Os nomes e a distribuição de cada informação nova estão no [mapa de destinos](contracts/interface-contract.md#preferencia-por-atribuicao-destinos). `README.md` é atualizado na preparação, com links apenas para destinos já existentes. Os demais guias, o README em inglês e o exemplo completo são entregues no GREEN. As âncoras dos guias permanentes, inclusive `README.md#uso-vigente`, são preservadas.

**Reconciliação com o histórico.** A matriz da v0.9.0 continua exata para runs sem mapa e recebe nota que aponta a regra vigente. Os guias permanentes previam que a escolha por atribuição não aparecesse como instrução enquanto não distribuída. Esta entrega a distribui e descreve na mesma distribuição. Os textos e as decisões anteriores não são reescritos.

| Risco | Controle |
| --- | --- |
| Mudança silenciosa de v1 | Vetores v1 congelados da base comparados byte a byte na serialização e no digest. |
| Divergência entre decisão ao vivo e verificação histórica | Função pura única e vetores congelados de decisão. |
| Leitor que recusa o próprio histórico | Leitores v1 e v2 provados antes do escritor. |
| Retorno impossível | Cópia do cadastro sem o campo, ensaio de retorno em Windows e Ubuntu e nenhuma conversão. |
| Guia que antecipa comportamento | README só com links para destinos existentes. Demais guias no GREEN, depois dos leitores. |
| Custo de prova | Suíte focal em memória, sem Git, rede, npm ou instalação, muito abaixo de 25 s por arquivo. |

<a id="preferencia-por-atribuicao-ameacas"></a>

### Preferência por atribuição · Modelo de ameaças (threat-model)

Registrado na preparação, antes do RED. A coordenação o ratifica junto das leituras independentes antes de liberar o RED.

**Ativos.** Cadastro pessoal e mapa. Snapshot congelado e digest. Decisões e recibos arquivados. Reserva e vínculo da primeira intenção, com autoridade, raiz, workspace, host e classe de dados. Classes de dados e orçamento autorizados. Saídas de diagnóstico.

**Fronteiras de confiança.** Confiáveis: a distribuição instalada, o perfil do operador e o cadastro privado regular e protegido em `~/.config/fabrica/routing.json`. Não confiáveis: o plano, o arquivo `.factory/routing.json` do alvo, o diretório do alvo, o catálogo e as respostas do executor e do provedor, e o checkpoint em disco, aceito só após validação de forma, digest e reconstrução.

| Vetor no escopo | Controle | Critério |
| --- | --- | --- |
| Plano, alvo, `projects` ou padrões injetam o mapa | Só `validateRegistry` aceita o campo. Os demais leitores recusam com o código da origem antes de efeitos. | AC04 |
| Alias cíclico, referência inexistente, chave com outra caixa ou duplicata escapada | Parser JSON estrito, limites v1 de entrada, até 512 destinos e 32 saltos de alias. `ROUTING_REFERENCE_INVALID` ou `ROUTING_REGISTRY_INVALID` antes de checkpoint ou consulta. | AC04 |
| Preferência usada para ampliar dados, orçamento, provedor ou classe | Interseções e `exact` antes da cadeia. Nenhuma origem reintroduz um descartado. Destino excluído vira marcador interno, sem copiar seus dados. | AC06 |
| Sondagem de destino proibido no catálogo | Coleta só dos candidatos permitidos, sem consulta extra para a alternativa. | AC05, AC07 |
| Adulteração do checkpoint: mapa em v1, v2 sem mapa, origem trocada, decisão com origens incoerentes, digest recomputado | Leitura estrita por versão e reconstrução da escolha a partir dos motivos arquivados e do mapa congelado. | AC08 |
| Troca de escolha ou duplicação depois da reserva | A primeira intenção vincula. `ROUTING_STALE` e `ROUTING_START_UNCONFIRMED` preservam reserva e correlação. | AC08 |
| Vazamento no diagnóstico | Somente IDs canônicos. Sem arquivo privado, caminho, alias ou seletor bruto novo. | AC07 |
| Distribuição anterior consumindo v2 | Recusa estrita e procedimento de retorno sem conversão. | AC12 |

**Exclusões e riscos aceitos.** O digest não autentica quem consegue reescrever todo o histórico local. Perfil ou host comprometido fica fora do escopo. Não há confinamento do sistema operacional, e a checagem de delta cobre estados finais. Disponibilidade de modelos é observação de ensaio, não garantia. Concorrência entre máquinas independentes não é coberta, e a coordenação única protege a concorrência local. Preço desconhecido não vale zero e não há inferência de economia. O ensaio usa dados fictícios.

**Migração e recuperação.** Sem conversão de dados. Antes de adotar o campo, o operador guarda uma cópia do cadastro sem ele. Para retornar, suspende envios, reconcilia runs v2 na distribuição que os abriu, restaura a cópia e abre novos runs na distribuição anterior. Runs v1 continuam legíveis nas duas distribuições. Uma falha de leitura v2 preserva os arquivos e a reserva, sem novo envio. [Procedimento de retorno no contrato](contracts/interface-contract.md#preferencia-por-atribuicao-retorno)

<a id="recomendacoes-da-retrospectiva-plano"></a>

## Recomendações da retrospectiva · Plano

**Decisão.** Restringir toda análise da retrospectiva ao produto da demanda no validador compartilhado e acrescentar um pós-entrega com três operações, `prepare`, `status` e `publish`, sobre a decisão e a análise já gravadas pelo dono atual. O preparo e a consulta são locais. A publicação é interativa, por item, feita pelo operador em canal protegido, com reserva durável antes do efeito e confirmação por leitura. Risco alto por efeito remoto, autoridade humana, credencial e recuperação. [Critérios](spec.md#recomendacoes-da-retrospectiva) · [Contrato](contracts/interface-contract.md#recomendacoes-da-retrospectiva-contrato) · [Provas](tasks.md#recomendacoes-da-retrospectiva-provas) · [Ameaças](#recomendacoes-da-retrospectiva-ameacas)

| Alternativa | Decisão | Motivo e limite |
| --- | --- | --- |
| Classificador de pertinência por palavras ou modelo | Recusada | O mesmo recurso pode ser produto ou condução da demanda. O validador confere declaração e vínculo. O coordenador confere o sentido. Em dúvida, o item sai da análise. |
| Segundo eixo de análise ou novo agente redator | Recusada | O coordenador usa um modelo fixo de texto. Gatilhos e dono continuam os mesmos. |
| Publicação automática após a análise | Recusada | Cada item exige aprovação humana da prévia exata. |
| Alterar o fluxo do Ship ou usar sua abertura de demanda | Recusada | Abriria branch e usaria credenciais de governança. O adaptador só lê e cria issues. O Ship só chama o preparo e passa à triagem o alvo que já comprovou na entrega. |
| Criar a label quando faltar | Recusada | A label é responsabilidade do mantenedor. A Fábrica não cria, edita nem remove labels. |
| Registro no alvo ou no checkpoint do run | Recusada | O alvo não é confiável e a entrega não pode mudar. O registro privado fica no perfil do operador. |
| Aprovação por arquivo, argumento, variável de ambiente ou TTY isolado | Recusada | Nenhum desses meios separa o operador de quem controla o agente. |
| Deduplicação por tema entre demandas | Adiada | Demandas distintas podem gerar issues distintas. O operador decide sobre sobreposição. |

**Arquitetura e fronteiras.** Novidades só nos cinco destinos autorizados. Os demais arquivos recebem integração mínima.

| Fronteira | Alteração prevista | Prova |
| --- | --- | --- |
| Escopo do produto | `retro/lib/control.mjs` passa a aceitar só `category: "product"` em achados e exige `target: "product"` em propostas, por uma verificação de escopo usada por `checkAnalysis`, `triage` e `validateRetro`. `retro/SKILL.md` e `retro/references/protocol.md` descrevem a verificação de sentido pelo coordenador. | AC23 em `scripts/retro.test.mjs` e no preparo. |
| Leitura da retrospectiva atual e vínculo Git | `core/retro.mjs` exporta `currentRetro(run)`, só leitura, que revalida a entrega pelo mesmo caminho de `triage`, confere a decisão salva e reaplica `checkAnalysis`. `triage` mantém entradas, saída e gatilhos e aceita, só no dono `ship`, o campo opcional `deliveryTarget`, gravado em `delivery_proof.target`. | AC14, AC15 e AC21. |
| Operações | `core/retro-issues.mjs` implementa `prepareRetroIssues`, `retroIssuesStatus`, `publishRetroIssue` e o canal real do operador. A aridade fica em `parseRetroIssuesArgs` e a decisão do canal em `operatorChannel(facts)`, funções puras: o canal real só coleta fatos verificados e as provas usam fatos sintéticos das duas plataformas. `bin/factory.mjs` despacha `retro-issues`. | AC14–AC21 por dublês, tabela de fatos do canal e CLI real sem canal. |
| Destino | `core/retro-issues-project.mjs` lê o `.git/config` da raiz canônica, sem subprocesso Git, e devolve candidato ou pendência. | AC15. |
| Registro privado | `core/retro-issues-store.mjs` guarda prévias, decisões, reserva exclusiva e recibos em `~/.config/fabrica/retro-issues/` e lista as ocorrências pelo par original de raiz e run. O registro do perfil do operador é o único que decide a publicação. | AC19–AC21. |
| GitHub | `adapters/github-issues.mjs` exporta `createGitHubIssues({ host, credential, fetch })`, que usa `fetch` nativo por padrão, host fixo, sem redirecionamento, com prazos, forma estrita das respostas e somente os seis métodos de leitura ou criação do contrato. As provas injetam `fetch` dublê pela API interna, sem rede real. | AC16–AC20. |
| Texto | `retro/lib/issues.mjs` gera título, corpo e labels pelo modelo fixo e aplica a lista positiva de retenção. | AC17. |
| Donos | `tdd-orchestrator/SKILL.md` e `ship/SKILL.md` chamam `prepare` uma vez depois de `retro` gravar análise válida e apresentam o resumo. `ship/SKILL.md` e `ship/references/integrated-delivery.md` explicam como passar à triagem nova o alvo comprovado da entrega. | AC15 e AC22. |
| Distribuição | `package.json#files` inclui os módulos novos. Guias nos destinos do [mapa do contrato](contracts/interface-contract.md#recomendacoes-da-retrospectiva-destinos). | `package` e `install`. |

**Fluxo.** `retro` grava a decisão e a análise. O dono chama `prepare`, que localiza as ocorrências do par original no registro, revalida, aplica o escopo, resolve o candidato, gera prévias e grava só no registro privado. `status` lê o registro e recalcula localmente. Quando a entrega atual não confere, `prepare` e `status` bloqueiam, mas ainda listam as ocorrências reservadas, sem nova análise. `publish` verifica o canal e localiza a ocorrência no registro do operador antes de qualquer outra leitura. `CONFIRMED` e `SKIPPED` prevalecem. `UNKNOWN` e `PARTIAL` seguem só a reconciliação por leitura no destino congelado, sem exigir que a entrega atual ainda seja aprovada, sem nova aprovação e sem criação. Um item novo segue toda a revalidação: pede consentimento e credencial, confere identidade e label, mostra a prévia exata, recebe a decisão, relê destino, ator e label, revalida entrega, escopo e origem, reserva, cria e confirma por leitura. A ordem normativa está no [contrato](contracts/interface-contract.md#recomendacoes-da-retrospectiva-publicacao).

**Política de origem.** A origem do run é a raiz original real, `realpath` do alvo informado, e o ID do run. O registro do operador é consultado por essa origem antes de qualquer leitura da árvore atual, e uma intenção reservada prevalece sobre a prévia. Antes de acessar caminhos do checkpoint, `triage` e `currentRetro` conferem raiz e ID com `projectRoot` e `runId` de `openRun`. O candidato Git vem somente dessa raiz, nas duas rotas. Na rota Git, essa raiz é a mesma cujo handoff foi comprovado, e a triagem nova do Ship fixa o vínculo da entrega com host, nome completo e ID numérico do repositório, copiados do alvo que o próprio Ship comprovou por leitura autenticada no PR da entrega. O candidato e a identidade remota precisam coincidir com esse vínculo, e uma troca do remoto local, mesmo antes do primeiro envio, deixa o item pendente sem consulta ao outro repositório. Sem vínculo, pendência. Na rota local, o candidato exige confirmação humana separada e não converte a demanda para Git. `prepare`, `status` e o ramo novo de `publish` revalidam a origem a cada chamada, e o ramo novo repete a revalidação imediatamente antes da reserva. `currentRetro` reproduz o vínculo gravado em `delivery_proof.target`, sem recalculá-lo. Uma raiz movida ou recriada sem a coordenação original é outra origem: fica bloqueada, fora da garantia contra repetição, e não autoriza repetir a publicação. [Vínculo no contrato](contracts/interface-contract.md#recomendacoes-da-retrospectiva-vinculo)

**Sequência e dependências.** Preparação (T12), RED (T13), GREEN em duas partes na mesma atribuição (T14 escopo, leitura atual, preparo e consulta; T15 publicação, recuperação, guias, manifesto e correção do AC04), revisões (T16), validação (T17) e integração da versão (T18), conforme as [tarefas](tasks.md#recomendacoes-da-retrospectiva-provas). A base de T12 é a aprovação da preferência por atribuição, conferida pelo digest. Os cinco documentos e os testes ficam congelados no GREEN.

**Correção do AC04 da preferência por atribuição.** A coordenação reproduziu que, com referência inexistente no mapa e restrições que esvaziam a política ou pedem custo sem preços, `begin` responde `ROUTING_POLICY_EMPTY` ou `ROUTING_COST_BASIS` em vez de `ROUTING_REFERENCE_INVALID`. O [contrato §17](contracts/interface-contract.md#preferencia-por-atribuicao-cadastro) já exige validar todas as referências do mapa antes de abrir. A correção resolve as referências do mapa junto com as demais seleções antes de `materialize` e aplica o marcador `null` aos destinos excluídos só depois dos filtros. O escopo é exatamente `core/routing-config.mjs` e `tests/routing-assignment.test.mjs`, registrado sob T13, T15 e T18, com as três provas focais conjuntas. Nenhum outro comportamento da preferência muda.

**Consumidores e migração.**

| Consumidor ou dado | Comportamento |
| --- | --- |
| Análise nova | Só achados `product` e propostas `target: "product"`. As demais formas falham antes de gravar. |
| Análise já gravada com categoria antiga ou proposta sem `target` | Permanece intacta. Nova chamada de `triage` que precise revalidá-la falha sem gravar. `prepare` responde `RETRO_SCOPE_INVALID`. Nenhuma conversão. |
| Consumidor do contrato original pela biblioteca portátil | `validateRetro` aplica a mesma regra. Relatórios com as categorias antigas passam a ser inválidos. |
| Decisão de triagem, gatilhos e opção de não participar | Sem mudança de forma ou de resultado. |
| Decisão do Ship gravada sem vínculo da entrega | Continua válida para a triagem, sem regravação. Os itens ficam `PENDING` com `RETRO_TARGET_UNRESOLVED`. |
| Comando `retro` | Compatível e local. Não chama `prepare` por conta própria. |
| Distribuição anterior | Ignora o registro privado e não conhece `retro-issues`. Issues criadas permanecem no GitHub. |

**Destinos das novidades.** O [mapa do contrato](contracts/interface-contract.md#recomendacoes-da-retrospectiva-destinos) define um destino por informação. `README.md` é atualizado na preparação, com links apenas para destinos existentes. Os demais guias, o README em inglês, as skills e o manifesto entram no GREEN. Sem exemplo novo fora dos guias.

**Reconciliação com o histórico.** Os guias permanentes previam que a publicação das recomendações não aparecesse como instrução enquanto não distribuída, e a ação de aprovar uma issue de AC11 passa a ser conferida nesta distribuição. A preferência por atribuição mantém critérios, fontes e resultados. Os textos e as decisões anteriores não são reescritos.

| Risco | Controle |
| --- | --- |
| Publicação no repositório errado | Candidato só da raiz do run, vínculo da entrega Git fixado na triagem do Ship, identidade remota conferida, reserva vinculada ao ID estável e revalidação antes do efeito. |
| Mudança da árvore ou do remoto depois da reserva | Ocorrência localizada no registro antes da árvore atual, reconciliação só por leitura no destino congelado, sem nova aprovação nem nova origem. |
| Aprovação forjada pelo agente | Canal verificado, credencial digitada pelo operador e aprovação por item. Sem condições, bloqueio imediato. |
| Duplicação após falha | Reserva exclusiva antes da criação, `UNKNOWN` sem novo pedido e reconciliação só por leitura. |
| Vazamento no texto público | Modelo fixo, lista positiva e retenção privada. |
| Entrega alterada pelo pós-entrega | Operações só leem o run. Comparação de revisão, promoção, digest e decisão antes e depois. |
| Custo de prova | Fixtures em memória, perfil temporário, GitHub, `fetch` e operador dublês, fatos sintéticos do canal, exatamente três subprocessos da CLI no total. |

<a id="recomendacoes-da-retrospectiva-ameacas"></a>

### Recomendações da retrospectiva · Modelo de ameaças (threat-model)

Registrado na preparação, antes do RED. A coordenação o ratifica junto das leituras independentes antes de liberar o RED. Sem separação de autoridade demonstrável no ambiente, só o preparo e a consulta locais ficam habilitados.

**Ativos.** Credencial GitHub do operador, só em memória durante `publish`. Registro privado de prévias, decisões, reservas e recibos. Identidade do repositório reservado. Decisão de entrega, triagem, análise, revisão e digest do run. Conteúdo retido. Issues criadas e a label do mantenedor.

**Fronteiras de confiança.** Confiáveis: a distribuição instalada no perfil do operador, a conta do operador separada da conta dos agentes e o registro privado validado. Não confiáveis: o alvo e seus arquivos, inclusive `.git/config` e `.factory/`, o texto da análise, modelos e agentes, o terminal sem as condições do contrato, a rede, as respostas do GitHub, variáveis de ambiente como fonte de autorização e o checkpoint antes da validação.

| Vetor no escopo | Controle | Critério |
| --- | --- | --- |
| Agente aprova ou injeta a aprovação por arquivo, argumento, ambiente, pipe ou TTY controlado | Condições cumulativas do canal, decididas por `operatorChannel` com fatos coletados pelo canal real, credencial só digitada e aprovação por item. Variáveis de ambiente só bloqueiam. Dublês, fatos e `fetch` só entram pela API interna, nunca por argumento, ambiente, configuração ou CLI. | AC16 |
| Remoto forjado, fork, redirecionamento ou troca de repositório | Leitura estrita do `.git/config` da raiz, host fixo, `redirect: "error"`, ID numérico seguro, nome, visibilidade e arquivamento conferidos e vinculados à reserva. Na rota Git, candidato e ID iguais ao vínculo da entrega. O vínculo deve coincidir com `report.context.environment.deliveryTarget` desde o planejamento, sob o digest do contexto independente. | AC15 |
| Árvore ou remoto alterados depois da reserva para desviar a reconciliação | Registro do operador consultado antes da árvore atual, destino e ator congelados, leitura autorizada e nenhuma criação. | AC19–AC21 |
| Credencial encaminhada ou gravada | Cabeçalho só para o host fixo, sem redirecionamento, nunca em registro, saída, argumento ou arquivo. | AC16, AC22 |
| Texto com segredo, caminho, menção, link, instrução para bot ou caso de segurança | Lista positiva e retenção privada com `RETRO_REVIEW_REQUIRED`. Única marcação HTML é o marcador gerado. | AC17 |
| Resposta perdida, concorrência ou marcador copiado | Reserva exclusiva, `UNKNOWN`, busca limitada ao repositório e à label. Período, autor, marcador e conteúdo conferidos também na confirmação e na reconciliação por número. | AC19, AC20 |
| Análise com processo da Fábrica ou item fora do produto | Validador compartilhado e reaplicação no preparo, mais conferência de sentido pelo coordenador. | AC23 |
| Registro privado adulterado, link simbólico ou dono incorreto | Diretório real no perfil da conta, permissões restritas no Ubuntu, forma estrita, `RETRO_STORE_UNTRUSTED` e suspensão das escritas. O registro da conta dos agentes nunca autoriza publicação. | AC19 |
| Resposta remota malformada, lenta ou limitada | Forma estrita, prazos, sem nova tentativa automática, pendência antes da reserva e `UNKNOWN` depois. | AC20 |

**Exclusões e riscos aceitos.** O produto não prova que uma pessoa está diante do terminal. No Windows, o Node não expõe o dono de um arquivo, por isso a separação de contas é verificada pelas condições de perfil do contrato e pela posse da credencial. Executar agentes na mesma conta do operador anula a separação e é proibido pelo guia. Perfil, host ou distribuição comprometidos ficam fora do escopo. Não há confinamento do sistema operacional nem exclusão entre máquinas independentes. A retenção é conservadora e não garante detectar todo dado sensível. A pertinência ao produto depende da leitura do coordenador. O vínculo da entrega Git confia no alvo que o Ship comprovou na entrega, e a conferência do ID em `publish` é feita de forma independente pelo operador. Disponibilidade e limites do GitHub são observações.

**Migração e recuperação.** Sem conversão. Para suspender, o operador deixa de usar `publish`, preserva o registro privado e reconcilia itens `UNKNOWN` ou `PARTIAL` por leitura. Issues não são apagadas, fechadas, reabertas ou editadas. A distribuição anterior não lê o registro e continua operando os runs. [Retorno no contrato](contracts/interface-contract.md#recomendacoes-da-retrospectiva-retorno)

<a id="v011-plan"></a>

## 0.11.0 · Plano de execução declarativa e integração local

**Plano de destino · [Q136 A, rodada 1/2](#v011-q136-plan) · [Q136 A, rodada 2/2](#v011-q136-r2-plan) · [Q137 A, rodada 1/2](#v011-q137-plan).** [Requisitos](spec.md#v011-spec) · [Contrato único §19](contracts/interface-contract.md#v011-contract) · [Dependências e provas](tasks.md#v011-tasks)

### Decisão e fronteiras

Uma única execução contém o grafo e o orçamento da demanda. Reutilizar o coordenador, os papéis, as oito chaves de política, o adaptador e o armazenamento existentes. Distinguir a chave que escolhe o modelo da instância que recebe uma tentativa. Manter os fluxos antigos identificáveis pelo formato. Evitar um segundo orquestrador, uma fila persistente paralela, um daemon de métricas ou uma biblioteca nova de produção.

| Fronteira | Consumidores atuais a conferir | Responsabilidade futura |
|---|---|---|
| Entrada | `bin/factory.mjs`, `core/plan-capture.mjs`, `core/routing-schema.mjs`, `core/slice.mjs` | Selecionar versão antes de exigir limites antigos. API e CLI compartilham normalização e validação, distinguindo política computada de dados fornecidos. |
| Política | `routing-config`, `routing-policy`, `routing-decision`, `routing-query`, `routing-diagnostics` em `core/` | Isolar a leitura de arquivo do cálculo puro. Usar a mesma decisão na prévia estática, simulação, despacho e verificação de recibos, respeitando a disponibilidade de catálogo de cada operação. |
| Grafo e identidade | `scheduler`, `planning`, `slice`, `routing-stage`, `routing-attempt`, `routing-history`, `routing-reentry`, `routing-chain`, `routing-origin` | Substituir buscas pelo último RED ou GREEN global por busca da instância. Distinguir ação documental, fase da fatia e revisão global. |
| Persistência | `store`, `routing-config`, `routing-transition`, `routing-recovery` | Verificar a base por formato e escopo. A guarda atual de `isSlice` por nome literal não pode desativar a proteção de uma fatia nomeada. Separar política imutável de estado da onda. |
| Execução | `execution-identity`, `dispatch`, `routing-dispatch`, `routing-authority`, `routing-operation`, `routing-reconcile`, `adapters/paseo.mjs` | Resolver raiz e workspace por escopo, manter vínculo na recoleta, tratar resposta incerta e controlar abertura e encerramento apenas de recursos temporários próprios. |
| Integração | `proof`, `review`, `wave`, inventário de qualidade | Um integrador valida manifestos e diário nos dois modos. Prova do autor, prova TAP do núcleo e aceite da revisão são fatos distintos. Incluir autores de propostas sem escrita direta nas restrições de independência. |
| Observação | `summary`, `progress-projection`, balanço e recibos | Usar telemetria local deduplicada da execução, sem mudar o balanço anterior. Medir ocupação confirmada, repetição, saturação e qualidade. Projetar a causa do bloqueio e a próxima ação por escopo. |
| Distribuição | Manifesto, instalador, exemplos, guias e skills | Só atualizar comportamento publicado quando houver implementação comprovada. Não incluir perfil pessoal, arquivos operacionais nem planos de desenvolvimento na cópia portátil. |

### Fluxo de dados e consistência

1. Validar uma única captura de cada entrada. Calcular grafo e política sem I/O na função de decisão. A prévia não reserva nem grava. Na abertura persistir a decisão com base, referências e origens auditáveis. Revalidar fontes autorizativas antes de enviar.
2. O agendador escolhe ondas e ocupa vagas conforme o §19.5. O histórico pode alterar o início de uma execução nova. Não retroalimentar a mesma abertura com medições parciais. A coleta concorrente não pode aplicar duas vezes a mesma transição.
3. No modo comum, autores produzem dados fora do produto, sem cópia executável. Um integrador aplica e prova cada fatia. Em worktrees, aplicar deltas conferidos na candidata e publicar o resultado aprovado apenas no final. Uma base diferente interrompe a operação. Não tentar uma mescla de texto automática.
4. Separar recuperação da tentativa de recuperação de arquivos. A primeira consulta o vínculo original. A segunda confere diário, hashes e versão efetivamente encontrada. Nenhum caminho de recuperação cria reserva por conta própria.
5. Uma falha de qualidade impede promoção. A promoção concluída não dispensa revalidar o conteúdo ao consultar uma entrega histórica. Preservar o material exclusivo até confirmar seu destino.

### Q133 A · causas e fronteiras da correção

Após `v011-q132-b`, o responsável escolheu A para a política 3. O [§19.9](contracts/interface-contract.md#v011-transitions) concentra as transições. A correção deve alcançar produtores, persistência e consumidores da mesma decisão. Os nomes abaixo são módulos de `core/`, salvo a CLI.

| Ponto de falha observado | Mudança planejada e alternativa descartada |
|---|---|
| `factory-dispatch.collect` pode retornar o ativo antigo sem observação e só ativar ao receber o primeiro ID. | Classificar a observação antes de projetar o recibo. Aplicar CAS mesmo com ID já conhecido quando a situação muda. Conferir `factory-state`, ocupação em `factory-scheduler`, picos e reconciliação em `factory-wave`. Não transformar perda de contato em autorização para repetir. |
| `factory-wave.settle` recusa antes de gravar o bloqueio. A validação tardia em `sharedBatch` e `factory-journal.stage` pode perder a atribuição da falha. | Conservar a identificação da proposta da coleta até a conferência do lote. Persistir a recusa antes de retornar, sem aplicar o restante. Fazer `view`, `request`, prova e contadores consumirem o mesmo predecessor. Não descartar a onda nem insistir no terminal recusado. |
| `factory-cli.collectOperation` reduz falhas da barreira final a conflito ou conserva apenas o erro anterior. | Preservar a classificação tipada do store em leituras, CAS e `routing-absence.confirmRouting`. Conferir o recibo da tentativa publicada e levar o diagnóstico complementar até `bin/factory.mjs` fora do JSON, como em `routing-operation`. Não autenticar por texto. |
| `factory-journal.takeOver` escreve diretamente o novo dono quando só resta a pendência. | Separar preparação durável de aquisição efetiva. Vincular a transferência à pendência e à geração sob exclusão, mantendo evidência suficiente para reconhecer resíduo próprio após queda. Preservar a escrita real coberta pelo controle de ENOSPC. Um prefixo do registro não comprova propriedade. |
| A remoção do marcador dentro de `takeover` pode deixar uma reivindicação vazia no caminho ativo. | Retirar a unidade comprovada inteira antes da limpeza. Revalidar o vencedor, o diário e as cópias sob a mesma exclusão de raiz usada na abertura. Jamais expirar por tempo. |
| `factory-dispatch.terminalInventory` exige que a saída antiga ainda ocupe a fonte. | Conferir a sucessão documentada em `factory-journal` contra grafo, manifestos e inventário. Em `factory-worktree`, distinguir árvore da fatia de candidata integrada. Exigir igualdade direta impediria a sucessão válida. Aceitar só o último hash ocultaria substituições. Conferir separadamente `factory-proof`, revisão, validação e promoção. |

#### Rodada corretiva 2/2 após `v011-q133-a`

O responsável manteve a alternativa A. O [recorte de aceite](spec.md#v011-q133-r2-spec) e a [sequência desta rodada](tasks.md#v011-q133-r2) limitam o delta. A tabela anterior registra o diagnóstico original. Nesta rodada, reutilizar os mecanismos abaixo e manter a regra na [matriz do §19.9](contracts/interface-contract.md#v011-transitions).

| Fronteira | Dependências e decisão de desenho | Risco da alternativa |
|---|---|---|
| Observação → checkpoint | Em `factory-dispatch.collect`, reutilizar classificação de `routing-observation`, vínculos de `execution-identity` e decisão de `routing-transition` com as guardas da política 3. Separar a evidência imutável do candidato de cada geração. Revalidar a tentativa em `factory-journal.exclusive` e no CAS sem perder a exclusividade. Manter o tratamento do digest e do estado nativo da política 3. | Repetir consultas pode mudar a evidência. Salvar o objeto antigo perde mudanças do vencedor. |
| Checkpoint → consumidores | Validar a prova aberta em `factory-state`. Compartilhar a transição entre `collect` e `factory-wave.resume`. Conferir `factory-scheduler`, `factory-optimization`, `wave status`, `summary` e `progress-projection` contra a geração confirmada, distinguindo vaga reservada, pico medido e saturação deduplicada. | Gravar prova só no terminal perde a identidade anterior. Usar `active` como prova conta uma sessão sem confirmação. |
| Admissão → recibo | Preservar a origem da falha de leitura sob exclusão até `factory-cli.collectOperation`. Separar a releitura de decisão da confirmação do recibo em `confirmRouting` e manter os canais de `bin/factory.mjs`. | Uma leitura posterior bem-sucedida pode ocultar `EIO` ou atribuir à chamada um terminal alheio. |
| Diário → entrega | Em `factory-journal`, reusar `verifyApplied`, `verifySuccession` e as evidências de `rollback`. Distinguir lotes, prefixos restaurados e vencedores de cada onda. Usar a conferência comum em `terminalInventory` e nas barreiras de `factory-wave.promote`, inclusive recuperação. Confrontar `approval`, `view` e `resume` com a entrega que confirmam. Separar raízes e limpeza de `factory-worktree`. | Olhar só a última linha por caminho esconde a perda do efeito de A. Exigir apenas linhas `COMMITTED` rejeita a restauração lícita de B. |
| Transferência → limpeza | Em `takeOver` e `retire`, conservar o registro de propriedade até verificar os resíduos na área retirada. Respeitar a ordem de sincronização e os vínculos entre nomes do mesmo arquivo. | Descartar primeiro o marcador perde a evidência. Limpeza por nome pode atingir o sucessor. |

<a id="v011-threat-model"></a>

### Modelo de ameaças (threat-model) · antes de RED

**Ativos e confiança.** Proteger produto e trabalho de terceiros, histórico, propostas, cópias, controle exclusivo, identidade, vagas, orçamento e autorização de entrega. O núcleo decide com base no plano congelado e no checkpoint validado. Respostas do adaptador cruzam a fronteira de autoridade e correlação. Dados de autores cruzam a fronteira de aplicação ao produto. Arquivos locais, registros de posse e candidatas podem mudar entre leitura e efeito. CLI e projeções só comunicam fatos confirmados e códigos públicos.

**Vetores no escopo.** Simular perda ou contradição de sessão, erro forjado ou simultâneo à falha de confirmação, disputa de geração, adulteração de manifesto e conteúdo, troca de arquivo com bytes iguais, lacuna ou inversão de efeitos, queda, disco cheio e retomadas concorrentes. Verificar as barreiras da matriz antes de gravar, reenviar ou promover. Preservar a última evidência íntegra quando faltar confirmação.

**Fronteiras adicionais da rodada 2/2.** Uma resposta positiva de identidade pode coexistir com atividade desconhecida. Uma observação vinculada não autoriza escrever sobre uma geração posterior. Tratar como entradas concorrentes a publicação entre leituras, a perda do CAS e a troca de identidade entre retirada e limpeza. Exercitar falha transitória sob exclusão seguida de leitura íntegra. Entre aprovação, promoção e confirmação, considerar troca de `.data`, omissão de elo e falsa restauração mesmo com a ponta intacta. As provas da rodada devem demonstrar preservação da reserva, da revisão vencedora e do material alheio, além de bloquear a entrega sem cadeia íntegra.

**Limites e riscos residuais.** Não exigir isolamento, privilégios, ACL especial ou Git em `shared`. Permanecem os limites do §19.1 e §19.7 quanto a adulteração coerente pelo mesmo usuário, perda física e atomicidade entre arquivos. Sem rede, registros privados, instalação, publicação ou mudança do perfil, da 0.10.0, do Git do projeto ou do Progress nesta rodada. O piloto real pertence à coordenação em T13.

### Riscos e decisões rejeitadas

Risco alto de implementação por envolver roteamento, gravações no produto, concorrência e mudanças persistidas. Ativos protegidos incluem o trabalho preexistente, o índice Git, as propostas, a autorização do operador, orçamento e evidências. O plano, o repositório, as respostas externas e as medições são entradas a conferir. Um digest verifica consistência, não autentica uma pessoa nem impede processos com a mesma identidade de escrever.

| Falha ou alternativa | Decisão de desenho e prova exigida |
|---|---|
| Dois autores editam a pasta comum e um escreve no arquivo do outro | Não descontar a união das escritas. Conferir inventário, autoria, manifesto, revisão e caminho. Injetar escrita direta e troca de conteúdo. |
| Trabalho local omitido ao criar árvore a partir de HEAD | Modo Git explícito. Conferir original limpo, arquivos novos, dependências e reprodução dos predecessores. Recusar preparação ambígua antes do envio afetado. |
| Queda, disco cheio ou processo concorrente entre cópia e publicação | Diário exclusivo e verificável, sem substituição silenciosa. Injetar falha antes e após efeitos. Retomar duas vezes. Confirmar bloqueio com preservação diante de divergência. |
| Perfil adulterado, caminhos redirecionados ou workspace trocado | Leitura estável e comparação canônica, vínculos completos, revogação material e contenção de dados nas saídas. Sem requisito de UID, ACL ou ambiente separado. |
| Feedback histórico enviesado | Não comparar dezenas de grupos vazios nem escolher outro modelo. Usar apenas ondas observadas e limitar o ganho. Provar retorno à base, ausência de amostra e redução operacional. |
| Mistura de formatos e dados históricos | Exercitar leitores antigos e novos com registros intactos e perturbados. Preservar revisão e invólucro. Não inferir versão por presença do arquivo novo. |

### Transição e autorização

A migração é manual e comparativa. Preservar a distribuição e o cadastro anteriores. Reproduzir o mapa, conjuntos permitidos, pisos e tetos. Usar `shared` e observação como ponto de partida. Simular os perfis aplicáveis antes de adotar o novo plano. Durante coexistência, revogações devem alcançar os cadastros ainda em uso. Na reversão, apenas novos trabalhos podem voltar ao formato anterior. Reconciliar trabalhos iniciados com uma versão capaz de ler sua política. Não apagar reservas, cópias ou workspaces pendentes.

**Recuperação em Q133 A.** Sem conversão de esquema ou reconstrução presumida de elos ausentes. Ao interromper a adoção, suspender novos envios e consultar o estado com leitor compatível. Conservar intenção, pendência, área de transferência, versões e provas. Reconciliar pelo diário da própria execução antes de continuar. Se o vínculo for ambíguo, manter o bloqueio e encaminhar a evidência para decisão do responsável.

**Autorização de Q133 A à época.** O responsável autorizou o desenvolvimento local de Q133 A. Antes de liberar RED, os leitores independentes de requisitos e arquitetura devem confrontar o delta, consumidores, modelo de ameaças, exemplos e [provas planejadas para a rodada 2/2](tasks.md#v011-q133-r2) com o contrato. Resolver lacunas materiais e registrar os pareceres. Este rascunho não aprova nem inicia a execução. A liberação futura exige todos os aceites, suíte completa, controles de qualidade e evidências de operação real em ambiente autorizado.

<a id="v011-q134-plan"></a>

### Q134 A · replanejamento após `v011-q133-b` · rodada 1/2

Decisão do responsável e revisão na [história funcional](spec.md#v011-q134-spec). Manter no núcleo a [regra única de continuidade](contracts/interface-contract.md#v011-q134-contract). Derivar em memória o que precisa ser comprovado. Um segundo diário, um serviço de reconciliação ou exceções por cenário criariam versões concorrentes da mesma decisão.

| Dependência observada | Mudança planejada e consumidores |
|---|---|
| `factory-journal.verifySuccession` começa na revisão preparada, exclui o lote de `draft` e percorre linhas sobreviventes. | Partir da base inicial e dos fatos de `factory-wave.finalizeGlobals`, `completeShared` e `integrate`. Confrontar os efeitos esperados com o diário, inclusive restaurações. Reusar a conferência em `factory-dispatch.terminalInventory` inclusive no caminho direto e em `factory-wave.approval`, `promote` e recuperação, antes e depois de aplicar. |
| A busca da edição local exige diagnóstico no predecessor imediato. A verificação por arquivo usa o último escritor para decidir também a autorização da correção. | Separar a sequência validada por `factory-state`, `routing-absence`, `request` e `retryAbsent` da reconstrução por raiz e arquivo. Confrontar ambas com aceite RED, provas de fase, onda e revalidação das consumidoras. Na reconfirmação, conferir a retirada por `factory-worktree.cleanup` e o destino preservado. |
| `factory-dispatch.decideCollection` reaproveita o início de atividade após refutação. | Tratar a validade do intervalo junto com a prova no CAS de `collect` e na retomada. Conferir `observedPeak`, `confirmedPeak`, agendamento e fechamento da onda até `metrics`, `history` e `recommendCapacity` em `factory-optimization`. Comparar prévia e abertura, reserva e projeções. |

**Complemento ao [modelo de ameaças](#v011-threat-model) antes de RED.** Proteger autorização de entrega, edições, identidades, provas e capacidade histórica. Manifestos de autores, observações do adaptador e arquivos mutáveis cruzam a fronteira do núcleo. Um checkpoint legível ou recibo positivo isolado não garante completude. Exercitar supressão integral de lote, troca de cópia com bytes iguais, inversão de efeitos, ausência forjada, correção sem vínculo, revalidação obsoleta, retirada indevida, publicação concorrente e união de intervalos refutados. Permanecem as exclusões e riscos residuais do modelo, inclusive adulteração coerente pelo mesmo usuário e perda física.

**Compatibilidade e recuperação.** Sem migração, nova interface, esquema ou mudança das políticas anteriores. Em divergência, suspender o efeito, preservar versões, diário e recibos e retomar no leitor compatível conforme §19.7. Nunca preencher lacunas pela versão final. Manter os limites de operação local do modelo. Requisitos e arquitetura ainda devem conferir a prontidão conforme a [sequência Q134 A](tasks.md#v011-q134).

<a id="v011-q134-r2-plan"></a>

### Q134 A · continuidade durante a execução · rodada 2/2

Na [revisão da rodada](spec.md#v011-q134-r2-spec), `factory-wave.verifyPrefix` reduz a conferência durante a onda e `resume` pode recuperar arquivos antes dela. Ampliar a reconstrução em memória de `factory-journal.verifySuccession` segundo o [§19.9](contracts/interface-contract.md#v011-q134-r2-contract). Conferir a sequência global antes de separar raízes. Filtrar linhas cedo oculta inversões e alinhar filas por posição mistura correções independentes.

Reusar a conferência em preparação, `completeShared`, `recoverFiles`, integração, provas, recoleta, aprovação e promoção. Coordenar `request`, `factory-worktree.synchronize` e `factory-dispatch.reserve` para que o vínculo seja recuperável antes de qualquer efeito, inclusive se `finishBatch` persistir antes da consulta ao catálogo. Usar o checkpoint e diário existentes. Sem outro motor, serviço, diário, migração ou mudança de interfaces, esquema ou políticas legadas.

**Complemento ao [modelo de ameaças](#v011-threat-model).** Proteger também edições parciais, cópias sincronizadas e saldo. Entre checkpoint, disco e resposta do catálogo, considerar supressão de lote em onda aberta, preparação órfã, transferência antecipada e troca de identidade com bytes iguais. Em dúvida preservar origens e evidências, suspender efeitos e reconciliar pelo §19.7 com leitor compatível. Mantêm-se as exclusões do modelo e a operação com permissões comuns. [Prontidão e provas](tasks.md#v011-q134-r2).

<a id="v011-q135-plan"></a>

### Q135 A · continuidade entre gerações · rodada 1/2

Na [base da decisão](spec.md#v011-q135-spec), `store.checkTransition` protege vínculos de tentativas, mas a reconstrução do diário em `factory-journal.verifySuccession` vê apenas as linhas sobreviventes. Aplicar a [regra comum do §19.9](contracts/interface-contract.md#v011-q135-contract) em duas etapas.

1. Na passagem já feita por `store` para `save`, `read` e `confirm`, derivar em memória a evidência de transição entre gerações. Comparar o candidato serializado ao pai confirmado e conferir a cadeia publicada em `verifyChain`. Associar o resultado ao prefixo exato já verificado, inclusive divergências. Reconstruir após reinício ou descarte do cache. Não guardar objetos mutáveis do chamador nem iniciar outra leitura da cadeia por arquivo.
2. Em `factory-journal`, combinar essa evidência com a transição em curso sob exclusão e as provas físicas de `verifyPrefix` e `verifySuccession`. Em `sharedPhase` usar o fechamento comprovado para delimitar participantes. Em `factory-wave`, alinhar `completeShared`, `recoverFiles`, `request`, `resume`, `approval` e `promote`. Antes de recuperar a sincronização corretiva, reutilizar as guardas de contexto e `routing-authority.verifyRoutingIdentity` do pedido, além da conferência física de `factory-worktree`. Reconferir geração e vínculo após a consulta. Manter coerentes reserva e recoleta em `factory-dispatch`, validação de estado, CLI e projeções.

Agrupar por digest mistura correções. Examinar só o destino oculta reversões. Recusar toda divergência em `run.save` inviabiliza a inspeção de históricos legíveis. Evitar exceções por cenário, segundo diário ou serviço novo.

**Modelo de ameaças (threat-model) antes de RED.** Complementa o [modelo comum](#v011-threat-model). Proteger edições, cópias, identidades, pendências, intenções e recibo nas fronteiras entre gerações persistidas e cache, entre núcleo e disco e entre adaptador e árvore. Considerar fusão de lotes após reversão, supressão ou permuta de lote inteiro, regressão de estado, cache defasado, queda parcial, troca do workspace com Git intacto e perda de autoridade durante a consulta. Os [controles focais](tasks.md#v011-q135) devem mostrar o efeito único legítimo e a preservação na recusa. Permanecem fora da garantia reescrita coerente de toda a evidência pelo mesmo usuário, falha física e atomicidade entre arquivos.

**Compatibilidade e recuperação.** Sem migração, conversão de registros ou alteração de esquema, contrato público, políticas legadas, perfil ou instalação 0.10.0. Na dúvida, suspender efeitos e conservar versões e pendências. Retomar com leitor compatível após reconciliação conforme §19.7. Sem evidência suficiente, manter bloqueio e encaminhar ao responsável.

<a id="v011-q135-r2-plan"></a>

### Q135 A · guardas de processamento e despacho · rodada 2/2

Para os [dois P1](spec.md#v011-q135-r2-spec), aplicar o [§19.9](contracts/interface-contract.md#v011-q135-r2-contract) nas fronteiras existentes.

- **Processamento.** Em `factory-state.verifyJournalStep`, conferir a transição da tentativa mesmo sem lote aberto. Reusar a passagem de `store.journalEvidence` pela cadeia e a conferência de `factory-journal` na gravação operacional, hoje condicionada à pendência de arquivo. Fazer `verifyParticipants`, `verifyAdvance`, `sharedPhase` e os consumidores de `verifyPrefix` usarem a mesma evidência. Em `factory-wave`, conferir antes de filtrar propostas, preparar, recuperar ou fechar o lote. Conferir também coleta, reserva, aceite e entrega. Filtrar pela ponta perde transições intermediárias.
- **Despacho.** Em `factory-dispatch.reserve`, reutilizar a conferência de origem de `factory-wave.authorizeSync` e a consulta de `routing-authority.verifyRoutingIdentity` com `uniqueRoot` nas duas barreiras da correção. Derivar o vínculo pelos predecessores mesmo após criar a intenção ou confirmar ausência. Após a reserva, conferir a intenção vigente em vez de exigir que a fatia continue em `stale`. A consulta feita na sincronização pode já estar desatualizada.

**Modelo de ameaças (threat-model) antes de RED.** Proteger propostas, arquivos, provas, saldo e sessões. Entre checkpoint, cache e disco, considerar marcador ou diagnóstico fabricado, conteúdo trocado e omissão de participante durante o lote. Entre núcleo e Paseo, considerar ID ou raiz duplicados e mudança de autoridade durante a consulta ou entre reserva e envio. Os [controles](tasks.md#v011-q135-r2) verificam preservação e recuperação. Mantêm-se os [limites comuns](#v011-threat-model), inclusive perda física e reescrita coerente de toda a evidência pelo mesmo usuário. As consultas não são atômicas com o envio.

Sem novo motor, serviço, diário ou migração. Preservar formato e interfaces. Em dúvida, conservar o prefixo e reconciliar conforme §19.7 com leitor compatível ou restabelecer o vínculo original antes de prosseguir.

<a id="v011-q136-plan"></a>

### Q136 A · autorização por operação · rodada 1/2

Na [base da rodada](spec.md#v011-q136-spec), concentrar as decisões do [§19.9](contracts/interface-contract.md#v011-q136-contract) nas fronteiras que já controlam os efeitos. Uma verificação exclusiva de `resume` ou `request` deixaria outras entradas descobertas.

| Operação | Dependências e consumidores a conferir |
|---|---|
| Produzir e consumir diagnóstico | Confrontar `proof.prove`, `factory-proof.testSlice/recordFailure`, `factory-dispatch.terminalFacts/decideCollection` e `factory-wave.blockProposal/proveApplied`. Hoje `factory-state.validateState` confere o digest sem garantir o domínio do código. Reusar a comparação de gerações de `verifyJournalStep` em `store.journalEvidence` e na gravação operacional de `factory-journal.exclusive`. Validar a transição proposta e a história sem nova leitura da cadeia por arquivo. |
| Desfazer ou avançar | Em `factory-journal`, aplicar a mesma decisão em `verifyPrefix`, `verifySuccession` e antes de qualquer efeito de `rollback`. Cobrir tanto a chamada imediata quanto `recoverFiles → completeShared`, que pode desfazer antes de outra prova. Distinguir `promote` e recuperação da transferência ao destino. Conferir também coleta, processamento de lote, aceite, reentrada, reserva, integração, aprovação e reconfirmação. |
| Sincronizar, reservar e enviar | Em `factory-dispatch`, condicionar o vínculo à árvore da reabertura em curso. Hoje o filtro por `firstPhase` e `reentryId` em `reserve` deixa de cobrir GREEN após RED. Separar em `authorizeCorrection` a primeira entrada da conferência contínua usada no preparo, em `factory-worktree.synchronize`, na recuperação e nas duas guardas de `reserve`. Reusar `routing-authority.verifyRoutingIdentity` com `uniqueRoot` e o adaptador Paseo existente. Conferir `next`, `request`, `retryAbsent`, aceite RED, limites do agendador e fechamento da reabertura na integração. |

**Modelo de ameaças (threat-model) antes de RED.** Proteger arquivos, provas, recibos, origem da correção, saldo e sessões. Entre checkpoint, cache e disco, considerar diagnóstico impossível com digest recalculado, troca de origem, queda no desfazimento e reversão parcial. Entre núcleo, árvore e adaptador, considerar mudança de fase ou predecessor, ID ou raiz duplicados, troca transitória de autoridade, contexto ou geração durante a consulta e resposta perdida após envio. As consultas não são atômicas com o envio. Mantêm-se os [riscos residuais](#v011-threat-model) de adulteração coerente de toda a evidência pelo mesmo usuário, perda física e falta de atomicidade entre arquivos.

**Compatibilidade e recuperação.** Sem serviço, diário, comando, mudança de esquema ou migração. Preservar interfaces, políticas anteriores, instalação 0.10.0 e operação sem isolamento ou permissões especiais. Suspender o efeito em dúvida, conservar a evidência e reconciliar na origem com leitor compatível conforme §19.7. Recuperado o vínculo, consultar a tentativa antes de prosseguir. [Prontidão e matriz focal](tasks.md#v011-q136).

<a id="v011-q136-r2-plan"></a>

### Q136 A · consumidores e modelo de ameaças (threat-model) · rodada 2/2

Antes de RED, cruzar a [história](spec.md#v011-q136-r2-spec) com a [matriz normativa](contracts/interface-contract.md#v011-q136-r2-contract) e as [provas 1–6](tasks.md#v011-q136-r2). Proteger saldo, sessões, vagas, arquivos, cópias, primeiro resultado e autoridade de aprovação. Separar no núcleo a autorização de um efeito da gravação de um fato vinculado. Validar só na CLI deixaria chamadas internas descobertas. Recusar toda gravação diante de um prefixo divergente ocultaria a refutação.

| Caso e fronteira de confiança | Vetor e ponto de controle |
|---|---|
| 1 · adaptador → gerações → despacho | Apagar a invocação entre versões. Cruzar a história de cada intenção em `store.journalEvidence` e `factory-state.verifyJournalStep` com `routing-absence`, inclusive nas etapas globais e ausências intermediárias. |
| 2 · resposta → diagnóstico → correção | Recalcular digests de um resultado impossível. Compartilhar a semântica de `factory-dispatch.response` e `terminalFacts` com a guarda de consumo, inclusive pareceres, validação, `retryReason` e preparação de árvore. Evitar um segundo parser. |
| 3 · store → emissor → adaptador | Confundir geração visível com durável ou perder o CAS. Em `factory-journal.exclusive`, distinguir a releitura de `ctx.confirm` da barreira `confirmRouting` sobre o run real. Conferir coleta, desistência, `factory-wave.retryAbsent` e as duas guardas de `reserve`. |
| 4 · processo de prova → disco → diário | Trocar a base durante o TAP. Reunir `verifySliceBase` e `verifyPrefix` nas barreiras de `rollback`, inclusive nas vias de `recoverFiles`, `completeShared` e `promote`. |
| 5 · sessão → coleta → histórico divergente | Suprimir conflito ou aproveitar sua gravação para alterar outro fato. Em `decideCollection`, `refute` e `exclusive.save`, comparar a mudança inteira com a geração vigente. Conferir o recibo em `factory-cli.collectOperation`. |
| 6 · refutação → sessão ativa → agendador | Reter a vaga ou reabilitar o dependente. Cruzar `verifyProcessing`, coleta direta e por `resume`, `recordTerminal`, métricas, revisão, validação e promoção. |

**Migração e recuperação.** Manter §§15 e 19, leitores anteriores e instalação 0.10.0, sem conversão, mudança de esquema, nova CLI, serviço ou diário. Operar sem isolamento ou permissões especiais. Conservar a geração vencedora e reconciliar a tentativa ou a cópia original conforme §19.7 antes de retomar. Permanecem os [limites comuns](#v011-threat-model), inclusive perda física, reescrita coerente de toda a evidência pelo mesmo usuário e falta de atomicidade entre arquivos ou entre consulta e envio.

<a id="v011-q137-plan"></a>

### Q137 A · fronteiras de falha e modelo de ameaças (threat-model) · rodada 1/2

Antes de RED, confrontar a [decisão do responsável](spec.md#v011-q137-spec), o [§19.9](contracts/interface-contract.md#v011-q137-contract) e a [matriz focal](tasks.md#v011-q137). Conservar a arquitetura local. Classificar cada falha onde sua origem ainda é conhecida. A CLI sozinha já perdeu essa informação e um tratamento genérico em `exclusive` alteraria também a coleta e o integrador.

| Ativo e fronteira de confiança | Vetor, controle e consumidores |
|---|---|
| 3 · geração, débito e correlação entre emissor, disco e adaptador | Em `factory-dispatch.reserve` e seu `publish`, distinguir as guardas e a posse em `factory-journal.exclusive/save` da publicação por `store.save`. Considerar disputa, erro de E/S e perda de resposta em ambos os lados de `rename`. A releitura observa a geração visível. A barreira `ctx.durable` usa `confirmRouting` e `run.confirm` para conferir durabilidade. Verificar os consumidores de ausência, o retorno de `start` e os recibos de `factory-cli`. Refazer a reserva sobre outra geração poderia consumir saldo outra vez. |
| 4 · cópias, produto e diário entre processo de prova e retomada sob posse | Uma cópia pode sumir durante o TAP e continuar ausente quando `exclusive` chama `verifySliceBase`, antes de `verifyPrefix`. Interpretar a falta conforme a pendência de arquivo da geração conferida. Preservar as barreiras de posse, identidade e prefixo em `recoverFiles`, reversão e transferência de `promote`. Corrigir só a reversão deixaria a próxima entrada descoberta. |
| 6 · provas, vagas e encerramento entre adaptador, coleta e agendador | Em `factory-wave.resume` e no ramo sem mudança de `factory-dispatch.collect`, distinguir a observação repetida de uma autorização para consumir o prefixo refutado. Manter `decideCollection`, reconferência da geração e prioridade de contradições. Conferir `view`, `closeIfTerminal`, `recordTerminal` e bloqueio de aceite e promoção. Ignorar exceções no laço esconderia falhas reais. |

**Migração e recuperação.** Sem conversão, novo diário, dependência, comando ou mudança de esquema. Preservar versões legadas e a instalação 0.10.0. Sob permissões comuns e sem isolamento, suspender o efeito duvidoso, preservar arquivos e geração, reconciliar na origem conforme §19.7 e seguir o [guia](docs/propostas/guia-0.11.0.md#v011-q137-guide). Se a evidência continuar insuficiente, manter a pendência. Permanecem os [limites comuns](#v011-threat-model), inclusive perda física, reescrita coerente de toda a evidência pelo mesmo usuário e ausência de atomicidade entre disco e adaptador. A rodada exclui incorporar ou publicar a candidata por iniciativa dos autores.

## Arquitetura das correções da 0.11.1

Manter os consumidores e corrigir os pontos de origem. A mudança de evento evita trabalho duplicado sem relaxar a verificação de autenticidade de Ship e Bootstrap. O filtro local da retrospectiva examina a proposta antes de gerar conteúdo público. O Ship legado consulta o estado estruturado do mesmo PR e informa o resultado sem interferir na F6. Para instalação e guias, basta exercitar a distribuição existente. Reutilizar os dublês e a instalação da suíte limita o custo e evita dependências novas.

### Fronteiras e ameaças da 0.11.1

- Proteger a prova de CI. Evento, rótulo, SHA, check e emissor são entradas externas. Conferir origem, vínculo e unicidade. Duplicidade, cancelamento ou prova em revisão anterior impedem aceitar o PR.
- Proteger a proposta privada e as credenciais. Ação e critério são entradas não confiáveis. Reter os padrões especificados antes de truncar ou consultar o GitHub. O filtro cobre formatos conhecidos e a aprovação humana continua obrigatória. Usar só exemplos sintéticos.
- Proteger a decisão de integração. A saída do processo e o erro remoto podem ser incompletos ou conter segredos. Confirmar identidade e estado por campos estruturados. Em dúvida conservar o vínculo e conferir antes de outra ação.
- Proteger os arquivos do usuário e o retorno à versão anterior. Comparar conteúdo com a origem aprovada e testar em destino descartável com conta comum. Preservar a versão instalada até verificar o pacote publicado. Repor os apontamentos anteriores se a troca local falhar.

Sem mudança de esquema, permissões especiais, isolamento obrigatório, migração automática ou serviço novo. Os projetos adotantes com CI já copiado atualizam os eventos manualmente. Na retomada conferir a revisão, os efeitos remotos e as evidências antes de repetir qualquer operação.

## Retrospectiva · fechamento e duplicidades

Na validação portátil o retorno de sucesso não informa que há recomendações. Na CLI a preparação depende de uma segunda ação do coordenador. O publicador reconcilia intenções já gravadas por marcador, mas não detecta título preexistente de outra demanda. Evoluir os pontos de retorno e a verificação de criação existentes. Evitar novo armazenamento ou serviço. O custo adicional da publicação é de até duas leituras paginadas dentro do orçamento vigente.

Duas fatias com escritas disjuntas seguem após os pareceres documentais. A primeira adapta a validação portátil, a CLI e as instruções de encerramento. A segunda adapta o publicador e a listagem no GitHub. Integrar e verificar em conjunto com os testes anteriores, revisão técnica e de requisitos independentes e validação dos dez controles.

Modelo de ameaças. Proteger os dados da análise, a identidade do projeto, o consentimento e os recibos. Não copiar evidências, segredos ou texto retido para prévias. Nenhum acesso remoto na validação ou no preparo. Antes de qualquer busca remota no publicador, verificar canal, autorização de leitura e destino. Resultados remotos podem ser incompletos ou mudar entre leituras. Falha de consulta bloqueia criação. Preservar a recusa, a reserva exclusiva e a reconciliação existentes. Comparação de títulos não detecta paráfrases nem elimina a corrida externa entre leitura final e criação. Nenhuma garantia de isolamento. Retorno ao leitor anterior sem migração de registro.

### Integração da 0.11.2

Para a 0.11.2, o §21 do contrato substitui as orientações anteriores sobre preparo manual e ordem das consultas de publicação. As duas fatias RT anteriores são a base desta correção. Reutilizar a evidência das partes inalteradas e rever o conjunto final. O Ship legado já reconhece os dois estados da #56. Ampliar a matriz de testes sem mudar o fluxo de integração. A preparação local já cabia aos responsáveis TDD e Ship. A resposta opcional followUp dispensa uma segunda ação manual no caminho integrado e conserva decisão, prova, destinatário, recibo e formato persistido.

Na fatia publicacao, o adaptador interpreta Link. O núcleo controla paginação, normalização do título, vínculo da prévia e reserva. Conferir em conjunto porque as três causas compartilham a mesma prova. A página remota não escolhe a origem da próxima requisição. Após a busca, a proposta local pode ter mudado enquanto o operador aguardava. Revalidar antes da reserva e manter os limites de rede. Outra publicação externa ainda pode ocorrer após a última busca. Sem alteração de cadastro, credenciais, dependências ou registro. Em retorno, conservar as intenções para reconciliação pelo leitor compatível e retomar o preparo manual na versão anterior.

## 0.12.0 · Uma decisão por geração confirmada

A Revisão 3 reúne #57, #58 e #59 na mesma candidata local de risco alto. O [contrato](contracts/interface-contract.md) §22 fixa as interfaces antes dos consumidores. Usar módulos nativos do Node, o [ambiente do usuário](docs/arquitetura.md#funcionamento-no-ambiente-do-usuário), diretório compartilhado por padrão e worktree opcional. Dispensar isolamento, privilégios especiais, dependências novas, serviço residente, banco adicional, telemetria e extensão do Paseo.

A CLI valida entrada, traduz a saída e trata cancelamento. O condutor lê uma geração, reconcilia a pendência permitida, consulta o diagnóstico e `view`, pede um passo autorizado e relê. A onda já seleciona vagas e recursos. Um segundo agendador poderia tomar decisões incompatíveis na mesma geração. O núcleo mantém a escrita exclusiva e o diário. Liberar a exclusão nas esperas e antes da projeção externa.

A primeira etapa separa estado, diagnóstico puro e cálculo do relatório com dados controlados. Depois, recuperação integra classificação e provas à onda enquanto painel consome a leitura confirmada. Condução integra ambos antes de distribuição. A [matriz](tasks.md) ordena os pontos de escrita comuns. A cadeia validada fornece os fatos operacionais. Reusar a leitura confirmada e detalhar o histórico sob demanda para evitar varreduras adicionais a cada consulta. A projeção nunca cria geração. Manter o índice seletivo de capacidade independente da medição operacional.

### Fronteira de ameaças da 0.12.0

São ativos protegidos os originais, propostas, provas, decisões, identidade das sessões, vagas, orçamento e revisão entregue. O operador controla o cadastro e a autorização. Plano, arquivos mutáveis, resultados externos e texto do painel atravessam fronteiras de confiança. O núcleo valida cada origem antes de usar o dado. A revisão de requisitos e a de arquitetura devem examinar as ameaças antes de liberar RED.

| Fronteira e ameaça | Controle e prova exigida |
|---|---|
| Plano e cadastro → motor. Ampliação de autonomia, autorização revogada ou identidade trocada | Leitura estrita, política congelada, restrição viva antes do efeito, inclusive após espera. T03 e T04 vetam sem apagar intenção |
| Processos e disco → diário. Disputa, abandono aparente, geração antiga adulterada, troca de caminho ou edição interveniente | Conferir raiz, proprietário, cadeia, escopo, inventário e prefixo sob exclusão. Reverter só bytes conhecidos. T02, T10 e T11 preservam versões e bloqueiam avanço indevido |
| Paseo → tentativa. Resposta perdida, repetida ou conflitante e despacho duplicado | Correlacionar intenção durável e identidade, exigir ausência comprovada e respeitar saldo e tentativas. T04, T07 e T09 exercitam perda e retomada |
| TAP, propostas e pareceres → aceitação. Causa forjada, teste alterado, controle ou aprovação obsoleta | Preservar recorte privado limitado, conferir digest e origem, exigir aprovação independente e renovar dependências e controles. T03, T06 e T08 recusam promoção indevida |
| Estado privado → CLI, F9 e Progress. Vazamento, argumentos manipulados, outro painel ou visão atrasada | Lista permitida, aliases, argumentos separados, vínculo confirmado, substituição serializada e tempo limitado. T08, T11 e T14 verificam marcador privado, destino divergente e erro |
| Relógios e observações → métricas. Duplicação, lacuna ou refutação | Corte confirmado, identidade de origem e união de intervalos. T11–T15 distinguem cobertura parcial, ensaio e ciclo real |

Permissões comuns pressupõem operador e máquina confiáveis. Um processo hostil com os mesmos direitos pode alterar o ambiente ou ler provas locais. A coordenação detecta inconsistências observáveis e não oferece contenção de código arbitrário. Uma resposta perdida pode deixar sessão externa ativa ou painel desatualizado. Preservar a reserva e reconstruir a visão confirmada. Publicação, implantação e ações externas do Ship ficam fora desta entrega.

**Controles adicionais da mesma revisão.** Na regra 2, o núcleo recebe o controle independente por via privada. `factory-state` e `store` conferem sua origem e reproduzem a classificação na cadeia. A coincidência de digests no próprio fato não prova a origem. `factory-recovery` resolve a evidência vigente para a onda e a pausa. O relatório considera a evidência da decisão à época e eventuais refutações até o corte. Nenhum desses consumidores divulga o controle.

Na regra 2, uma ausência comprovada pode coincidir com a retirada da prova global. Em `factory-wave`, usar `confirmedFailure` e o vínculo de `reopening` para reconferir a origem antes de repetir, aplicar ou integrar, sem impedir a coleta. Para evitar invalidar um aceite sem saldo para concluir a onda, `recoveryBudget` considera também as provas reprovadas vigentes das demais fatias. O pedido em `factory-wave` e a reserva em `factory-dispatch` usam o mesmo cálculo.

Duas invocações têm filas de memória distintas. Coordenar a publicação no adaptador por raiz canônica, demanda e destino, com permissões comuns em Windows e Linux. Validar caminhos e posse, liberar o recurso ao terminar mesmo em erro e permitir recuperação de abandono comprovado. Em dúvida ou demora, omitir a atualização com aviso. A coordenação é temporária, independente da trava do motor e sem cache persistente. O condutor contabiliza o tempo gasto em chamadas e disputas no prazo de incerteza, sem reconstruir o histórico detalhado a cada consulta.

### Compatibilidade e retorno

Conservar planos anteriores, cadastro sem o campo opcional, comandos manuais, diagnósticos, `summary`, F9, retrospectiva e Ship. Sem migração em massa. Usar cadastro compatível separado na convivência. Demonstrar que o leitor 0.11.2 recusa a regra 2 antes de produzir efeitos. Em regressão reduzir a autonomia para `manual`, suspender novos envios e reconciliar as intenções com leitor compatível. Preservar as duas distribuições, execuções, diário e provas. Retomar a configuração anterior apenas para demandas compatíveis. Concluir ou corrigir as da regra 2 em leitor 0.12.x compatível.

<a id="v013-plano"></a>

## 0.13.0 · Impactos e memória local

O [contrato, seção 23](contracts/interface-contract.md#v013-contrato) fixa o intercâmbio entre as seis fatias. As [provas](tasks.md#v013-provas) distinguem decisão de desenho, comportamento da candidata e qualificação da distribuição. Preservar a base funcional 0.12.0 e a documentação posterior da linha principal. Escopo de produto restrito a #60 e #61.

### Decisões de E0

1. O projeto não oferece prova automática de revogação entre sessões. O responsável verifica por canal independente a edição, identidade, finalidade, alcance e vigência a cada sessão. O coordenador transmite confirmação pontual fora dos arquivos do projeto. Sem prova, investigar diretamente dentro da autorização. A decisão de negócio válida pode ser reutilizada.
2. Distinguir troca de raiz e de arquivo por identidade física, como no ensaio em NTFS. Aproveitar lista e hashes da mesma guarda. Extrair conteúdo uma vez por fonte nessa verificação. Nova espera, efeito, consulta, edição, raiz ou revisão requer nova conferência. Conservar as guardas de inventário antes e depois de efeitos.
3. Usar leitura conservadora de ESM, sem avaliar módulos, carregar configuração do alvo, exigir pacote ou opção experimental. A leitura sintática independente confirmou o [exemplo do cadastro](spec.md#v013-impacto-memoria). Requisitos e arquitetura reconferem linhas, distâncias e lacunas antes da implementação. Se a amostra falhar, rever o leitor antes de avançar.
4. O ensaio de criação exclusiva com `wx`, interrupção antes da publicação e troca por `rename` com `syncDirectory` preservou a versão anterior e a estabilidade do inventário. Proteger a posse local do índice. O nome `.memory-v1` pode identificar uma demanda antiga. Recusar colisões sem tomar a trava do integrador nem reservar o nome retroativamente.
5. A amostra local de 512 fontes de 32 KiB atingiu 16 MiB. A segunda leitura com SHA levou 63 ms e 512 pares de identificador e hash ocuparam 48 531 bytes no JSON do ensaio. Passaram 511 e 512, recusou-se 513. São observações de viabilidade. Aplicar também os limites independentes do plano inteiro, contexto, relações, saída e prompt. Uma amostra de hashes não demonstra que todo grafo caiba.
6. O leitor original de estado aceita snapshot íntegro com campo extra e recusa regra 3. Manter entrada v2, snapshot v3, regras 1 e 2 e digest. O coordenador separa demandas por leitor e verifica versão e caminho do executável antes de responder, retomar, reenviar ou promover. A chamada direta antiga pode ignorar o vínculo. Na dúvida, parar.
7. No fluxo assistido o coordenador deriva as entradas do pedido, recorte permitido e fatos observáveis. Só leva ao responsável decisões materiais e autorizações necessárias. O cadastro de fontes é explícito. Preservar os originais e demonstrar a jornada sem edição manual de JSON.

### Arquitetura, consumidores e alternativas

`references` centraliza origem, seleção e leitura. `impact` cria o grafo transitório por pedido. `memory` mantém apenas o derivado documental reconstruível. As duas usam a mesma definição de referência. `impact-coverage` repete a análise, congela a prova mínima e confronta a candidata com a base. A CLI chama essas interfaces e conecta plano, despacho e pareceres sem criar outra autoridade de execução. Mudança em uma interface exige rever os consumidores e repetir as provas dependentes.

A inspeção manual continua útil para serviços e construções não resolvidas. Sozinha, não detecta automaticamente uma edição entre prévia e abertura. Um índice persistente de todo o código aumentaria retenção e custo de coerência. Preferir enumeração limitada, busca reversa com visitados e decisões estruturadas. Ordenar em separado, conservar arestas alternativas e um predecessor por componente. Evitar listar todas as rotas. Manter `shared` como padrão e `worktree` opcional, com permissões comuns do usuário.

<a id="v013-ameacas"></a>

### Fronteira de ameaças da 0.13.0 (threat-model)

Ativos protegidos incluem bytes privados, autorização do responsável, origem das decisões, revisão, saldo, integridade da execução e conteúdo distribuído. Entradas, fontes, índice e sugestões são dados não confiáveis. O coordenador controla a autorização de cada operação e de cada envio. O núcleo protege o plano aceito, o diário e as transições.

| Fronteira e ameaça | Prevenção, reação e limite | Prova |
|---|---|---|
| Alvo → leitor. Travessia, alias de caixa, link, junção ou troca entre verificação e uso | Validar o recorte antes de ler, fixar descritor, raiz e ancestrais, comparar identidades, tamanho, tempos e bytes. Descartar leitura ambígua. Nenhum privilégio especial ou garantia de isolamento contra processo malicioso da mesma conta. | T04, T08, T12 |
| Fonte → análise. Código disfarçado, texto instrutivo, segredo ou dado pessoal | Seleção positiva, revisão humana, rejeição conservadora e dados declarativos. Jamais executar o alvo, avaliar condições, importar configuração ou ampliar acesso. Não há detector universal de dados pessoais. | T01, T02, T05, T12 |
| Canal de decisão → memória. Manifesto antigo ainda íntegro, falso consentimento, colisão entre raízes, revogação ocultada | Confirmação independente por sessão e finalidade. Recalcular identidade e digest. Resolver conjunto e histórico antes do limite. Suspender a chave ou seguir sem índice. Persiste risco de confirmação humana incorreta. | T06–T10 |
| Escritor → armazenamento. Disputa, interrupção, corrupção ou colisão com run | Trava privada, publicação atômica e releitura. Preservar estado anterior, recusar posse duvidosa. Trava abandonada exige confirmar titularidade e ausência do escritor. Nunca roubar por tempo. | T10, T13 |
| Pedido → reserva. Falsificação de comprovante, edição concorrente, ampliação, repetição ou exaustão | Limitar antes de alocar, conferir novamente sob exclusão, vincular decisões antes de salvar ou reservar. Preservar vetos, orçamento e paradas. Gerar sucessor se necessário. | T02–T04, T14–T17 |
| Candidata → parecer. Árvore errada, prova vencida ou dependência omitida | Recalcular sobre o delta global, reter a origem, invalidar parecer vencido e exigir rastreabilidade na revisão exata. Nunca compensar lacuna com aprovação ou reenvio automático. | T11, T15 |
| Memória → operador, provedor e pacote. Divulgação por contexto, erro ou artefato | Tratar saída local e `status` integral como privados. Só conclusões autorizadas no alinhamento. Excluir textos, manifesto e consultas de estado, prompts, logs, progresso, F9 e pacote. Conferir lista positiva mesmo sem exclusões locais de versionamento ou backup. | T08, T12, T16, T17 |

### plan.documentation e retorno

- Atualizar especificação, plano, tarefas, contrato e [referência da CLI](docs/cli.md#v013-analise-local). Em distribuição, alinhar `README.md` e `README.en.md` sobre pedido, uso offline, permissões e limites. Atualizar `docs/catalogo.md` e `docs/arquitetura.md` para capacidades e confiança, `docs/installation.md` e `docs/recovery.md` para convivência e retorno, `docs/paseo.md`, `docs/execucao.md`, `alignment/SKILL.md` e `architecture/SKILL.md` para preparação, revisão e uso assistido.
- Aplicar a [política documental](docs/documentation-policy.md) na revisão entregue. Classificar cada caminho em `changes`, ligar alterações funcionais a critérios, provas e guias. Registrar motivo e evidência para `none`. Métricas, demonstração inicial, F9, política, modelo de PR e fluxo de releases preservam o uso porque o levantamento local não muda seus comandos, eventos ou decisões. Confirmar em T15–T17 e na regressão documental. Manter o histórico sob responsabilidade do fluxo de versão.
- Em falha do índice suspender só o reuso, verificar origens e reconstruir com autorização. Em regressão de versão suspender novos envios, reconciliar intenções e concluir ou suspender demandas mapeadas com distribuição compatível preservada. Restaurar apontamentos e arquivos gerenciados da instalação anterior somente para demandas compatíveis. Conferir versão, demonstração e retomada. Sem dupla operação, conversão de estado ou remoção de histórico.

## 0.13.0 · Progress automático no Paseo (#78)

A mudança de risco alto separa a autorização de observar da autorização de executar. A coordenação vincula um ticket à edição da demanda. O núcleo fornece a visão confirmada e o adaptador substitui apenas o detalhe. O [§24](contracts/interface-contract.md#progress-automatico) complementa o §22 sem mudar o diário, o plano, a política pessoal, o agendador ou as permissões. Usar o [ambiente do usuário](docs/arquitetura.md#funcionamento-no-ambiente-do-usuário) em Windows e Linux, inclusive em `shared`, com módulos nativos e permissões comuns. Sem serviço, isolamento obrigatório, banco, extensão, instalação adicional ou telemetria.

1. **painel** implementa o contrato em `core/progress-projection.mjs` e `adapters/progress.mjs`. Reutiliza o resumo, a guarda privada, a fila e a exclusão entre processos. Consome a visão de `factory-wave` e a estimativa de `factory-report`. Preserva o formato usado pela condução explícita e o publicador de `store`.
2. **conducao** integra o contrato após a primeira fatia. A instrução distribuída obtém a reserva no Paseo. `bin/factory.mjs` e `core/factory-cli.mjs` encaminham somente as operações elegíveis a `core/factory-run.mjs`. Reutilizar a leitura do condutor e emitir fora de `exclusive`, inclusive após operações manuais. Uma consulta não inicia o publicador. Não recalcular histórico a cada sondagem idêntica.
3. **Retorno** por omissão do contexto automático. Conservar o relatório e a operação local, sem migração, reenvio ou limpeza de estado. O §22.7 permanece disponível a quem já autorizou explicitamente o vínculo anterior.

### Fronteira de ameaças (threat-model) · #78

Antes de RED, conferir com os leitores independentes a autoridade do destino, a privacidade da demanda, a integridade da geração e a disponibilidade da condução.

| Fronteira e risco | Controle e prova |
|---|---|
| Coordenador → processo. Um plano, agente, arquivo ou ambiente herdado tenta escolher o painel | Só o coordenador confiável fornece o contexto privado da invocação. Consumir antes de iniciar filhos. Recusar campos extras, duplicados e origem duvidosa. Nunca completar uma reserva inválida com o formato anterior. T18, T20 |
| Diretórios e saída textual → adaptador. Troca de pasta, edição, título ou ticket, marca copiada em texto livre, painel encerrado | Vincular identidades físicas, abertura confirmada e marca única no nome exato do ticket ativo. Interpretar a resposta como dados. Validar novamente sob exclusão. T18 |
| Checkpoint → detalhe público. Vazamento ou previsão sem evidência | Lista fechada de termos, aliases e números. Limite de tamanho com contagens. Excluir conteúdo privado inclusive de avisos. Conferir amostra, refutação e cobertura. T19 |
| Processos simultâneos → ticket. Geração superada, repetição, perda de resposta ou processo travado | Fila e exclusão por destino, leitura do visível, reconfirmação da origem imediatamente antes do envio, prazo e cancelamento. Nunca esperar pelo painel sob a trava do integrador. T18, T21 |
| Visualização → motor. Uma falha altera a decisão ou dispara uma sessão | Separar efeitos, preservar prazos e vetos. Comparar recibos, comandos, saldo, vagas e códigos com e sem painel. T20–T22 |

Confiar na máquina, no lançador e na sessão da coordenação. A marca é pública e não autentica um processo hostil com os mesmos direitos. Uma reprodução indistinguível da reserva ou uma troca externa entre leitura e escrita pode escapar à conferência. A CLI não oferece atualização condicional. Diante de inconsistência observável, suspender a projeção e manter a decisão local.

### Impacto documental de #78

Em `plan.documentation`, registrar a mudança funcional nos [critérios](spec.md), [tarefas](tasks.md), contrato e [CLI](docs/cli.md#acompanhar-pelo-progress). Na integração, atualizar `tdd-orchestrator/SKILL.md`, os dois READMEs e os guias de catálogo, arquitetura, execução, Paseo e métricas. Conferir links, imagens, exemplos e significado nos dois idiomas com dados fictícios em T22. Instalação, cadastro, recuperação e formato de exportação permanecem iguais. Comprovar pela distribuição com perfil anterior e pela comparação de relatório e F9 em T21–T22. Registrar por caminho impacto, prova e limites conforme a [política documental](docs/documentation-policy.md). Não antecipar publicação.


<a id="monitor-014"></a>
## Plano do Monitor · rota completa e risco alto

A entrega local reúne os dez critérios da [especificação](spec.md#monitor-014) no mesmo pacote. O [contrato §25](contracts/interface-contract.md#monitor-014) fixa a integração e as [tarefas](tasks.md#monitor-014) reproduzem as precedências do plano congelado. O princípio de [funcionamento no ambiente do usuário](docs/arquitetura.md#funcionamento-no-ambiente-do-usuário) vale inclusive durante atualização e retorno. Nenhuma conta separada, privilégio administrativo ou isolamento obrigatório.

### Decisões e verificação de capacidade

O corte confirmado fornece grafo e tentativas que o texto abreviado do Progress não contém. Manter o núcleo ESM sem dependência de UI, RPC ou npm de produção. O servidor gerido pelo Paseo resolve o escopo, consulta o leitor gerado e valida a projeção com Zod. O cliente nativo recebe somente dados públicos. Evitar HTML embarcado, DOM, WebView, serviço auxiliar, porta, mensageria, banco, catálogo persistido e observação residente. O HTML aprovado orienta a experiência.

A referência local é o template npm de `plugins/fabrica-monitor/`, SDK @getpaseo/plugin 0.22.4, React 19.1.0, React Native 0.81.5, TypeScript estrito, Zod 4 e esbuild 0.28.2, com i18next 26.3.4 e semver 7.8.6 fixados nas ferramentas de desenvolvimento para resolver os alertas da auditoria sem modificar o host. As declarações em `dist/rpc.d.ts`, `server/contracts.d.ts`, `client/contracts.d.ts`, `client/buttons.d.ts`, `client/rpc-context.d.ts` e `client/workspace-layout.d.ts` delimitam as APIs. Somente imports públicos. Antes de declarar compatibilidade, verificar no pacote externo as versões reais, o formato do manifesto, o escopo efetivo de workspace.read, a capacidade de leitura corrente de cada handler, listagem, raiz, vínculo da tentativa, comandos de ciclo de vida, módulos fornecidos e navegação. Registrar a menor combinação efetivamente demonstrada por plataforma. Uma versão de tipos ou da CLI não define esses mínimos.

**Evidência disponível.** Segundo o ensaio informado pelo usuário, no host de teste 0.22.4 e no APK 0.22.4 em Android API 35, a extensão oficial de exemplo adaptada preservou `permissions:['workspace.read']` no objeto nomeado de `defineRpc` e `context.paseo.workspaces.list()` funcionou. O contexto observado não forneceu `account.id` nem `origin.sessionId`. Mesmo com o host em `running`, foi necessário permitir o plugin no dispositivo. A [referência pública indicada](https://paseo.sh/docs/reference/plugins.md) prevê permissões no objeto de RPC e assinatura e conta em versões com contas. O ensaio não demonstrou a aplicação da permissão pelo host a todos os chamadores, assinatura, revogação, navegação nem o Monitor distribuído. Confirmar separadamente em C03, C09, C16, C18, C31 e C34. Não inferir suporte por versão.

**Decisão de arquitetura.** A capacidade de leitura atual é a autoridade. Descartar cadastro de usuários por objeto, identidade deduzida da lista e ACL própria. Cada operação resolve as referências opacas de novo a partir do conjunto que o seu contexto autoriza. Uma chave aleatória efêmera por instância permite recomputação sem registros de usuários. A mesma referência pode coincidir para dois contextos sem identificador que já podem ler o mesmo alvo. Não prova identidade nem dá direitos. Contas e sessões presentes reforçam a separação. O host precisa oferecer uma API efetivamente restrita ao chamador. Se a única API for global, faltar ou não permitir confirmar o acesso, falhar fechado.

O replay mantém páginas públicas limitadas na instância do cliente. Uma leitura validada alimenta até 50 gerações. A passagem inclui o prefixo quente do leitor e não usa dados futuros. Revalidar prefixo e autorização ao renovar a consulta. Distinguir a validade de uma página da atualidade da tela. A projeção legada aceita só a versão real do único snapshot. O tempo parte das transições de seleção e integração da mesma onda. Conferir os consumidores cruzados e limites de leitura das [tarefas](tasks.md#monitor-014) antes da integração.

### Fronteira de ameaças e controles

| Fronteira e risco | Decisão verificável | Prova negativa |
|---|---|---|
| Cliente → handler. Autoridade emprestada, cursor trocado, projeto homônimo ou acesso revogado | Resolver em context.paseo a cada acesso e antes da saída. Escopos separados por chamador, host, alvo e edição. Reenumerar também nas batidas e antes de cada push. Uma negação encerra o canal e descarta dados, cache e selo. A verificação não elimina uma corrida após a última consulta nem recolhe informação já entregue. | C02, C03, C13, C16 e C27 com dois contextos, inclusive revogação sem escrita. |
| Reutilização de referência, página ou cursor entre operações | HMAC por domínio, instância, contexto disponível e objeto. Recalcular entre candidatos autorizados, vincular prefixo e posição. Limitar leituras, prazo e páginas. Nunca transportar o material autenticado. | C03, C11, C13, C16, C24 e C27 com troca de operação, conta, sessão, instância, edição, prefixo e expiração. |
| Workspace → arquivos locais. Redirecionamento de pasta, substituição de edição, elo adulterado ou leitura mista | Fixar identidade física, confirmar cadeia e ponta depois da projeção. Ler só diretórios conhecidos, sem seguir atalhos ou criar estado. Falha isolada e nova leitura limitada. | C03, C11, C13 e C15 com cópia descartável, cache aquecido e troca durante a consulta. |
| Estado privado → rede do host, UI, logs e memória | Esquemas fechados nas duas pontas, aliases locais, catálogos de texto e erros constantes. Nenhum dado bruto em URL, aba persistida, telemetria, exceção ou cache compartilhado. | C09, C16 e C17 com marcadores em campos aninhados e sessão reaproveitada. |
| Observação → recursos, UI e tempo | Limites de leitores, páginas e filas. Cancelamento idempotente, isolamento de falha, relógio monotônico para frescor. Contagens parciais explícitas. | C14, C23 e C24 com rajada, perda de aviso, suspensão e último cancelamento. |
| Instalação → execução de código e preferências globais | Verificar pacote, origem e recibo. Comando oficial local sem shell, consentimentos vinculados e reconciliação a cada efeito. Mudanças concorrentes ainda são possíveis entre consulta e comando. Suspender diante de divergência. | C18 e C31–C34 com inventário alterado, timeout, falha parcial e terceiro habilitado. |
| Construção → cópia instalada. Leitor desatualizado, JSON privado ou arquivo omitido pelo npm | Com cliente e guia integrados, versionar o leitor da mesma revisão no GREEN de pacote. O motor prova diretamente o inventário de `packageFiles(root)` usado por `install.mjs`, sem etapa prévia de build. Restringir a ampliação de `publicJson` aos três caminhos de §25.8. Manter release-please como autoridade de versão. | C17, C18 e C34. Comparar bytes da regeneração limpa e comportamento fora da árvore. Confrontar o pacote extraído com a distribuição explícita, inclusive lock e links locais. Sem dependências herdadas na execução nem downloads. |

Não migrar checkpoints nem alterar contratos anteriores. Manter leitura limitada do legado. O caminho principal continua independente do servidor, do plugin, da adesão e de Progress. Na recuperação, interromper observação inválida, revalidar e voltar à última cópia própria íntegra quando autorizada. Conservar cópias em uso e relatar efeito global remanescente. Sem certeza de propriedade, deixar a integração pendente. O [guia](docs/monitor.md) descreve o retorno do operador.

### plan.documentation

Impacto funcional. SDD acrescenta esta seção, critérios, tarefas, contrato e guia. A fatia guia atualiza as duas entradas de leitura e o catálogo com disponibilidade, custos e alcance, arquitetura com fronteiras e consumidores, instalação e recuperação com decisões e reversão, CLI com compatibilidade e exemplos, Paseo e métricas com experiência e cobertura, ROADMAP com estado real, OVERVIEW do plugin e protocolo de ensaio por caso. Manter atalhos e propostas aprovadas. No relatório de qualidade, classificar cada caminho em changes, ligar functional a critérios, provas e documentos e justificar none com o comportamento preservado e evidência de regressão. Rever PT/EN, destinos e renderização na revisão integrada. Em instalação, recuperação, Paseo e protocolo, separar consentimento global, individual e no dispositivo Android. Reproduzir exemplos com dados fictícios e perfil descartável segundo [a política](docs/documentation-policy.md).

Documentar separadamente testes automatizados, limites dos simuladores, medidas de computador e Android Emulator e testes técnicos C22 e C30 conforme o protocolo vigente. A substituição de plataforma foi decidida pelo usuário. Nenhuma outra redução de R01–R17 ou C01–C34. Revisões independentes técnica e de requisitos antecedem validação e decisão de promoção. A proposta não executa essas etapas.

<a id="consolidacao-014"></a>
## Adendo de consolidação local 0.14.0

Executar as [seis fatias](tasks.md#consolidacao-014) na ordem definida, sobre as fontes preservadas do Monitor e de `docs/propostas/operacao-014/`. O [§25](contracts/interface-contract.md#consolidacao-014) e a matriz anterior continuam vigentes. Cada prova rápida deve levar menos de 25 s. Registrar duração por frente e repetir as regressões ao final na revisão comum. Uma expiração da prova conjunta continua sendo uma pendência de integração.

### Fronteira de ameaças (threat-model) e consumidores

| Fronteira | Controle e prova negativa |
|---|---|
| Seleção de qualidade → planejamento e entrega | Resolver a origem antes de aplicar padrões. Em `checkQuality`, uma origem desconhecida passada a `qualityPaths` pode ativar o parâmetro padrão. Recusar a combinação implícita mesmo com bytes equivalentes. Conservar planejamento de `new`, reconferências de `ship` e pares explícitos de `ship/lib/f6-decision.mjs` e `core/retro.mjs`. |
| Destino e hooks → índice | Preservar as transações JS e PowerShell na raiz autorizada e as verificações de identidade, volume e redirecionamento. O ignore sozinho deixa passar estado já rastreado. Simular bloqueio e exclusão da árvore inteira, inclusive antes de setup. |
| CLI → instalador e recibo | A leitura individual em `confirm` pode ocorrer tarde demais para `remove`. Conferir posse também antes de preparar a atualização e junto a cada efeito. Injetar troca de origem após consentimento e comparar comandos, cópias, recibo e preferências. |
| Host → serviço → cliente | Reusar os tipos locais 0.22.4 e esquemas de `shared/contract.ts`. A lista de um chamador não autoriza outro. Revogar entre leitura e emissão, trocar host durante gesto e abortar durante a assinatura. Conferir ausência de dados, destinos e recursos residuais conforme §§25.6–25.7. |
| Fontes → distribuição → instalação | Um build prévio pode mascarar leitor ausente ou obsoleto. Conferir primeiro o inventário aplicado, depois regenerar fora da árvore e comparar bytes, comportamento, versões, arquivos, guias e âncoras. Sem dependência de produção na raiz. |

Uma troca ainda pode ocorrer após a última leitura. Diante de dúvida, parar, preservar cópias e originais, reconciliar o estado observado e renovar a decisão cabível. Não repetir comandos incertos nem desligar plugins globais. Manter a operação principal independente do Monitor e sem migração de dados antigos. Revisão independente de requisitos e técnica deve conferir estes limites, segredos, dependências e consumidores antes da validação local.

### plan.documentation da consolidação

Impacto funcional nos seis critérios. A fatia guia mantém o mapa anterior para C01–C34, acrescenta migração, hooks, exclusões, qualidade e recuperação e corrige a orientação de Ship, a política de qualidade e o plano complementar. Conferir com dados fictícios o [percurso operacional](docs/monitor.md#consolidacao-014), a equivalência PT/EN e os exemplos de seleção, recusa e retomada. A fatia pacote confere esses destinos na cópia limpa. Registrar em `changes` as relações entre caminhos, critérios, provas e guias. Para uso preservado, como a saída de arquivos de `install.mjs`, justificar a classificação com as regressões do instalador. Separar simulações de observações nativas e testes técnicos de percurso.

## 0.14.0 · Verificação do carregador e do percurso

O carregador do Paseo 0.22.4 exige módulos locais em client/, server/ ou shared/. Gerar a versão independente em server/version.ts nos builds local e da distribuição, validar as importações e conferir o processo no host. Destacar as frentes atuais no resumo, separar o plano das etapas em **Dados do ciclo** e usar diagrama também em painéis médios quando as dependências couberem. Para C22 e C30 prevalecem os testes técnicos de [localização e mudanças](docs/monitor-ensaio.md) por plataforma.

## Adendo SDD · Correções finais do Monitor 0.14.0

Rota completa, risco alto. Preservar `requirements.paseo`, `server/version.ts` e o resumo curto da candidata. O serviço atende RPC e assinatura na mesma fila. O painel e **Todos os projetos** consomem o contrato v1. A lista recebe dados opcionais do controlador e pode ser verificada em separado.

### Fronteira de ameaças (threat-model)

- **Chamador → serviço.** Uma publicação concorrente pode invalidar o corte. Manter a observação transitória sem renovar a confirmação. Revalidar acesso, identidade e ponta antes da saída. Revogar durante a leitura deve impedir a entrega sem afetar outro assinante. Limitar leitores e liberar recursos inclusive em erro.
- **Serviço → cliente.** Uma resposta tardia pode revelar um workspace perdido ou abrir um destino antigo. Conferir contexto e prazo após cada espera. Invalidar páginas e gestos pendentes ao suspender. Reautorizar antes de restaurar o corte. Na perda de acesso, apagar também posições, nomes, totais e selo. Nenhum dado privado persistido. A última conferência não detecta uma revogação posterior.

### plan.documentation

Impacto funcional nos três critérios. Conferir no [guia](docs/monitor.md) o retorno A → B → A e a defasagem sem seleção com dados fictícios. Comparar com Paseo, catálogo e métricas. Entradas, instalação e permissões continuam iguais conforme §§25.2 e 25.7. O núcleo valida os exemplos na revisão integrada. C22 e C30 seguem como testes técnicos em Windows e Android Emulator oficial, sem iOS.

## Monitor 0.14.0 · Continuidade da leitura

Rota completa, risco alto, entrega local sem publicação. A integração de `ajustes-014` ficou bloqueada em dois arquivos do mesmo fluxo. Nenhuma fatia anterior cobre sozinha a correção. Uma única fatia atômica liga a assinatura, o controlador e o Player pelo estado de confirmação e pelo corte exibido. Manter o desenho de [aceite](docs/monitor-ensaio.md), o contrato v1, a fila e os temporizadores atuais. Sem serviço, migração, isolamento ou permissões especiais. Em regressão, reter a base e retirar a mudança inteira.

### Fronteira de ameaças (threat-model)

- **Chamador → serviço.** Cursor rotativo e canal aberto não concedem acesso. Reautorizar páginas e pushes pelo chamador antes da leitura e da entrega. Distinguir falha temporária de revogação. Limitar leitores e tentativas para evitar saturação.
- **Controlador → apresentação.** Uma confirmação concorrente pode expor a ponta ou marcar fatos como vistos. Separar ponta, referência e posição. Validar contexto após cada espera e descartar dados revogados antes de renderizar. A prova alcança a última conferência de acesso.

### plan.documentation

Impacto funcional do critério 1 no [guia](docs/monitor.md) e no [contrato](contracts/interface-contract.md). Conferir os exemplos com dados fictícios na revisão integrada. As entradas nos dois idiomas, Paseo, catálogo e métricas mantêm o percurso e a leitura por corte dos §§25.5–25.7. Preservar C23 com `initial` conferido. [Aceite local](docs/monitor-ensaio.md) em Windows e Android Emulator oficial, C22/C30 técnicos, sem inferir validação humana ou em iOS.

## Monitor 0.14.1 · Catálogo e instalação em hosts compartilhados

Reproduzir o prazo excedido com o SDK do host e comparar as mesmas execuções em processos frios. Separar o custo da descoberta, da validação dos históricos e da confirmação. Dividir o catálogo dentro de cada projeto e a validação entre ancestrais inéditos. Usar a memória de validação já existente, com nova conferência dos bytes na retomada. Conservar a expiração do cliente e a autorização antes e depois de cada lote.

Verificar em paralelo o inventário com origens locais, Git e npm. Restringir instalação e reversão ao diretório comprovado do Monitor. Congelar a revisão conjunta para os controles de qualidade, ensaiar o pacote em destino separado e conferir o host após a atualização autorizada. Preservar a tag 0.14.0, os backups e os registros de terceiros.

## Monitor 0.14.2 · Vincular o botão ao projeto

Isolar o vínculo de cada botão na contribuição do cliente. Conferir a inscrição vigente no momento do toque. Manter o painel e as interfaces do Paseo. Reproduzir primeiro com uma conversa aberta no Android, comparar projetos distintos e validar separadamente o computador. Repetir os controles de produto, pacote e reversão, mantendo as evidências em `.factory/runs/`.

## Monitor 0.14.2 · Registrar a coordenação

Reutilizar a cadeia do motor e o leitor do [§25](contracts/interface-contract.md#registro-0142). Manter o ID na raiz física do projeto. Na coordenação manual, gravar os eventos por chave e vincular a pasta externa antes da passagem ao Ship. Verificar o workspace pela interface de leitura do Paseo e confirmar separadamente a projeção, sem serviço residente. Manter privados chaves, caminhos e identificadores internos.

Conferir os dois READMEs, as skills e os [exemplos da CLI](docs/cli.md#registro-da-demanda) com perfil descartável. Exercitar o vínculo e a retomada na entrega. Comparar o histórico com o [Monitor](docs/monitor.md#conferir-o-registro) no computador e no Android, distinguindo provas locais de observações nos clientes.

## Integração do Monitor de gestão

Validar primeiro o cliente RPC distribuído. Entregar a recuperação do [Progress](docs/cli.md#sincronizar-o-acompanhamento) sem dependência do plugin. Combinar a projeção de produção com a carteira somente por contrato versionado. Manter as consultas anteriores disponíveis para investigação e compatibilidade. Exercitar o instalador em perfil dedicado e conferir a demanda nos dois clientes. Preservar o Monitor anterior até a revisão da implementação e o aceite de uso em Desktop e Android.
