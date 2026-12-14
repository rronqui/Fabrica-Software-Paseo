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
