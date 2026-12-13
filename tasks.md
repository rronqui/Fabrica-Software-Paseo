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
