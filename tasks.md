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
