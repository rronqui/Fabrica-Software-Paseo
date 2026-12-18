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
