# Backlog de execução e dependências

**Referência v0.3** · [Situação da execução](docs/execucao.md) [Plano e gates](plan.md) · [Critérios de aceite](spec.md) · [Contrato](contracts/interface-contract.md)

A coluna de dependências indica os resultados necessários para começar. A vírgula exige todos os predecessores. A fase também exige seu gate de entrada, dentro do escopo aprovado. T-018 tem dependências adicionais para concluir a integração. Uma tarefa parcial só libera o trecho que não depende das lacunas registradas. As linhas representam resultados de trabalho, sem exigir um PR, agente ou teste por linha.

**Responsabilidade** — O coordenador propõe a sequência e escolhe opções elegíveis. O núcleo valida e registra avanços. O adaptador concentra o contato com o Paseo. O dono indicado responde pelo resultado, com apoio dos papéis necessários. Durante o piloto, esses nomes descrevem funções que alguém pode exercer com ferramentas existentes. Separar autoria e aprovação quando houver revisão independente. Liberar trabalho paralelo somente quando houver recursos e escopos de escrita disjuntos.

**Economia de execução.** Reutilizar o resultado pertinente da mesma revisão. Abrir sessão adicional somente por contribuição distinta ou independência necessária. Cada sessão recebe apenas o escopo que pode conhecer e alterar. Verificar os [oito requisitos não funcionais](spec.md#requisitos-não-funcionais) junto às tarefas indicadas.

## Preparação · Antes de qualquer experimento

| Tarefa | Depende de | Dono | Entrega e prova mínima | Aceite |
|---|---|---|---|---|
| T-001 · Delimitar o piloto | — | Produto e coordenação | Definir alvo descartável, dados fictícios, revisão, provedores autorizados, escrita mínima e teto verificável de consumo. Identificar dois harnesses para comparar ou delimitar o estudo local com um só. Preservar o original. | AC-001 |

**G-SDD** — Aceitar o comportamento e os limites do piloto. Sem orçamento para chamadas, limitar o trabalho à leitura e manter execução real pendente.

## F0 · Prova de conceito · Entrada por G-SDD

| Tarefa | Depende de | Dono | Entrega e prova mínima | Aceite |
|---|---|---|---|---|
| T-002 · A / Delegação e retorno | 001 | Coordenação | Conferir permissões e catálogo. Pedir o teste do exemplo a partir do aceite fixado e observar RED. Vincular a fase e a atribuição à instância, à execução e ao retorno real. Reutilizar o validador para recusar uma cópia incompleta, sem novo despacho. | AC-002 |
| T-003 · B / Revisão independente | 002 | Revisor | Revisar em sessão independente a versão que inclui o inativo, preferindo outro harness. Registrar a revisão e o achado real. Usar entrada controlada para conferir bloqueio por P1 e invalidação de parecer antigo. Com um só harness, deixar a revisão cruzada pendente. | AC-003 |
| T-004 · C / Trabalho concorrente | 002 | Integrador | Após RED, separar filtro e ordenação na mesma base fixada. Conferir independência dos recursos, sobreposição real dos intervalos, deltas e integração. Se a execução em série for mais adequada, registrar o motivo e manter concorrência pendente. | AC-004 |
| T-005 · D / Retomada | 002 | Coordenação | Reabrir o coordenador durante trabalho já previsto, reconciliar a execução sem novo despacho ou incremento de tentativa. Conferir a decisão de bloquear reenvio sem identidade usando o próprio registro incompleto como exemplo. Simular a retirada de uma opção elegível sem consumir cota extra. | AC-005 |
| T-006 · E / Parecer de viabilidade | 003, 004, 005 | Validador | Obter parecer independente do resultado integrado e reunir RED, GREEN e validação. Usar os [cinco indicadores](plan.md#eficiência-desde-a-f0) e classificar os impedimentos de G0. Justificar a interface escolhida, exclusões e qualquer recurso novo. | AC-006 |

T-003 lê uma cópia fixa da revisão inicial. T-005 é uma observação coordenada com uma execução de T-003 ou T-004. Se a tarefa já tiver terminado, validar a recuperação do resultado concluído e deixar a retomada em andamento pendente até a próxima oportunidade. Não desligar o daemon nem interferir em outras sessões.

**G0** — Aplicar os [limites de G0](plan.md#o-que-g0-precisa-demonstrar). Registrar aprovação integral, recorte autorizado ou impedimento. Uma limitação aceita não apaga a parte pendente do AC. Guardar apenas os contratos e evidências úteis do experimento. O protótipo não se torna produto por padrão.

## F1 · Núcleo mínimo funcional · Entrada por G0

O primeiro recorte usa as skills alignment, tdd-orchestrator e deep-review. Os cinco papéis iniciais são test-author, backend-developer, peer-reviewer, validator e integrator. O coordenador aplica o protocolo de revisão com o peer-reviewer no modo de fallback previsto no original. O papel dedicado deep-reviewer entra na F2. Nenhum dos dois pode revisar a própria alteração.

| Tarefa | Depende de | Dono | Entrega e prova mínima | Aceite |
|---|---|---|---|---|
| T-007 · Estado e inventário | 006 | Desenvolvimento | Reutilizar a validação do estado e das migrações. Definir uma única fonte de progresso escrita pelo núcleo. Verificar que salvar progresso preserva o hash do produto, que o delta é classificado e que as provas e o ponto de retomada são legíveis. | AC-007 |
| T-008 · Papéis portáveis e Paseo | 006 | Desenvolvimento | Isolar descoberta e despacho no adaptador. Aplicar no núcleo o filtro de opções permitidas e registrar a escolha do coordenador. Repetir o mesmo papel e aceite em dois harnesses para comprovar portabilidade. Com um só, registrar a pendência. | AC-008 |
| T-009 · Entrada e alinhamento | 007 | Coordenação | Definir critérios, risco, rota curta ou completa e modo local ou Git. Confirmar no exemplo a ausência de efeitos Git em modo local e o reaproveitamento das decisões anteriores. | AC-009 |
| T-010 · Dependências e retomada | 007, 008 | Desenvolvimento | Reutilizar verificações de dependências, conflitos e retomada. Mapear os [contadores originais](contracts/interface-contract.md#2-tarefa-fase-e-execução) e as quatro decisões de recuperação. Confirmar no núcleo a retomada e, quando aplicável, a concorrência real com trabalho da onda. | AC-010 |
| T-011 · Fatia TDD | 009, 010 | Autor de testes e desenvolvedor | Percorrer RED e GREEN do primeiro comportamento pelo coordenador definitivo. Registrar benefício de eventual refatoração, revisão do teste e delta do produto. | AC-011 |
| T-012 · Revisão independente | 007, 008 | Revisor | Conferir a agregação por instância, eixo e revisão. Recusar autoaprovação e retornos antigos, ausentes ou duplicados. Preservar achados menores e a independência do parecer. | AC-012 |
| T-013 · Fechar a primeira onda | 011, 012 | Integrador e validador | Integrar os resultados e conferir que o núcleo só promove após parecer independente e validação do conjunto. Usar a mesma execução para conferir rastreabilidade, entrega local, indicadores e contadores durante as trocas de fase e agente. | AC-013 |

**G1** — Confirmar a execução pelo produto novo no escopo aprovado. Se a portabilidade ou a concorrência estiverem pendentes, manter essa restrição até uma demonstração real. A evidência da prova de conceito ajuda na comparação. Repetir somente os trechos que dependam do código definitivo.

## F2 · Paridade e distribuição · Entrada por G1

Incorporar os sete papéis restantes. T-014 cobre requirements-reader, architect e spec-kit-author. T-015 cobre frontend-developer, refactorer e deep-reviewer. T-019 cobre host-operator. Eles são acionados conforme a demanda.

| Tarefa | Depende de | Dono | Entrega e prova mínima | Aceite |
|---|---|---|---|---|
| T-014 · Requisitos, arquitetura e documentação | 013 | Analista, arquiteto e autor de especificação | Integrar leitura independente, skill architecture, análise de consumidores e atualização dos quatro artefatos SDD. Revisar uma decisão com impacto contratual e as referências de domínio e escrita. | AC-014 |
| T-015 · Interface, especialidades e revisão completa | 013 | Desenvolvimento e revisão | Completar os papéis de implementação e revisão. Conferir seleção de referências, revisão por eixo e segurança proporcional. Usar uma alteração visual pequena para verificar renderização, foco e teclado quando UI fizer parte do escopo. | AC-015 |
| T-016 · Correções e conflitos | 013 | Desenvolvimento | Incorporar bug-diagnosis e conflict-resolution. Usar uma regressão reproduzível e os cenários Git descartáveis existentes. Conservar evidências do diagnóstico e da revisão do conteúdo resolvido. | AC-016 |
| T-017 · Preparar entrega Git | 013 | Responsável pela entrega | Adaptar release-bootstrap, verificações de plataforma, hooks, CI e versionamento. Conferir a configuração em repositório descartável e separar controles apenas configurados dos observados no servidor. | AC-017 |
| T-018 · Planejar e entregar | 013 | Responsável pela entrega | Iniciar pelo plano local sem escrita, Git ou rede. Conferir relatório e contexto de qualidade com os caminhos de T-007. Para fechar a integração, consumir T-015, T-016 e T-017. Reutilizar provas de repetição de PR, SemVer e recuperação. Restringir efeitos externos ao alvo autorizado. | AC-018 |
| T-019 · Operação Linux delimitada | 013 | Operador de host | Preservar secure-linux-web-hosting, inventário de efeitos, recuperação e limites. Conferir a interrupção por falta de autorização. Só qualificar a execução real se houver ambiente Linux autorizado. | AC-019 |
| T-020 · Retrospectiva | 018 | Coordenação | Integrar retro e conferir uma única triagem nas rotas TDD autônoma e entrega externa. Usar evidência da entrega já produzida e regras existentes de dispensa. | AC-020 |
| T-021 · Distribuição reversível | 014, 018, 019, 020 | Responsável pela distribuição | Conferir inventário, referências, NOTICE e licenças. Verificar instalação, comparação sem escrita e reversão em destino temporário. Preservar o perfil OMP original. | AC-021 |
| T-022 · Fechar cobertura | 021 | Validador independente | Conferir o pacote integrado e preencher a matriz por CAP com referências compartilhadas. Conferir fronteiras do adaptador, medições desde T-006 e aplicação do RNF-08 às mudanças realizadas. Declarar escopo aprovado, regressões e lacunas por ambiente. | AC-022 |

**Dependências de fechamento do Ship.** T-018 pode começar após T-013. Sua parte Git só fecha com a revisão completa de T-015, o procedimento de conflitos de T-016 e a preparação de entrega de T-017. T-020 consome esse fechamento no escopo aprovado. T-014 alimenta a distribuição em T-021 diretamente. Uma alteração contratual feita em T-014 reabre somente os consumidores afetados.

T-019 pode entregar o procedimento revisado mesmo sem um host. T-017 e T-018 podem entregar seus caminhos locais sem efetuar publicação. T-021 pode empacotar essas funções identificadas como pendentes de validação operacional. Em G2, separar expressamente o que está pronto para uso.

**G2** — Reservar a declaração de paridade integral para a [matriz](spec.md#matriz-de-paridade) completa e sem exclusões. Se o uso local estiver comprovado, decidir se vale o piloto restrito enquanto as operações externas permanecem no fluxo anterior.

## F3 · Piloto e otimização · Entrada por G2

| Tarefa | Depende de | Dono | Entrega e prova mínima | Aceite |
|---|---|---|---|---|
| T-023 · Acompanhar demanda real | 022 | Produto e coordenação | Escolher uma demanda pequena diferente do exemplo, dentro do escopo aceito. Comparar os cinco indicadores com os de uma demanda semelhante, se houver dados compatíveis. Registrar limites ou uma melhoria justificada. | AC-023 |
| T-024 · Decidir adoção | 023 | Produto e validador | Conferir passagem de contexto e ensaiar o retorno em cópia descartável. Registrar o que adotar, o que fica no fluxo antigo, como voltar e quais melhorias merecem demanda própria. | AC-024 |

**G3** — Encerrar com uma decisão explícita. Se não houver gargalo mensurável, concluir sem otimização. Uma melhoria comportamental aprovada posteriormente segue o mesmo ciclo SDD e TDD.

## Como lidar com bloqueios

- Se a tarefa depender de uma autorização externa ausente, concluir as partes locais independentes e registrar a operação pendente. Não atribuir sucesso ao trecho não executado.
- Se um problema de contrato mudar o resultado esperado, corrigir a especificação antes de revisar o teste. Se o código destoar de um critério válido, preservar o critério e corrigir o código.
- Se duas tarefas precisarem do mesmo documento, uma pessoa ou sessão consolida as alterações após as contribuições. Uma lista de frentes paralelizáveis não exige abrir vários agentes.

Na execução de T-014, o autor documental prepara a revisão, os dois leitores independentes a avaliam e o coordenador verifica a continuidade dos arquivos. T-015 especializa a execução e a revisão. T-018 recebe a entrega identificada e decide sobre os efeitos externos somente após as dependências de fechamento.

## F4 · Uma fatia de seleção de provas no Ship

**Proposta em construção.** A atribuição atual cobre apenas o rascunho dos cinco documentos. Os critérios e o recorte foram confirmados na demanda. A leitura independente do rascunho antecede RED. A decisão de abrir o gate e publicar uma versão cabe aos responsáveis definidos no [backlog de evolução](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/tarefas-evolucao.md#f4). Cada papel subsequente atua no próprio escopo autorizado.

| Trabalho | Aceites | Dono | Predecessores | Prova proporcional |
|---|---|---|---|---|
| F4.01 · Fixar a especificação e o contrato | AC4.1, AC4.2, AC4.3 | Autor documental, com leitura independente de requisitos e arquitetura | Demanda confirmada | Conferir cinco documentos, exemplos, consumidores e caminhos compatíveis na mesma revisão. |
| F4.02 · Demonstrar RED da fatia | AC4.1, AC4.2, AC4.3 | Autor de testes | F4.01 | Em `tests/ship-run.test.mjs`, usar `node:test` e `node:assert/strict`, alvo temporário descartável, prova de qualidade real e Git e GitHub simulados. Usar [waveFixture](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/scripts/ship-plan.test.mjs) como referência de promoção e a [suíte de qualidade da CLI](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/scripts/ship-quality-cli.test.mjs) para o cenário. Demonstrar `ship Ajustar --run demanda-a` com título `Ajustar`, também com o par antes da descrição, e `ship "Ajustar --run demanda-a"` com descrição literal pelo modo legado. Em `new`, cobrir texto embutido em valor e ID ausente. Registrar falha por asserção na base e sucesso do mesmo teste em GREEN, sem Vitest, timeout ou falha de importação. |
| F4.03 · Conferir consumidores e retorno | AC4.1, AC4.3 | Integrador | F4.01 | Inventariar CLI, skill e guias, conferir a versão de partida e preservar pacote de volta. |
| F4.04 · Demonstrar GREEN na mesma fatia | AC4.1, AC4.2, AC4.3 | Implementador | F4.02 | Alterar apenas arquivos autorizados para GREEN, incluindo a orientação da opção e da migração na skill e no guia previstos para essa etapa. Reexecutar o mesmo teste, preservando o arquivo de teste e os cinco documentos do rascunho. Até GREEN, usar somente o teste indicado. |
| F4.05 · Integrar e conferir cenários | AC4.1, AC4.2, AC4.3 | Integrador | F4.03 e F4.04 | A seguida de B com bootstrap obsoleto e configuração intacta, qualidade real e Git/gh simulados. Conferir que o relatório consolidado cobre da base de A à saída de B e vincular cada aceite à prova correspondente. Recusar ID inválido ou repetido, prova de outra branch com inventário igual, prova trocada ou ausente, base envelhecida, mistura de opções e promoção inválida. Conferir caminhos explícitos, política legada e plano sem efeitos. |
| F4.06 e F4.07 · Revisar a candidata | AC4.1, AC4.2, AC4.3 | Revisor técnico e revisor de requisitos | F4.05 | Comparar originais preservados e candidata, incluindo documentação. Emitir pareceres independentes com `PASS` e `findings` vazio quando aprovada. |
| G4 · Validar e decidir o corte | AC4.1, AC4.2, AC4.3 | Validador e produto | F4.06 e F4.07 | Validador executa pessoalmente `node --test tests/ship-run.test.mjs`, confere as demais provas e consulta o registro de validação local da execução quando disponível. Produto decide o corte pelo gate de evolução. |

## F5 · Uma fatia de preservação da base

**Proposta em construção.** A demanda autoriza o recorte da F5 e a execução por papel após seus predecessores. O rascunho cobre estes cinco documentos. Requisitos e arquitetura emitem pareceres independentes sobre o contrato, limites, erros, retomada, legado e fronteiras de leitura e escrita antes de RED. [Critérios da F5](spec.md#f5--preservar-a-base-da-fatia-automaticamente) · [Backlog normativo](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/tarefas-evolucao.md#f5).

| Trabalho | Aceites | Dono | Predecessores | Prova proporcional |
|---|---|---|---|---|
| F5.01 · Consolidar e conferir SDD | AC5.1, AC5.2, AC5.3 | Autor documental. Leitores independentes de requisitos e arquitetura conferem a mesma revisão. | Demanda confirmada e originais preservados pelo coordenador | Conferir os cinco documentos, consumidores, exemplos, links e pacote com `node --test tests/package.test.mjs`. |
| F5.02 · Reproduzir a lacuna em RED | AC5.1, AC5.2, AC5.3 | Autor de testes | F5.01 e os dois pareceres | Adaptar as fixtures existentes de [onda](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/tests/wave.test.mjs) e [rota completa](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/tests/slice.test.mjs). Cobrir original modificado, arquivo novo, reabertura, instrução nos dois eixos e perda ou corrupção sem reserva ou envio, inclusive entre verificação inicial e reserva. Usar asserção de existência antes da leitura para demonstrar RED por asserção. Para AC5.1, conferir início e os dois textos de revisão. Para AC5.2, comparar bytes e ausência inicial na reabertura e provocar perda e corrupção. Para AC5.3, conferir envios e reservas, inclusive quando a base falhar após uma espera assíncrona. Simular falha de escrita localizada depois de uma cópia, restaurando a ferramenta em `finally`. Conferir que a versão 1 já fixou escopo e inventário, que `status` e `summary` continuam legíveis e que outro `begin` com o mesmo ID é recusado, com cópias e histórico preservados e zero novas reservas ou envios. Para AC5.2, usar a fixture existente para tentar `begin` com ID novo, sem checkpoint e com cópia órfã preexistente em `base/<caminho>`, mesmo com bytes e SHA-256 idênticos aos do original. Exigir recusa, cópia preexistente intacta e zero novas reservas ou envios. Exercitar alias de caixa sem privilégio no alvo antes da classificação de ausência e no destino antes da escrita. Para AC5.3, acrescentar à fixture de alias de rota completa o escopo ainda ausente com os caminhos `Novo/valor.test.mjs` e `novo/valor.mjs`. Exigir recusa de `begin` antes de `initialize`, com versão zero e zero gravações, envios ou reservas. Para AC5.3, simular com `initialize` um checkpoint legado da 0.2.0 anterior a RED, com `Novo/valor.test.mjs` e `novo/valor.mjs` ainda ausentes, inclusive seus diretórios. Reabrir e exigir que `requestChange` em RED recuse os prefixos divergentes antes da reserva e do envio, com zero novas reservas ou envios, versão inalterada e leitura do checkpoint preservada. Executar sem depender da instalação. A prova cobre a regra de grafia única dos prefixos compartilhados em qualquer nível da união de `tests`, `sources` e `documents`. Usar asserções iniciais de comportamento pelos pontos de entrada existentes, executáveis no RED sem export novo. Reaproveitar as provas de integração e bloqueio remoto existentes. |
| F5.03 · Conferir o roteiro do operador | AC5.1, AC5.2, AC5.3 | Leitor de requisitos | F5.01 | Conferir instrução nos dois eixos, roteiro sem cópia manual, revisão em série e recuperação legada. |
| F5.04 · Implementar GREEN | AC5.1, AC5.2, AC5.3 | Implementador | F5.02 aceito | Reproduzir o RED e manter o mesmo teste para GREEN. Limitar o núcleo aos arquivos necessários dentre `core/store.mjs`, `core/slice.mjs`, `core/dispatch.mjs` e `core/wave.mjs`. Atualizar [o guia Paseo](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/paseo.md#preserve-a-base-para-os-revisores), preservando a âncora e alinhando à README a recuperação de captura parcial e de legado. Usar os auxiliares de caminho e leitura existentes. |
| F5.05 · Integrar e observar o piloto | AC5.1, AC5.2, AC5.3 | Integrador e coordenador | F5.03 e F5.04 | Exercitar o guia na candidata isolada após reabertura, com `capacity: 1` e `limit: 5`. Obter dois pareceres independentes na mesma revisão. O coordenador registra IDs, reservas e reentradas e confronta cada relato com o original íntegro e a candidata no registro do piloto da demanda, com os logs correspondentes. |
| F5.06 · Revisar tecnicamente | AC5.1, AC5.2, AC5.3 | Revisor técnico | F5.05 | Comparar cópias desta demanda com a candidata. Conferir bytes, fronteiras canônicas, inventário, legado e bloqueio antes da reserva. Registrar arquivo e diferença concreta em `evidence`, com `findings` vazio quando não houver achados. Conferir guia e evidências do piloto quando disponíveis. |
| F5.07 · Revisar requisitos | AC5.1, AC5.2, AC5.3 | Revisor de requisitos | F5.05 | Comparar cópias desta demanda com a candidata. Conferir requisitos, guia e evidências dos dois eixos no piloto quando disponíveis, incluindo a série sem cópia manual ou reentrada. Registrar arquivo e diferença concreta em `evidence`, com `findings` vazio quando não houver achados. |
| G5 · Validar a revisão local | AC5.1, AC5.2, AC5.3 | Validador independente | F5.06 e F5.07 | Rodar pessoalmente `node --test tests/wave.test.mjs tests/slice.test.mjs tests/package.test.mjs`. Conferir a política de entrega, o registro de validação local, o registro do piloto e os respectivos logs da demanda. |

| Regra do contrato | Prova de referência |
|---|---|
| AC5.1 · Captura antes de draft ou RED, original e arquivo novo, caminhos e ausências nos dois eixos | Fixtures de rota completa e onda em F5.02. O piloto real de F5.05 comprova a leitura pessoal na mesma candidata após reabertura, com despacho em série. |
| AC5.2 · Ordem do checkpoint e das cópias, interrupção, histórico e recusa de caminhos não canônicos | Rota completa e casos dirigidos de F5.02 conferem a versão 1, consulta de histórico, recusa do mesmo ID e aliases no alvo e destino. |
| AC5.2 · Retomada íntegra, inclusive legado, distinção entre ausência inicial e perda, cópia ausente ou divergente | Fixture de onda em F5.02, reaproveitada para a retomada legada com cópias verificáveis e o bloqueio das demais antes da reserva. F5.03 e F5.06 conferem a recuperação autorizada por origem, caminho canônico e hash ou o abandono com novo ID. |
| AC5.3 · Revalidação após operações assíncronas e antes de reservar | Fixture de onda ou rota completa em F5.02 observa reservas e envios quando a base se torna inválida durante catálogo ou workspace. |
| AC5.3 · Protocolo vigente, sem novas permissões, API genérica e bloqueio percebido só pelo leitor | Reaproveitar as regressões existentes de despacho genérico, integração e reconciliação do leitor bloqueado. Na fixture local, usar a tarefa A com apenas `task.cwd`, sem `root` nem `baseline` e com `alignment: {}`, `tests: []` e `sources: []`. Esses metadados em um plano genérico não caracterizam uma fatia. Conferir com `assert.doesNotThrow` que `initialize` aceita o plano e grava a versão 1. Reabrir o checkpoint e confirmar que `dispatch` de leitura em CHECK envia com o adaptador local sem exigir base de fatia. Na mesma fixture local, inicializar também um plano genérico com `root`, `baseline: inventory(root)`, `alignment: {}`, `tests` e `sources` não vazios e o arquivo `value.mjs` existente. Usar a tarefa de leitura `slice`, com `cwd: root` e `writes: []`, sem criar a base. Após reabrir, exigir com `assert.doesNotReject` que o `dispatch` de leitura em CHECK envie com o adaptador local, conferir o ID ativo e confirmar que nenhuma cópia de fatia foi criada automaticamente. Manter as provas de proteção na criação e na retomada das fatias da 0.2.0 e atuais. O piloto de F5.05 confirma capacidade, limite e identidades independentes. |

**Decisão pendente de produto.** Após a validação local, produto decide o gate e autoriza separadamente qualquer ação externa. A modalidade Git prepara a passagem local ao Ship. CI real segue a aprovação local, conforme o [plano de evolução](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/evolucao.md#como-executar-cada-fase).

## F7 · Trabalho e provas

A decisão F7.01 está confirmada no briefing da issue #13. F6 foi adiada por produto. A execução desta revisão é `f7-entrega`. A atribuição `draft` cobre os cinco documentos SDD. Cada etapa seguinte tem dono e depende das saídas indicadas. [Critérios](spec.md#f7--tipos-de-demanda-do-ship) · [Contrato](contracts/interface-contract.md#11-f7--tipos-de-demanda-do-ship).

| Trabalho | Aceites | Dono | Predecessores | Prova proporcional |
|---|---|---|---|---|
| F7.01 · Consolidar o SDD | AC7.1, AC7.2, AC7.3 | Autor documental | Decisões confirmadas e originais preservados pelo coordenador | Conferir os cinco documentos gravados em UTF-8, consumidores, exemplos, negativos, volta e links. Rodar `node --test tests/package.test.mjs`. |
| F7.01 · Ler o SDD | AC7.1, AC7.2, AC7.3 | Leitores de requisitos e arquitetura | Draft da mesma revisão | Cada leitor avalia os cinco arquivos diretamente e emite seu parecer sem receber o do outro papel. Conferir contrato, limites, erros, dependências, volta e matriz normativa. |
| F7.02 · Demonstrar RED | AC7.1, AC7.3 | Autor de testes | SDD e leituras aceitos | Alterar apenas `tests/ship-run.test.mjs` com a fixture existente de CLI e Git/GH simulados. Preservar casos prévios. Obter `ERR_ASSERTION` em dois casos independentes de `docs`: abertura por `new` e entrega por `ship` em branch já existente. Exigir efeitos, títulos, commit e vínculo. Na fixture, verificar que `new --type docs "feat!: Guia"` cria a issue 42 com título `[docs] feat!: Guia` e a branch `docs/42-feat-guia`. Conferir os títulos e o vínculo de `ship "feat!: guia"` conforme AC7.1. Acrescentar casos pequenos dos demais tipos, rótulos (ausência e erro) e seleção inválida antes de efeitos. Na mesma fixture simulada, comprovar `new --feat "docs:"` e `ship "docs!: guia"` em `feat/`, com título literal e sem promoção do `!` interno. Executar `node --test tests/ship-run.test.mjs`. Conferir e reusar a cobertura complementar de `scripts/ship-protocol.test.mjs` no Vitest, sem replicá-la nem criar testes textuais de documentação. |
| F7.03 · Revisar a classificação | AC7.2, AC7.3 | Leitor de requisitos | F7.01 | Aplicar a matriz a documentação pura, refatoração, dependência ou infraestrutura, mudança mista com nova lógica e correção urgente. Confrontar política, hooks, Release Please e guia. A prova é semântica. |
| F7.04 · Obter GREEN | AC7.1, AC7.3 | Implementador | F7.02 aceito | Reproduzir RED e executar o mesmo comando em GREEN. Implementar apenas em `ship/bin/ship.mjs` com uma fonte de tipos, sem dependências nem edição dos testes. Atualizar `ship/SKILL.md` e `docs/releases.md`. Conferir consumidores e compatibilidade dos argumentos, provas e retomada. |
| F7.05 · Integrar a candidata | AC7.1, AC7.2, AC7.3 | Integrador | F7.03 e F7.04 | Fixar a revisão completa e reproduzir a entrega documental simulada. Conferir escopos, guia, matriz, caso misto e volta. Disponibilizar `.factory/runs/f7-entrega/validacao-local.txt` e os arquivos ali indicados após integração. |
| F7.06 · Revisar tecnicamente | AC7.1, AC7.3 | Revisor técnico independente | F7.05 | Ler os originais preservados, comparar com a revisão completa e conferir provas integradas, mapeamento simétrico, falhas antes de efeitos, títulos, vínculo, compatibilidade de prefixos por rota, revalidações, retomada e distinção entre falha confirmada e resultado incerto após solicitar a issue. |
| F7.07 · Revisar os requisitos | AC7.1, AC7.2, AC7.3 | Revisor de requisitos independente | F7.05 | Ler os originais preservados, comparar com a revisão completa e conferir as provas integradas. Validar matriz normativa, exemplo misto, correção urgente, impacto de versão e volta assistida. |
| G7 · Validar localmente | AC7.1, AC7.2, AC7.3 | Validador independente | F7.06 e F7.07 | Comparar os originais preservados com a revisão completa. Conferir o registro e os arquivos de F7.05. Executar pessoalmente `node --test tests/ship-run.test.mjs tests/package.test.mjs`. Validar controles do relatório de qualidade e contexto da execução. |

**Execução e aceite.** F7.01 define o contrato. Este draft cobre somente a consolidação documental. As provas do motor e os pareceres independentes são produzidos nas etapas indicadas. A decisão de produto para a entrega externa é condicionada aos marcos vigentes. O aceite técnico local ainda é condição para o CI público, e a publicação segue as verificações posteriores.

## F8 · Trabalho e provas

Uma fatia da issue #16 conforme o [plano](plan.md#f8--arquitetura-da-recuperação). “Todos” cobre AC8.1, AC8.2, AC8.3a e AC8.3b da [especificação](spec.md#f8--recuperação-observável-no-ship).

| Trabalho | Critérios | Dono | Predecessores | Prova |
|---|---|---|---|---|
| F8.01 · Consolidar e ler | Todos | Autor documental e depois leitores independentes de requisitos e arquitetura | Decisões de produto e base preservada | Reler os cinco documentos em UTF-8, links, exemplos e consumidores. Rodar `node --test tests/package.test.mjs`. Cada leitor confronta a mesma revisão com as decisões, inclusive parada parcial, start falho, janelas, ausência de serviço e limites de dados. |
| F8.02 · RED | AC8.1, AC8.2, AC8.3a | Autor de testes | F8.01 aceita | Só `tests/ship-deploy.test.mjs` com CLI Node e simulações via `--import` de Git, GH, comandos e fetch, sem shell ou serviço real. Exigir por asserção antes do parse a linha final. Distinguir retorno pendente e confirmado com configuração anterior distinta, saída 1, ordem de parada e reset, tentativa única, sigilo, sucesso e ausência de sinal. Rodar `node --test tests/ship-deploy.test.mjs` em menos de 25 s e demonstrar `ERR_ASSERTION`. |
| F8.03 · Preparar roteiro | AC8.1, AC8.2, AC8.3b | Coordenador | F8.01 | Conferir Q20, tempos, interrupção, limpeza e bloqueio de mudança incompatível sem prova. |
| F8.04 · GREEN | Todos | Implementador | F8.02 aceita | Reproduzir RED e repetir o comando em GREEN. Alterar apenas `ship/bin/ship.mjs`, `ship/SKILL.md` e `docs/releases.md`. Sem alterar testes, executar também `npm.cmd run test:legacy -- ship/bin/ship.test.mjs -t "AC-002: start após stop"`. Conferir as duas mudanças no Vitest, o relógio para as duas janelas e a segunda parada antes do reset após start interrompido. |
| F8.05 · Integrar | Todos | Coordenador | F8.03 e F8.04 | Fixar revisão, executar Q20 e comprovar instalação e volta sem serviço. Consolidar tempos, limpeza, suíte, Vitest, bootstrap e instalador em evidência local sanitizada. |
| F8.06 · Revisar técnica | AC8.1, AC8.2, AC8.3a | Revisor técnico independente | F8.05 | Conferir sequência, fallback, sinal anterior, duração, canais, sigilo, saídas e regressão das demais rotas. |
| F8.07 · Revisar requisitos | Todos | Revisor de requisitos independente | F8.05 | Seguir o guia por resultado, identificar impacto, incerteza e ação. Para AC8.3b exigir por leitura o bloqueio sem prova e decisão responsável. |
| G8 · Validar | Todos | Validador independente e produto | F8.06 e F8.07 | Executar pessoalmente `node --test tests/ship-deploy.test.mjs tests/package.test.mjs` e validar os dez controles de `quality.json` e `quality-context.json`. Conferir provas do coordenador para suíte completa, bootstrap, instalador, tempos e limpeza. |

**Provas dirigidas de Q23 A (F8.02 e F8.04, AC8.1 e AC8.2).** Build e start não redefinem o alvo pós-pull. Revalidar antes da sondagem de confirmação conforme o [contrato](contracts/interface-contract.md#12-f8--resultado-do-deploy). Simular start que muda manifesto e `package.json` de 1.1.0 para 9.9.9, versão que o serviço também anunciaria. Exigir `FAILED`, `VERSION_SOURCE`, `expected` 1.1.0, `observed` nulo, nova parada antes do reset e retorno único confirmado a 1.0.0 pela configuração anterior. Simular também build falho sem tentativa de parada e exigir `FAILED` com `NOT_ATTEMPTED`, sem reset nem reinício, com orientação de verificação humana. Ambos saem com 1. Reproduzir a falha da candidata anterior antes da correção.

**Integração e validação (F8.05 a G8).** O coordenador registra a comparação local de cobertura entre a base e a candidata e comprova a volta por reinstalação da 0.4.0 no mesmo destino conforme Q22 e o [guia](README.md#f8--operação-e-recuperação). Revisores e validador conferem essas provas e os 11 caminhos da fase, inclusive as três notas P1 em `docs/review-feedback.md` e os dois casos dirigidos.

Ambas as revisões e a validação comparam a fase inteira com a base preservada, incluindo a revisão obrigatória das duas linhas alteradas em `ship/bin/ship.test.mjs`. O agente independente ampliou o avanço do relógio de 2.500 para 4.500 ms para cobrir as duas janelas. A expectativa corrigida exige uma segunda parada antes do reset quando o start é interrompido e mantém uma parada nos demais casos do teste. O draft limita-se aos cinco documentos. Q20 reserva o laboratório ao coordenador. Pareceres e aceite continuam pendentes. Q21 reserva a publicação ao coordenador após os gates. Sem publicação no npm ou adoção. F6 adiada e F9 fora do escopo.

<a id="f6"></a>
## F6 · Governança automática de PRs

**F6.05 · Q55 B · P2 de [§14.1](contracts/interface-contract.md#f6).** Opção A definida pelo coordenador, sem decisão pendente. Execução local restrita às etapas abaixo, após revisão independente do desenho.

| Critérios | Dono e predecessor | Trabalho e prova |
|---|---|---|
| AC6.2 e AC6.7 | Autor RED após revisão do desenho | Reusar a consolidação local de `tests/f6-routes.test.mjs`. Manter as promoções e o delta real dos demais arquivos. Em outro caminho com bytes idênticos, provar a falsa recusa por `ERR_ASSERTION` ao esperar elegibilidade com modo autorizado, referência independente e revisão integral. |
| AC6.2 e AC6.7 | Autor RED antes de congelar o mesmo arquivo | Variar isoladamente linha de autorização omitida, justificativa vazia ou trocada sob referência original, caminho ausente em um eixo e modo divergente na entrega. Exigir recusa e conservar os controles de diagnóstico e suspensão. |
| AC6.2 e AC6.7 | Implementador Ship após aceite independente do RED congelado | Alterar somente `ship/lib/f6-decision.mjs`. Demonstrar GREEN no arquivo completo congelado, inclusive rejeições e perdas anteriores, sem mudar asserções. |

**Q55 B · Seguimento autorizado dos dois P2 de suspensão.** Sem decisão pendente. Preservar o recorte anterior e seus controles.

| Critérios | Dono e predecessor | Trabalho e prova |
|---|---|---|
| AC6.2, AC6.4 e AC6.7 | Autor RED após revisão independente do desenho | Em `tests/f6-routes.test.mjs`, reutilizar o positivo de modo isolado com recibo original de aprovação, destino e prova vinculados e entrega reconstruída. Simular a redução conjunta da revisão e das atribuições, a remoção da linha de integração e ambas. Conferir os dois indicadores e o primeiro diagnóstico de §14.1. Demonstrar RED por `ERR_ASSERTION` nas perdas. |
| AC6.4 | Revisor independente antes de congelar o RED | Conferir controles de mera divergência em avaliação substituta e de vínculo ausente, sem retirada indevida. Verificar que o autor manteve intactas todas as asserções anteriores. |
| AC6.2, AC6.4 e AC6.7 | Implementador Ship após aceite independente do RED congelado | Corrigir somente a apuração em suspensão em `ship/lib/f6-decision.mjs`. Demonstrar GREEN no arquivo completo congelado, sem dependências novas. |
| AC6.2, AC6.4 e AC6.7 | Revisores independentes após GREEN | Confrontar o conjunto com a opção A original e o seguimento, incluindo elegibilidade, precedência, retirada seletiva e isolamento das demais rotas. Entregar pareceres ao coordenador antes da integração. |

**Q55 B · P2 de ausências cruzadas.** Seguimento autorizado pelo coordenador, sem decisão pendente. Preservar as duas etapas anteriores.

| Critérios | Dono e predecessor | Trabalho e prova |
|---|---|---|
| AC6.2, AC6.4 e AC6.7 | Autor RED após revisão independente do desenho | Completar o mesmo teste de suspensão em `tests/f6-routes.test.mjs` com o recibo aprovado. No caso sem autorização, remover também `review.returns`. No caso sem cobertura, remover também `validation.current`. Conferir recusa, diagnóstico integral e ambos os indicadores conforme [§14.1](contracts/interface-contract.md#f6). Demonstrar `ERR_ASSERTION` pela perda omitida. |
| AC6.4 | Revisor independente antes do congelamento | Conferir vínculo, reconstrução e controles intactos de perdas isoladas e simultâneas, divergência, substituição e vínculo ausente. |
| AC6.2, AC6.4 e AC6.7 | Implementador Ship após aceite independente do RED congelado | Separar as conferências só na suspensão em `ship/lib/f6-decision.mjs`. Demonstrar GREEN no arquivo completo congelado sem mudar a decisão normal. |
| AC6.2, AC6.4 e AC6.7 | Revisores técnico e de requisitos após GREEN | Comparar os dois cruzamentos, os recortes anteriores e a autorização original da opção A. Conferir precedência, isolamento e consumo por §14.3 e entregar os pareceres ao coordenador. |

**Q55 B · P2 de retorno inutilizável.** Seguimento autorizado pelo coordenador, sem decisão pendente. Aplicar os limites operacionais abaixo.

| Critérios | Dono e predecessor | Trabalho e prova |
|---|---|---|
| AC6.2, AC6.4 e AC6.7 | Autor RED após revisão independente do desenho | No mesmo teste de suspensão de `tests/f6-routes.test.mjs`, acrescentar só a variante de `permission` com recibo e validador originais e `review.returns = {}`. Verificar inelegibilidade, `E_QUALITY:rejected:review` e ambas as perdas de [§14.1](contracts/interface-contract.md#f6). Demonstrar `ERR_ASSERTION` por `lost.validation` falso. |
| AC6.4 e AC6.7 | Revisor independente após RED | Conferir a falha e a preservação de todas as asserções anteriores antes de congelar o teste. |
| AC6.2, AC6.4 e AC6.7 | Implementador Ship após aceite independente do RED congelado | Isolar as leituras apenas em `ship/lib/f6-decision.mjs` e demonstrar GREEN no arquivo de testes completo e congelado. |
| AC6.2, AC6.4 e AC6.7 | Revisores técnico e de requisitos após GREEN | Confrontar a mudança com modo isolado, perdas de modo e perdas cruzadas. Verificar identidade inválida, ausente ou estrangeira em cada origem, diagnóstico, elegibilidade v1 e retirada conforme §14.3. Entregar pareceres independentes ao coordenador. |

No Windows, usar diretório exclusivo sob `.test-temp` para `TEMP`, `TMP`, `HOME` e `USERPROFILE`, com limpeza mesmo em falha. Limites de 25 s por arquivo e 30 s pela CLI. Pareceres com intervalos de até dez linhas inclusive. Após promoção, o coordenador integra os recortes e conduz pacote, ensaios complementares e G6.

**Planejamento original da fase.** Partir da 0.6.0 aceita e reconfirmar a base ao abrir a fase. Usar a instalação estável da `$fabrica` para coordenar. Só a distribuição candidata revisada poderá operar a nova entrega durante a transição. [Aceites](spec.md#f6) · [Arquitetura](plan.md#f6) · [Contrato](contracts/interface-contract.md#f6) · [Guia de implantação](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/releases.md#f6).

**Decisões e autorização.** O responsável aprovou Q25 e Q26 nos limites do [plano](plan.md#f6). Política v1 e prazo de 10 minutos por tentativa constam do contrato. O planejamento original cobre a fase inteira e reservou a primeira implementação a 02/04a, AC6.2 e rotas locais de AC6.7. Toda fatia de agentes é local, sem efeitos remotos. Somente o coordenador conduz ensaio, ativação e entrega após as liberações correspondentes. A versão exige decisão separada. Os demais aceites seguem nas fatias posteriores com provas locais antes de G6 e confirmação operacional nos marcos abaixo.

**F6.04d · AC6.3 · Corte atual.** O coordenador confirmou F6.01–04c aprovadas. Preservar os registros anteriores. Este draft segue para pareceres independentes de requisitos e arquitetura e revisão do [contrato](contracts/interface-contract.md#f6) antes do RED. Escopo exclusivamente local, sem escrita Git, rede, serviços ou ativação. A decisão sobre uma versão concreta continua reservada ao responsável em G6.

| Critério | Predecessor e dono | Trabalho e prova local |
|---|---|---|
| AC6.3.1 | 04b + 04c e aceite documental · autor de testes → Ship | Simular a referência Node do PR #21 e variar isoladamente a origem, base, SemVer, conteúdo misto no mesmo arquivo e classe de produto. Comparar a decisão e a ausência de queda no legado. |
| AC6.3.2 | Mesmo aceite e dados de AC6.3.1 · autor de testes → Ship | Partir do exemplo de §14.1 com revisão e execução reais da simulação. Variar um dado por vez (hash instalado, versão restaurada, destino, revisão vencida, inspeção negativa ou campo ausente). Reabrir no mesmo destino e alterar apenas `installation.observedSha256` da execução original para outro hash válido. Exigir retirada só da validação. Preservar o positivo de renovação com ensaio substituto e distinguir leitura incerta. Com par aprovado e pedido rearmado, omitir o título ou fornecer `null` ou número desde a primeira leitura. Exigir tentativa autorizada de desarme seguida de releitura, bloqueio, `success/success` e zero POST de status. Controlar título textual divergente, ausência de rearmamento e ausência de desarme fora do escopo. Recusar aprovação herdada, revisor também validador e cobertura parcial. Controlar produto sem TDD e preservar v1. |
| AC6.3.3 | Cenário elegível de AC6.3.2 · autor de testes → Ship | Observar ordem de desarme, confirmação, publicação, reutilização e última releitura. Com par aprovado, rearmar e simular desarme repetidamente sem efeito com perda isolada da validação original. Observar tentativa e releitura, retorno bloqueado sem publicar ou reutilizar verdes e uma única retirada atribuível entre retomadas. Na mesma fixture, rearmar após a revisão e manter o desarme sem efeito. Partir de `success/pending`, aplicar `delete s.proof.review.returns` e repetir a retomada. Exigir novas tentativas de desarme com releitura, bloqueio, um único POST de retirada da revisão, `failure/pending` confirmado e zero POST na repetição. Comparar com prova íntegra e com perda sem rearmamento. Preservar zero pedidos de merge de versão. |
| AC6.3.4 | Par vigente de AC6.3.3 · autor de testes no papel do coordenador | Simular no chamador a conferência externa do responsável, validade, repositório, PR, SHA e versão, sem campo de autorização no JSON. Com decisão ausente, inválida ou vencida, reter a liberação mesmo com três verdes. Com decisão válida, chamar novamente a mesma rota. Após decisão, mudar um controle ou a ponta e bloquear. Simular vencimento ou revogação durante `reconcile`. Exigir nova consulta à decisão e à hora após os três controles, sem devolver SHA se inválida. No positivo devolver apenas a ponta autorizada, sem executar merge. |

**Protocolo de AC6.3.2–3.** Após aceite documental, o autor de testes estende apenas os cenários da fixture de `tests/f6-version.test.mjs`. Preservar os controles anteriores, inclusive a autorização externa de AC6.3.4. Demonstrar com `node --test tests/f6-version.test.mjs` dois RED por asserção comportamental, um para o desarme com título inconclusivo e outro para a retirada parcial.

Revisor independente confere as duas falhas e os controles. Congelar a suíte focal antes do GREEN de produção. Após aceite do RED, o Ship aplica a regra de §14.3 aos dois casos sob TDD. Repetir a prova com `node --test --test-timeout=25000 tests/ship-run.test.mjs tests/f6-version.test.mjs` em paralelo, com teto adicional de 25 s por arquivo e 30 s por chamada da CLI. No Windows, usar `TEMP` e `TMP` exclusivos por execução dentro de `.test-temp` do projeto. Na verificação final rodar o focal por último. Revisor distinto confere o diff integral e a preservação de 04b. Reservar o simulador legado `scripts/ship-quality-cli.test.mjs` e a consolidação do pacote a F6.05, com aceites operacionais em G6.

**Segunda rodada corretiva de 04b.** O coordenador confirmou 01, 02, 03 (laboratório encerrado com retirada completa), 04a e 04c. Após o SDD aprovado, cabe ao responsável pela preparação avaliar e ratificar a prontidão documental antes do RED, sem exigir GREEN. Preservar os aceites anteriores. Somente simulação local, sem rede, publicação ou escrita Git. Ativação continua em G6.

**Autor de testes · RED após ratificação.** Estender `tests/f6-publication.test.mjs` e o transporte de `tests/ship-run.test.mjs` com poucos casos sintéticos parametrizados. Manter todas as asserções, os dois caminhos da CLI e os controles positivos. A numeração abaixo segue a ordem dos 15 registros da primeira revisão, com repetições agrupadas.

**AC6.4 · Prova de retirada por origem ([§14.3](contracts/interface-contract.md#f6)).** Após ratificação documental, o autor de testes reutiliza a matriz de `tests/f6-publication.test.mjs` com o par suspenso e a ponta novamente exclusiva. Manter os cenários anteriores. Sem reconstrução Git, com raiz verificada correspondente à prova independente vinculada e divergência de `material.revision` e `green.revision`, esperar `success/success` sem efeitos e sem reativação. Omitir `README.md` de `material.evaluated.head` deve produzir `failure/failure`. Em checkout isolado, com cópia privada íntegra e `schema_version: 2` no relatório em disco, esperar `failure/failure` com e sem `review.evidence`. Conferir revisão e validação nessa ordem e zero novas gravações na repetição. Preservar a falta exclusiva do recibo (`failure/success`), o mapa da base parcial com `EIO` ou digest divergente e todos os controles e limites. Reutilizar a preparação e, quando aplicável, o transporte em processo. Preservar os casos e a cobertura da CLI. Executar o arquivo focal por último, com margem para 25 s por arquivo no Windows.

**AC6.4 · Extensão da matriz pelo autor de testes.** Preservar as quatro asserções de regressão anteriores. Exigir o novo RED apenas para a perda com anotação na última linha. Em cada linha conferir os dois estados (revisão/validação) e a ausência de novas gravações ao repetir.

| Variação com o par suspenso | Resultado exigido | Controle |
|---|---|---|
| Em disco, `review: null` com `security.checks[0].status` igual a `FAIL` ou com `changes[0].impact` inválido (dois casos) | `failure/failure` em cada caso | Cada rejeição comum isolada retira ambos. Só revisão nula dá `failure/success`. |
| Hash malformado de `README.md` em `material.report.baseline.files`, mantendo o caminho e o digest da base | `failure/failure` | Mesmo resultado em disco. Hash válido divergente isolado mantém `success/success` sem efeitos. |
| Sem reconstrução, divergir os dois digests candidatos e manter o vínculo só pelo recibo. Repetir com e sem `proven.note` gravada antes da aprovação. Conferir o destino com `verifyTarget`. | Omitir `README.md` da ponta avaliada deve gerar `failure/failure` com uma escrita por controle. | Ponta completa mantém `success/success` sem escrita nem reativação. Em `lostF6Controls`, manter a referência compartilhada entre `expected` e `proven` do simulador e variar isoladamente cada digest do recibo. Cobrir metadados em qualquer lado e recusar vínculo com destino distinto, ausente ou inválido. |

Para essa linha, reutilizar a matriz sem novos subprocessos. Apontar `TEMP` e `TMP` apenas no processo para diretório exclusivo em `.test-temp` do projeto. Preservar dados alheios e os controles de normalização da base, estrutura por origem e diferenças de conteúdo.

Após revisão independente do RED, o responsável pelo Ship reutiliza as regras estruturais v1 nas duas cópias e aplica o vínculo de §14.3 nas comparações pertinentes. Preservar primeiro diagnóstico, elegibilidade, estabilidade da leitura e consumidores v1. Sem migração ou nova dependência. O simulador legado segue o corte de 04d acima.

| Critério | Achados | Prova no simulador existente |
|---|---|---|
| AC6.1 | 6, 10 | Usar o vínculo completo de [§14.2](contracts/interface-contract.md#f6) no positivo. Omitir, trocar ou duplicar a associação e verificar ausência de pedido. |
| AC6.2 | 15 | Blobs LF, originais mistos LF/CRLF da base em `material.baseBytes` e da ponta local. Variar bytes e atributos por árvore. Simular `check-ignore` com privado ausente dos blobs, inalterado ou modificado. |
| AC6.3, AC6.4 | 5, 7, 12 | Rascunho em `preparing` → pronto em `active` sem republicar o par. Recusar versão na entrega de produto e troca de ponta. Variar pais do merge temporário. Separar pedido armado de merge consumado, reler eventos e histórico, trocar geração ou emissor. Conferir árvore e pais do squash com divergências isoladas e CI de push sem PR, pendente e depois aprovado. |
| AC6.4 | 1, 4, 9, 13 | Exigir `--paginate` e múltiplas páginas com o outro PR só na segunda. Fechá-lo e retomar. Variar troca de PR e reabertura. Verificar suspensão durável, recusa da prova reordenada ou com metadados novos, renovação válida com outra referência e retomada idempotente. |
| AC6.4 | 2, 3, 8, 11 | Após o par, combinar P1 com falha só em `check-runs`. Observar os dois efeitos, falhar cada um isoladamente e recuperar o transporte. Contar gravações antes e depois da perda de resposta, conferir recibo e impedir retirada em ponta compartilhada. |
| AC6.5, AC6.7 | 14 e regressões | Sem `FABRICA_PROOF` nem registro, isolar `ARQUIVO.lock` e depois apenas o indício em `.github/ruleset.json`. Conferir motivo específico e legado sem ambos. Manter proteção efetiva, origem dos controles adicionais, prova local v1, diagnóstico sem dados privados e `plan` sem efeitos. |

**Revisão independente antes de GREEN.** Executar todo o recorte das duas suítes. O revisor confronta o diff original desde a base de 04b e a correção com todos os achados e as evidências locais de ativação e proteção. Exigir RED por asserção nos defeitos funcionais e controles discriminantes nas lacunas de cobertura. Falha de montagem ou importação não vale. Não incorporar material privado.

**Desenvolvimento do Ship · GREEN após aceite do RED.** Corrigir os comportamentos da matriz e repetir o recorte completo sem omissões. Preservar ordem dos efeitos, prazo, bloqueio simultâneo à espera e retomada parcial. Revisão posterior inclui o diff integral. Versão em 04d e integração com suíte completa em 05.

### Ordem de execução

A coluna **Após** lista todos os predecessores diretos da F6. A liberação de trabalho depende da evidência de saída. As letras de 04 permitem distribuir responsabilidades sem exigir quatro PRs nem quatro execuções.

| ID | Após | Responsável e resultado verificável |
|---|---|---|
| F6.01 | Entrada | Produto e arquiteto · conferir aderência às decisões de confiança, atualização estrita, automação comum e reserva da versão. Rota completa de SDD por risco alto. Preservar a base, preparar `spec.md`, `plan.md`, `tasks.md`, `contracts/interface-contract.md` e `docs/releases.md`, nessa ordem no plano. Após o draft, obter pareceres de requisitos e arquitetura. Requisitos avalia impacto funcional, cenários e limites de confiança. Arquitetura avalia fronteiras, consumidores, migração e riscos residuais. Submeter §§14.1–14.4 e exemplos à revisão independente. Sem acordo, reabrir o desenho. |
| F6.02 | 01 | Autor de testes · demonstrar em RED uma decisão local indevidamente favorável para prova de outra ponta. Chamar o handoff existente conforme §14.1 com controle válido e variar só o SHA da ponta esperada, mantendo o conteúdo. Registrar a aceitação indevida. Se já bloquear, demonstrar lacuna real equivalente de AC6.2. Erro de sintaxe, importação ou montagem não vale. Sem rede nem transporte em 02/04a. Um revisor distinto aceita teste e falha. |
| F6.03 | 01 | Coordenador · inspecionar o alvo em leitura. Com autorização específica, executar o ensaio isolado do guia com ferramentas existentes. Registrar a revisão avaliada pelo GitHub, emissor, restrições, integração automática e retorno. Incompatibilidade ou falta de prova retém 04. |
| F6.04a | 02 + 03 | Desenvolvimento · obter GREEN no mesmo teste de 02 recusando a prova incompatível e aceitando a válida. Aplicar somente a decisão local de §14.1, preservando chamadas antigas. Sem publicação, recibo operacional ou controle remoto. Cobrir entrega direta, promoção individual e consolidada. Não duplicar decisões do núcleo. |
| F6.04b | 04a | Desenvolvimento do Ship · manter a fronteira comum de entrega nova e retomada. Seguir a matriz e os predecessores da segunda rodada acima. |
| F6.04c | 02 + 03 | Responsável pelo bootstrap · usar a política e os exemplos de 01 em ciclo TDD próprio para diagnóstico, preparação, atualização e retorno, inclusive a diferença entre template e proteção efetiva. Separar a situação do Release Please. Trabalhar em paralelo com 04a e 04b em escopo isolado. |
| F6.04d | 04b + 04c e aceite documental | Responsável pelo Ship · tratar o PR de versão na mesma decisão, com prova dos gerados, pacote, retorno e autorização própria. Impedir auto-merge de versão inclusive na retomada. |
| F6.05 | 04c + 04d | Integrador · conferir bases, integrar fatias e atualizar skills, documentação e pacote. Na distribuição extraída, usar a política produzida pelo bootstrap e verificar o bloqueio por divergência, reserva em uso e retorno pendente após reinício sem adesão. Conferir diagnóstico, ativação e retorno. Fixar o diff completo e a origem da candidata. |
| F6.06 | 05 | Revisor técnico independente · analisar o diff inteiro, acessos, identidade do emissor, concorrência, compensação, privacidade e compatibilidade. Conferir também o código que receberá autoridade de publicação. |
| F6.07 | 05 | Revisor de requisitos independente · conferir o mesmo diff completo, cada AC, exemplos operacionais, recuperação e distinção entre garantia local e proteção remota. |
| G6 | 06 + 07 | Terceira instância valida os dez controles e o conjunto da fase. Produto decide sobre ativação e corte conforme os marcos abaixo. Nenhum parecer bloqueante em aberto. |

**F6.05 · Correção integrada local.** Após 04c, 04d e aceite documental independente, o autor de testes estende minimamente as fixtures abaixo. Exigir RED por causa com `ERR_ASSERTION` na observação prevista e controles positivos preservados. Após revisão independente do RED, cada responsável entrega GREEN no mesmo recorte, sem afrouxar asserções nem adicionar dependências.

| Aceite | Fixture e trabalho após RED | Prova observável |
|---|---|---|
| AC6.4 e AC6.3.2 | Ship · combinar `approvedDraft`, `revoke` e `ignoreDisable` no produto. Usar `scenario` para versão e a fixture de produto para reabertura. | Isolar pedido externo persistente e reabertura com perda. Na primeira chamada conferir desarme aplicável e releitura, retirada só da revisão e validação preservada. Repetir sem duplicação nem avanço. Controlar reabertura sem perda, destino distinto, histórico ambíguo e renovação válida. |
| AC6.4 · Retorno ao PR aprovado | Após os mesmos predecessores, o autor de testes estende a reabertura em `tests/f6-publication.test.mjs` com `approvedDraft` e `revoke`. Após aceite independente do RED, o responsável pelo Ship altera apenas `ship/lib/f6-publish.mjs` e repete o arquivo focal sem mudar os testes aceitos. | PR 41 aprovado sem eventos → 42 exclusivo na mesma ponta (IDs 55, 56) sem retirada → 41 exclusivo reaberto (71, 72) sem revisão válida. RED por `ERR_ASSERTION` na primeira chamada. Exigir só `fabrica/review` em `failure`, validação verde e depois zero publicações, ambas as chamadas recusadas com a referência original. Conferir prefixo divergente sem inferir reabertura. Reutilizar controles sem alternância, outro destino, outro emissor, renovação válida e suspensão sem destino. |
| AC6.5 e AC6.7 | Bootstrap · variar na fixture de transição cada veto a squash, inclusive entre leituras, e cada divergência apenas remota antes da adesão. | Conferir diagnóstico, proposta, aplicação e prontidão, zero escrita na recusa inicial e interrupção diante de mudança. Comparar com adesão compatível, legado confirmado e retorno autorizado. |

No Windows, executar Node com `TEMP` e `TMP` exclusivos sob `.test-temp`, sem caches residuais. Limitar a 25 s por arquivo e 30 s por CLI. Após os dois GREEN e promoção local, cabe ao coordenador conferir o pacote e provar AC6.7 interrompendo a CLI extraída após limpar a adesão e iniciando o Ship extraído em outro processo. Comprovar bloqueio, recuperação e liberação do legado só após retorno confirmado. PID simulado não cobre o reinício. O coordenador encaminha a revisão integral 06 e 07 (até dez linhas por achado) e G6 conforme o grafo. Esses aceites permanecem pendentes.

**Paralelismo.** Após 01 executar 02 e 03 em paralelo. Após ambos liberar 04a e 04c. O contrato de 01 permite que 04b avance sem aguardar o código de 04c. Mudança no contrato exige reabrir 01 para ambas as frentes. Somente 04a → 04b → 04d compartilham o caminho de decisão do Ship. O integrador aguarda o último entre 04c e 04d. Após 05 executar 06 e 07 em paralelo. Um único responsável altera arquivos compartilhados, inclusive manifesto e guias. Sem árvores isoladas, serializar escritas e paralelizar leituras. Nenhum agente de desenvolvimento recebe autoridade remota por causa do ticket.

**Disciplina por fatia.** Aplicar RED → GREEN → refatoração para cada comportamento novo, inclusive em 04c e nas correções. O autor do teste e o implementador são distintos. Reusar o teste de 02 na primeira fatia. Aceitar o mesmo teste íntegro e promover cada fatia antes de reutilizar a árvore. Se houver mais de uma, demonstrar continuidade e revisão agregada. Mudança posterior invalida as provas afetadas. Aplicar o limite de duas rodadas do Ship e encaminhar bloqueios remanescentes para decisão.

### F6.05 · Reabertura limitada de F6.01

A demanda autoriza o desenho local de [§14.1](contracts/interface-contract.md#f6). Antes do RED, requisitos e arquitetura conferem o draft após 04c e 04d, inclusive a projeção das duas frentes. Divergência de contrato ou origem sem representação mantém a decisão pendente e bloqueia execução. Publicação e ativação continuam nos marcos próprios.

| Critério | Dono e predecessor | Trabalho e prova |
|---|---|---|
| AC6.2.1 | Autor RED após aceite do desenho | Em `tests/f6-routes.test.mjs`, reusar fixture e `decideF6` sem novos imports. Parametrizar poucos casos com controle Git e local, vínculo final, vigência, troca ou falta de origem e mistura. Manter o positivo em `node --test tests/f6-routes.test.mjs`. |
| AC6.2.2 | Mesmo autor e predecessor | No positivo combinar base lateral, tentativas, intervalo documental, inclusão, remoção e ajuste explícito. Variar perda, conflito, modo e referência. Preservar a suíte existente. Completar `review.authors` na fixture local. Aceitar outro autor e repetição entre fatias com entrada única. Com referência válida, recusar omissão isolada de RED ou GREEN e colisões em caixa alterada com revisor do relatório, cada eixo e validador agregado. |
| AC6.2.3 | Mesmo autor e predecessor | Conferir perdas no positivo sem alvo por fatia e com origem ausente, isolada e junto a falha de revisão ou comum. Na suspensão, variar `approval.revision` com referência recalculada. Isoladamente esperar nenhuma retirada. Com GREEN de saída 1 antes, depois ou na própria promoção, esperar só validação. |
| AC6.2.1–3 | Ship após revisão independente do RED | Exigir RED por `ERR_ASSERTION` para autoria e retirada no focal, sem falha de importação. Congelar os testes antes do GREEN. Implementar o mínimo do plano, repetir o focal até GREEN e conferir regressões v1. Revisão independente do diff. |
| AC6.2.1–3 | Integrador após GREEN revisado e promoção local | Aplicar o roteiro do guia às quatro origens e à nova fatia. Conferir manifesto, teste legado e guias, pacote extraído, política do bootstrap e divergência simulada. Dois revisores cobrem o diff completo e validador distinto confere as origens e os dez gates. |

Usar transporte simulado. No Windows, definir `TEMP` e `TMP` exclusivos por execução sob `.test-temp` do projeto. Limitar cada arquivo a 25 s e cada chamada da CLI a 30 s.

### F6.05 · Q49 A · Execução local

A decisão do coordenador limita A à descoberta, ao diagnóstico e à compatibilidade Windows de [§§14.1 e 14.4](contracts/interface-contract.md#f6). Após aceite independente do desenho, o autor RED executa os casos abaixo. O implementador GREEN depende do RED correspondente aceito e repete a mesma prova após a mudança.

| Aceite | RED comportamental nas fixtures atuais | GREEN e conferência |
|---|---|---|
| AC6.5–7 | Em `tests/f6-transition.test.mjs`, reutilizar o ciclo e a interrupção após limpeza da adesão. Com regra restaurada, ponta nova e ambas as variáveis ausentes, confirmar bloqueio do Ship sem efeito legado. Variar conflito, vínculo inválido, leitura incerta e digest vencido. | Integrar descoberta, reserva, manifesto e delta. Conferir ausência de escrita em check, proposta e recusa, persistência sem sobrescrita, retomada e retirada só após confirmação. Verificar legado limpo e capacidades de AC6.6 inalteradas. |
| AC6.5 e AC6.7 · Limpeza | No mesmo ciclo, interromper após o marcador com e sem reserva. Verificar bloqueio do Ship sem variáveis e retomada normal com reserva. Sem ela, variar marcador ausente, destino ou proteção divergente, adesão ou lock reaparecendo e escritor concorrente. | Conferir marcador atômico sob reserva, ID e digest. Recusar sem efeitos nas variações inválidas. Com nova proposta e guarda exclusiva, só uma aplicação retira o vínculo, sem escrita remota nem adesão. Confirmar legado sem indícios. |
| AC6.5 | Nas fixtures de bootstrap e transição, variar emissor válido, ausente e distinto com regra intacta. Variar caixa no projeto e proteção independente. | Separar projeção e autoria. Conferir diferenças, prontidão, bloqueio por indício e recusa da grafia alternativa como controle. |
| AC6.2 e AC6.7 | Em `tests/ship-run.test.mjs`, parametrizar o simulador Git com raiz nativa e barras do Git for Windows para a mesma promoção válida. Conservar recusa de outra raiz e leitura de `plan`. | Canonicalizar na CLI e repetir com os dois controles sem alterar o verificador. |

Reusar asserções, sem importar módulos novos no RED ou duplicar a matriz. Antes de carregar ou executar código capaz de aplicar bootstrap, isolar `HOME` e `USERPROFILE` no temporário próprio sob `.test-temp`, inclusive nos filhos. No Windows, alterar `process.env` após iniciar o Node pode não mudar `os.homedir()`. Injetar o diretório pelo adaptador da fixture ou iniciar processo sob o perfil isolado. Conferir o diretório efetivo antes da aplicação e abortar se não for o temporário próprio. Proibida escrita no diretório pessoal real ou dependência de variável de teste no produto. Restaurar ambiente e limpar resíduos mesmo em falha. Aplicar os limites Windows acima, sem rede ou efeitos reais.

**Coordenação da fase.** Após integração de A e B, cabem ao coordenador autoria histórica, rastreabilidade, reinício das CLIs extraídas em processos distintos com ambiente isolado, revalidação integral e decisão de G6. Não executar o script privado antigo com a candidata.

### F6.05 · Q50 A · P1 local de AC6.5 e AC6.7

Decisão do coordenador em [§14.4](contracts/interface-contract.md#144--contrato-do-release-bootstrap). Sem decisão funcional pendente. A execução depende de revisão independente do desenho.

| Critério | Dono e predecessor | Trabalho e prova |
|---|---|---|
| 5 | Autor RED após aceite do desenho | Primeiro, na fixture de `tests/f6-transition.test.mjs`, interromper na primeira releitura de `setup` com lock, sem política e sem mudança remota. Em ponta nova, provar que o controle explícito bloqueia e exigir bloqueio sem variáveis. Capturar `ERR_ASSERTION` pela admissão indevida do legado, sem imports novos nem falha de preparação. |
| 5–7 | Autor RED após a reprodução | Parametrizar o mesmo ciclo com o corte antes do lock. Verificar bloqueio também em `reconcile`, política anterior, dono ativo, digest antigo recusado, nova proposta com dono ausente, exclusão e confirmação final. Reusar controles de conflito, incerteza, ausência de escrita e preservação do vínculo anterior. |
| 5–7 | Implementador GREEN após RED aceito | Integrar descoberta exclusiva, comparação do digest, normalização e retomada. Repetir sem relaxar asserções. Conferir uma única conclusão, vínculo estável sem lock, desfazimento próprio na divergência e bloqueio contínuo até confirmação ou desfazimento seguro. Preservar os casos Q49 de migração e retorno. |
| 7 · Q51 A | Autor RED após revisão independente e aceite do desenho | Parametrizar o controle de renomeação em `tests/f6-transition.test.mjs`. Sob lock na primeira releitura, variar separadamente o ID de `/user` e o surgimento de `preparing` da referência do lock imediatamente antes do segundo `lstat` da política sob reserva. Confirmar cada intervenção e obter `ERR_ASSERTION` por causa na expectativa funcional, sem falha de preparação. Exigir pendência, lock e vínculo preservados, registro concorrente intacto ou ausência mantida, nenhuma escrita remota e bloqueio no Ship e em `reconcile` sem ambas as variáveis. |
| 7 · Q51 A | Implementador GREEN após aceite dos dois RED | Aplicar a comparação de origem de [§14.4](contracts/interface-contract.md#144--contrato-do-release-bootstrap) antes de desfazer. Repetir os casos e conferir a ordem de limpeza na renomeação isolada. Conferir a mesma comparação para alteração e desaparecimento de política anterior. Reusar controles Q49 e Q50 de posse, incerteza, retomada e propostas e recusas sem efeitos, sem duplicar a matriz nem relaxar asserções. Q49 B permanece separada. |

Aplicar o isolamento acima, com `TEMP`, `TMP`, `HOME` e `USERPROFILE` em diretório exclusivo sob `.test-temp` antes dos testes. Limpar só temporários próprios. Limites de 25 s por arquivo e 30 s por CLI. A prova externa das CLIs isoladas em processos separados cabe ao coordenador.

### F6.05 · Q49 B · Retomada e acompanhamento

Preservar A e as correções de aquisição e recuperação. Sem decisão funcional aberta. A execução local depende de revisão independente do desenho e autorização local. Aplicar [§§14.2–3](contracts/interface-contract.md#f6).

| Critério | Dono e predecessor | Trabalho e prova local |
|---|---|---|
| AC6.4 | Autor RED após autorização | Em `tests/f6-publication.test.mjs`, variar `approvedDraft` com ponta compartilhada e suspensão sem destino. Recuperar exclusividade do mesmo PR com e sem fechamento e reabertura, oferecendo renovação válida. Só com reabertura exigir recusa inicial, mesma referência, zero sucessos e nenhum avanço. Com revisão revogada retirar só revisão, sem repetição. Conferir renovação posterior, renovação imediata sem reabertura e controles de destino distinto, prefixo divergente e prova incerta. |
| AC6.3.2–3 | Autor RED após autorização | Em `tests/f6-version.test.mjs`, variar origem interna e externa do PR armado, inclusive divergência isolada de ID ou nome. Conferir recusa sem desarme nem status fora do alvo, inclusive em falha. Para Q52 A, reutilizar a parametrização e o transporte de `tests/ship-run.test.mjs`. Após leitura interna armada, variar só a segunda consulta de proteção (permissão perdida ou leitura indisponível) ou a segunda leitura do PR (falha ou identidade alterada). Conferir recusa, zero desarmes e zero POST de status. Demonstrar RED por `ERR_ASSERTION`. Com autoridade e alvo estáveis exigir uma tentativa e releitura. Reusar controles de título inconclusivo, perda, retirada independente e recuperação sem duplicar matrizes nem alterar asserções existentes. |
| AC6.1 e AC6.4 | Autor RED após autorização | Parametrizar relógio e matriz de `quality` de publicação. Com CI em curso, confirmar latência virtual de 0 ou 20000 ms só na primeira leitura após o par, expiração em 600000 ms sem merge e retomada verde sem republicar. Com lista sem o controle, `skipped` ou conclusão desconhecida, conferir recusa sem espera nem pedido. Conservar `neutral` e sucesso. |
| AC6.1, AC6.3.2–3 e AC6.4 | Implementador Ship após aceite independente do RED | Demonstrar antes do GREEN falhas por asserção funcional e controles já verdes. Congelar as provas, aplicar o plano de B e repetir o focal completo. Em Q52 A alterar apenas a confirmação do desarme em `ship/lib/f6-publish.mjs`, preservando os demais controles de produto, versão e prazo. Após promoção local, o coordenador repete os simuladores independentes e a suíte de publicação na integração. |
| Mesmos critérios | Validador independente após GREEN | Conferir focal, dez controles, documentação, inventário limpo e risco alto. Submeter à autorização local. Cada achado cita no máximo dez linhas inclusive. Relatório e contexto conjuntos de F6, pacote, reinício, autoria, revisão integral e G6 permanecem com o coordenador. |

**Preparação do RED.** Reusar o simulador de `tests/ship-run.test.mjs` para transporte e latência em memória sem registrar suítes duas vezes. Manter cada prova de CLI em processo real. Nas dez variantes que só alteram `quality.json` ou `quality-context.json`, avaliar no cache existente um prefixo dedicado de aprovação e suspensão idêntico. Preservar a raiz vinculada ao recibo, copiar prova, recibo e estado remoto por caso, serializar mutações e restaurar os bytes originais em `t.after`. Manter raiz exclusiva para `EIO`. Limitar a otimização à preparação, sem alterar produto, ordem causal, tempos, casos ou asserções.

**Focal completo no RED e ao final do GREEN.** Executar em paralelo `node --test --test-timeout=25000 tests/f6-publication.test.mjs tests/f6-version.test.mjs tests/ship-run.test.mjs`. Antes de iniciar cada execução, inclusive no Windows, apontar `HOME`, `USERPROFILE`, `TEMP` e `TMP` para diretório exclusivo sob `.test-temp`, herdado pelos filhos. Impor 25 s por arquivo e 30 s no total pela CLI. No processo supervisor, garantir em `finally` o encerramento dos filhos e a limpeza do diretório próprio mesmo se Node atingir o teto. Conferir o inventário. Sem rede, serviço ou provas privadas do bootstrap.

### F6.05 · Q53 A

Decisão do coordenador sem questão funcional aberta. Após pareceres independentes de requisitos, arquitetura e contrato e autorização local, o autor RED demonstra `ERR_ASSERTION` por causa com o mínimo de variações nas fixtures existentes. Cada dono GREEN depende do aceite independente do RED correspondente e repete o focal congelado.

| Critério | Dono e trabalho | Prova |
|---|---|---|
| AC6.5 | Bootstrap · alinhar emissor ao Ship | Em `tests/f6-transition.test.mjs`, variar caixa dos dois status sobre sucesso antigo e homônimos cruzados entre páginas. Conferir emissor, ativação e prontidão bloqueados e preservar positivos e ordem. |
| AC6.4 | Ship · apurar perdas separadas | Em `tests/f6-routes.test.mjs`, isolar gate negativo em cada origem, ambos com digest divergente e decisão negativa com divergência anterior. Conferir só perda de validação, primeiro motivo v1 e divergência sem perda. Reusar controle de retirada sem repetição. |
| AC6.3.1–3 | Ship · confirmar componente antes do desarme | Em `tests/f6-version.test.mjs`, armar o PR e variar componente e leitura inconclusiva, inclusive em erro. Exigir zero desarme e status fora do alvo. Reusar positivos de título inconclusivo, releitura, retirada e produto. |
| AC6.2, AC6.3 e AC6.7 | Autor do guia · após definição de §14.2 | Conferir passo 5 em mesa com número atribuído só ao abrir, PR existente, ponta incerta e ferramenta indisponível. Nos dois últimos suspender sem novos efeitos. |

No Windows, isolar `TEMP`, `TMP`, `HOME` e `USERPROFILE` em diretório exclusivo sob `.test-temp` e limpar inclusive em falha. Limites de 25 s por arquivo e 30 s pela CLI. Após promoção local, pacote, ensaios complementares, publicação, revisão integral e G6 ficam com o coordenador.

### F6.05 · Q54 A

AC6.1 e AC6.5 definidos pelo coordenador em [§§14.2 e 14.4](contracts/interface-contract.md#f6), sem decisão pendente. Aplicam-se os limites, isolamento, limpeza e responsabilidades após promoção da Q53.

| Critério | Dono e predecessor | Trabalho e prova local |
|---|---|---|
| AC6.5 e AC6.1 | Autor RED após revisão independente do desenho e autorização local | Parametrizar as fixtures de `tests/ship-run.test.mjs` e `tests/f6-publication.test.mjs` com poucos casos. Reproduzir `quality` aprovado mais `Quality` de outra origem na ponta e no temporário, incluindo páginas distintas. Variar grafia isolada com outra árvore válida nos dois sentidos e colisão no integrado. Demonstrar RED por `ERR_ASSERTION` sobre pedido ou confirmação indevida. |
| AC6.1 e AC6.5 | Implementador Ship após aceite independente do RED | Ajustar só a seleção em `ship/lib/f6-github.mjs`. Repetir os dois arquivos completos sem efeitos reais. Conferir ausência de auto-merge nos bloqueios e de confirmação indevida no integrado. Preservar asserções e reusar positivos da ponta, do temporário e do push, incluindo ausência real e um check por árvore. |

### F6.05 · Q55 A

Dois P1 definidos pelo coordenador em [§§14.2 e 14.4](contracts/interface-contract.md#f6), sem decisão pendente. Execução local após revisão independente do desenho e autorização. Herdar da Q53 isolamento Windows, limpeza inclusive em falha, limites de 25 s por arquivo e 30 s pela CLI e atribuições do coordenador após promoção.

| Critério | Dono e predecessor | Trabalho e prova local |
|---|---|---|
| AC6.5 e AC6.7 | Autor RED após autorização acima | Em `tests/ship-run.test.mjs`, variar a caixa dos dois status na ponta e observar pedido indevido no simulador. Cobrir colisão e leitura inválida. Preservar legado limpo com CI pendente e recusa de `reconcile`. |
| AC6.1, AC6.4 e AC6.5 | Autor RED após autorização acima | Em `tests/f6-publication.test.mjs`, após squash, variar status `Quality` no integrado, check do par ou duplicata na ponta e página indisponível. Verificar suspensão, ausência de confirmação, efeitos e reenvio. Reusar positivos de temporário e push sem PR. |
| AC6.1, AC6.4, AC6.5 e AC6.7 | Implementador Ship após aceite independente dos dois RED por `ERR_ASSERTION` | Ajustar apenas os dois módulos do plano. Repetir ambos os arquivos completos sem enfraquecer asserções. Nas duas fases, usar poucos casos parametrizados, cache de `approved`/`approvedDraft` quando aplicável, sem atrasos adicionais nem serviços externos. |
| AC6.1, AC6.4, AC6.5 e AC6.7 · P2 | Autor RED após revisão independente do desenho e autorização local | Nas duas fixtures acima, parametrizar SHA divergente no legado, seleção e confirmação. Verificar bloqueio mesmo em check não selecionado. Nas recusas pós-merge existentes, exigir causa, merge ocorrido e confirmação pendente, recibo suspenso e nenhum novo efeito remoto. Demonstrar `ERR_ASSERTION` nos dois P2. Reusar cache e controles positivos. |
| AC6.1, AC6.4, AC6.5 e AC6.7 · P2 | Implementador Ship após aceite independente do RED P2 | Aplicar o plano e repetir os dois arquivos completos sem relaxar asserções. No GREEN, acrescentar só as duas linhas de `vitest55/tests/legacy-github.mjs` em `tests/legacy-github.mjs` para `/commits/<ponta>/check-runs?filter=latest&per_page=100` devolver `[{"total_count":0,"check_runs":[]}]`. Manter o erro padrão. |
| AC6.5 e AC6.7 · Compatibilidade | Coordenador após promoção local | Repetir Vitest e comparar com o controle isolado de 106 aprovações e uma omissão. Conferir integração, pacote, ensaios complementares e G6. |
| AC6.1, AC6.4, AC6.5 e AC6.7 · Precedência | Autor RED após revisão independente do desenho autorizado | Acrescentar um caso à matriz de squash em `tests/f6-publication.test.mjs`. No integrado, usar `checkNames` para `fabrica/review` e `secondCheck` para `quality` com `secondCheckSha = headSha`. Exigir `ERR_ASSERTION` pela causa esperada de homônimo. Manter o caso simples, os casos de `lint` e as asserções de merge consumado, pendência, suspensão, ausência de confirmação, efeitos e reenvio. |
| AC6.1, AC6.4, AC6.5 e AC6.7 · Precedência | Implementador Ship após aceite independente do RED | Alterar apenas `ship/lib/f6-github.mjs` conforme o plano. Demonstrar GREEN no arquivo completo dentro dos limites acima, sem alterar outros testes ou simuladores. Revisores independentes conferem o conjunto após GREEN, incluindo `f6-colisoes-de-contexto` e `f6-confirmacao-de-ci`, antes da promoção local. |

Seguimento autorizado pelo coordenador, sem decisão pendente. Manter os limites acima com diretório curto exclusivo sob `.test-temp` para `TEMP`, `TMP`, `HOME` e `USERPROFILE` no Windows. Limpar inclusive em falha. Limitar cada achado dos pareceres a dez linhas inclusivas.

### F6.05 · Q56 A

Decisão do coordenador em [§14.4](contracts/interface-contract.md#144--contrato-do-release-bootstrap), sem decisão pendente. Execução local após revisão independente do desenho e autorização. As provas de Q56 e Q57 já incorporadas ficam rastreadas abaixo. Os dois arquivos e módulos dessa etapa não definem o escopo de Q58.

| Critério | Dono e predecessor | Trabalho e prova |
|---|---|---|
| 1 · AC6.5 e AC6.7 | Autor RED após autorização | Em `tests/ship-run.test.mjs`, cobrir entrada ausente ou contraditória em lista aninhada na leitura inicial e na releitura. Exigir recusa sem pedido. Preservar vazio, `strict` divergente, prioridade F6 e positivo com detalhe enriquecido e revisão independente. |
| 2 · AC6.5 | Autor RED após autorização | Em `tests/f6-bootstrap.test.mjs`, provar a decisão local de `decideF6` sem transporte. Variar só `snapshot.project` com os pares do cenário 2 e regra efetiva válida. Exigir bloqueio sem efeito na proposta e aplicação de `setup` e `upgrade`. Preservar casos de regra efetiva inválida, nome inválido, extra legítimo, projeto ausente e retorno autorizado. |
| 1–3 · AC6.5 e AC6.7 | Implementador após aceite independente de um RED por causa com `ERR_ASSERTION` | Limitar RED aos dois arquivos acima, com controle positivo por causa. No GREEN alterar apenas os dois módulos do plano. Repetir ambos os arquivos completos até GREEN, sem relaxar asserções nem presumir comportamento do servidor. Revisão independente antes da promoção. |
| 1–3 · AC6.5 e AC6.7 | Coordenador após promoção local | Conferir integração, pacote, CLI, ensaios complementares, Vitest e G6. |

**Q58 A · Critério 4 · AC6.5 e AC6.7.** Decisão do coordenador confirmada, sem questão aberta. Execução local após revisão independente do desenho e autorização.

| Dono e predecessor | Trabalho e prova atual |
|---|---|
| Autor RED após autorização | Estender apenas a matriz de `tests/ship-run.test.mjs`. Combinar entrada correta e mesmo `id` com outro `login` nas duas ordens, na primeira leitura e só na releitura. Exigir uma ou duas leituras conforme o caso, saída 1, `proteção clássica inconsistente` e nenhum pedido. Obter RED por `ERR_ASSERTION` com positivos aprovados para usuário adicional distinto e enriquecimento legítimo. |
| Implementador após aceite independente do RED | GREEN só em `ship/lib/f6-github.mjs`. Repetir o arquivo de teste inteiro sem relaxar asserções. Preservar bootstrap e demais controles. |
| Revisores independentes após GREEN | Conferir o critério 4 e §14.4 nos dois lados, inclusive extras e listas aninhadas, sem fusão de entradas nem unicidade global. Conferir prioridade F6 e compatibilidade v1 antes da promoção. |
| Coordenador após promoção local | Conduzir integração, pacote, CLI, ensaios complementares, Vitest e G6. |

No Windows, isolar `TEMP`, `TMP`, `HOME` e `USERPROFILE` em diretório curto exclusivo sob `.test-temp`. Limpar mesmo em falha. Limites de 25 s por arquivo e 30 s pela CLI. Cada achado de parecer cobre até dez linhas inclusive.

**F6.05 · Q59 A · Q60 A · Q61 A · Q62 A · Q63 A · Q64 A · Q65 A · §§14.2–4.** Sem decisão aberta. Na revisão `96dbd926`, o coordenador autorizou a correção local de 1c pela causa comum e classificou como P1 o caso que mantém ambas as aprovações e o pedido armado após reprovação explícita. Em `cba83ece`, a atribuição Q62 A estende a mesma regra à suspensão e à concorrência (1d). Em `91de1185`, Q63 A autoriza 1e–1g conforme os pareceres técnico e de requisitos. Em `1fe698aa`, o coordenador autoriza Q64 A local para 1e (P1), 1f e 1h (dois P2). Q64 permanece bloqueada (181/184 e prazo excedido). Preservar os sete arquivos de referência e os registros anteriores, sem aproveitar o aceite do RED defeituoso. Q65 A autoriza estabilização local desde `1fe698aa`, mantendo Q26 e Q45. S1 concluiu o diagnóstico, sem aprovação de produto. S2 consolida o SDD nos cinco documentos com autor único e revisão independente antes de `RED_REVISION`. Para esta fatia prevalecem o escopo e o comando abaixo sobre os focais históricos. Não há autorização de integração remota. Em `2797772f`, os pareceres técnico e de requisitos bloquearam S3. O coordenador autorizou o seguimento local dos três P2 de diagnóstico (1h comum aos dois pareceres e dois casos de 1f). Em `b9899c8f`, os dois pareceres somam quatro P2 distintos. A prova conjunta em `conjunto65b.json` sanou o de medição nessa base (191/191 em 15,95 s). O coordenador autorizou o seguimento local dos três restantes até o fim da limpeza. Para esta rodada prevalecem as linhas S3 de 1f e 1h abaixo.

| Critério | Dono e predecessor | Trabalho e prova |
|---|---|---|
| 1–2 · AC6.4 e AC6.5 | Autor RED após revisão independente do desenho | Preservar as matrizes existentes de publicação, Ship e bootstrap. Manter troca de emissor, perdas isolada e comum, exclusividade e suspensão (1a), merge (1b), contradição com e sem falha de gravação, erro genérico, histórico indisponível e retirada dupla válida sem bytes (1c). Em 2, manter bloqueio por usuário ausente ou trocado e aceite do enriquecimento coerente na proposta e aplicação. |
| 1a, 1c–1d e 3 · AC6.4 e AC6.7 | Autor RED após conferir os controles | Na matriz de publicação, preservar Q61 (intenção antes do POST e contradição sem histórico). Reusar a matriz com pedido armado. Injetar `EIO` único antes da substituição ao gravar `revoked` e `withdrawal` após reprovação e em `suspend(null)` na terceira leitura de 1a. Exigir zero novos POSTs, pendência e invalidação duráveis, desarme confirmado e retomada sem repetição nem prova vencida. Alterar o recibo durante a leitura da prova e exigir preservação sem desarme. Manter os três casos de Q62 como controles. |
| 1e–1g e 3 · AC6.4 e AC6.7 | Autor RED após conferir os controles | Na matriz preservada de Q63, injetar `EIO` único antes e depois da primeira substituição sem recibo (P1) e da confirmação histórica na retomada `conflict-offline` (P2). Conferir primeira imagem, recusa sem eventos com prova antiga, renovação válida, aviso em stderr, realinhamento, desarme autorizado e ausência de repetição. Nos P3, conferir stderr distinto para divergência e reserva perdida sem efeitos, e limpeza após escrita parcial e falha de sincronização com preservação de terceiros e reservas. Preservar esses casos como controles de Q63. |
| 3 · AC6.7 | Autor RED antes da execução | Manter raiz física exclusiva antes da aprovação para `EIO` do mapa parcial (`disk-read`), sem compartilhar a raiz mutável de `disk`. Reduzir a preparação redundante das fixtures no RED para obter folga real nos limites abaixo, conforme Preparação do RED. Manter persistência real, processos CLI, cobertura e asserções sem infraestrutura nova. |
| 1e, 1f, 1h e 3 · AC6.4 e AC6.7 | Autor RED após revisão independente do desenho e preparação dos controles | Provar 1e com pedido armado sem recibo, sem erro e com `EIO` único antes/depois. Conferir ordem, primeira imagem, reserva, desarme, recusa sem eventos e renovação. Controlar leitura falha e falta de autoridade. Em 1f combinar as duas falhas de `conflict-offline` com desarme ineficaz e exigir ambos os avisos, realinhamento e contagem de POSTs. Em 1h variar recibo e reserva durante `confirmMerge`, conferir as três informações em stderr, sigilo e ausência de efeitos. Reproduzir por asserção os três achados desde a base íntegra, com controles verdes. |
| 3 · AC6.7 | S2 · Autor RED após aceite do SDD, antes de medir | Partir da cópia Q64. Manter em `tests/f6-publication.test.mjs` os casos 1–64 e 145–184 e mover só 65–144 de `S1-perfil65.json` para `tests/f6-suspension.test.mjs`. Só esses dois arquivos. Reusar auxiliares com registro único como em `ship-run`. Conferir nomes e multiplicidades dos 184, controles, isolamento EIO, processos reais e asserções intactas. Corrigir `observeList` para não copiar serialização presa ao PR original. Verificar fora do produto que as páginas serializadas contêm números de PR distintos no mesmo SHA e que o observador registra a leitura. |
| 1e e 3 · AC6.4 e AC6.7 | S2 · Autor RED após preparar as duas suítes | Acrescentar caso mínimo sem `observeList`. Desarmar de fato, conferir recibo inelegível sem suspensão, rearmar e compartilhar. Exigir suspensão antes do novo desarme único confirmado, zero POSTs e zero auto-merge em duas retomadas exclusivas sem eventos com prova antiga e renovação válida aceita. Medir `RED_REVISION` conjunto, distinguir causa de produto de erro de fixture ou prazo. |
| 1a, 1c–1h e 3 · AC6.4 e AC6.7 | S3 · Implementador após aceite independente do RED revisado | Em `GREEN_FIX`, generalizar a consulta única por observação e a comparação de geração antes das saídas por desarme, recuperar a suspensão antes do desarme independente e preservar avisos compostos na retirada e no merge (§§14.2–3) somente em `ship/lib/f6-publish.mjs`, preservando §14.2 e separando persistência de autorização para continuar. Cronometrar GREEN integral nas mesmas duas suítes. |
| 3 · AC6.7 | Coordenador após GREEN inicial | Disponibilizar `tempo65a.json` e `S2-cobertura65.json` em `.factory/runs/f6-operacao` antes dos pareceres finais. Preservar a referência histórica de Q64 a `tempo64a.json`. |
| 1h, 1f e 3 · AC6.4 e AC6.7 | S3 · Autor RED após revisão independente do SDD atualizado | Só em `tests/f6-publication.test.mjs`, estender as matrizes existentes sem novo mecanismo nem produto cartesiano. Manter os 109 casos de `S3-cobertura65.json` com nomes, ordem e multiplicidade. Provar por asserção o mínimo por causa. Em 1f variar imagem ou reserva durante a releitura com pedido ativo ou leitura falha e, separadamente, combinar conflito de escrita com merge observado e persistência falha. Em 1f/1h provocar falha ao conferir ou liberar a reserva após recusa composta. Demonstrar cada perda em stderr, conferir causas e avisos aplicáveis, sigilo, terceiros intactos e ausência de efeito indevido ou repetido. |
| 1h, 1f e 3 · AC6.4 e AC6.7 | S3 · Implementador após aceite independente desse RED | Só em `ship/lib/f6-publish.mjs`, conferir o estado local final, preservar o aviso de merge antes da gravação e compor as recusas até a liberação da reserva. Exigir GREEN integral de publicação, mantendo ordem, escopo, reserva, realinhamento e confirmações. |
| 3 · AC6.7 | S3 · Coordenador após esse GREEN | Repetir publicação e suspensão juntas pelo comando conjunto abaixo e repetir os controles anteriores. Registrar a execução conjunta, tempos e cobertura em `conjunto65c.json`, `tempo65c.json` e `S3-cobertura65c.json` em `.factory/runs/f6-operacao/` antes dos pareceres. Preservar os registros anteriores. |
| 1–3 · AC6.4, AC6.5 e AC6.7 | Revisores independentes após GREEN e registro do coordenador | Em S3 conferir primeiro os três registros novos, cobertura e tempos contra a CLI. Sem evidência manter AC6.7 bloqueado. Revisar Q65 e Q64 junto com Q59–63 e controles anteriores, preservando Q26, Q45 e Q58, precedência, origens e retorno histórico. Conferir por inspeção falha antes e depois da substituição, modificação alheia, reserva, suspensão, `checkReceipt`, desarme e retomada sem repetição. Limitar cada achado a dez linhas inclusive. |
| 1–3 · AC6.4, AC6.5 e AC6.7 | S3 · Coordenador após pareceres independentes favoráveis da fatia | Conferir a revisão candidata e as provas antes de promover localmente. Pendências impedem promoção. |
| AC6.1–7 | S4 · Coordenador após promoção local | Conferir pacote, ensaios complementares, integração local e Vitest. Só então encaminhar o conjunto a F6.06 e F6.07 e, após os dois pareceres, a G6 conforme os gates vigentes. |

**F6.05 · S3 · Q66 A · Ciclo único local.** Na base `df5904e0`, os pareceres técnico e de requisitos bloquearam a candidata com quatro P2 distintos. O coordenador autorizou este ciclo para os quatro, mantendo Q26 e Q45. Para esta rodada prevalece a sequência abaixo sobre os registros históricos de Q65. Sem nova decisão de produto pendente. Novo bloqueio, P0/P1 ou mudança de escopo interrompe o ciclo para decisão do coordenador.

| Critério | Dono e predecessor | Trabalho e prova |
| --- | --- | --- |
| Q66.1 · AC6.4/7 | Autor RED após revisão independente do SDD | Estender minimamente as matrizes de intenção e resposta contraditória com desarme ativo ou releitura falha. Exigir causa e ambas as pendências, conferir POSTs e tentativa única. Conservar a retomada histórica. |
| Q66.2 · AC6.4/7 | Mesmo RED após revisão do SDD | Na recuperação por compartilhamento, falhar o transporte da releitura. Exigir os dois avisos seguros, zero POSTs e uma tentativa. |
| Q66.3 · AC6.4/7 | Mesmo RED após revisão do SDD | Injetar leitura final falha separadamente em recibo e reserva intactos. Conferir causa, avisos acumulados e proteção de efeitos e remoção. Manter controles de conflito, ausência, terceiros e limpeza. |
| Q66.4 · AC6.7 | Mesmo RED após revisão do SDD | Caso 47 com `EIO` em `unlinkSync`. Exigir em stderr a falha de liberação de §14.3 e rejeitar perda, falha de conferência e sucesso. Preservar prefixo, causas, sigilo, tentativa e reserva intacta. Este reforço já deve passar. |
| Q66.1–4 | Autor RED após ajustar somente `tests/f6-publication.test.mjs` | Medir publicação conforme abaixo. Demonstrar falha de asserção por causa em Q66.1–3, controles verdes e 114 nomes em ordem e multiplicidade de `S3-cobertura65c.json`. |
| Q66.1–4 | Autor GREEN após RED causal conferido | Corrigir as causas comuns inclusive na recuperação somente em `ship/lib/f6-publish.mjs`. Repetir a medição de publicação com GREEN integral e cobertura preservada. |
| Q66.1–4 | Coordenador após GREEN | Repetir publicação e suspensão juntas e controles Ship e bootstrap. Disponibilizar `conjunto66a.json`, `tempo66a.json` e `S3-cobertura66a.json` em `.factory/runs/f6-operacao` antes dos pareceres. |
| Q66.1–4 | Revisores técnico e de requisitos independentes após os três registros | Conferir a mesma candidata, tempos, cobertura e contrato. Cada achado cobre até dez linhas inclusive. Promoção local condicionada aos pareceres favoráveis. Pacote, ensaios complementares, integração, Vitest e G6 ficam com o coordenador após promoção, conforme S4. |

**F6.05 · S3 · Estabilização após Q66 · AC6.4/7.** Na base `f29808b4`, os pareceres técnico e de requisitos ficaram `BLOCKED` (A comum, B e C técnicos). O coordenador autorizou a sequência local abaixo para os três P2, preservando Q26 e Q45. Sem decisão de produto pendente. Lacuna de entendimento ou contrato volta ao coordenador antes de executar.

| Critério | Dono e predecessor | Trabalho e prova |
| --- | --- | --- |
| I1–I7 | Arquitetura e requisitos após rascunho | Antes de RED, percorrer os caminhos do plano até a limpeza, confrontar solução e propriedades com §14.3 e consolidar lacunas. Verificar viabilidade sem exigir implementação. |
| A · I1–2, I6–7 | Autor RED após conferência e resolução das lacunas | Na terceira consulta de destino, antes do POST, introduzir compartilhamento e falhar a releitura após desarme. Exigir todos os avisos de I1–2, contagens e sigilo. |
| B · I1–2, I6 | Mesmo RED após conferência | No caso 9, substituir a prova genérica de pendência pela causa e pendência específicas de I2, excluir retirada pendente e conferir o efeito confirmado sem repetição. |
| C · I3–4, I6 | Mesmo RED após conferência | Trocar o recibo regular por diretório na releitura. Exigir divergência e diretório intacto. Contrastar com objeto inicial inválido e leitura inconclusiva. |
| I1–I7 | Autor RED após A–C | Apenas `tests/f6-publication.test.mjs`. Estender matrizes pelo mínimo por causa, sem produto cartesiano. Cronometrar publicação pelo comando abaixo. Demonstrar falha de asserção específica em cada P2. Preservar controles de prefixo, limpeza (47), sigilo e os 114 nomes em ordem e multiplicidade de `S3-cobertura66a.json`. |
| I1–I7 | Autor GREEN após RED causal conferido | Apenas `ship/lib/f6-publish.mjs`. Aplicar o plano e repetir publicação cronometrada com testes congelados. Exigir GREEN integral, ordem e unicidade dos avisos, controles e cobertura preservados. |
| I1–I7 | Coordenador após GREEN | Repetir publicação e suspensão juntas e controles Ship e bootstrap. Antes dos pareceres disponibilizar `conjunto67a.json`, `tempo67a.json` e `S3-cobertura67a.json` em `.factory/runs/f6-operacao/`. |
| I1–I7 | Revisores técnico e de requisitos após os três registros | Aplicar §14.1 ao diff integral de cada candidata. Só o coordenador conduz pacote, integração, Vitest e G6 após promoção local. |

Uma revisão final e no máximo uma corretiva se houver progresso. Exigir dois pareceres positivos independentes entre si e dos autores sobre a mesma revisão. Nunca aceitar `BLOCKED`. P0/P1 bloqueiam. Parar em novo P0/P1 ou mudança de escopo. P2 bloqueia parecer por violação de aceite obrigatório com reprodução ou caminho demonstrável. Apontar critério, condição e consequência, com intervalo de até dez linhas inclusive por achado. Justificar e registrar demais P2/P3 no acompanhamento sem exigir ajuste cosmético. Sem escrita Git, rede, serviços, Progress, delegação ou ensaios privados. Aplicar o isolamento, limpeza e limites abaixo em cada fase.

**F6.05 · S3 · Corretiva única `d2aa6ec3` · AC6.4/7.** Em `f6-diagnosticos-por-fato`, A–C resolvidos. Pareceres `BLOCKED` de requisitos (quatro P2) e técnico (dois P2), com caso 46 comum. O coordenador autorizou esta última sequência local para cinco cenários de três origens. Sem decisão de produto pendente. Lacuna contratual volta à coordenação antes de RED.

| Critério | Dono e predecessor | Trabalho e prova |
| --- | --- | --- |
| I1–I7 | Arquitetura e requisitos após rascunho | Conferir todos os caminhos do plano e a composição única contra §§14.1 e 14.3, Q26 e Q45 antes de RED. |
| I1, I2, I5 | Autor RED após ambas as conferências e resolução das lacunas | Fortalecer 46 com `E_QUALITY:rejected:review` e demais avisos. Simular CI pendente com conflito ao salvar. Conferir prefixo, curto-circuito, ordem, unicidade, saída normal e ausência de falso sucesso. |
| I1, I2, I6, I7 | Mesmo RED após conferências | Simular impedimento de política antes do POST e no desarme após retirada confirmada, incluindo reconferência interna. Conferir causa, releitura, contagens, sigilo e pendências exatas. |
| I3, I4, I6 | Mesmo RED após conferências | Na primeira suspensão, introduzir diretório após ausência comprovada. Exigir divergência e diretório intacto. Manter controles inicial inválido, leitura inconclusiva e troca de arquivo regular. |
| I1–I7 | Autor RED nas três matrizes acima | Só `tests/f6-publication.test.mjs`, extensão mínima por causa. Demonstrar RED por asserção em cada origem. Preservar A–C, controles e 114 nomes na ordem e multiplicidade de `S3-cobertura67a.json`. |
| I1–I7 | Autor GREEN após RED causal conferido | Só `ship/lib/f6-publish.mjs` conforme plano, testes congelados. Exigir GREEN integral. Cronometrar publicação em ambas as fases conforme abaixo. |
| I1–I7 | Coordenador após GREEN | Repetir publicação e suspensão juntas e controles Ship e bootstrap. Disponibilizar `conjunto67b.json`, `tempo67b.json` e `S3-cobertura67b.json` em `.factory/runs/f6-operacao/`. |
| I1–I7 | Revisores técnico e de requisitos após os três registros | Uma única rodada final independente na mesma revisão integral. Exigir dois `PASS` para promoção local. Manter bloqueios, evidência, intervalos e registro de P2/P3 acima. Parar também sem convergência. Só então, após promoção, pacote, integração, Vitest e G6 pelo coordenador. |

Mantêm-se as restrições de execução acima e o isolamento e limites abaixo.

No seguimento S3, medir publicação em RED e GREEN com `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-publication.test.mjs`, registrando versão e tempos em cada fase sob os mesmos limites e isolamento. A execução conjunta cabe à coordenação após GREEN. Na estabilização inicial de S2 e S3 executar em paralelo, numa chamada por fase, `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-publication.test.mjs tests/f6-suspension.test.mjs`. Informar contagens TAP, linhas alteradas, razões das mudanças e localização das falhas, além das medições abaixo. Usar o mesmo comando nas duas fases. Conferir invariantes de ordem, geração, escopo, autoridade, elegibilidade e compatibilidade por inspeção e matrizes existentes. Acrescentar prova por causa, sem um teste por regra.

No Windows, isolar `TEMP`, `TMP`, `HOME` e `USERPROFILE` em diretório curto exclusivo sob `.test-temp`. Limpar mesmo em falha. Registrar versão efetiva do Node (24.22.1 local se necessário), duração por arquivo e tempo total por chamada nos resultados. Conferir os limites já aplicados pela CLI em `core/proof.mjs` (`--test-timeout=25000` por arquivo e 30 s por subprocesso), sem ampliar prazos nem reduzir cobertura.

### F6.05 · Q67 A · Ciclo local único

O coordenador autorizou os três achados integrais de `review67.json` sobre `319b64e8` em `scope67.json`, inclusive o P1 de rascunho da base. Estabilização anterior encerrada. Sem decisão de produto pendente. Antes do RED, arquitetura e requisitos conferem causas, contrato e cobertura do [plano](plan.md). Lacuna, novo bloqueio, P0/P1 na candidata ou mudança de escopo interrompe o ciclo para decisão do coordenador.

| Critério | Autor RED após conferência do desenho · matriz existente | Autor GREEN após RED conjunto comprovado · único módulo por causa |
|---|---|---|
| Q67.1 | `tests/f6-suspension.test.mjs` · Com e sem reabertura, conferir histórico e prova, retirada seletiva antes do desarme persistente e releitura, duas chamadas e um POST. Controlar ausência de perda, isolamento de terceiros, autoridade e ausência de renovação ou avanço. | `ship/lib/f6-publish.mjs` · Reconciliar e encerrar sem avanço. |
| Q67.2 | `tests/f6-routes.test.mjs` · Variar cada ID separadamente na redução conjunta da cobertura. Conferir também perda da linha de integração e perdas combinadas, ambos os indicadores e diagnóstico. Controlar substituição e aprovação estrita. | `ship/lib/f6-decision.mjs` · Restringir a equivalência à apuração. |
| Q67.3 | `tests/f6-transition.test.mjs` · Exercitar Q59 A por `runF6` nas duas operações, proposta e aplicação com proposta anterior válida. Conferir motivos, zero efeitos, indisponibilidade, leitura inconclusiva, enriquecimento compatível e prioridades de reserva e retorno. | `release-bootstrap/scripts/f6.mjs` · Preservar a causa segura na inspeção e saída. |

Somente os arquivos da respectiva coluna. Usar o mínimo por causa, sem produto cartesiano. Em RED e GREEN medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-suspension.test.mjs tests/f6-routes.test.mjs tests/f6-transition.test.mjs` com isolamento Windows, limpeza, tempos e limites de 25 s e 30 s acima. Exigir falhas causais nos três recortes e controles verdes antes de congelar os testes para GREEN. Sem rede, Git, serviços, delegação, Progress ou ensaios privados.

Após GREEN integral, revisores técnico e de requisitos independentes dos autores e entre si examinam a mesma candidata local completa de Q67. Exigir dois pareceres favoráveis para promoção. Até dez linhas inclusive por achado. P2 impeditivo exige requisito obrigatório, gatilho demonstrável e consequência. Registrar demais P2/P3 com justificativa. Só o coordenador conduz provas completas, pacote, revisão integral única de F6.06 e F6.07 e G6 após promoção local.

### F6.05 · Q68 A · Precedência sem lock

Os pareceres técnico e de requisitos bloquearam 2405c71e pelo mesmo P2 de Q67.3. O coordenador delimitou a correção local a Q68.1–2 de [spec.md](spec.md) e [§14.4](contracts/interface-contract.md#f6). Ship e os demais avanços de Q67 ficam preservados.

1. **Decisão pendente antes de RED** · Arquitetura e requisitos conferem causa, limites e prova mínima dos dois critérios sobre este rascunho. Execução posterior condicionada a essa conferência.
2. **RED após 1** · Autor de testes altera só `tests/f6-transition.test.mjs`. Em Q50 A sem lock (Q68.1), introduzir divergência nos controles de aquisição de setup e upgrade, verificar PID possivelmente vivo em retomada e morto sem retomada. Em Q49 A sem lock (Q68.2), provocar erro de proteção no upgrade ainda marcado. Exigir motivo exato e estado inalterado, retirar a falha e conservar a recuperação normal. Demonstrar falha causal em cada recorte e controles válidos, sem produto cartesiano.
3. **GREEN após RED causal conferido** · Implementador altera só `release-bootstrap/scripts/f6.mjs` conforme o plano. Repetir a prova dos dois critérios com testes congelados, incluindo controles com lock e Q67.3 sem transição.
4. **Após GREEN** · Revisores locais técnico e de requisitos independentes examinam a mesma candidata inteira. Até dez linhas por achado. P2 impeditivo requer critério obrigatório, gatilho demonstrável e consequência. Justificar demais P2/P3. Parar em novo bloqueio, P0/P1 ou alteração de escopo. Só o coordenador renova provas e conduz a única rodada integral de Q67 após promoção e controles.

Em 2 e 3 medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-transition.test.mjs` com 25 s por arquivo e 30 s por subprocesso. No Windows isolar TEMP, TMP, HOME e USERPROFILE juntos em pasta curta única sob `.test-temp` e limpar mesmo em falha. Sem ensaios privados.

### F6.05 · Q69 A · Divergências simultâneas

Só o P2 técnico de 12273d57, [Q69.1–2](spec.md) e [§14.4](contracts/interface-contract.md#f6). O P3 sobre a abertura histórica de F6 fica fora deste recorte por não afetar a classificação.

1. **Decisão pendente** · Arquitetura e requisitos conferem neste rascunho causa, limites e prova mínima dos dois critérios antes de liberar RED.
2. **RED após 1** · Autor de testes estende só os controles Q67.3 de `tests/f6-transition.test.mjs`. Para Q69.1, conservar a troca isolada e somar, em recortes distribuídos entre setup e upgrade, divergência de strict e troca de emissores conforme o contrato. Cobrir proposta e aplicação sem matriz combinatória. Mostrar que o motivo muda indevidamente apenas ao combinar divergências, mantendo fontes legíveis. Para Q69.2, exigir motivo exato também no detalhe vazio e na falha de consulta. Manter enriquecimento válido, reserva e controles Q68. Conferir bloqueios, próximo passo, sigilo e estado inalterado.
3. **GREEN após RED causal conferido** · Implementador altera só `release-bootstrap/scripts/f6.mjs` conforme [plano](plan.md). Repetir a prova de Q69.1–2 com testes congelados e controles inalterados.
4. **Após GREEN** · Revisores locais independentes técnico e de requisitos conferem a candidata inteira. Até dez linhas por achado. P2 impeditivo exige critério obrigatório, gatilho demonstrável e consequência. Justificar demais P2/P3. Só o coordenador renova provas e, após promoção e controles, conduz a única rodada integral da Q69.

Em RED e GREEN medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-transition.test.mjs`, 25 s por arquivo e 30 s por subprocesso. No Windows isolar TEMP, TMP, HOME e USERPROFILE juntos em pasta curta única sob `.test-temp` e limpar mesmo em falha. Sem rede, Git, serviços, Progress, delegação ou ensaios privados. Parar em novo bloqueio, novo P0/P1 ou mudança de escopo.

### F6.05 · Q70 A · Legibilidade por papel

[Q70.1–2](spec.md#f6) · [§14.4](contracts/interface-contract.md#f6) · Dois P2 técnicos de e7ee60e9. Decisão do coordenador restrita ao diagnóstico. Sem decisão funcional em aberto. Execução condicionada às etapas abaixo.

1. **Antes de RED** · Arquitetura e requisitos conferem as duas causas do [plano](plan.md#f6), a separação entre estrutura e adesão, limites e prova mínima dos dois critérios. Suspender se houver lacuna de contrato.
2. **RED após 1** · Autor de testes estende somente os controles existentes de `tests/f6-transition.test.mjs`. Partir da troca 41 por 42. Na aplicação de setup (Q70.1), variar só o enriquecimento de `enforce_admins`. Na proposta de upgrade (Q70.2), manter `strict` divergente e acrescentar a mesma exigência válida de revisão pelos donos nas duas fontes. Mostrar nos dois casos a falha pelo motivo indisponível em vez do conflito exigido. Preservar controles Q68–69, inclusive insuficiência, consulta falha, enriquecimento compatível e conflitos simultâneos, sem matriz.
3. **GREEN após RED causal conferido** · Implementador altera apenas `release-bootstrap/scripts/f6.mjs`. Com testes congelados, confirmar os dois motivos corrigidos, precedência, veto, estado intacto, próximo passo, sigilo e ausência de proposta, digest e escrita.
4. **Após 3** · Revisores locais independentes de técnica e requisitos conferem toda a candidata, até dez linhas por achado. P2 impeditivo requer critério obrigatório, gatilho demonstrável e consequência. Justificar demais P2/P3. Só o coordenador renova provas e, após promoção e controles, realiza a única rodada integral da Q69.

Aplicar em 2 e 3 o protocolo de medição, isolamento, limpeza, restrições e parada de Q69 acima.

### F6.05 · Q71 A · Primeira reprovação

[Q71.1–2](spec.md#f6) · [Contrato](contracts/interface-contract.md#q71) · Decisão do coordenador após deba94b5. P2 de versão comum aos dois pareceres, P2 de desarme técnico e P3 de roteiro de requisitos. Correção local autorizada. Ativação e entrega dependem de G6.

1. **Antes do RED** · Arquitetura e requisitos conferem as duas causas do [plano](plan.md#f6), a ordem das guardas e a prova mínima abaixo. Conferir também a distinção entre abertura e ativação no [roteiro](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/tarefas-evolucao.md#f6). Devolver lacuna à coordenação antes de prosseguir.
2. **RED após 1** · Autor de testes estende cenários existentes ou acrescenta um teste por causa, sem matriz. Conferir chamadas, estados remotos, recibo e repetição em ambos os percursos.
   - **Q71.1** · Só `tests/f6-version.test.mjs`. Mostrar a negativa inicial omitida em versão reconhecida. Verificar resposta normal e zero bytes com e sem efeito remoto. Havendo outro controle afetado, provar a interrupção. Retomar só o devido, sem repetir confirmação nem armar auto-merge.
   - **Q71.2** · Só `tests/f6-suspension.test.mjs`. Partir do desarme inicial de produto Q65 1e, manter exclusividade e ausência de eventos. Mostrar a negativa omitida e a retomada presa. Conferir destino, geração, autoria, desarme preservado, negativa única e avanço com prova corrigida.
3. **GREEN após RED causal conferido** · Implementador altera só `ship/lib/f6-publish.mjs`. Repetir a medição com testes congelados, conferir Q71.1–2 e controles de suspensão, autoridade, compartilhamento, retirada parcial e sigilo.
4. **Após 3** · Revisores locais independentes técnico e de requisitos conferem a candidata inteira, até dez linhas por achado. P2 impeditivo exige critério obrigatório, gatilho demonstrável e consequência. Justificar demais P2/P3. Só o coordenador renova provas e, após promoção e controles, conduz a única rodada integral da Q71.

Em RED e GREEN medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-suspension.test.mjs tests/f6-version.test.mjs`, 25 s por arquivo e 30 s por subprocesso. No Windows isolar TEMP, TMP, HOME e USERPROFILE juntos em pasta curta única sob `.test-temp` e limpar mesmo em falha. Sem rede, Git, serviços, Progress, delegação ou ensaios privados. Parar em novo bloqueio, novo P0/P1 ou mudança de escopo.

### F6.05 · Q72 A · Validade da primeira negativa

[Q72.1–3](spec.md#q72) · [Contrato](contracts/interface-contract.md#q72) · Correção local autorizada pelo coordenador após os três P2 de 4b8bceb7. Reusar Q71 sem matriz combinatória e preservar os controles anteriores.

1. **Antes do RED** · Arquitetura e requisitos conferem as três causas do plano e a prova mínima abaixo contra os pareceres locais. Parar em novo bloqueio, P0/P1 novo ou mudança de escopo.
2. **RED após 1** · Autor de testes estende apenas `tests/f6-version.test.mjs`. Para cada linha demonstrar a falha causal e contar POSTs por etapa.
3. **GREEN após RED conferido** · Implementador altera só `ship/lib/f6-github.mjs` e `ship/lib/f6-publish.mjs` com testes congelados. Repetir a medição e conferir cada linha.

| Critério | Trabalho em 3 | Prova em 2 e 3 |
| --- | --- | --- |
| Q72.1 | Verificar vínculo original independente da rota | Rota inválida e outro PR preservam motivo e dão zero POSTs. Conferir também por leitura as rotas de produto. |
| Q72.2 | Separar confirmação, retentativa vigente e retirada | Zero bytes sem efeito, compartilhar e voltar sem eventos. Nenhum reenvio, intenção e suspensão preservadas. Comparar com retomadas Q71 com e sem efeito. |
| Q72.3 | Reconferir título pelos gerados e continuidade da prova | Trocar título na terceira leitura e exigir zero POSTs. Rastrear a mesma guarda entre controles e na retomada, inclusive troca de prova. |

Em 2 e 3 medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version.test.mjs`. No Windows isolar TEMP, TMP, HOME e USERPROFILE juntos em pasta curta única sob `.test-temp` e limpar mesmo em falha. Limites de 25 s por arquivo e 30 s por subprocesso. Sem rede, Git, serviços, Progress, delegação ou ensaios privados.

**Após 3** · Revisores locais independentes técnico e de requisitos conferem a candidata inteira, inclusive produto após desarme, retirada, sigilo e não duplicação. Até dez linhas por achado. P2 impeditivo exige critério obrigatório, gatilho demonstrável e consequência. Justificar demais P2/P3. Renovação das provas reservada ao coordenador, que só após promoção e controles conduz a única rodada integral da Q71. Ativação e entrega continuam condicionadas a G6.

**F6 · Q127 · DRAFT · P1 e P2 · AC6.3/4/7 · §14.3.** Coordenação autorizou um ciclo local sobre Q126 GREEN sem promoção.

1. **Q127a/b · SDD após bloqueio 140** Autor consolida cinco textos. Pendem pareceres de requisitos e arquitetura sobre história, desenho e contrato antes do RED.
2. **Após 1 validado · Autor RED** Só em `tests/f6-suspension.test.mjs`, simulador direto com `approvedDraft`, `forkApproval`, `reevaluate` e `publishRenewal`. Q127a prova registro de 41 sob decisão de 42 e ausência de repetição. Q127b inverte a ordem, renova 42 e confirma 41 sem alterar 42. Preservar 803 casos e asserções. Se necessário, otimizar apenas preparo repetido com cópias isoladas.
3. **Após RED aceito · Implementador · Q127a/b** Reproduzir falhas, aplicar desenho validado só nas fontes necessárias e permitidas do Ship e repetir. Nas duas fases medir conforme Q125 passo 3, limpar só temporários próprios mesmo em falha e usar comandos completos sem funções ou aliases PowerShell. Sem Git de escrita.
4. **Após 3 · Coordenação · Q127a/b** Contraprovar ambas as ordens nas duas entradas, com e sem SHA, A/A e A/B, erro, troca e retorno de ponta/base, evento divergente, autoridade ausente, alvo alheio, outra pendência em histórico e execução reutilizada. Renovar provas, ameaças, revisões e validação. Preservar Q26, Q45, Q99.7, Q99.18, Q105–126, v1 e bootstrap. Em qualquer fase parar por persistência, novo P0/P1 ou mudança de escopo. Q99 só após resolução. Versão separada.

**F6 · Q126 · DRAFT · P1 · AC6.3/4/7 · §14.3.** A coordenação autorizou um ciclo local após promoção da Q125.

1. **SDD após bloqueio 139 · Autor SDD · Q126a/b** Consolidar cinco textos. Requisitos e arquitetura conferem história, limites e contrato antes de RED.
2. **RED após 1 · Autor RED** Preservar 800 casos. Em `tests/ship-run.test.mjs`, opções serializáveis do simulador para CLI real. Em `tests/f6-suspension.test.mjs`, provar Q126a com divergência só na preparação, recusa, suspensão persistente e retorno sem reuso. Para Q126b simular diretamente merge durante desarme externo em B e verificar registro e zero ações posteriores em C.
3. **GREEN após 2 · Implementador · Q126a/b** Reproduzir RED, corrigir só nos arquivos necessários do plano e repetir. Nas duas fases usar comando, isolamento e limites de Q125 passo 3, limpar só temporários próprios. Sem rede, Git de escrita, hooks reais, instalação, delegação ou Progress.
4. **Após 3 · Coordenação** Nas duas entradas contrastar Q126a para ambas as intenções, resposta recusada, indisponibilidade, retorno coerente, merge próprio e ausência de pendência. Cruzar Q126b com aprovação A ou recibo mínimo, com e sem SHA, confirmação tardia, alvo alheio, ponta compartilhada ou alterada e histórico contraditório. Conferir exceção protetiva, pedidos próprios, v1, Q26, Q45, Q99.7, Q99.18, Q105–125, política, bootstrap e legados. Renovar controles, ameaças, provas, pareceres e validação. Parar se persistir falha ou surgir P0/P1. Só então, resolvidos os bloqueios, retomar Q99 com seus limites. Versão em decisão separada.

**F6 · Q125 · DRAFT · P2 · AC6.3/4/7 · §14.3.** A coordenação autorizou um ciclo local sobre Q124 e anteriores, sem promoção.

1. **SDD após bloqueio 138 · Q125** Autor SDD consolida cinco textos. Requisitos e arquitetura conferem história, impacto e contrato antes de RED.
2. **RED após 1 · Autor RED · Q125** Em `tests/ship-run.test.mjs`, opção mínima só para a lista paginada de `/pulls?state=open` com 42 aberto e 41 integrado. Em `tests/f6-suspension.test.mjs`, uma regressão direta com `renewedAfterDraftMerge` demonstra C ausente apesar do evento C. Preservar 799 casos e asserções. Se necessário, reusar prefixo aprovado isolado ou `scenario` direto no preparo Q124.
3. **GREEN após 2 · Implementador · Q125** Reproduzir RED, alterar só `ship/lib/f6-publish.mjs` e `ship/lib/f6-github.mjs` conforme plano e repetir. Em RED e GREEN medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/ship-run.test.mjs tests/f6-suspension.test.mjs` com TEMP, TMP, HOME e USERPROFILE curtos exclusivos sob `.test-temp` e limpar depois. 25 s por arquivo e 30 s por prova. Executores sem Git real fora das fixtures, rede, hooks reais, instalação, serviços, delegação ou Progress.
4. **Após 3 · Coordenação · Q125** Repetir 799 casos mais a regressão, 65 sequências e contraprovas. Em ambas as entradas comparar com e sem 42 aberto, alvo divergente, histórico ausente, inconclusivo ou contraditório e nova leitura coerente. Conferir só C alterado, zero efeitos remotos e recusa de elegibilidade por ponta compartilhada. Elegibilidade, publicação e pedido de merge exigem ponta exclusiva. O desarme protetivo autorizado independe dessa exclusividade e exige destino e autoridade vigentes. Preservar v1, Q26, Q45, Q99.7, Q99.18, Q105–124 e bootstrap. Obter análise independente em `.factory/runs/f6-operacao/ameacas139.json`, pareceres, validação, pacote e provas integrais.

**Decisão pendente.** Parar se persistir a falha ou surgir P0/P1. Resolvida sem novo bloqueio, retomar Q99 com seus limites. Versão separada.

**F6 · Q124 · DRAFT · P1 e P2 · AC6.3/4/7 · §14.3.** Um ciclo local autorizado sobre Q123 e anteriores, sem promoção.

1. **SDD após bloqueio 137 · Q124a–b** Autor SDD consolida cinco textos. Requisitos e arquitetura conferem história, impacto e contrato v1 antes de RED.
2. **RED após 1 · Autor RED · Q124a–b** Só duas regressões mínimas em `tests/f6-suspension.test.mjs` no simulador direto. Reusar prefixo de rascunho, `reevaluate` e `publishRenewal`. Após renovar 42 na mesma ponta, mostrar desarme indevido de 41 em nova ponta (a) e falha ao confirmar C com evento C no registro anterior sem alterar 42 (b). Preservar os 797 casos e asserções.
3. **GREEN após 2 · Implementador · Q124a–b** Reproduzir RED, editar só `ship/lib/f6-publish.mjs` na decisão compartilhada sem duplicação e repetir a prova. Em RED e GREEN aplicar comando, medição, isolamento, limpeza, limites e restrições do item 3 de Q120 com caminhos curtos exclusivos.
4. **Após 3 · Coordenação · Q124a–b** Repetir 797 casos mais regressões, 65 sequências e contrastes anteriores e de `anterior137.json` em ambas as entradas. Para (a) conferir com e sem SHA, renovação e controle, troca de ponta ou base, erro e zero ações. Para (b) comparar vínculos e decisões antes e depois, inclusive em `previous.previous` e `otherBaseMerge`, com histórico contraditório, ausente, indisponível e depois coerente. Verificar isolamento, retomada legítima, versão, pré-merge, v1, Q26, Q45, Q99.7, Q99.18, Q105–123 e bootstrap. Obter análise independente em `.factory/runs/f6-operacao/ameacas138.json`, pareceres, validação, pacote e provas integrais.

**Decisão pendente após 4 · Coordenação** Parar se persistir a falha ou surgir novo P0/P1. Se resolvida sem novo bloqueio, retomar Q99 com seus limites. Versão separada.

**F6 · Q123 · DRAFT · P1 e P2 · AC6.3/4/7 · §14.3.** Um ciclo local autorizado sobre Q122 e anteriores, sem promoção.

1. **SDD após bloqueio 136 · Q123a–b** Autor SDD consolida cinco textos. Requisitos e arquitetura conferem história, impacto e contrato v1 antes de RED.
2. **RED após 1 · Autor RED · Q123a–b** Só duas regressões mínimas no simulador direto em `tests/f6-suspension.test.mjs`, reutilizando o prefixo isolado de `firstDisarm`. Mostrar desarme após nova ponta e fixação tardia de D contra C na raiz. Preservar os 795 casos e asserções.
3. **GREEN após 2 · Implementador · Q123a–b** Reproduzir RED, editar só `ship/lib/f6-publish.mjs` nos pontos compartilhados, sem duplicar decisões, e repetir a prova. Em ambas as fases seguir comando, medição, isolamento, limpeza, limites e restrições do item 3 de Q120 com caminhos curtos exclusivos.
4. **Após 3 · Coordenação · Q123a–b** Repetir 795 casos mais regressões, 65 sequências e contrastes anteriores e de `raiz136.json` nas duas entradas. Para Q123a conferir ponta igual ou nova com e sem SHA, troca de base, erro, zero novas ações e classificação própria e alheia. Para Q123b conferir nos dois destinos D contra C, ausência e falha de histórico e confirmação posterior de C. Preservar v1, Q26, Q45, Q99.7, Q99.18, Q105–122 e bootstrap. Obter análise independente em `.factory/runs/f6-operacao/ameacas137.json`, pareceres, validação, pacote e provas integrais.

**Decisão pendente após 4 · Coordenação** Parar se persistir a falha ou surgir novo P0/P1. Se resolvida sem novo bloqueio, retomar Q99 com seus limites. Versão separada.

**F6 · Q122 · DRAFT · P1 · AC6.3/4/7 · §14.3.** Um ciclo local autorizado sobre Q121, Q120, Q119, Q118, Q117, Q99.18, Q116 e Q99.17, sem promoção.

1. **SDD após bloqueio 135 · Q122a–b** Autor SDD consolida cinco textos. Requisitos e arquitetura conferem história, contrato v1 e impacto antes de RED.
2. **RED após 1 · Autor RED · Q122a–b** Acrescentar só regressões mínimas pelo simulador direto em `tests/f6-suspension.test.mjs`. Reusar prefixo `firstDisarm` de Q121. Demonstrar desarme indevido e segundo SHA. Preservar nomes, 793 testes e asserções anteriores.
3. **GREEN após 2 · Implementador · Q122a–b** Reproduzir RED, editar só `ship/lib/f6-publish.mjs` e repetir a prova com precedência única inclusive em erro. Em RED e GREEN aplicar comando, medição, isolamento, limpeza, limites e restrições do item 3 de Q120.
4. **Após 3 · Coordenação · Q122a–b** Repetir 793 casos mais regressões, 65 sequências e contraprovas anteriores e Q122 nas duas entradas. Para Q122a repetir os 12 cenários de `termino135.json` (A/B/C, com e sem SHA, zero ações). Para Q122b repetir os quatro contrastes de `duplo135.json` (sem segundo vínculo), conferir confirmação tardia, erro e isolamento. Preservar v1, Q26, Q45, Q99.7, Q99.18, Q105–121 e bootstrap. Obter análise independente em `.factory/runs/f6-operacao/ameacas136.json`, pareceres, validação, pacote e provas integrais.

**Decisão pendente após 4 · Coordenação** Parar se persistir a falha ou surgir novo P0/P1. Se resolvida sem novo bloqueio, retomar Q99 com seus limites. Versão separada.

**F6 · Q121 · DRAFT · P1 · AC6.3/4/7 · §14.3.** Um ciclo local autorizado sobre Q120, Q119, Q118, Q117, Q99.18, Q116 e Q99.17, sem promoção.

1. **SDD após bloqueio 134 · Q121a–b** Autor SDD consolida cinco textos. Requisitos e arquitetura conferem história, contrato v1 e vínculos antes de RED.
2. **RED após 1 · Autor RED · Q121a–b** Acrescentar só regressões mínimas no simulador direto de `tests/f6-suspension.test.mjs`. Reusar prefixo isolado e `forkApproval` quando couber. Evidenciar perda da suspensão e rearme indevido. Preservar nomes, 790 testes e asserções.
3. **GREEN após 2 · Implementador · Q121a–b** Reproduzir RED, editar só `ship/lib/f6-publish.mjs` e repetir a prova. Aplicar em RED e GREEN o comando, isolamento, limpeza, limites e restrições de executores do item 3 de Q120.
4. **Após 3 · Coordenação · Q121a–b** Repetir 790 casos mais regressões, 65 sequências e contraprovas anteriores e Q121 em ambas as entradas. Conferir primeira releitura e erro com e sem resposta, destino alheio com classe legível ou recusada, restauração, rede, avanço da base, merge próprio e controles de Q121b. Preservar v1, Q26, Q45, Q99.7, Q99.18, Q105–120 e bootstrap. Obter análise independente em `.factory/runs/f6-operacao/ameacas135.json`, pareceres, validação, pacote e provas integrais.

**Decisão pendente após 4 · Coordenação** Parar se persistir a falha ou surgir novo P0/P1. Se resolvida sem novo bloqueio, retomar Q99 com seus limites. Versão separada.

**F6 · Q120 · DRAFT · P1 e P2 · AC6.3/4/7 · §14.3.** Um ciclo local autorizado sobre Q119, Q118, Q117, Q99.18, Q116 e Q99.17, sem promoção.

1. **SDD após bloqueio 133 · Q120a–b** Autor SDD consolida os cinco textos. Requisitos e arquitetura conferem tabela v1, história, impacto e limites antes de RED.
2. **RED após 1 · Autor RED · Q120a–b** Só regressões mínimas no simulador direto de `tests/f6-suspension.test.mjs`. Reusar prefixo isolado e `forkApproval` quando couber. Preservar nomes, 786 testes e asserções. Demonstrar desarme indevido e anúncio alheio após Q99.7.
3. **GREEN após 2 · Implementador · Q120a–b** Reproduzir RED, editar só `ship/lib/f6-publish.mjs` e repetir a prova. Em ambas as fases medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-suspension.test.mjs` com TEMP, TMP, HOME e USERPROFILE exclusivos sob `.test-temp` e limpar depois. 25 s por arquivo e 30 s por prova. Executores sem Git, rede, hooks reais, instalação, serviços, delegação ou Progress.
4. **Após 3 · Coordenação · Q120a–b** Repetir 786 casos mais regressões, 65 sequências e contraprovas anteriores e Q120 nas duas entradas. Repetir os 20 cenários de `pronto133.json` com e sem resposta (base, emissor, pronto e integrações alheia e própria). Conferir também agendamento confirmado de início, histórico encerrado e nova tentativa, método, erros, confirmação tardia, repetição autorizada, sigilo e suspensão. Preservar v1, Q26, Q45, Q99.7, Q99.18, Q105–119 e bootstrap. Obter análise independente em `.factory/runs/f6-operacao/ameacas134.json`, pareceres, validação, pacote e provas integrais.

**Decisão pendente após 4 · Coordenação** Parar se a falha persistir ou surgir novo P0/P1. Se resolvida sem novo bloqueio, retomar Q99 com seus limites. Versão separada.

**F6 · Q119 · DRAFT · P1 e P2 · AC6.3/4/7 · §14.3.** Um ciclo local autorizado sobre Q118, Q117, Q99.18, Q116 e Q99.17, sem promoção.

1. **SDD após bloqueio 132 · Q119a–b** Autor SDD consolida os cinco textos. Requisitos e arquitetura conferem critérios, impacto e contrato antes de RED.
2. **RED após 1 · Autor RED · Q119a–b** Preservar nomes, 780 testes e asserções. Só em `tests/f6-suspension.test.mjs`, aproveitar prefixo e tabela Q118, `forkApproval` e `run()` com `direct` para simular `ship` sem duplicar a matriz. Acrescentar regressões mínimas de repetição indevida B/C e emissor trocado (contar desarmes) e merge alheio (mensagem, SHA e efeitos).
3. **GREEN após 2 · Implementador · Q119a–b** Reproduzir RED, editar só `ship/lib/f6-publish.mjs` reutilizando a recuperação v1 e repetir a prova. Em RED e GREEN medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-suspension.test.mjs` com TEMP, TMP, HOME e USERPROFILE exclusivos sob `.test-temp` e limpar depois. 25 s por arquivo e 30 s por prova. Executores sem Git, rede, hooks reais, instalação, serviços, delegação ou Progress.
4. **Decisão pendente após 3 · Coordenação · Q119a–b** Repetir 780 casos mais regressões, contraprovas de ambas as entradas, Q118 e anteriores e 65 sequências. Provar também CLI `ship --body-file` com transporte simulado em processo separado. Conferir recusas, confirmação tardia, repetição autorizada, merge próprio, sigilo e suspensão. Preservar v1, Q26, Q45, Q105–118, Q99.18 e bootstrap. Obter análise independente em `.factory/runs/f6-operacao/ameacas133.json`, pareceres, validação, pacote e provas integrais. Parar se persistir o problema ou surgir novo P0/P1. Se resolvido, retomar Q99 com seus limites. Versão separada.

**F6 · Q118 · DRAFT · P1 e P2 · AC6.3/4/7 · §14.3.** Um ciclo local autorizado sobre Q117, Q99.18, Q116 e Q99.17, sem promoção.

1. **SDD após bloqueio 131 · Q118a–b** Autor SDD consolida os cinco textos. Requisitos e arquitetura conferem critérios, impacto e contrato antes de RED.
2. **RED após 1 · Autor RED · Q118a–b** Preservar os 762 testes e asserções. Acrescentar só regressões mínimas via simulador direto em `tests/f6-suspension.test.mjs`. Após falha da primeira releitura, cobrir desarme pendente com e sem resposta e retomadas sucessivas. Para Q118a, contar tentativas na divergência B/C, troca de emissor, pedido alheio, perda de permissão, confirmação tardia e repetição legítima. Para Q118b, contrastar merge próprio e alheio por mensagem, SHA e efeitos.
3. **GREEN após 2 · Implementador · Q118a–b** Reproduzir RED, editar só `ship/lib/f6-publish.mjs` reutilizando Q116 e Q117 e repetir a prova. Em ambas as fases medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-suspension.test.mjs` com TEMP, TMP, HOME e USERPROFILE exclusivos sob `.test-temp` e limpar depois. 25 s por arquivo e 30 s por prova. Executores sem Git, rede, hooks reais, instalação, serviços, delegação ou Progress.
4. **Decisão pendente após 3 · Coordenação · Q118a–b** Repetir 762 casos mais regressões, contraprovas Q118, Q117 e anteriores e 65 sequências. Conferir recuperação, suspensão, sigilo, retiradas e reavaliação, preservando v1, Q26, Q45, Q105–117, Q99.18 e bootstrap. Obter análise independente em `.factory/runs/f6-operacao/ameacas132.json`, pareceres, validação, pacote e provas integrais. Parar se persistir o problema ou surgir novo P0/P1. Se resolvido, retomar Q99 com seus limites. Versão separada.

**F6 · Q117 · DRAFT · P1 · AC6.3/4/7 · §14.3.** Um ciclo local autorizado sobre Q99.18, Q116 e Q99.17, sem promoção.

1. **SDD após bloqueio 130 · Q117a–b** Autor SDD consolida os cinco textos. Requisitos e arquitetura conferem critérios, impacto e contrato antes de RED.
2. **RED após 1 · Autor RED · Q117a–b** Preservar os 756 testes e asserções. Acrescentar só regressões mínimas em `tests/f6-suspension.test.mjs` via simulador direto. Após primeira releitura perdida, retomar duas vezes. Verificar suspensão, desarme único já na primeira e confirmação por releitura em pronto e rascunho, sem nova solicitação ou POST vencido. Contrastar destino distinto, base sem prova, perda de autoridade e confirmação sem avanço.
3. **GREEN após 2 · Implementador · Q117a–b** Reproduzir RED, editar só `ship/lib/f6-publish.mjs` reutilizando o fluxo v1 e repetir a prova. Em RED e GREEN medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-suspension.test.mjs` com TEMP, TMP, HOME e USERPROFILE exclusivos sob `.test-temp` e limpar depois. 25 s por arquivo e 30 s por prova. Executores sem Git, rede, hooks reais, instalação, serviços, delegação ou Progress.
4. **Decisão pendente após 3 · Coordenação · Q117a–b** Repetir 756 casos mais regressões, contraprovas Q117, Q116 e anteriores e 65 sequências. Conferir ordem, persistência, respostas incertas, sigilo, merges, retiradas e reavaliação, preservando v1, Q26, Q45, Q105–116, Q99.18 e bootstrap. Obter análise independente em `.factory/runs/f6-operacao/ameacas131.json`, pareceres, validação, pacote e provas integrais. Parar se persistir o problema ou surgir novo P0/P1. Se resolvido, retomar Q99 com seus limites. Versão separada.

**F6 · Q99.18 · DRAFT · P2 · AC6.4/7 · §14.3 · Um ciclo local.**

1. **SDD após decisão 129** Autor SDD registra critérios 1–2 nos cinco textos. Requisitos e arquitetura conferem contrato, impacto e critérios antes de RED.
2. **RED após 1 · Autor RED · 1** Preservar os 755 casos e acrescentar só uma prova em `tests/f6-suspension.test.mjs`, com transporte simulado e diretório preexistente na entrada direta de `reconcile`. Verificar consulta única ao PR solicitado, recusa específica, objeto intacto, sigilo e ausência de efeitos.
3. **GREEN após 2 · Implementador · 1–2** Reproduzir RED, editar só `ship/lib/f6-publish.mjs`, repetir a prova e executar também `node --test --test-name-pattern='Q65 1f AC6.4 e AC6.7 recibo alterado na releitura que falha' -- tests/f6-publication.test.mjs` sem editar esse controle. Em ambas as etapas medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-suspension.test.mjs` com TEMP, TMP, HOME e USERPROFILE exclusivos sob `.test-temp` e limpar depois. 25 s por arquivo e 30 s por prova. Executores sem Git, rede, hooks reais, instalação, serviços, delegação ou Progress.
4. **Decisão pendente após 3 · Coordenação · 1–2** Repetir 755 casos mais regressão, contraprovas Q116 e anteriores e 65 sequências. Conferir consultas, ordem, isolamento e precedência, preservando v1, Q26, Q45, Q105–116, Q99.17 e bootstrap. Obter análise independente em `.factory/runs/f6-operacao/ameacas130.json` antes dos pareceres, validação, pacote e provas integrais. Manter Q99 e parar se Q116 persistir, surgir P0/P1, faltar progresso ou incidir outro limite. Sem promoção de Q99.17 ou Q116. Versão separada.

**F6 · Q116 · DRAFT · Um ciclo local sobre Q99.17 sem promoção.**

1. **SDD · Q116a–b** Após bloqueio 128, autor SDD consolida os cinco textos. Requisitos e arquitetura conferem critérios, contrato e impacto antes de RED.
2. **RED após 1 · Autor RED** Acrescentar apenas cenários mínimos em `tests/f6-suspension.test.mjs` com `scenario`, `resume`, `receipt` já importados e transporte simulado. **Q116a · AC6.5/7** Demonstrar recusa sem pedido nem escrita na CLI, inclusive só na segunda consulta, e diretamente no projeto. **Q116b · AC6.3/4/7** Contrastar falha inicial, retomada integrada divergente sem aviso nem SHA alheio, suspensão persistente e restauração com pedido ativo sem rearmar ou reenviar, merge próprio e nova falha de rede.
3. **GREEN após 2 · Implementador** Reproduzir RED, ajustar somente `ship/lib/f6-github.mjs` para Q116a e `ship/lib/f6-publish.mjs` para Q116b e repetir a prova intacta. Em RED e GREEN medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-suspension.test.mjs` com TEMP, TMP, HOME e USERPROFILE exclusivos sob `.test-temp`, limpar depois. Limites de 25 s por arquivo e 30 s por prova. Executores sem Git, rede, hooks reais, instalação, serviços, delegação ou Progress.
4. **Decisão pendente após 3 · Q116a–b** Coordenação repete variantes de tipo nas duas consultas e no projeto, controles Q99.17, resposta recusada ou incerta, suspensão prévia, isolamento por PR e falhas Q113. Renovar 747 controles mais regressões, 65 sequências e contraprovas. Obter análise independente em `.factory/runs/f6-operacao/ameacas129.json` antes dos pareceres, validação, pacote e provas integrais. Parar em persistência, novo P0/P1 ou demais limites de Q99. Só retomar Q99 até G6 se resolvido.

### F6 · Q99.17 A · DRAFT · AC6.3/4/5/7 · §§14.3–14.4

1. **Entrada autorizada · Q99.17a–b** Coordenação delimita os dois P2 de `decisao127.json` após promoção 29. Autor SDD consolida os cinco textos antes de Q115.
2. **RED após 1 · Q99.17a–b** Autor RED acrescenta somente cenários mínimos em `tests/f6-routes.test.mjs` com `productScenario` já importado e transporte simulado. Para a, contrastar sufixo e URL nas duas consultas com contexto reservado integral ou variante, inclusive local e só na releitura. Para b, manter URL, número e labels válidos, variar nome do repositório base integrado e conferir diagnóstico, suspensão, ausência de anúncio, SHA alheio e novo efeito, em contraste com merge próprio.
3. **GREEN após 2 · Q99.17a–b** Implementador reproduz RED, altera somente `ship/lib/f6-github.mjs` para a e `ship/lib/f6-publish.mjs` para b e repete a prova intacta. Em ambas as fases medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-routes.test.mjs` com TEMP, TMP, HOME e USERPROFILE exclusivos sob `.test-temp`, limpar depois. Limites de 25 s por arquivo e 30 s por prova.
4. **Decisão pendente após 3 · Q99.17a–b** Coordenação renova 734 controles mais regressões, 65 sequências e contraprovas, obtém análise independente em `.factory/runs/f6-operacao/ameacas128.json` antes dos pareceres, validação, pacote e provas integrais. Manter Q99 até G6. Parar por P0/P1, mudança de escopo, falta de progresso, mesma causa após duas correções, falta de permissão ou decisão de versão.

### F6 · Q115 A · DRAFT · AC6.3/4/7 · §14.3

1. **Q115 · Entrada autorizada** Coordenação limita o ciclo ao P2 de `bloqueio126.json` sobre Q112–114 ainda sem promoção.
2. **Q115 · RED após 1** Autor RED acrescenta casos mínimos só em `tests/f6-transition.test.mjs` com `afterRequest`, `scenario(t,{direct:true})` e `resume`. Contrastar PR 42 aberto e integrado após pedido no PR 41. Verificar suspensão própria, ausência de integração ou efeito alheio e retomada com pedido ativo na mesma geração sem armar, reaproveitar aprovação ou reenviar. Reusar controles de merge próprio com SHA e leitura indisponível sem editar controles anteriores nem repetir a matriz.
3. **Q115 · GREEN após 2** Implementador reproduz RED, altera só `ship/lib/f6-publish.mjs` e repete a prova intacta. Ambos medem `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-transition.test.mjs` com `TEMP`, `TMP`, `HOME` e `USERPROFILE` exclusivos sob `.test-temp` e limpam depois. Limites de 25 s por arquivo e 30 s por prova. Executores sem Git, rede, hooks reais, instalação, serviços, delegação ou Progress.
4. **Q115 · Decisão pendente após 3** Coordenação renova 732 controles mais regressões, 65 sequências, contraprovas cumulativas e análise independente em `.factory/runs/f6-operacao/ameacas127.json` antes dos pareceres, validação, pacote e provas integrais. Conferir também `merged=true` com `head.ref=release/foo` e, separadamente, com `base.repo.full_name` divergente e labels ilegíveis. Só se resolvido retomar Q99 até G6. Parar em persistência, novo P0/P1 ou demais limites. Versão separada.

### F6 · Q114 A · DRAFT · AC6.3/4/7 · §14.3

1. **Entrada autorizada · Q114a–b** Coordenação limita um ciclo local aos dois P2 de `bloqueio125.json` sobre Q112 e Q113 sem promoção.
2. **RED após 1 · Q114a–b** Autor RED acrescenta casos mínimos só em `tests/f6-transition.test.mjs`, preservando controles. Reusar `afterRequest`, `scenario(t,{direct:true})`, `failReceiptOnce` e `resume`. Em (a), comparar três cenários de releitura — `release/foo`, nome da base divergente com labels ilegíveis e leitura indisponível. Restaurar na mesma geração com pedido ativo e conferir suspensão, ausência de efeito alheio, reenvio ou confirmação antiga e retomada legítima sem divergência. Em (b), falhar antes e depois da troca e conferir aviso local seguro, interrupção de POSTs e desarme confirmado uma só vez.
3. **GREEN após 2 · Q114a–b** Implementador reproduz RED, edita só `ship/lib/f6-github.mjs` e `ship/lib/f6-publish.mjs` e repete a prova intacta. Ambos medem `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-transition.test.mjs` com `TEMP`, `TMP`, `HOME` e `USERPROFILE` exclusivos sob `.test-temp` e limpam depois. Limites de 25 s por arquivo e 30 s por prova. Executores sem Git, rede, hooks reais, instalação, serviços, delegação ou Progress.
4. **Decisão pendente após 3 · Q114a–b** Coordenação renova 728 controles mais regressões, 65 sequências, contraprovas cumulativas e análise independente em `.factory/runs/f6-operacao/ameacas126.json` antes dos pareceres, validação, pacote e provas integrais. Só se resolvido retomar Q99 até G6. Parar em persistência, novo P0/P1 ou demais limites. Versão separada.

### F6 · Q113 A · DRAFT · AC6.3/4/7 · §14.3

1. **Entrada autorizada · Q113a–c** Coordenação limita um ciclo local aos três achados de `bloqueio124.json` sobre Q112 sem promoção.
2. **RED após 1 · Q113a–c** Autor RED estende apenas `tests/f6-transition.test.mjs` sem alterar controles anteriores. Reusar `afterRequest`, `scenario(t,{direct:true})`, `failReceiptOnce` e `resume` com transporte simulado. (a) Cruzar resposta normal/perdida com falha antes/depois da troca ao gravar `answered`. Conferir erro, intenção, bloqueio de POSTs seguintes, releitura, merge consumado e recusa de conflito. (b) No rascunho armado, conferir revogação e suspensão duráveis, desarme independente e recusas sem autoridade, reserva ou destino. Restaurar prova e prontidão e exigir só retirada da revisão atribuível, validação intacta e nenhum novo pedido. (c) Divergir só `base.repo.full_name` na primeira releitura e restaurar com pedido ativo na mesma geração. Exigir suspensão persistente, sem confirmação, efeito alheio ou reenvio. Contrastar recuperação legítima Q112.
3. **GREEN após 2 · Q113a–c** Implementador reproduz RED, edita só `ship/lib/f6-publish.mjs` e repete a prova intacta. Ambos medem `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-transition.test.mjs` com `TEMP`, `TMP`, `HOME` e `USERPROFILE` exclusivos sob `.test-temp` e limpam depois. Limites de 25 s por arquivo e 30 s por prova. Executores sem Git, rede, hooks reais, instalação, serviços, delegação ou Progress.
4. **Decisão pendente após 3 · Q113a–c** Coordenação renova 717 controles mais regressões, 65 sequências, contraprovas cumulativas e análise independente de ameaças em `.factory/runs/f6-operacao/ameacas125.json` antes dos pareceres, validação, pacote e provas integrais. Só se resolvido retomar Q99 até G6. Parar em persistência, novo P0/P1 ou demais limites. Versão separada.

### F6 · Q112 A · DRAFT · AC6.2/3/4/7

1. **Entrada autorizada · Q112a–c** Coordenação limita um ciclo local aos dois achados de `bloqueio123.json`.
2. **RED após 1 · Q112a–c** Autor RED edita só `tests/f6-transition.test.mjs`. Agrupar contrastes mínimos sem depender do SO. Em (a), observar o ambiente entregue ao Git inicial e pelo adaptador nos dois comandos, com e sem política, seis marcadores sintéticos em caixas distintas e chave de controle. Conferir coordenador e `gh`. Em (b–c), reusar `scenario(t,{direct:true})` de `tests/f6-publication.test.mjs` com adaptador real e transporte simulado. Variar `remote.pullResponse` só após `pr.auto_merge`. Contrastar produto válido, merge consumado, resposta incerta, destino incompleto ou divergente mesmo que só uma vez e rascunho armado com e sem autoridade ou perda. Conferir recibo, contagens de pedidos, retiradas e desarme sob falha de escrita.
3. **GREEN após 2 · Q112a–c** Implementador reproduz RED, edita só `ship/lib/f6-github.mjs` e `ship/bin/ship.mjs` (a) e `ship/lib/f6-publish.mjs` (b–c), repete prova intacta. Ambos medem `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-transition.test.mjs` com `TEMP`, `TMP`, `HOME` e `USERPROFILE` exclusivos sob `.test-temp` e limpam depois. Limites de 25 s por arquivo e 30 s por prova. Executores sem Git, rede, hooks ou segredos reais, instalação, serviços, delegação ou Progress.
4. **Decisão pendente após 3 · Q112a–c** Coordenação renova 708 controles mais regressões, 65 sequências, contraprovas e ameaças independentes em `.factory/runs/f6-operacao/ameacas124.json` antes dos pareceres, validação, pacote e provas integrais. Só com resolução retomar Q99 até G6. Parar em persistência, novo P0/P1 ou demais limites. Versão separada.

### F6 · Q111 A · DRAFT · AC6.3/4/7

1. **Entrada autorizada · Q111a–c** Coordenação delimita um ciclo local aos três achados de `bloqueio122.json`.
2. **RED após 1 · Q111a–c** Autor RED edita só `tests/f6-routes.test.mjs`. Estender a tabela onde possível com adaptador real e transporte simulado. Reusar `scenario(t,{direct:true})` e `remote.pullResponse` de `f6-publication.test.mjs` para Q111a (quatro variações de nome na leitura final e produto válido). Reusar fixtures de `f6-version.test.mjs` para decisão manual, Q111b (contar POSTs em duas retomadas com lista íntegra, removida ou genuinamente ausente) e Q111c (P3 sem/com `confidence` por fonte, ID independente e formato inválido).
3. **GREEN após 2 · Q111a–c** Implementador reproduz RED, altera só `ship/lib/f6-publish.mjs` (a–b) e `ship/lib/f6-decision.mjs` (c) e repete a prova intacta. Em RED e GREEN executar `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-routes.test.mjs` com `TEMP`, `TMP`, `HOME` e `USERPROFILE` exclusivos sob `.test-temp`, limpar depois, limitar a 25 s por arquivo e 30 s por prova. Executores sem Git, rede, instalação, serviços, delegação ou Progress.
4. **Decisão pendente após 3 · Q111a–c** Coordenação renova 689 controles mais regressões, 65 sequências, contraprovas e ameaças independentes em `.factory/runs/f6-operacao/ameacas123.json` antes dos pareceres. Com pareceres favoráveis, renovar validação, pacote e provas integrais. Só com resolução retomar Q99 até G6. Parar em persistência, novo P0/P1 ou demais limites. Versão separada.

### F6 · Q99.16 A · DRAFT · AC6.4/7

1. **Entrada autorizada · Q99.16a–c** Coordenação confere escopo cumulativo desde `scope115.json` e P2 Q99.15-T1. Último ciclo local da causa. Parar se persistir, surgir P0/P1 ou atingir outro limite Q99.
2. **RED após 1 · Q99.16a–c** Autor RED estende só a tabela de `tests/f6-routes.test.mjs` com casos mínimos Q99.16 na fixture local, adaptador real e transporte simulado. Contrastar espaço e tabulação com campo ausente ou lista impossível, conferir envios, canais, referência, histórico e nova consulta. Reusar controles de borda, divergência e renovação.
3. **GREEN após 2 · Q99.16a–c** Implementador reproduz RED, altera só `ship/lib/f6-github.mjs` e repete a tabela intacta. Em ambas as etapas medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-routes.test.mjs` com `TEMP`, `TMP`, `HOME` e `USERPROFILE` exclusivos sob `.test-temp`, limpar mesmo em falha. Limites de 25 s por arquivo e 30 s por prova. Executores sem Git, rede, instalação, serviços, delegação ou Progress.
4. **Decisão pendente após 3 · Q99.16a–c** Coordenação confere a candidata cumulativa, repete transições Q99.15 com e sem efeito, ensaios, regressões e reinícios, mantendo Q26, Q45 e Q105–110. Exigir aprovação independente de ameaças em `.factory/runs/f6-operacao/ameacas122.json` antes dos dois pareceres independentes (técnico e requisitos) e da validação da mesma revisão. Versão separada.

<a id="q99-15"></a>
### F6 · Q99.15 A · DRAFT · AC6.4/7

1. **Entrada · Q99.15a–c** Coordenação confere a [decisão](plan.md#q99-15) e o escopo cumulativo desde `scope115.json`. Ciclo local autorizado. Parar em P0/P1, persistência do P1 de Q110 ou limite excedido.
2. **RED após 1 · Q99.15a–c** Autor RED edita só `tests/f6-routes.test.mjs`. Tabela mínima com prefixo Q99.15, adaptador real, transporte simulado e fixture v1 anterior verificável sem arquivos privados nem cópia de produto. Conferir os [dois efeitos](spec.md#q99-15), nova reconciliação, canais e recibo. Contrastar segunda retirada, divergências de prova, título e execuções, conflito e captura incerta com os controles íntegros do [contrato](contracts/interface-contract.md#q99-15).
3. **GREEN após 2 · Q99.15a–c** Implementador reproduz RED antes de editar só o necessário em `ship/lib/f6-github.mjs` e/ou `ship/lib/f6-publish.mjs`. Repetir a tabela. Em 2 e 3 medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-routes.test.mjs` com `TEMP`, `TMP`, `HOME` e `USERPROFILE` exclusivos em `.test-temp` e limpar mesmo em falha. Máximo de 25 s por arquivo e 30 s por prova. Executores sem Git, rede, instalação, serviços, delegação ou Progress.
4. **Decisão pendente após 3 · Q99.15a–c** Coordenação repete transições reais em memória entre adaptadores locais (antigo → antigo, antigo → atual, atual → atual), com e sem efeito. Renovar provas cumulativas, reinícios e controles de Q99, Q26, Q45 e Q105–110, inclusive Q99.14 e Q110 com retomadas permitidas e bloqueadas. Exigir aprovação de ameaças da candidata inteira em `.factory/runs/f6-operacao/ameacas121.json` antes dos dois pareceres independentes (técnico e requisitos) e da validação da mesma revisão. Versão separada.

<a id="q110"></a>
### F6 · Q110 A · DRAFT · AC6.4/7

1. **Entrada · Q110a–c** Coordenação confere o [bloqueio](plan.md#q110) e o inventário cumulativo desde `scope115.json`. Ciclo local autorizado sem promoção de Q108, Q109 ou Q99.14.
2. **RED após 1 · Q110a–c** Autor RED edita só `tests/f6-routes.test.mjs`. Portar só os quatro casos Q110 do teste em `tentativa119.json` (decodificar bytes base64 em memória), sem alterar testes anteriores. Usar fixtures de `f6-version.test.mjs` sem registrar seus testes. Reusar `scenario` e `reconcile` de Q99.14 com adaptador real e transporte simulado. Usar prefixo Q110 e timeout de 25 s por caso. Na mesma tabela enxuta reproduzir os [três contrastes](spec.md#q110), conferir em cada caso captura sem lista conhecida e renovação bloqueada, causa original, canais, recibo e efeitos conforme o [contrato](contracts/interface-contract.md#q110), sem sentinelas. Incluir ID malformado em elo antigo já gravado com tamanho suficiente e último elo válido. Reaproveitar controles de reutilização e sucesso com zero, um e dois pareceres.
3. **GREEN após 2 · Q110a–c** Implementador reproduz RED antes de editar só `ship/lib/f6-github.mjs`. Repetir tabela e conferir [invariantes v1](contracts/interface-contract.md#q110). Em 2 e 3 medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-routes.test.mjs` com `TEMP`, `TMP`, `HOME` e `USERPROFILE` exclusivos sob `.test-temp`. Limpar mesmo em falha. Máximo de 25 s por arquivo e 30 s por prova. Executores sem Git, rede, instalação, serviços, delegação ou Progress.
4. **Decisão pendente após 3 · Q110a–c** Coordenação renova provas cumulativas, reinícios e regressões Q108, Q109 e Q99.14, com todos os testes de `tests/f6-routes.test.mjs` e `tests/f6-version-effects.test.mjs`, incluindo mínimos de aprovação e limites de Q110c. Parar se persistir o P1 ou surgir P0/P1. Exigir aprovação independente de ameaças da candidata inteira em `.factory/runs/f6-operacao/ameacas120.json` antes dos dois pareceres locais independentes (técnico e requisitos) e da validação da mesma revisão.
5. **Condicional após 4 · Q110a–c** Com resolução, pareceres favoráveis e validação, coordenação retoma Q99, Q26, Q45, Q105–109 e gates integrais. Versão separada.

<a id="q99-14"></a>
### F6 · Q99.14 A · DRAFT · AC6.4/7

1. **Entrada · Q99.14a–c** Coordenação confere [decisão e retomada](plan.md#q99-14) e inventário cumulativo desde `scope115.json` incluindo Q108 e Q109. Execução local autorizada para este ciclo.
2. **RED após 1 · Q99.14a–b** Autor RED edita só `tests/f6-version-effects.test.mjs`. Prefixar com Q99.14 a [tabela mínima](contracts/interface-contract.md#q99-14) via `scenario` e `reconcile`, adaptador Git real e transporte simulado. Reproduzir as duas falhas, conferir recibos, canais, ordem e destino, contrastar reutilização em caixa diferente inclusive em elo remoto e autoria incerta. Reusar o controle Q74.4 sem duplicá-lo.
3. **GREEN após 2 · Q99.14a–c** Implementador reproduz RED antes de editar somente `ship/lib/f6-github.mjs`. Repetir tabela e regressões do arquivo. Em 2 e 3 medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version-effects.test.mjs` com `TEMP`, `TMP`, `HOME` e `USERPROFILE` exclusivos sob `.test-temp` e limpar mesmo em falha. Máximo de 25 s por arquivo e 30 s por prova. Executores sem Git, rede, instalação, serviços, delegação ou Progress.
4. **Decisão pendente após 3 · Q99.14a–c** Coordenação verifica cumulativamente reinícios, regressões, mínimos de aprovação, ações pendentes e invariantes de [Q99.14c](spec.md#q99-14). Exigir aprovação independente de ameaças da candidata inteira em `.factory/runs/f6-operacao/ameacas118.json` antes dos pareceres independentes técnico e de requisitos e da validação da mesma revisão. Parar em bloqueio.
5. **Condicional após 4 · Q99.14c** Com pareceres favoráveis e validação, coordenação executa o conjunto integral sob Q99, Q26, Q45 e Q105–109. Versão depende de decisão separada.

<a id="q109"></a>
### F6 · Q109 A · DRAFT · AC6.4/7

1. **Entrada · Q109a–c** Coordenação confere [bloqueio e inventário](plan.md#q109) de Q108 + Q109 desde `scope115.json`. Um ciclo local autorizado.
2. **RED após 1 · Q109a–c** Autor RED edita só `tests/f6-version-effects.test.mjs`. Prefixar nomes com Q109. Reusar `scenario` e `reconcile`, adaptador Git real e transporte simulado na [tabela mínima](contracts/interface-contract.md#q109), sem duplicar cobertura. Reproduzir os dois P2, contrastar formatos e vínculos e conferir causa, canais, saída, POSTs por contexto, estados e ausência de avanço.
3. **GREEN após 2 · Q109a–c** Implementador reproduz RED antes de editar somente `ship/lib/f6-decision.mjs` e `ship/lib/f6-github.mjs`. Repetir a tabela e conferir vínculos de instalação e retorno. Em 2 e 3 medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version-effects.test.mjs` com `TEMP`, `TMP`, `HOME` e `USERPROFILE` exclusivos sob `.test-temp`. Limpar mesmo em falha. Limites de 25 s por arquivo e 30 s por prova. Executores sem Git, rede, instalação, serviços, delegação ou Progress.
4. **Decisão pendente após 3 · Q109a–c** Coordenação reconfere inventário cumulativo, reinícios, regressões de Q108, guardas por tentativa, elegibilidade, retiradas, desarme, bootstrap e dependências. Exigir aprovação independente de ameaças da fatia inteira em `.factory/runs/f6-operacao/ameacas117.json`. Se persistir bloqueio, parar. Só após aprovação obter pareceres locais técnico e de requisitos e validação da mesma candidata.
5. **Condicional após 4 · Q109a–c** Com resolução, pareceres favoráveis e validação, coordenação retoma Q99, Q26, Q45, Q105, Q106 e todos os gates integrais. Versão separada.

<a id="q108"></a>
### F6 · Q108 A · DRAFT · AC6.4/7

1. **Entrada · Q108a–c** Coordenação confere inventário, ponte Q107 e lock Q106 contra o [plano](plan.md#q108). Um ciclo local autorizado.
2. **RED após 1 · Q108a–c** Autor RED edita só `tests/f6-version-effects.test.mjs`. Reusar `scenario` e `reconcile` com transporte simulado e adaptador Git real. Tabela mínima dos [casos v1](contracts/interface-contract.md#q108) sem duplicar cobertura. Demonstrar as três omissões, comparar autoria completa e parcial, base e ponta, controles negativos e guardas por tentativa. Conferir saída, canais, causa, POSTs por contexto, estados e ausência de avanço.
3. **GREEN após 2 · Q108a–c** Implementador reproduz RED antes de editar só `ship/lib/f6-decision.mjs` e `ship/lib/f6-github.mjs`. Repetir a tabela e conferir simetria dos predicados. Em 2 e 3 medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version-effects.test.mjs` com `TEMP`, `TMP`, `HOME` e `USERPROFILE` exclusivos sob `.test-temp`. Limpar mesmo em falha. Limites de 25 s por arquivo e 30 s por prova. Executores sem Git, rede, instalação, serviços, delegação ou Progress.
4. **Decisão pendente após 3 · Q108a–c** Coordenação confere inventário final, repete ensaios e regressões Q99.2 e Q100–107, inclusive retiradas, desarme e elegibilidade. Exigir aprovação independente das ameaças em `.factory/runs/f6-operacao/ameacas116.json` antes dos dois pareceres locais, técnico e de requisitos, e validação na mesma candidata. Se persistir qualquer P2, parar.
5. **Condicional após 4 · Q108a–c** Só com resolução dos três P2, aprovações e validação, coordenação retoma Q99 com Q26, Q45, Q105, Q106, Q107 e todos os gates do conjunto integral. Versão separada.

<a id="q107"></a>
### F6 · Q107 A · DRAFT · AC6.4/7

1. **Entrada · Q107a–c** Coordenação autentica inventário e base Q99.13 com lock Q106. Requisitos e arquitetura conferem [escopo e ameaças](plan.md#q107). Um ciclo local. Parar em P0/P1, mudança de escopo, falta de progresso ou persistência dos P2 ao fim do ciclo.
2. **RED após 1 · Q107a–c** Autor RED altera só `tests/f6-version.test.mjs`. No simulador local real, usar tabela mínima dos [contrastes](contracts/interface-contract.md#q107), demonstrar as duas omissões e conferir saída, primeira causa, POSTs por contexto, estados e ausência de avanço. Reusar regressões de retirada independente, guardas, desarme e elegibilidade.
3. **GREEN após 2 · Q107a–c** Implementador reproduz RED antes de alterar só `ship/lib/f6-decision.mjs`. Repetir prova e conferir predicados nas quatro árvores e comparações condicionais. Em 2 e 3 usar `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version.test.mjs` com `TEMP`, `TMP`, `HOME` e `USERPROFILE` exclusivos sob `.test-temp`, limpeza mesmo em falha, 25 s por arquivo e 30 s por prova. Executores sem Git, rede, instalação, serviços, delegação ou Progress.
4. **Decisão pendente após 3 · Q107c** Coordenação autentica inventário final, repete provas de conjunto e obtém aprovação independente das ameaças em `.factory/runs/f6-operacao/ameacas115.json` antes de ambos os pareceres locais, técnico e de requisitos, na mesma candidata.
5. **Condicional após 4 · Q107a–c** Somente com os dois P2 resolvidos e pareceres favoráveis, coordenação retoma Q99 com Q26, Q45, Q105, Q106 e gates integrais. Renovar pareceres e validação de conjunto. Versão separada.

<a id="q99-13"></a>
### F6 · Q99.13 · DRAFT

1. **Entrada · a–c** Coordenação comprova inventário e lock Q106. Requisitos e arquitetura conferem os cinco documentos e o [escopo](plan.md#q99-13). Execução local após essa conferência. Parar em P0/P1, mudança de escopo, falta de progresso ou limite Q99. Sem Git, rede, instalação, serviços, delegação ou Progress.
2. **RED após 1 · Q99.13a/b** Autor RED altera só `tests/f6-version.test.mjs`. Usar tabela curta no simulador real do projeto para os [cinco casos](contracts/interface-contract.md#q99-13). Afirmar saída, causa, POSTs por contexto, estados finais e ausência de avanço. Demonstrar a omissão nas duas combinações.
3. **GREEN após 2 · Q99.13a/b** Implementador reproduz RED, altera só `ship/lib/f6-decision.mjs` e repete a prova. Conferir cobertura dos predicados presentes, inclusive os três hashes, e preservação das verificações dependentes. Em 2 e 3 medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version.test.mjs` com `TEMP`, `TMP`, `HOME` e `USERPROFILE` exclusivos sob `.test-temp`. Limpar ao final mesmo em falha. Limites de 25 s por arquivo e 30 s por prova.
4. **Decisão pendente após 3 · Q99.13c** Coordenação comprova o inventário final e obtém aprovação independente das ameaças em `.factory/runs/f6-operacao/ameacas114.json` antes dos pareceres técnico e de requisitos sobre a mesma candidata.
5. **Após aprovação local de 4 · Q99.13c** Coordenação executa as provas integrais da F6 nos mesmos limites e confere demais origens, Q105, lock Q106, Q104, política e ordem v1, Q26, Q45, Q72, desarme, retiradas e Q99. Versão em etapa separada.

<a id="q99-12"></a>
### F6 · Q99.12 · DRAFT

1. **Preparação · a–c** Coordenação autentica 235 arquivos na sequência cumulativa `f6-diagnosticos-de-leitura` sobre `dcd41e75`, preparação documental `f6-vetos-de-aprovacao` sobre `243e9818`, `f6-vetos-sem-identidades` sobre `38e93991` e esta sobre `0f3fcfe7`, sem promoção intermediária. Autor documental confere [critérios](spec.md#q99-12), [ameaças](plan.md#q99-12), [contrato](contracts/interface-contract.md#q99-12) e guia.
2. **RED após 1 · Q99.12a/b** Autor RED altera só `tests/f6-transition.test.mjs`. Reusar tabela e asserções com poucos contrastes de ausência, omissão e lista explícita nas três operações. Conferir estados, diferenças, quantidades ou `null` e sigilo no JSON inteiro original e retomado. Demonstrar a fuga. Trocar apenas a identidade, conferir digests distintos e recusa do anterior sem escrita. Congelar os dois testes.
3. **GREEN após 2 · a/b** Autor GREEN reproduz RED, altera só `release-bootstrap/scripts/f6.mjs` e repete a prova congelada. Em ambas as fases medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/ship-run.test.mjs tests/f6-transition.test.mjs` com TEMP, TMP, HOME e USERPROFILE exclusivos sob `.test-temp` e limpar ao final. Até 25 s por arquivo e 30 s por prova.
4. **Após 3 · Q99.12c** Coordenação renova provas de Q99.10–12 com projeto válido e ausente, omissão e lista explícita, Q105a/b por consulta, seis contrastes Q104, v1, Q26, Q45, desarme, retiradas e Q99.
5. **Decisão pendente após 4 · a–c** Coordenação obtém aprovação independente de ameaças em `.factory/runs/f6-operacao/ameacas112.json`. Só após aprovação, revisores técnico e de requisitos emitem novos pareceres e validação independente reconfere a mesma candidata. Cada avaliação cobre os dez arquivos cumulativos desde Q99.10.

Execução local pelos respectivos donos, sem Git, rede, instalação, serviços, delegação ou Progress. Parar em P0/P1, mudança de escopo, falta de progresso ou persistência da exposição. Versão separada.

<a id="q99-11"></a>
### F6 · Q99.11 · DRAFT

1. **DRAFT · Q99.11a–c** Coordenação autentica 235 arquivos. Autor documental confronta [critérios](spec.md#q99-11), [ameaças](plan.md#q99-11), [contrato](contracts/interface-contract.md#q99-11), guia e provas privadas.
2. **RED após 1 · a/b** Autor RED altera só `tests/f6-transition.test.mjs`. Estender a tabela Q99.10b com o mínimo de casos, mantendo testes e asserções. Cobrir projeto válido e ausente, lista isolada e vetos juntos nas três operações, valores exatos sem identidades, controles inativos, estado, ausência de proposta e escrita e retorno. Para b, incluir projeto com `required_reviewers=[]` explícito e revisores remotos identificáveis. Nas três operações, conferir as duas entradas numéricas, `protection.projectOK=false`, elegibilidade inalterada e ausência dos IDs no relatório serializado inteiro. Demonstrar omissão e exposição e congelar ambos os testes.
3. **GREEN após 2 · a/b** Autor GREEN reproduz RED, altera só `release-bootstrap/scripts/lib/f6-policy.mjs` e repete a prova congelada. Em RED e GREEN medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/ship-run.test.mjs tests/f6-transition.test.mjs` com TEMP, TMP, HOME e USERPROFILE exclusivos sob `.test-temp`. Limpar ao final. Até 25 s por arquivo e 30 s por prova.
4. **Validação após 3 · a–c** Coordenação renova provas nas duas origens em sequência, `f6-diagnosticos-de-leitura` sobre `dcd41e75` e esta sobre `38e93991` após preparação documental `243e9818`, sem promoção intermediária. Validação e ambos os pareceres cobrem os dez arquivos de `residual109.json` cumulativamente, Q99.10a–c, Q105a/b em cada consulta, seis contrastes Q104, v1, Q26, Q45, desarme e retiradas.
5. **Decisão pendente após 4 · a–c** Coordenação renova a análise e obtém aprovação independente das ameaças em `.factory/runs/f6-operacao/ameacas111.json` antes dos dois pareceres independentes obrigatórios, técnico e de requisitos, sobre a mesma candidata.

**Limite Q99.** Segunda e última correção P2 desta causa. Execução local pelos responsáveis sem Git, rede, instalação, serviços, delegação ou Progress. Parar se a causa persistir, surgir P0/P1, mudar o escopo ou faltar progresso. Versão separada.

<a id="q99-10"></a>
### F6 · Q99.10 · DRAFT

1. **DRAFT · Q99.10a–c** Coordenação autentica os 235 arquivos da [base](plan.md#q99-10). Autor documental confronta os [critérios](spec.md#q99-10) com as provas, o [contrato](contracts/interface-contract.md#q99-10) e o guia.
2. **RED após 1** Autor RED reutiliza simuladores apenas em `tests/ship-run.test.mjs` (a, quatro contrastes de mensagem, saída e pedidos, controles Q105, identidade, reserva e política) e `tests/f6-transition.test.mjs` (b, seis contrastes de diferenças e estado, contagem positiva e restore preservados, c, quatro contrastes de metadados, prova manual, estado comum, ausência, leitura indisponível, controles válidos, sigilo e zero escritas). Demonstrar as três falhas e congelar testes.
3. **GREEN após 2 · Q99.10a–c** Autor GREEN reproduz RED e altera só o fonte indicado por critério no plano. Repetir a prova congelada. Em ambas as fases medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/ship-run.test.mjs tests/f6-transition.test.mjs` com TEMP, TMP, HOME e USERPROFILE na mesma pasta curta exclusiva sob `.test-temp`. Limpar ao final. Limites de 25 s por arquivo e 30 s por prova.
4. **Após 3 · Q99.10a–c** Coordenação reconfere os três P2 e obtém aprovação independente da análise de ameaças em `.factory/runs/f6-operacao/ameacas109.json` antes de solicitar os dois pareceres independentes de técnica e requisitos sobre a mesma candidata.

**Limites e decisão pendente.** Um ciclo local sem Git, rede, instalação, serviços, delegação ou Progress pelos executores. Manter gates e limites de Q99. Parar em P0/P1, mudança de escopo, falta de progresso ou permissão, persistência da causa ou decisão de versão. Retomada de Q99 pela coordenação após resolução. Versão separada.

<a id="q105"></a>
### F6 · Q105 A · DRAFT

1. **DRAFT · Q105a–c** Coordenação autentica os 235 arquivos da [base](plan.md#q105). Autor documental confronta pareceres e provas com os [critérios](spec.md#q105), contrato e guia.
2. **RED após 1 · Q105a–b** Autor RED altera só `tests/ship-run.test.mjs`. Reusar simulador Q56 e controles válidos. Isolar usuários ilegíveis e contextos inválidos na primeira e na última consulta, incluindo indício F6 concorrente. Comparar diagnóstico, saída e pedidos de merge. Demonstrar falhas e congelar testes.
3. **GREEN após 2 · Q105a–b** Autor GREEN reproduz RED, altera só `ship/lib/f6-github.mjs` conforme o plano e repete a prova congelada. Em ambas as fases medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/ship-run.test.mjs` com TEMP, TMP, HOME e USERPROFILE na mesma pasta curta exclusiva sob `.test-temp`. Limpar ao final. Limites de 25 s por arquivo e 30 s por prova.
4. **Após 3 · Q105a–c** Coordenação renova contraprovas dos três relatos Q107, suíte e cobertura de reinício na candidata. Obter aprovação independente da análise de ameaças em `.factory/runs/f6-operacao/ameacas108.json` antes de solicitar os pareceres independentes de técnica e requisitos sobre a mesma revisão.

**Limites e decisão pendente.** Um ciclo local, sem Git, rede, instalação, serviços, delegação ou Progress pelos executores. Parar se a causa persistir, surgir novo P0/P1 ou mudar o escopo. Com a causa resolvida, coordenação retoma Q99 com seus gates e limites. Decisão de versão separada.

<a id="q104"></a>
### F6 · Q104 A · DRAFT

1. **DRAFT · Q104a–c** Coordenação autentica os 235 arquivos da [base](plan.md#q104). Autor documental confronta pareceres e contrastes com critérios, contrato e guia.
2. **RED após 1 · Q104a–b** Autor RED reutiliza os contrastes Q103 em `tests/f6-version.test.mjs` e acrescenta só a regressão mínima de `t2` sem ID de R. Demonstrar a falta do POST devido com diagnóstico preservado. Congelar testes.
3. **GREEN após 2 · Q104a–b** Autor GREEN reproduz RED, altera só `ship/lib/f6-decision.mjs` e comprova a correção. Em RED e GREEN medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version.test.mjs` com TEMP, TMP, HOME e USERPROFILE na mesma pasta curta exclusiva sob `.test-temp` e limpá-la ao final. Limites de 25 s por arquivo e 30 s por prova.
4. **Após 3 · Q104a–c** Coordenação verifica os [seis contrastes](spec.md#q104), os 12 cenários Q103, 520 controles, regressão mínima, origens, reinícios e consumidores. Obter aprovação independente da análise de ameaças vinculada à candidata em `.factory/runs/f6-operacao/ameacas106.json`. Só depois solicitar pareceres separados de técnica e requisitos na mesma revisão.

**Limites e decisão pendente.** Um ciclo local, sem Git, rede, instalação, serviços, delegação ou Progress pelos executores. Parar em P0/P1, mudança de escopo, falta de progresso ou permissão, persistência da causa ou decisão de versão. P2 impeditivo exige requisito obrigatório, gatilho concreto e consequência. Resolvida a causa, coordenação retoma Q99 com seus gates e limites. Versão separada.

<a id="q103"></a>
### F6 · Q103 A · DRAFT

1. **DRAFT · Q103a–c** Coordenação autentica o inventário de 235 arquivos da [base](plan.md#q103). Autor documental confere critérios, contrato e guia com os pareceres e contrastes privados.
2. **RED após 1 · Q103a–b** Autor RED reutiliza Q99.9 só em `tests/f6-version.test.mjs`. Acrescentar contrastes mínimos de papel e vínculo com prova parcial, comparando diagnóstico e POST com os controles. Congelar testes após RED.
3. **GREEN após 2 · Q103a–b** Autor GREEN reproduz RED e corrige só `ship/lib/f6-decision.mjs`. Em ambas as etapas medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version.test.mjs` com TEMP, TMP, HOME e USERPROFILE na mesma pasta curta exclusiva sob `.test-temp` e limpá-la ao final. Limites de 25 s por arquivo e 30 s por prova.
4. **Após 3 · Q103a–c** Coordenação confere as [12 combinações](spec.md#q103) com simulador, os 512 controles anteriores, regressões mínimas, reinícios, demais origens, rotas, bootstrap e consumidores. Renovar pareceres independentes técnico e de requisitos na mesma revisão.

**Decisão pendente.** Um ciclo local. Parar em P0/P1, mudança de escopo, falta de progresso ou permissão, persistência da causa ou decisão de versão. P2 impeditivo exige requisito obrigatório, gatilho concreto e consequência. Resolvida a causa, coordenação retoma Q99 com seus gates e limites. Versão em decisão separada.

<a id="q99-9"></a>
### F6 · Q99.9 · DRAFT

1. **DRAFT · Q99.9a–c** Coordenação autentica o inventário dos 235 arquivos da [base](plan.md#q99-9). Usar os IDs de revisão atribuídos com os 64 hexadecimais. Autor documental confronta os quatro registros privados com os [critérios](spec.md#q99-9). Requisitos e arquitetura conferem especificação, plano, tarefas, [contrato](contracts/interface-contract.md#q99-9) e [guia](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/releases.md#q99-9).
2. **RED após 1 · Autor RED · Q99.9a–b** Só em `tests/f6-version.test.mjs`, reutilizar Q99.8a. Contrastar revisão esperada ausente com PASS e BLOCKED antigos, T1/R vencido/T2 com último ID duplicado ou alheio e papel válido com inválido sob dois vencimentos. Conferir causa, canais e POST por controle. Congelar testes.
3. **GREEN após 2 · Autor GREEN · Q99.9a–b** Reproduzir RED e corrigir só `ship/lib/f6-decision.mjs` conforme plano. Em RED e GREEN medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version.test.mjs` com TEMP, TMP, HOME e USERPROFILE na mesma pasta curta exclusiva sob `.test-temp`, limpar ao final. Até 25 s por arquivo e 30 s por prova. Executores sem Git, rede, instalação, serviços, delegação ou Progress.
4. **Após 3 · Coordenação · Q99.9c** Repetir 503 controles anteriores, regressões mínimas de a e b, contrastes de despacho, papel, revisão ausente, matriz de origens e 65 sequências de reinício conforme Q99.8. Conferir bootstrap, gravação, demais rotas e consumidores.

**Decisão pendente após 4.** Coordenação exige dois pareceres independentes positivos na mesma revisão antes de validar e promover. Após promoção renovar pacote, retorno, suítes e revisão integral até G6. Parar em P0/P1, mudança de escopo, falta de progresso ou permissão, persistência da mesma causa após esta segunda correção ou decisão de versão. P2 impeditivo exige requisito obrigatório, gatilho concreto e consequência.

<a id="q99-8"></a>
### F6 · Q99.8 A · DRAFT

1. **DRAFT · Q99.8a–c** Coordenação autentica os 235 arquivos da [base](plan.md#q99-8). Autor documental confronta os quatro registros locais com os [critérios](spec.md#q99-8) e o [guia F6](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/releases.md#q99-8). Requisitos e arquitetura conferem os cinco documentos antes de RED.
2. **RED após 1 · Autor RED** Só nos três testes abaixo. Para Q99.8a reutilizar Q102 em versão, variar apenas vigência, `BLOCKED` e colisão do segundo retorno, com listas completas. Contrastar PASS vencido, listas ausentes, revisão vencida e rejeição independente estrutural ou vigente. Conferir causa, canais e POST por controle. Para Q99.8b reutilizar Q59 no decisor puro e Q67.3 no transporte simulado, cruzar as duas formas inválidas com as duas operações e fases do [contrato](contracts/interface-contract.md#q99-8). Contrastar usuário válido enriquecido e divergência legível, conferir motivo e ausência de gravação.
3. **GREEN após 2 · Autor GREEN · Q99.8a–b** Reproduzir RED, congelar testes e corrigir só as fontes necessárias do plano. Em ambas as etapas executar `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version.test.mjs tests/f6-bootstrap.test.mjs tests/f6-transition.test.mjs` com TEMP, TMP, HOME e USERPROFILE na mesma pasta curta exclusiva sob `.test-temp`, limpar ao final. Até 25 s por arquivo e 30 s por prova. Executores sem Git, rede, serviços, instalação, delegação ou Progress.
4. **Após 3 · Coordenação · Q99.8c** Repetir 405 controles, regressões mínimas de a e b, bootstrap, transição, matriz de origens, contraprovas de vigência e leitura e 65 sequências de reinício antes dos dois pareceres independentes.

**Decisão pendente após 4.** Manter Q99 até G6, exigir todos os gates e dois pareceres positivos. Após promoção renovar pacote, retorno, suítes e revisão integral. Versão exige decisão separada. Parar em P0/P1, mudança de escopo, falta de progresso, mesma causa após duas correções, falta de permissão ou decisão de versão. P2 impeditivo exige obrigação, gatilho concreto e consequência.

<a id="q102"></a>
### F6.06–07 · Q102 A · Ship · DRAFT

1. **DRAFT · Q102.1–3** Coordenação autentica os 235 arquivos da [base](plan.md#q102). Autor documental confronta parecer técnico e contrastes de Q101 com os cinco textos. Arquitetura e requisitos conferem os cinco antes de RED.
2. **RED após 1 · Autor RED · Q102.1–2** Só em `tests/f6-version.test.mjs`, reutilizar Q100.2 e Q101.2. Isolar a colisão do segundo retorno em outra caixa só em disco, com autor privado distinto e variações de vínculo interno. Contrastar com retorno independente e autoria apenas vencida. Conferir canais, causa e POST por controle conforme [v1](contracts/interface-contract.md#q102).
3. **GREEN após 2 · Autor GREEN · Q102.1–2** Reproduzir RED, congelar testes e corrigir só `ship/lib/f6-decision.mjs`. Em RED e GREEN medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version.test.mjs` com TEMP, TMP, HOME e USERPROFILE na mesma pasta curta exclusiva sob `.test-temp`, limpar ao final. Até 25 s por arquivo e 30 s por prova.
4. **Após 3 · Coordenação · Q102.1–3** Conferir cada origem isolada, colisão legítima e falsos positivos. Antes de novos pareceres repetir 401 controles mais regressões mínimas, prova da gravação e 65 sequências de reinício conforme [Q101](#q101). Parar se persistir a causa.

**Decisão pendente após 4.** Resolvida a causa, retomar Q99 até G6 sob os gates, dois pareceres independentes positivos, limites de parada e regra de P2 de [Q101](#q101). Após promoção renovar pacote, retorno, suítes e revisão integral. Decisão de versão separada.

<a id="q101"></a>
### F6.06–07 · Q101 A · Ship · DRAFT

[Critérios](spec.md#q101) · [Plano](plan.md#q101) · [Contrato](contracts/interface-contract.md#q101). Um ciclo local, executores sem Git, rede, instalação, serviço, delegação ou Progress.

1. **DRAFT · Q101.1–3** Coordenação autentica o inventário de 235 arquivos e conserva a revisão integral do plano. Autor documental confronta os dois pareceres Q100 e os contrastes com os cinco textos. Arquitetura e requisitos conferem os cinco antes de RED.
2. **RED após 1 · Autor RED** Apenas em `tests/f6-version-effects.test.mjs` variar Q96.2 na confirmação entre um e dois EIO antes da troca (Q101.1). Conferir canais, imagem e efeitos. Apenas em `tests/f6-version.test.mjs` partir de Q100.2 com disco válido e retornos independentes, atribuir o segundo só na cópia privada e variar isoladamente revisão interna ou contexto frente ao vínculo vigente (Q101.2). Conferir causa e POST por controle.
3. **GREEN após 2 · Autor GREEN · Q101.1–2** Reproduzir RED, congelar testes e corrigir só nas duas fontes do plano. Em ambas as fases medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version-effects.test.mjs tests/f6-version.test.mjs` com TEMP, TMP, HOME e USERPROFILE na mesma pasta curta exclusiva sob `.test-temp`, limpar ao final. Até 25 s por arquivo e 30 s por prova.
4. **Após 3 · Coordenação · Q101.1–3** Antes dos pareceres repetir 398 controles anteriores, regressões mínimas e contraprovas conforme [passo 4 de Q100](#q100). Comparar as três rotas de confirmação, as duas fontes de autoria e 65 sequências de reinício com mesma prova e histórico por sequência. Se persistir a causa, parar.

**Decisão pendente após 4.** Resolvidas ambas, retomar Q99 até G6 com todos os gates e dois pareceres independentes positivos na mesma revisão, técnica e requisitos. Após promoção renovar pacote, retorno, suítes e revisão integral. P2 impeditivo exige requisito obrigatório, gatilho concreto e consequência. Parar em P0/P1, mudança de escopo, falta de progresso ou permissão, mesma causa após duas correções ou decisão de versão, que segue separada.

<a id="q100"></a>
### F6.06–07 · Q100 A · Ship · DRAFT

[Critérios](spec.md#q100) · [Plano](plan.md#q100) · [Contrato](contracts/interface-contract.md#q100). Ciclo local sem Git, rede, instalação, serviço, delegação ou Progress.

1. **DRAFT · Q100.1–3** Autor documental parte dos pareceres e contrastes da base do plano, confere cinco textos, consumidores e exemplos. Coordenação autentica os 235 arquivos por `inventory(process.cwd()).digest` e conserva os 64 hexadecimais da revisão atribuída.
2. **RED após 1 · Autor RED** Q100.1 em `tests/f6-version-effects.test.mjs` reutiliza Q99.6 mantendo o pedido ativo após o primeiro disable ignorado. Comparar sucesso e EIO antes/depois na nova confirmação, verificando recibo, canais e efeitos. Q100.2 em `tests/f6-version.test.mjs` reutiliza Q99.2 sem ambas as listas, variando o segundo executionId entre independente e autor do relatório em outra caixa. Conferir causa e status pelo contrato.
3. **GREEN após 2 · Autor GREEN · Q100.1–2** Reproduzir RED, congelar testes e corrigir só as duas fontes do plano. Em RED e GREEN medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version-effects.test.mjs tests/f6-version.test.mjs` com TEMP, TMP, HOME e USERPROFILE na mesma pasta curta exclusiva em `.test-temp`, limpar ao final. Limites de 25 s por arquivo e 30 s por prova.
4. **Q100.1–3 após 3 · Coordenação** Antes dos pareceres repetir 394 controles, regressões mínimas, contraprovas e [passo 4 de Q99.6–7](#q99-6), incluindo 65 sequências de reinício com mesma prova e histórico por sequência. Comparar estados, diagnósticos e efeitos nas três rotas antes/depois e nas duas fontes de autoria. Se a causa persistir, parar.

**Decisão pendente após 4.** Resolvidas as causas, retomar Q99 e seus gates. Pareceres documentais cobrem os cinco textos. Técnica e requisitos independentes exigem dois PASS na mesma revisão para G6. Após promoção renovar pacote, retorno, suítes e revisão integral. Aplicar §14.1 sem novas obrigações. P2 impeditivo requer obrigação, gatilho concreto e consequência. Parar em P0/P1, mudança de escopo, falta de progresso ou permissão, mesma causa após duas correções ou decisão de versão, que permanece separada.

<a id="q99-6"></a>
### F6.06–07 · Q99.6–7 · Decisão A · Ship · DRAFT

[Critérios](spec.md#q99-6) · [Plano](plan.md#q99-6) · [Contrato](contracts/interface-contract.md#q99-6). Execução local sem Git, serviços, rede, delegação ou Progress. Preservar v1, Q26, Q45 e Q71–99.

1. **Q99.6–7 · DRAFT** Autor documental confronta os dois P2 de `f6-aviso-na-retomada-Review-technical-atual.json` e `q99b-contrastes.json` com os cinco textos na revisão integral do plano.
2. **RED após 1 · Autor RED** Para Q99.6 em `tests/f6-version-effects.test.mjs`, repetir Q99.4 sem erro de leitura e aplicar `failReceiptOnce` só à confirmação do `disable` anterior, com `afterReplace` falso e verdadeiro. Conferir causa, disco, avisos e interrupção. Para Q99.7 em `tests/f6-publication.test.mjs`, reproduzir `scheduledDraft` de `tests/f6-suspension.test.mjs` sem revogação, usar `ignoreDisable=true` em rascunho e mudar só `draft=false`. Conferir retorno, repetição, limpeza, ações e estados do contrato.
3. **Q99.6–7 · GREEN após 2** Autor GREEN reproduz RED, congela testes e altera só a composição indicada no plano. Em RED e GREEN medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version-effects.test.mjs tests/f6-publication.test.mjs` com TEMP, TMP, HOME e USERPROFILE na mesma pasta curta exclusiva em `.test-temp`, limpa depois. Até 25 s por arquivo e 30 s por prova.
4. **Q99.1–7 · Coordenação** Comparar controles e contrastes antes e depois da correção. Após 3, repetir Q92.1, Q99.4 e o [passo 4 anterior](#q99-4) antes dos pareceres.

**Decisão pendente após 4.** Técnica e requisitos revisam toda Q99, inclusive bases supersedidas `f6-destino-e-presenca` e `f6-aviso-na-retomada`. Aplicar [paradas de Q99](#q99) e §14.1 sem novas obrigações. P2 exige requisito obrigatório, gatilho concreto e consequência. G6 requer dois PASS na mesma revisão de 64 caracteres. Versão separada.

<a id="q99-4"></a>
### F6.06–07 · Q99.4 · Decisão A · Ship · DRAFT

[Critérios](spec.md#q99-4) · [Plano](plan.md#q99-4) · [Contrato](contracts/interface-contract.md#q99-4). Continuação local autorizada após GREEN preservado, sem Git, rede, serviço, delegação ou Progress. Manter Q26, Q45, Q71–98, v1 e bootstrap.

1. **Q99.4–5 · DRAFT** Autor documental confere `q99-pendencia.json`, `q99-recovery-green.json` e `f6-destino-e-presenca-retomada.tap` com os cinco textos. P2 de Q92.1 exige explicitar a confirmação pendente. Na segunda leitura falha, só o desarme aparece e o operador perde a instrução de retomada.
2. **Q99.4 · RED após 1** Autor RED acrescenta só um teste em `tests/f6-version.test.mjs`, sem interromper Git nem alterar Q92.1. Em `scenario(t)`, ligar `remote.rearmAfterReview` e `remote.ignoreDisable`, chamar `reconcile` e conferir aprovação parcial. Definir `remote.session.armed = false`, remover as duas flags e fazer `remote.secondRepo` lançar erro comum. Repetir `reconcile` sem trocar referência. Conferir saída, ambos os avisos uma vez cada, estados, ação sem confirmação e zero novos efeitos.
3. **Q99.4–5 · GREEN após 2** Autor GREEN congela testes, reproduz RED e altera apenas `ship/lib/f6-publish.mjs`. Conferir avisos existentes e limites do contrato. Em ambas as etapas medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version.test.mjs` com TEMP, TMP, HOME e USERPROFILE na mesma pasta curta exclusiva em `.test-temp`, limpa depois. Até 25 s por arquivo e 30 s por prova.
4. **Q99.1–5 · Coordenação após 3** Antes dos pareceres, repetir Q92.1 original e todo o [passo 4 anterior](#q99), inclusive controles anteriores, oito contrastes com campos permutados, recuperação e 65 sequências. Comparar causas, destinatários, estados e efeitos também nos limites de Q99.5.

**Decisão pendente após 4.** Técnica e requisitos revisam toda a Q99, inclusive a parte substituída. Aplicar §14.1 e as condições de parada de [Q99](#q99). P2 exige critério obrigatório, gatilho concreto e impacto. Prosseguir até G6 com ambos os PASS na mesma revisão. Versão separada.

<a id="q99"></a>
### F6.06–07 · Q99 A · Ship · DRAFT

[Critérios](spec.md#q99) · [Plano](plan.md#q99) · [Contrato](contracts/interface-contract.md#q99). Execução local autorizada pela demanda sobre `39e91837`, sem Git, serviço, rede, delegação ou Progress. Preservar v1, Q26, Q45, Q71–98 e bootstrap.

1. **Q99.1–3 · DRAFT após Q98** Autor documental confronta `pareceres98.json`, `q98-produto.json` e `q98-retornos.json` com os cinco documentos, exemplos e links. Requisitos e arquitetura conferem antes do RED o mapa dos dois fluxos, incluindo recuperação, consumidores e guardas.
2. **Q99.1–2 · RED após 1** Autor RED reutiliza fixtures existentes. Em `tests/f6-publication.test.mjs`, contrastar troca isolada de SHA e de referência com destino igual sem pedido e pedido ativo. Conferir confirmação, avisos e efeitos. Em `tests/f6-version.test.mjs`, estender Q75.2 mantendo todas as asserções, variando presença de autores com arquivos ausentes e retornos inválidos. Conferir controle de mera ausência, causa, saídas, POSTs e estados.
3. **Q99.1–2 · GREEN após 2** Autor GREEN reproduz RED, congela testes e corrige apenas as duas regras comuns nas duas fontes do plano. Em RED e GREEN medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-publication.test.mjs tests/f6-version.test.mjs` com TEMP, TMP, HOME e USERPROFILE na mesma pasta curta exclusiva em `.test-temp`, limpa depois. Até 25 s por arquivo e 30 s por prova.
4. **Q99.1–3 · Coordenação após 3** Repetir controles e regressões do [passo 4 Q98](#q98), regressões mínimas e 65 sequências de reinício no total. Comparar base e candidata em transporte simulado, processos distintos com mesmo recibo e histórico por sequência. Conferir consumidores, quatro contrastes do produto, recuperação e releituras nas duas classes, merge, rearme e retiradas. Cruzar as oito combinações de autores, arquivos e formato dos retornos, permutar campos e conferir causa, vínculo, vigência, elegibilidade, avisos, recibo e efeitos. Admitir só diferenças previstas no contrato. Concluir antes de ambos os pareceres locais.

**Decisão pendente após 4.** Revisores independentes de técnica e requisitos aplicam §14.1 sem novos requisitos, até dez linhas por achado. P2 impeditivo exige requisito obrigatório, gatilho concreto e consequência. Repetir SDD e TDD para P2/P3 obrigatórios até G6 e dois PASS na mesma revisão. Parar em P0/P1, mudança de escopo, falta de progresso ou permissão ou mesma causa após duas correções. Decisão de versão separada.

<a id="q98"></a>
### F6.06–07 · Q98 · Ship · DRAFT

[Critérios](spec.md#q98) · [Plano](plan.md#q98) · [Contrato](contracts/interface-contract.md#q98). Demanda confirmada sobre `5c9b87ef`. Um ciclo local, sem Git, serviço, rede, delegação ou Progress.

1. **Q98.1–3 · DRAFT** Autor documental confronta pareceres, contraprovas e cobertura Q97 com os cinco documentos e valida exemplos e links. Antes do RED, requisitos e arquitetura conferem todos os caminhos do plano, inclusive recuperação frustrada, conflito, leitura real e merge.
2. **Q98.1–2 · RED após 1** Autor RED estende apenas Q96.2 em `tests/f6-version-effects.test.mjs`, mantendo os onze testes, nomes e todas as asserções. Contrastar confirmação isolada e junto da ampliação, antes e depois de cada troca, inclusive momentos mistos. Verificar avisos, confirmação, interrupção e retomada mantendo os controles de leitura.
3. **Q98.1–2 · GREEN após 2** Autor único reproduz RED, congela testes e corrige só o diagnóstico no limite comum em `ship/lib/f6-publish.mjs`. Em RED e GREEN medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version-effects.test.mjs` com TEMP, TMP, HOME e USERPROFILE na mesma pasta curta exclusiva em `.test-temp`, limpa depois. Até 25 s por arquivo e 30 s por prova.
4. **Q98.1–3 · Coordenação após 3** Repetir 383 testes e [passo 4 Q97](#q97) completo (21 transições, 59 sequências), mais os contrastes da confirmação do P2. Na base e candidata usar transporte simulado e processos distintos com mesmo recibo e histórico dentro de cada sequência. Conferir diferenças de avisos e invariância de efeitos, decisões, leituras, recibo e saídas antes de ambos os pareceres.

**Decisão pendente após 4.** Revisores técnico e de requisitos avaliam localmente toda a fatia pelo §14.1, sem novos requisitos. Até dez linhas por achado. P2 impeditivo exige requisito obrigatório, gatilho concreto e consequência. Parar em novo bloqueio, P0/P1 ou mudança de escopo. Rodada integral Q90 só após aprovações e provas conjuntas.

<a id="q97"></a>
### F6.06–07 · Q97 A · Ship

[Critérios](spec.md#q97) · [Plano](plan.md#q97) · [Contrato](contracts/interface-contract.md#q97). Demanda confirmada sobre `638fc4f0`, limitada aos dois P2 de Q96.

1. **Q97.1–3 · DRAFT** Autor documental confronta pareceres, contraprovas e cobertura Q96 com os cinco documentos e confere exemplos e links. Antes do RED, arquitetura e requisitos confrontam confirmação histórica, estado vigente do mesmo destino e causa real da falha.
2. **Q97.1–2 · RED após 1** Autor RED estende só os testes Q96 em `tests/f6-version-effects.test.mjs`, mantendo os onze casos, nomes e asserções. Contrastar rearme, ausência, atividade contínua e recusa, inclusive validade antes de envio falho. Conferir causas isoladas e concomitantes, ambos os momentos do EIO, avisos, efeitos e retomada.
3. **Q97.1–2 · GREEN após 2** Autor único reproduz RED, congela testes e altera só o diagnóstico em `ship/lib/f6-publish.mjs`. RED e GREEN medem `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version-effects.test.mjs` com TEMP, TMP, HOME e USERPROFILE na mesma pasta curta exclusiva em `.test-temp`, limpa depois. Até 25 s por arquivo e 30 s por prova.
4. **Q97.1–3 · Coordenação após 3** Renovar 383 controles e regressões reutilizando testes Q96. Repetir na base e candidata o [passo 4 Q96](#q96) completo (17 transições e 53 sequências) mais os contrastes Q97, transporte simulado e processos distintos com mesmo recibo e histórico por sequência. Conferir avisos, causas e invariância de leituras, efeitos, decisões, recibo e códigos de saída.

**Decisão pendente após 4.** Revisores técnico e de requisitos emitem os dois pareceres locais §14.1 da fatia inteira após as provas. Até dez linhas por achado. P2 impeditivo exige requisito obrigatório, gatilho concreto e impacto. Parar em novo bloqueio, P0/P1 ou mudança de escopo. Rodada integral Q90 só após aprovações e provas conjuntas.

<a id="q96"></a>
### F6.06–07 · Q96 A · Ship

[Critérios](spec.md#q96) · [Plano](plan.md#q96) · [Contrato](contracts/interface-contract.md#q96). Demanda confirmada sobre `d65f56d7`, limitada aos P2 técnico e de requisitos de Q95.

1. **Q96.1–3 · DRAFT** Autor documental confronta pareceres, contraprovas e cobertura Q95 com os cinco documentos. Conferir links, guia e exemplos. Arquitetura e requisitos confrontam recibo e avisos da mesma ação e destino, inclusive em recuperação, antes do RED.
2. **Q96.1–2 · RED após 1** Autor RED mantém os oito casos e asserções em `tests/f6-version-effects.test.mjs`. Só ali, reutilizar fixtures para provar confirmação e aviso único com quinta leitura recusada e nos dois momentos do EIO na ampliação. Conferir conflito, efeitos por destino, interrupção e retomada sem duplicação.
3. **Q96.1–2 · GREEN após 2** Autor único reproduz RED, congela testes e altera só `ship/lib/f6-publish.mjs`. RED e GREEN medem `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version-effects.test.mjs` com TEMP, TMP, HOME e USERPROFILE na mesma pasta curta exclusiva em `.test-temp`, limpa depois. Até 25 s por arquivo e 30 s por prova.
4. **Q96.1–3 · Coordenação após 3** Renovar 380 controles e regressões mínimas. Repetir na base e candidata o [passo 4 Q95](#q95) completo (15 transições, 50 sequências) mais os dois achados Q96. Usar transporte simulado e processos distintos com mesmo recibo e histórico entre chamadas de cada sequência. Comparar ações, contagens, suspensão, intenções, saída e avisos.

**Decisão pendente após 4.** Coordenação confere provas antes dos dois pareceres locais §14.1 da fatia inteira. Revisores técnico e de requisitos limitam cada achado a dez linhas. P2 impeditivo exige requisito obrigatório, gatilho concreto e impacto. Parar em novo bloqueio, P0/P1 ou mudança de escopo. Rodada integral Q90 somente após aprovações e provas conjuntas.

<a id="q95"></a>
### F6.06–07 · Q95 A · Ship

[Critérios](spec.md#q95) · [Plano](plan.md#q95) · [Contrato](contracts/interface-contract.md#q95). Demanda confirmada sobre `d01934d9` após bloqueio técnico P1 e de requisitos P2 em Q94.

1. **Q95.1–3 · DRAFT** Autor documental confronta pareceres, contraprovas e cobertura Q94 com os cinco documentos. Conferir links, exemplos, compatibilidade e guia.
2. **Q95.1–2 · RED após 1** Autor RED preserva os cinco casos e asserções em `tests/f6-version-effects.test.mjs`. Só ali, reutilizar fixtures para provar a parada nos dois momentos do EIO e a retomada sem duplicação, e com `pullResponse` a confirmação tardia no recibo e em stderr sem repetir desarme ou POSTs.
3. **Q95.1–2 · GREEN após 2** Autor único reproduz RED, congela testes e altera só `ship/lib/f6-publish.mjs`. RED e GREEN medem `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version-effects.test.mjs` com TEMP, TMP, HOME e USERPROFILE na mesma pasta curta exclusiva em `.test-temp`, limpa depois. Até 25 s por arquivo e 30 s por prova.
4. **Q95.1–3 · Coordenação após 3** Renovar 377 controles e regressões. Comparar base e candidata no [passo 4 Q94](#q94) completo (13 transições, 43 sequências) mais os dois cenários Q95. Usar transporte simulado e processos separados com mesmo recibo e histórico entre chamadas de cada sequência. Conferir diferenças de ações, contagens, suspensão, intenções, saída e avisos, inclusive sem EIO e com pedido ainda ativo.

**Decisão pendente após 4.** Coordenação confere provas antes dos dois pareceres locais §14.1 sobre a fatia inteira. Revisores técnico e de requisitos limitam cada achado a dez linhas. P2 impeditivo exige requisito obrigatório, gatilho concreto e impacto. Parar em novo bloqueio, P0/P1 ou mudança de escopo. Rodada integral Q90 somente após aprovações e provas conjuntas.

<a id="q94"></a>
### F6.06–07 · Q94 A · Ship

[Critérios](spec.md#q94) · [Plano](plan.md#q94) · [Contrato](contracts/interface-contract.md#q94). Coordenação confirmou A sobre `be0f0dfe` após os pareceres bloqueados da Q93. Execução local autorizada em sequência.

1. **Q94.1–4 · DRAFT** Autor documental parte dos pareceres, efeitos, identidade e cobertura Q93. Conferir os cinco documentos, exemplos, links, consumidores e compatibilidade.
2. **Q94.1–3 · RED após 1** Autor RED cria só `tests/f6-version-effects.test.mjs` com fixtures exportadas por `tests/f6-version.test.mjs`. Preservar todos os testes anteriores (retomada já leva 23,86 s). Demonstrar cinco falhas de produto com o mínimo de casos. Nas sequências 9–13 abaixo conferir recibo, efeitos, estados e diagnósticos.
3. **Q94.1–3 · GREEN após 2** Autor único reproduz RED, congela testes e aplica o plano. RED e GREEN medem `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version-effects.test.mjs` com `TEMP`, `TMP`, `HOME` e `USERPROFILE` na mesma pasta curta exclusiva por prova em `.test-temp`. Limpar depois. Até 25 s por arquivo e 30 s por prova.
4. **Q94.1–4 · Coordenação após 3** Estender o [passo 4 Q93](#q93). Comparar base e candidata com mesmo transporte simulado e dados fictícios, processos distintos por etapa e revisão, mantendo o mesmo recibo e histórico por sequência em cada revisão. Registrar revisões, processos, continuidade, entradas, saídas, avisos e efeitos antes dos pareceres. Lista fechada de sequências para esta extensão, preservando os casos Q93.
   - 1–4. Ordem inversa dos títulos, dúvida legítima resolvida, merge inicial, merge sem SHA seguido de SHA coerente.
   - 5–8. Conflito de persistência, outro PR de versão na mesma ponta, negativas de origem, CI final pendente seguida de confirmação.
   - 9–10 (Q94.1). Versão terminal sem decisão seguida de produto armado em outro PR na mesma ponta. Aprovação A seguida de merge B sem SHA e retomada contraditória em B, conferindo também a imagem de A.
   - 11–13 (Q94.2–3). Divergência só durante retirada de validação, só após desarme e na confirmação de merge com par e histórico coerentes.
   - Verificar 372 controles e regressões. Registrar diferenças inclusive quando a base falhar.

**Decisão pendente após 4.** Revisores locais técnico e de requisitos avaliam toda a fatia (§14.1), até dez linhas por achado. P2 impeditivo exige requisito obrigatório, gatilho concreto e impacto. Parar em novo bloqueio, P0/P1 ou mudança de escopo. Coordenação só libera rodada integral Q90 após aprovações e provas conjuntas.

<a id="q93"></a>
### F6.06–07 · Q93 A · Ship

[Critérios](spec.md#q93) · [Mapa](plan.md#q93) · [Contrato](contracts/interface-contract.md#q93). Coordenação confirmou A sobre `fd31af9d` após os quatro achados reproduzidos em `.factory/runs/f6-operacao/pareceres92.json` e `q92-confirmados.json` da mesma pasta. Sem decisão aberta. Um ciclo local autorizado.

1. **Q93.1–3 · DRAFT** Autor documental confronta leituras, erros, saídas e retomadas do mapa com contrato, história e guia antes do RED.
2. **Q93.1–2 · RED após 1** Autor RED preserva os 41 casos e asserções em `tests/f6-version-resume.test.mjs`. Com auxiliares, acrescenta só regressões dos achados. Para Q93.1 conferir legítimo → divergente → restaurado com duas indisponibilidades (par total e parcial) e nulo → divergente → restaurado, sem avanço indevido e com retiradas proporcionais. Para Q93.2 conferir segunda leitura sem recibo e releitura após desarme mínimo, retomada armada com aviso, saída 1 e zero novos efeitos.
3. **Q93.1–3 · GREEN após 2** Autor único reproduz RED, congela testes, centraliza captura conforme mapa e repete prova. Ambos medem `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version-resume.test.mjs` com TEMP, TMP, HOME e USERPROFILE na mesma pasta curta exclusiva sob `.test-temp`, limpa ao final. Limites de 25 s por arquivo e 30 s por prova.
4. **Q93.1–3 · Coordenação após 3** Comparar base e candidata no simulador com reinício em processos distintos e mesmo recibo por sequência. Incluir ordem inversa, dúvida legítima, merge inicial, SHA posterior, conflito de persistência, outro PR na mesma ponta, negativas e CI. Conferir 367 controles e regressões antes dos pareceres locais técnico e de requisitos sobre toda a fatia (§14.1).
5. Após 4, cada revisor limita cada achado a dez linhas. P2 impeditivo exige requisito obrigatório, gatilho concreto e impacto. Parar em novo bloqueio, P0/P1 ou mudança de escopo. Coordenação só libera rodada integral Q90 após aprovações e provas conjuntas.

<a id="q92"></a>
### F6.06–07 · Q92 A · Ship

[Critérios](spec.md#q92) · [Plano](plan.md#q92) · [Contrato](contracts/interface-contract.md#q92). Coordenação definiu A sobre `3d38edc2` pelos pareceres bloqueados em `.factory/runs/f6-operacao/pareceres91.json`, `q91-confirmacao.json` e `q91-continuidade.json` da mesma pasta. Sem decisão aberta. Autorizado um ciclo local.

1. Após DRAFT, arquitetura e requisitos conferem os cinco textos, identidade, reinício e confirmação posterior.
2. Após 1, autor RED estende auxiliares de `tests/f6-version-resume.test.mjs` mantendo os 39 testes e asserções. Duas regressões entre chamadas, sem matriz extensa. Após RED, autor único GREEN reproduz as falhas com testes congelados e corrige ambos conforme plano. Medir cada prova conforme [Q90, passo 3](#q90-ship).
   - **Q92.1** Recuperar comparação após falha persistente e título restaurado. Conferir bloqueio, retiradas no par completo e parcial e avanço elegível no controle legítimo.
   - **Q92.2** Reter merge sem SHA na leitura 7. Conferir aviso, suspensão e zero efeitos na retomada armada. Verificar também confirmação coerente posterior.
3. **Q92.3** Após GREEN, coordenação compara anterior e candidata em processos separados com GitHub simulado e mesmo recibo v1 entre chamadas de cada execução. Verificar ambos os reinícios, isolamento entre PRs de mesmo SHA, saídas e sigilo. Executar 365 controles e regressões antes dos pareceres locais independentes técnico e de requisitos sobre toda a fatia (§14.1).
4. P2 impeditivo exige requisito obrigatório, gatilho concreto e impacto. Parar em novo bloqueio, P0/P1 ou mudança de escopo. Coordenação reserva a rodada integral Q90 até aprovações e provas do conjunto.

<a id="q91"></a>
### F6.06–07 · Q91 A · Ship

[Critérios](spec.md#q91) · [Plano](plan.md#q91) · [Contrato](contracts/interface-contract.md#q91). Coordenação definiu Q91.1–4 sobre `d2f935c0` pelos insumos `.factory/runs/f6-operacao/pareceres90.json` e `q90-contraprova.json` da mesma pasta. Sem decisão aberta. Um ciclo local autorizado.

1. Após DRAFT, requisitos e arquitetura confrontam os cinco textos com os seis cenários, recuperação, saídas e v1.
2. Após 1, autor RED usa só `tests/f6-version-resume.test.mjs`, preserva os 33 casos e asserções e reutiliza auxiliares e tabelas sem ampliar matriz. Para cada linha abaixo, autor único GREEN implementa o ajuste do plano após reproduzir RED com testes congelados.
   - **Q91.1** Reter título nos dois pares e conferir retiradas, suspensão e ausência de avanço após recuperação da prova.
   - **Q91.2** Recuperar intenção e conferir histórico, retirada única e controle existente de pendência legítima.
   - **Q91.3** Bloquear efeitos após merge e conferir zero POST e desarme nas duas retomadas, com aviso preservado.
   - **Q91.4** Recuperar gravação e conferir SHA, suspensão e saída na primeira chamada com EIO.
3. RED e GREEN medem cada prova conforme [Q90, passo 3](#q90-ship). Após GREEN, pareceres locais nos dois eixos de §14.1 sobre toda a fatia. Parar em novo bloqueio, P0/P1 ou mudança de escopo. Coordenação conduz contraprovas, 359 controles, retorno isolado e validação conjunta após promoções. Revisão integral aguarda aprovação local e provas conjuntas.

<a id="q90-ship"></a>
### F6.06–07 · Q90 A · Ship

[Critérios](spec.md#q90-ship) · [Plano](plan.md#q90-ship) · [Contrato](contracts/interface-contract.md#q90-ship). Coordenação delimitou Q90.1–2 sobre `df472c7a` a partir de `pareceres89.json` e `q89-integral-{titulo,parcial,merge}.json` em `.factory/runs/f6-operacao/`. Sem decisão aberta nesta fatia. Q90.3–4 seguem separadas.

1. **Após DRAFT** · Requisitos e arquitetura conferem os cinco textos e ambos os critérios antes de RED.
2. **RED após 1** · Autor RED reutiliza a fixture de retomada, sem matriz, preservando casos e asserções.
   - **Q90.1** Divergir só na primeira leitura com par completo e parcial. Verificar recibo antes da reconfirmação, retiradas, diagnóstico, ausência de novo sucesso e suspensão na retomada. Contrastar com título estável e inconclusivo.
   - **Q90.2** Integrar na leitura 7 antes do último verde. Conferir SHA, suspensão e aviso na primeira chamada, validação pendente e zero efeitos adicionais até a retomada inclusive. Comparar com a via final.
3. **GREEN após conferência de 2** · Implementador Ship reproduz RED com testes congelados e corrige ambos nos pontos comuns do plano. Em cada prova RED/GREEN executar `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version-resume.test.mjs`. Usar uma mesma pasta curta exclusiva por execução sob `.test-temp` para `TEMP`, `TMP`, `HOME` e `USERPROFILE`. Limpar mesmo em falha. Limites de 25 s por arquivo e 30 s por prova.
4. **Após 3** · Coordenação renova contraprovas e controles anteriores antes dos pareceres. Revisores locais conferem a candidata inteira e §14.1. Até dez linhas por achado. P2 impeditivo exige critério obrigatório, gatilho concreto e consequência. Justificar demais P2/P3.
5. **Após aprovações locais** · Só coordenação integra, valida o pacote e abre uma rodada integral. Parar em novo bloqueio, P0/P1 ou mudança de escopo.

<a id="q90-bootstrap"></a>
### Q90 A · Bootstrap · [Critérios](spec.md#q90-bootstrap) · [Plano](plan.md#q90-bootstrap) · [Contrato](contracts/interface-contract.md#q90-bootstrap)

Coordenação delimitou Q90.3–4 sobre Q89 `df472c7a`. Sem decisão aberta. Só DRAFT nesta atribuição. Parar em novo bloqueio, P0/P1 ou mudança de escopo.

1. **Após DRAFT** · Requisitos e arquitetura conferem os cinco documentos, consumidores e limites de ambos os critérios antes do RED.
2. **RED após 1** · Autor RED cobre Q90.3 em `tests/f6-bootstrap.test.mjs` com os cinco casos de `audit` do contrato nas duas fases e operações. Exigir falha real nos inválidos e conferir efeitos nos válidos. Para Q90.4 em `tests/f6-transition.test.mjs`, Q50 A antes do lock, contrastar os dois destinos de Q68.1 via `f.unchanged(() => f.run(op))` em ambas as operações. Controle já verde na base. Preservar todas as asserções, inclusive retomada, e congelar testes após RED.
3. **GREEN após RED conferido** · Implementador bootstrap corrige somente Q90.3 no arquivo do plano. Em RED e GREEN executar `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-bootstrap.test.mjs tests/f6-transition.test.mjs`. No Windows isolar `TEMP`, `TMP`, `HOME` e `USERPROFILE` em pasta curta exclusiva por execução sob `.test-temp` e limpar mesmo em falha. Limites de 25 s por arquivo e 30 s por processo.
4. **Após GREEN** · Coordenação repete casos e provas. Revisores dos dois eixos conferem recorte e critérios em pareceres locais com gatilho, efeito e impedimentos por achado.

<a id="q89"></a>
### F6.06–07 · Q89 A · Confirmação e primeira negativa

[Critérios](spec.md#q89) · [Plano](plan.md#q89) · [Mapa](contracts/interface-contract.md#q89). Coordenação delimitou dois P2 da Q88 `28139d26` em `.factory/runs/f6-operacao/` conforme `pareceres88.json`, `q88-contraprova.json` e `q88-conferencia.json`. Sem decisão aberta. Só DRAFT nesta atribuição. Parar em novo bloqueio, P0/P1 ou mudança de escopo.

1. **Após DRAFT** · Requisitos e arquitetura conferem os cinco textos, o mapa e as fronteiras de ambos os critérios antes de RED.
2. **RED após 1** · Autor RED preserva os 354 controles e asserções. Reusar fixture e tabelas para regressões mínimas, sem matriz combinatória.
   - **Q89.1** · Em `tests/f6-version-resume.test.mjs`, erro comum na proteção sem rearme nas leituras 7 e 10. Conferir causa, avisos únicos, recibo prévio, ausência de efeitos, retomada e baixa por controle. Manter controles Q88.
   - **Q89.2** · Em `tests/f6-version.test.mjs`, usar `check` com digest atualizado, origem CODIGO e evidência válida. Distribuir omissão e nulo entre original e cópia. Conferir causa, elegibilidade, perdas e ambas as rejeições. Contrastar com origem inválida e FAIL independente.
3. **GREEN após conferência de 2** · Implementador Ship reproduz RED, congela os testes e corrige Q89.1–2 nos pontos comuns do plano. Em RED e GREEN medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version.test.mjs tests/f6-version-resume.test.mjs`. No Windows usar a mesma pasta curta exclusiva por execução sob `.test-temp` para `TEMP`, `TMP`, `HOME` e `USERPROFILE`. Limpar mesmo em falha. Limites de 25 s por arquivo e 30 s por processo de prova.
4. **Após 3** · Coordenação repete simulador dos dois critérios, 354 controles anteriores e regressões, pacote e suítes. Registrar `tempo89a.json`, `controles89a.json` e `comparacao89a.json` antes dos pareceres locais.
5. **Após 4** · Revisores independentes conferem toda a mudança e §14.1. Até dez linhas por achado. P2 impeditivo exige critério obrigatório, gatilho e efeito. Justificar demais P2/P3. Só após aprovação local a coordenação abre a rodada integral Q85.

<a id="q88"></a>
### F6.06–07 · Q88 A · Avisos e atribuição da primeira negativa

[Critérios](spec.md#q88) · [Plano](plan.md#q88) · [Mapa](contracts/interface-contract.md#q88). Coordenação delimitou quatro P2 da Q87 `32543fa2` em `.factory/runs/f6-operacao/` conforme `pareceres87.json`, `q87-contraprova.json` e `q87-conferencia.json`. Sem decisão funcional aberta. Esta atribuição cobre apenas DRAFT.

1. **Antes de RED** · Requisitos e arquitetura conferem os cinco textos, o mapa e as fronteiras após DRAFT.
2. **RED após 1** · Autor RED preserva os 352 controles e asserções. Reusar tabelas e fixture, só regressões causais mínimas, sem produto ou matriz combinatória.
   - **Q88.1** · Em `tests/f6-version-resume.test.mjs`, nas leituras 7 e 10 conferir avisos na proteção inconclusiva existente e com EIO pontual na primeira gravação recuperada. Conferir recibo, efeitos sob autoridade, retomada por controle e fim do aviso.
   - **Q88.2–4** · Em `tests/f6-version.test.mjs`, usar `check` com digest atualizado. Comparar instalação e inspeção alheias/vinculadas, versão inválida/ausente/divergente e dupla falta com/sem outro FAIL válido. Conferir causa, perdas, elegibilidade e ambas as rejeições do mapa. Reusar Q85.4 e Q87.
3. **GREEN após conferência de 2** · Implementador Ship reproduz RED, mantém testes congelados e implementa as duas regras do plano para Q88.1 e Q88.2–4. Em ambas as fases medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version.test.mjs tests/f6-version-resume.test.mjs`. No Windows apontar `TEMP`, `TMP`, `HOME` e `USERPROFILE` para a mesma pasta curta exclusiva por execução sob `.test-temp`. Limpar mesmo em falha. Limitar a 25 s por arquivo e 30 s por processo de prova.
4. **Após 3** · Coordenação repete simulador para os quatro critérios, 352 anteriores e regressões, pacote e suítes. Registrar `tempo88a.json`, `controles88a.json` e `comparacao88a.json` antes dos pareceres locais.
5. **Após 4** · Revisores independentes conferem toda a mudança, §14.1 e v1. Até dez linhas por achado. P2 impeditivo exige critério obrigatório, gatilho e efeito. Justificar demais P2/P3. Coordenação só abre rodada integral Q85 após aprovação local.

Ciclo local restrito aos papéis e arquivos atribuídos, sem Git, rede, serviços, delegação, Progress ou ensaios privados. Parar em novo bloqueio, P0/P1 ou mudança de escopo.

<a id="q87"></a>
### F6.06–07 · Q87 A · Retomada e primeira negativa de versão

[Critérios](spec.md#q87) · [Plano](plan.md#q87) · [Mapa](contracts/interface-contract.md#q87). Coordenação delimitou um ciclo local sobre Q86 `f38e7881` pelos três achados de `.factory/runs/f6-operacao/pareceres86.json` reproduzidos em `q86-conferencia.json`. Sem decisão funcional aberta. Só DRAFT nesta atribuição. Roteiros anteriores preservados como histórico.

1. **DRAFT** · Autor consolida os cinco documentos. Requisitos e arquitetura conferem antes de liberar RED.
2. **RED após 1** · Autor RED acrescenta só regressões causais nas tabelas e fixture da Q86. Preservar os 350 controles e suas asserções.
   - **Q87.1 primeiro** · Em `tests/f6-version-resume.test.mjs`, leituras 7 e 10 separadas, trocar título, rearmar e falhar a leitura da proteção após receber o PR. Conferir suspensão e intenções no recibo, zero POSTs e desarmes sem autoridade. Restaurar título, desligar pedido e reconfirmar autoridade. Conferir as duas transições do mapa e recusa sem renovação.
   - **Q87.2 e Q87.3** · Em `tests/f6-version.test.mjs`, reutilizar `check` com digest atualizado e uma decisão por variante. Comparar original FAIL e PASS sem texto, depois inspeção FAIL alheia e vinculada. Conferir elegibilidade, primeira causa, perdas e ambas as rejeições.
3. **GREEN após conferência de 2** · Implementador Ship mantém testes congelados e percorre o fluxo integral do plano, primeiro Q87.1 em `f6-publish`, depois Q87.2–3 em `f6-decision`, incluindo saída excepcional e verificação conjunta.
4. **Após 3** · Coordenação repete simuladores, confere efeitos por controle, 350 anteriores e regressões, pacote e suítes. Registrar `tempo87a.json`, `controles87a.json` e `comparacao87a.json` antes dos pareceres.
5. **Após 4** · Revisores independentes conferem toda a mudança e §14.1. Até dez linhas por achado. P2 impeditivo exige critério obrigatório, gatilho e efeito. Justificar demais P2/P3. Só após aprovações locais e provas renovadas a coordenação abre a rodada integral Q85.

Em RED e GREEN medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version.test.mjs tests/f6-version-resume.test.mjs`. No Windows usar a mesma pasta curta exclusiva por execução sob `.test-temp` para `TEMP`, `TMP`, `HOME` e `USERPROFILE`. Limpar mesmo em falha. Limites de 25 s por arquivo e 30 s por processo de prova. Cada autor atua só no papel e arquivos atribuídos, sem Git, rede, serviços, delegação, Progress ou ensaios privados. Parar em novo bloqueio, novo P0/P1 ou mudança de escopo.

<a id="q85"></a>
### F6.06–07 · Q85–86 A · Título e primeira negativa de versão

[Critérios](spec.md#q85) · [Plano](plan.md#q85) · [Mapa](contracts/interface-contract.md#q85). Coordenação delimitou um ciclo local sobre 818bc090 pelos dois eixos em `pareceres84.json` e pelas quatro conferências `q84-conferencia-*.json` em `.factory/runs/f6-operacao/`. Sem decisão funcional aberta. Só DRAFT autorizado aqui. Parar em novo bloqueio, novo P0/P1 ou mudança de escopo.

1. **Q86 · Retomada após o limite de tempo da Q85.** O autor restaura os cinco textos de `.factory/runs/f6-operacao/q85-preservada/` e ajusta apenas este roteiro. Requisitos e arquitetura conferem antes de RED. Para esta retomada valem os comandos do passo 3. Os roteiros anteriores registram o histórico.
2. Após liberação de 1, o autor RED usa como fonte integral `.factory/runs/f6-operacao/q85-preservada/tests/f6-version.test.mjs`. Preservar exatamente os 67 casos e todas as asserções. Por custo, sugere-se separar decisão em `tests/f6-version.test.mjs` (1–42 e Q85.2–4, 43 casos) e retomada em `tests/f6-version-resume.test.mjs` (43–64 das linhas 850–1202 e as duas janelas de Q85.1, 24 casos). Exportar os auxiliares da fixture única e proteger o registro dos testes no módulo importado como em `tests/ship-run.test.mjs`. Conferir os mesmos casos uma só vez por execução, isolada e conjunta. Nos P2, manter a tabela de `decideF6` e conferir inelegibilidade, causa, perdas e rejeições do mapa.
   - **Q85.1 primeiro** · Com `scenario` e `reconcile`, trocar título nas duas janelas separadamente. Conferir suspensão, estados na recusa e retomada sem renovação após restaurar.
   - **Q85.2** · Isolar cada FAIL sem o outro registro e comparar com falta isolada, mantendo digest correspondente.
   - **Q85.3** · Distribuir entre os registros status omitido, nulo, inválido e FAIL. Reusar PASS e verificar reprovação independente apesar de falta.
   - **Q85.4** · Omitir versão observada no retorno com inspeção PASS e FAIL.
3. Após conferência do RED, o implementador Ship corrige os pontos comuns do plano Q85.1–4, primeiro o P1, com testes congelados. Em RED e GREEN medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version.test.mjs tests/f6-version-resume.test.mjs`. Para a prova isolada repetir com um caminho por vez após `--`. No Windows, apontar `TEMP`, `TMP`, `HOME` e `USERPROFILE` para a mesma pasta curta exclusiva por execução sob `.test-temp` e limpar mesmo em falha. Impor 25 s por arquivo e 30 s por processo de prova. Cada autor atua só nos arquivos atribuídos, sem rede, Git, serviços, Progress, delegação ou ensaios privados.
4. Após 3, coordenação confere POSTs em simulador separado, 347 controles anteriores e regressões, pacote e suítes. Registrar `tempo85a.json`, `controles85a.json` e `comparacao85a.json` antes dos pareceres.
5. Após 4, revisores independentes de técnica e requisitos conferem toda a mudança. Até dez linhas por achado. P2 impeditivo exige critério obrigatório, gatilho e efeito. Justificar demais P2/P3. Só a coordenação abre uma rodada integral após aprovação local e provas renovadas.

### F6.05 · Q82 A · Evidência de achado e contexto

[AC6.4/7 Q82.1](spec.md#q82) · [Plano](plan.md#q82) · [Mapa](contracts/interface-contract.md#q82). A coordenação delimitou o P2 de requisitos em 2d72aa6a (`pareceres81a.json`, `local81a-scope.json` e `q81-contraprovas.json` em `.factory/runs/f6-operacao/`). Sem decisão funcional aberta. Só a autoria documental está autorizada nesta atribuição. Demais etapas pendentes. Parar em novo bloqueio, novo P0/P1 ou mudança de escopo.

1. **SDD** Autor confere os cinco textos, a ordem v1 e os três casos do mapa. Em seguida, arquitetura e requisitos conferem critério e prova mínima antes de liberar RED.
2. **RED após 1** Testador preserva os 346 controles e todas as asserções. Só em `tests/f6-routes.test.mjs`, um teste orientado a dados com `fixture(t, 'direct')`, alteração do relatório só em disco e hash válido. Variar apenas o caminho nos três casos. Conferir em `decideF6` com inspeção ativa a primeira causa, inelegibilidade, `lost` e `onRejected`.
3. **GREEN após RED conferido** Implementador aplica apenas a comparação do plano, testes congelados. Em 2 e 3 medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-routes.test.mjs`. Windows com TEMP, TMP, HOME e USERPROFILE em pasta curta única por execução sob `.test-temp`, limpeza mesmo em falha, 25 s por arquivo e 30 s por subprocesso.
4. **Após 3** Coordenador compara os três casos com a base Q81 e verifica à parte zero ou dois POSTs no simulador de versão, fora do alvo RED. Executa os 346 controles de publicação, suspensão, versão e rotas mais a regressão e confere `tempo82a.json`, `controles82a.json` e `comparacao82a.json`.
5. **Após 4** Revisores locais independentes de técnica e requisitos conferem toda a candidata. Até dez linhas por achado. P2 impeditivo exige critério obrigatório, gatilho demonstrável e consequência. Justificar outros P2/P3. Só o coordenador renova provas e, após promoção e controles, realiza a única rodada integral da Q71.

### F6.05 · Q81 A · Controle nulo e documentação fora de lista

O coordenador delimitou os dois P2 técnicos de `pareceres80a.json` na revisão 51fb900e de `local80a-scope.json` em `.factory/runs/f6-operacao/`. [AC6.4/7](spec.md#q81) · [Plano](plan.md#q81) · [Mapa](contracts/interface-contract.md#q81). Sem decisão funcional aberta. Autorizada aqui só a autoria documental. Etapas seguintes pendentes. Parar em novo bloqueio, novo P0/P1 ou mudança de escopo.

1. **SDD** Autor confere os cinco documentos, a ordem v1 anterior à Q79 (d2e20351) e os limites de `comparacao80a.json`. Depois, arquitetura e requisitos conferem ambos os critérios e a prova mínima antes do RED.
2. **RED após liberação de 1** Testador mantém os 344 controles e todas as asserções. Só em `tests/f6-routes.test.mjs`, usar a fixture direta. Q81.1 compara 1 e 2 com controle nulo em disco por `decideF6` com inspeção ativa, causa, `lost` e `onRejected`. Q81.2 reutiliza `writeQuality` de `quality` para recalcular recibos e contexto com `docs: {}` e confere recusa e primeira causa em `validateShipQuality` com `includeCause`.
3. **GREEN após RED conferido** Implementador corrige Q81.1–2 conforme plano com testes congelados. Em 2 e 3 medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-routes.test.mjs`. No Windows isolar TEMP, TMP, HOME e USERPROFILE em pasta curta única por execução sob `.test-temp`, limpar mesmo em falha, 25 s por arquivo e 30 s por subprocesso.
4. **Após 3** Coordenador verifica à parte 0 e 2 POSTs de Q81.1 no simulador de versão e compara controle válido e mesmos bytes de Q81.2 com d2e20351. Executa os 344 controles de publicação, suspensão, versão e rotas mais regressões e confere `tempo81a.json`, `controles81a.json` e `comparacao81a.json`.
5. **Após 4** Revisores locais independentes técnico e de requisitos conferem a candidata inteira. Até dez linhas por achado. P2 impeditivo exige critério obrigatório, gatilho demonstrável e consequência. Justificar demais P2/P3. Só o coordenador renova provas e, após promoção e controles, realiza a única rodada integral da Q71.

### F6.05 · Q80 A · Diagnóstico e reprovação

O coordenador restringiu o ciclo aos dois P2 técnicos confirmados em `pareceres79a.json` sobre 2e65caba de `local79a-scope.json` em `.factory/runs/f6-operacao/`. [AC6.4/7](spec.md#q80) · [Plano](plan.md#q80) · [Resultados esperados](contracts/interface-contract.md#q80). Sem decisão funcional aberta. Só autoria documental nesta atribuição. Demais etapas pendentes. Parar em novo bloqueio, novo P0/P1 ou mudança de escopo.

1. **SDD** Autor confere os cinco documentos, a comparação registrada e a ordem v1 de d2e20351. Arquitetura e requisitos conferem os dois critérios e a prova mínima antes do RED.
2. **RED após liberação de 1** Testador mantém os 342 controles. Só em `tests/f6-routes.test.mjs`, reutilizar a fixture direta. Para Q80.1 comparar as versões 1 e 2 sem digest em `decideF6` com inspeção ativa, conferindo causa, `lost` e `onRejected`. Para Q80.2 reutilizar a emissão de recibos de `quality` sem relaxar as asserções existentes. Conferir recusa e primeira causa na validação real do relatório inconsistente.
3. **GREEN após RED conferido** Implementador corrige Q80.1–2 conforme plano com testes congelados. Em 2 e 3 medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-routes.test.mjs`. Windows com TEMP, TMP, HOME e USERPROFILE isolados em pasta curta única por execução sob `.test-temp`, limpeza mesmo em falha, 25 s por arquivo e 30 s por subprocesso.
4. **Após 3** Coordenador confere à parte os 0 e 2 POSTs no simulador de versão e compara o controle válido e os mesmos bytes de Q80.2 com o validador anterior à Q79. Executa os 342 controles de publicação, suspensão, versão e rotas mais regressões e confere `tempo80a.json`, `controles80a.json` e `comparacao80a.json`.
5. **Após 4** Revisores locais independentes técnico e de requisitos conferem a candidata inteira. Até dez linhas por achado. P2 impeditivo exige critério obrigatório, gatilho demonstrável e consequência. Justificar demais P2/P3. Só o coordenador renova provas e realiza a única integral Q71 após promoção e controles.

### F6.05 · Q79 A · Contexto e mensagens

O coordenador delimitou um ciclo local para os três P2 e o P3 de `pareceres77a.json` sobre d2e20351 de `local77a-scope.json` em `.factory/runs/f6-operacao/`. Sem decisão funcional aberta. [Critérios](spec.md#q79) · [Plano](plan.md#q79) · [Provas](contracts/interface-contract.md#q79). Só a autoria documental cabe nesta atribuição. Etapas seguintes pendentes.

1. **SDD** O autor consolida os cinco documentos e confere Q79.3 por busca das definições e usos no código e comparação das origens no mapa. Depois, arquitetura e requisitos conferem Q79.1–3, incluindo saídas de contexto, mensagens, consumidores e provas antes do RED.
2. **RED após 1 liberado** O testador preserva os 336 controles e amplia minimamente a tabela e o simulador de `tests/f6-version.test.mjs`. Para Q79.1 observar bytes de relatório e contexto por avaliação no caso estável e exercitar mudança e falha de releitura. Conferir produtor, inspeção e POSTs separadamente. Limitar cada intervenção ao arquivo exclusivo da fixture, sem depender da pilha, restaurando em `finally`. Para Q79.2 conferir causa e ambos os status nas duas variantes do contrato.
3. **GREEN após RED conferido** O implementador aplica o plano Q79.1–2 com testes congelados e repete a medição. Em 2 e 3 executar `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version.test.mjs`. No Windows isolar TEMP, TMP, HOME e USERPROFILE em pasta curta única por execução sob `.test-temp` e limpar mesmo em falha. Limites de 25 s por arquivo e 30 s por subprocesso.
4. **Após 3** O coordenador executa os 336 controles de publicação, suspensão, versão e rotas mais as regressões e confere `tempo79a.json` e `controles79a.json`.
5. **Após 4** Revisores locais independentes técnico e de requisitos conferem toda a candidata, inclusive Q79.3. Até dez linhas por achado. P2 impeditivo exige critério obrigatório, gatilho demonstrável e consequência. Justificar demais P2/P3. Só o coordenador renova provas e, após promoção e controles, realiza a única rodada integral da Q71.

Só arquivos atribuídos, sem rede, Git, serviços, Progress, delegação ou ensaios privados. Parar em novo bloqueio, novo P0/P1 ou mudança de escopo.

### F6.05 · Q77 A · Independência, estrutura e estabilidade da prova

[AC6.4/7](spec.md#q77) · [Mapa de verificadores](contracts/interface-contract.md#q77). O coordenador delimitou um ciclo local pelos três P2 consolidados em `pareceres76a.json` e pela candidata 548d4d3b de `local76a-scope.json`, em `.factory/runs/f6-operacao/`. Sem decisão funcional aberta. Em `mapa77a.json`, arquitetura interrompeu o rascunho 020cd113 antes do RED por P2 no consumidor de Q77.3. O complemento Q78 integra essa mesma história. Nova conferência do rascunho e aprovação da candidata pendentes. Parar em novo bloqueio, novo P0/P1 ou mudança de escopo.

1. **Após a autoria documental**, arquitetura e requisitos confrontam cada linha do mapa com fontes, interrupções, critérios e provas mínimas. Para Q77.3, arquitetura rastreia o conflito do produtor até a classificação no consumidor e requisitos confronta a nova variante com causas, efeitos e limites de AC6.4/7. Exigir ambas as conferências antes do RED.
2. **RED após 1**, o autor RED conserva os 328 controles e usa a tabela e o simulador de `tests/f6-version.test.mjs`. Conferir saída, primeira causa, número de POSTs e estado por contexto em cada caso do mapa.
   - **Q77.1** Variar execução entre eixos e contra autor, incluindo diferença de caixa. Reusar a falta isolada.
   - **Q77.2** Isolar impacto inválido com revisão nula no disco e hash de base inválido na privada. Reusar o controle de revisão nula isolada.
   - **Q77.3** Duplicar a referência em `context.instructions` com falha de segurança em disco. Limitar a intervenção de leitura à prova temporária exclusiva, registrar e conferir os bytes efetivamente observados em cada avaliação, inclusive na reconferência. Repetir A/B/A em todas as avaliações da chamada. Conferir A/B/B e nova avaliação A/A/A estável. Restaurar em `finally`, sem depender da pilha nem simular a decisão.
     **Q78 na mesma tabela mínima de Q77.3.** Repetir A/B/A com a referência malformada antes da duplicata. Nas duas variantes conferir separadamente as chamadas reais a `onLosses` na validação e os valores de `lost` e `onRejected` na decisão com inspeção ativa, além do resultado de `reconcile`, conforme o mapa. Confirmar que o controle estável exercita a coleta. Registrar qual fronteira falhou mesmo se o total de POSTs coincidir.
3. **GREEN após RED conferido**, o implementador mantém os testes congelados e aplica as regras compartilhadas do plano para Q77.1–3. Confirmar as mesmas provas e os controles preservados.

Em 2 e 3 medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version.test.mjs`. No Windows isolar TEMP, TMP, HOME e USERPROFILE em pasta curta única por execução sob `.test-temp` e limpar mesmo em falha. Limites de 25 s por arquivo e 30 s por subprocesso. Só arquivos atribuídos, sem rede, Git, serviços, Progress, delegação ou ensaios privados.

4. **Após 3**, o coordenador executa os 328 controles de publicação, suspensão, versão e rotas e as novas regressões. Conferir `tempo77a.json` e `controles77a.json` antes dos pareceres.
5. **Após 4**, revisores locais independentes técnico e de requisitos conferem a candidata inteira. Até dez linhas por achado. P2 impeditivo exige critério obrigatório, gatilho demonstrável e consequência. Justificar demais P2/P3. Somente o coordenador renova provas e, após aprovação, promoção e controles, realiza a única rodada integral da Q71.

### F6.05 · Q76 A · Primeira negativa de versão

[AC6.4/7](spec.md#q76) · [Tabela de decisão](contracts/interface-contract.md#q76). O coordenador delimitou um ciclo local na base 8b14ad07. Em `.factory/runs/f6-operacao/`, `local75a-scope.json` identifica a candidata e `pareceres75a.json` reúne os pareceres técnico e de requisitos bloqueados, quatro P2 agrupados e as confirmações. Sem decisão funcional aberta. Conferência prévia e aprovação independente pendentes. Parar em novo bloqueio, novo P0/P1 ou mudança de escopo.

1. **Antes do RED** Após a autoria SDD, arquitetura e requisitos conferem juntos tabela, dependências, cenários e provas dos três critérios. Só avançar após essa conferência.
2. **RED após 1** O autor RED mantém todos os controles e usa uma tabela compacta em `tests/f6-version.test.mjs` com `scenario` e `reconcile`. Apurar os nove resultados numa execução, inclusive após divergências. Conferir saída, primeira causa, contagem de POSTs e estados distintos contra o contrato.
   - **Q76.1** Exercitar os dois retornos negativos sem inventário. Reusar a ausência isolada de Q74.2 e o formato inválido de Q75.2.
   - **Q76.2** Alterar só o disco. Parear cada uma das duas reprovações comuns com seu controle de ausência. Manter Q75.3 com caminho presente.
   - **Q76.3** Alterar só o disco. Inverter os dois campos semânticos e cobrir a independência negativa sem autor.
3. **GREEN após RED conferido** O implementador congela os testes e corrige as dependências de Q76.1 na decisão e de Q76.2–3 na qualidade conforme o plano. Confirmar as sete correções e os dois controles sem regressão.

Em 2 e 3, cada autor mede `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version.test.mjs`. No Windows, isolar TEMP, TMP, HOME e USERPROFILE numa pasta curta única por execução sob `.test-temp`, limpar mesmo em falha. Limites de 25 s por arquivo e 30 s por subprocesso. Somente arquivos atribuídos, sem rede, Git, serviços, Progress, delegação ou ensaios privados.

4. **Após 3** O coordenador executa os 319 controles anteriores de publicação, suspensão, versão e rotas e as novas regressões. Conferir tempos e cobertura em `tempo76a.json` e `controles76a.json` antes dos pareceres.
5. **Após 4** Revisores locais independentes técnico e de requisitos conferem a candidata inteira, até dez linhas por achado. P2 impeditivo exige critério obrigatório, gatilho demonstrável e consequência. Justificar os demais P2/P3. Só após aprovação e promoção o coordenador renova as provas e conduz a única rodada integral da Q71.

### F6.05 · Q75 A · Autoridade e origem da reprovação

[AC6.4/7](spec.md#q75) · [Contrato](contracts/interface-contract.md#q75). O coordenador autorizou um ciclo local sobre eeb96642. Em `.factory/runs/f6-operacao/`, `local74a-scope.json` registra o escopo anterior e `pareceres74a.json` registra o bloqueio técnico e de requisitos, com o P2 comum contado uma vez. Sem decisão funcional aberta. Conferência prévia e aceite independente pendentes. Parar em novo bloqueio, novo P0/P1 ou mudança de escopo.

Para cada linha, arquitetura e requisitos conferem causa e prova mínima antes do RED. Depois, o autor RED reutiliza as fixtures e acrescenta uma regressão por linha em `tests/`, mantendo todos os controles e asserções. Após conferir o RED, o implementador GREEN congela os testes e corrige na origem, primeiro Q75.1 e depois os P2, só nos arquivos atribuídos e sem contornar diagnósticos.

| Critério | Trabalho | Prova mínima RED e GREEN |
| --- | --- | --- |
| Q75.1 | Invalidar antes da leitura | `f6-publication.test.mjs` · EIO e troca de conta na retirada, zero desarmes e POSTs. Conservar diagnóstico e contagens do conflito comprovado Q74.1. |
| Q75.2 | Isolar formato de cobertura | `f6-version.test.mjs` · inventário ausente e retornos inválidos, motivo original e um único POST de revisão negativa. |
| Q75.2 | Condicionar classificação local | `f6-routes.test.mjs` · confirmar elegibilidade antes de omitir a rota, depois conferir motivo e ambas as rejeições falsas em `onRejected`. |
| Q75.3 | Propagar reprovação comum | `f6-version.test.mjs` · alterar só o disco conforme o cenário, conferir primeira causa e dois POSTs negativos distintos na primeira decisão. |

Medir RED e GREEN com `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-publication.test.mjs tests/f6-version.test.mjs tests/f6-routes.test.mjs`. No Windows isolar TEMP, TMP, HOME e USERPROFILE juntos em pasta curta única sob `.test-temp` e limpar mesmo em falha. Limites de 25 s por arquivo e 30 s por subprocesso. Sem rede, Git, serviços, Progress, delegação ou ensaios privados.

Após GREEN, o coordenador executa os 242 controles de publicação, suspensão e versão e as novas regressões inclusive rotas. Confere `tempo75a.json` e `regressao75a.json` antes de solicitar aos revisores locais independentes técnico e de requisitos a avaliação da candidata inteira. Até dez linhas por achado. P2 impeditivo exige critério obrigatório, gatilho demonstrável e consequência. Justificar demais P2/P3. Só o coordenador renova provas e, após promoção e controles, conduz a única rodada integral da Q71.

### F6.05 · Q74 A · Desarme, classificação e renovação

[AC6.4/7](spec.md#q74) · [Contrato](contracts/interface-contract.md#q74). Em 49729153, a comparação P1 e os pareceres bloqueados de `pareceres73a.json` complementam o histórico de `local73a-scope.json`. Coordenador autorizou só as cinco correções abaixo. Sem decisão funcional aberta. Conferência prévia e aceite independente pendentes. Parar em novo bloqueio, novo P0/P1 ou mudança de escopo.

1. Arquitetura e requisitos conferem causas e prova mínima de cada linha antes do RED.
2. Após 1, autor RED conserva integralmente `tests/f6-publication.test.mjs:529`, já vermelho, e estende só `tests/f6-version.test.mjs` pelo mínimo por causa.
3. Após RED conferido, implementador GREEN congela os testes, altera somente fontes atribuídas necessárias e mede primeiro o P1 isolado `AC6.4 P1 posterior exige retirada e desarme com falha em status`. Seguir a ordem da tabela, com donos e predecessores 1–3 em cada linha.

| Critério | Trabalho GREEN | Prova RED e GREEN |
| --- | --- | --- |
| Q74.1 | Separar trava e autoridade | Preservar todas as asserções do caso original. No conflito antes do POST, zero envios, dois sucessos, um desarme, uma releitura e diagnóstico Q72 completo. Conferir limites de Q73.3. |
| Q74.2 | Condicionar classe à rota | Omitir só `route`, contar zero POSTs e conferir `missing:route`. |
| Q74.2 | Conferir inventário antes dos participantes | Omitir só `review.files`, zero POSTs e `missing:review`. Reusar Q73.1 nos dois sentidos e dupla recusa. |
| Q74.3 | Conservar causa comum | Schema 2 e evidência ausente só em disco, dois POSTs de `failure` distintos na primeira decisão. Conferir retirada pelo controle de suspensão existente. |
| Q74.4 | Reconciliar intenção sem envio | Estender Q72.3 até retomada com novos IDs. Conferir suspensão, ausência de POST antigo, nova referência e histórico anterior. Contrastar renovação sem prova, A/B/A e resposta vazia pelos controles existentes. |

Nas duas fases medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-publication.test.mjs tests/f6-version.test.mjs`. Em Windows isolar TEMP, TMP, HOME e USERPROFILE juntos em pasta curta única sob `.test-temp` e limpar mesmo em falha. Limites de 25 s por arquivo e 30 s por subprocesso. Sem rede, Git, serviços, Progress, delegação ou ensaios privados.

4. Após 3, coordenador executa os 238 controles de publicação, suspensão e versão e as novas regressões. Conferir `tempo74a.json` e `regressao74a.json` antes de solicitar pareceres.
5. Após 4, revisores locais independentes técnico e de requisitos conferem a candidata inteira. Até dez linhas por achado. P2 impeditivo exige critério obrigatório, gatilho demonstrável e consequência. Justificar demais P2/P3. Só o coordenador renova provas e, após promoção e controles, realiza a única rodada integral da Q71.

### F6.05 · Q73 A · Origem, continuidade e desarme

[Q73.1–3](spec.md#q73) · [Contrato](contracts/interface-contract.md#q73) · AC6.4/7. Coordenador autorizou somente os três P2 de d5db4361. Pareceres técnico e de requisitos em `pareceres72a.json`, escopo anterior em `local72a-scope.json`. Sem decisão funcional aberta. Conferência prévia e aceite independente pendentes.

1. **Antes do RED** · Arquitetura e requisitos conferem cada causa do plano e a prova mínima abaixo. Parar em novo bloqueio, novo P0/P1 ou mudança de escopo.
2. **RED após 1** · Autor de testes estende só `tests/f6-version.test.mjs` a partir de Q71–72. Demonstrar cada falha causal sem matriz combinatória.
3. **GREEN após RED conferido** · Implementador altera só `ship/lib/f6-decision.mjs`, `ship/lib/f6-github.mjs` e `ship/lib/f6-publish.mjs` com testes congelados. Donos e predecessores de 1–3 valem para cada linha.

| Critério | Trabalho em 3 | Prova em 2 e 3 |
| --- | --- | --- |
| Q73.1 | Separar origens e filtrar primeira negativa | P1 sem validation.current dá só review. Contrastar inverso e dupla rejeição pelos contextos e contagens. Conferir recusa e retirada independentes. |
| Q73.2 | Persistir invalidação e reconciliar efeito | Após zero bytes sem efeito, contar POSTs 1/0/0 em A/B/A e título trocado/restaurado. Conferir recibo e história entre chamadas. Rastrear última leitura, intervalo entre controles e indisponibilidade. Reusar confirmação e repetição Q71 e suspensão Q72. |
| Q73.3 | Revalidar autoridade em cada saída | Avançar base e rearmar antes da negativa. Zero POSTs de status. Comparar componente trocado e mantido, sem e com desarme autorizado respectivamente, inclusive na saída por erro. |

Em 2 e 3 medir `node --test --test-reporter=tap --test-timeout=25000 -- tests/f6-version.test.mjs`. Windows com TEMP, TMP, HOME e USERPROFILE isolados juntos em pasta curta única sob `.test-temp`, limpar mesmo em falha. 25 s por arquivo e 30 s por subprocesso. Sem rede, Git, serviços, Progress, delegação ou ensaios privados.

**Após 3** · Revisores locais independentes técnico e de requisitos conferem a candidata inteira, inclusive compatibilidade v1, produto após desarme, sigilo e versão. Até dez linhas por achado. P2 impeditivo exige critério obrigatório, gatilho demonstrável e consequência. Justificar demais P2/P3. Só o coordenador renova provas e, após promoção e controles, realiza a única rodada integral da Q71.

### Rastreabilidade

Cada ID herda dono e predecessores da tabela acima. Reusar evidências e parametrizar variações de uma mesma entrada.

| Critério | Etapas | Prova mínima |
|---|---|---|
| AC6.1 | 03, 04b, 04c, G6 | Isolar os três impedimentos no ensaio, simular conclusões e conferir CI do push real. |
| AC6.2 | 02, 04a, 04b, 06 | Controle positivo e troca de ponta. Variar alvo, material, identidade, cobertura, P0/P1, controles e vigência sobre a mesma prova. Conferir exposição mínima em 04b. |
| AC6.3 | 04b, 04d, 05, G6 | Observar ordem dos pedidos em PR novo e retomado, inclusive versão já armada. Confirmar produto integrado e versão retida até decisão. |
| AC6.4 | 04b, 04d, 05, 06 | Relógio simulado no limite, troca de base, ponta ou PR, publicação parcial, resposta perdida, retomada, retirada e merge consumado. |
| AC6.5 | 01, 03, 04b, 04c, 05 | Conferir exemplos v1, paginação e autoria mais recente, preparação antes do primeiro status e bloqueio sem escrita por origem divergente, controle relaxado na criação, fila, aprovação obrigatória ou indício F6 apenas no projeto. Conferir as diferenças reportadas, a leitura clássica completa quando habilitada e prontidão bloqueada por perda de autoridade. Aplicar por digest, recusar proposta desatualizada, provar exclusão por destino e repetir sem escrita quando conforme. |
| AC6.6 | 04c, 07, G6 | Distinguir ausência, leitura inconclusiva e capacidade demonstrada por rota. Com workflow presente, segredo ausente e prova manual, observar automação indisponível e alternativa comprovada sem inviabilizar a entrega comum ou expor valores sensíveis. |
| AC6.7 | 04a, 04b, 04c, 05, G6 | Exercitar as três rotas, o modo local e o plano somente leitura. Na CLI extraída, interromper o retorno após limpar a adesão, reiniciar e confirmar bloqueio no Ship. Conferir recuperação do emissor, retorno confirmado, liberação do legado, pacote e tag. |

**Provas de retorno do bootstrap (AC6.5 e AC6.7).** Nos cenários locais de `runF6` e da CLI, conferir também a ordem das leituras, as escritas realizadas e o estado final da política e da reserva.

- Pausar a aplicação com reserva e verificar operação ocupada para o segundo escritor. Após interrupção, conferir que `restoring` e a referência anterior persistem na reserva mesmo sem adesão. Escritor ativo ou não verificável bloqueia as duas formas de retomada. Com ausência comprovada, `--resume` só lê e propõe. Rejeitar o digest anterior e excluir uma segunda aplicação concorrente antes da releitura.
- Perder `enforce_admins` apenas na releitura posterior à limpeza e variar separadamente a exigência F6 em proteção independente, a leitura inconclusiva e a falta de referência histórica. Manter reserva, emissor e retorno pendente. Recuperada a proteção, comprovar ausência da adesão e liberar sem repetir escrita remota já confirmada.
- Exercitar `check`, `restore` e retomada com os pares de checks invertidos e com lista omitida ou vazia no caso permitido. Variar troca ou perda de origem, duplicidade, contradição e fronteira sem prova. Conferir bloqueio sem efeitos e preservação da referência. Uma fronteira comprovada permite somente a nova proposta para os efeitos restantes.

### Marcos cumulativos de G6

1. **`TECHNICALLY_APPROVED`** exige 01–07, viabilidade demonstrada, pareceres, validação, promoção vigente, suíte obrigatória, pacote e retorno local. Listar as provas ainda dependentes do alvo real. Autoriza propor a entrega sob as permissões concedidas.
2. **`RELEASE_READY`** exige ativação verificada, integração automática do produto após três sucessos e conferência final, CI da base integrada e PR de versão com prova própria, três sucessos, pacote e retorno aprovados. Autoriza solicitar a decisão de versão.
3. **`RELEASED`** exige merge de versão autorizado, tag e release conferidas no commit correto, pacote correspondente, proteção efetiva reconferida, permissões temporárias restauradas e AC6.1–7 demonstrados. Registrar a decisão separada sobre adoção. Sem publicação no npm ou atualização automática do Paseo.

Conservar o último marco comprovado. Indicar no Progress e na issue a revisão, o responsável, as evidências públicas mínimas e qualquer pendência. Provas privadas permanecem em `.factory/runs/`. Uma falha posterior reabre o marco afetado e os seguintes.
