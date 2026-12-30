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

<a id="v090"></a>

## v0.9.0 · Trabalho, donos e evidências esperadas

**Backlog vigente R2.** A atribuição documental A só autoriza os cinco documentos, por um escritor. O responsável e o comitê ratificaram requisitos e ameaças. As linhas abaixo vinculam o trabalho restante à revisão e à liberação da coordenação. Os detalhamentos de rodadas anteriores preservam o histórico e as provas reaproveitáveis. Critérios experimentais de prova de modo, versão e recibo opcional foram substituídos. [Matriz AC01–19](spec.md#v090) · [Ameaças e gates](plan.md#v090-threat-model) · [Contrato](contracts/interface-contract.md#v090)

**Regra vigente do mapa por atribuição.** As provas de quatro origens e do snapshot `version: 1` desta seção continuam válidas para runs sem `preferByAssignment`. O trabalho e as provas do mapa seguem a [preferência por atribuição](#preferencia-por-atribuicao-provas).

| Trabalho | Critérios | Dono | Predecessores | Prova e aceite |
| --- | --- | --- | --- | --- |
| A · Consolidar | AC01 | Autor SDD | Emenda ratificada | Cinco documentos na ordem definida, leitura UTF-8 explícita, links, exemplos e delta documental conferidos. |
| A · Revisar | AC02 | Leitores de requisitos e arquitetura independentes. Coordenação decide. | Consolidação A | Duas leituras da mesma revisão, ameaças e contrato verificados. Identificar cedo a via autorizada de segurança. A coordenação pode executar `node --test tests/package.test.mjs`. |
| B · RED/GREEN da fronteira | AC03–04 | Autor RED e implementador da Fábrica, com um escritor por arquivo | A aceita e RED liberado | Dublê local sem rede ou daemon, com execução focal definida nas provas da rodada. Cobrir zero, uma e várias linhas para a raiz, contexto válido ou de outra pasta, ID duplicado, limites e nomes reservados do ID nativo da lista, consulta e contexto, e caminhos Windows equivalentes e diferentes. Cobrir `closed` com ambos os valores booleanos, histórico suficiente e truncável, identidade e labels, erro, cancelamento, pendência, dados faltantes e envelope inválido. Para a mesma sessão `closed` com `Archived: false`, histórico completo e demais guardas satisfeitas, exigir `unknown` em `inspect(executionId)` e `completed` em `inspect(confirmedId, cwd)` após `find` confirmado, com a raiz canônica do job. Refutar o vínculo e fornecer caminho inválido em casos separados. Em ambos, exigir recusa sem nova chamada pelo legado. Manter controles `idle`, `active` e legado. Conferir que nenhuma chamada cria workspace e que o erro ocorre antes de reserva. Limitar RED e GREEN aos arquivos indicados nas provas do ciclo vigente. E integra despacho e recibo e revalida o vínculo da intenção na chamada roteada. No replanejamento ratificado de AC04, duas leituras independentes da mesma revisão antecedem a liberação de RED pela coordenação. Preservar o RED aprovado e incluir os casos da [classificação](contracts/interface-contract.md#v090-observacao-ac04). Provar a grafia Windows com caixa distinta e equivalência confirmada pelo sistema de arquivos, o `cwd` original no retorno e a estabilidade entre consultas e no retorno. Combinar troca de raiz durante `ls` com ID ou raiz explicitamente divergente na mesma conexão, em casos separados, e demonstrar pela transição de coleta que a refutação vinculada invalida a prova anterior. Controlar troca sem contradição, dados insuficientes e conexão perdida, com reserva e prova histórica preservadas. Para `closed`, usar abertura nativa `agent_message` e abertura textual do dublê. Com abertura e envelope válidos, variar o estado da chamada intermediária e exigir `unknown` salvo estado `completed` sem erro e demais guardas satisfeitas. Conferir `tests/paseo.test.mjs` sem edição. Aplicar as [provas da rodada 2](#v090-ac04-r2). Após GREEN, revisores independentes conferem cumulativamente B nos dois eixos contra os originais pré-R2, nos quais o teste dedicado era ausente, com até duas rodadas. A coordenação decide G-B. A validação integrada de B–E e as provas da versão seguem os gates vigentes. |
| C · Cadastro e abertura | AC05–06 | Autor RED e implementador | B conferida | Provas focais de `begin`, cadastro e store. Recusar campo experimental com códigos existentes e zero efeito. Comprovar `options`, veto vivo, precedência e pedido exato indisponível. |
| D · Escolha e simulação | AC07–10 | Autor RED e implementador | C conferida | Provas focais de catálogo, decisão, CLI e consumidores. Títulos, ID padrão, lista completa, falha parcial, custos, pisos, desempate e paridade. Verificar apenas `providers` e `models` em sucesso e nos erros, e zero criação, reserva ou envio. |
| E · Integrar despacho e recuperação | AC11–15 | Autor RED, implementador e validador independente | D conferida | Provas focais de todas as atribuições, veto nas duas barreiras, recibo obrigatório e rejeição de motivo impossível na releitura, autoridade e caminho em descoberta/envio/coleta, reinício, estados de sessão, independência, revisão parcial e progresso idempotente. Incluir erro após invocar, sem novo envio. Primeira coleta real autorizada no Windows com alvo existente. `npm test` integral após B–E integradas, antes de promoção. |
| F · Conferir a distribuição e ensaiar retorno | AC16 | Coordenação e validador independente | G-E e GREEN documental para o ensaio | Reusar T16 e conferir a ausência de consumidores aposentados, o manifesto e as provas de instalação, atualização, retorno, histórico e personalizações em Windows e Ubuntu. [Roteiro](#v090-t17-provas) |
| F · Alinhar a orientação | AC17 | Autor SDD, autor RED, autor dos guias e validador independente | G-E, leitura e liberação de RED | Consolidar os cinco documentos, provar a interface distribuída e alinhar os guias auxiliares em GREEN. [Roteiro](#v090-t17-provas) |
| G · Homologar | AC18 | Coordenação, operador e avaliador independente | F aceita e ambiente, dados e destinos autorizados | Executar piloto Windows com dados fictícios, projeto descartável autorizado e workspace existente. Usar Codex no fluxo principal. Antes do primeiro envio, conferir os IDs pelo inspetor existente ou confirmar o padrão com `defaultMode`. Interromper só o coordenador e conferir os IDs de execução, a contagem de sessões e a retomada. Completar SDD, RED/GREEN, duas revisões, validação e promoção. Comparar Codex e Claude via Paseo no mesmo papel e aceite em ensaio separado. |
| G · Auditar a candidata | AC19 | Validador de segurança e coordenação | Piloto e via de auditoria autorizada | Conferir hash, delta integral, 19 aceites e dez controles. Incluir contenção, sanitização, dados, veto vivo, workspace e `npm audit --audit-level=high` ou resultado do job `security` equivalente e autorizado. Evidência obrigatória ausente mantém a entrega pendente. |

<a id="v090-ac04-r2"></a>

### B · Provas da rodada 2 de AC04

A coordenação ratificou a classificação da rodada anterior sobre `f37cc51b`. No replanejamento sobre `4bd227b`, corrigiu a interpretação que aceitava um sufixo de texto como prova de pasta diferente. Vale a [classificação AC04](contracts/interface-contract.md#v090-observacao-ac04). A decisão técnica está confirmada. A liberação de RED e a decisão de G-B cabem à coordenação após as revisões aplicáveis. O ciclo permanece em B, sem promoção intermediária.

| Trabalho | Critério e dono | Predecessores | Prova proporcional |
| --- | --- | --- | --- |
| `RED_REVISION` · Classificação local | AC04, cenários 1–2, e consumo AC13. Autor RED. | Cinco fontes conferidas, duas leituras independentes da mesma revisão e RED liberado. | Em `tests/routing-workspace-r2.test.mjs`, preservar os controles de caminho Windows, arquivo regular existente, troca durante `inspect`, origem e conexão. Nos três arquivos focais, usar pastas realmente distintas e existentes nas fixtures de divergência de identidade, inclusive nos casos gerados em laço. Provar `ENOENT` e `ENOTDIR` em `workspace ls`, `find`, `inspect` e logs com abertura válida. Sem contradição independente confirmada, exigir prova anterior e reserva preservadas, sem aproveitamento da resposta atual nem reenvio. |
| `RED_REVISION` · Origem da refutação | AC04, cenário 3, e consumo AC13. Autor RED. | Mesma liberação de RED. | No teste dedicado, preservar os casos de mudança de autoridade com home e contexto estáveis, falha de reconfirmação e reconfirmação válida. Conferir chamadas, prova e reserva, inclusive a precedência da refutação confirmada. Em `tests/routing-identity-race.test.mjs`, conservar o controle da sequência das refutações de workspace. Em `tests/execution-identity.test.mjs`, exigir a sequência exata `status` → `workspace ls` → `status` para workspace duplicado durante a coleta. Antecipar essa prova de E para B e preservar as demais asserções. Sem refutação do workspace, não exigir consulta adicional de `status`. Manter os controles de transporte, despacho e fluxo nominal. |
| `GREEN_FIX` · Aplicar a classificação | AC04 e consumo AC13. Implementador da Fábrica. | RED revisado e execução GREEN autorizada. | Alterar apenas `core/routing-authority.mjs`, retirando a heurística que usa diferença textual após falha de resolução. Rodar juntos em Windows `node --test tests/routing-workspace-r2.test.mjs tests/routing-identity-race.test.mjs tests/execution-identity.test.mjs`. Manter todos os controles positivos e negativos. |
| Revisões após GREEN | AC03–04 cumulativos. Revisores técnico e de requisitos independentes. | GREEN focal na mesma revisão. | Comparar com os originais pré-R2, incluindo a ausência prévia de `tests/routing-workspace-r2.test.mjs`, e com as provas acumuladas de B. As revisões avaliam o incremento concedido. A autoridade final de sessão, o despacho e a validação integrada permanecem em E. As suítes finais e o piloto seguem os gates vigentes. |

**Registros anteriores da candidata experimental.** A numeração de tarefas e âncoras abaixo é mantida para rastrear as provas históricas. A matriz R2 define a execução atual.

| Trabalho | Critério | Dono | Predecessores | Prova proporcional |
| --- | --- | --- | --- | --- |
| A-01 · Consolidar escopo e história | AC01 | Autor SDD | Demanda confirmada e cinco originais | Conteúdo UTF-8, histórico preservado, ligações AC01–19 e G-A a G-G, modelo de ameaças, dados, permissões e retorno. |
| A-02 · Consolidar contrato e guia | AC02 | Autor SDD | A-01 | Contrato canônico com consumidores, erros, efeitos e exemplos negativos. Conferir links, exemplos e orientação da 0.8.0. |
| A-R · Conferir e decidir G-A | AC01–02 | Leitores de requisitos e arquitetura, coordenação para o gate | A-02 e decisões de B ratificadas | Dois pareceres de leitura independentes do autor e entre si, mesma revisão, cinco `sources` em cada retorno e verificação do `threat-model` aceito para B. Coordenação decide G-A e a liberação de RED. |
| B-SDD · Corrigir documentação da rodada 2 | AC03–04 | Autor SDD | Pareceres de `v090-b-r2` e ratificação da coordenação | Conferir os cinco documentos em UTF-8, o modelo de ameaças e os links da distribuição com `node --test tests/package.test.mjs`. Manter arquivos internos fora do manifesto. |
| B-R · Revisar a correção antes do RED | AC03–04 | Revisores e coordenação | B-SDD e G-A aprovado | Conferir a mesma revisão e registrar cada achado com faixa inclusiva de até dez linhas. A coordenação libera o RED após a revisão desta correção. |
| B-RED · Especificar a regressão observável | AC03–04 | Autor de testes | B-R e liberação do coordenador | `node --test` chama a CLI por subprocesso em cópia temporária sem credenciais nem operações externas. Capturar o resultado da filha e reconhecer RED somente por `ERR_ASSERTION` no teste pai. Import novo no topo, erro de setup, sintaxe ou falha do runner invalidam a prova. Conservar teste e digest para GREEN. Na rodada 2, criar `tests/archived-session.test.mjs` em processo de teste isolado sem rede. Simular `execFile` e chamar `syncBuiltinESMExports` antes do import dinâmico, seguindo o teste anterior. Exercitar `Paseo.inspect` com `PendingPermissions` não vazio, falhas e erros em `inspect` e `logs`, texto sem JSON, resposta parcial e erro ou pendência antes da mensagem final. Preferir casos focados abaixo de 10 s. |
| B-03 · Separar resolução e carga | AC03 | Implementador de núcleo/CLI | B-RED aceito | Cobrir ausência no plano e em checkpoint antigo, `paseo` explícito persistido no primeiro nível e recusa de `null`, tipo inválido, nome desconhecido, caminho e comando com `INVALID_ADAPTER`, stderr, saída 1, sem escrita nem rede. Cobrir os cinco comandos locais com módulo ausente e `ADAPTER_UNAVAILABLE` antes da reserva remota. Conferir `package.json#files`. |
| B-04 · Exercitar a fronteira | AC04 | Implementador de núcleo/adaptador | B-RED aceito | Dublê prova o contrato observável, inclusive ausência positiva. Tradução Paseo cobre lista vazia, timeout, ambiguidade e vínculo insuficiente em `unknown` com reserva, cancelamento terminal como `failed` com distinção interna e `closed` arquivado com e sem as provas exigidas. Com ID e logs vinculados, envelope verificável e sem erro ou pendência, comprovar que revisão divergente chega ao núcleo e invalida o resultado. Preservar `idle`, `active`, cancelamento, protocolo, limites e legado. |
| B-V · Fechar G-B | AC03–04 | Integrador, revisores independentes, validador e coordenação | B-03, B-04 | Mesmo teste verde, 31 casos prévios preservados sem edição dos testes anteriores, revisão técnica e de requisitos na mesma candidata, validação dos controles aplicáveis. Conferir ausência de comportamento C–G. |
| C-SDD · Fechar T05/T06 | AC05–06 | Autor SDD | G-B promovido e ratificação da coordenação | Conferir os cinco documentos em UTF-8, exemplos, contrato, fronteira de ameaças e links empacotados. Execução autorizada nesta atribuição. |
| C-R · Ler o SDD e liberar RED | AC05–06 | Leitores independentes de requisitos e arquitetura, coordenação para liberação | C-SDD | Mesma revisão dos cinco documentos. Conferir cobertura, prioridade dos erros, limites v1, abertura local, proteção da escrita, migração e fronteiras C/D/E. Somente a coordenação libera RED. |
| C-RED · Escrever e provar a regressão | AC05–06 | Autor de testes e revisor de teste | C-R e liberação expressa | Cobrir as duas entradas de `begin`, entradas inválidas, autoridade e links, limites, checkpoint e precedência, como descrito abaixo. |
| T05 · Inicializar política roteada | AC05 | Implementador de núcleo | C-RED com falha de asserção e revisão aprovada | Validar antes de efeitos, preservar a rota legada e limites, congelar snapshot em v2 e validá-lo em `core/store.mjs`, bloquear despacho. Na candidata integrada, a coordenação prova a recusa com a distribuição real 0.8. Conferir módulos e padrões no manifesto. |
| T06 · Restringir e preservar precedência | AC06 | Mesmo implementador da fatia C | T05 | Exercitar restrição inventariada, interseções, exato, quatro origens, seleção do projeto pela raiz real, empate e descarte atômico. Verificar cadeia congelada para D. |
| C-V · Validar e fechar G-C | AC05–06 | Integrador, leitores e validador independentes, coordenação para gate | T05 e T06 | Mesma prova verde, legado preservado, sem catálogo, rede, reservas ou despachos roteados. Conferir manifesto e fronteiras na mesma candidata. |
| [T07–T10 · Fase D](#v090-d-provas) | AC07–10 | Donos por tarefa | G-C, leitura e liberação de RED conforme a seção D | Coleta deduplicada, modo nativo, autorização de dados, ordenação e diagnóstico sem efeitos. |
| E-11 · Aplicar política e recompor revisão parcial | AC11 | Implementador do fluxo e validador independente | G-D e decisão de E | Cobrir aplicação da política em todas as fases roteadas. Preservar o eixo válido da mesma revisão, manter pendência e completar o outro eixo e a validação independente antes de promover. |
| E-12 · Congelar política e revalidar revogação | AC12 | Implementador de estado e segurança | E-11 | Retomar com preferências alteradas, detectar revogação antes do efeito e provar que nova aprovação não amplia a política congelada. |
| E-13 · Vincular identidade e verificar independência | AC13 | Implementador de núcleo e validador independente | E-12 | Provar intenção anterior ao envio, vínculo de autoridade, adaptador, workspace e sessão até a coleta, rejeição de divergência e verificação de identidades independentes na revisão candidata. |
| E-14 · Recuperar e limitar repetição | AC14 | Implementador de núcleo | E-13 | Interromper antes e após envio. `unknown` conserva reserva e impede reenvio. Provar que repetição depende de motivo, prova, autorização e limites, que retorno idêntico é idempotente e que conflitos bloqueiam avanço. |
| E-15 · Sanitizar o progresso | AC15 | Implementador de estado e observabilidade | E-13, E-14 | Reprocessar o mesmo fato e simular queda do consumidor. Evidência sem segredos, prompts ou identificadores externos desnecessários. Validação integrada para G-E. |
| F-16 · Instalar e retornar | AC16 | Integrador de distribuição | G-E e decisão de F | Destino isolado, inclusão dos módulos, instalação e atualização verificadas, retorno à 0.8.0 com prova de integridade, leitura do estado compatível e preservação das alterações locais. |
| F-17 · Atualizar orientação verificável | AC17 | Autor SDD/guia futuro | F-16 | Exemplos local, legado e opt-in confrontados com a candidata. Incluir falha de configuração, modo não verificável pelo catálogo e procedimento de volta. Leitura independente e G-F. |
| G-18 · Pilotar | AC18 | Operador autorizado, avaliador independente | G-F e decisão de G | Execução real via Paseo no Windows com workspace existente, projeto descartável autorizado e dados fictícios. Comparar Codex e Claude somente em G sobre base, critérios e limites comparáveis. Registrar ambiente, autorização, vínculo, contagem de sessões, resultado, divergências e limitações. |
| G-19 · Auditar e decidir G-G | AC19 | Validador independente, coordenação para o gate | G-18 | Matriz consolidada AC01–19 e G-A a G-G com versão/revisão, provas, incidentes, recuperação, riscos residuais e impedimentos. Sem release antes de G-G. |

**Prova de T05/T06 após liberação.** `node --test tests/routing-config.test.mjs`, abaixo de 20 segundos, sem rede ou daemon. Exercitar a CLI `begin` em subprocesso, com HOME e USERPROFILE apontando para homedir temporário irmão do alvo. No teste pai, capturar status, stdout, stderr, inventário e efeitos de armazenamento. RED reconhece a falha comportamental via `ERR_ASSERTION` no pai. Teste direto só usa import dinâmico e asserção de comportamento, sem depender de import ausente. Cobrir cadastro ausente na rota legada, opt-in vazio, formatos fechados e erros sanitizados, symlink/hardlink onde suportados, raiz real, referência pendente, ciclo, limites do plano e estratégia desconhecida. A prova da recusa real da 0.8 cabe à coordenação sobre a candidata integrada, sem dependência da suíte de instalação local da 0.8. Incluir a matriz do contrato, com precedência das quatro origens e dos erros. Para AC05–06, conferir as chaves obrigatórias e condicionais de `origins`, a equivalência entre `hasPreference` e presença de `selector`, o vínculo ao inventário, e os limites e listas ordenadas de `effective` derivados dos destinos estáticos. Em fixture com abertura roteada válida, recalcular o digest do snapshot e o checksum do envelope v2 intacto pelas respectivas regras do contrato e exigir no pai que ambos coincidam com os valores emitidos. Regravar o envelope intacto com esses valores e chamar `status` em subprocesso. Como controle positivo obrigatório, exigir saída 0 e leitura do snapshot intacto. Só então remover `routing.origins.defaults`, recalcular ambos pelas mesmas regras e chamar `status` em subprocesso. No pai, exigir saída 1, stdout vazio e somente `ROUTING_CHECKPOINT_INVALID` em stderr com quebra de linha. Cobrir estratégia omitida, `balanced` explícito e outro valor recusado, limites v1 no máximo e acima dele, JSON indecifrável sem eco, envelope ou snapshot inválido e links no estado. Verificar que alterar as fontes depois mantém o snapshot. Conferir que os limites de entrada v1 incidem apenas no opt-in. Em GREEN, confirmar ausência de tentativa, reserva e catálogo, inclusive na passagem bloqueada ao despacho. A prova de instalação em F continua pendente. [Exemplos canônicos](contracts/interface-contract.md#v090-routing-schema)

<a id="v090-provas-c-r2"></a>

**Provas da rodada 2 de C sobre `26d3eea` (AC05–06).** C-SDD registra as correções ratificadas após a primeira revisão de `v090-c-checksum`. C-R confere a mesma revisão dos cinco documentos, incluindo a fronteira de ameaças, antes de a coordenação liberar RED. C-RED e seu revisor registram a falha de comportamento via `ERR_ASSERTION` no processo pai. T05 cobre leitura, ordem, autoridade e checkpoint. T06 cobre o escopo antes da política e preserva a precedência das restrições. T05 e T06 seguem seus predecessores na tabela.

| Critério | Prova adicional de C-RED e GREEN |
| --- | --- |
| AC05 · autoridade do cadastro | Em fixture sintética, tornar alvo o diretório do cadastro ou um ancestral sob o homedir. Exigir `ROUTING_REGISTRY_UNTRUSTED` e provar que a leitura do cadastro não ocorreu. |
| AC05–06 · ordem | Combinar falha de política com `src` e `src/test.test.mjs` ausentes, divergência de caixa em prefixos, caminho inválido ou tipo incompatível. Exigir `ROUTING_PLAN_INVALID` antes das consultas de política, sem eco e sem antecipar acesso a `.factory/runs`. Conferir preservação do erro de projeto com links. No legado, combinar adaptador inválido com alvo cuja resolução falharia e exigir `INVALID_ADAPTER`. |
| AC05 · limites | Provar via dublê de `fs` em subprocesso isolado ou métrica determinista que plano opt-in acima de 1 MiB, com chave na raiz no fim ou escapada, é recusado antes de leitura integral para materialização. Incluir strings e chaves aninhadas como controles contra falso opt-in e plano legado acima do teto como controle de compatibilidade. Exercitar `parseRoutingJson` diretamente em 32 e 33 níveis. |
| AC05 · checkpoint | Partir de v2 emitido e legível por `status`. Em fixtures separadas, corromper a sintaxe JSON e a codificação UTF-8 e exigir saída 1, stdout vazio e `ROUTING_CHECKPOINT_INVALID` seguido de quebra de linha em stderr. Conferir o código comum em v1 indecifrável e os diagnósticos existentes em v1 identificável. |

O autor de testes coloca as provas adicionais em `tests/routing-boundaries.test.mjs`, com `node:test`, alvo sintético via `mkdtemp` no workspace, zero skips, duração inferior a 20 segundos, sem rede ou carga arriscada. Depois de reproduzir o RED, GREEN executa as provas novas junto com os 70 testes anteriores, preservados integralmente. Em C-V, revisores e validador conferem todo C e seu escopo contra os originais em `.factory/runs/v090-c/base`, mantendo a lista de arquivos da atribuição. Provas adicionais com a distribuição 0.8 cabem à coordenação. D e E seguem seus gates.

<a id="v090-provas-c-fix"></a>

### Novo ciclo após v090-c-fix

A coordenação autorizou o novo ciclo local sobre `aa2cc6d`, vinculado a G-C bloqueado, com teto de duas rodadas. Os quatro fechamentos estão decididos. Esta atribuição autoriza a autoria do SDD. Os passos posteriores dependem dos predecessores.

| Trabalho | Critério | Dono | Predecessores | Prova e saída |
| --- | --- | --- | --- | --- |
| SDD da correção | AC05.1–3, AC06.1 | Autor SDD | Demanda ratificada e triagem de v090-c-fix | Conferir os cinco documentos, incluindo contrato, exemplos, ameaças, efeitos e migração. |
| Revisão e liberação | AC05.1–3, AC06.1 | Leitores independentes de requisitos e arquitetura. Coordenação libera RED | SDD da correção | Ler a mesma revisão, verificar cobertura documental, fronteiras, critérios e provas previstas. Até dez linhas de findings por faixa. Liberação expressa pela coordenação. |
| RED da correção | AC05.1–3, AC06.1 | Autor de testes e revisor de teste | Revisões e liberação expressa | Ajustar somente o cenário AC05.2 no arquivo existente `tests/routing-snapshot.test.mjs`, preservando os demais cenários e a cobertura. Usar `node:test`, reproduzir a falha comportamental `ERR_ASSERTION` no processo pai, com zero skips e execução local abaixo de 20 segundos. Congelar as regressões após reprodução e revisão. |
| GREEN da correção | AC05.1–3, AC06.1 | Implementador de C | RED causal conferido | Implementar AC05.1, AC05.2, AC05.3 e AC06.1 sem alterar testes. Executar as novas provas e preservar intactos os 91 casos anteriores. Conferir todos os critérios cumulativos de C. |
| Validação e G-C | AC05–06 | Integrador, leitores e validador independentes. Coordenação decide G-C | GREEN e provas na mesma candidata | Comparar C cumulativa com `.factory/runs/v090-c/base` e a fronteira do store com `.factory/runs/v090-c-v2/base`. Coordenação confirma 0.8 na candidata. G-C precede D e a integração documental externa é separada, após promoção. |

| Critério | Controles e regressões após liberação |
| --- | --- |
| AC05.1 | Em dublê determinista de sistema de arquivos, oferecer outra versão imediatamente após a classificação, inclusive legado grande seguido de opt-in e alteração detectável de metadados durante captura. Provar uma passagem na origem, materialização legada só da captura e recusa sem releitura integral do opt-in grande. Cobrir 1 MiB exato e 1 byte acima, chave tardia e escapada, falsos positivos em strings e objetos aninhados, ausência de temporário na faixa em memória e compatibilidade do legado grande. Conferir criação privada fora do alvo e limpeza na abertura, na recusa e em falhas parciais simuladas de leitura ou escrita. Verificar diagnóstico sanitizado e ausência de estado, base ou efeito remoto quando a captura falha. |
| AC05.2 | Exigir `ROUTING_PLAN_INVALID` e ausência de efeitos para o mesmo par com chaves na mesma ordem e em ordem invertida, e para a mesma pergunta com resposta diferente. Como controle positivo, exigir abertura local válida para perguntas diferentes com a mesma resposta. Preservar a regra vigente de `core/alignment.mjs`. |
| AC05.3 | Aceitar ID portátil e recusar `CON` no plano e no argumento com `ROUTING_PLAN_INVALID` antes de ler as fontes de política ou acessar runs. Combinar com adaptador inválido e exigir `INVALID_ADAPTER`. |
| AC06.1 | Com destinos nas classes 2 e 3, pedir classe 1 em `prefer` e verificar `incompatible`, próxima origem aplicada e abertura válida. Pedir classe 1 em `exact` e verificar `ROUTING_EXACT_UNSATISFIED`. Usar classe presente como controle e classe fora da faixa como recusa de esquema. ID inexistente continua `ROUTING_REFERENCE_INVALID`. |

[Critérios](spec.md#v090) · [Modelo de ameaças](plan.md#v090-threat-model) · [Contrato da abertura](contracts/interface-contract.md#v090-routing-schema)

<a id="v090-provas-c-alinhamento"></a>

### Rodada 2 do ciclo replanejado de C sobre c87f812

A coordenação ratificou AC05.4 e o modelo de ameaças. A atribuição `draft` autoriza a consolidação dos cinco documentos. A liberação de RED e a decisão de G-C permanecem com a coordenação. Os registros de prova das rodadas anteriores continuam válidos como histórico.

| Trabalho | Critério | Dono | Predecessores | Prova esperada |
| --- | --- | --- | --- | --- |
| Corrigir SDD | AC05–06, com delta AC05.4 e P2 | Autor SDD | Demanda ratificada e dois pareceres convergentes | Cinco documentos UTF-8 com contrato, negativos, limites, consumidores, migração e modelo de ameaças. |
| Revisar e liberar RED | AC05.4 e P2 | Leitores independentes de requisitos e arquitetura. Coordenação libera RED | SDD da rodada | Mesma revisão dos cinco documentos, com cobertura documental, fronteiras ratificadas e até dez linhas de findings por faixa. Exigir liberação expressa antes de escrever testes. |
| RED | AC05.4 e P2 | Autor de testes e revisor de teste | Revisão do SDD e liberação expressa | Acrescentar cenários e corrigir a sonda apenas em `tests/routing-snapshot.test.mjs`, preservando a cobertura dos 18 casos. Injetar `EACCES` e `ELOOP` na consulta ao alvo por dublê de `fs` no filho. Confirmar injeção observada e falha de comportamento via `ERR_ASSERTION` no pai. Prova local abaixo de 20 segundos, com zero skips. |
| GREEN | AC05.4 e P2, com regressão AC05–06 | Implementador de C | RED causal e revisão dos testes | Implementar a precedência e rodar as provas novas e os 91 casos prévios. Preservar os testes aprovados. |
| Validar cumulativamente e decidir G-C | AC05–06 | Integrador, leitores e validador independentes. Coordenação decide G-C | GREEN na candidata integrada | Conferir toda C contra `.factory/runs/v090-c/base` e o store contra `.factory/runs/v090-c-v2/base`. A coordenação executa a prova de compatibilidade 0.8 e a suíte isolada após a integração. Documentação externa 0.8.1 segue em atividade posterior separada. |

**Matriz de AC05.4.** Com plano legado acima de 1 MiB, combinar as duas falhas de alvo com `adapter: null`; exigir `INVALID_ADAPTER`. Cobrir adaptador próprio tardio e escapado, duplicatas em ambas as ordens (vence o último), adaptador válido com valor JSON escapado que decodifica para `paseo`, campo ausente e falsos positivos em strings e objetos aninhados. Para adaptador válido ou ausente com alvo inconclusivo, exigir `Plano inválido.`. Na prova histórica, opt-in grande com chave tardia ou escapada esperava `ROUTING_PLAN_INVALID` mesmo com adaptador inválido. AC05.5 substitui essa expectativa no contrato vigente. Verificar saída 1, stdout vazio, stderr exato, ausência de auxiliares, de materialização integral, de consultas à política e a runs e de efeito local ou remoto. Observar uma passagem pela origem, com um descritor, leituras limitadas e as guardas de captura; simular falha de leitura ou alteração detectável para provar que o diagnóstico de captura é preservado. Como controle positivo, exigir abertura local de legado grande válido com alvo resolvível, a partir da captura privada. Manter a prova já existente de falha de escrita.

**Controle positivo de P2.** No dublê do filho, normalizar caminhos recebidos como URL de arquivo com `fileURLToPath` antes da comparação. Observar separadamente o acesso real a `config/routing.defaults.json` em uma abertura opt-in válida, passando pelo consumidor da distribuição; exigir contagem positiva para esse arquivo e abertura bem-sucedida no pai. Nas rejeições anteriores à política, exigir contagem zero, inclusive para URLs. Uma chamada sintética à sonda não substitui o acesso pelo consumidor.

[Critérios](spec.md#v090) · [Modelo de ameaças](plan.md#v090-threat-model) · [Contrato](contracts/interface-contract.md#v090-captura-plano)

<a id="v090-provas-c-multierro"></a>

### Ciclo de causa raiz após v090-c-precedencia

O responsável e a coordenação fecharam AC05.5 e ratificaram as fronteiras de C para a base `62fc23f`, com até duas rodadas. Somente a escrita documental está autorizada nesta atribuição. A matriz canônica contém as combinações e os diagnósticos esperados. [Critério](spec.md#v090) · [Matriz](contracts/interface-contract.md#v090-precedencia-plano) · [Ameaças](plan.md#v090-threat-model)

| Trabalho | Critério | Dono | Predecessor e prova |
| --- | --- | --- | --- |
| Consolidar SDD | AC05.5, preservação AC05–06 | Autor SDD | Ratificação e registros locais. Conferir os cinco documentos em UTF-8, contrato, consumidores, ameaças, exemplos, migração e a decisão sobre as duas expectativas. |
| Revisar e liberar RED | AC05.5 | Leitores independentes de requisitos e arquitetura. Coordenação libera RED | SDD conferido. Julgar cobertura da mesma revisão e modelo de ameaças antes da liberação expressa. Até dez linhas de achados por faixa. |
| Reproduzir RED | AC05.5 e controles AC05.1/AC05.4 | Autor dos testes e revisor de teste | Revisão e liberação expressa. Novo `tests/routing-diagnostics.test.mjs` com `node:test`, CLI em subprocesso e `ERR_ASSERTION` no pai, abaixo de 20 s, zero skips e sem rede. Usar alvo irmão do perfil e reutilizar o dublê de consulta ao alvo. Atualizar as duas expectativas históricas conforme a decisão abaixo. Provar a injeção e cobrir a matriz, incluindo os dois negativos legados obrigatórios e os controles. Reproduzir o RED causal e congelar os testes para GREEN. |
| Implementar GREEN | AC05.5 e regressão AC05–06 | Implementador de C | RED causal revisado, testes congelados. Executar a matriz nova e os 120 casos existentes, incluindo os 91 de configuração e fronteiras e as duas expectativas atualizadas no RED. Preservar as demais provas e o controle do teto com adaptador válido. |
| Validar e decidir G-C | AC05–06 | Integrador, leitores e validador independentes. Coordenação decide G-C | GREEN na mesma candidata. Conferir C cumulativamente contra `.factory/runs/v090-c/base` e o store contra `.factory/runs/v090-c-v2/base`. Coordenação compara com a CLI real 0.8 após integração. A mudança externa da base segue atividade separada. |

**Resolução do conflito de aceite cumulativo.** O responsável determinou atualizar no RED as duas expectativas históricas do mesmo loop em `tests/routing-snapshot.test.mjs:412–420`. Os casos opt-in acima de 1 MiB, com `adapter: null` e chave final literal sob `EACCES` ou escapada sob `ELOOP`, passam de `ROUTING_PLAN_INVALID` para `INVALID_ADAPTER`. Conservar as entradas, as asserções de leitura e efeitos, as demais provas e a cobertura do teto com adaptador válido. A decisão está fechada. A execução aguarda revisão independente e liberação expressa da coordenação.


<a id="v090-d-provas"></a>

### Fase D · T07–T10 e liberação

> Registro da candidata experimental. A emenda R2 prevalece sobre as exigências anteriores de ensaio de modo, consulta de versão e recibo opcional.


A coordenação promoveu G-C em `f667919`, integrou C à 0.8.1 em `fb666f3` (221 testes registrados) e ratificou as decisões AC07–10 e o modelo de ameaças D. As provas reaproveitáveis desta seção seguem a matriz R2 e seus predecessores. [Critérios](spec.md#v090-d-criterios) · [Ameaças](plan.md#v090-d-threat-model) · [Contrato](contracts/interface-contract.md#v090-routing-decision)

| Trabalho | Critério | Dono | Predecessores | Prova proporcional |
| --- | --- | --- | --- | --- |
| D-SDD | AC07–10 | Autor SDD único | G-C e ratificação D | Cinco documentos, matriz, contrato e exemplos consistentes, incluindo legado, migração e conferência UTF-8. |
| D-R | AC07–10 | Requisitos e arquitetura, independentes entre si e do autor. Coordenação libera RED | D-SDD | Mesma revisão, cinco fontes, contrato, ameaças e testes vinculados. Achados de até 10 linhas por faixa. A coordenação confirma a fronteira antes de liberar RED. |
| D-RED | AC07–10 | Autor RED e revisor de testes | D-R e liberação expressa | Executar provas abaixo na base. Confirmar `ERR_ASSERTION` no processo pai, pela divergência comportamental esperada, e preservar a prova para GREEN. |
| T07 · Coletar oferta | AC07 | Implementador de roteamento | D-RED revisado | Lista global única, deduplicação por provedor, nova coleta na repetição, provedor vedado com zero consultas individuais, falha global e parcial, ausência distinta de erro, duplicatas, esforço não anunciado, limites por chamada, concorrência, quantidade e prazo global. Conferir contadores e retenção de opções comprovadas. |
| T08 · Conferir modo e dados | AC08 | Implementador de roteamento | T07 | Na prova vigente de AC08, conferir ID nativo, `defaultMode`, catálogo com títulos ou lista incompleta, sinal mínimo e recusa por lista completa que exclui o ID. Cobrir classe de dados negada e teto por opção. Escrita e teste são concessões de etapa exercitadas em E. |
| T09 · Decidir | AC09 | Implementador de roteamento | T08 | Matriz A/B/C de AC09, incluindo indisponibilidade, conjunto vazio, ausência de preço, bases incomparáveis, quatro origens, preferência atômica, exact, empate e permutas de modelos e provedores com ordem congelada fixa. Exercitar o caso integrado do teto na abertura C e a decisão sobre seu snapshot válido. |
| T10 · Diagnosticar na CLI | AC10 | Implementador de CLI | T09 | Quatro comandos, JSON estrito e sanitizado nos dois status, precedência em falhas simultâneas e contadores zerados nas recusas antes da coleta, paridade com decisão pura para os mesmos fatos, inventário anterior e posterior, obsolescência, recusa em legado, guarda de envio e zero efeitos. |
| D-V e G-D | AC07–10 | Revisores e validador independentes, coordenação decide G-D | T07–T10 verdes na mesma candidata | Comparar D cumulativamente com a base C integrada em `.factory/runs/v090-d/base`, conferir regressão de legado, limites e ausência de efeitos, e aprovar somente pelos gates vigentes. |

Usar `node:test` em `tests/routing-decision.test.mjs` e `tests/routing-cli.test.mjs`, abaixo de 20 s no conjunto. Uma prova invoca a função pública com catálogos sintéticos. A outra executa a CLI real em filho isolado como em `tests/adapter-contract.test.mjs`, com `fs` e `execFile` controlados, sem rede ou daemon. No pai, exigir códigos, JSON, contadores e zero chamadas de mutação, sessão, workspace, reserva ou despacho. Comparar inventário e bytes do checkpoint antes e depois e injetar mudança durante a coleta. Na base sem a API, registrar a indisponibilidade como resultado do controle e fazer a asserção de comportamento falhar no pai. Sem import estático inexistente, skip, falha de preparação ou confusão entre erro da filha e RED. Em D, a paridade compara CLI com a API pública sobre os mesmos fatos. No cenário A/B/C do contrato, comparar o resultado da CLI ao da API. No caso integrado de teto 4, abrir C com A de classe 1 a 1 e B de classe 2 sem preço e conferir que o snapshot contém somente A. Consultar `architecture` e exigir `QUALITY_OUTSIDE` para A, `ROUTING_NO_ELIGIBLE` e zero consultas. Com apenas B ou preços em bases distintas sob teto, exigir `ROUTING_COST_BASIS` na abertura real, sem efeitos. As defesas de custo em D dispensam snapshot inválido como condição de aprovação.

Para T07, usar relógio monotônico simulado e dublê de chamadas sem dormir. Aferir o máximo de 512 provedores de C, quatro chamadas em curso, 90 s com espera e redução do timeout pelo saldo. Provar sem retry os limites de 30 s e 16 MiB por stream, equivalência de excesso e timeout por operação, descarte integral da resposta, preservação de opção comprovada e exclusão de trabalho não iniciado dos contadores. Conferir ambiguidade da oferta, ausência de eco e contadores restritos a `providers` e `models`. Para T10, cruzar aridade, ação e consulta inválidas com ID não portátil e checkpoint inválido, e cruzar ID não portátil, alvo ou run ausentes com falha simulada de coleta. Afirmar código, projeção segura e ausência de chamadas e efeitos. Confirmar que checkpoint inválido antecede coleta e que obsolescência posterior prevalece sobre falha de coleta. O teste de despacho real fica em E.

<a id="v090-d-correcao-2"></a>

### Histórico · Fase D · Correção 2/2 de v090-d-catalogo

Na revisão `e755976`, a coordenação ratificou a fronteira do snapshot C e as provas complementares de AC07–10. D-SDD registra a decisão do P1 técnico e os reforços P2 dos dois pareceres. D-R confere a cobertura documental e o [modelo de ameaças](plan.md#v090-d-threat-model) na mesma revisão, com até 10 linhas de achados por faixa. A coordenação confirma a fronteira antes da liberação expressa de RED. A decisão está fechada. A execução abaixo depende da liberação.

| Critério e tarefa | Dono e predecessor | Prova adicional |
| --- | --- | --- |
| AC07 · T07 · Prazo e ambiguidade | Autor RED após D-R e liberação | No cenário existente de 512 provedores, completar a prova de `t-0` no prazo e exigir saída 0, `SELECTED` e escolha `t-0`. No relógio monotônico simulado, conferir o limite de quatro, o orçamento de 90 s incluindo espera, o timeout pelo menor entre 30 s e o saldo e 16 MiB por stream. Distinguir operações tardias iniciadas de operações que ficaram em fila. Cruzar os contadores por tipo com as chamadas iniciadas e exigir `CATALOG_ERROR` para modelos e `EXECUTOR_VERSION_UNKNOWN` para versão nas respectivas operações necessárias sem resultado no prazo. Não aceitar resposta tardia, retry ou nova chamada a partir do vencimento. Identificar os casos pelo registro da operação e pelo tempo simulado, sem depender de ordem de concorrência não contratada. Em casos separados de duplicatas brutas de provedor e de modelo, exigir `CATALOG_AMBIGUOUS` apenas no afetado. Preservar coleta e escolha da alternativa válida, inclusive outro modelo do mesmo provedor no caso de duplicata de modelo. |
| AC08 · T08 · Prova redirecionada | Autor RED após D-R e liberação | Usar o arquivo de modo válido como controle positivo. Repetir com dublê determinístico de metadados indicando redirecionamento na captura, sem privilégios. Exigir `MODE_UNPROVEN` para a opção afetada e bloqueio se for a única, sem detalhes do arquivo na saída. |
| AC09 · T09 · Preferências congeladas | Autor RED após D-R e liberação | Na API pura, incluir seletores concorrentes de `personalProject` e `defaults` e verificar escolha e projeção ordenada das quatro origens. Quando aplicável, a preferência do projeto pessoal tem precedência. Quando incompatível, cai inteira e os padrões podem decidir entre os remanescentes se as origens anteriores não restringirem a escolha. Manter os casos de demanda, global, `exact`, custo e permuta já existentes. |
| AC08/AC10 · T10 · Snapshot fechado e erro de consulta | Autor RED após D-R e liberação | Em fixture privada, usar checkpoint C v2 intacto como controle positivo e confirmar a integridade conforme as regras vigentes. Repetir com o campo extra `routing.policy.assignments` contendo a matriz canônica e integridade válida. Exigir `ROUTING_CHECKPOINT_INVALID` antes da coleta, decisão nula, três contadores zero, saída 1 e stderr vazio. Com consulta de sintaxe JSON inválida e checkpoint inválido simultâneos, exigir `ROUTING_QUERY_INVALID` antes da leitura do checkpoint, com a mesma projeção e sem eco. Manter controles de ausência de efeitos e guarda de E. |

Manter os testes existentes e seus controles positivos e negativos. O revisor RED confirma `ERR_ASSERTION` pela divergência de comportamento no processo pai, sem skips, relógio real ou falhas de preparo, com foco abaixo de 20 s. Após essa confirmação, o implementador faz GREEN mínimo. Revisores e validador independentes conferem a correção e D acumulada na mesma candidata, contra `.factory/runs/v090-d/base`, os originais e as ausências da primeira implementação em `.factory/runs/v090-d-catalogo/base` e a base desta rodada em `.factory/runs/v090-d-esquema/base`. As evidências anteriores em `evidence-limited` e `smoke-d.log` de `v090-d-catalogo` são insumos históricos. Casos com dados reais ficam em fixtures privadas. A coordenação mantém a guarda de E e decide G-D pelos gates vigentes.

<a id="v090-ac07-g-provas"></a>

#### Fase G · Tarefas da correção AC07

A decisão normativa da coordenação está fechada. A autorização atual cobre os cinco documentos. As etapas posteriores aguardam os predecessores abaixo. [Critérios](spec.md#v090-ac07-g) · [Fronteira](plan.md#v090-ac07-g-threat-model)

| Tarefa e critério | Dono e predecessor | Prova |
| --- | --- | --- |
| G-AC07-SDD · AC07-G.1–3 | Autor SDD único após a ratificação sobre `12976b2` | Conferir os cinco documentos em UTF-8, contrato, exemplos e referências do pacote. |
| G-AC07-R · AC07-G.1–3 | Leitores independentes de requisitos e arquitetura após SDD. Coordenação libera RED | Julgar cobertura documental, fronteira e contrato na mesma revisão. Até dez linhas por faixa, um achado por linha com título curto. Resolver impedimentos materiais antes da liberação. |
| G-AC07-RED · AC07-G.1–3 | Autor RED após liberação expressa. Revisor RED confirma a prova antes de GREEN | Em `tests/routing-catalog-variants.test.mjs`, usar `node:test`, adaptador dublê, sem skips ou rede. Afirmar lista mista, variante sozinha, duplicata exata e caixa distinta, esforço inválido inclusive em variante, limite de 101/102, componentes inválidos e sufixos vazios, repetidos, aninhados ou seguidos de texto ou quebra de linha. Provar recusa no cadastro e exercitar a decisão pública com e sem prova válida, com os mesmos contadores e zero efeitos. No pai, exigir falha comportamental `ERR_ASSERTION` na base, com controles de preparo válidos. Usar apenas IDs fictícios. |
| G-AC07-GREEN · AC07-G.1–3 | Implementador após RED reconhecido e liberação de GREEN | Delta mínimo exclusivo em `core/routing-catalog.mjs`. Repetir a prova focal e as regressões `tests/routing-cli.test.mjs`, `tests/routing-decision.test.mjs`, `tests/package.test.mjs` e `tests/package-routing.test.mjs`. |
| G-AC07-V · AC07-G.1–3 | Validador independente e coordenação após GREEN integrado | Revalidar pacote e provas na mesma candidata. A coordenação verifica uma integração vertical do operador, com CLI real e catálogo, como simulação. O piloto AC18, a auditoria da candidata e a publicação seguem pendentes. |

<a id="v090-e-r2-parte-1"></a>

### R2 · E parte 1 · Despacho, recibo e vínculo

O responsável e o comitê aprovaram a emenda. A coordenação ratificou esta fatia sobre D aprovada em `4f404ba`, com o SDD R2 previamente aprovado em `369a524`. A escrita nesta atribuição é documental. As tarefas a seguir têm execução própria sob coordenação. [Critérios](spec.md#v090-e1-criterios) · [Fronteira de ameaças](plan.md#v090-threat-model) · [Contrato](contracts/interface-contract.md#v090-routing-dispatch)

| Trabalho | Critérios | Dono | Predecessor | Prova proporcional |
| --- | --- | --- | --- | --- |
| RED de despacho | AC11–12, vínculo de AC13 | Autor RED | D aprovada e liberação da coordenação | Em `tests/routing-revocation.test.mjs`, ajustar a fixture e restaurar `PASEO_WORKSPACE_ID`. Manter `decisionInput`, alinhar `defaultMode` com os fatos e retirar prova, versão, diagnóstico e `writeEvidence`. Cobrir paridade D, modo não confirmado, correlação, recibo exato e rejeição por `matchesStageOrigin` de ausência, adulteração e campo extra. Exercitar chaves distintas, ID substituto na mesma raiz, mudança de `PASEO_WORKSPACE_ID` e vínculo após `absent`. Preservar sequência e falhas de autoridade e workspace na seleção, pré-CAS e pré-início, veto de cadastro e escopo, incerteza pós-invocação e `options`. Substituir alterações da prova por revogação material nativa, ID e vínculo. Usar `outcome()` e checar cada etapa antes de acessar resultados. O preparo dos controles deve funcionar na base de E. Somente `ERR_ASSERTION` e agregações no RED. |
| RED dos dois controles de D | AC08, AC10, regressão de AC11 | Autor RED | D aprovada e liberação da coordenação | Em `tests/routing-decision.test.mjs`, preservar o aviso após recusa por custo e na releitura, com outro candidato elegível. Simular o teto diretamente no snapshot apenas na unidade pura. Em `tests/routing-cli.test.mjs`, exigir o aviso só para A com modo não confirmado, com falha de B e modo confirmado em C. Confirmar os dois arquivos completos verdes na base de E. Manter o export `version` usado por outras suítes até E parte 2. |
| GREEN de despacho e revisão do incremento | AC11–12, vínculo de AC13 | Implementador GREEN e revisores independentes | RED dos três focos conferido e GREEN liberado pela coordenação | Restringir GREEN a `core/routing-dispatch.mjs`, `core/routing-authority.mjs` e `core/routing-origin.mjs`. Reusar o adaptador de B. Rodar os três arquivos focais completos com os testes congelados. Conferir contagem, ordem, efeitos e erros sanitizados. A revisão avalia esta fatia. |

#### Rodada 2 · Formato dos recibos históricos

O SDD `998aa67` já exige o recibo. Os dois pareceres P1 da primeira revisão identificaram a mesma lacuna na implementação. A coordenação ratificou antecipar a verificação do formato de todo o histórico roteado para a releitura do checkpoint, antes de iniciar outra etapa, coletar ou retomar. A decisão de escopo está fechada. A execução de cada etapa abaixo depende do predecessor indicado. [História e critérios](spec.md#v090-e1-criterios) · [Contrato vigente](contracts/interface-contract.md#v090-ac14-7-contrato) · [Guia de recuperação](README.md#uso-vigente)

**Fronteira antes de RED.** O [modelo ratificado](plan.md#v090-threat-model) protege autorização de dados e escopo, autoridade, raiz, workspace, decisão, recibo, correlação, reserva e orçamento. Cadastro privado e operador são confiáveis. Alvo e observações são não confiáveis. Histórico com recibo inválido ou decisão arquivada de formato inválido deve ser recusado mesmo com integridade recalculada. O vínculo original impede troca de autoridade, pasta, workspace ou escopo e a reserva impede duplicação. Manter guardas de entrada, dados, orçamento, redirecionamento e revogação. A verificação do delta compara estados finais, com confinamento do SO fora da garantia. Incerteza após invocação conserva a reserva. Prova de segurança e homologação pertencem aos gates finais.

| Trabalho | Critérios | Dono | Predecessor | Prova proporcional |
| --- | --- | --- | --- | --- |
| E1-R2-SDD e liberação | AC11–13 e releitura e retomada AC14 | Autor do SDD, revisores independentes e coordenação | Escopo e ameaça ratificados, com liberação de RED após a conferência independente | Conferir os cinco documentos, a precedência do erro e a recuperação sem conversão. A coordenação decide a liberação. |
| E1-R2-RED · Despacho e leitura real | AC11–13 | Autor RED | RED liberado | Em `tests/routing-revocation.test.mjs`, partir de uma base R2 válida com `draft` concluído e prova de execução válida. Alterar somente o histórico em uma fixture local ou leitura injetada e chamar `prepare` para `requirements`. Sem o recibo, exigir o código exato `ROUTING_CHECKPOINT_INVALID`, zero consultas ao adaptador, zero início e checkpoint intacto durante a operação. Cobrir a rejeição de histórico malformado entre chaves e a leitura real por `status` com integridade recalculada, usando a referência de `tests/routing-config.test.mjs`. |
| E1-R2-RED · Coleta e retomada | AC12–14 | Autor RED | RED liberado | Em `tests/routing-recovery.test.mjs`, `tests/routing-recovery-corrections.test.mjs` e `tests/routing-context.test.mjs`, migrar `f.evidence()`, `f.writeEvidence()` e auxiliares da prova de modo, preservando as provas de execução e as guardas de negócio. Em context, substituir a exceção E1 sem recibo por recusa e isolar, em bases R2 válidas, recibo ausente, incoerente ou com campos extras, motivo impossível e marcador de modo inválido. Workspace divergente do recibo exige `ROUTING_CHECKPOINT_INVALID`. Exercitar separadamente origem operacional inelegível e controles de contador, revisão, execução e cadeia com formato válido. Preservar diagnósticos AC14 e conferir código e ausência de efeitos nas recusas de formato. |
| E1-R2-RED · CAS e execução focal | AC12–13 e regressões AC14 | Autor RED | RED liberado | Em `tests/routing-transition.test.mjs`, migrar o caso integrado de CAS da chave artificial `internal` para uma etapa oficial com decisão e recibo coerentes, sem `modeEvidenceRef`. Preservar os testes de sequência de sessão e as asserções de negócio. Executar os cinco arquivos RED completos, sem skips. Aceitar somente `ERR_ASSERTION` e agregações correspondentes, com preparação válida. Registrar `red.revision_delta`. |
| E1-R2-GREEN | AC11–14 | Implementador GREEN | RED reconhecido independentemente e GREEN liberado | Aplicar a validação compartilhada mínima em `validateRoutingCheckpoint` e nas leituras de despacho, coleta e `retryAbsent`, inclusive com run injetado. Reusar apenas a lógica pura pertinente à decisão ou à política e à origem. Conferir novas importações e ausência de ciclos. Preservar o código sanitizado da Fábrica em exceções de leitura e os diagnósticos de origem AC14, sem confiar em mensagens externas. Repetir os cinco focos com testes congelados. |
| E1-R2-V | AC11–13 e releitura e retomada AC14 | Revisores independentes e coordenação | GREEN focal | Revisar cumulativamente o despacho contra os originais de E parte 1 disponibilizados pela coordenação. Conferir o código exato, a ordem da recusa, zero efeito, os controles de origem e o legado. Avaliar esta fatia antes de migrar os demais testes de integração. Sem promoção intermediária. |

##### E · Revisão da consistência do histórico roteado

A coordenação ratificou o replanejamento técnico de AC11–14 após o teto de dois pareceres. O P1 original foi corrigido, conforme a coordenação. A revisão agrupou os achados novos em formato, coerência dos motivos e diagnóstico. Aplicam-se a fronteira acima e o [modelo de ameaças R2](plan.md#v090-threat-model), incluindo validação de histórico injetado e autenticação do erro de confirmação. [História e critérios](spec.md#v090-e1-criterios) · [Contrato vigente](contracts/interface-contract.md#v090-ac14-7-contrato) · [Guia de recuperação](README.md#uso-vigente)

| Trabalho | Critérios | Dono | Predecessor | Prova proporcional |
| --- | --- | --- | --- | --- |
| Conferir SDD e liberar RED | AC11–14 | Revisores independentes e coordenação | Cinco documentos conferidos e fronteira ratificada | Conferir contrato, riscos, consumidores e recuperação. A liberação de RED cabe à coordenação. |
| RED · Formato e confirmação | AC11–14 | Autor RED | Liberação expressa | Partir de recibo válido. Isolar confirmação com erro autenticado e com erro genérico ou imitativo na coleta e na retomada, chave em lista, chaves próprias exatas e remoção simultânea de campos com cada marca restante. Restaurar em `routing-context` os negativos de atribuição, classe, risco, origem, erro, veto de modo e seleção duplicada. Afirmar códigos exatos, checkpoint intacto, zero gravação, consulta ao adaptador ou envio nas recusas focais. Preservar o sufixo de identidade AC14 e seus diagnósticos. |
| RED · Coerência com D | AC11–14 | Autor RED e revisor RED independente | Liberação expressa | Cobrir o provedor contraditório e pares com campos iguais e distintos nos níveis de provedor, modelo, esforço e ID de modo. Usar saídas legítimas de `decideRouting` como controles, incluindo falha parcial, modo alternativo não confirmado e custo. Conferir o positivo existente de D. Registrar `red.revision_delta` e reconhecer apenas falhas de asserção na base válida. |
| GREEN e revisão do incremento | AC11–14 | Implementador GREEN e revisores independentes | RED reconhecido e GREEN liberado | Reusar as guardas e a autenticação de erros existentes. Rodar `routing-context`, `routing-decision`, `routing-transition` e `routing-revocation` com testes congelados e, se viável, controles válidos de `routing-consumption`, `routing-entry` e recuperação. Rever cumulativamente o despacho, sem promoção intermediária. Releitura final da CLI, observação final de autoridade, ensaio Windows, migração de outras suítes e pacote seguem nas próximas fatias. |

<a id="v090-e-coleta-r2-provas"></a>

**E · Coleta R2 · Incremento autorizado.** Decisões ratificadas pela coordenação no [contrato AC04/AC13](contracts/interface-contract.md#v090-observacao-ac04). A releitura de recibos foi antecipada na rodada 2 do despacho. A autoria documental precede RED. A liberação de RED depende da coordenação e da [fronteira ratificada](plan.md#v090-e-coleta-r2-threat-model).

| Critério | Dono e predecessor | Trabalho e prova |
| --- | --- | --- |
| AC04 | Autor RED, após liberação | Dublê sanitizado com histórico integral da sessão `closed` observada no Windows. Exercitar a abertura nativa em objeto, texto inválido e evento errado. Preservar a abertura textual e os demais controles de B. |
| AC13 | Autor RED, após liberação | Verificar sequências nominais e de refutação, incluindo `active`, `unknown` vinculado, troca de autoridade e perda da confirmação final. Distinguir erro transitório, contradição sem ID vinculado e ausência. Preservar a reconfirmação de workspace sem duplicação, a exclusividade de execução e a guarda AC14.7. Separar históricos falsos dos casos de identidade válida. |
| AC14 | Autor RED, após liberação | Exercitar retorno vazio, retorno sem ID e erro de modo após invocar `start`. Exigir reserva e correlação originais sem reenvio. |
| Regressões de E1 e parecer P2 | Autor RED, após liberação | Nos quatro focais `routing-workspace-r2`, `routing-identity-race`, `routing-transition` e `execution-identity`, conferir sequências exatas e retirar apenas auxiliares da prova de poderes aposentada, inclusive usos de `f.writeEvidence` e `modeEvidenceRef` ligados a ela. Preservar evidência de execução e testes internos da forma geral do checkpoint. No quinto focal, `routing-revocation`, trocar `outcome` por `assert.throws` só nos dois casos de status injetado, exigindo `routingErrorCode` e mensagem sanitizada e preservando zero efeitos. |
| AC04, AC13–14 | Autor GREEN, após RED funcional reconhecido e liberação | RED em todos os cinco focais com falhas funcionais `ERR_ASSERTION` e suas falhas pai, corrigindo setup. GREEN somente em `adapters/paseo.mjs` e `core/routing-observation.mjs`, com testes congelados. Reexecutar o focal e encaminhar o incremento à revisão independente. |

**Verificações pendentes.** A coordenação confirma a recuperação consultando a mesma sessão sintética no Windows sem novo envio. Os demais testes de recuperação e a retirada física dos módulos seguem nesta fase, após esta fatia. Segurança e homologação aguardam os gates finais.

Os dois parágrafos seguintes registram o planejamento histórico anterior à Coleta R2. A [matriz vigente da Coleta R2](#v090-e-coleta-r2-provas) inclui a abertura real e a reconfirmação nesta fatia.

**Próximas fatias de E.** Ensaio de formato de abertura, reconfirmação final da sessão, demais suítes de recuperação, exemplo, retirada dos módulos aposentados e validação integral.

**Pendências de E e dos gates finais.** E parte 2 adapta os demais consumidores e dublês, cobre recuperação e confirma a autoridade após observar a sessão. Retirar módulos aposentados, entradas em `package.json` e o exemplo mínimo quando o último uso sair, com os ajustes das provas de distribuição afetadas. Os dublês das demais suítes podem permanecer antigos até essa parte. Validação integrada e promoção aguardam E completa. Prova de segurança e homologação da candidata seguem F–G.

<a id="v090-e1-provas"></a>

### Fase E1 · T11–T12

> Registro da candidata experimental. A emenda R2 prevalece sobre as exigências anteriores de ensaio de modo, consulta de versão e recibo opcional.


D foi promovida pela coordenação em `7931f76`. A coordenação ratificou AC11.1, AC12.1 e AC12.2 e o modelo de ameaças na demanda `draft`. A escrita dos cinco documentos é a execução autorizada desta atribuição. A implementação, as provas e os pareceres têm donos distintos da autoria e dependem dos predecessores abaixo. As linhas E-11 e E-12 do roteiro geral descrevem o aceite acumulado de E. [Critérios](spec.md#v090-e1-criterios) · [Ameaças](plan.md#v090-e1-threat-model) · [Contrato](contracts/interface-contract.md#v090-routing-dispatch)

| Trabalho | Critérios | Dono | Predecessor | Prova proporcional |
| --- | --- | --- | --- | --- |
| E1-SDD | AC11.1, AC12.1–2 | Autor SDD | D promovida e ratificações de E1 | Cinco documentos coerentes em UTF-8, história, consumidores, negativos, migração e exemplos conferidos. |
| E1-R e liberação RED | AC11.1, AC12.1–2 | Leitores independentes de requisitos e arquitetura, coordenação libera | E1-SDD na mesma revisão | Cobertura contra a demanda e confirmação da fronteira de alto risco, com até 10 linhas de achados por faixa. |
| T11 · Derivar e decidir a atribuição | AC11.1 | Autor RED e implementador GREEN em suas fases | E1-R e liberação expressa | Paridade D com fatos iguais, matriz das oito chaves, escopo e poderes exatos, precondições negativas, um catálogo, uma escolha, CLI bloqueada, controle legado. A coleta interna é provada separadamente em T13. |
| T12 · Vetar, reservar e iniciar | AC12.1–2 | Autor RED e implementador GREEN em suas fases | Liberação expressa e caminho de decisão T11 | Tradução pelo adaptador Paseo real com dublê de `execFile` para `status` e `workspace ls --background` em JSON. Afirmar argumentos, projeções e vínculo com `PASEO_HOME`, autoridade, ID da prova e raiz exata. Cobrir ausência, tipo incorreto, valor divergente, ID de workspace duplicado e falha de consulta com `ROUTING_IDENTITY_UNVERIFIED`, sem intenção antes da reserva e com a regra de desistência após a reserva. Cobrir veto antes do catálogo, durante lookup e entre reserva e start, congelamento apesar de preferências e concessões novas, limites estreitados e prova vencida ou trocada. Cobrir CAS concorrente, desistência provada, intenção modificada, resposta perdida, confirmação nativa e ausência de novo envio na etapa. |
| Conferir E1 integrada | AC11.1, AC12.1–2 | Revisores e validador independentes, coordenação registra | T11–T12 verdes na mesma candidata | Comparar com D promovida, inspecionar projeções e contagem de chamadas, conferir compatibilidade e gates. |

Usar `node:test` no pai, com alvo e armazenamento temporários isolados, `begin` real e `requestChange` RED ou `prepare` real. Usar dublês determinísticos para adaptador, relógio e fronteiras de concorrência. Na prova de tradução de T12, exercitar o adaptador da distribuição com respostas controladas no limite de `execFile` e verificar que a consulta de workspace é somente leitura. Incluir JSON inválido e falha ou timeout de invocação. Afirmar códigos, ordem, contadores de coleta/lookup/start, estado durável e ausência de efeitos indevidos. Provar disputa de CAS com um só vencedor e conflito posterior com reserva retida, em pontos separados. Confirmar RED por `ERR_ASSERTION` no pai pela divergência funcional, sem skips ou falha de preparação. Rodar o foco em menos de 20 s, sem rede ou daemon real. GREEN mínimo segue o RED reconhecido.

**Rodada 2/2 de E1 sobre `19aad8a`.** Após `v090-e-autoridade`, a coordenação ratificou a correção de AC12.2 e a cobertura de AC11.1 e AC12.1–2. O autor SDD consolida os cinco documentos. Os leitores independentes conferem a mesma revisão e a fronteira de ameaças, com até 10 linhas de achados por faixa. A coordenação libera RED expressamente. As provas abaixo são obrigação dos executores de RED e GREEN após a liberação.

| Trabalho | Critérios | Prova adicional da rodada |
| --- | --- | --- |
| T11 · Fluxo das oito chaves | AC11.1, AC12.2 | Abrir alvo temporário isolado com `begin` real e percorrer `draft`, `requirements`, `architecture`, `RED`, `GREEN`, `review-technical`, `review-requirements` e `validate` pelos pontos de entrada internos reais `prepare`, `requestChange`, `requestReview` e `requestValidation`. Em cada etapa conferir atribuição, revisão, escopo e poderes exatos, decisão sanitizada e paridade com D sob os mesmos fatos, uma avaliação de catálogo, uma escolha e um início. Usar a integração do fluxo na revisão efetivamente preparada. |
| T11 · Consumidor da prova | AC11.1, AC12.2 | Simular somente as conclusões e demais precondições de consumidores futuros, em alvo próprio, por `run.save` com a geração lida. Usar os jobs efetivamente reservados e preservar seus vínculos e o `progress` produzido pela reserva. Em casos negativos isolados, partir do histórico real e remover ou divergir prova, parecer ou vínculo para comprovar bloqueio. Dois pareceres E1 válidos e concluídos liberam `requestValidation` real sem mudar `observed` em `wave`. Exigir intento e início de `validate` pelo mesmo caminho E1 e prova oficial correspondente. Capturar o resultado da chamada real e fazer a expectativa de sucesso ou bloqueio falhar por asserção no pai. |
| T12 · Atomicidade, corrida e limites | AC12.2 | No instante do primeiro efeito nativo, conferir intenção e registro de `progress` na mesma geração comprometida. Cobrir criação com contador zero e preservação integral de registro preexistente com contador diferente de zero, sem adicionar outra entrada para a tarefa. Interpor uma gravação concorrente real entre leitura e CAS inicial, exigir `ROUTING_RESERVATION_CONFLICT` no perdedor, conferir a geração vencedora e um único `start` no total. Preservar os casos distintos de duas requisições concorrentes, intenção alterada antes da desistência e conflito ou perda de resposta depois do início. Provar capacidade e teto de despachos com controles dentro e fora dos limites. A prova de preço por opção segue a correção P1 abaixo. Exigir `ROUTING_DISPATCH_LIMIT` sem nova intenção, progresso ou início na recusa, e contar a própria reserva uma vez na última barreira. |
| T12 · Revogação, identidade e contexto | AC12.1–2 | Ampliar `tests/routing-revocation.test.mjs` com a tabela abaixo. Usar um controle D com o cadastro posterior para demonstrar que a nova concessão venceria em um snapshot que a incluísse. No run original, exigir a escolha D inicial e snapshot intacto. Em outra etapa depois da primeira intenção, variar separadamente host e classe por valores válidos, exigir `ROUTING_CONTEXT_INVALID` e conferir ausência de nova intenção, progresso ou início. Preservar os negativos de teto estreitado, revogação e prova vencida ou alterada. |

Na tabela de identidade, aplicar cada resposta inválida à verificação inicial, à barreira imediatamente antes do CAS e à barreira imediatamente antes de `start`. Incluir campos obrigatórios ausentes, tipo incorreto e valor divergente ou inválido em `status` e na linha selecionada, home incompatível, estados incorretos de daemon, ID de workspace ausente ou repetido, raiz divergente, JSON inválido, falha e timeout. Conferir `ROUTING_IDENTITY_UNVERIFIED` sanitizado e os efeitos de cada posição.

| Posição | Efeito exigido |
| --- | --- |
| Inicial, após escolha D | Intenção, progresso e início ausentes para esta reserva. |
| Pré-CAS | Intenção, progresso e início ausentes para esta reserva. A geração anterior permanece. |
| Pós-CAS, pré-início | Zero início. Intenção intocada passa a `absent` por CAS com `absenceProof` e o progresso reservado permanece. Intenção alterada ou conflito preserva a geração vencedora sem alegar desistência. |

**Congelamento e validação.** O autor RED congela somente `tests/routing-flow.test.mjs` e `tests/routing-revocation.test.mjs`. Usar `node:test`, abaixo de 20 s, sem skips ou falha de infraestrutura e com `ERR_ASSERTION` no pai por comportamento, inclusive na validação. Usar entradas existentes e dublês de efeitos, sem depender de imports ausentes nem editar registros ou delegações reais. Após confirmação independente do RED, o implementador entrega GREEN mínimo. Revisores e validador conferem E1 cumulativa pelo confronto com os originais e as ausências em `.factory/runs/v090-e-envio/base` e `.factory/runs/v090-e-autoridade/base`, além da base imediata `.factory/runs/v090-e-local/base`. Considerar `smoke-e1.log` e `evidence-limited` de `v090-e-autoridade` como evidências históricas, e verificar a candidata atual e o legado preservado.

<a id="v090-e-identidade-provas"></a>

### Fase E · T11–T13 após o bloqueio local

A coordenação ratificou P1, AC13 e a fronteira de ameaça na demanda `draft`. Somente a consolidação dos cinco documentos está autorizada nesta atribuição. Os termos preço por opção, capacidade e quantidade de intenções têm efeitos distintos. AC13 resolve o P2 de comparação de caixa. Sobre `66f20be4`, a coordenação esclareceu que a exclusividade verificada por CAS pertence ao run e que o handle preliminar carece de observação correlacionada para contar ou aceitar saída. [Critérios](spec.md#v090-e-identidade) · [Ameaças](plan.md#v090-e-identidade-threat-model) · [Contrato](contracts/interface-contract.md#v090-execution-identity)

| Trabalho | Critério | Dono | Predecessor | Prova |
| --- | --- | --- | --- | --- |
| Consolidar critérios, contrato e guia | AC11.1, AC12.1–2, AC13.1–3 | Autor SDD único | Demanda ratificada | Cinco fontes UTF-8 conferidas, exemplos compatíveis e decisões rastreáveis. |
| Conferir cobertura e confirmar fronteira para RED | AC11.1, AC12.1–2, AC13.1–3 | Leitores independentes de requisitos e arquitetura. Coordenação libera RED | Mesma revisão do SDD | Parecer de até 10 linhas de achados por faixa. Confirmação da fronteira antes da liberação expressa. |
| Conferir limites de T11–T12 | AC11.1, AC12.1–2 | Autor RED e implementador GREEN em suas fases | Liberação RED | `begin` real, alvo único a preço 3, sem `exact`: teto 2 gera `ROUTING_POLICY_EMPTY` sem run, teto 3 permite início sob guardas válidas. Redução viva gera `ROUTING_LIVE_VETO`. Capacidade, bloqueio de tarefa e `limit` geram `ROUTING_DISPATCH_LIMIT`, sem nova intenção ou envio. |
| Provar confirmação e reconciliação T13 | AC13.1–3 | Autor RED e implementador GREEN em suas fases | Liberação RED e caminhos T11–T12 | APIs reais do núcleo, adaptador real no limite de `execFile` e dublês determinísticos. Cobrir resposta perdida, ID conhecido, labels, ID, workspace, raiz e autoridade divergentes, lista vazia ou ambígua, mudança de preferências, catálogo ou conexão, ausência de cada campo obrigatório e concorrência. Variar separadamente `provider`, `model`, `effort` e `mode` observados sob a escolha original e exigir `Unexpected execution settings` sem aceitar saída. Afirmar contadores de leitura e início, estado, retenção e ausência de reenvio. Testar colisão CAS dentro do run e dois runs concorrentes com o mesmo ID preliminar. Exigir prova somente para a intenção com labels completas e correlação única no daemon. Conferir `unknown`, reserva, zero aceitação, zero incremento de execução comprovada e zero reenvio no outro run. Em ambiguidade, exigir o mesmo bloqueio nos dois. |
| Provar consumidores T13 | AC13.1, AC13.3 | Autor RED e implementador GREEN em suas fases | Liberação RED e vínculo T13 | Provar revisão e delta, idempotência e conflito terminal, autoria própria, reuso, separação por caixa e por autoridade e chave nas verificações de planejamento, revisão, validação e contagem. Conferir a prova após reabrir o checkpoint, recusar contagem ou aceitação por `active` isolado e verificar `summary(state).metrics.agents` antes de E2b. Testar prova ausente, incompleta e divergente, com controle correlacionado e reobservação idempotente. Conferir fronteira Ship/F6 e controle legado. |
| Rever e validar cumulativamente | AC11.1, AC12.1–2, AC13.1–3 | Revisores e validador independentes. Coordenação decide o gate vigente | RED funcional reconhecido e GREEN focal na mesma candidata | Confirmar E cumulativa com originais e ausências em `.factory/runs/v090-e-envio/base`, `.factory/runs/v090-e-autoridade/base`, `.factory/runs/v090-e-local/base` e `.factory/runs/v090-e-identidade/base`, e `.factory/runs/v090-e-correlacao/base`, além da base atual da atribuição. Distinguir arquivo ausente no snapshot de regressão removida. Conferir preço por opção, capacidade e quantidade de intenções, autoridade, labels, chave e prova, legado, recuperação da mesma sessão e fronteira local Ship/F6. Registrar separadamente as 107 expectativas originais de E1 e o cenário novo. |

**Estratégia histórica de RED.** O autor RED usa `tests/execution-identity.test.mjs` com `node:test`, tempo inferior a 20 s, sem skips, rede ou daemon real. O revisor reconhece `ERR_ASSERTION` no processo pai pela divergência funcional, sem falha de preparo. GREEN é focal. Executar separadamente os 107 casos de `tests/routing-flow.test.mjs` e `tests/routing-revocation.test.mjs` como regressão, preservando ambos os arquivos. A antiga expectativa de prova de orçamento E1 fica substituída pelos controles alcançáveis de preço por opção e quantidade. Nenhuma terceira rodada no pai bloqueado.

<a id="v090-e-red-revision"></a>

#### T13 · RED_REVISION da rota completa

A coordenação ratificou AC11–13 nas cinco fontes em `2a36497`. Preservar o mapa inicial e a revisão técnica 1 de 2 do replanejamento de `v090-e-local`. Em `v090-e-correlacao`, `9846837` registrou RED aprovado com 55 asserções e quatro controles, e os 107 testes E1 passaram em execução separada na base. GREEN ficou pendente. Para esta rodada, as linhas abaixo atualizam o congelamento histórico apenas quanto à fixture de conclusão e ao novo negativo. Os 107 casos conservam suas expectativas. [Critério e cenário](spec.md#v090-e-identidade) · [Fronteira](plan.md#v090-e-identidade-threat-model)

| Trabalho | Critério | Dono | Predecessor | Prova |
| --- | --- | --- | --- | --- |
| Liberar RED_REVISION | AC11.1, AC12.1–2, AC13.1–3 | Coordenação, após leitores independentes | Revisão das cinco fontes na mesma revisão | Ratificar cobertura e fronteira de ameaças antes da liberação expressa. Até 10 linhas de achados por faixa. |
| Adaptar conclusão sintética de E1 | AC13.1–3 | Autor RED | Liberação de RED_REVISION | Em `tests/routing-flow.test.mjs`, limitar a adaptação de casos existentes à fixture `finish` dos alvos de ensaio. Usar observação sintética válida de `provider`, `model`, `effort` e `mode`, identidade e vínculos completos do job reservado e prova `correlated-v1` conforme o contrato. Gravar a conclusão sintética no run temporário privado somente por `run.save`. Preservar `state.progress` produzido pela reserva, os asserts e as expectativas existentes. |
| Provar recusa de validação | AC13.3 | Autor RED | Fixture compatível | Acrescentar teste nomeado próprio em `tests/routing-flow.test.mjs`, montado pela rota das oito chaves. Após os dois pareceres válidos da mesma revisão, preparar evidência válida para `validate` e retirar somente `executionProof` de `Review-technical` no checkpoint privado por `run.save`. Acionar `requestValidation` real. Exigir `Missing or stale result: Review-technical`, checkpoint idêntico ao anterior à chamada e nenhuma chamada nova ao adaptador. A rota positiva existente conserva as duas provas e verifica o oitavo início. Na base, a recusa esperada deve falhar isoladamente por `ERR_ASSERTION` no processo pai, por comportamento. |
| Reconhecer RED_REVISION | AC13.1–3 | Revisor RED independente | Fixture e negativo prontos | Executar `node --test tests/execution-identity.test.mjs tests/routing-flow.test.mjs` em menos de 20 s, sem pulos ou falhas de infraestrutura. Distinguir o novo negativo das falhas funcionais já reconhecidas no RED de identidade. Conferir conteúdo e hash inalterados de `tests/execution-identity.test.mjs` e integridade de `tests/routing-revocation.test.mjs`. |
| Implementar e conferir GREEN | AC11.1, AC12.1–2, AC13.1–3 | Implementador GREEN, depois revisores e validador independentes | RED_REVISION reconhecido antes de GREEN | Implementar AC13 completo, sem editar testes verdes nem abrir exceção de produção. Executar o focal e, separadamente, `node --test tests/routing-flow.test.mjs tests/routing-revocation.test.mjs` para as 107 expectativas originais de E1 mais o novo cenário. Aplicar a conferência cumulativa das bases acima e da candidata atual. |

**Pendências de execução.** Revisão documental, liberação de RED_REVISION, RED_REVISION, GREEN e validação seguem seus predecessores. As decisões da fatia estão fechadas. CLI roteada aguarda E2b. Reentradas, projeção externa e conclusão de G-E continuam fora desta atribuição.

**Decisões e pendências.** As decisões estruturais de E1 estão ratificadas. A revisão documental, a liberação de RED, a implementação e a validação seguem os predecessores registrados. T13 cobre reconciliação e coleta internas conforme a fatia acima. CLI roteada, T14–T15, dupla parcial, projeção externa de progresso, reentradas e G-E integral seguem os gates de E2.

<a id="v090-e-recoleta-provas"></a>

#### Fase E · T11–T13 · provas da rodada 2/2 de recoleta

A coordenação fechou as decisões de AC13.2–3 e ratificou o modelo de ameaças na demanda `draft`, vinculada à candidata `0e977fc` de `v090-e-prova`. Nesta atribuição o autor SDD consolida os cinco documentos. As etapas abaixo aguardam seus predecessores. [Critérios](spec.md#v090-e-recoleta) · [Ameaças](plan.md#v090-e-recoleta-threat-model) · [Contrato](contracts/interface-contract.md#v090-execution-identity)

| Trabalho | Critério | Dono | Predecessor | Prova |
| --- | --- | --- | --- | --- |
| Conferir cobertura e liberar RED | AC13.2a, AC13.3a–c | Leitores independentes de requisitos e arquitetura, coordenação para liberação | Cinco fontes UTF-8 na mesma revisão | Conferir contrato, negativos, consumidores, migração e modelo de ameaças. Até 10 linhas de achados por faixa. Liberação expressa da coordenação. |
| T13 · Resultado atual e histórico | AC13.3a | Autor RED | Liberação RED | Em job terminal com prova válida, variar timeout, lista vazia, transporte, ambiente não confirmado e leitura não terminal. Exigir rejeição com `code` e `message` fixos e checkpoint e geração iguais. Afirmar contagem histórica, idempotência após reobservação terminal idêntica e controle de job não terminal em `unknown` com reserva. Em contradição, exigir invalidação durável e recusa pelos consumidores. |
| T13 · Origem e workspace | AC13.2a, AC13.3a | Autor RED | Liberação RED | Exercitar Paseo real no limite de `execFile` e o contrato em dublês. Variar autoridade divergente, ID de workspace ausente, erro de consulta, duplicata do mesmo ID e raiz contraditória. Conferir ordem e contagem de chamadas, retenção em origem incerta e invalidação após refutação, inclusive em `find`, `inspect` e logs. Exercitar `summary(state).metrics.agents`, validação e guardas de prova, com controle positivo e verificação do erro E1 em despacho. |
| T13 · Concorrência e recuperação | AC13.3b | Autor RED | Liberação RED | Usar barreiras determinísticas no alvo privado. Pausar antes de concluir a observação e entre releitura e CAS. Invalidar antes de liberar a confirmação antiga sem conflito e exigir `ROUTING_COLLECTION_INCONCLUSIVE`, inclusive no retry. Na ordem inversa, gravar primeiro a conclusão e exigir que a contradição invalide a mesma intenção. Cobrir nova coleta completa após invalidação, coleta antiga que cruza invalidação e restauração por outra chamada e idempotência sequencial plenamente confirmada. Manter as provas existentes de conflito comum. Combinar invalidação concorrente com digests terminais divergentes da mesma intenção e ID, tanto na primeira releitura quanto no retry do CAS. Exigir retorno sem exceção após CAS bem-sucedido, job com `valid: false`, `error: Conflicting terminal results`, `conflictDigest` divergente e `executionProof.invalidated: true`, preservando o primeiro resultado e seu digest. Conferir bloqueio definitivo em nova coleta, gerações, contagem e ausência de novo início. Controlar mudança de intenção ou ID sem aplicação da observação. |
| T13 · Sanitização | AC13.3c | Autor RED | Liberação RED | Após observação terminal vinculada, induzir separadamente falha de inventário e de cálculo do delta. Exigir erro fixo, checkpoint idêntico e sucesso de nova coleta quando a leitura voltar a funcionar. Controlar delta calculado fora do escopo. |
| Reconhecer RED e implementar GREEN | AC13.2a, AC13.3a–c | Revisor RED independente e implementador GREEN em sequência | Novos casos focais e RED reconhecido antes de GREEN | Alterações RED restritas a `tests/execution-identity.test.mjs`, em dublês e alvos privados. Executar focal abaixo de 20 s, com novas `ERR_ASSERTION` no processo pai por divergência funcional, sem remoção de testes, skips ou falha de infraestrutura. Congelar os testes. GREEN focal na mesma fatia contratual. |
| Rever E cumulativa | AC11.1, AC12.1–2, AC13.1–3 | Revisores e validador independentes, coordenação decide gate | GREEN focal e candidata integrada | Conferir os 108 casos E1 e a regressão legada. Conferir preço por opção em C, limites E1, autoridade, autoria, independência, consumidores, CLI guardada e entrega local com Ship/F6. Confrontar originais e ausências em `.factory/runs/v090-e-envio/base`, `v090-e-autoridade/base`, `v090-e-local/base`, `v090-e-identidade/base`, `v090-e-correlacao/base`, `v090-e-prova/base` e na base imediata `v090-e-recoleta/base`, todos sob `.factory/runs`. Registros e `smoke-e1.log` de `v090-e-prova` são evidência histórica. Registrar achados em até 10 linhas por faixa. |

<a id="v090-e-conflito-provas"></a>

#### Fase E · T11–T13 · Provas após v090-e-conflito

A coordenação ratificou AC11–13 de `42724e3`, os três P1, os dois P2 e o modelo de ameaças. As decisões da fatia estão fechadas. A execução autorizada nesta atribuição é a escrita dos cinco documentos pelo autor SDD. A revisão, a liberação, RED, GREEN e validação seguem os predecessores. [Critérios](spec.md#v090-e-conflito-criterios) · [Ameaças](plan.md#v090-e-conflito-threat-model) · [Contrato](contracts/interface-contract.md#v090-execution-identity)

| Trabalho | Critério | Dono | Predecessor | Prova |
| --- | --- | --- | --- | --- |
| Conferir SDD e liberar RED | AC11–13 | Leitores independentes de requisitos e arquitetura, coordenação para liberação | Cinco documentos UTF-8 na mesma revisão | Conferir cobertura, negativos, consumidores, migração e fronteira ratificada. Até 10 linhas de achados por faixa. Exigir liberação expressa. |
| T13 · Classificar listagem | AC13.2b | Autor RED | Liberação RED | Exercitar Paseo real no limite de `execFile`. Verificar lista vazia, formato insuficiente, `[null,null]`, linha boa mais ilegível em ambas as ordens, uma linha completa, duas completas iguais e contradições legíveis de ID conhecido, workspace, raiz e cada label, inclusive em linha posterior e junto de formato insuficiente. Confirmar estado e contagem históricos na incerteza, invalidação na refutação e bloqueio nos consumidores. Controlar autoridade e conexão incertas e diagnóstico E1. |
| T13 · Vincular refutação | AC13.3d | Autor RED | Liberação RED | Com resposta de início perdida, partir duas vezes da mesma intenção sem ID. Cobrir separadamente `inspect` e logs contraditórios depois de `find` de X. Fazer terminal de X vencer antes da releitura e, em outra execução, durante disputa de CAS. Exigir invalidação de X e conservação do primeiro resultado. Controlar Y, troca de intenção e refutação sem ID relacionado, inclusive após CAS perdido. Preservar testes de confirmação positiva obsoleta sem conflito, de conflito prioritário e de recuperação sequencial. Afirmar reserva, gerações, consumidores e ausência de novo início. |
| T13 · Validar saída atual | AC13.3e | Autor RED | Liberação RED | Com mesmo digest e geração estável, testar prova utilizável e prova invalidada. Cobrir saída válida com inventário igual, falhas separadas de leitura e delta, inventário alterado dentro e fora do escopo, e configuração ausente ou divergente. Verificar parsing e vínculo do resultado em toda reobservação. Exigir checkpoint idêntico e prova sem restauração em falha de leitura, cálculo ou inventário divergente. Controlar primeiro terminal com `Unexpected change`, primeiro resultado preservado e rejeição histórica sem reabilitação por repetição. |
| T13 · Fixar os dois P2 | AC13.3f | Autor RED | Liberação RED | Induzir I/O na primeira releitura após a evidência, na checagem pós-falha de CAS e na releitura do retry. Exigir `code` e `message` iguais a `ROUTING_RESERVATION_CONFLICT`, sem detalhe bruto e sem nova gravação após a releitura que falhou. Exigir zero gerações publicadas pela chamada que perdeu e falhou na releitura e conferir o vencedor intacto. A publicação própria seguida de falha de sincronização fica preservada por AC13.4b. Em conflito de digest, calcular o esperado a partir do ID, estado terminal e texto da segunda observação e comparar exatamente com `conflictDigest`. Conferir retorno inválido sem exceção após CAS bem-sucedido, primeiro resultado intacto e prova invalidada de modo definitivo. |
| Reconhecer RED e executar GREEN | AC13.2b, AC13.3d–f | Revisor RED independente e implementador GREEN em sequência | Novos casos focais, RED reconhecido antes de GREEN | Autor RED altera somente `tests/execution-identity.test.mjs`, preserva testes prévios e usa fixtures leves e barreiras determinísticas. Executar focal abaixo de 20 s, sem pulos, por `ERR_ASSERTION` funcional no processo pai. Congelar os testes antes do GREEN mínimo e repetir o focal. |
| Conferir E cumulativa | AC11–13 | Revisores e validador independentes, coordenação decide gate | GREEN focal e candidata integrada | Conferir 108 casos E1, legado, guardas, CLI bloqueada e entrega local. Comparar originais e ausências contra `.factory/runs/v090-e-envio/base`, `.factory/runs/v090-e-autoridade/base`, `.factory/runs/v090-e-local/base`, `.factory/runs/v090-e-prova/base`, `.factory/runs/v090-e-conflito/base` e a base atual. Usar `evidence-limited` e `smoke-e1.log` de `v090-e-conflito` como histórico. Limitar achados a 10 linhas por faixa. |

<a id="v090-e-geracao-provas"></a>

#### Fase E · T13 rodada 2/2 · Provas da confirmação sem gravação

A coordenação ratificou AC11–13 de `12ff48d`, com 110 testes focais e 108 regressões E1, o P1 e o P2 comuns aos dois pareceres e o modelo de ameaças. As decisões estão fechadas. Nesta atribuição, somente a consolidação dos cinco documentos está autorizada. A execução técnica aguarda os predecessores. [Critérios](spec.md#v090-e-geracao-criterios) · [Ameaças](plan.md#v090-e-geracao-threat-model) · [Contrato](contracts/interface-contract.md#v090-e-geracao-confirmacao)

| Trabalho | Critério | Dono | Predecessor | Prova |
| --- | --- | --- | --- | --- |
| Conferir SDD e liberar RED | AC13.3g–h | Leitores independentes de requisitos e arquitetura, coordenação para liberação | Cinco documentos UTF-8 na mesma revisão | Conferir cobertura documental, ameaças, consumidores, exemplos, diagnósticos e migração. Até 10 linhas de achados por faixa. Liberação expressa pela coordenação. |
| T13 · Releitura depois das guardas | AC13.3g | Autor RED | Liberação RED | Em `tests/execution-identity.test.mjs`, injetar invalidação depois da primeira releitura, durante uma guarda de saída de terminal idempotente. Exigir coleta inconclusiva, vencedor intacto, zero gravações pela chamada perdedora e ausência de prova devolvida. Induzir separadamente falha na releitura final e conferir `code` e `message` iguais a `ROUTING_RESERVATION_CONFLICT`, sem detalhes. Conferir controles de geração estável, outros retornos positivos sem escrita, precedência de conflito já coberta e ausência de I/O ou chamadas ao adaptador após a barreira final que autoriza o retorno. |
| T13 · Troca de intenção no CAS | AC13.3h | Autor RED | Liberação RED | Acrescentar à matriz existente `timing: 'CAS'` com `changeIntent: true`. Usar o mesmo X e correlação trocada. Exigir uma tentativa de gravação, checkpoint vencedor idêntico e `ROUTING_COLLECTION_INCONCLUSIVE`. Preservar os casos anteriores. |
| Reconhecer RED e executar GREEN | AC13.3g–h | Revisor RED independente, depois implementador GREEN | Casos focais e reconhecimento de RED antes de GREEN | Usar `node:test`, fixtures leves e reuso. Focal isolado normalmente abaixo de 20 s, com limite mecânico de 25 s por teste e 30 s por processo, sem skips. Reconhecer RED por `ERR_ASSERTION` funcional no processo pai. Congelar os testes e fazer GREEN mínimo sem editá-los. Repetir o focal, os 108 casos E1 e a regressão legada. |
| Rever e validar E cumulativa | AC11–13 | Revisores e validador independentes, coordenação decide gate | GREEN focal e candidata integrada | Confrontar originais e ausências em `.factory/runs/v090-e-envio/base`, `.factory/runs/v090-e-autoridade/base`, `.factory/runs/v090-e-local/base`, `.factory/runs/v090-e-prova/base`, `.factory/runs/v090-e-conflito/base`, `.factory/runs/v090-e-observacao/base` e na base atual. Conferir o smoke real de autoridade e o recibo Windows de `v090-e-observacao` como evidências da revisão anterior, além de consumidores, CLI guardada, compatibilidade e entrega local na candidata atual. Até 10 linhas de achados por faixa. |

<a id="v090-e-transicao-provas"></a>

#### Fase E · T13 · Provas de AC13.4 antes de T14

A coordenação fechou as decisões e ratificou AC11–13 e as ameaças da fatia na demanda `draft`. A autorização atual cobre a consolidação dos cinco documentos pelo autor SDD. A liberação e a execução técnica seguem os predecessores. [Critérios](spec.md#v090-e-transicao-criterios) · [Ameaças](plan.md#v090-e-transicao-threat-model) · [Contrato](contracts/interface-contract.md#v090-e-transicao)

| Trabalho | Critério | Dono | Predecessor | Prova proporcional |
| --- | --- | --- | --- | --- |
| Conferir SDD e liberar RED | AC13.4, controles AC11–13 | Leitores independentes de requisitos e arquitetura, coordenação libera | Cinco fontes UTF-8 na mesma revisão | Conferir matriz, negativos, fronteira, consumidores, erros, migração e guia. Até 10 linhas de achados por faixa. Exigir liberação expressa. |
| T13 · Refutação após decisão idempotente | AC13.4 P1 | Autor RED | Liberação RED | Em `tests/routing-transition.test.mjs`, partir de `unknown` com prova já invalidada. Fazer confirmação de X vencer antes da leitura de confirmação, em variantes ativa e terminal. Conferir leitura, CAS contra o vencedor, estado, invalidação, reserva e histórico, retorno `unknown` ou erro terminal sanitizado. Cobrir perda de CAS e os negativos de outra intenção, Y ou ID sem vínculo, incerteza e positiva obsoleta. |
| T13 · Conflito e limite | AC13.4 P2 | Autor RED | Liberação RED | Assentar conflito vinculado durante guarda de saída e exigir retorno do vencedor inválido intacto, com zero gravações. Cobrir conflito novo, ausência assentada, disputa de quatro CAS perdidos e falhas de I/O, com `code` e `message` fixos e sem detalhe. Distinguir identidade invalidada de resultado rejeitado com vínculo comprovado. Conferir ausência de nova consulta ao adaptador. |
| Reconhecer RED e executar GREEN | AC13.4 P1–P2 | Revisor RED independente, depois implementador GREEN | Casos focais e reconhecimento de RED antes de GREEN | Executar `node --test tests/routing-transition.test.mjs` isolado, com dublês leves, barreiras determinísticas, sem importar a suíte de identidade e sem skips. Reconhecer `ERR_ASSERTION` funcional no processo pai. Congelar testes para GREEN e repetir o focal. |
| Rever E cumulativa e decidir passagem | AC11–13, AC13.4 | Revisores e validador independentes, coordenação decide | GREEN focal e candidata integrada | Executar separadamente os 115 controles de `tests/execution-identity.test.mjs` e os 108 de E1 em `tests/routing-flow.test.mjs` e `tests/routing-revocation.test.mjs`. Comparar originais e ausências na coleta de E em `.factory/runs/v090-e-envio/base`, `.factory/runs/v090-e-local/base`, `.factory/runs/v090-e-observacao/base`, `.factory/runs/v090-e-transicao/base` e na candidata atual. Conferir legado, consumidores, CLI guardada e entrega local com Ship/F6. Até 10 linhas de achados por faixa. T14 segue a decisão da coordenação. |

<a id="v090-e-persistencia-provas"></a>

#### Fase E · T13 rodada 2/2 · Provas de AC13.4b

A coordenação ratificou a matriz AC13.4, seu histórico e as decisões de AC13.4b após técnico PASS e requisitos BLOCKED. As decisões desta fatia estão fechadas. A execução autorizada nesta atribuição é a consolidação das cinco fontes pelo autor SDD. Revisão, liberação e execução técnica continuam pendentes na sequência abaixo. [Critérios](spec.md#v090-e-persistencia-criterios) · [Ameaças](plan.md#v090-e-persistencia-threat-model) · [Contrato](contracts/interface-contract.md#v090-e-transicao)

| Trabalho | Critérios | Dono | Predecessores | Prova |
| --- | --- | --- | --- | --- |
| Conferir SDD e liberar RED | AC13.4 e AC13.4b P1–P3 | Leitores independentes de requisitos e arquitetura. Coordenação libera | Cinco fontes UTF-8 na mesma revisão | Conferir fronteira de ameaças, matriz, diagnósticos, negativos, consumidores, migração e guia. Até 10 linhas de achados por faixa. Exigir liberação expressa. |
| Provar classificação no store e no reconciliador | AC13.4b P1 | Autor RED | Liberação RED | Em `tests/routing-transition.test.mjs`, marcar com `code` todos os dublês de disputa, preservando asserções anteriores. No store real, conferir código e mensagem de perda de versão preliminar e colisão confirmada no `rename`. Usar falhas determinísticas para `EIO` antes da publicação com geração concorrente mudada e na sincronização POSIX após publicação com geração própria visível. No reconciliador, confrontar erro genérico com geração mudada, disputa explícita sem mudança e disputa explícita com mudança que exercita a verificação e a releitura para retry, inclusive o limite de quatro decisões. Exigir erro limpo quando cabível, número de CAS, vencedor intacto e zero envio. |
| Provar fronteira e precedência | AC13.4b P2 | Autor RED | Liberação RED | Na mesma suíte, falhar a primeira leitura de `reconcile` e as releituras de checkpoint previstas. Exigir `code` e `message` fixos sem detalhe e sem novo envio. Com snapshot válido, combinar guarda que lança e, separadamente, inventário divergente na repetição com conflito definitivo do mesmo vínculo assentado durante a guarda. Exigir vencedor intacto, zero CAS da chamada e retorno inválido. Controlar geração estável, divergência sem conflito e falha de releitura durante a verificação da guarda, com precedência de I/O. |
| Preservar ausência E1 | AC13.4b P3 | Autor RED | Liberação RED | Acrescentar `absenceProof` de E1 ao caso de ausência assentada e conferir o retorno intacto com zero consultas, CAS e envios. |
| Reconhecer RED e executar GREEN mínimo | AC13.4b P1–P3 | Revisor RED independente e depois implementador GREEN | Casos focais. GREEN depende de RED reconhecido | Executar `node --test tests/routing-transition.test.mjs` isolado, leve, sem skips e com RED por `ERR_ASSERTION` no processo pai. Repetir o focal após GREEN, com testes congelados. |
| Rever T13 cumulativamente e validar a candidata | AC11–13, incluindo AC13.4 e AC13.4b | Revisores e validador independentes. Coordenação decide a passagem | GREEN focal e candidata integrada | Repetir separadamente os 115 controles de `tests/execution-identity.test.mjs` e os 108 de E1 de `tests/routing-flow.test.mjs` e `tests/routing-revocation.test.mjs`. Comparar originais e ausências nas bases de `v090-e-local`, `v090-e-observacao`, `v090-e-transicao` e na base atual, preservando provas anteriores. Conferir efeitos sobre AC11–13, legado, consumidores de prova, CLI guardada e fronteira local Ship/F6. Até 10 linhas de achados por faixa. |

<a id="v090-e-colisao-provas"></a>

#### Fase E · T13 · Provas de AC13.4c

A coordenação fechou a decisão e ratificou o modelo de ameaças em `draft`. Os dois P2 apontam a mesma lacuna nativa. O P3 restaura a exigência de zero publicação pela chamada perdedora de AC13.3f. O parecer anterior teve conteúdo PASS e foi recusado pela CLI por um achado de 12 linhas. Preservar esse parecer. A autorização desta atribuição cobre apenas os cinco documentos. A revisão nova, a liberação e a execução técnica seguem os predecessores abaixo. [Critérios](spec.md#v090-e-colisao-criterios) · [Ameaças](plan.md#v090-e-colisao-threat-model) · [Contrato](contracts/interface-contract.md#v090-e-transicao)

| Trabalho | Critérios | Dono | Predecessores | Prova |
| --- | --- | --- | --- | --- |
| Revisar a fatia e liberar RED | AC13.4c, AC13.3f, AC13.4b | Leitores independentes de requisitos e arquitetura, em leitura. Coordenação libera | Cinco fontes UTF-8 na mesma revisão | Fazer revisão nova da cobertura e do modelo de ameaças. Em cada achado da revisão e das revisões cumulativas, validar arquivo da fatia, `line_end` igual a `line_start`, `title` com menos de 75 caracteres e no máximo 10 linhas de achados por faixa. Exigir liberação expressa antes de RED. |
| Provar colisão no store e reavaliar a coleta | AC13.4c, AC13.4 | Autor RED | Liberação RED | Preservar os 38 testes de `tests/routing-transition.test.mjs`. Com dois escritores `openRun` na geração 1, publicar o vencedor dentro do `renameSync` do perdedor e chamar o `renameSync` original sobre o diretório ocupado. Capturar o código nativo da plataforma em execução e exigir `CHECKPOINT_STALE_VERSION`, mensagem vigente e geração 2 vencedora intacta. Na coleta integrada, conferir releituras, reaplicação da matriz com evidência original, limite de quatro decisões e zero novo envio. |
| Provar negativos e fronteira de publicação | AC13.4c, AC13.3f, AC13.4b | Autor RED | Liberação RED | Na mesma suíte, simular `EPERM` com e sem avanço em Windows e POSIX de forma determinística, isolada e restaurada. Cobrir releitura inválida e distinguir `EACCES` e `EIO`, inclusive com avanço, preservando a falha definitiva. Exigir zero publicação pela chamada perdedora se a releitura falhar. Em falha de sincronização após publicação própria, exigir geração própria intacta e erro definitivo. |
| Reconhecer RED e executar GREEN mínimo | AC13.4c e controles AC13.3f–4b | Revisor RED independente e implementador GREEN | Focal RED. GREEN depende de RED reconhecido | Executar o focal isolado, leve, sem skips ou imports ausentes e com RED apenas por `ERR_ASSERTION` no processo pai. Repetir após GREEN com os casos congelados. |
| Revalidar T13 cumulativamente e decidir passagem | AC11–13, incluindo transição e persistência | Revisores em leitura e validador independentes. Coordenação decide | GREEN focal e candidata integrada | Revalidar o caso nativo em Windows e POSIX. Executar separadamente os 115 controles de identidade, os 108 de E1 e a suíte `tests/store.test.mjs`. Conferir transição e persistência contra originais e ausências em `.factory/runs/v090-e-local/base`, `.factory/runs/v090-e-observacao/base`, `.factory/runs/v090-e-transicao/base`, `.factory/runs/v090-e-persistencia/base` e na base atual. Preservar as provas anteriores e conferir consumidores, CLI guardada, legado e fronteira local Ship/F6. Validar o formato de cada achado antes de retornar. |

<a id="v090-e2-t14-provas"></a>

#### Fase E2 · T14 · Provas de AC14

Decisões de AC14 e modelo de ameaças ratificados pela coordenação. As leituras INCOMPLETE do SDD em `8c2820c` ficam no histórico. A coordenação fechou os complementos de durabilidade, falta de acesso e retorno de versão. Em `dce45d0`, também ratificou a sequência de `executionAttempt` e autorizou a adequação mínima do dublê AC13.4 na etapa RED. Nesta atribuição cabe somente a autoria das cinco fontes sobre a base integrada `9585f86`. Revisão independente, liberação de RED, código, provas executadas e passagem para T15 permanecem pendentes.

| Trabalho | Critérios | Dono | Predecessores | Prova |
| --- | --- | --- | --- | --- |
| T14-SDD · Revisar as cinco fontes | AC14.1–5 | Leitores independentes de requisitos e arquitetura. Coordenação libera RED | T13 integrado, cinco fontes UTF-8 e modelo de ameaças ratificado | Conferir nas cinco fontes em conjunto história, erros, migração, riscos e consumidores. Verificar a separação entre prova positiva e autorização de novo envio por leitura documental. Até 10 linhas de achados por faixa, um achado por linha com `line_end` igual a `line_start` e título curto. |
| T14-RED · Reconexão e ausência | AC14.1–3 | Autor RED | Revisões e liberação expressa | Em `tests/routing-recovery.test.mjs`, usar `node:test`, núcleo real e adaptadores dublês. Exercitar perda e reconexão sem novo início, desistência E1 e ausência definitiva em `find`, submissão aberta, ausência ambígua, IDs ou prova positiva, vínculo/prova antiga, geração alterada e falha de persistência. Conferir erros, geração e número de inícios. Injetar falha de sincronização após publicação de `startSettled` e, separadamente, de ausência. Verificar que a chamada original termina sem repetir. Reabrir o store, falhar `confirm` e verificar `ROUTING_RESERVATION_CONFLICT` e zero envios. Repetir com método ausente e geração disputada. Depois permitir confirmação íntegra, revalidar vínculos e guardas e comprovar somente a ação autorizada. Conferir POSIX e a releitura estável do Windows segundo suas garantias. |
| T14-RED · Retomada, correção e promoção | AC14.3–5 | Autor RED | Revisões e liberação expressa | Cobrir recuperação de cada chave até promoção, sufixos, correlações e antecessores, corrida com um vencedor e despacho direto forjado. Provar mesma escolha, veto de D ou de destino diferente, poderes, provas, inventário, orçamento, revogação, capacidade e o teto. Exercitar todas as reentradas autorizadas e seus negativos, inclusive `BLOCKED` sem achados com `ACCESS_UNAVAILABLE:` e descrição, e recusar status distinto, achados, evidência ausente, tipo, prefixo ou descrição inválidos e motivo ausente. Provar que o motivo sozinho é insuficiente e preservar a expectativa legada. Conferir ausência durante correção sem nova cobrança, falha SDD, conflito definitivo, autoria, independência e os dez controles de validação. |
| T14-RED · Contador por chave | AC14.2–4 | Autor RED | Revisões e liberação expressa | No focal, conferir `1` inicial em cada chave e sucessores vinculados `2` e `3`. Testar ausência local, via negativa por `find` e pedido de sucessor, inclusive correção, com contador ausente, inválido ou incoerente, inclusive valor inicial diferente de `1`, salto, repetição ou divergência do vínculo. Esperar `ROUTING_EXECUTION_ATTEMPT_INVALID`, reserva preservada, zero nova geração e zero início. Conferir coleta positiva AC13, consumidores e leitura e resumo histórico com contador faltante ou inexato em E1. Preservar ID, última atribuição real cabível, prova vigente, contadores da tarefa e guardas de aprovação. |
| T14-RED · Adequar dublê de confirmação | AC13.4 e AC14.2 | Autor RED | Revisões e liberação expressa | Em `tests/routing-transition.test.mjs`, adequar apenas o dublê do caso de ausência pré-invocação assentada para `confirm(version)` síncrono e IDs válidos de uma etapa roteada real. Verificar separadamente a chamada com a versão lida, preservando o histórico de eventos observado e todos os testes e asserções anteriores. O núcleo deve cumprir o contrato sem concessões ao dublê. |
| T14-GREEN · Implementar e repetir o focal | AC14.1–5 | Revisor RED independente e implementador GREEN | Focal RED isolado em menos de 20 s, falhando por `ERR_ASSERTION` no processo pai, sem erro de importação ou skips. GREEN depende do reconhecimento independente | Manter os casos congelados. Rodar focal isolado em menos de 20 s, sem rede, daemon ou efeitos externos. Verificar caminho comum, erros sanitizados e registros antes/depois. |
| T14-V · Revalidar cumulativamente | AC11–14 | Revisores e validador independentes. Coordenação decide passagem | GREEN focal e candidata integrada | Executar em grupos separados `tests/dispatch.test.mjs`, `tests/wave.test.mjs`, `tests/governance-antiloop.test.mjs`, E1 (`tests/routing-flow.test.mjs`, `tests/routing-revocation.test.mjs`) e T13 (`tests/execution-identity.test.mjs`, `tests/routing-transition.test.mjs`, `tests/store.test.mjs`). Conferir os dez controles nomeados no contrato, legado, CLI guardada, entrega local e ausência de projeção. Conferir a orientação de retorno com envios suspensos, checkpoint T14 ou sucessor preservado, retomada em runtime compatível e reconciliação anterior a novos envios, sem conversão. T15 e G-E seguem suas próprias condições. |

[Critérios](spec.md#v090-e2-t14) · [Ameaças](plan.md#v090-e2-t14-threat-model) · [Contrato](contracts/interface-contract.md#v090-routing-recovery)

<a id="v090-e2-t14-revisao"></a>

##### T14 · RED_REVISION e GREEN_FIX de AC14.2–5

**Histórico congelado.** SDD aprovado em `v090-e-vigencia`. O mapa aceito de `status.red` do pai, revisão `9bed71c`, registra 105 casos, 47 falhas de asserção e 58 controles, sem pulos. Na base da rodada atual, preservar a correspondência e todas as asserções dos 53 casos de recuperação e dos 52 de transição. O GREEN parcial ficou em 104/105. A decisão da coordenação ratifica o contrato da revisão e o conjunto parcial sobre `9585f86` para conferência cumulativa. Reconhecimento do novo RED, GREEN_FIX e validação seguem separados.

| Arquivo no mapa aceito | Casos | SHA-256 em `status.red` |
| --- | --- | --- |
| `tests/routing-recovery.test.mjs` | 53 | `8fc59ce210c5f03dc262f8a1fcc94e0d36e9e7ae5ca13df20f04d338b1493c0b` |
| `tests/routing-transition.test.mjs` | 52 | `82e5737acd4150b98d5adfdba2d242d2d199473048ee82e3e876855ba7113733` |

| Trabalho | Critérios | Dono | Predecessores | Prova |
| --- | --- | --- | --- | --- |
| T14-SDD · Revisar a fatia | AC14.2–5 | Leitores independentes e coordenação | Cinco fontes UTF-8 e fronteira ratificada | Cobertura documental na fatia atual. Até 10 linhas de achados por faixa. Cada achado ocupa uma linha, com título curto e `line_end` igual a `line_start`. A coordenação libera RED_REVISION após a leitura. |
| T14-RED_REVISION · Corrigir a fixture e distribuir o focal | AC14.4–5 | Autor RED | SDD revisado e liberação da coordenação | Remover de fato a propriedade `evidence` ao montar o registro do caso ausente. O store rejeita `undefined` como valor não JSON. Confirmar que o caso chega à guarda de releitura com `ROUTING_REQUEST_INVALID`, sem envio nem mutação. Repetir os controles de status, achados, tipo, prefixo, descrição e motivo. Preservar as condições e asserções existentes. |
| T14-RED_REVISION · Reprovar origens incoerentes | AC14.2–3, AC14.5 | Autor RED e revisor RED independente | SDD revisado e liberação da coordenação | Reabrir checkpoint com prova remota sem marcador, marcador de outra correlação e origens misturadas, incluindo ausência local com marcador. Exercitar coleta e `retryAbsent` após reabertura e em cadeia de ausências, com contraparte válida, erros por entrada, precedência do contador, zero início e checkpoint inalterado para recusas. Cobrir o limite com ID, prova positiva e conflito e preservar o controle positivo AC13. Exigir falha própria por `ERR_ASSERTION` no processo pai. Acrescentar prova focal dos módulos novos na lista explícita de `package.json`. |
| T14-GREEN_FIX · Corrigir e empacotar | AC14.2–5 | Autor GREEN | Novo RED reconhecido por revisor independente | Implementar o contrato de origem, vínculo e diagnóstico. Registrar todos os módulos novos de T14 em `package.json`. Rodar o focal congelado e a prova de manifesto. Proibida edição de testes em GREEN_FIX. |
| T14-V · Conferir T14 cumulativo e pacote | AC11–14 | Revisores e validador independentes, coordenação decide passagem | GREEN_FIX focal e candidata integrada | Rodar as regressões T14-V acima e `tests/package.test.mjs`. Conferir a presença dos módulos no manifesto e no conjunto de arquivos distribuídos. Inspecionar todo T14 sobre T13 `9585f86`: documentos originais em `.factory/runs/v090-e-retomada/base`, código e ausências em `.factory/runs/v090-e-vigencia/base`, e mapa/testes e delta sobre a base atual `.factory/runs/v090-e-prova-ausencia/base` e o diretório de trabalho. Usar os caminhos de snapshot como referência local, sem exigir que integrem o pacote. Sem ajuste de CLI ou T15. |

**Execução focal.** Redistribuir os casos mais caros de `tests/routing-recovery.test.mjs` de modo equilibrado entre esse arquivo, `tests/routing-recovery-flow.test.mjs` e `tests/routing-recovery-corrections.test.mjs`. Exportar fixtures compartilhadas e registrar testes condicionalmente, como em `tests/routing-revocation.test.mjs`, para que importar uma fixture não duplique registros. Rodar os três arquivos juntos e provar a manutenção dos 53 casos anteriores além dos novos, sem skips ou supressões. Meta inferior a 20 s, com limites mecânicos de 25 s por arquivo e 30 s para o processo. Rodar `tests/routing-transition.test.mjs` separadamente, com os 52 casos congelados e arquivo sem edição. O mapa acima permanece como histórico do RED anterior.

<a id="v090-ac14-6-provas"></a>

##### T14 · AC14.6 · Rodada 2/2

Na base `3b98bd6`, a evidência recebida registra recuperação 70/70 e 11 falhas de identidade. Em cópia externa, ajustar apenas o estado esperado deixou 7 falhas em 115 casos. Os quatro P1 e a fronteira estão decididos pela coordenação. A execução do RED aguarda leituras independentes desta revisão e liberação expressa.

| Trabalho | Critério | Dono | Predecessor | Prova |
| --- | --- | --- | --- | --- |
| T14.6-SDD | AC14.6.1–4 | Leitores independentes de requisitos e arquitetura. Coordenação libera RED | Cinco fontes UTF-8 e fronteira ratificada | Conferir cobertura documental da fatia, erros, consumidores, migração e limites. Até 10 linhas de achados por faixa, um achado por linha, título curto e `line_end` igual a `line_start`. |
| T14.6-RED · Identidade | AC14.6.1, 4 | Autor RED | SDD lido e RED liberado | Em `tests/execution-identity.test.mjs` e `tests/routing-chain.test.mjs`, preservar os 115 casos e as asserções de identidade. Atualizar as três expectativas de resposta perdida ou inválida para `unknown` com `startSettled` exato. Na matriz `lostStart`, conferir primeiro o novo estado e executar os controles CAS originais em fixture E1 separada com `intent` e sem marcador. Somar casos AC14 reais com `unknown` e marcador intactos, refutação em `inspect` e logs, concorrência na releitura e no CAS com X, controle Y e outra intenção, refutação sem vínculo, idempotência, teto de quatro decisões e conflito definitivo concorrente. Conferir erros, provas, gerações e uma única rodada de observação. |
| T14.6-RED · Cadeia | AC14.6.2–4 | Autor RED | SDD lido e RED liberado | Em `tests/routing-chain.test.mjs`, exercitar assentamento, releitura, retomada e reserva de correção com sequência válida e correlação duplicada no run, antecessoras abertas ou indevidas, ausência incoerente, terminal com prova invalidada ou conflito, terminal errado e correção sem terminal. Variar vínculo, revisão, motivo e progresso. Contrapor correção ausente válida e retomada após reinício com mesmo motivo, vínculo e contador, cobrança única e um início. Conferir diagnósticos, zero geração e zero envio nas recusas, e via positiva AC13 com contador inexato. |
| T14.6-GREEN_FIX | AC14.6.1–4 | Implementador GREEN | RED focal reconhecido por revisor independente | Implementar o contrato e repetir o focal congelado, sem editar testes. Usar fixtures leves e importar auxiliares sem registrar outras suítes. Redistribuir cenários de identidade entre os dois arquivos se necessário. Meta de 20 s isolado, máximo de 25 s por arquivo e 30 s por processo, sem skips. |
| T14.6-V | AC11–14.6 | Revisores e validador independentes. Coordenação decide passagem | GREEN_FIX focal | Executar T14-V e a regressão de recuperação 70/70 em grupos separados. Revisar cumulativamente sobre `9585f86` com os originais de `.factory/runs/v090-e-retomada/base` (documentos), `.factory/runs/v090-e-vigencia/base` (código e ausências), `.factory/runs/v090-e-prova-ausencia/base` e a base atual. Conferir manifesto e compatibilidade. |

[Critérios](spec.md#v090-ac14-6) · [Ameaças](plan.md#v090-ac14-6-threat-model) · [Contrato](contracts/interface-contract.md#v090-routing-recovery)

<a id="v090-ac14-7-provas"></a>

##### T14 · AC14.7 · Provas da origem da autorização

A coordenação fechou as decisões de escopo, contrato e ameaça para esta fatia. A execução depende da leitura independente e da liberação expressa do RED. GREEN e validação seguem os predecessores abaixo.

| Trabalho | Critério | Dono | Predecessor | Prova |
| --- | --- | --- | --- | --- |
| T14.7-SDD | AC14.7.1–5 | Leitores independentes de requisitos e arquitetura. Coordenação libera RED | Cinco fontes UTF-8 e fronteira ratificada | Conferir cobertura documental, erros, consumidores, migração e vínculo com AC11–14.6. Até dez linhas de achados por faixa, uma linha por achado, título curto e `line_end = line_start`. |
| T14.7-RED · Origem | AC14.7.1–4 | Autor RED | T14.7-SDD e liberação expressa | Em `tests/routing-origin.test.mjs`, cobrir os quatro P1: autorização oficial das oito chaves, revisão inicial e sucessões, diferença entre prefixo e progresso atual, marcador inválido com busca vazia ou ambígua. Exercitar primeira intenção indevida, campos repetidos ou extras, revisão sem saída comprovada, correção válida e cobrança única, campos futuros inválidos e duplicidade global de ID ou correlação. Combinar sequência inválida com inelegibilidade inclusive por ID de execução incompatível. Conferir erros da coleta e da reserva, gerações, `reason`, reserva e chamadas de início. Manter a via positiva e a refutação vinculada AC13. |
| T14.7-RED · POSIX | AC14.7.5 | Autor RED | T14.7-SDD e liberação expressa | No mesmo focal, simular deterministicamente só a variação de `nlink` do ancestral e confirmar a leitura. Controlar recusa de arquivo regular com hardlink e de troca de diretório. Exercitar o caminho POSIX no Ubuntu, inclusive em paralelo. |
| T14.7-RED · Identidade e custo | AC14.7.3–4, AC13 e AC14.6 | Autor RED | T14.7-SDD e liberação expressa | Em `tests/execution-identity.test.mjs`, manter a matriz anterior. Em `lostStart`, verificar primeiro o checkpoint AC14 original. Exercitar a fixture E1 `intent` sem marcador em outro `openRun` real, com os controles CAS antigos e o checkpoint AC14 intacto. Redistribuir cenários de identidade para `tests/routing-identity-race.test.mjs`. RED leve, reconhecido por `ERR_ASSERTION` no processo pai, sem skips. Meta inferior a 20 s isolado, teto de 25 s por arquivo e 30 s por processo. |
| T14.7-GREEN | AC14.7.1–5 | Implementador GREEN | RED reconhecido por revisão independente | Implementar a regra canônica e o ajuste de leitura. Repetir as provas congeladas, sem editar testes, com os mesmos limites. |
| T14.7-V | AC11–14.7 | Revisores e validador independentes. Coordenação decide passagem | T14.7-GREEN e candidata integrada | Preservar os conjuntos anteriores de 174 casos de identidade e cadeia, 70 de recuperação e 52 de transição. Executar regressões T14-V e o conjunto Ubuntu em paralelo. Revisar cumulativamente desde T13 `9585f86` pelas bases locais de `v090-e-retomada` (documentos), `v090-e-vigencia`, `v090-e-prova-ausencia`, `v090-e-cadeia` e a base atual. Conferir manifesto, controles do contrato, compatibilidade e retorno. |

[Critérios](spec.md#v090-ac14-7) · [Ameaças](plan.md#v090-ac14-7-threat-model) · [Contrato](contracts/interface-contract.md#v090-ac14-7-contrato)

<a id="v090-ac14-7-red-revision"></a>

###### T14 · AC14.7 · RED_REVISION e GREEN_FIX

**Histórico confirmado pela coordenação.** Contrato aprovado em `f7bdc1d`. O checkpoint pai de `v090-e-origem` registra RED aceito em `cbc98eb`, com 77 falhas `ERR_ASSERTION` e 140 controles aprovados em 12 s. Antes do GREEN, a coordenação identificou que o caso de ausência local AC13.4 em `tests/routing-transition.test.mjs:297` usa um dublê com `routing` vazio e sem tarefa, escopo ou revisão oficiais. As decisões de escopo, contrato e ameaça estão fechadas. Esta atribuição autoriza a consolidação documental. A revisão e a execução seguintes obedecem aos predecessores.

| Arquivo do mapa `status.red.tests` do pai | SHA-256 |
| --- | --- |
| `tests/execution-identity.test.mjs` | `ca6918f72e3145b8360ea603c7a3f24b86a055ef8cf4e9afa769b047e135c8e8` |
| `tests/routing-origin.test.mjs` | `6670213ead22c8f0a4b19721123c6b4993dee121f53d349595c5b10ac358f3e1` |
| `tests/routing-identity-race.test.mjs` | `6f42b943e242a7040418755a3f86178651a10f8576bd2ddc2d644090ce903b0e` |

| Trabalho | Critério | Dono | Predecessor | Prova |
| --- | --- | --- | --- | --- |
| T14.7-SDD · Revisão complementar | AC14.7.1–5, AC13.4 | Leitores independentes de requisitos e arquitetura. Coordenação libera RED_REVISION | Cinco fontes UTF-8 e [ameaças ratificadas](plan.md#v090-ac14-7-threat-model) | Conferir cobertura documental, consumidores, erros, compatibilidade e recuperação. Até 10 linhas de achados por faixa, uma linha por achado, título curto e `line_end = line_start`. |
| T14.7-RED_REVISION · Estender a prova | AC14.7.1–5, AC13.4 | Autor RED. Revisor RED independente reconhece | Revisão documental e liberação expressa | Conferir os hashes do pai e manter os três arquivos do mapa intactos. Em `tests/routing-transition.test.mjs`, ajustar apenas a preparação do caso AC13.4 com dados válidos da fixture E1, preservando as asserções e os demais casos. Acrescentar nesse arquivo um controle separado com sequência válida e origem oficial ausente, por exemplo, snapshot sem alvo selecionado. Exigir `ROUTING_COLLECTION_INCONCLUSIVE`, zero gravação e zero início. Esse controle deve falhar por `ERR_ASSERTION` no pai. Preservar o P2 E1 em outro `openRun` real, os controles CAS anteriores e o checkpoint AC14 original. Executar o mapa pai e o arquivo de transição juntos. |
| T14.7-GREEN_FIX · Implementar e empacotar | AC14.7.1–5 | Implementador GREEN | RED_REVISION reconhecido | Implementar a origem compartilhada para as oito etapas, a guarda de revisão, o prefixo histórico e a validação atual, a precedência, o marcador e a leitura POSIX. Registrar módulos novos na lista explícita de `package.json`. Executar em conjunto os quatro arquivos focais congelados, sem skips nem edição de testes, com meta de 20 s, teto de 25 s por arquivo e 30 s por processo. |
| T14.7-V · Validar a integração | AC11–14.7 | Revisores e validador independentes. Coordenação executa a prova Ubuntu e decide a passagem | GREEN_FIX focal e candidata integrada | Executar T14-V, cadeia, recuperação e prova de empacotamento. Conferir T14 cumulativamente sobre `9585f86` usando `.factory/runs/v090-e-retomada/base` para documentos, `.factory/runs/v090-e-vigencia/base` para código e as bases de `v090-e-origem`, `v090-e-cadeia` e a atual. Usar essas referências locais como insumo de conferência. A coordenação executa Ubuntu nativo em paralelo após a integração. Conferir consumidores, manifesto, retorno no runtime compatível e guarda da CLI até T15. |

[Critérios](spec.md#v090-ac14-7) · [Contrato aprovado](contracts/interface-contract.md#v090-ac14-7-contrato)

<a id="v090-ac14-7-r2-provas"></a>

##### T14 · AC14.7 · Provas da rodada 2/2

A coordenação ratificou o escopo, o contrato e a fronteira de ameaças sobre `1f01fa7`. Esta atribuição é documental. A execução aguarda leitura independente e liberação expressa de RED pela coordenação.

| Trabalho | Critério | Dono | Predecessor | Prova |
| --- | --- | --- | --- | --- |
| T14.7-R2-SDD | AC14.7-R2.1–7 | Leitores independentes de requisitos e arquitetura | Cinco fontes UTF-8 e [fronteira ratificada](plan.md#v090-ac14-7-threat-model) | Conferir cobertura, ameaças, erros, consumidores, migração e uso. Até dez linhas de achados por faixa, uma linha por achado, título curto e `line_end = line_start`. |
| T14.7-R2-RED · Desistência | R2.1 | Autor RED | SDD revisto e RED liberado | Alterar host e classe após reservar e combinar com mutação externa de inventário ou prova. Conferir erro original, ausência confirmada e zero `start`. Disputar CAS e preservar vencedor. |
| T14.7-R2-RED · Histórico | R2.2 e R2.7 | Autor RED | SDD revisto e RED liberado | Tornar progresso e cobranças futuras incoerentes. Conferir consulta histórica sem efeitos e recusa na decisão atual. Colidir ID, correlação e chave de execução no sufixo com terminal usado pela cadeia ou por `validCharges`. |
| T14.7-R2-RED · Vigência | R2.3 | Autor RED | SDD revisto e RED liberado | Em tentativa aberta com prova definitiva e sucessora registrada, exigir inconclusivo, zero gravação e zero início. |
| T14.7-R2-RED · Revisão | R2.4 e R2.6 | Autor RED | SDD revisto e RED liberado | Exercitar revisão divergente após ausência de correção e revisão viva obsoleta nas oito etapas antes do gerador, inclusive review e validate. Conferir barreiras, precedência do contador e demais vetos. |
| Histórico da candidata experimental · T14.7-R2-RED · Origem | R2.5 | Autor RED | SDD revisto e RED liberado | Cobrir E1 íntegro sem recibo, novas reservas com recibo no mesmo CAS, decisão D incoerente, alvo existente vetado por modo e workspace incompatível. Conferir independência histórica e veto vivo para nova reserva. |
| T14.7-R2-GREEN | AC14.7-R2.1–7 | Implementador GREEN | RED reconhecido pelo revisor independente | Implementação mínima e repetição do focal congelado, sem editar testes. |
| T14.7-R2-V | AC11–14.7 | Revisores independentes e coordenação | GREEN e candidata integrada | Revisar sobre `1f01fa7` e cumulativamente em AC11–14 com os originais locais `.factory/runs/v090-e-vigencia/base`, `.factory/runs/v090-e-origem/base` e a base atual. Executar regressões T14-V e conferir os 393 casos Ubuntu pela coordenação, consumidores, migração e guarda da CLI. |

Reunir as provas RED em `tests/routing-context.test.mjs`, com fixtures leves, `node:test`, falhas `ERR_ASSERTION` e sem skips. Meta de 20 s isolado, teto de 25 s por arquivo e 30 s por processo. [Critérios](spec.md#v090-ac14-7) · [Contrato](contracts/interface-contract.md#v090-ac14-7-contrato)

<a id="v090-t14-admissibilidade-provas"></a>

##### T14 · Provas de admissibilidade e identidade global

Escopo, contrato e fronteira ratificados pela coordenação após o teto de `v090-e-contexto`. A base `c18ae49` já foi exercitada segundo a atribuição. A escrita atual cobre o SDD. A execução aguarda leitura independente e liberação expressa da coordenação.

| Trabalho | Critério | Dono | Predecessor | Prova |
| --- | --- | --- | --- | --- |
| T14.8-SDD | AC14.8.1–3 | Leitores independentes de requisitos e arquitetura | Cinco fontes UTF-8 e [fronteira ratificada](plan.md#v090-t14-admissibilidade-threat-model) | Conferir a cobertura documental, os erros, consumidores, migração e uso. Até 10 linhas de achados por faixa, uma linha por achado, título curto e `line_end = line_start`. Coordenação libera RED. |
| T14.8-RED · Entrada | AC14.8.1 | Autor RED | SDD revisto e RED liberado | Em `tests/routing-entry.test.mjs`, cobrir SDD com ausência, contexto válido e árvore divergente, chamada comum reservada e retomada explícita obsoleta. Controlar retomada com árvore válida, sucessão e cobrança. Verificar a guarda comum nas oito etapas e ausência de efeitos nas recusas. |
| T14.8-RED · Parecer | AC14.8.2 | Autor RED | SDD revisto e RED liberado | Em `tests/execution-identity.test.mjs` e `tests/routing-entry.test.mjs`, invalidar a prova de cada eixo separadamente, com inventário intacto, na entrada comum e na retomada. Conferir diagnóstico sanitizado, zero envio e checkpoint intacto. Cobrir ausência de parecer, bloqueio, limite de rodada e protocolo inválido. Na expectativa anterior incompatível em `tests/execution-identity.test.mjs:546`, mudar somente o diagnóstico esperado, preservando as asserções de recusa. |
| T14.8-RED · Exclusividade | AC14.8.3 | Autor RED | SDD revisto e RED liberado | Em `tests/execution-identity.test.mjs` e `tests/routing-entry.test.mjs`, repetir a tupla no sufixo sem `routingKey` e exercitar a cadeia histórica e `validCharges`, inclusive cobrança de outra etapa. Controlar caixa, autoridade distinta e prova positiva AC13. |
| T14.8-GREEN | AC14.8.1–3 | Implementador GREEN | RED focal reconhecido por revisor independente | Corrigir guardas comuns e a fonte de exclusividade. Repetir os dois focais congelados sem editar testes. |
| T14.8-V | AC11–14 | Revisores e validador independentes. Coordenação executa regressões, Ubuntu e suíte agregada | GREEN focal e candidata integrada | Revisar o incremento e as interações com os sete casos anteriores de AC14.7-R2 pela base exercitada `c18ae49`, pelos originais locais de `v090-e-contexto/base` e pela base atual. Conferir consumidores, legado, migração e guarda da CLI. Revisão e validação consolidadas de E seguem após T15. |

Usar `node:test`, fixtures leves, RED por `ERR_ASSERTION` no processo pai, sem skips e com meta inferior a 20 s isolado. Preservar as regressões anteriores. [Critérios](spec.md#v090-t14-admissibilidade) · [Contrato](contracts/interface-contract.md#v090-t14-admissibilidade-contrato)

##### T14 · Rodada 2/2 de AC14.8 sobre `0bc06d6`

A coordenação aceitou três causas dos cinco P1 e ratificou o contrato e a fronteira da rodada. As provas anteriores ficam registradas acima. A execução desta rodada depende da leitura independente e da liberação expressa de RED pela coordenação.

| Trabalho | Critério | Dono | Predecessor | Prova |
| --- | --- | --- | --- | --- |
| T14.8-R2-SDD | AC14.8.2–3 | Leitores independentes de requisitos e arquitetura | Cinco fontes UTF-8 e [fronteira ratificada](plan.md#v090-t14-admissibilidade-threat-model) | Conferir cobertura das três causas, consumidores, erros, migração e guia. Até 10 linhas de achados por faixa, uma linha por achado, título curto e `line_end = line_start`. Coordenação decide a liberação de RED. |
| T14.8-R2-RED · Parecer final | AC14.8.2 | Autor RED | SDD revisto e RED liberado | Em `tests/routing-flow.test.mjs`, ajustar somente a expectativa obsoleta da linha 165 para `ROUTING_STALE`, mantendo as demais asserções e casos. Com inventário intacto, provar ausência de prova, refutação e conflito terminal AC13 do parecer final, nos dois eixos e nas entradas comum e `retryAbsent`. |
| T14.8-R2-RED · Parecer da releitura | AC14.8.2 | Autor RED | SDD revisto e RED liberado | Provar a perda da prova do parecer por falta de acesso que autorizou a única releitura legal, inclusive conflito terminal AC13 com `valid: false`. Cobrir os dois eixos e entradas. Nas duas provas de parecer, verificar erro sanitizado e zero gravação, consulta ao adaptador e envio. Controlar separadamente parecer ausente, resposta incompleta, vínculo ou histórico estrutural inválido, bloqueio, limite e protocolo inválido. |
| T14.8-R2-RED · Origem histórica | AC14.8.3 | Autor RED | SDD revisto e RED liberado | Em `tests/routing-consumption.test.mjs`, provar que uma tupla duplicada no sufixo sem `routingKey` invalida a prova consumida da origem de etapa anterior aprovada, sem reentrada ou cobrança. Verificar o alcance em SDD, RED, GREEN e integração e preservar os controles de cadeia e `validCharges`, caixa, autoridade e dados posteriores sem relação com a prova. Verificar recusa sem gravação, consulta ao adaptador ou envio. |
| T14.8-R2-GREEN | AC14.8.2–3 | Implementador GREEN | Três causas demonstradas em RED e prova revista independentemente | Correção mínima. Repetir os dois focais congelados. |
| T14.8-R2-V | AC14.8.2–3 e regressões AC11–14 | Revisores e validador independentes. Coordenação valida a integrada em Windows e Ubuntu | GREEN focal e candidata integrada | Repetir T14-V e os casos de entrada da candidata anterior. Revisar a correção e seu impacto em AC14.8 sobre `0bc06d6`, consultando também os originais em `v090-e-entradas/base` no snapshot local. Conferir legado, migração e guarda da CLI. Consolidar E em etapa separada após T15. |

Usar fixtures reais existentes para montar estados válidos leves nos dois focais. Exigir RED por `ERR_ASSERTION` no processo pai, sem skips ou falha de preparação, com meta de 20 s em execução isolada. [Critérios](spec.md#v090-t14-admissibilidade) · [Contrato](contracts/interface-contract.md#v090-t14-admissibilidade-contrato)

<a id="v090-t14-consumo-provas"></a>

##### T14 · Exclusividade no consumo histórico sobre `ba4f7fe`

A coordenação ratificou o delta único de AC14.8.3, o efeito em AC14.7-R2.7 e a fronteira de ameaças após o teto de `v090-e-consumo`. A decisão de escopo está fechada. A execução depende da revisão documental independente e da liberação expressa de RED pela coordenação.

| Trabalho | Critério | Dono | Predecessor | Prova |
| --- | --- | --- | --- | --- |
| T14-CONSUMO-SDD | AC14.8.3 e R2.7 | Leitores independentes de requisitos e arquitetura | Cinco documentos UTF-8 e [fronteira ratificada](plan.md#v090-t14-consumo-threat-model) | Conferir o delta documental, consumidores, erros, negativos, limites, migração e guia. Até 10 linhas de achados por faixa, uma linha por achado e título curto. Coordenação decide a liberação de RED. |
| T14-CONSUMO-RED | AC14.8.3 e R2.7 | Autor RED | SDD revisto e RED liberado | Preservar todos os controles e asserções de `tests/routing-context.test.mjs`, incluindo os dois RED de R2.7 em cobrança de outra etapa registrados em Windows e Ubuntu. Estender `tests/routing-consumption.test.mjs` com um caso por vínculo, `assignmentId` e `correlation`, duplicado isoladamente no sufixo sem `routingKey`, ao derivar revisão de etapa anterior aprovada sem cobrança. Conservar o caso da tupla, a resolução da ausência e revisão com identidade exclusiva, os controles de caixa, autoridade e fatos futuros alheios e as asserções de zero efeito. Executar os dois arquivos no focal. Exigir falha funcional por `ERR_ASSERTION` no processo pai, sem skips nem falha de preparação, com meta inferior a 20 s em execução isolada. |
| T14-CONSUMO-GREEN | AC14.8.3 e R2.7 | Implementador GREEN | RED focal demonstrado e revisto independentemente | Unificar a fonte em `correlatedProof` em `core/execution-identity.mjs:22`, preservar a seleção e as cobranças no prefixo e verificar a propagação nas chamadas reais de cadeia, cobrança de outra etapa e derivação da revisão. Repetir os dois focais congelados com correção mínima. |
| T14-CONSUMO-V | AC14.8.3, R2.7 e regressões AC11–14 | Revisores e validador independentes. Coordenação executa a validação integrada | GREEN focal e candidata integrada | Revisar o delta contra `ba4f7fe` e seu efeito em AC14.8.3 e R2.7, usando também os originais locais de `v090-e-consumo/base`. Rodar T14-V e regressões de entrada. Coordenação executa a validação completa em Windows e Ubuntu no escopo anterior sobre a integrada. Consolidação de E em etapa separada após T15. |

[Critérios](spec.md#v090-t14-admissibilidade) · [Contrato](contracts/interface-contract.md#v090-t14-admissibilidade-contrato)

<a id="v090-t15-provas"></a>

#### Fase E2b · T15 · Autorização e provas

A pendência histórica sobre o alcance da publicação em E/F está resolvida para T15 pelo contrato desta fatia. A coordenação ratificou as decisões da fatia e o [modelo de ameaças](plan.md#v090-t15-threat-model) na demanda `draft`. Sem decisão estrutural pendente na entrada. Esta atribuição autoriza exclusivamente a autoria das cinco fontes em UTF-8. Revisão independente, liberação de RED, alterações de código e testes, execução de provas e G-E seguem os predecessores. [Critérios](spec.md#v090-t15) · [Contrato](contracts/interface-contract.md#v090-t15-contrato)

| Trabalho | Critério | Dono | Predecessor | Prova proporcional |
| --- | --- | --- | --- | --- |
| T15-SDD | AC11.2–3, AC15.1–2 | Autor único do SDD | Demanda ratificada e base vigente | Conferir cinco fontes gravadas, links internos, exemplos, negativos, limites, ameaça, erros, consumidores e migração. |
| T15-R | AC11.2–3, AC15.1–2 | Leitores técnico e de requisitos independentes | T15-SDD | Conferir a mesma revisão e a suficiência das provas e ameaças. Achados de uma linha com título curto, até dez linhas por faixa. Entregar parecer à coordenação. |
| T15-L | AC11.2–3, AC15.1–2 | Coordenação | T15-R e resolução de impedimentos materiais | Conferir a fronteira ratificada e registrar liberação expressa de RED. |
| T15-RED fluxo (prova anterior) | AC11.2–3, AC15.1 | Autor RED | T15-L | `tests/routing-operation.test.mjs` usa CLI real em subprocesso e Paseo sintético sem rede. Provar os seis verbos sem contexto (cada variável ausente, inclusive em checkpoint antigo e coleta terminal), zero chamadas, D e atos locais, as oito atribuições, rejeição de destino extra, saída permitida e sanitização. Uma integração vertical atravessa preparação, RED/GREEN, integração, revisão parcial antes e após intenção, coleta pelo ID original, retomada explícita, validação e promoção. Cobrir execução paralela dos leitores, mudança de geração/revisão, fallback e limite, promoção prematura recusada, prova terminal refutada e marcador privado. Ajustar apenas o último teste de bloqueio temporário E1 em `tests/routing-revocation.test.mjs`, removendo a classe do ambiente do filho e conservando a prova de zero chamadas. |
| T15-RED projeção (prova anterior) | AC15.1–2 | Autor RED | T15-L | `tests/progress-projection.test.mjs` prova allowlist, confirmação antes de upsert, ausência de publicação em releitura e repetição idempotente mesmo com reabertura, corrida, destino fora, exceção síncrona e rejeição assíncrona. Para `opened`, injetar o destino em `openRun` antes de `begin` e passar a mesma instância a `begin`. Verificar zero ofertas antes de `begin`, uma única oferta `opened` para a geração inicial, depois de gravá-la e confirmá-la, e zero ofertas se a gravação ou confirmação falhar. Reabrir ou consultar o mesmo checkpoint sem republicar `opened`. Conferir preservação de decisão, retorno, checkpoint, contagem e envio. Nos dois arquivos RED, usar `node:test`, capturar resultados do subprocesso e exigir falha `ERR_ASSERTION` no pai, sem skips ou falhas de infraestrutura aceitas como prova. Meta de 20 s por arquivo em isolamento. |
| T15-RED abertura | AC11.2–3, AC15.1–2 | Autor RED | T15-L | Preservar integralmente os três arquivos RED de `v090-e-abertura`, salvo o acréscimo de um único teste independente ao final de `tests/routing-operation.test.mjs`. Usar subprocesso real com argumento excedente sintético em `summary` roteado e verificar saída 1, stderr com somente `ROUTING_REQUEST_INVALID` e quebra de linha, stdout vazio e zero chamadas ao adaptador. Exigir `ERR_ASSERTION` no pai, sem skips. Reproduzir as provas anteriores sem reescrevê-las. |
| T15-GREEN | AC11.2–3, AC15.1–2 | Implementador | RED reconhecido e autorização de GREEN | Implementar T15 completo, incluída a recusa de argumento excedente. Repetir as provas dos três arquivos RED, inclusive a prova nova. Registrar `core/routing-operation.mjs` e `core/progress-projection.mjs` explicitamente no manifesto, verificar pacote e preservar as provas C/D, E1, T13 e T14. |
| T15-G-E | AC11–15 | Revisores técnico e de requisitos, validador independente e coordenação | T15-GREEN e candidata integrada | Conferir cumulativamente T15 desde `v090-e-progresso/base` e `v090-e-abertura/base`, o delta sobre a base de E e regressões de T14, inclusive recuperação, cadeia, admissibilidade e consumo histórico de prova. A coordenação reúne suas provas de integração e pacote, a revisão de dois eixos e a validação consolidada da mesma candidata. Somente a coordenação decide G-E. |

**Impacto e pendências.** O operador passa a usar a CLI local para a operação autorizada e o consumidor externo pode integrar a projeção. Estado privado e histórico permanecem disponíveis. O RED anterior foi comprovado em `v090-e-abertura`. Pareceres desta revisão, liberação e prova RED adicional, GREEN, validação e G-E continuam pendentes. Os registros históricos abaixo conservam sua proveniência.

Na R2, a coordenação ratificou três P1 em AC11.3 e AC15.1 e a regressão AC07–10. As linhas anteriores registram a prova cumulativa, sem autorizar reescrita dos testes anteriores. P2 sobre retro e comando incompleto fica em registro separado da revisão e fora da execução desta rodada. A autoria atual entrega somente o SDD. Os donos seguintes aguardam os respectivos predecessores.

| Trabalho | Critério | Dono | Predecessor | Prova proporcional |
| --- | --- | --- | --- | --- |
| T15-R2-SDD | AC11.3, AC15.1, AC07–10 | Autor único do SDD | Demanda R2 e ameaça ratificadas | Conferir os cinco documentos em UTF-8, links, exemplos, contrato, consumidores, limites, migração e negativos. |
| T15-R2-R e liberação | AC11.3, AC15.1, AC07–10 | Leitores técnico e de requisitos independentes e coordenação | T15-R2-SDD, dois pareceres sobre a mesma revisão e resolução de impedimentos materiais antes da liberação | Conferir cobertura documental e fronteira antes de RED, sem exigir implementação. Achados com título curto, uma linha cada, até dez linhas por faixa. A coordenação decide a liberação expressa. |
| T15-R2-RED · visão final | AC11.3 | Autor RED | Liberação R2 | Em `tests/routing-final-view.test.mjs`, usar fixtures existentes de recuperação. Refutar concorrentemente o primeiro eixo durante o segundo e provar a classificação comum. Alterar o inventário durante a última tentativa, sem trocar o digest armazenado, e provar saída 1 com `ROUTING_STALE`, efeitos e erros preservados, correlações, vínculo de `submitted` e zero envio extra. Exercitar os dois campos `error` já ocupados, mantendo ambos e o diagnóstico de divergência. Manter uma única integração vertical do operador na prova cumulativa. |
| T15-R2-RED · estados | AC15.1 | Autor RED | Liberação R2 | No mesmo arquivo, afirmar `uncertain` para `intent` e `unknown` com reserva e prova invalidada. Afirmar `invalid` em `collect`, `summary` e painel para terminal com conflito definitivo, tanto sem prova como com prova invalidada. Conferir retorno da operação sem falso sucesso, ausência comprovada e leitura privada preservada. |
| T15-R2-RED · imports | AC07–10 | Autor RED | Liberação R2 | No mesmo arquivo, importar cada módulo de `core` em subprocesso novo e afirmar no pai o resultado de cada import, incluindo os três pontos de entrada documentados no log de `v090-e-operacao`. |
| T15-R2-GREEN | AC11.3, AC15.1, AC07–10 | Implementador | RED reconhecido e GREEN autorizado | Aplicar o delta mínimo. Repetir o arquivo focal e `tests/routing-cli.test.mjs`, `tests/routing-decision.test.mjs`, `tests/routing-operation.test.mjs`, `tests/routing-revocation.test.mjs`, `tests/progress-projection.test.mjs` e `tests/package.test.mjs` para verificar o pacote. Conferir gramática, reexport e manifesto. |
| T15-R2-G-E | T15 cumulativa e AC07–10 | Revisores, validador independente e coordenação | GREEN R2 e candidata integrada | Comparar com os originais de `.factory/runs/v090-e-progresso/base` e `.factory/runs/v090-e-abertura/base`, conferir regressões D e impacto acumulado de T15. A coordenação promove a validação consolidada de E e decide G-E. |

O RED R2 usa exclusivamente `tests/routing-final-view.test.mjs`, com `node:test`, sem skips, asserções no pai em todas as frentes e falha demonstrada por `ERR_ASSERTION`. Meta inferior a 20 s em isolamento. Os testes anteriores permanecem intactos.

##### Replanejamento após o teto de R2 · AC11.3

A coordenação ratificou o ponto de observação, a validação otimista e a [fronteira de ameaças](plan.md#v090-t15-threat-model) após os dois pareceres de `v090-e-projecao`. A decisão estrutural está fechada. A liberação de RED e as etapas de execução aguardam seus predecessores. As linhas R2 acima são histórico e provas cumulativas.

| Trabalho | Critério | Dono | Predecessores | Prova |
| --- | --- | --- | --- | --- |
| T15-Barreira-SDD | AC11.3 | Autor único do SDD | Demanda ratificada e dois pareceres locais | Conferir as cinco fontes UTF-8, o ponto comum, erros, efeitos, consumidores, migração e exemplos. |
| T15-Barreira-R | AC11.3 | Leitores independentes técnico e de requisitos | T15-Barreira-SDD | Julgar cobertura documental e a fronteira no mesmo conjunto de fontes. Até 10 linhas de achados por faixa, um achado por linha com título curto. |
| T15-Barreira-L | AC11.3 | Coordenação | Dois pareceres e resolução de impedimentos materiais | Conferir cobertura e ameaças ratificadas e liberar RED expressamente. |
| T15-Barreira-RED | AC11.3 | Autor RED | T15-Barreira-L | Escrever somente `tests/routing-barrier.test.mjs`. Usar `node:test`, asserções no pai e zero skips. Com os dois eixos já ativos, chamar `routingOperation` com um run real instrumentado na confirmação final para editar conteúdo inventariado dentro da confirmação, sem avançar a geração. Sincronizar pelo ponto instrumentado, sem relógio. Exigir saída 1 e `ROUTING_STALE`, ambos os envios e vínculos preservados e zero novos envios. Em R2 o caso deve falhar por falso sucesso com `ERR_ASSERTION` no pai. Cobrir confirmação falha com saída 1 e sem sucesso, avanço de geração somente após o ponto com inventário estável e controle positivo sem alteração. Preservar a única integração vertical existente. |
| T15-Barreira-GREEN | AC11.3 | Implementador | RED reconhecido e GREEN autorizado | Ajuste mínimo em `core/routing-operation.mjs`. Rodar o novo focal, `tests/routing-final-view.test.mjs`, `tests/routing-operation.test.mjs`, `tests/package.test.mjs` e outras regressões afetadas. Preservar os demais arquivos de teste. |
| T15-Barreira-V | AC11.3 e efeitos R2 | Revisores e validador independentes, coordenação | GREEN focal e candidata integrada | Rever o ponto protegido, ausência de confirmação recursiva, efeitos e erros de R2, incluindo diagnóstico com os dois campos ocupados, e as provas cumulativas. Em seguida, a coordenação consolida E e decide G-E. |

[Critérios](spec.md#v090-t15) · [Contrato](contracts/interface-contract.md#v090-t15-contrato) · [Guia](docs/cli.md#operacao-roteada)

<a id="v090-e-integracao-final-provas"></a>

#### E · Integração final R2 · AC11–15

A coordenação ratificou o incremento, a [fronteira de ameaças](plan.md#v090-e-coleta-r2-threat-model) e AC14.7 item 7. A autoria atual é documental. A execução depende da liberação expressa por fase.

| Trabalho | Critérios | Dono | Predecessor | Prova |
| --- | --- | --- | --- | --- |
| SDD e leitura | AC11–15 e AC07–10 | Autor documental e leitores independentes. Coordenação libera RED | Decisões R2 ratificadas | Conferir cinco documentos, ameaças, consumidores, formatos e migração na mesma revisão. |
| RED · Consumidores e pacote | AC11–12 e AC07–10 | Autor RED | Liberação RED | Migrar auxiliares e consumidores autorizados. Retirar `f.evidence()`, `f.writeEvidence()`, poderes experimentais e diagnóstico de versão. Preservar evidência de execução, gerações e versões dos envelopes. Afirmar ausência dos módulos no disco e manifesto antes dos imports, retirar `modeRejection` e conferir cadastro sem o campo aposentado. Preservar pacote e legado. Retirar o export de versão da decisão no último uso. Em operação e visão final, usar `defaultMode` e uma linha de workspace existente. |
| RED · Fluxo e recuperação | AC11–15 | Autor RED | Liberação RED | Em fluxo, excluir o modo configurado por `modeIds` exaustivo em todos os provedores envolvidos. Conferir decisão equivalente a D, zero envio no cenário inelegível, zero chamadas a `provider diagnostic` e recibos nas oito etapas elegíveis. Na retomada, excluir só o alvo original e exigir `ROUTING_STALE` com outro elegível. Provar veto pelo cadastro, capacidade e workspace, guardas de dados, reconfirmação de autoridade após sessão, revisão parcial, resposta perdida, retomada sem duplicação e idempotência do progresso. |
| RED · Releituras | AC14.7 item 7 e AC11.3 | Autor RED | Liberação RED | Em `routing-cli`, injetar `checkpointRecord` só na última leitura com integridade recalculada. Em `routing-final-view` ou `routing-operation`, usar dublê ou arquivo real apenas na releitura. Distinguir código autenticado de falha genérica e preservar diagnósticos próprios. Em cadeia e origem, separar formato inválido de falha semântica. Clones e sufixos usam decisão e recibo coerentes ou só os identificadores de exclusividade. |
| RED · Controles da coleta | AC13 e AC04 | Autor RED | Liberação RED | Usar código numérico diferente de zero no erro de modo da CLI em `execution-identity` (P2) e abertura válida em objeto sem `sender` em `routing-workspace-r2` (P3). Limitar a esses controles o delta nos dois arquivos. |
| GREEN e integração | AC11–15 e AC07–10 | Implementador e coordenação | RED reconhecido e GREEN autorizado | Corrigir só a propagação demonstrada em operação e diagnóstico. Após confirmar o último uso, remover os dois módulos e suas entradas no manifesto, e só `modeEvidenceRef` do cadastro fictício. Repetir a lista completa, conferir imports diretos em processos novos e resíduos operacionais. A coordenação confere B–E. |

Conferir antecipadamente o limite de tempo de `node --test` e o preparo. Rodar a lista autorizada completa. Exigir `ERR_ASSERTION` para as divergências-alvo, sem falhas de setup ou exceções soltas. Preservar as asserções, inclusive após mudanças de sequência da coleta.

**Rodada 2/2 de E · AC14.7 item 7.** A decisão está ratificada. A execução segue os predecessores abaixo e a [fronteira de ameaças R2](plan.md#v090-e-coleta-r2-threat-model).

| Trabalho | Critério | Dono | Predecessor | Prova |
| --- | --- | --- | --- | --- |
| RED | AC14.7 item 7 e AC11.3 | Autor RED | Revisão documental e liberação da coordenação | Em `routing-barrier`, cobrir erros de origem nos dois eixos e na operação simples, falha autenticada na última leitura ou confirmação, controle genérico e operação simples sem erro anterior. Conferir saída 1, `unconfirmed`, efeitos preservados, zero envio adicional e `ROUTING_STALE` concomitante se viável. Em `routing-cli`, usar código imitativo no controle genérico e exigir `ROUTING_STALE`. Em `routing-chain`, corrigir só o título da correlação duplicada no sufixo sem `routingKey`. Executar apenas os três focais com `node --test`, conferir os limites de tempo e registrar `red.revision_delta`. |
| GREEN e conferência integrada | AC14.7 item 7 e regressões B–E | Implementador GREEN, revisores e validador | RED reconhecido e GREEN autorizado | Corrigir apenas `core/routing-operation.mjs`, com testes congelados. Conferir cumulativamente o P1 e o delta da rodada 1 contra a base da integração e os testes integrados. Validar B–E em conjunto. Distribuição e guias seguem em F. Homologação e prova de segurança seguem em G. |

<a id="v090-t16-provas"></a>

#### Fase F · T16 · Autorização e provas

A coordenação aprovou E em `8a2dfa4` e fechou escopo, contrato e [ameaças](plan.md#v090-t16-threat-model) para T16. A atribuição `draft` autoriza só as cinco fontes. Revisão, liberação de RED, alteração do pacote e provas continuam pendentes.

| Trabalho | Critérios | Dono | Predecessor | Prova |
| --- | --- | --- | --- | --- |
| T16-SDD | AC16.1–4 | Autor documental único | G-E e decisões ratificadas | Cinco fontes UTF-8, com critérios, ameaça, fluxos, consumidores, erros e retorno coerentes. |
| T16-R | AC16.1–4 | Leitores independentes de requisitos e arquitetura. Coordenação libera RED | T16-SDD | Julgar cobertura documental e fronteira de ameaças na mesma revisão. Até 10 linhas por faixa, uma linha por achado e título curto. |
| T16-RED | AC16.1–4 | Autor RED | T16-R e liberação explícita da coordenação | Somente `tests/package-routing.test.mjs`. Confirmar ausência dos itens exigidos via manifesto e checar existência antes de ler. Exigir `ERR_ASSERTION` no pai, sem falha de preparação. Aplicar a prova abaixo. |
| T16-GREEN | AC16.1–4 | Implementador | RED reconhecido | Acrescentar apenas as três entradas em `package.json#files` e gravar os três JSON. Repetir o focal e as regressões de pacote, carregamento de adaptador e instalação em fixtures, sem rede. |
| T16-V | AC16.1–4 | Revisores e validador independentes | GREEN e candidata integrada | Conferir delta, exemplos, legado e prova local na mesma candidata. |
| G-F | AC16–17 | Coordenação | T16-V e T17 concluído | Ensaiar distribuição, instalação, atualização e retorno isolados em Windows e Ubuntu, preservando estado e alterações locais. |

Usar `packageFiles(root)` para inventariar a distribuição e conferir inclusão explícita da política, da CLI e dos módulos existentes, dos três exemplos e do legado. Depois de afirmar a presença dos arquivos, validar cadastro, política e plano pelo `begin` real, validar a consulta pelo leitor existente e verificar a coerência entre RED, a classe de dados e o destino fictício. Executar os quatro comandos em subprocessos, sem mocks de `begin`. Reusar o padrão de cópia sem módulo Paseo de `tests/adapter-contract.test.mjs`, com isolamento sem rede e ambiente sintético. Conferir saídas e efeitos do [contrato](contracts/interface-contract.md#v090-t16-contrato), recusas de entrada e compatibilidade do plano legado. Meta de menos de 20 s no focal isolado. Em GREEN, rodar também `tests/package.test.mjs`, `tests/install.test.mjs` e a regressão de carregamento disponível, hoje em `tests/adapter-contract.test.mjs`. [Critérios](spec.md#v090-t16) · [Uso](README.md#ensaio-roteado)

<a id="v090-t17-provas"></a>

#### Fase F · T17 · Roteiro vigente após G-E

T16 está implementada e aprovada quanto aos módulos, exemplos e manifesto na integração B–E. Reusar suas provas. O roteiro abaixo prevalece para F. A sequência de T16 acima registra o histórico.

| Trabalho | Critérios | Dono | Predecessor | Prova |
| --- | --- | --- | --- | --- |
| F-SDD | AC16–17 | Autor documental único | G-E e escopo ratificado | Cinco documentos coerentes, incluindo o guia em português. |
| Liberação de RED | AC16–17 | Leitores independentes e coordenação | F-SDD | Leitores conferem o incremento e as ameaças ratificadas. A decisão de liberar RED é da coordenação. |
| RED de distribuição | AC16–17 e regressão AC14.7.7 | Autor RED | Liberação expressa | Em `tests/package-routing.test.mjs`, usar os arquivos reais do manifesto e afirmar presença antes de ler. Verificar funcionalmente que os roteiros vigentes de CLI, arquitetura e instalação dispensam `mode-evidence.json` e que CLI e resumo em inglês identificam `modeVerification`, `unverified`, cadastro e contrato corretos. Preservar menções históricas e provas anteriores. Importar o pacote no dublê local e verificar escolha autorizada com título sem inferência, modo alternativo inconclusivo com marcador e recusa `MODE_INCOMPATIBLE` por lista exaustiva, sem efeitos. Em `tests/routing-barrier.test.mjs`, acrescentar apenas `assert.equal(result.diagnostic, undefined)` ao caso autenticado com `ROUTING_CHECKPOINT_INVALID` nos dois campos `error`. Rodar os dois focais com `node --test`, até 25 s por arquivo e sem rede. Aceitar como RED somente falhas funcionais `ERR_ASSERTION` e seus testes pais. |
| GREEN dos guias | AC17.1–3 | Autor dos guias auxiliares | RED reconhecido | Alinhar `README.en.md`, CLI, arquitetura, instalação e recuperação. Catálogo e tutorial Paseo só se pertinentes e autorizados. Editar somente guias auxiliares listados em sources. Repetir os focais. Preservar testes, documentos congelados, produto, manifesto, versão, lockfile e scripts. |
| Provas de pacote | AC16–17 | Coordenação | GREEN e candidata integrada | Ensaiar distribuição, instalação, atualização, retorno e regressões em cópias temporárias no Windows e no Ubuntu. Conferir versão, manifesto, links, histórico, legado e personalizações. Guardar evidências fora do pacote. |
| G-F | AC16–17 | Revisores e validador independentes, com decisão da coordenação | Provas de pacote | Conferir o delta integral desde G-E e os registros dos dois sistemas na mesma revisão, sem repetir instalações externas. G recebe piloto e quality delivery final. |

[Modelo de ameaças](plan.md#v090-t17-plano) · [Critérios](spec.md#v090-t17) · [Contrato](contracts/interface-contract.md#v090-t17-contrato)

<a id="v090-g-r2-tarefa"></a>

#### Fase G · Tarefa corretiva da rodada 2 de homologação

A emenda R2 e o escopo da correção estão ratificados. A autoria SDD cobre somente os cinco documentos da atribuição. A liberação de RED, o reconhecimento das provas e a homologação permanecem decisões da coordenação com os pareceres independentes cabíveis.

| Trabalho | Critérios | Dono | Predecessor | Prova proporcional |
| --- | --- | --- | --- | --- |
| Consolidar e conferir SDD | AC01–02, AC04, AC06, AC13, AC17 | Autor documental único | Emenda R2 e pareceres cumulativos | Conferir os cinco arquivos em UTF-8 sem BOM, critérios, ameaças, consumidores, erros, migração, exemplos e links locais pertinentes. |
| Revisar o incremento e liberar RED | AC02 e quatro achados | Leitores independentes de requisitos e arquitetura, coordenação decide | SDD consolidado e fronteira ratificada | Conferir a mesma revisão documental e o [modelo de ameaças](plan.md#v090-g-r2-plano) antes da liberação expressa. |
| RED · Coleta legada | AC04 | Autor RED | RED liberado | Em `tests/adapter-contract.test.mjs`, corrigir a expectativa de `closed` legado, exigir `unknown`, reserva, zero consumo e zero reenvio com `Archived: true` e cauda plausível. Preservar rejeição de revisão inválida usando término legítimo `idle`. Em `tests/archived-session.test.mjs`, exercitar diretamente a cauda legada com final válido. Preservar negativas e provas roteadas anteriores. |
| RED · Preferência pessoal | AC06 | Autor RED | RED liberado | Em `tests/routing-config.test.mjs`, provar correspondência exata entre raízes canônicas Windows distintas apenas em caixa e ausência de resolução de chaves. Usar dublê local em memória se necessário, sem mudar o SO. Preservar a guarda de duplicidade pela mesma identidade. |
| RED · Confirmação inicial | AC13 | Autor RED | RED liberado | Em `tests/execution-identity.test.mjs`, usar retorno de `start` com grafia Windows distinta para a mesma raiz existente. Exigir confirmação, ID gravado e envio único. Preservar a negativa e a reserva para raiz divergente. |
| Reentrada G · RED e GREEN com o quinto focal | AC04, AC06, AC13 e rastreio de AC17 | Autor RED, revisor RED independente e implementador GREEN | SDD revisto e liberação expressa de RED. GREEN depende de RED reconhecido | Em `tests/routing-workspace-r2.test.mjs:176`, alterar somente a expectativa da chamada simples para `unknown`. No mesmo cenário, com `Archived` verdadeiro ou falso, `inspect(ID)` sempre mantém `closed` em `unknown` e `inspect(ID, raiz comprovada)` mantém `completed` com histórico integral comprovado e as demais guardas da rota R2. Preservar a asserção roteada e todos os demais bytes do teste. Nesta reentrada, acrescentar esse arquivo aos quatro focais das linhas abaixo, executar os cinco juntos com `node --test` e exigir as cinco falhas funcionais esperadas por `ERR_ASSERTION` para reconhecer RED. Repetir os mesmos cinco focais antes e depois de GREEN, com testes e SDD congelados, e exigir aprovação dos cinco após a correção. |
| Reconhecer RED | AC04, AC06, AC13 e rastreio de AC17 | Revisor RED independente e coordenação | Provas nos quatro arquivos focais | Executar `node --test tests/adapter-contract.test.mjs tests/archived-session.test.mjs tests/execution-identity.test.mjs tests/routing-config.test.mjs`. Exigir falhas funcionais por `ERR_ASSERTION` nos casos corretivos. Relatar `red.revision_delta` por critério. AC17 é correção documental em GREEN, sem teste novo. Congelar testes e SDD. |
| GREEN · Corrigir e validar localmente | AC04, AC06, AC13, AC17 | Implementador GREEN | RED reconhecido | Alterar somente `adapters/paseo.mjs`, `core/routing-config.mjs`, `core/routing-dispatch.mjs` e `docs/catalogo.md`, respectivamente quanto à coleta legada, identidade de `projects`, confirmação inicial e orientação de teste e delta. Repetir os mesmos quatro focais antes e depois. Preservar os demais estados, guardas e toda a cobertura roteada R2. |
| Ler e validar a correção | AC04, AC06, AC13, AC17 | Revisores e validador independentes, coordenação decide | GREEN local | Conferir delta autorizado, provas focais, consumidores, compatibilidade e quatro achados no incremento. |
| Consolidar G | AC16, AC18–19 | Coordenação | Incremento revisto e validado | Preservar registros do piloto e provas anteriores. Consolidar pacote, piloto, segurança e controles de entrega da candidata final identificada. Nenhuma operação externa é repetida nesta correção. |

[Critérios](spec.md#v090-g-r2-criterios) · [Contrato](contracts/interface-contract.md#v090) · [Guia vigente](README.md#uso-vigente)

<a id="v090-decisoes"></a>

### Decisões pendentes e autorização

| Quando | Decisão e dono | Consequência se pendente |
| --- | --- | --- |
| Antes de B | Coordenação confere a revisão documental e autoriza RED após os dois pareceres. | A conclusão do draft entrega os documentos para revisão. B aguarda a autorização. |
| Antes do piloto | Coordenação e responsável pelos dados confirmam ambiente, dados, destinos, modos e teto. | Ensaio real e homologação aguardam as autorizações. |
| Segurança e publicação | Coordenação confirma via autorizada para avaliação do lockfile e atesta, com validador independente, os aceites na mesma candidata. | Prova insuficiente impede G-G e publicação. |

Saída esperada de A na rota legada: `sources` contém exclusivamente `spec.md`, `plan.md`, `tasks.md`, `contracts/interface-contract.md` e `README.md`, nessa ordem. `assignment` e `revision` são os da atribuição, `status` indica sua cobertura e `evidence` é uma string objetiva. A autora ou o autor do draft não aprova G-A. [Preparação estrutural vigente](contracts/interface-contract.md#8-preparação-estrutural-e-passagem-para-entrega)

<a id="guias-permanentes-provas"></a>

## Guias permanentes · Trabalho, donos e provas

**Backlog.** Entrega documental sequencial, com uma única sequência RED/GREEN. A preparação escreve somente nos cinco documentos do SDD, por um autor único. Leitores independentes de requisitos e arquitetura conferem a mesma revisão sem editar. [Critérios](spec.md#guias-permanentes) · [Plano](plan.md#guias-permanentes-plano) · [Contrato](contracts/interface-contract.md#guias-permanentes-contrato)

| Tarefa | Critérios | Dono | Predecessores | Prova e aceite |
| --- | --- | --- | --- | --- |
| T01 · Preparar | AC09–AC11 | Autor SDD, único escritor. Leitores de requisitos e arquitetura independentes. A coordenação decide. | — | Capturar a base uma vez. Conferir inventário de links (16 âncoras, 28 referências), demonstração, riscos, instalações, cobertura e vetores v1 do roteamento. Cinco documentos em UTF-8 sem BOM e matriz de ações PT/EN aprovadas. As âncoras canônicas novas citadas pelo SDD constam como destinos planejados da tabela. Tarefa normativa: evidência semântica, sem teste unitário. |
| T02 · RED | AC09–AC11 | Autor RED e revisor RED independente | T01 e liberação expressa da coordenação | Ampliar `tests/documentation.test.mjs` com casos novos em `node:test` e `node:assert/strict`, sem alterar os casos existentes, para demonstrar uma falha real no percurso instalado, como a ausência de um destino comum de recuperação. A falha é `ERR_ASSERTION` sobre comportamento observável da documentação instalada ausente nos READMEs reais, nunca grafia de título ou erro de importação. Preservar a demonstração offline. Os demais testes não são editados. |
| T03 · GREEN | AC09–AC11 | Implementador GREEN | T02 reconhecido | Atualizar os READMEs, `docs/cli.md`, `docs/installation.md`, `docs/arquitetura.md` e `docs/recovery.md` no escopo aprovado. Criar as seções canônicas e as âncoras novas que o SDD cita, manter as 16 âncoras antigas, resolver as três referências dos guias e manter as demais. Não alterar o manifesto nem a versão. Todos os testes e os cinco documentos do SDD ficam congelados. Todos os casos focais aprovados, sem omissões. |
| T04 · Revisar | AC09–AC11 | Revisores independentes de requisitos e técnico | T03 | Conferir comandos, destinos, equivalência semântica PT/EN e usos históricos legítimos, inclusive as 16 âncoras, as 28 referências e a resolução de cada âncora nova citada pelo SDD. |
| T05 · Validar | AC09–AC11 | Validador independente e coordenação | T04 | Verificar pacote, instalação e regressão na mesma revisão. Registrar a aprovação e a base da demanda seguinte. Os guias explicam só o comportamento disponível. |

**Matriz de provas.** As suítes sem caminho são `tests/<nome>.test.mjs` existentes. Somente `documentation` é a prova focal: T02 a amplia sem alterar os casos existentes. As demais (`package`, `package-routing`, `install` e outras) são apenas regressão, sem edição. No GREEN, todas ficam congeladas.

| Aceite | Tarefas | Suítes e evidência |
| --- | --- | --- |
| AC09 | T02–T05 | `documentation`: demonstração instalada offline e leitura semântica PT/EN. Rejeitar instrução de transição em trecho de uso atual. |
| AC10 | T01–T05 | `package`, `package-routing` e `install`: inventário 16/28, links no repositório e no conteúdo distribuído, entradas e comandos resolvidos. Os IDs `v090-routing-schema`, `v090-routing-decision` e `v090-t17-contrato` do contrato permanecem. |
| AC11 | T02–T05 | `package-routing` e revisão humana das ações de iniciar, simular, interpretar bloqueio, retomar e aprovar uma issue, nos dois idiomas, para as ações que a distribuição oferece. |

**Decisão pendente e execução autorizada.**

| Item | Estado | Dono |
| --- | --- | --- |
| Escrita dos cinco documentos do SDD pelo autor único | Execução autorizada, só nesses caminhos | Autor SDD |
| Leituras independentes, sem edição | Execução autorizada | Leitores de requisitos e arquitetura |
| Liberação de RED | Decisão pendente, após as duas leituras da mesma revisão | Coordenação |
| RED, GREEN, revisão e validação | Dependem da liberação de RED e de cada predecessor | Papéis da tabela |
| Git, PR, publicação, instalação em produção, rede e mudança de versão | Fora desta autorização | Coordenação e responsável pelo produto |

**Fechamento.** Registrar testes e omissões por sistema, rastreabilidade, coerência SDD e os dez controles aplicáveis da política comum, com justificativa para os inaplicáveis. Zero P0/P1 abertos. O validador é distinto da autoria. Cancelamento, tempo esgotado, caminho quebrado e erro de ambiente não demonstram a falha funcional do RED. Não editar as provas para acomodar a candidata.

<a id="preferencia-por-atribuicao-provas"></a>

## Preferência por atribuição · Trabalho, donos e provas

**Backlog.** Entrega local de risco alto, com rota completa e uma única sequência RED/GREEN. A base é a aprovação dos guias permanentes, conferida pelo digest antes de começar. A preparação escreve somente nos cinco documentos do SDD, por um autor único. Leitores independentes de requisitos e arquitetura conferem a mesma revisão sem editar. O [modelo de ameaças](plan.md#preferencia-por-atribuicao-ameacas) é ratificado antes do RED. [Critérios](spec.md#preferencia-por-atribuicao) · [Plano](plan.md#preferencia-por-atribuicao-plano) · [Contrato](contracts/interface-contract.md#preferencia-por-atribuicao-contrato)

| Tarefa | Critérios | Dono | Predecessores | Prova e aceite |
| --- | --- | --- | --- | --- |
| T06 · Preparar | AC01–AC08, AC12, AC13 | Autor SDD, único escritor. Leitores de requisitos e arquitetura independentes. A coordenação decide. | Aprovação dos guias permanentes | Conferir a base, os consumidores estritos, a precedência, os formatos, os vetores v1 e o procedimento de retorno. Registrar o modelo de ameaças, os destinos das novidades e o README em português com links só para destinos existentes. Cinco documentos em UTF-8 sem BOM. Tarefa normativa: evidência semântica e verificação estática, sem suíte. |
| T07 · RED | AC01–AC08 | Autor RED e revisor RED independente | T06, leituras independentes e liberação expressa da coordenação | Criar `tests/routing-assignment.test.mjs` com `node:test` e `node:assert/strict`, conforme o desenho abaixo. A falha é `ERR_ASSERTION` sobre comportamento observável. Além dele, só `tests/package-routing.test.mjs` é editado, no limite fixado na matriz de provas. |
| T08 · GREEN, leitores | AC01, AC04, AC08 | Implementador GREEN | T07 reconhecido | Validar o campo no cadastro e os aliases. Implementar a leitura e a validação de v1 e v2 e a verificação histórica com o mapa congelado. Provar a leitura dos vetores v1 e v2 antes de habilitar o escritor. |
| T09 · GREEN, conclusão | AC02, AC03, AC05–AC08 | Mesmo implementador, na mesma atribuição | T08 | Habilitar o escritor v2 sob mapa válido, integrar a cadeia compartilhada, o diagnóstico, o despacho e o recibo. Entregar os destinos do [mapa de novidades](contracts/interface-contract.md#preferencia-por-atribuicao-destinos), alinhar o README em inglês e os exemplos ao README em português e incluir o exemplo em `package.json#files`. Os cinco documentos do SDD e todos os testes ficam congelados. Todos os casos focais aprovados, sem omissões. |
| T10 · Revisar | AC01–AC08 | Revisores independentes de requisitos e técnico | T09 | Confrontar decisão ao vivo e histórico, filtros, explicação, veto, integridade da reserva, legados, exemplo de oito chaves, consumidores e links novos. Avaliar a compatibilidade dos consumidores externos estritos do diagnóstico. |
| T11 · Validar | AC01–AC08, AC12, AC13 | Validador independente e coordenação | T10 | Conferir as provas da coordenação, coexistência, retorno e regressão na mesma revisão. Não ativar v2 para operadores antes das provas em Windows e Ubuntu. Registrar a aprovação e a base da demanda seguinte. |

<a id="preferencia-por-atribuicao-red"></a>

**Desenho do RED.** Arquivo principal `tests/routing-assignment.test.mjs`, sem dependências além de `node:test` e `node:assert/strict`. `tests/package-routing.test.mjs` recebe somente os ajustes descritos na matriz de provas.

- Usar APIs públicas já exportadas por módulos reais, como `validateRegistry` de `core/routing-schema.mjs`, `preferenceChain` de `core/routing-policy.mjs`, `decideRouting` e `validArchivedReceipt` de `core/routing-decision.mjs` e `validateRoutingCheckpoint` de `core/routing-config.mjs`. Não importar estaticamente uma exportação inexistente. Um erro de importação, de sintaxe ou de ambiente não é evidência de RED.
- Fixtures sintéticas pequenas em memória, com destinos fictícios, catálogo dublê e relógio controlado. Sem Git, rede, npm, instalação, cadastro real ou subprocessos numerosos. Quando um caso precisar do cadastro em disco, usar perfil temporário descartável com um único subprocesso ou chamada direta.
- Pelo menos uma incompatibilidade com a base atual falha por `ERR_ASSERTION`, como o cadastro com `preferByAssignment` válido recusado pela validação atual ou a cadeia sem a origem `personalAssignment`.
- Meta muito abaixo de 25 s por arquivo no Windows. Se a suíte se aproximar do limite, reduzir as fixtures antes da aprovação, sem enfraquecer casos nem estender prazos.

**Casos e cobertura.** Preservar a cobertura dos módulos alterados, inclusive o histórico adulterado e todos os ramos novos relevantes.

| Grupo | Casos mínimos |
| --- | --- |
| Compatibilidade v1 | Cadastro sem mapa gera snapshot, digest, decisão e diagnóstico idênticos aos vetores congelados da base. Plano com `options` abre sem cadastro. |
| Forma | Mapa parcial válido, oito chaves, mesma referência em duas chaves e alias resolvido. Recusas: nove membros, mapa vazio, chave com outra caixa, duplicata escapada, valor vazio, número, lista, `null`, alias cíclico, referência inexistente e campo no plano, no alvo, em `projects` e nos padrões. Zero checkpoint e zero consulta em cada recusa. |
| Cadeia e escolha | Mudança isolada em `review-requirements`. `RED` e `GREEN` divergentes nos dois sentidos. As oito escolhas normais e as oito de alto risco dos cenários. Conflitos com a demanda e a raiz. Preferido inelegível por modo, esforço, modelo ausente, custo e piso. Falha isolada, falha global, empate e `exact` sem solução. |
| Paridade | Mesma escolha e motivo em simulação, explicação e decisão de despacho sob a mesma oferta. Contagem de consultas igual à de v1. Simulação sem escrita. |
| Persistência | Snapshot v2 com mapa e marcador `null`. Recusas: mapa em v1, v2 sem mapa, chave estranha, valor fora de `policy.targets`, campo extra, origem trocada, decisão v2 com quatro posições, v1 com cinco e escolha não reproduzida com digest recomputado. Recibo v2 aceito na releitura e após edição do cadastro. |
| Autorização | Veto ao vivo por redução material com o mapa apontando outro destino. Preferência que não reintroduz destino descartado. Primeira intenção preservada após falha de início ou reaparecimento do preferido. |

**Matriz de provas.** As provas focais, no RED e no GREEN, são `routing-assignment` e `package-routing`. Em `tests/package-routing.test.mjs`, a T07 altera somente o necessário para: incluir `examples/cadastro-por-atribuicao.json` na lista exata de exemplos JSON distribuídos, afirmando sua presença no manifesto e em disco antes de lê-lo; e, na cópia empacotada, abrir com esse exemplo um novo run no perfil sintético descartável e verificar que o diagnóstico simulado usa o envelope `version: 2` do [contrato](contracts/interface-contract.md#preferencia-por-atribuicao-diagnostico). Reaproveitar as fixtures existentes e manter inalteradas as demais asserções e a margem de tempo. As demais suítes de `tests/` são regressão, executadas pela coordenação, sem edição. No GREEN, as duas provas focais ficam congeladas.

| Aceite | Tarefas | Suítes e evidência |
| --- | --- | --- |
| AC01 | T06–T11 | `routing-assignment` e regressão `routing-snapshot`, `routing-entry`, `routing-consumption`. v1 igual à base para a mesma entrada estabilizada. |
| AC02 | T07, T09 | `routing-assignment` e regressão `routing-decision`, `routing-cli`. Uma única escolha alterada em oito. |
| AC03 | T06–T10 | `routing-assignment` e regressão `routing-config`, `routing-decision`. Matriz completa, raiz pessoal, conflitos, alto risco e ausência de preço. |
| AC04 | T07, T08 | `routing-assignment` e regressão `routing-entry`, `routing-config`, `routing-boundaries`. Recusas sem efeito. |
| AC05 | T07–T10 | `routing-assignment` e regressão `routing-catalog-variants`, `routing-decision`. |
| AC06 | T07–T11 | `routing-assignment` e regressão `routing-revocation`, `routing-context`, `routing-identity-race`, `scheduler`. |
| AC07 | T07, T09–T11 | `routing-assignment`, `package-routing` para o diagnóstico simulado v2 na cópia empacotada, e regressão `routing-diagnostics`, `routing-cli`, `routing-flow`. |
| AC08 | T07–T11 | `routing-assignment`, `package-routing` para o exemplo distribuído que abre run com snapshot v2, e regressão `routing-chain`, `routing-recovery-flow`, `routing-barrier`, `routing-snapshot`. |
| AC12 | T11 | Provas da coordenação em Windows e Ubuntu: `install`, `package`, `routing-snapshot`, coexistência e retorno com versões e hashes. |
| AC13 | T06, T10, T11 | Pareceres, contexto independente, hashes, controles de qualidade e decisão do responsável. |

**Orientações para o GREEN.** Implementar e provar os leitores v1 e v2 antes de habilitar o escritor. Não alterar cadastros instalados, caminhos ignorados nem a versão. Em `docs/installation.md`, a orientação de confirmar a conexão autorizada e o workspace antes de enviar passa a apontar para `docs/cli.md#primeiro-envio`. As referências à simulação continuam em `docs/cli.md#simular-e-configurar-o-envio`. Preservar as âncoras dos guias permanentes, inclusive `README.md#uso-vigente`, e os 16 atalhos de compatibilidade.

**Decisão pendente e execução autorizada.**

| Item | Estado | Dono |
| --- | --- | --- |
| Escrita dos cinco documentos do SDD pelo autor único | Execução autorizada, só nesses caminhos | Autor SDD |
| Leituras independentes, sem edição | Execução autorizada | Leitores de requisitos e arquitetura |
| Ratificação do modelo de ameaças e liberação de RED | Decisão pendente, após as duas leituras da mesma revisão | Coordenação |
| RED, GREEN, revisão e validação | Dependem da liberação de RED e de cada predecessor | Papéis da tabela |
| Ativação do mapa no cadastro real do operador | Decisão pendente, após T11 e as provas de retorno nos dois sistemas | Operador |
| Git, PR, publicação, instalação em produção, rede, regressão integral e mudança de versão | Fora desta autorização | Coordenação e responsável pelo produto |

**Fechamento.** Registrar testes e omissões por sistema, rastreabilidade, coerência SDD e os dez controles aplicáveis da política comum, com justificativa para os inaplicáveis. Zero P0/P1 e zero vulnerabilidade alta ou crítica abertos. O validador é distinto da autoria. Cancelamento, tempo esgotado, caminho quebrado e erro de ambiente não demonstram a falha funcional do RED. Não editar as provas para acomodar a implementação.

<a id="recomendacoes-da-retrospectiva-provas"></a>

## Recomendações da retrospectiva · Trabalho, donos e provas

**Backlog.** Entrega local de risco alto, com rota completa e uma única sequência RED/GREEN. A base é a aprovação da preferência por atribuição, conferida pelo digest antes de começar. A preparação escreve somente nos cinco documentos do SDD, por um autor único. Leitores independentes de requisitos e arquitetura conferem a mesma revisão sem editar. O [modelo de ameaças](plan.md#recomendacoes-da-retrospectiva-ameacas) é ratificado antes do RED. [Critérios](spec.md#recomendacoes-da-retrospectiva) · [Plano](plan.md#recomendacoes-da-retrospectiva-plano) · [Contrato](contracts/interface-contract.md#recomendacoes-da-retrospectiva-contrato)

| Tarefa | Critérios | Dono | Predecessores | Prova e aceite |
| --- | --- | --- | --- | --- |
| T12 · Preparar | AC14–AC23 | Autor SDD, único escritor. Leitores de requisitos e arquitetura independentes. A coordenação decide. | Aprovação da preferência por atribuição | Fixar AC23 no contrato do validador compartilhado e da biblioteca portátil, as interfaces dos dublês, os pontos de entrada puros `parseRetroIssuesArgs` e `operatorChannel` e o adaptador `createGitHubIssues` com `fetch` injetável só pela API interna, a política de origem, o canal do operador, o registro privado e o modelo de ameaças. README em português com links só para destinos existentes. Cinco documentos em UTF-8 sem BOM. Tarefa normativa: evidência semântica e verificação estática, sem suíte. |
| T13 · RED | AC14–AC23 e AC04 da preferência | Autor RED e revisor RED independente | T12, leituras independentes e liberação expressa da coordenação | Editar `scripts/retro.test.mjs` e `tests/routing-assignment.test.mjs` e criar `tests/retro-issues.test.mjs`, conforme o desenho abaixo. Nenhum outro teste é editado. As três provas focais rodam juntas e falham só por `ERR_ASSERTION` sobre resultado observável. |
| T14 · GREEN, escopo e preparo | AC14, AC15, AC17, AC19, AC21, AC23 | Implementador GREEN | T13 reconhecido | Verificação de escopo no validador compartilhado, `parseRetroIssuesArgs`, `currentRetro` com a reprodução de `delivery_proof.target`, `deliveryTarget` na triagem do Ship, `resolveProject`, registro privado com `list`, `issuePreview`, `prepare` e `status`, com o registro consultado antes da retrospectiva atual. Alinhar `retro/SKILL.md` e `retro/references/protocol.md`. |
| T15 · GREEN, publicação e integração | AC16, AC18–AC22 e AC04 da preferência | Mesmo implementador, na mesma atribuição | T14 | `publish` com o registro do operador consultado primeiro, canal real por `operatorChannel` com fatos coletados, adaptador `createGitHubIssues`, reserva, confirmação e reconciliação no destino congelado, CLI `retro-issues`, pontos de encerramento dos dois donos, obtenção do vínculo da entrega em `ship/SKILL.md` e `ship/references/integrated-delivery.md`, guias do [mapa de destinos](contracts/interface-contract.md#recomendacoes-da-retrospectiva-destinos) e `package.json#files`. Corrigir o AC04 da preferência em `core/routing-config.mjs`. SDD e testes congelados. Todos os casos focais aprovados, sem omissões. |
| T16 · Revisar | AC14–AC23 | Revisores independentes de requisitos e técnico | T15 | Pertinência por evidência de produto, inclusive com a Fábrica como produto. Entrega inalterada, segurança, destino, credencial, label, resposta perdida, caso pós-mudança, separação entre Alfa e Beta inclusive pelo Ship, diferenças entre rota local e Git e a correção do AC04. |
| T17 · Validar | AC14–AC23 | Validador independente e coordenação | T16 | Conferir as provas da coordenação na mesma revisão: regressão integral Node e Vitest, pacote, cobertura e retorno em Windows e Ubuntu. Inclui a [prova complementar](#recomendacoes-da-retrospectiva-isolamento-provas) T17a–T17d. |
| T18 · Integrar a versão | AC22, AC13 da preferência e os critérios das três demandas | Coordenação, revisores e validador da versão | T17 | Conferir o delta total com os dois eixos e validação independente, inclusive o fechamento do AC04 da preferência na mesma rodada de provas. Reutilizar provas equivalentes de T17. Git, CI, PR e merge de versão dependem de autorização própria. |

<a id="recomendacoes-da-retrospectiva-red"></a>

**Desenho do RED.** Três provas focais conjuntas, somente com `node:test`, `node:assert/strict` e módulos nativos, em `scripts/retro.test.mjs`, `tests/retro-issues.test.mjs` e `tests/routing-assignment.test.mjs`. O comando da etapa é `node --test --test-timeout=25000 scripts/retro.test.mjs tests/retro-issues.test.mjs tests/routing-assignment.test.mjs`.

- **Sem erro de importação como evidência.** Módulos ou exportações ainda inexistentes são obtidos por importação dinâmica protegida ou por importação de namespace de módulo existente, como `import * as coreRetro from '../core/retro.mjs'`. A ausência resulta em asserção falha sobre o resultado esperado, nunca em erro de carga, sintaxe ou ambiente. Saída não zero isolada não comprova a causa.
- **Caixa-preta.** Asserções sobre envelopes, estados, códigos, chamadas aos dublês, conteúdo enviado, registro privado e checkpoint do run. Nenhum teste lê código-fonte por expressão regular.
- **Dois executores em `scripts/retro.test.mjs`.** O arquivo seleciona `test` e `afterEach` por importação dinâmica de `vitest` quando `process.env.VITEST` está definido e de `node:test` nos demais casos. Preserva todas as provas anteriores, atualiza as fixtures para achados `product` e propostas `target: "product"` e inverte o caso que aceitava as quatro categorias. O caso real de link simbólico, que exige privilégio ausente no Windows, só é registrado sob Vitest, onde mantém o caso real e o `skip` justificado por `EPERM`. Junção e link físico continuam nos dois executores. Na seleção focal Node, o TAP fica completo e sem omissões, sem simular sucesso.
- **CLI real sem canal interativo.** Exatamente três subprocessos de `bin/factory.mjs` em toda a seleção focal, com `HOME` e `USERPROFILE` apontando para perfil temporário: `prepare` sobre run sem retrospectiva devolve o envelope com `RETRO_ANALYSIS_UNAVAILABLE` e saída 1, `publish` com stdin não interativo devolve `RETRO_OPERATOR_CHANNEL_UNAVAILABLE`, saída 1, sem registro criado, e uma operação desconhecida devolve `RETRO_REQUEST_INVALID` com `operation: null` e saída 1. Aridade, operação e IDs inválidos são provados por `parseRetroIssuesArgs`, e `status` pela função compartilhada, sem subprocesso. Nenhum outro subprocesso é criado.
- **Função compartilhada com dublês.** `tests/retro-issues.test.mjs` usa exatamente os auxiliares `loadRetroIssues`, que importa `core/retro-issues.mjs` de forma protegida, `loadGitHubIssues`, que importa `adapters/github-issues.mjs` da mesma forma, `fakeCurrent`, `fakeGitHub`, `fakeOperator`, `fakeClock`, `fakeFetch` e `aptFacts`, nas interfaces do [contrato](contracts/interface-contract.md#recomendacoes-da-retrospectiva-entradas). `fakeFetch(answers)` devolve uma função `fetch` que registra cada chamada em `calls` como `{ url, init }` e responde na ordem da lista com `new Response(corpo, { status, headers })` ou rejeita com o erro indicado em `{ reject }`. Chamada além da lista falha a asserção. `aptFacts(platform)` devolve fatos sintéticos aptos para `win32` ou `linux`, com caminhos fictícios, a partir dos quais cada caso altera um único fato. `fakeGitHub` registra cada chamada e falha a asserção diante de qualquer método fora dos seis. `fakeCurrent` conta as chamadas e pode lançar o código pedido, para provar que ocorrências registradas não dependem dela. Projeto e registro são reais, com `.git/config` escrito como texto em diretórios temporários, sem executar Git. Nada de rede, credencial real, instalação ou terminal humano.
- **Custo.** Fixtures pequenas e diretas, relógio controlado e sem espera real. As três provas juntas ficam muito abaixo de 25 s no Windows. Se se aproximarem do limite, reduzir fixtures antes da aprovação, sem enfraquecer casos nem estender prazos.

**Casos e cobertura.** Preservar a cobertura dos módulos alterados e todos os ramos novos relevantes.

| Grupo | Casos mínimos | Prova |
| --- | --- | --- |
| Escopo nos dois validadores | Achados `environment`, `instruction` e `execution` recusados por `validateRetro` e por `triage`, com mensagem `product scope` e checkpoint inalterado. Proposta sem `target`, com `target` `factory` ou `process` e proposta de processo sem achado recusadas. Achado `product` com proposta `product` aceito, inclusive com a Fábrica como produto. Mera operação do time recusada. Gatilhos idênticos nos casos aceitos e recusados. Limite de 3, dispensa e opção de não participar preservados. | `scripts/retro.test.mjs` |
| Vínculo da entrega Git | `triage` do Ship com `deliveryTarget` idêntico ao do contexto independente grava a cópia em `delivery_proof.target`. Vínculo solicitado ausente ou divergente no contexto resulta em `INCOMPLETE`. Troca simultânea da cópia e do remoto para Beta, com prova de Alfa, resulta em `RETRO_DELIVERY_UNVERIFIED` antes do consentimento de leitura. Forma inválida, host diferente de `github.com` e ID não inteiro deixam a triagem `INCOMPLETE`. O campo no dono `tdd` é recusado. Gatilhos e `required` idênticos com e sem o campo. Triagem sem o campo conserva a decisão sem vínculo mesmo quando o contexto contém o alvo. | `scripts/retro.test.mjs` |
| Leitura atual | `currentRetro` devolve a análise válida dos dois donos, com o dono local na fixture de handoff ajustada para `delivery: "local"` e conferência explícita de preparação da fixture. Com vínculo do Ship, `decision.delivery_proof.target` devolvido igual à cópia gravada, e sem vínculo, ausente. Prova alterada depois da análise resulta em `RETRO_DELIVERY_UNVERIFIED`. Repetição da triagem sem análise nova com a mesma prova reutiliza a decisão histórica. Análise histórica fora do escopo resulta em `RETRO_SCOPE_INVALID` na leitura atual. Raiz ou ID divergente do run aberto resulta em `INCOMPLETE` na triagem e `RETRO_ANALYSIS_UNAVAILABLE` na leitura, sem acesso aos caminhos do checkpoint. Nenhuma gravação. | `scripts/retro.test.mjs` |
| Preparo e consulta | 0, 1 e 3 propostas. Dispensa em `skipped`. Alfa e Beta com o mesmo título e chaves distintas. Sem GitHub, remotos distintos e `.git` em arquivo. Texto retido sem prévia. Análise com categoria antiga em `RETRO_SCOPE_INVALID`. Zero chamadas à fábrica `github`. `status` sem gravação. `prepare` repetido idempotente. Raiz original real diferente da raiz devolvida por `fakeCurrent`, como numa raiz movida, em `RETRO_ANALYSIS_UNAVAILABLE`, sem prévia e sem gravação. Com `fakeCurrent` lançando `RETRO_DELIVERY_UNVERIFIED`, `status` sai `blocked` e ainda lista as ocorrências reservadas do par original, sem gravar. Ship de Alfa com vínculo de Alfa e remoto trocado para Beta em `RETRO_TARGET_MISMATCH`. Decisão do Ship sem vínculo em `RETRO_TARGET_UNRESOLVED`. | `tests/retro-issues.test.mjs` |
| Publicação | Caminho completo até `CONFIRMED` com #42, conteúdo enviado igual à prévia aprovada e labels exatas. Repetição sem rede. Recusa em `SKIPPED` sem nova pergunta. Leitura recusada e aprovação cancelada sem rede ou sem registro. Fork, arquivado, identidade divergente e acesso negado sem escrita. `CONFIRMED` e `SKIPPED` devolvidos sem chamar `fakeCurrent` nem a fábrica `github`. Ship de Alfa com remoto trocado para Beta antes do primeiro envio em `RETRO_TARGET_MISMATCH` sem `authorizeRead` nem chamada à fábrica `github`. Ship com `id` remoto diferente de `repositoryId` em `RETRO_TARGET_MISMATCH` sem `approve` nem escrita. Ator trocado entre aprovação e reserva em `RETRO_PREVIEW_CHANGED`. | `tests/retro-issues.test.mjs` |
| Label | Ausente antes em `LABEL_SETUP_REQUIRED`, zero criação de issue ou label. Omitida depois em `PARTIAL` com o número preservado e `CONFIRMED` após reparo, sem nova criação. | `tests/retro-issues.test.mjs` |
| Incerteza e concorrência | Resposta perdida em `UNKNOWN` e reconciliação com uma correspondência. Mesmo com número conhecido, autor, marcador, conteúdo ou data de criação incompatíveis impedem confirmação e reconciliação, sem novo pedido. Zero, várias, PR, marcador copiado, autor diferente e página incompleta mantêm `UNKNOWN`. Duas publicações concorrentes com um único `createIssue`. Caso pós-mudança: com `UNKNOWN` ou `PARTIAL` de Alfa, `fakeCurrent` lançando `RETRO_DELIVERY_UNVERIFIED` e `.git/config` apontando para Beta, `publish` não chama `fakeCurrent` nem `approve`, pede `authorizeRead` só para Alfa, lê só Alfa e reconcilia. Sem conclusão, mantém estado e código, sem gravar. Nenhum segundo pedido de criação. | `tests/retro-issues.test.mjs` |
| Alteração e limites | Prévia alterada entre aprovação e reserva em `RETRO_PREVIEW_CHANGED`. Rede acumulada acima de 20 s, `TIMEOUT` e `RATE_LIMITED` antes da reserva em `RETRO_NETWORK_FAILED`. Registro com link ou forma inválida em `RETRO_STORE_UNTRUSTED`. | `tests/retro-issues.test.mjs` |
| Aridade | `parseRetroIssuesArgs` com `prepare` e `status` de três elementos e `publish` de quatro aceitos. Operação desconhecida com `operation: null`, elemento ausente ou extra, `runId` não portátil, inclusive `CON`, e ID de proposta vazio, com espaços nas pontas, controle ou formatação Unicode ou separador de linha ou parágrafo recusados com `RETRO_REQUEST_INVALID` e a operação reconhecida. As funções compartilhadas recusam os mesmos IDs sem chamar `fakeCurrent`. A análise e o registro também recusam IDs de proposta inválidos. | `tests/retro-issues.test.mjs` |
| Canal do operador | `operatorChannel` com a tabela de fatos abaixo, sem depender do sistema em execução. O canal real nunca é exercitado com terminal humano. | `tests/retro-issues.test.mjs` |
| Adaptador GitHub | `createGitHubIssues` com `fakeFetch`. Host diferente de `github.com` e credencial vazia lançam `INVALID_REQUEST` sem chamada. Toda URL iniciada por `https://api.github.com/`, `redirect: "error"` e `signal` `AbortSignal` não abortado em cada `init`. Credencial fictícia só no cabeçalho `authorization`, nunca na URL, no corpo, no erro ou no resultado. Rejeição com `TimeoutError` e com `AbortError` em `TIMEOUT`, `TypeError` em `NETWORK`. 401 e 403 em `FORBIDDEN`, 404 em `NOT_FOUND` e `null` em `getLabel`, 429 e 403 com `x-ratelimit-remaining: 0` em `RATE_LIMITED`, 5xx em `NETWORK`. Corpo não JSON, campo ausente, `id` igual a `2 ** 53`, negativo ou texto, `number` zero e `html_url` de outro host ou repositório em `INVALID_RESPONSE`. Conversão dos campos, `body: null` em `""`, PR em `isPullRequest: true` e `next` pelo cabeçalho `link`. Durante o grupo, `globalThis.fetch` é trocado por função que falha a asserção e restaurado ao final, provando que nenhuma chamada real ocorre. | `tests/retro-issues.test.mjs` |
| Entrega intacta | Revisão, decisão, análise e checkpoint do run idênticos antes e depois de cada operação. | `tests/retro-issues.test.mjs` |
| AC04 da preferência | Manter os controles existentes. Asserções dos códigos tipados da origem nas recusas do mapa no plano, no arquivo do alvo, em `projects` e nos padrões, por `begin` no perfil descartável ou pelas funções públicas de validação, conforme a origem. Acrescentar `preferByAssignment` com `{ "RED": "ghost" }` e restrição de classe que esvazia a política, e `maxCost` sem preços. Cada problema isolado com seu código, e as duas combinações com `ROUTING_REFERENCE_INVALID` antes de `ROUTING_POLICY_EMPTY` ou `ROUTING_COST_BASIS`, com zero efeitos. | `tests/routing-assignment.test.mjs` |

<a id="recomendacoes-da-retrospectiva-canal-provas"></a>

**Fatos do canal.** Cada linha parte de `aptFacts` da plataforma indicada e altera só o fato descrito. O resultado é comparado com `deepStrictEqual`, conforme os [fatos do canal](contracts/interface-contract.md#recomendacoes-da-retrospectiva-fatos).

| Caso | Plataforma e fato alterado | Resultado |
| --- | --- | --- |
| Apto | `win32` e `linux`, sem alteração | `{ interactive: true }` |
| TTY ausente | `stdinTTY: false` e, em caso separado, `stdoutTTY: false` | `reason: "tty"` |
| TTY com automação | `envNames` com `CI`, com `GITHUB_ACTIONS`, com `PASEO_AGENT` e, no `win32`, com `ci` | `reason: "automation"` |
| Distribuição fora do perfil | `distribution` fora de `home` e igual a `home` | `reason: "distribution"` |
| Distribuição e alvo | `distribution` igual a `target`, dentro de `target` e contendo `target`, e `entryIsFile: false` | `reason: "distribution"` |
| Alvo no perfil | `target` dentro de `home`, inclusive com caixa diferente no `win32` | `reason: "account"` |
| Registro | `storeTrusted: false` | `reason: "store"` |
| uid no Ubuntu | `linux` com `checkpointOwner` igual a `uid` e com `uid: null` | `reason: "account"` |
| Modo no Ubuntu | `linux` com `homeMode` `0o775` e `0o757` | `reason: "account"` |
| Plataforma | `platform: "darwin"` | `reason: "platform"` |
| Forma | Fato ausente, fato extra e caminho relativo | `reason: "facts"` |
| Ordem | `stdinTTY: false` com `CI` e `storeTrusted: false` | `reason: "tty"` |

**Matriz de provas.** As provas focais, no RED e no GREEN, são `scripts/retro.test.mjs`, `tests/retro-issues.test.mjs` e `tests/routing-assignment.test.mjs`, executadas juntas pelo comando da etapa. A execução integral de Vitest, inclusive o caso de link simbólico, e as demais suítes são regressão da coordenação, sem edição. No GREEN, as três provas ficam congeladas.

| Aceite | Tarefas | Suítes e evidência |
| --- | --- | --- |
| AC14 | T12–T14 | `retro` e `retro-issues`. Um dono, entrega revalidada, 0–3 propostas, análise salva com prova inválida sem emissão. Nos dois donos, recusar gatilhos incoerentes ou fora de ordem e `required` divergente. |
| AC15 | T13–T16 | `retro` e `retro-issues`. Alfa e Beta, inclusive pelo Ship, vínculo da entrega Git, remoto trocado antes do primeiro envio, decisão do Ship sem vínculo, sem GitHub, remotos distintos, fork e identidade divergente sem escrita. |
| AC16 | T12–T16 | `retro-issues` e CLI real sem canal. Tabela de fatos do canal, recusa, cancelamento, prévia alterada, login inseguro sem exibição, aprovação ou criação, zero rede sem canal e adaptador com `fetch` dublê. |
| AC17 | T13–T16 | `retro-issues`. Conteúdo final enviado, retenção de caminho, segredo fictício, link, endereço sem esquema (`www.`, domínio ou IPv4) na ação ou no critério de sucesso, menção e caso de segurança. |
| AC18 | T13, T15–T17 | `retro-issues`. Label ausente antes e omitida depois, sem criar label. |
| AC19 | T13–T16 | `retro-issues`. Registro consultado antes da retrospectiva atual, mesma chave após mudança da árvore, `CONFIRMED` e `SKIPPED` sem rede e repetição sem nova criação. Registro com código incoerente, confirmação sem número ou URL válida ou avanço sem recibo em `RETRO_STORE_UNTRUSTED`. |
| AC20 | T13–T17 | `retro-issues`. Concorrência, resposta perdida, reconciliação no destino congelado depois de mudança da árvore e do remoto, sem nova aprovação, e ausência de segundo pedido. |
| AC21 | T14–T17 | `retro-issues`. Run, decisão e análise idênticos antes e depois. `status` lista as ocorrências reservadas quando a entrega atual não confere. |
| AC22 | T15–T18 | Integração dos dois donos, pacote, instalação e retorno em Windows e Ubuntu pela coordenação. |
| AC23 | T12–T18 | `retro` e `retro-issues`. Três categorias antigas, destino ausente ou diferente, processo em Alfa, Fábrica como produto e gatilhos preservados. |
| AC04 da preferência | T13, T15, T18 | `routing-assignment`. Códigos tipados da origem e precedência de `ROUTING_REFERENCE_INVALID`, zero efeitos. Mapa aninhado no plano legado recusado pela CLI e por `begin` direto, sem checkpoint. |

**Orientações para o GREEN.** Arquivos novos somente entre `core/retro-issues.mjs`, `core/retro-issues-store.mjs`, `core/retro-issues-project.mjs`, `adapters/github-issues.mjs` e `retro/lib/issues.mjs`, conforme a necessidade. Integração mínima em `retro/lib/control.mjs`, `core/retro.mjs`, `bin/factory.mjs`, `retro/SKILL.md`, `retro/references/protocol.md`, `tdd-orchestrator/SKILL.md`, `ship/SKILL.md`, `ship/references/integrated-delivery.md`, `package.json`, `README.en.md` e nos guias do mapa de destinos. A correção do AC04 da preferência se limita a `core/routing-config.mjs`: resolver as referências do mapa junto com as demais seleções antes de `materialize` e aplicar o marcador `null` aos destinos excluídos depois dos filtros. Sem outro arquivo, comando, perfil, plano de administração ou exemplo. Preservar as âncoras das seções 16 e 17, as referências do exemplo da preferência e os títulos usados como âncoras públicas. Somente APIs nativas do Node. Não alterar os cinco documentos do SDD nem os testes.

<a id="recomendacoes-da-retrospectiva-isolamento-provas"></a>

**Prova complementar de T17 · Isolamento, destino incerto e decisão exclusiva.** Recorte único de AC15, AC16, AC19, AC20 e AC21 sobre as aprovações anteriores, que permanecem válidas. AC23, o perfil, os gatilhos e a exclusividade do produto não mudam. A prova focal é somente `tests/retro-issues.test.mjs`, pelo comando `node --test tests/retro-issues.test.mjs` em T17b, T17c e T17d. As regras estão no [destino](contracts/interface-contract.md#recomendacoes-da-retrospectiva-destino), no [isolamento](contracts/interface-contract.md#recomendacoes-da-retrospectiva-isolamento) e na [publicação](contracts/interface-contract.md#recomendacoes-da-retrospectiva-publicacao). Os vetores de alvo não confiável, registro adulterado, remoto forjado, concorrência e resposta perdida já constam do [modelo de ameaças](plan.md#recomendacoes-da-retrospectiva-ameacas) ratificado. Sem API pública, serviço, migração ou dependência nova.

| Tarefa | Critérios | Dono | Predecessores | Prova e aceite |
| --- | --- | --- | --- | --- |
| T17a · SDD | AC15, AC16, AC19–AC21 | Autor SDD, único escritor. Leitores independentes de requisitos e arquitetura, sem editar | T16 e aprovações anteriores preservadas | Casos limítrofes do contrato e esta matriz nos cinco documentos em UTF-8 sem BOM. Verificação estática, sem suíte. |
| T17b · RED | AC15, AC16, AC19–AC21 | Autor RED e revisor RED independente | T17a lido e liberação da coordenação | Somente acrescentar casos a `tests/retro-issues.test.mjs`, conservando integralmente os existentes e reusando dublês e diretórios sintéticos. Falha só por `ERR_ASSERTION` sobre resultado observável. |
| T17c · GREEN | AC15, AC16, AC19–AC21 | Implementador GREEN | T17b reconhecido | Somente `core/retro-issues.mjs`, `core/retro-issues-store.mjs` e `core/retro-issues-project.mjs`. Assinaturas e objetos aprovados mantidos. SDD e testes congelados. Todos os casos focais aprovados. |
| T17d · Revisar e validar | AC15, AC16, AC19–AC21 e compatibilidade cumulativa | Revisores independentes de requisitos e técnico e validador independente | T17c | Reexecutar a prova focal. Conferir por revisão e hash as provas da coordenação: suítes das demais provas, `npm test`, cobertura e Windows e Ubuntu. A cobertura ampliada inclui `scripts/retro.test.mjs` nas duas árvores, os controles de recuperação e os dublês puros do operador. O segredo fictício da URL de Alfa é dado de teste, com a triagem conferida contra o log bruto. |

| Grupo | Casos mínimos | Critério |
| --- | --- | --- |
| Isolamento do registro | `prepare`, `status` e `publish` com o registro dentro do alvo, como `home` igual à raiz do alvo, com o registro contendo o alvo e com o registro dentro da distribuição em execução, num diretório temporário removido ao final: `RETRO_STORE_UNTRUSTED`, `blocked`, `items: []`, zero chamadas a `current` e à fábrica `github`, nenhum diretório criado e a árvore do alvo igual byte a byte. | AC19, AC21 |
| Destino incerto | Alfa aceito junto de Beta em forma não reconhecida, `ssh://git@github.com:22/beta-org/beta.git`, de URL com aspas inclusive internas ou com barra invertida mesmo em caminho local do Windows, de continuação de linha por barra invertida, de URL credenciada ou de `[include]` ou `[includeIf]` resulta em `PENDING` com `RETRO_TARGET_AMBIGUOUS`, sem `authorizeRead`, sem fábrica `github` e sem executar Git. Cada origem incerta sozinha segue `RETRO_TARGET_UNRESOLVED`. Recusas e formas aceitas anteriores preservadas. O segredo fictício não aparece no envelope. | AC15, AC16 |
| Raiz nativa | No Windows, `ALVO` com outra caixa produz a mesma raiz, a mesma chave e as mesmas ocorrências, e `origin.root` guarda a raiz como o sistema a resolve. Nos demais sistemas, `origin.root` igual à resolução nativa. | AC19 |
| Decisão exclusiva | Duas publicações concorrentes, uma aprovando e outra recusando, terminam com uma única decisão registrada, e os dois envelopes apresentam a mesma decisão. No máximo um `createIssue`. | AC20 |
| Recusa tardia | Outro publicador reserva ou confirma durante `approve`, e a recusa não é gravada nem devolvida como `SKIPPED`: o item sai em `UNKNOWN` com `RETRO_RESULT_UNKNOWN` e saída 1, ou em `CONFIRMED` com o número e saída 0. | AC20 |
| Prévia tardia | Depois da reserva, um `prepare` tardio, ou o conteúdo do registro anterior à reserva restaurado sobre ele, não substitui nem oculta a decisão. `read`, `list`, `status` e `publish` mantêm estado, origem, identidade e prova, e `CONFIRMED` não retrocede. | AC19, AC20 |
| Atualização concorrente | Com o registro real num diretório temporário, uma resposta interrompida reconciliada sem a label grava `PARTIAL` com `LABEL_REPAIR_REQUIRED`. Depois do reparo manual, a leitura confirma em `CONFIRMED`, e um escritor antigo que termina tarde restaura os bytes anteriores de `PARTIAL` sobre o que gravou, sem apagar o acrescentado na confirmação. `read`, `status` e `publish` mantêm `CONFIRMED` com o número e o link, sem novo `createIssue`. | AC19, AC20 |
| Interrupção depois da reserva | Com `publish` suspenso na entrada de `createIssue`, `status` em outra chamada lista `UNKNOWN` com `RETRO_RESULT_UNKNOWN` e a identidade congelada. Uma falha controlada mantém o estado, e o `publish` seguinte só reconcilia por leitura, sem segundo `createIssue`. Run, decisão e análise idênticos antes e depois. | AC20, AC21 |

Os casos são ensaios funcionais com `node:test` e `node:assert/strict`, sem exigir disposição interna dos arquivos, sem leitura de código-fonte, sem relógio real, sem rede, credencial real ou terminal humano e sem alterar os controles anteriores.

**Decisão pendente e execução autorizada.**

| Item | Estado | Dono |
| --- | --- | --- |
| Escrita dos cinco documentos do SDD pelo autor único | Execução autorizada, só nesses caminhos | Autor SDD |
| Leituras independentes, sem edição | Execução autorizada | Leitores de requisitos e arquitetura |
| Ratificação do modelo de ameaças e liberação de RED | Decisão pendente, após as duas leituras da mesma revisão | Coordenação |
| RED, GREEN, revisão e validação | Dependem da liberação de RED e de cada predecessor | Papéis da tabela |
| Prova complementar T17a–T17d | Execução autorizada pela coordenação, cada etapa só nos seus caminhos | Papéis da [prova complementar](#recomendacoes-da-retrospectiva-isolamento-provas) |
| Uso real de `publish` em um repositório | Decisão pendente, após T17 e com autorização específica do operador para o repositório | Operador |
| Git, PR, publicação, instalação em produção, rede, regressão integral, cobertura e mudança de versão | Fora desta autorização | Coordenação e responsável pelo produto |

**Fechamento.** Registrar testes e omissões por sistema, rastreabilidade, coerência SDD e os dez controles aplicáveis da política comum, com justificativa para os inaplicáveis. Zero P0/P1 e zero vulnerabilidade alta ou crítica abertos. O validador é distinto da autoria. Cancelamento, tempo esgotado, caminho quebrado e erro de ambiente não demonstram a falha funcional do RED. Não editar as provas para acomodar a implementação.

<a id="v011-tasks"></a>

## 0.11.0 · Matriz de trabalho futuro e evidências

[Especificação](spec.md#v011-spec) · [Plano de arquitetura](plan.md#v011-plan) · [Contrato §19](contracts/interface-contract.md#v011-contract)

**Histórico.** A matriz original partiu de 13 tarefas não iniciadas. Após `v011-q132-b`, o responsável autorizou Q133 A para desenvolvimento local. As linhas mantêm donos, dependências e escopo acumulado. As provas abaixo são exigências, sem declaração de execução ou aceite. O [recorte Q133 A](#v011-q133) preserva a sequência inicial. A [rodada corretiva 2/2](#v011-q133-r2) registra a etapa seguinte. Em Q134 A, a [rodada 1/2](#v011-q134) antecede a [rodada corretiva 2/2](#v011-q134-r2). Após o encerramento de Q134 A, segue [Q135 A, rodada 1/2](#v011-q135) e a [rodada 2/2](#v011-q135-r2). Após `v011-q135-b`, segue [Q136 A, rodada 1/2](#v011-q136) e [Q136 A, rodada 2/2](#v011-q136-r2) · [Q137 A, rodada 1/2](#v011-q137). Donos são responsabilidades, sem provedor ou modelo fixo.

| Tarefa | Depende de | Dono | Critérios | Trabalho futuro e prova mínima |
|---|---|---|---|---|
| V11-T01 | Fechamento e autorização | Responsável pelo núcleo | V11-AC04 | Caracterizar API e CLI antigas, preservar amostras de registros e recibos. Demonstrar leitura compatível e recusa de versão desconhecida e corrupção. Em Q133 A, verificar erro autenticado na leitura e confirmação de `collect` admitido, erro duplo, imitação e disputa de geração. Comparar stdout, stderr, saída e efeitos. |
| V11-T02 | V11-T01 | Núcleo de configuração | V11-AC01, V11-AC02 | Separar leitor pessoal comum do legado. Limites inclusivos, arquivos redirecionados ou instáveis, referências inválidas. Contas comuns em ambos os sistemas. |
| V11-T03 | V11-T02 | Roteamento | V11-AC05, V11-AC06, V11-AC07 | Resolver perfis e autorização. Comparar oito decisões por risco em catálogo controlado. Provar obrigatoriedade, veto e estabilidade de preferências. |
| V11-T04 | V11-T02 | Agendamento | V11-AC08, V11-AC09, V11-AC10 | Validar grafo, conflitos, orçamento por N e margem de correção. Cobrir fronteiras e disputas pela última reserva. |
| V11-T05 | V11-T03, V11-T04 | Estado e execução | V11-AC03, V11-AC04, V11-AC19, V11-AC21 | Unificar prévia e abertura. Vincular instâncias e preservar bases por formato. Reproduzir disputas, falha de envio, ausência e recoleta. Validar cópias mesmo sem tarefa literal slice. Em Q133 A, reler após sumiço e timeout, reconfirmar ativo e terminal, contar uma intenção e conferir vaga, geração, motivo e correlação. Contrastar ausência definitiva, contradição e terminal prévio. |
| V11-T06 | V11-T05 | Integrador | V11-AC19, V11-AC20 | Implementar diário e retomada. Interromper cada transição, disputar a raiz e verificar conteúdo e identidade das versões preservadas em Windows e Linux. Em Q133 A, cobrir aquisição inicial, sucessão de `pending` com ENOSPC antes e depois de criar `owner.json` (zero e alguns bytes), queda antes e após publicação e retirada integral de `takeover` morto, inclusive queda após remover o marcador. Disputar e repetir retomada. Verificar recusa de dono vivo ou ambíguo, cópias íntegras e integração única. |
| V11-T07 | V11-T06 | Integração e testes | V11-AC14, V11-AC15 | Propostas comuns, conferência por arquivo e TAP por fatia. Cobrir alteração direta, aceite atrasado, reentrada parcial e preservação de evidência independente. Em Q133 A, adulterar manifesto e `payload` na coleta e entre coleta e aplicação. Provar zero escrita no produto e zero TAP do lote, reler diagnóstico e bloqueio, repetir retomada, corrigir via `request` e concluir com nova prova e aplicação única da independente. |
| V11-T08 | V11-T07 | Agendamento e observação | V11-AC11 | Executar várias fatias por onda, uma transição por evento. Registrar pico, fila, saturação, utilização e reentrada. Provar limite de revisão com uma vaga. |
| V11-T09 | V11-T08 | Adaptador e integrador | V11-AC16, V11-AC17, V11-AC18, V11-AC21, V11-AC22 | Preparar e reconciliar árvores e workspaces. Exercitar dependências, colisão, falha integrada, arquivos novos e limpeza seletiva em repositório descartável. Em Q133 A, verificar o cenário de sucessão de T11 em `worktree`, distinguindo vínculo da árvore, efeitos na candidata e original intacto. |
| V11-T10 | V11-T08 | Núcleo de métricas | V11-AC12, V11-AC13 | Aplicar regra histórica com dados controlados. Demonstrar ganho limitado, cobertura insuficiente, observação e reversão sem mudar destinos. |
| V11-T11 | V11-T09, V11-T10 | Revisores e responsável pela validação | V11-AC21, V11-AC22 | Verificar identidade de autores, revisão integrada e invalidação seletiva. Demonstrar que prova parcial ou obsoleta impede promoção. Em Q133 A, em `shared` e com a conferência de T09, integrar A e B, depois C dependente que acrescenta exportação à fonte de A sem mudar o teste de A. Recoletar o mesmo GREEN de A. Comparar recibo, geração e prova. Adulterar conteúdo, identidade, ordem e elo intermediário. Combinar lacuna com conflito terminal para provar precedência. |
| V11-T12 | V11-T11 | Documentação e distribuição | V11-AC24 | Conferir pacote, migração manual e retorno, sem mudança de perfil por instalação. Atualizar guias publicados somente para comportamento entregue. |
| V11-T13 | V11-T12 | Validador independente | V11-AC23 | Executar cenários equivalentes nos dois sistemas e modos, piloto autorizado do Paseo real e suíte completa. Registrar cobertura, falhas, custos de preparação e retrabalho. |

<a id="v011-q133"></a>

### Q133 A · sequência dentro das tarefas existentes

**Histórico da sequência inicial, anterior a `v011-q133-a`.** Os arquivos, a contagem de testes e o comando desta sequência pertencem à primeira rodada.

**Decisão tomada.** O responsável escolheu a sucessão histórica comprovada da [matriz §19.9](contracts/interface-contract.md#v011-transitions). O desenvolvimento local cobre os deltas de T01, T05–T07, T09 e T11. T12 confere a orientação do [guia](docs/propostas/guia-0.11.0.md#v011-resume) sem instalar ou distribuir. Manter os 113 testes existentes intactos.

1. **Antes de RED.** Requisitos e arquitetura conferem independentemente os cinco documentos, os consumidores, o [modelo de ameaças](plan.md#v011-threat-model) e o controle legado de disco cheio. A liberação pela coordenação continua pendente. Havendo lacuna de contrato, registrá-la antes de executar.
2. **RED após liberação.** O autor RED cria somente `tests/v011-transitions.test.mjs` (T01, T05, T07, T09 e T11) e `tests/v011-claims.test.mjs` (T06). Reutilizar dublê offline e exports de `v011-config`, `v011-integration` e `v011-compat` da suíte. Demonstrar falhas próprias `ERR_ASSERTION` por causa reproduzida. Erro de carga, ferramenta ou timeout não satisfaz RED. Preservar em `v011-resumption.test.mjs` a injeção efetiva de ENOSPC em `writeFileSync` no caminho exato de `owner.json` durante a transferência. Sem chamadas artificiais, desvios para teste ou enfraquecimento da asserção.
3. **GREEN após aceite independente de RED.** Outro autor reproduz RED e corrige as seis causas sem alterar testes. Repetir o comando focal abaixo, com limite global de 30 s por execução, preservando o limite interno de 25 s. Git somente nos repositórios descartáveis da suíte.
4. **Após GREEN.** Revisores independentes confrontam delta e consumidores com cada critério, incluindo CLI, leitores, retomada, contagem, revisão e promoção. A coordenação conduz matriz completa em Windows e Linux e piloto real em T13 com o validador independente, após aprovação. Não antecipar esses atos nesta rodada.

```sh
node --test --test-timeout=25000 tests/v011-transitions.test.mjs tests/v011-claims.test.mjs
```

<a id="v011-q133-r2"></a>

### Q133 A · rodada corretiva 2/2 após `v011-q133-a`

**Escopo autorizado em Q133 A.** O responsável autorizou desenvolvimento local sobre a revisão indicada na [história funcional](spec.md#v011-spec). Manter os 139 testes anteriores intactos, inclusive os da sequência inicial. Preservar trabalho, histórico, perfil, instalação 0.10.0 e Git do projeto. Sem delegação, rede, registros privados, instalação, commit, publicação ou Progress. Operar com permissões comuns. A matriz abaixo acrescenta provas aos donos e predecessores já definidos em T01–T12.

| Critérios e tarefas | Responsabilidade e predecessores | Prova focal exigida |
|---|---|---|
| V11-AC04/21 · T01, T05 | Estado e execução, após T03 e T04 e com a compatibilidade de T01 | Em `tests/v011-observation.test.mjs`, disputar atividade contra terminal, perder CAS diante de refutação de X e conflito de digest, variar X/Y e esgotar quatro decisões. Conferir chamadas ao adaptador, gerações, vencedor e recibo. Injetar `EIO` na leitura de `exclusive` já admitida com leitura seguinte íntegra. Exigir `unconfirmed`, `ROUTING_RESERVATION_CONFLICT`, saída 1. Contrastar confirmação final, imitação, corrupção autenticada e erro duplo, comparando JSON e stderr. |
| V11-AC11/21 · T05, T08 | Estado e agendamento, após T05 para a observação e T07 para a onda | No mesmo arquivo, reler prova e ID não terminais, incerteza, invalidação e reconfirmação. Contrastar `unknown` com saturação vinculada e repetida com vínculo ou configuração não confirmados. Conferir CLI, `wave resume`, vaga, saldo, capacidade, pico, projeções e rejeição de prova incoerente. |
| V11-AC19/20 · T06 | Integrador, após T05 | Em `tests/v011-lineage.test.mjs`, retomar transferência interrompida, conferir retirada sincronizada e ausência de resíduos próprios `slot` e `interrupted`. Repetir com identidade trocada, material estranho e vencedor concorrente. Verificar preservação e idempotência. |
| V11-AC15/21/22 · T07, T11 | Integração após T06, revisores após T09 e T10 | No mesmo arquivo, em `shared`, provar A, falhar GREEN de B, restaurar, corrigir B por `request`, integrar e suceder A com C. Conferir `RESTORED`, diagnóstico, revisões, identidades e vencedora correta. Recoleta de A íntegra mantém recibo e geração. Desvio bloqueia. |
| V11-AC19/21/22 · T09, T11 | Adaptador e integrador após T08, revisão e validação após T09 e T10 | No mesmo arquivo, em ambos os modos, após aprovação atual de A→C, adulterar `.data` de A ou retirar elo. Tentar `promote` imediatamente, sem recoleta, e em caso separado após coleta inconclusiva. Conferir saída 1, ausência de entrega e destino preservado. Exercitar também a barreira de confirmação, sucessão íntegra, fluxo direto e reentrada legítima. |

**Sequência e pendências de autorização**

1. **Antes de RED.** Requisitos e arquitetura avaliam independentemente a prontidão desta correção, incluindo os cinco documentos, [ameaças](plan.md#v011-threat-model), [transições](contracts/interface-contract.md#v011-transitions), consumidores e exemplos. Resolver lacunas materiais. A liberação pela coordenação está pendente.
2. **RED após liberação.** Autor RED restrito aos dois arquivos indicados. Reusar o dublê offline e os exports de `v011-config`, `v011-integration` e `v011-compat`. Reproduzir P1 por `ERR_ASSERTION`, cobrir P2/P3 e controles. Falha de ambiente ou timeout não comprova a causa. Nos workers Windows, admitir caixa mista da chave `Path`. Git somente nos alvos descartáveis da suíte.
3. **GREEN após aceite independente de RED.** Outro autor reproduz a falha e faz a correção mínima comum aos consumidores sem editar testes. Em RED e GREEN, limite global de 30 s por execução do comando focal abaixo.
4. **Depois de GREEN.** Revisores independentes conferem delta e consumidores por critério. T12 confere o [guia](docs/propostas/guia-0.11.0.md#v011-resume) após T11, sem distribuir. Após aprovação, a coordenação conduz matriz completa, piloto e validação T13 com validador independente. Nenhum aceite é presumido.

```sh
node --test --test-timeout=25000 tests/v011-observation.test.mjs tests/v011-lineage.test.mjs
```

**Encerramento futuro.** Conferir todas as linhas por critério, revisão, fonte e evidência. Repetir a matriz de compatibilidade depois das mudanças de estado. Comparar entradas iguais com e sem ajuste histórico sem atribuir causalidade a grupos diferentes. Registrar motivos de bloqueio e omissões. Não substituir o piloto por simulação, nem tratar a ausência de uma medição como sucesso. Uma lacuna material suspende a liberação.

<a id="v011-q134"></a>

### Q134 A · ciclo local após `v011-q133-b` · rodada 1/2

**Decisão tomada.** O responsável autorizou o desenvolvimento local da [revisão indicada na história](spec.md#v011-q134-spec). Preservar edições, histórico, os 173 testes existentes, perfil, instalação 0.10.0 e Git do projeto. Conta comum, sem isolamento obrigatório, delegação, rede, registros privados, instalação, commit, publicação ou Progress. Git apenas em repositórios descartáveis das provas autorizadas.

A matriz mantém as 13 tarefas. Cada linha acrescenta prova aos donos e predecessores de T01–T13. As três primeiras causas e a retirada de árvores pertencem a `tests/v011-continuity.test.mjs`. A medição e a disputa pertencem a `tests/v011-intervals.test.mjs`.

| Critérios e tarefas | Dono e dependências | Prova focal após liberação |
|---|---|---|
| V11-AC14/19/20/21/22 · T05–T07, T11 | Estado após T03/T04, integrador após T05, integração após T06, revisão após T09/T10 | Remover o lote inteiro de `draft` e comparar saída, entrega e inventário sem recoleta. Variar elo, ordem, revisão, conteúdo e identidade física antes e depois dos efeitos. Conferir recoleta, recuperação, caminho íntegro e `COMPLETE` sem delta. |
| V11-AC15/19/20/21/22 · T05–T07, T09, T11 | Estado após T03/T04, integração após T05 e T06, adaptador após T08, revisão após T09/T10 | Reproduzir GREEN local falho, veto após intenção e terceira intenção bem-sucedida. Conferir preservação da edição, identidades, ordinais, saldo, cobrança única e entrega. Contrastar ausência falsa, motivo, diagnóstico, predecessor ou base divergentes. |
| V11-AC14/15/19/20/21/22 · T06, T07, T09, T11 | Integrador após T05, integração após T06, adaptador após T08, validação após T09/T10 | Exercitar A→C→nova A nos dois modos aplicáveis. Comparar prova histórica e atual, contribuição de C, B intacta e entrega única. Perturbar elo físico, autorização de A, prova acumulada de C e pareceres. |
| V11-AC11/12/13/21 · T05, T08, T10 | Estado após T03/T04, agendamento após T07, métricas após T08 | Contrastar pico 1 e sobreposição 2, incerteza e refutação, vaga, saturação e deduplicação após reabertura. Conferir pico da fase, onda, agregado e efeito na janela de cinco registros controlados em observação e automático, sem usar histórico privado. |
| V11-AC21 · T05 | Estado após T03/T04 | Publicar X ativo só na releitura final sem escrita de AC13.4. Conferir geração, CAS de invalidação, reserva, saída e contagem de observações. Preservar Y alheio. |
| V11-AC19/20/21/22 · T06, T09, T11 | Integrador após T05, adaptador após T08, validação após T09/T10 | Encerrar sessões no dublê, comprovar a retirada legítima da candidata e das árvores de fatia no disco antes da segunda promoção. Comparar recibo, destino e ausência de nova transferência com histórico íntegro e adulterado. |

1. **Prontidão pendente.** Requisitos e arquitetura conferem independentemente os cinco documentos, [ameaças](plan.md#v011-q134-plan), [contrato](contracts/interface-contract.md#v011-q134-contract), exemplos e consumidores. Resolver lacunas materiais antes de a coordenação liberar RED.
2. **RED após liberação.** Autor RED escreve exclusivamente os dois arquivos acima. Somente nessa fase pode consultar, em leitura, os roteiros externos autorizados `qa-final.mjs` e `qa-metric.mjs` de `v011-q133-b`. Manter provas autocontidas com o dublê offline e exports de `v011-config`, `v011-integration` e `v011-compat`. Exigir `ERR_ASSERTION` própria para cada uma das quatro causas. Erro de carga, ferramenta ou tempo não serve. Admitir variação de caixa de `Path` nos workers Windows.
3. **GREEN após aceite independente de RED.** Outro autor reproduz as falhas e corrige as causas e todos os consumidores sem editar testes. Em ambas as fases, aplicar limite global de 30 s por execução do comando focal.

   ```sh
   node --test --test-timeout=25000 tests/v011-continuity.test.mjs tests/v011-intervals.test.mjs
   ```

4. **Revisão e validação pendentes.** Revisores independentes conferem delta e consumidores por critério. T12 após T11 confere o [guia](docs/propostas/guia-0.11.0.md#v011-q134-guide). Após aprovação, cabem à coordenação a prova complementar com Git real descartável, matriz completa em Windows e Linux e piloto real, com validação independente em T13 após T12.

<a id="v011-q134-r2"></a>

### Q134 A · rodada corretiva 2/2 após `v011-q134-a`

**Escopo autorizado pelo responsável.** Desenvolvimento local de risco alto na [base da rodada](spec.md#v011-q134-r2-spec). Preservar edições, histórico, 186 testes e controles, perfil, instalação 0.10.0 e Git. Sem delegação, instalação, rede, registros privados, commit, publicação ou Progress. Valem os donos e predecessores da matriz T01–T13. O recorte abaixo substitui apenas a programação focal anterior.

| Critérios | Tarefas e donos | Prova e controles |
|---|---|---|
| V11-AC14/15/19/20/21/22 | T05–T07 e T11 · estado, integração e revisão | Em `tests/v011-prefix.test.mjs`, cobrir as duas omissões documentais e os dois percursos de correção em pasta comum. Comparar inventário, pendências e TAP antes e depois de retomar. Contrastar prefixo íntegro, recusas sem escrita, reversões e lotes distintos com a mesma base. Conferir recoleta e entrega única. |
| V11-AC15/19/20/21/22 | T05, T06, T09 e T11 · estado, integrador, adaptador e revisão | Em `tests/v011-synchronization.test.mjs`, interromper antes, durante e após sincronizar, inclusive entre `finishBatch` e reserva. Variar catálogo. Repetir retomada e pedido, contar efeitos e sessões, conferir origem. Inverter lotes inteiros e trocar a cópia de B em C. Contrastar ordem íntegra, edição autorizada e retirada legítima. |
| V11-AC11/12/13/21 | T05, T08 e T10 · estado, agendamento e métricas | Se couber no focal, usar cinco registros elegíveis controlados em área descartável, passando por histórico, prévia e abertura. Com picos 5, base 3 e teto 8, recomendar 4, iniciar com 3 em `observe` e 4 em `auto`. Comparar digest por modo e capacidade gravada. Se faltar cobertura, registrar a prova complementar da coordenação em T13. |

1. **Prontidão pendente.** Requisitos e arquitetura conferem independentemente os cinco documentos, [ameaças](plan.md#v011-q134-r2-plan), [contrato](contracts/interface-contract.md#v011-q134-r2-contract) e consumidores antes de a coordenação liberar RED.
2. **Após liberação**, autor RED escreve somente os dois arquivos acima. Demonstrar cada P1 por `ERR_ASSERTION` própria, com controles. Reusar dublês offline, exports de `v011-config`, `v011-integration` e `v011-compat` e padrões de `v011-continuity`. Preservar a caixa de `Path` nos workers. Se necessário, simular Git só na suíte.
3. **Após aceite independente de RED**, outro autor reproduz RED e corrige causas e consumidores em GREEN sem editar testes. Limite global de 30 s por execução focal em ambas as fases.

   ```sh
   node --test --test-timeout=25000 tests/v011-prefix.test.mjs tests/v011-synchronization.test.mjs
   ```

4. **Revisão pendente.** Revisores técnicos e de requisitos conferem delta e consumidores com achados concretos. T12 confere o [guia](docs/propostas/guia-0.11.0.md#v011-q134-r2-guide). Após aprovação, a coordenação conduz matriz completa, Git real descartável, piloto e validação independente em T13.

<a id="v011-q135"></a>

### Q135 A · matriz focal · rodada 1/2

**Autorizado pelo responsável.** Desenvolvimento local de risco alto na [revisão de origem](spec.md#v011-q135-spec). Preservar edições, histórico, os 199 testes existentes, perfil e instalação 0.10.0. Conta comum, sem isolamento obrigatório, delegação, rede externa, registros privados, instalação, Git, commit, publicação ou Progress pelos agentes. A matriz complementa as 13 tarefas e mantém seus predecessores.

| Critérios | Donos e predecessores | Prova focal exigida |
|---|---|---|
| V11-AC14/15/20/21/22 | T05 estado após T03/T04, T06 integrador após T05, T07 integração após T06, T11 revisão após T09/T10 | `tests/v011-batches.test.mjs` · Reproduzir A1+B1, A2 restaurada, B2 válida, A3 e entrega. Conferir participantes por geração, ordens de reserva e aplicação, restaurações, provas, recoleta e recibo único. Inverter as fatias ou demonstrar controle equivalente. Contrastar lote conjunto, bloqueio, ausência, prova pendente e reconstrução após reinício. |
| V11-AC16/18/19/20/21 | T05 e T06 como acima, T09 adaptador e integrador após T08 | `tests/v011-recovery-binding.test.mjs` · Interromper sincronização corretiva antes da escrita e durante. Trocar apenas o ID no registro `created` do dublê. Variar indisponibilidade, autoridade, contexto e `cwd`. Conferir consulta, pendência, identidades, inventários, TAP, saldo e envios. Restabelecer, retomar duas vezes e repetir o pedido. Exigir uma sincronização e uma reserva de correção. |
| V11-AC04/19/20/22 | T01 núcleo após autorização, T05 e T06 como acima, T09 após T08, T11 revisão e validação após T09/T10 | No mesmo arquivo, falhar só o TAP do destino, restaurar, promover e reconfirmar. Via `run.save`, omitir só a transferência restaurada e comprovar releitura. Contrastar antes e depois da entrega, cache aquecido e reinício, ordem ou identidade alterada, avanço e reversão pendentes legítimos. Conferir recusa sem repetir efeito, arquivos, diário e recibo preservados. |

1. **Prontidão pendente.** Requisitos e arquitetura conferem independentemente os cinco documentos, [ameaças e consumidores](plan.md#v011-q135-plan), exemplos e [contrato](contracts/interface-contract.md#v011-q135-contract). Resolver lacunas antes de a coordenação liberar RED.
2. **Após liberação**, o autor RED escreve apenas os dois arquivos indicados. Exigir uma falha `ERR_ASSERTION` própria por P1 e controles. Erro de carga, ferramenta ou tempo não comprova a causa. Reusar padrões de `v011-prefix` e `v011-synchronization` e exports disponíveis da suíte. Simular Git e adaptador offline, preservando a caixa de `Path` nos workers Windows.
3. **Após aceite independente de RED**, outro autor reproduz RED e corrige causas e consumidores em GREEN sem editar testes. Limite global de 30 s por execução focal em ambas as fases.

   ```sh
   node --test --test-timeout=25000 tests/v011-batches.test.mjs tests/v011-recovery-binding.test.mjs
   ```

4. **Revisão e liberação pendentes.** Revisores independentes de técnica e requisitos confrontam mudanças, impacto e evidências concretas por critério. T12, documentação após T11, confere o [guia](docs/propostas/guia-0.11.0.md#v011-q135-guide). A coordenação mantém matriz completa em Windows e Linux, Git real descartável, piloto real e aceites de liberação em T13, com validador independente após T12.

<a id="v011-q135-r2"></a>

### Q135 A · matriz focal · rodada 2/2 após `v011-q135-a`

O responsável autorizou a [correção local](spec.md#v011-q135-r2-spec). Este recorte substitui apenas a programação focal da rodada anterior. Manter as [restrições locais](#v011-q135), os 208 testes existentes e os donos e predecessores de T01–T13.

| Critérios e prioridade | Donos e dependências | Trabalho e prova exigida |
|---|---|---|
| V11-AC04/14/15/19/20/21/22 · P1 | T05 estado após T03/T04, T06 integrador após T05, T07 integração após T06, T11 revisão após T09/T10 | `tests/v011-participants.test.mjs` · Com A e B coletadas, gravar via `run.save` só `processed=true` em A antes de `stage`. Variar conteúdo intacto e adulterado. Conferir recusa, arquivos, propostas, diário, TAP e reservas. Contrastar lote legítimo, diagnóstico fabricado, geração intermediária, cache e reinício. Conferir também lote em trânsito, prova pendente, bloqueio e reversão legítimos. |
| V11-AC16/18/19/20/21 · P1 | T05 e T06 como acima, T09 adaptador e integrador após T08 | `tests/v011-prepared.test.mjs` · Reproduzir A→C→A após retomada sem reserva. Duplicar a raiz com outro ID antes da reserva e entre intenção e envio. Comparar saldo, preparação, arquivos, TAP, intenções, ausência e sessões. Retirar a duplicata no dublê e provar continuação única. Conferir preparo direto e `retry-absent` cabível. |
| V11-AC16/18/19/20/21 · P2 de cobertura | T09 após T08, T11 após T09/T10 | No mesmo arquivo, durante retomada ou autorização corretiva, observar `status` correto, `workspace ls` correto e autoridade divergente só no segundo `status`. Exigir recusa por vínculo, prefixo preservado e controle com origem estável. |

1. **Prontidão pendente.** Requisitos e arquitetura conferem separadamente os cinco documentos, [ameaças](plan.md#v011-q135-r2-plan), consumidores e [contrato](contracts/interface-contract.md#v011-q135-r2-contract) antes da liberação de RED pela coordenação.
2. **Após liberação**, RED edita exclusivamente os dois arquivos indicados. Exigir `ERR_ASSERTION` comportamental por P1 e controles, sem exigir falha prévia do P2. Reusar exports de `v011-integration` e `v011-prefix`, workers e dublês offline de Git e Paseo de `v011-recovery-binding`. Preservar `Path` no Windows.
3. **Após aceite independente de RED**, outro autor reproduz RED e corrige causas e consumidores em GREEN sem alterar testes. Limite global de 30 s por execução focal.

   ```sh
   node --test --test-timeout=25000 tests/v011-participants.test.mjs tests/v011-prepared.test.mjs
   ```

4. **Pareceres e aceites pendentes.** Revisores independentes de técnica e requisitos confrontam fatos e obrigações na mesma revisão e distinguem falha demonstrada de melhoria. T12 confere o [guia](docs/propostas/guia-0.11.0.md#v011-q135-r2-guide) após T11. Matriz completa, piloto e aceites finais cabem à coordenação em T13 com validação independente.

<a id="v011-q136"></a>

### Q136 A · matriz focal · rodada 1/2 após `v011-q135-b`

O responsável autorizou o [replanejamento local de risco alto](spec.md#v011-q136-spec). Este recorte substitui apenas a programação focal anterior. Manter as 13 tarefas, os 24 aceites, as edições, o histórico e os 223 testes existentes. Usar permissões comuns, sem delegação, instalação, publicação, rede externa, leitura de registros privados, alteração do perfil, Git do produto ou Progress pelos agentes.

| Critérios e prioridade | Donos e predecessores | Trabalho e prova após liberação |
|---|---|---|
| V11-AC04/14/15/19/20/21/22 · P1 | T01 núcleo após autorização, T05 estado após T03/T04, T06 integrador após T05, T07 integração após T06, T11 revisão após T09/T10 | `tests/v011-rollback.test.mjs` · Reproduzir `transit` de `v011-participants` com A `COMMITTED` antes do TAP e B `STAGED`. Via `run.save`, usar `recordFailure(a,'PROOF_FAILED','inexistente')`, fatia A `blocked` com o mesmo motivo e `undo` na última linha de A. Comprovar releitura e recusa de `wave resume` sem efeitos. Comparar inventários, identidades, pendência, recibos, TAP e reservas. |
| Mesmos critérios · controles | T05–T07 e T11 como acima, T09 adaptador e integrador após T08 | No mesmo arquivo, variar tipo, fração, inteiro impossível, campo extra ou ausente, fase, fatia, origem, resultado e estado incompatíveis, inclusive com digest refeito. Distinguir recusa estrutural de registro legível. Cruzar gravação operacional, cache, reinício e reconfirmação com prova pendente, falha real com código ou sem ele, reversão imediata ou parcial, falha no destino e sua recuperação. Preservar bloqueio, ausência, refutação e repetição legítimos. |
| V11-AC15/16/18/19/20/21/22 · P1 | T05 e T06 como acima, T09 após T08, T11 após T09/T10 | `tests/v011-correction.test.mjs` · Reproduzir `prepare` de `v011-prepared` até A→C e validação `FAIL`. Solicitar RED de `filtro`, manter o título do critério e testar `assert.equal(src.default,1)`. Responder RED, retomar até `redReview` e aceitar. Duplicar o `cwd` de A com outro ID. Exigir recusa de `request GREEN` sem débito ou sessão. Retirar a duplicata, concluir GREEN preservando a contribuição de C e integrar uma vez. |
| Mesmos critérios · P2 e controles | T05, T06, T09 e T11 como acima | No mesmo arquivo, duplicar a raiz com ID distinto após reservar GREEN e, em cenário com margem, na segunda guarda da sucessora `retry-absent`. A perda nessa segunda guarda já foi demonstrada externamente na correção GREEN direta. Reusar a evidência equivalente e cobrir a mudança RED→GREEN. Comparar saldo antes e depois de cada guarda, uma intenção debitada por tentativa reservada, correlação, prova `not-invoked`, zero novos envios e sincronização única. Variar autoridade só no segundo `status`, ID, contexto e geração. Contrastar vínculo estável, incerteza após invocação, limite esgotado e retorno autorizado. |

1. **Prontidão pendente.** Requisitos e arquitetura conferem independentemente os cinco documentos, [ameaças e consumidores](plan.md#v011-q136-plan), exemplos e [contrato](contracts/interface-contract.md#v011-q136-contract). Resolver lacunas materiais antes da liberação de RED pela coordenação.
2. **RED após liberação.** Autor RED edita exclusivamente os dois arquivos indicados. Reusar os padrões locais de `transit` e `prepare` e os auxiliares exportados que eles consomem. Dublês offline de Git e Paseo, workers preservando `Path` no Windows. Exigir `ERR_ASSERTION` comportamental por P1 e controles válidos. Erro de carga, ferramenta ou timeout não serve. P2 é controle de cobertura.
3. **GREEN após aceite independente de RED.** Outro autor reproduz RED e corrige causas e consumidores sem editar testes. Limite global de 30 s por prova focal em ambas as fases.

   ```sh
   node --test --test-timeout=25000 tests/v011-rollback.test.mjs tests/v011-correction.test.mjs
   ```

   Antes de encerrar GREEN, cruzar as origens e entradas do contrato com interrupção e retomada. Para a correção, cruzar preparo direto ou recuperado, RED, GREEN, repetição de falha e ausência com as duas guardas, inclusive via `wave next` quando cabível. Reusar controles equivalentes. Relatar por critério a revisão, evidências, cobertura e limites.
4. **Pareceres e liberação pendentes.** Revisores técnico e de requisitos conferem mudanças e consumidores na mesma revisão, distinguindo violações demonstradas de melhorias. T12, documentação após T11, confere o [guia](docs/propostas/guia-0.11.0.md#v011-q136-guide). Matriz completa de distribuição em Windows e Linux, piloto e aceites de liberação cabem à coordenação em T13 após T12 com validação independente.

<a id="v011-q136-r2"></a>

### Q136 A · matriz focal · rodada 2/2 após `v011-q136-a`

O responsável autorizou o [replanejamento e desenvolvimento local](spec.md#v011-q136-r2-spec). Este recorte de risco alto preserva os 236 testes, 24 aceites, 13 tarefas, edições e histórico. Aplicam-se os limites operacionais da [rodada 1/2](#v011-q136). Os números seguem a [matriz do §19.9](contracts/interface-contract.md#v011-q136-r2-contract).

**Donos e predecessores.** Em ambos os grupos, T01 núcleo após autorização, T05 estado após T03/T04, T06 integrador após T05 e T11 revisão e validação após T09/T10. Incluir T07 integração e testes após T06 em 4–6, T08 agendamento após T07 em 6 e T09 adaptador e integrador após T08 em 1–4.

| Critérios e arquivo exclusivo de RED | Reprodução independente e controle positivo |
|---|---|
| V11-AC04/15/16/18/19/20/21/22 · `tests/v011-authorization.test.mjs` | **1 · P1.** Em `correction(f, 'lost')`, após perder a resposta de GREEN, trocar via `run.save` o `unknown` com `startSettled` por `absent` com `absenceProof` de tipo `not-invoked` e a mesma correlação, apagando o marcador. Comprovar releitura e recusa de `retry-absent` sem débito ou envio. Contrastar reconciliação da sessão original e ausências legítimas. |
| Mesmo grupo e arquivo | **2 · P1.** Em `prepare`, interceptar no `openRun` da CLI só a gravação da coleta do validador ativo. Salvar clone com `FAIL`, dez gates `PASS` e achados preservados. Refazer `responseDigest` por SHA-256 do JSON, `resultDigest` e `recordFailure` com `QUALITY_BLOCKED`. Reler e recusar `request RED filtro` sem preparo, débito ou envio. Contrastar negativo real, revisão e consumo via `retryReason`. |
| Mesmo grupo e arquivo | **3 · P1.** Em `correction`, obter ausência por veto e retirar a duplicidade. Injetar `barrier(f, 'geração')` em `run.confirm` no `openRun` importado pelo binário, preservando o preload de Git. Exigir falha de `retry-absent` antes do débito e envio. Variar confirmação da desistência, disputa, erro autenticado e imitação. Sem falha, confirmar uma única sucessora admissível. |
| V11-AC04/14/15/19/20/21/22 · `tests/v011-reconciliation-effects.test.mjs` | **4 · P1.** Em `pair(f, wrong)`, interceptar `spawnSync` da prova após status 1 e antes do retorno. Retirar temporariamente `base/filtro.mjs` da execução. Exigir saída 1 de `wave resume`, A `COMMITTED`, B `STAGED` e pendência intacta. Contrastar base íntegra e recuperada, continuidade sem duplicação e reversão no destino. |
| Mesmo grupo e arquivo | **5 · P1.** Após `pair(f, wrong)` e retomada legítima com A restaurada e B aplicada, gravar via `run.save` em A `recordFailure` de `PROOF_FAILED` com código textual e digest correspondente. Mudar `evidence` do terminal vinculado de B e recoletar. Comparar gerações, primeira resposta e demais fatos. Exigir `invalid` e conflito persistido, inclusive na repetição. Contrastar observação inconclusiva sem conflito. |
| Mesmo grupo e arquivo | **6 · P2.** Em `sharedGreen(f)`, alterar `evidence` e recoletar RED de A com GREEN ativo. Coletar GREEN com `BLOCKED` e, em outro ensaio, falha. Conferir terminal histórico, vaga liberada, refutação, drenagem e encerramento adverso sem sucessão. Contrastar incerteza e término normal. |

1. **Prontidão pendente.** Requisitos e arquitetura revisam independentemente os cinco documentos e o [modelo de ameaças](plan.md#v011-q136-r2-plan). A coordenação libera RED após resolver lacunas materiais.
2. **RED após liberação.** Autor RED altera apenas os dois arquivos da tabela. Reusar os cenários de `v011-correction` e `v011-rollback` e o padrão `barrier` de `v011-transitions`, sem importar suítes extras. Dublês offline e workers com `Path` no Windows. Exigir seis falhas comportamentais independentes por `ERR_ASSERTION`, inclusive P2. Comparar arquivos, diário, recibos, saldo, vagas, sessões, envios e TAP. Falha de infraestrutura não serve.
3. **GREEN após aceite independente de RED.** Outro autor reproduz e resolve as causas com guardas comuns sem editar testes. Cruzar consumidores e combinações adjacentes com cache, reinício, disputa, falha antes da publicação e do envio e incerteza posterior. Relatar revisão, comandos, provas e limites. Em ambas as fases, limite global de 30 s por prova focal.

   ```sh
   node --test --test-timeout=25000 tests/v011-authorization.test.mjs tests/v011-reconciliation-effects.test.mjs
   ```

4. **Pareceres e liberação pendentes.** Revisores independentes de técnica e requisitos distinguem violações materiais reproduzíveis de sugestões na mesma revisão. Após aprovação independente, a coordenação conduz T12 após T11 com a conferência do [guia](docs/propostas/guia-0.11.0.md#v011-q136-r2-guide) e T13 após T12 com matriz integral nos dois sistemas, piloto, validação independente e decisão de liberação.

<a id="v011-q137"></a>

### Q137 A · matriz focal após `v011-q136-b-check` · rodada 1/2

**Execução local autorizada.** A [decisão do responsável](spec.md#v011-q137-spec) restringe a rodada à candidata no diretório atual e às três causas do [§19.9](contracts/interface-contract.md#v011-q137-contract). Preservar 251 testes, 24 aceites, 13 tarefas, histórico e edições. Sem Git do projeto, delegação, registro privado, instalação, rede externa ou mudança de perfil. A coordenação mantém o Progress e a matriz geral.

**Donos e predecessores.** Manter a [matriz original](#v011-tasks). T01 núcleo após autorização, T04 agendamento após T02, T05 estado e execução após T03/T04, T06 integrador após T05, T07 integração e testes após T06, T08 agendamento e observação após T07, T09 adaptador e integrador após T08. Em todas as linhas, T11 revisores e validação após T09/T10.

| Critérios e trabalho | Prova comportamental e controle |
|---|---|
| V11-AC04/10/15/20/21 · T01/T04/T05/T06/T09 · `tests/v011-publication.test.mjs` | **3 · P1 de requisitos, P2 técnico.** Isolar reserva e desistência. Injetar `EIO` antes da visibilidade e, após publicação, no `fsync` do diretório em Linux ou logo após `rename` em Windows. Exigir `ROUTING_RESERVATION_CONFLICT` e saída 1 na falha de publicação. Conferir geração visível, confirmação, débito e um único CAS por transição tentada. Exigir zero chamadas a `start` antes de confirmar a reserva ou ao desistir e nenhuma segunda chamada após invocar. Variar resposta perdida, confirmação falha, vencedor concorrente e gravação pós-invocação. Contrastar sucesso, veto com desistência confirmada, pedido inválido, erro do integrador, corrupção autenticada e imitação. Conferir reconciliação sem reenvio e recibos herdados de coleta. |
| V11-AC14/19/20 · T05/T06/T07/T09 · `tests/v011-drain.test.mjs` | **4.** Em `shared` e no destino de `worktree`, manter a cópia retirada durante a prova até depois de outra chamada de `wave resume`. Exigir `RECOVERY_REQUIRED`, saída 1, mesma pendência, diário, arquivos e contagem de TAP. Contrastar conflito e corrupção. Repor a cópia original, conferir identidades, retomar e repetir sem duplicar efeitos. Comparar com base íntegra. |
| V11-AC11/15/20/21/22 · T05/T06/T07/T08/T09 · `tests/v011-drain.test.mjs` | **6.** Refutar RED com duas GREEN abertas. Observar A desconhecida duas vezes, com terminal vinculado de B disponível na segunda. Inverter a ordem das sessões e repetir a observação. Conferir prova e correlação de A, histórico de B, vagas 2 → 1 → 0, encerramento adverso único após A e métricas estáveis. Contrastar contradição, falha de confirmação e prefixo divergente fora da drenagem. Excluir novos envios, TAP, aplicação e promoção. |

1. **Prontidão pendente.** Leitores independentes de requisitos e arquitetura conferem os cinco documentos e o [modelo de ameaças](plan.md#v011-q137-plan). A coordenação resolve lacunas materiais e decide a liberação de RED.
2. **RED após liberação.** Autor RED escreve só nos dois arquivos da tabela. Reutilizar `preload`, `reopen` e `startWorktree` de `v011-authorization` quando aplicáveis, `scenario`, `resume` e `taps` de `v011-prefix` e a `fixture` offline de `v011-config`. Usar os casos de `v011-reconciliation-effects` como referência local, pois seus auxiliares são internos. Não duplicar dublês, registrar suítes por importação ou incorporar caminhos externos. Isolar quatro reproduções, duas de publicação, uma de retomada sem base e uma de drenagem. Exigir `ERR_ASSERTION` comportamental em cada uma, sem inspeção de código. Preservar `Path` no worker Windows e margem para o limite global de 30 s por prova focal.

   ```sh
   node --test --test-timeout=25000 tests/v011-publication.test.mjs tests/v011-drain.test.mjs
   ```

3. **GREEN após aceite independente de RED.** Outro autor reproduz RED e corrige os consumidores sem editar testes ou condicionar produção a nomes de cenários. Repetir a prova focal sob o mesmo limite e conferir regressões com a base preservada em Windows e Linux. Registrar revisão, comandos, resultados, limites e eventuais temporários próprios, sem alterar dados preexistentes.
4. **Decisões pendentes.** Pareceres independentes técnico e de requisitos sobre a mesma revisão e provas, distinguindo P1 demonstrável de observações. Somente a coordenação decide incorporar após aprovação independente e comparação de hashes, preservando edições supervenientes. T12 confere o [guia](docs/propostas/guia-0.11.0.md#v011-q137-guide) após T11. T13 segue T12. Piloto e liberação aguardam T11 e as demais condições da matriz.

## Execução da 0.11.1

| Fase | Responsável e dependência | Resultado verificável |
|---|---|---|
| T01–T03 | Coordenação e documentação | Base e inventário preservados, demanda, critérios e fronteiras revistos por requisitos e arquitetura antes de RED. |
| T04–T06 | Preparação em paralelo sobre T01–T02 | Instalação 46A, guias 48A, dublê legado 47A e controle de duplicidade 45C em quatro arquivos de teste separados. Consolidar antes da abertura da onda. |
| T07 | Coordenação após preparação | Conferir prévia, política, simulações, orçamento e pareceres de T03. |
| T08–T10 | Autores RED e GREEN distintos por fatia após T07 | ci45 cobre 45A e 45C, retro49 cobre 49A e 49B, ship47 cobre 47A. Paralelizar por fase com aplicação e prova pelo núcleo. Usar títulos literais da demanda nos testes focais. |
| T11–T12 | Integração, dois revisores e validador independente após T08–T10 | Prova acumulada, suíte completa, confiança Git, Bootstrap, ensaio autorizado 45B sem merge e revisão das cinco issues desde a base. Falta de evidência ou P0/P1 impede entrega. |
| T13–T16 | Coordenação de entrega após T12 | PR de produto com vínculo principal à #45, matriz e três controles. PR de versão separado, autorização humana do SHA, publicação e conferência dos artefatos. |
| T17–T18 | Operador após verificação da release | Ativar a instalação preservando configuração e retorno. Conferir integridade, demonstração e prévias antes do encerramento com evidências. |

## Retrospectiva · fechamento e duplicidades

| Etapa | Responsável | Depende de | Prova |
|---|---|---|---|
| RT-01 | Coordenação e leitores independentes | Demanda confirmada | Contrato §21, compatibilidade e modelo de ameaças |
| RT-02 | Autores RED e GREEN de fechamento | RT-01 | RT-AC1 em tests/retro-follow-up.test.mjs, caminho portátil e CLI, sem rede, retenção e ausência de propostas |
| RT-03 | Autores RED e GREEN de duplicidade | RT-01 | RT-AC2 em tests/retro-duplicates.test.mjs, duplicata prévia e tardia, busca incompleta, criação e repetição |
| RT-04 | Revisores e validador independentes | RT-02 e RT-03 | Testes acumulados, regressão da retrospectiva e documentação, mesmos arquivos de teste, sem alteração da instalação |

O coordenador mantém o plano operacional fora do produto, confere as evidências e registra resultados pendentes sem confundir o encerramento da retrospectiva com a promoção do produto.

### Correções da 0.11.2

| Trabalho | Responsável | Depende de | Evidência |
|---|---|---|---|
| Cobertura da #56 | Autor de testes | Base 0.11.1 | Dois estados do mesmo commit com zero pedidos em tests/ship-legacy-merge.test.mjs |
| Contrato | Coordenação e leitores independentes | RT-04 | Compatibilidade dos consumidores e classificação da correção |
| RED de publicacao | Autor RED | Contrato e cobertura da #56 | A05, A07 e A08 com três falhas de asserção distintas em tests/retro-duplicates.test.mjs. A06 cobre limites e ambiguidades de A05 |
| GREEN de publicacao | Autor GREEN | RED aceito | Mesmos testes aprovados e controles anteriores preservados |
| Integração | Revisores e validador independentes | GREEN | Regressão acumulada, privacidade, pacote e instalação local. CI Windows e Ubuntu sobre cada PR antes do respectivo merge |

## 0.12.0 · Dependências e evidências por fatia

A coordenação delimita o escopo. Leitores de requisitos e arquitetura independentes da autoria conferem os cinco documentos, os [14 critérios](spec.md), a fronteira de ameaças, o [contrato](contracts/interface-contract.md) §22 e seus consumidores antes da primeira onda. Em cada linha o autor RED demonstra falha de asserção pelo comportamento ausente em `tests/v012-<fatia>.test.mjs`, com o título literal do critério. Revisor distinto aceita o RED. O responsável GREEN implementa a fatia preservando o teste aceito. Reutilizar provas existentes. Erros de preparação ou importação não demonstram RED.

| Responsável por fatia | Predecessores | Critérios e prova funcional planejada |
|---|---|---|
| `estado` | Contrato revisado | 1–2 · T02–T04. Variar autonomia ausente, nula e inválida, imposição pelo plano, regra e histórico. Disputar abertura, interromper antes da publicação e durante a preservação da base. Recusar trava viva, alheia ou ambígua. Conferir fatos e sucessão por operação manual e bloquear adulteração de geração antiga |
| `diagnostico` | Contrato revisado | 3–4 · T08. Contrastar asserção, teste inválido, ferramenta e causas contraditórias. Conferir recorte privado, digest e diagnóstico original antes de reverter. Incluir marcador privado |
| `relatorio` | Contrato revisado | 5–6 · T11–T13 e T15. Reproduzir o cenário de 35 s com intervalos empatados, reserva inativa, repetição e refutação. Variar relógio, custo e tipo. Entregar a `balance` reentrada com motivo estruturado e depois sem origem. Conferir 35 000 ms locais, 9 000 ms de recuperação, retrabalho 1 ou desconhecido e incidente em aberto |
| `recuperacao` | `estado`, `diagnostico`, `relatorio` | 7–8 · T06–T10. Verificar base do RED em ambos os modos e queda após novo aceite. Corrigir A preservando B, variar prova de C e renovar controles. Duplicar falha e coleta, distinguir ausência de incerteza, atingir cada limite isoladamente e editar entre conferência e restauração |
| `painel` | `estado`, `diagnostico`, `relatorio` | 9–10 · T13–T14. Variar de quatro para cinco ciclos comparáveis. Simular destino errado, duplicata, atraso, perda de confirmação, indisponibilidade e reconstrução. Comparar despacho, saldo e entrega com painel desligado |
| `conducao` | `recuperacao`, `painel` | 11–13 · T01–T05, T07, T11, T14 e T15. Incluir planos v1, v2, inválido e ID duplicado. Comparar digest e recibos com operação manual em A/B/C e recurso disputado. Injetar quedas, revogação após reserva, redução em correção, decisão obsoleta e promoção interrompida. Simular 20 min ativos, onda mista, 120 s incertos e Ctrl+C. Repetir leitura após entrega e término de outro ciclo. Conferir relatório e F9 sem sessões nem escrita, Ship e retrospectiva separados |
| `distribuicao` | `conducao` | 14 · Conferir superfície funcional da lista explícita do pacote, módulos, comandos, documentação em português e inglês e exemplo local sintético. Excluir materiais privados e de piloto. Preservar versões |

**RED de `estado`.** Em `tests/v011-terminal.test.mjs`, alterar somente a chave fictícia de `checkClosure` de `rule: 1` para `rule: f.state().routing.rule`. Preservar todas as asserções e os casos sintéticos da regra 1 em `v011-waves` e `v011-history`. Em `tests/v012-estado.test.mjs`, provar que `recommendCapacity` separa os históricos das regras 1 e 2. Com quatro encerramentos favoráveis da regra efetiva e um da outra, a amostra permanece em quatro e a capacidade inicial fica na base. Com o quinto encerramento favorável da mesma regra e picos suficientes, conferir a elevação em `auto`. Manter filtros, classificação e limites vigentes.

Usar relógio controlado, barreiras de concorrência, alvos descartáveis e adaptadores simulados. A integração requer revisões técnica e de requisitos e validação independente dos dez controles na mesma revisão. Revalidar leitores anteriores, comandos legados e distribuição extraída. A coordenação conduz ensaios e CI separadamente. Provas ausentes, P0/P1 ou gravidade alta ou crítica impedem liberação. Manter P2/P3 em acompanhamento. A autorização desta etapa cobre a entrega local.

**RED de `recuperacao`.** Na mesma fatia, usar `tests/v012-recuperacao.test.mjs` para o retorno de GREEN a RED (critério 7) e `tests/v012-seletiva.test.mjs` para a preservação das fatias independentes, a revalidação das dependências e os limites de recuperação (critério 8).

**T14 em `painel`.** Em `tests/v012-painel.test.mjs`, simular a saída de `paseo-progress show` com e sem a linha `Question mode` entre `Worktree` e o título, e com e sem etapa no ticket. Na reconexão, distinguir o sufixo de horário da CLI (por exemplo, `, reported just now`) do detalhe de `Progress`. Confirmar que a mesma visão não gera outra atualização e que um destino ambíguo ou divergente continua bloqueado.

### Provas de correção na mesma entrega local

Usar na ordem os títulos literais dos [casos de regressão](spec.md#casos-de-regressão-da-0120). O núcleo executa RED e GREEN. Em RED exigir `ERR_ASSERTION` nos títulos da fatia, sem omissões ou outras falhas. Preservar os testes aceitos e os limites vigentes.

| Fatia e dependência | Prova complementar |
|---|---|
| `vinculo` · contrato revisado | 1–2 · T06–T08, T11. Em `tests/v012-vinculo.test.mjs` recusar conclusão solta com digest coerente e controle de outra tentativa. Reutilizar o caso legítimo de `v012-recuperacao`. Em `tests/v012-relatorio.test.mjs` usar o classificador real ou o motor até F9 e `balance`. Conferir as duas reentradas após esclarecimento, origem global, ausência sem duplicação e motivo desconhecido na contradição ou refutação. |
| `painel` · contrato revisado | 3 · T14. Em `tests/v012-painel.test.mjs` intercalar dois processos com barreiras e transporte simulado comum. Atrasar a substituição antiga, conferir o detalhe final e contar envios da mesma visão. Reusar os casos de falha e retomada. |
| `limites` · após `vinculo` e `painel` | 4–6 · T03–T04, T09–T10, T15. Em `tests/v012-limites.test.mjs` contar coletas com resposta lenta e despertar no teto. Conferir vaga, intenção e códigos de processo para esgotamento, conflito, pausa e consulta após interrupção. Contrastar promoção interrompida com falha conjunta de GREEN válidos até `balance`. Reusar as provas de atividade longa, onda mista e cancelamento. |
| `retomada` · contrato revisado | 7 · T06–T07. Reusar em `tests/v012-relatorio.test.mjs` a validação bloqueada. Refutar a causa antes de `retry-absent` e conferir que não há nova intenção nem sessão. Em outro ramo, refutar após o envio e comprovar coleta sem aplicação nem integração. Preservar o caso de repetição válida. |
| `retomada` · contrato revisado | 8 · T09. Em `tests/v012-vinculo.test.mjs`, usar rota curta, teto 9 e dois GREEN independentes com `PROOF_FAILED`. Confirmar `invalid_test` em A e pedir RED de A. Restam 5 intenções e são necessárias 6 (RED e GREEN de A, GREEN de B e três controles globais). Exigir recusa com aceite intacto e quatro intenções. Preservar a disputa entre dois RED `BLOCKED` em `v011-waves`. |

Em RED de `vinculo`, preservar em `tests/v011-reconciliation-effects.test.mjs` o diagnóstico impossível e a refutação de B em alvo descartável da regra 1, com nova CLI. Provar que a regra 2 recusa substituir o diagnóstico sem alterar a geração. Em RED de `limites`, incluir `examples/plano-012.json` entre os exemplos obrigatórios em disco e no manifesto de distribuição conferidos por `tests/package-routing.test.mjs`, ajustando a mensagem. Preservar a prova offline e a distribuição mínima de `routing-config` sem painel. Renovar as duas revisões e a validação na mesma revisão integrada.

<a id="v013-provas"></a>

## 0.13.0 · Sequência e provas de #60 e #61

Usar a numeração da [especificação](spec.md#v013-impacto-memoria), o [contrato comum](contracts/interface-contract.md#v013-contrato) e as [decisões de E0](plan.md#v013-plano). Conferir a lista esperada do cadastro em leituras independentes de requisitos e arquitetura antes do RED. A revisão do desenho não substitui a prova da implementação.

| Dono | Depende de | Critérios | Fontes e provas principais |
|---|---|---|---|
| E1 · `referencias` | SDD revisado | 1 | `core/references.mjs` · T04, T08, T12, T14 |
| E2 · `mapa` | referencias | 2 e 3 | `core/impact.mjs` · T01–T05, T14 |
| E3 · `memoria` | referencias | 4 e 5 | `core/memory.mjs` · T06–T10, T12–T14 |
| E4 · `cobertura` | mapa | 6 e 7 | `core/impact-coverage.mjs` · T02, T04, T11, T14 |
| E4 · `operacao` | cobertura e memoria | 8 a 10 | `bin/factory.mjs`, `core/factory-cli.mjs`, `core/factory-plan.mjs`, `core/factory-dispatch.mjs` e `core/routing-operation.mjs` · T02, T04, T08, T11, T15, T17 |
| E4 · `distribuicao` | operacao | 11 | `package.json`, dois READMEs, seis guias e duas skills listados em `plan.documentation` · T15–T17 |

Para cada dono usar `tests/v013-NOME.test.mjs`, substituindo NOME pelo identificador literal da fatia. Em RED usar `node:test`, título exato de cada critério e falha `ERR_ASSERTION` observável. Antes do import dinâmico de módulo novo, afirmar sua existência dentro de cada caso e em seguida conferir comportamento real. Aceite independente da prova antes de GREEN. Manter testes aprovados e restringir a implementação aos fontes da linha. Em `shared` o núcleo aplica e testa as propostas. A prova conjunta das fatias deve caber em 30 s, cada caso em 25 s. Evitar processos redundantes, esperas frágeis e testes ignorados. Reutilizar regressões existentes e separar qualificação externa da prova rápida.

### Matriz de aceite

| Caso | Estímulo | Evidência exigida |
|---|---|---|
| T01 · 60.1 | Cadastro, multilinha, import de efeito lateral, reexportação e dois caminhos até o mesmo consumidor | Conferir conjunto, distância, linha, hash, risco, mudança, teste e certeza. Uma entrada por componente, prova reconstruível e nenhum efeito do módulo. |
| T02 · 60.2 | Dinâmico, homônimos, comentário, string, template, regex e expansão de escopo | Sem falsos fatos. Lacunas localizadas. Recusa e resposta favorável sem nova autorização mantêm perímetro. Com mapa repetir resposta idêntica e rejeitar divergência em `answer` e antes do despacho. Sem mapa conservar resposta permitida. |
| T03 · 60.3 | A/B/C, leitura comum, recurso exclusivo, fonte duplicada, teste com dois donos e ciclos | A+C com capacidade dois, B após A. Serializar recurso comum. Recusar grafo inválido antes de reserva, envio ou gasto. Ciclo só de imports termina com diagnóstico. |
| T04 · 60.4 | Editar contrato, trocar arquivo sob abertura, excluir consumidor, incluir importador e mudar decisão | `IMPACT_STALE` na prévia, `begin`, `run` e resposta divergente, sem detalhe privado, débito ou geração indevida. Exibir alcance antigo e novo. Reconfirmar e abrir plano atualizado. Alteração alheia ao recorte sozinha não vence o mapa. |
| T05 · 60.5 | Tecnologia não suportada e serviço externo | Sem índice nem Git, mostrar local e ação. Exigir prova para confirmar vínculo manual. |
| T06 · 61.1 | Construir em P e consultar em outro processo com confirmação atual | Recuperar D1, origem, trecho e vigência sem reconstruir. Conferir ordem, limites UTF-8 e H1 separada só a pedido. |
| T07 · 61.2 | Editar ou apagar D1, substituir por D2, retirar D2, reconstruir e revogar autorização sem editar bytes | Descartar prova vencida. Somente D2 enquanto vigente. Nunca ressuscitar D1 nem usar aprovação de outra edição. |
| T08 · 61.3 | P e Q, índice copiado, consentimento vencido, de sessão anterior ou ausente e instrução disfarçada | Nenhuma mistura ou mudança em permissões, configuração, envios ou saldo. Seguir diretamente. Conferir ausência de excerto em estado, alinhamento enviado, progresso e F9. |
| T09 · 61.4 | D2 e D3 incompatíveis com limite 1, índice corrompido ou ausente | Conflito antes do corte. Sem derivado íntegro, aviso e resultado vazio. Reconstruir sem apagar dúvida nem mudar produto. |
| T10 · 61.5 | Remover ID consultado duas vezes e reconstruir com e sem autorização | Remoção idempotente na geração. Origem e história intactas. Reentrada apenas quando novamente autorizada. |
| T11 · Delta | Omitir exportador, remover import ou acrescentar dependência em GREEN, em `shared` e `worktree` | Confrontar as duas revisões. Quebra aponta linha causal. Lacuna isolada fica em REVIEW e bloqueia VALIDATE sem falsa falta de acesso ou reenvio. Com prova suficiente demonstrar aprovação. Em `shared` provar comparação sem Git. Antes da promoção em `worktree`, provar sucesso de `impact compare` com vínculo íntegro e Git local apenas em leitura. Trocar o vínculo da base ou da árvore global mantendo o inventário idêntico, antes ou durante a comparação. Exigir `WORKTREE_BASE_MISMATCH` e `result:null` tanto na troca quanto na ausência de prova de posse. Repetir após reentrada. Após promoção e limpeza das árvores, provar sucesso pela raiz e pelo recibo sem Git. |
| T12 · Confiança | Fonte proibida, link, junção, troca durante leitura, manifesto adulterado, credencial sintética, dado pessoal fictício e comando como decisão | Nenhuma leitura externa dirigida pelo índice, execução, exposição ou escrita no produto. |
| T13 · Persistência | Dois escritores, remoção durante leitura, queda antes da troca, truncamento, permissão insuficiente e diretório de run preexistente | Versão íntegra ou indisponibilidade segura. Inventário, histórico, checkpoints e trava do integrador intactos. |
| T14 · Custo | Abaixo, no limite e acima de cada teto. Enumerar 511, 512 e 513 módulos. Grafo largo, diamante e ciclo | 512 itens por coleção v2 se couberem. Excesso de análise dá `IMPACT_LIMIT` sem comprovante. Preservar erro de plano inválido. Uma extração por fonte por guarda, nova prova após troca. Conferir externamente leituras, tempo, bytes, prompt e crescimento do checkpoint. |
| T15 · Base | Planos sem mapa, regras 1 e 2 nas rotas suportadas, falha, cancelamento, sessão longa, prova refutada, saldo e `retry-absent` | Comparar saídas, decisões, ordem, contagens e efeitos com a base, normalizando apenas IDs variáveis e horários. Preservar relatório, F9 e autorizações. |
| T16 · Pacote | Extrair em local limpo com espaços e sem dependências instaladas. Ensaiar leitores em cópias distintas | Conferir versão, demo, comandos, idiomas, módulos, guias e ausência de dados privados. 0.12.0 recusa plano novo antes da reserva. Candidata lê execução antiga. Provar seleção do executável no retorno e documentar separadamente risco da chamada direta antiga. |
| T17 · Jornada | Pedido em português com mapa, memória, ambos ou nenhum. Expansão, edição antes do uso e remoção do índice após congelar | Sem JSON manual ou perguntas técnicas repetidas. Decidir ampliação antes de incorporá-la. Invalidar conclusão vencida, preservar mapa congelado e respeitar paradas em `manual`, `advance` e `recover` sem envio duplicado. |

### Qualificação e decisões de entrega

E5 exige regressão de alinhamento, armazenamento, grafo, ondas e série `v012`. Na candidata integrada conferir os exemplos da CLI e executar `node --test tests/documentation.test.mjs tests/package.test.mjs tests/package-routing.test.mjs tests/v012-distribuicao.test.mjs`. Conferir links, renderização, significado nos dois idiomas e arquivo distribuído. Registrar falhas de ambiente e limites. Comparar pareceres técnico e de requisitos e validação dos dez controles na mesma revisão. Repetir provas afetadas após mudança.

O coordenador cuida da suíte completa, ensaios de instalação e retorno, qualificação do pacote e piloto externo, inclusive resultado inconclusivo. Sem alegar ganhos antecipados. Aceite exige os dez casos das issues e T11–T17 sem regressão ou bloqueio pendente. E6 depende de decisões próprias para integração, versão, publicação e ativação. Esta entrega local não as concede.

<a id="progress-provas"></a>

## 0.13.0 · Provas do Progress automático (#78)

Trabalho local de risco alto. Antes de RED, os leitores independentes de requisitos e arquitetura conferem [critérios 1–4](spec.md), [plano e ameaças](plan.md), esta matriz, [§24](contracts/interface-contract.md#progress-automatico) e [uso pela CLI](docs/cli.md#acompanhar-pelo-progress) contra os produtores e consumidores. Preservar os controles anteriores. As linhas abaixo são provas a realizar.

| Caso e responsável | Aceite e verificação |
|---|---|
| T18 · `painel` | 2 · Simular pastas iguais e distintas, título e número iguais em outro painel, com e sem etapa e `Question mode`. Conferir pasta, argumentos e detalhe. Trocar pasta física, edição, marca, título e ticket. Duplicar a marca ou número, deslocar a marca para o detalhe, fechar o painel e truncar a resposta. Exigir zero substituições indevidas. Disputar o destino entre processos e repetir com o sufixo temporal |
| T19 · `painel` | 1 · Projetar a onda mista A/B/C da especificação e uma lista extensa. Inspecionar estados, papéis, ações, contagens, limite de tamanho, bloqueios, dependências, vagas e saldo. Injetar marcadores privados nos campos livres. Variar quatro e cinco ciclos comparáveis, duplicata, refutação e ensaio. Conferir mediana, extremos, unidade e tamanho da amostra |
| T20 · `conducao`, após `painel` | 3 · Exercitar a instrução do coordenador com CLI simulada, reserva automática, pastas distintas, abertura `run` e `begin`, `resume` manual, avanço e coleta por ondas, decisões, bloqueio, correção e promoção. Conferir também avanço autorizado, redução de autonomia e caminho explícito anterior. Comparar sessões, decisões, orçamento e vagas com a condução sem painel |
| T21 · `conducao`, após `painel` | 4 · Variar vínculo ausente, parcial ou antigo, lançador ausente, demora, resposta incompleta ou perdida e substituição da geração durante `show`. Verificar que não há despacho ou recuperação por efeito do painel. Comparar saídas, códigos, recibos e relatório local. Provar zero chamadas em consultas, inclusive `report --f9`. Retomar sem repetir detalhe já visível |
| T22 · coordenação e revisores, após integração | 1–4 · Conferir instrução distribuída, exemplos, guias, duas línguas e CLI do pacote em perfil fictício. Coordenação demonstra em ticket autorizado a atualização com pastas distintas. Na candidata conjunta, reconciliar interfaces da CLI, rodar os controles das três issues e obter os dois pareceres independentes e a validação na mesma revisão |

Em `tests/v013-painel.test.mjs` agrupar T19 no critério 1 e T18 no 2. Manter a prova de T20 (critério 3) em `tests/v013-conducao.test.mjs` e a de T21 (critério 4) em `tests/v013-retomada.test.mjs`. Preservar o corpo e o título dos casos originais. Executar os dois arquivos de forma independente e em paralelo, sem registro duplo, com duas regressões por arquivo e o cancelamento junto de T21. Usar um `test` por critério de cada rodada com o título literal, sem subtestes. O autor RED prova `ERR_ASSERTION` pelo comportamento ausente, inclusive conferindo export antes do uso. Revisor distinto aceita RED. GREEN preserva os testes. Usar somente dados fictícios, transporte injetado ou CLI simulada em pasta temporária. Nenhum agente de implementação ou teste acessa o painel real. O núcleo aplica e executa as propostas em `shared`.

Na segunda rodada, conferir as quatro regressões do [§24](contracts/interface-contract.md#progress-automatico) com resultados esperados independentes da projeção.

- **T19 e T20.** Com `TOOLING` confirmado, conferir a orientação de reparo pelo operador do ambiente e a ausência de `request` e de texto privado.
- **T20.** Provocar divergência de inventário na retomada manual. Comparar o detalhe com a recusa da CLI na mesma geração. Exigir reconciliação pela coordenação seguida de retomada, sem sugerir avanço ou promoção.
- **T21.** Simular um filho que ignora o primeiro cancelamento. Conferir o encerramento forçado, o término da CLI e a preservação do resultado local.
- **T18, T20 e T21.** Comparar vínculo explícito sem ticket ou com chave duplicada, reserva automática parcial e contexto ausente. Exigir zero chamadas ao painel e aviso somente no caminho explícito elegível.

Em T22, o núcleo também executa `node --test tests/documentation.test.mjs tests/package.test.mjs tests/package-routing.test.mjs tests/v012-distribuicao.test.mjs` e reproduz os exemplos da CLI com o pacote. Requisitos confere a orientação e os limites nos dois idiomas. Revisão técnica confere exemplos, links, permissões comuns, Windows e Linux, privacidade e compatibilidade. Registrar evidência, limitações e impacto por caminho no relatório de qualidade. A coordenação responde pela validação conjunta e pela demonstração autorizada.


<a id="monitor-014"></a>
## Monitor · trabalho e prova por fatia

Os IDs seguem a ordem dos [critérios](spec.md#monitor-014). A coluna de predecessoras rege a integração. O dono de RED é test-author e o de GREEN é o implementador autorizado pelo plano, backend-developer por padrão. Cada linha reserva exclusivamente os arquivos de RED e GREEN indicados. A coordenação conserva o aceite independente e a ordem das integrações. `@` expande para `plugins/fabrica-monitor/`. O [contrato §25](contracts/interface-contract.md#monitor-014) é a fonte comum para fixtures e interfaces.

| Nº e ID | Predecessoras | RED | GREEN |
|---|---|---|---|
| 1 · leitura | — | `tests/v014-leitura.test.mjs` | `core/monitor-reader.mjs` `core/store.mjs` |
| 2 · instalacao | — | `tests/v014-instalacao.test.mjs` | `core/monitor-install.mjs` `install.mjs` |
| 3 · modelo | — | `tests/v014-modelo.test.mjs` | `@shared/model.ts` `@shared/contract.ts` `@shared/checks.ts` |
| 4 · projecao | leitura | `tests/v014-projecao.test.mjs` | `core/monitor.mjs` |
| 5 · tempo | leitura | `tests/v014-tempo.test.mjs` | `core/monitor-history.mjs` |
| 6 · visual | modelo | `tests/v014-visual.test.mjs` | `@client/Views.tsx` `@client/Flow.tsx` `@client/theme.ts` |
| 7 · servidor | projecao, tempo, modelo | `tests/v014-servidor.test.mjs` | `@index.server.ts` `@server/service.ts` `@server/reader.d.ts` |
| 8 · cliente | visual, servidor | `tests/v014-cliente.test.mjs` | `@index.client.tsx` `@client/Monitor.tsx` |
| 9 · guia | instalacao, modelo | `tests/v014-guia.test.mjs` | `README.md` `README.en.md` `docs/arquitetura.md` `docs/catalogo.md` `docs/installation.md` `docs/cli.md` `docs/paseo.md` `docs/recovery.md` `docs/metrics.md` `ROADMAP.md` `docs/monitor-ensaio.md` `@OVERVIEW.md` |
| 10 · pacote | cliente, guia | `tests/v014-pacote.test.mjs` `tests/v013-distribuicao.test.mjs` | `@server/reader.js` `package.json` `scripts/build-monitor.mjs` `@paseo-plugin.json` `@package.json` `.github/workflows/ci.yml` |

### RED e GREEN

1. Cada teste novo usa `node:test` e `node:assert/strict`. Copiar exatamente a frase do critério como título literal em `test('…', …)`, sem número, prefixo, variável ou ponto adicional. O teste deve carregar mesmo quando o módulo ainda não existe. Verificar o arquivo dentro do teste e usar `assert.fail` se faltar. Importar dinamicamente depois da verificação. Propagar erros internos. Demonstrar falha funcional antes do aceite de RED e êxito com as mesmas asserções em GREEN.
2. Para TS e TSX resolver esbuild por `createRequire(new URL('../plugins/fabrica-monitor/package.json', import.meta.url))('esbuild')`. Usar `build({entryPoints:[entry],bundle:true,write:false,format:'cjs',platform:'node',jsx:'automatic',plugins:[mocks]})`. Resolver via plugin de teste as fronteiras do host, hooks, JSX, primitivas React Native e leitor gerado quando ainda ausente. Avaliar outputFiles em memória com dependências controladas. Exercitar funções, árvore, eventos, limpeza e integrações reais da fatia. Nunca carregar RN real em Node. Zod e seletores reais. Sem atalhos por inspeção de fonte onde há comportamento.
3. Pacote e modelo compartilham Vitest da raiz. Em `@shared/checks.ts` exportar por padrão a configuração `{test:{include:['shared/checks.ts'],globals:true,passWithNoTests:false}}` e registrar casos de esquemas e seletores apenas sob globais de teste disponíveis, tipadas via import de tipo. Assim o mesmo arquivo funciona como configuração e suíte, sem importar runtime Vitest na configuração ou no plugin. Executar a partir do pacote com `vitest run --config shared/checks.ts --no-cache` pelo script npm de §25. Preservar a descoberta anterior da raiz.
4. Usar transições legais e adaptadores determinísticos das bases P, G, H, M da matriz. Falhas apenas em cópia temporária ou por injeção. Rede, CLI real do Paseo, escrita no host, mensagens e instalações reais são proibidas nos testes. Simular somente as fronteiras, nunca o resultado a provar. Descartar temporários e cancelar todos os recursos. Para GREEN entregar o comportamento completo, sem stubs, dados do protótipo, testes ignorados ou afrouxamento de validadores.
5. Iniciar leitura, instalacao e modelo independentemente. Projecao e tempo podem avançar em paralelo sem importação mútua. Visual usa o modelo e callbacks. Guia não espera o pacote para definir o roteiro. Servidor consome a declaração do leitor e o adaptador em memória até o build. Cliente usa os contratos compartilhados. O pacote entrega o leitor gerado como payload explícito de GREEN. O teste regenera somente em temporário (§25.8).

Exemplo mínimo para a primeira fatia, a completar com os casos adversos abaixo. `root` é um diretório temporário vazio criado no próprio teste.

```js
test('Lista e lê somente cortes íntegros autorizados sem criar arquivos e isola legado e corrupção', async () => {
  const url = new URL('../core/monitor-reader.mjs', import.meta.url)
  if (!existsSync(url)) assert.fail('Falta core/monitor-reader.mjs')
  const { listMonitorRuns } = await import(url.href)
  assert.deepEqual(listMonitorRuns(root), [])
  assert.deepEqual(readdirSync(root), [])
})
```

### Provas cruzadas da revisão de arquitetura

Cada dono acrescenta as asserções no teste já reservado. O RED usa apenas o contrato e fixtures locais. Em GREEN integrar consumidores reais quando as predecessoras estiverem disponíveis. Os nomes de função, entradas, saídas e limites estão no §25 em vigor. Não criar arquivo auxiliar, mudar outra fatia ou usar o plugin instalado como dependência do teste.

| Donos e casos | Prova a reproduzir |
|---|---|
| leitura e projecao · C11 C15 | Na cópia compatível com versão 7, conferir `frames.length === 1`, `frames[0].version === 7`, edição nula, zero transições e resumo de 7 por padrão e explicitamente. Pedir 1 resulta em MISSING. Na cadeia full quente, recuperar todas as versões inclusive além do orçamento de bytes. Não aceitar elo adulterado. |
| modelo e servidor · C03 C13 C16 C34 | No SDK local real verificar nomes minúsculos e `permissions:['workspace.read']` em cada RPC e assinatura. Usar simuladores para o host. Provar êxito sem conta ou sessão, objetos de contexto recriados, alteração irrelevante da lista, enumeração paginada e negativa sem API autorizada. Dois contextos disjuntos trocam alvos e cursores sem obter qualquer linha, total ou destino alheio. Revogar entre as duas enumerações, em batida inalterada e antes do gesto. Variar conta, sessão, chave de instância, filtros e prazo. A outra assinatura continua íntegra. |
| modelo, servidor e cliente · C11 C13 C16 C23 C24 C27 | Contar chamadas ao leitor, confirmações, RPCs, páginas e descartes. Em 101 gerações estáveis, 1–50, 51–100 e 101 exigem três obtenções de Cut e três confirmações finais no replay. Avançar e voltar localmente não gera leitura por passo. No nono bloco expulsar o menos usado. Distinguir 500 eventos de 500 gerações. Provar reuso só com prefixo conferido, adição de ponta sem deslocamento, rejeição de troca de prefixo ou cursor, suspensão, expiração e limpeza isolada. Zod e Vitest rejeitam página fora de ordem, maior que 50, vazia sem reuso ou com campo privado. |
| tempo, modelo, servidor, visual e cliente · C10–C12 C29 | Montar H com D já em espera. Para W2 selecionar B e C às 14h09, integrar às 14h24 e comparar `monitorWaveWindow`, `monitorTiming`, `monitorBalance` e o detalhe do mesmo corte. Exigir `900000` ms de dependência parcial, só início truncado, dois links corretos e pausa humana separada. Variar término posterior, espera aberta, marco ausente, relógio regressivo, término adverso e corte anterior à integração. Impedir uso de fato futuro e ranking de espera aberta. |
| guia, instalacao e pacote · C17 C18 C31–C34 | Provar que o manifesto omite permissões e o instalador não responde pelo dispositivo. No pacote temporário comparar também `listRunIds`, janelas, balanço e projeções paginadas com as fontes. Registrar o alcance restrito da extensão de exemplo e manter decisões humanas pendentes. |

### Oráculos mínimos

1. **leitura** (C03 C13 C15 C17). Em P e H, comparar inventários antes e depois de listar vazio, abrir corte e reler com cache quente. Trocar ponta e edição, inserir temporário, elo inválido e atalho. Conservar outro alvo válido e restringir legado a resumo.
2. **instalacao** (C17 C18 C31–C34). Simular terminal, inventário mutável, recusa em cada pergunta, registro alheio, ausência de versão, timeout antes e depois de cada efeito, reversão própria e automação. Comparar argv, ordem, stdout, stderr e códigos com install.
3. **modelo** (C01 C02 C13–C16 C25–C27). Usar dois clientes e dois hosts homônimos. Ordenar empates e nulos, buscar nucleo, deduplicar razões, avançar relógio até 15 s, pausar, trocar edição, perder acesso e voltar com resposta antiga. Recusar campo extra em profundidade.
4. **projecao** (C04–C09 C15–C17 C25 C28). Comparar G completo e curto com reportView. Verificar reserva, incerteza, coleta, reabertura, promoção interrompida e recibo após mudança do alvo. Injetar sentinelas privadas. D conta uma vez.
5. **tempo** (C07 C08 C10–C13 C26 C28 C29). Comparar cada prefixo de H com os marcos do motor, cruzar página 50, refutar fato e regredir relógio. Em M comparar 4 e 5 ciclos com estimateRemaining. Conferir intervalos de 10, 20, 3 e 15 min conforme §25.
6. **visual** (C04–C12 C19–C22 C24–C30). Inspecionar árvore e acionar controles com host simulado nas 11 larguras, temas e fonte dupla. Percorrer junção, comparação, foco, legenda, pausa, filtro, detalhe e retorno. Medir uso e acessibilidade separadamente no cliente.
7. **servidor** (C02 C03 C09 C11 C13–C18 C23 C24 C27 C28 C34). Capturar handlers e injetar dois contextos, relógio e observador. Revogar entre leitura e push sem mudar geração, trocar cursor e sessão, perder aviso, abortar durante configuração, comprovar zero recursos e nenhuma fuga.
8. **cliente** (C01–C03 C09 C11 C13–C16 C18–C28 C30 C34). Exercitar contribuições registradas, 0/1/várias ativas, troca de host durante replay e gesto, tela suspensa por 2 min, fallback sem sobreposição, expiração do selo, ausência de navegação e limpeza ao desmontar.
9. **guia** (C01–C34). Conferir caminhos, exemplos, equivalência PT/EN e registro por caso e plataforma, inclusive recusas e provas técnicas de C22 e C30. Separar roteiro, medição e decisão.
10. **pacote** (C15–C18 C23 C24 C31–C34). Em RED, preservar título e provas de `tests/v013-distribuicao.test.mjs`. A única edição permitida nesse arquivo é acrescentar ao `publicJson` de `assemble()` os três caminhos literais de §25.8. Executar juntos os dois testes da linha 10. A regressão deve passar e o título literal do critério 10 deve falhar com `ERR_ASSERTION` em `tests/v014-pacote.test.mjs` (`assert.fail` se faltar o script ou o leitor). Em GREEN ambos devem passar diretamente sobre a revisão aplicada, antes de qualquer regeneração no produto. Na prova temporária, comparar os bytes do leitor versionado e o comportamento das fontes e do artefato, inclusive em falhas. Exercitar a montagem por `--dist-dir` e conferir versões, dependências, lock, inventário, links e CLI. Verificar também a sequência do CI.

### Integração e aceite

O núcleo executa `node --test tests/v014-leitura.test.mjs` e o equivalente de cada ID. Para pacote usar `node --test tests/v013-distribuicao.test.mjs tests/v014-pacote.test.mjs`. Após a prova direta de GREEN, na preparação da distribuição, regenerar o leitor, executar typecheck, ambas as suítes Vitest, `npm test` e `node --test tests/documentation.test.mjs tests/package.test.mjs tests/package-routing.test.mjs tests/v012-distribuicao.test.mjs`. Incluir regressões de install, v011-waves, v011-correction, v012-relatorio, v012-vinculo, v013-painel e v013-distribuicao. Validar links e CLI em distribuição limpa temporária, conferir equivalência com e sem painel, comparar o delta de consumidores e revalidar dependentes após correção.

Fora da automação, registrar por caso C01–C34 revisão, base, passos, esperado, observado, prova sanitizada, limites, falhas, repetição e responsável pela decisão. C31 e C34 exigem demonstração autorizada separada em host de ensaio com o Monitor da revisão entregue. No Android Emulator registrar separadamente o consentimento em **Configurações > Plugins > Permitir neste dispositivo** e a primeira leitura v1. A decisão sempre cabe à pessoa. Para o ensaio da 0.14.0, o responsável autorizou expressamente o Monitor e a execução do toque no emulador de laboratório. Essa autorização se limita a esse ambiente e não vale para outros dispositivos. Registrar a decisão separada da execução do toque. O ensaio da extensão adaptada de [plan.md](plan.md#monitor-014) não encerra esses casos. C19–C24 e C30 pedem as verificações específicas da [experiência](docs/monitor.md). Não misturar medição nativa, teste técnico de percurso e simulação determinística. Estado inicial de cada prova sem observação é pendente. Não declarar aceite por cobertura documental.

<a id="consolidacao-014"></a>
## Adendo de consolidação local 0.14.0

Usar os [títulos literais 1–6](spec.md#consolidacao-014) e o [§25](contracts/interface-contract.md#consolidacao-014). A ordem abaixo rege esta consolidação. Preservar as provas anteriores, salvo a adição estrita da linha 6. Permanecem os donos de RED e GREEN e os oráculos anteriores, com 3–6 correspondendo a 7–10. `@` indica `plugins/fabrica-monitor/`.

| Nº e dono da fatia | Após | RED | GREEN |
|---|---|---|---|
| 1 · shipfix | insumos locais | `tests/v014-shipfix.test.mjs` | `ship/bin/ship.mjs` `ship/bin/lib.mjs` |
| 2 · posse | 1 | `tests/v014-posse.test.mjs` | `core/monitor-install.mjs` |
| 3 · servidor | 2 e leitura, projeção, tempo e modelo preservados | `tests/v014-servidor.test.mjs` | `@index.server.ts` `@server/service.ts` `@server/reader.d.ts` |
| 4 · cliente | 3 e vistas preservadas | `tests/v014-cliente.test.mjs` | `@index.client.tsx` `@client/Monitor.tsx` |
| 5 · guia | 4 | `tests/v014-guia.test.mjs` | `README.md` `README.en.md` `docs/arquitetura.md` `docs/catalogo.md` `docs/installation.md` `docs/cli.md` `docs/paseo.md` `docs/recovery.md` `docs/metrics.md` `ROADMAP.md` `docs/monitor-ensaio.md` `@OVERVIEW.md` `ship/SKILL.md` `tdd-orchestrator/references/quality-policy.md` `docs/propostas/operacao-014/plan.md` |
| 6 · pacote | 5 | `tests/v014-pacote.test.mjs` `tests/v013-distribuicao.test.mjs` | `package.json` `scripts/build-monitor.mjs` `@paseo-plugin.json` `@package.json` `.github/workflows/ci.yml` `@server/reader.js` |

Os proponentes entregam propostas. Só o núcleo aplica e executa provas. Cada RED novo usa `node:test`, título literal, `node:assert/strict` e `assert.fail` para módulo ausente antes da importação dinâmica. Demonstrar falha por asserção no RED e êxito com as mesmas verificações no GREEN. Usar fixtures descartáveis, sem rede, Git real, instalação, alteração de host ou publicação. Prova rápida por fatia em menos de 25 s. Para TSX, usar esbuild local em memória com mocks do SDK e primitivas nativas, sem importar React Native real no Node.

1. **shipfix** — Reproduzir o adaptador de `tests/v014-ship.test.mjs`. Duplicar o contexto válido em `.omp/approved.json`, omitir o relatório na API e no plano e exigir bloqueio. Conferir pares explícitos, ausência dupla, legado, configuração, exclusão de setup e argumentos de índice antes de setup, incluindo entrada e descendentes.
2. **posse** — Usar o formato de `tests/v014-cli.test.mjs`. Com recibo legítimo, manter o inventário próprio e trocar só a origem individual em atualização e rollback. Variar também bytes e inventário após a pergunta. Conferir ordem das consultas, zero efeitos na divergência inicial, registro e recibo intactos e bloqueio do próximo efeito em troca tardia. Repetir desativação e casos válidos.
3. **servidor** — Exercitar os sete handlers, dois chamadores sem conta exposta, paginação, revogação sem escrita, gesto inválido, prefixos de replay, perda de aviso e cancelamento. Medir leitores, batidas e limpeza em até 5 s.
4. **cliente** — Exercitar as cinco contribuições, seleção e retorno, host homônimo, resposta atrasada, selo, suspensão, consulta de 2 s sem sobreposição, perda de frescor em 15 s e descarte de páginas conforme §§25.6–25.7 e as provas cruzadas.
5. **guia** — Conferir todos os casos C01–C34, paridade PT/EN e o percurso de instalação, hooks, migração sem escrita legada, qualidade, recusas, recuperação e prova por plataforma. Corrigir o padrão antigo no Ship e o mapa do plano complementar.
6. **pacote** — Rodar juntos os dois arquivos do RED. Em `assemble()` acrescentar exclusivamente os três JSON públicos literais de §25.8 a `publicJson`. A regressão passa e o novo critério falha com `ERR_ASSERTION`. No GREEN incluir no payload de `@server/reader.js` os bytes reais de `outputFiles[0].contents` do esbuild local em memória. Provar diretamente antes de regenerar em temporário. Comparar leitor, tipos, versões, inventário, lock e links locais da distribuição limpa.

Na revisão integrada, o núcleo repete as regressões da seção anterior, inclusive as seis fatias preservadas, `tests/v014-transacoes.test.mjs`, `tests/v014-ship.test.mjs`, `tests/v014-cli.test.mjs`, `tests/v014-instalacao.test.mjs` e as seis provas novas. Registrar duração e resultado por grupo, eventuais conflitos e lacunas. Manter separadas as decisões de revisão, validação, promoção local e aceite humano.

## Adendo SDD · Correções finais do Monitor 0.14.0

Acrescentar apenas regressões com `node:test` nos arquivos abaixo, preservando as provas existentes. Cada RED usa o título literal da respectiva linha final de [spec.md](spec.md) e deve falhar por `ERR_ASSERTION` da lacuna real. Reutilizar os simuladores e o esbuild local em memória. Só o núcleo aplica e executa RED e GREEN com as mesmas asserções, offline, sem instalação ou alteração do host. Caminhos GREEN relativos a `plugins/fabrica-monitor/`.

1. **conexao** — `tests/v014-servidor.test.mjs` → `server/service.ts`. Provocar disputa na confirmação, observar 101 → `UNSTABLE` → 103 no mesmo canal e conferir 103 por `monitor.read`. Revogar e cancelar em casos separados. Conferir limpeza em até 5 s. Reter quatro de cinco operações na barreira de leitura da mesma instância, verificar que a quinta só entra ao liberar uma vaga e que todas terminam. Medir operações, nunca pushes.
2. **painel** — `tests/v014-cliente.test.mjs` → `client/Monitor.tsx` e `index.client.tsx`. Simular ambos os erros transitórios com hook `live`, falha inicial e consulta retida. Cruzar 15 s com leitura iniciada antes do prazo, detalhe e navegação pendentes. Conferir retomada sem sobreposição nem efeito tardio. Repetir A → B → A com suspensão, catálogo oculto e ponta 111. Exigir 50 de 101 só em A. Em **Tempo**, saltar e paginar 51 fatos (50 + 1), contando RPCs. Revogar a primeira página durante a segunda, perder o workspace durante consulta e verificar confirmação, defasagem e indisponíveis nas duas listas sem seleção.
3. **lista** — `tests/v014-visual.test.mjs` → `client/Views.tsx`. Renderizar diretamente por props, sem Monitor. Conferir data, aviso textual, contagem positiva e ausência da contagem em zero ou sem props, nos dois layouts e temas, com leitura acessível e resumo preservado.

Revisão técnica e de requisitos na Fábrica. Pareceres sintéticos no esquema aceito, com título de até 80 caracteres e intervalo de até 10 linhas por achado. Revalidar os achados anteriores na candidata. A integração segue sem promoção.

## Monitor 0.14.0 · Fatia única de continuidade

**Critério 1 — Conserva novidades e o limite de replay durante a retomada e recupera o canal após erro transitório**

Após o aceite do adendo, o autor RED amplia os três harnesses com asserções específicas. Usar o título literal acima, sem número, em pelo menos um teste. Reutilizar o preparo existente, sem infraestrutura nova. Manter provas anteriores salvo expectativa contraditória demonstrada. O núcleo confirma falha por `ERR_ASSERTION` atribuível à lacuna.

| RED | Prova adicional | GREEN em `plugins/fabrica-monitor/` |
|---|---|---|
| `tests/v014-cliente.test.mjs` | C02/C03/C11/C14/C27. Conferir 101 → 111 em **Demandas**, retorno e marcação válida. Com hook `live`, receber push após o primeiro RPC de recuperação. Em A → B → A e na retomada, reter `monitor.replay` após confirmar 111. Observar também estados intermediários, abas, batidas e nova suspensão. Liberar a resposta e conferir 50 de 101, sem avanço além de 101, ou descarte após negação ou perda do workspace. Girar o cursor, contar consultas e revogar durante a continuação. | `client/Monitor.tsx` |
| `tests/v014-visual.test.mjs` | C11. Renderizar 50 e 101 com ponta 111 nos dois layouts. Conferir denominador, ações disponíveis antes do limite, bloqueio no fim e compatibilidade sem a propriedade. | `client/Views.tsx` |
| `tests/v014-servidor.test.mjs` | C03/C14. Na mesma assinatura, provocar `UNAVAILABLE`, obter sucesso por RPC e observar nova geração por push sem reinscrição. Conferir espera sem repetição imediata, revogação, cancelamento e teto de quatro. | `server/service.ts` |

Após RED confirmado, o autor GREEN usa os mecanismos existentes nos três arquivos, com tipagem e sem editar testes. Autores entregam só propostas no diretório atribuído, sem executar a suíte. O núcleo aplica e verifica offline tipagem, regressões, retomada com hook `live`, C23 e exemplos do guia. Revisores independentes de requisitos e técnica conferem transições, regressões e limites das provas. Todo achado segue `deep-review/lib/protocol.mjs`, inclusive em recusa, com título de até 80 caracteres e trecho de até 10 linhas.

## Monitor 0.14.1 · Verificação da correção

1. Medir o catálogo completo e a duração por chamada em partidas frias. Comparar respostas anonimizadas sob a mesma autorização.
2. Executar os casos de pausa, retomada, perda de acesso, navegação e indisponibilidade de `v014-leitura`, `v014-servidor`, `v014-cliente` e `v014-visual` no produto construído.
3. Exercitar diretórios, Git e npm, troca após consentimento e reversão em `v014-instalacao` e `v014-posse`.
4. Conferir revisão conjunta, tipos, construção, testes e pacote. Verificar suporte global, carregamento, catálogo e abertura de quadro após implantar a versão autorizada.

## Monitor 0.14.2 · Abertura pelo cabeçalho

1. Reproduzir no Android a abertura de um projeto enquanto há vários na lista e a conversa ocupa a tela.
2. Cobrir em `tests/v014-cliente.test.mjs` o vínculo compartilhado do laço e a retirada e reinscrição do botão.
3. Conferir abertura em dois projetos, repetição sem duplicar abas, comando no computador, catálogo e retorno.
4. Confirmar os controles de revisão e validação, distribuição, instalação e reversão.

## Monitor 0.14.2 · Registro e continuidade

1. Verificar abertura real manual, retomada, chave repetida ou conflitante, perda de visibilidade e leitura offline. Recusar provas avulsas e cadeia inválida.
2. Confirmar no Ship e na release o ID original e o vínculo físico da pasta externa. Cobrir ausência, troca e divergência antes dos efeitos.
3. Comparar catálogo, geração atual e histórico de coordenação com o leitor. Conferir privacidade, estados de espera, falha e encerramento, preservando as provas nativas.
4. Validar os guias e exemplos. Conferir a abertura e a geração final no computador e no Android e registrar quais observações foram possíveis em cada cliente.

## Monitor de gestão

1. **AC-M1** Conferir edição e geração nas transições, sincronizar cada canal e testar recuperação, concorrência e encerramento.
2. **AC-M2** Exercitar planos nativo e manual, revisão, invalidação, dependências e leitura de múltiplos projetos.
3. **AC-M3** Conferir o componente React, a árvore acessível e os controles instalados. Verificar as decisões com históricos conhecidos.
4. **AC-M4** Repetir instalação e atualização, provocar falhas na troca e conferir reversão. Exigir avaliação do gestor antes de substituir a versão em uso.
