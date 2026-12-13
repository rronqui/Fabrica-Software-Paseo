# Tarefas e dependências · F4 a F9

[Plano e critérios comuns](evolucao.md) · [F4](#f4) · [F5](#f5) · [F6](#f6) · [F7](#f7) · [F8](#f8) · [F9](#f9)

**Estado inicial das seis fases · propostas, sem execução.** Cada linha pode virar um ticket. A coluna **Após** contém todos os predecessores diretos obrigatórios, encurtados para o sufixo da fase. Por exemplo, `02 + 03` na F4 exige F4.02 **e** F4.03 concluídas. `Entrada` exige a decisão de abertura e a versão de partida aceita. A linha do gate inclui o fechamento de versão previsto no plano.

## Uso da skill `$fabrica` em cada fase

O coordenador segue o [plano de evolução](evolucao.md) e o [guia do Paseo](paseo.md). A tabela associa as tarefas da fase às ações da CLI instalada. A primeira coluna representa o trabalho no backlog. Os comandos referem-se a uma fatia de comportamento no alvo indicado.

| Tarefa | Ações da Fábrica | Evidência para avançar |
|---|---|---|
| 01 · Alinhamento e SDD | `fabrica begin ALVO ID PLANO.json` em demanda nova. Se houver dúvidas, resolver com `answer`. Na rota completa, usar `prepare` e `collect` para `draft` e depois para `requirements` e `architecture`. | Alinhamento `READY` e especificação aprovada. Usar rota completa para risco alto ou análise estrutural. Preservar a base de leitura antes de RED conforme o guia da versão coordenadora. |
| 02 · RED | `request`, `collect` e `accept` para RED. Conferir o teste, a falha e o parecer de um revisor independente do autor do teste. | Falha pela asserção prevista, teste fixado e decisão justificada com identidade do revisor. |
| 03 · Preparação | Avançar em paralelo apenas com atividades independentes. Registrar decisões no Progress e na issue. | Nenhuma alteração concorrente no inventário da fatia. |
| 04 · GREEN | `request` e `collect` para GREEN com implementador diferente do autor de RED. Finalizar código, refatoração pertinente e documentação autorizada antes de `accept`. | Mesmo teste aprovado e íntegro, revisão verde e justificativa da decisão de refatoração. |
| 05 · Integração | `integrate` fixa a fatia presente no alvo. Conferir o conjunto da fase e usar o pacote candidato nos ensaios. | Revisão atual e escopo conferidos. Não editar o produto entre GREEN aceito e a promoção. |
| 06 e 07 · Revisões | `review` e `collect` para os eixos técnico e de requisitos. Com uma vaga, concluir uma leitura antes da outra. | Dois retornos independentes aceitos para o mesmo conteúdo. |
| G4–G9 · Validação e entrega | `validate`, `collect`, `promote`, `summary` e `status`. O validador também confere os critérios da fase e a revisão agregada. | Promoção vigente, controles da fase satisfeitos e decisão de entrega. A CLI não publica. Usar o Ship para o fluxo Git autorizado e preservar o merge manual da versão. |

**Quando houver várias fatias**, promover cada uma com os dois pareceres e validação antes de reutilizar a mesma árvore. Em `05` conferir as bases, as alterações e a cobertura da fase segundo o [procedimento de consolidação](evolucao.md#como-consolidar-uma-fase). Em `06` e `07` avaliar o diff completo. Aproveitar provas vigentes da última execução somente se cobrirem todos os aceites e o mesmo conteúdo. Registrar os marcos `TECHNICALLY_APPROVED`, `RELEASE_READY` e `RELEASED` conforme o [plano](evolucao.md#estados-de-g4-a-g9).

**Escolha do teste em 01.** Identificar o comportamento ausente e o menor caso capaz de demonstrá-lo. A [prova nativa da versão 0.1.0](../core/proof.mjs) executa `node --test` em arquivos `.test.mjs`. Antes de programar, conferir em qual executor o caso roda, seu tempo de execução e se o alvo permanece intacto. Uma falha de ferramenta exige corrigir o ambiente ou o recorte. Não embrulhar Vitest em um teste Node apenas para obter RED.

| Fase | Prova comportamental da Fábrica | Complemento sem repetir a asserção |
|---|---|---|
| F4 | Seleção da demanda da CLI com dois IDs e alvo temporário | Vitest cobre caminhos explícitos e regressões do Ship |
| F5 | Estender [onda local](../tests/wave.test.mjs) para preservação e retomada | O exemplo acompanhado confirma a leitura por sessões reais |
| F6 | Exercitar a regra de decisão com eventos e registros locais | O PR da fase confirma permissões, evento e integração com `quality` |
| F7 | Exercitar o mapeamento de tipo na abertura e entrega | Vitest mantém a cobertura das convenções anteriores |
| F8 | Simular a decisão de recuperação com tempo controlado | O ensaio local confirma a sequência física de parada e retorno |
| F9 | Estender [resumo](../tests/summary.test.mjs) para deduplicação e dados parciais | Comparar o relatório com os registros dos dois ciclos reais |

Usar a [suíte Vitest existente](../vitest.config.ts) como regressão. Se ela já cobre integralmente um comportamento, reaproveitar a evidência e escolher uma lacuna real para o TDD. Para os casos de CLI, aproveitar a infraestrutura de simulação compatível ou verificar a regra por uma função isolada e observar a integração no ensaio. Conservar a suíte obrigatória do projeto.

## Regras para o coordenador

- Marcar um ticket pronto somente com entradas conferidas, responsável, saída observável e permissão no alvo. Uma decisão pendente bloqueia apenas seus descendentes. Um ticket entregue deve indicar a revisão e onde verificar o resultado.
- Encerrar `01` somente com o aceite da especificação conforme as [regras de SDD e TDD](evolucao.md). Liberar `02` e `03` em paralelo. O autor do teste demonstra o primeiro RED em `02`. A preparação em `03` não altera o comportamento do produto.
- Liberar `04` após os predecessores indicados. Obter GREEN no teste de `02`, refatorar se necessário e repetir RED → GREEN → refatoração para cada regra restante. Cada frente paralela precisa do próprio RED para o comportamento que vai implementar. Em `05` ou após revisão, aplicar o mesmo ciclo a qualquer correção comportamental.
- `05` confere a candidata, guia, exemplos e distribuição. Para novo arquivo de runtime, conferir a lista explícita de [arquivos do pacote](../package.json), instalação e retorno. Liberar `06` e `07` sem escrita no produto. O gate espera ambos. Se houver correção após GREEN aceito, preservar o histórico e abrir nova fatia para o comportamento afetado. Renovar as provas da nova revisão.
- Validador e responsável pelo produto dividem o fechamento. O validador verifica as condições do gate e os [critérios comuns](evolucao.md). O produto registra a decisão e conduz o corte. Um ticket de revisão terminado com achado bloqueante não libera o gate. A validação técnica, o PR comum e a publicação têm resultados distintos.
- As provas abaixo descrevem cenários, sem impor quantidade de arquivos ou de testes. Usar a suíte existente para regressão. Aproveitar o PR e o pacote reais da fase para verificar a entrega, sem criar PRs, serviços ou releases artificiais.

## Primeiro ciclo TDD de cada fase

Os exemplos abaixo orientam a passagem de `01` para `02` e `04`. São propostas de cenários para validar durante o SDD. Registrar a falha **real** ao executar. Se a base já passar, selecionar a próxima lacuna comprovada da fase.

| Aceite | Comportamento especificado em 01 | O que o teste deve detectar em RED | Resultado esperado em GREEN |
|---|---|---|---|
| AC4.1 | Abrir B com provas próprias após A, sem editar a configuração | A abertura de B falha por não aceitar a seleção da demanda ou por consultar a base de A | A abertura usa somente as provas vigentes de B e mantém a configuração intacta |
| AC5.1 | Disponibilizar o original aos revisores depois de GREEN | O leitor não encontra os bytes anteriores sem cópia manual | O leitor acessa a base preservada e o conteúdo confere com o hash inicial |
| AC6.1 | Bloquear PR sem atestação, mesmo com os demais controles aprovados | A decisão de qualidade aceita o evento de exemplo sem registro válido | O evento sem registro é recusado e o mesmo evento com atestação vigente é aceito |
| AC7.1 | Levar uma demanda documental da abertura ao PR | A entrada ou o reconhecimento da branch rejeita o tipo `docs` | A entrega simulada conserva o tipo e o vínculo da issue |
| AC8.2 | Distinguir tentativa de retorno de restauração comprovada | O resultado não sinaliza a recuperação pendente quando o serviço anterior não responde | A implantação falha e informa recuperação pendente e próxima ação humana |
| AC9.1 | Consolidar uma execução repetida sem inventar medições | A consolidação diverge do esperado para um ID repetido com leitura parcial | Uma execução contada, com a medição ausente identificada como desconhecida |

Em `07` e no gate, conferir o vínculo **aceite → tarefa → teste ou prova semântica → resultado → revisão validada**. Para mudança de comportamento, incluir as referências de RED e GREEN. Esses exemplos não substituem os demais critérios da fase.

<a id="f4"></a>
## F4 · Iniciar e entregar com evidências da demanda

**Resultado.** O coordenador seleciona uma única demanda e consegue distinguir sua prova de planejamento da prova de entrega. O repositório não precisa mudar de configuração a cada issue.

**Contrato proposto.** Acrescentar `--run <id>` a `new` e `ship`, alinhado à organização de `plan`. Resolver somente os arquivos da demanda em `.factory/runs/<id>/`, conferindo `context.run_id`. Na entrega por `ship --run`, exigir `context.environment.branch` igual à branch corrente, inclusive o número da issue, no contexto aprovado de forma independente. O planejamento ocorre antes da criação da branch e não exige o nome futuro. Rejeitar combinação ambígua com caminhos explícitos. Preservar chamadas antigas válidas, sem buscar a pasta mais recente, fabricar contexto ou recorrer ao bootstrap após erro. Planejamento e entrega podem atualizar os arquivos correntes, preservando a captura original e o registro da prova anterior. O contexto esperado vem de fonte independente em cada etapa.

| ID | Após | Responsável e saída verificável |
|---|---|---|
| F4.01 | Entrada | Arquitetura e produto · aprovar precedência, identidade, exemplos válidos e inválidos, política legada e rota autorizada para o primeiro corte. |
| F4.02 | 01 | Testes · reproduzir o bloqueio em alvo temporário com duas demandas, configuração inicial antiga e Git/GitHub simulados. Demonstrar a falha do seletor ausente. |
| F4.03 | 01 | Integrador · conferir o histórico inicial de versões, inventariar os consumidores dos caminhos, conferir opção de publicação e preservar pacote de volta. Sem mudanças remotas. |
| F4.04 | 02 | Desenvolvedor · implementar resolução comum no [Ship](../ship/bin/ship.mjs), validar antes dos efeitos e reconferir após atualizar a base. Preservar validação de promoção quando exigida e `plan` somente leitura. |
| F4.05 | 03 + 04 | Integrador · executar A seguida de B sem editar configuração. Usar o histórico desse exercício para conferir bases, aprovações individuais e relatório conjunto. Conferir [guia de entrega](releases.md) e skill atualizados. |
| F4.06 | 05 | Revisor técnico · conferir isolamento dos IDs, troca de base, caminhos explícitos e ausência de criação de issue ou publicação com prova incorreta. |
| F4.07 | 05 | Revisor de requisitos · reproduzir a seleção pelo guia e verificar que chamadas compatíveis e o histórico de qualidade foram preservados. |
| G4 | 06 + 07 | Validador e produto · verificar AC4.1–3 e concluir o primeiro corte conforme o plano. |

**Aceite G4**

- **AC4.1** · O mesmo checkout abre A e B em sequência, cada uma com sua base vigente e seu contexto. O seletor identifica a demanda em planejamento e entrega. Nenhuma alteração manual em `ship.config.json`.
- **AC4.2** · Mesmo com conteúdos idênticos, `ship --run` recusa a prova de B na branch de A antes do commit, push ou PR. Arquivos de outra demanda, base obsoleta ou contexto ausente interrompem a operação antes do efeito correspondente. Uma referência que envelhece durante a atualização não chega à criação da issue. O diagnóstico indica o que reconciliar.
- **AC4.3** · Os caminhos explícitos válidos ainda funcionam. `plan` permanece sem efeitos. Para uma execução, `--run` preserva o [handoff Git](../core/handoff.mjs). Na consolidação de A+B, o relatório integral cobre a base de A até a saída de B e cada aceite aponta para a sua prova. O validador recusa usar apenas o relatório de B para aprovar o conjunto. Reaproveitar [qualidade da CLI](../scripts/ship-quality-cli.test.mjs) e [plano](../scripts/ship-plan.test.mjs).

**Paralelismo e retorno.** F4.03 pode continuar durante F4.04. Um escritor no motor. Se houver regressão, reinstalar a versão anterior e usar o procedimento assistido com provas válidas, preservando os relatórios por demanda.

<a id="f5"></a>
## F5 · Preparar a base antes do trabalho dos agentes

**Resultado.** Revisores recebem os bytes anteriores à mudança e a indicação de arquivos novos mesmo após retomada. O usuário deixa de executar a cópia PowerShell do exemplo.

**Contrato proposto.** Na primeira oportunidade após definir o escopo e antes da primeira escrita no produto, preservar apenas os originais autorizados da fatia em `.factory/runs/<id>/base/`. Comparar com os hashes de `baseline.files`. Identificar ausência original explicitamente. Revalidar antes de despachar. Um caminho permitido pelo coordenador não comprova a leitura pelo agente.

| ID | Após | Responsável e saída verificável |
|---|---|---|
| F5.01 | Entrada | Arquitetura · definir exatamente quais arquivos podem ser preservados, a primeira escrita possível nas duas rotas, a regra de retomada e o tratamento de originais ausentes. |
| F5.02 | 01 | Testes · adaptar o caso de [onda](../tests/wave.test.mjs) para original modificado, arquivo novo e retomada. Demonstrar a falta da base acessível sem intervenção. |
| F5.03 | 01 | Leitor de requisitos · preparar a instrução de leitura dos dois eixos e o roteiro do exemplo [ativos](paseo.md), sem comandos de cópia e com procedimento de recuperação para execuções antigas. |
| F5.04 | 02 | Desenvolvedor · preservar os originais autorizados, validar integridade e garantir retomada sem sobrescrita. Incluir na instrução dos dois revisores os caminhos de leitura e solicitar em `evidence` a diferença verificada em AC5.1, sem antecipar a resposta. |
| F5.05 | 03 + 04 | Integrador · verificar a preparação no fluxo e na instrução de [revisão](../core/wave.mjs). Reexecutar o exemplo com a candidata isolada e retomar o coordenador após encerramento. |
| F5.06 | 05 | Revisor técnico · confirmar que os bytes anteriores conferem, a cópia fica fora do inventário e nenhum envio extra ocorre para base que o coordenador já sabe estar inválida. |
| F5.07 | 05 | Revisor de requisitos · confirmar leitura efetiva nos dois pareceres e uso do guia sem cópia manual, inclusive quando a capacidade exige despacho em série. |
| G5 | 06 + 07 | Validador e produto · verificar AC5.1–3, registrar reservas e reentradas e fechar a versão. |

**Aceite G5**

- **AC5.1** · No exemplo acompanhado, cada parecer identifica o arquivo consultado, um trecho ou comportamento verificável exclusivo da base e a diferença na candidata. Conferir cada relato contra a cópia cuja integridade foi verificada e o conteúdo atual. Registrar os dois IDs de execução e a mesma revisão. Repetir apenas o texto da atribuição ou citar o caminho é insuficiente. Exigir zero cópias manuais e zero reentradas por falta da base no caminho normal, sem elevar `limit`.
- **AC5.2** · A retomada reutiliza cópia íntegra. O inventário distingue um arquivo criado pela demanda de um original cuja cópia se perdeu. Divergência interrompe o avanço sem sobrescrever o histórico nem reconstruir o original a partir de GREEN.
- **AC5.3** · O coordenador respeita arquivos autorizados, capacidade, reservas e separação de papéis. Se apenas o leitor remoto detectar acesso insuficiente, registrar bloqueio e reconciliar a tentativa. Não declarar sucesso com base apenas na existência do arquivo.

**Paralelismo e retorno.** O guia pode evoluir em paralelo ao tratamento dos arquivos. A integração é dona da alteração no texto da atribuição. Na versão anterior, voltar à [preservação manual verificada](paseo.md#preserve-a-base-para-os-revisores) somente com originais comprovados.

<a id="f6"></a>
## F6 · Conferir a revisão da mudança que vai entrar no GitHub

**Resultado.** O check obrigatório detecta PR sem comprovação da revisão correspondente à base e ao conteúdo proposto. O fluxo individual continua possível com revisores independentes.

**Decisão de desenho para este repositório.** O validador verifica as provas originais, separação dos revisores, cobertura do diff e correspondência entre arquivos avaliados e commit. O responsável pelo repositório pessoal atesta esse resultado em um [comentário do PR](https://docs.github.com/en/rest/issues/comments). O check consulta os metadados do GitHub e exige que o ID numérico do autor corresponda ao ID do proprietário do repositório de destino. Uma conta de organização ou mudança de titular exige rever essa regra antes de ativar o controle. O comentário não substitui a validação local nem comprova, sozinho, a independência dos pareceres.

**Registro.** Vincular repositório, número do PR, SHA da base e da ponta, digest do produto revisado, referência da prova, IDs dos dois pareceres, resultado do validador e ausência de P0/P1. Conferir os SHAs contra o PR corrente. O digest identifica o inventário local e deve ser conferido com a prova local. Não comparar esse digest com um SHA Git nem publicar os registros privados. Guardar no resultado do check o ID do comentário e a impressão digital do conteúdo avaliado. Ao substituir uma atestação, referenciar expressamente o ID anterior e a razão da troca. Exigir um único registro vigente para o par de SHAs. Não editar a aprovação anterior para corrigi-la.

**Vigência e merge.** A partir da F6, para os PRs que usam essa atestação, abrir sem solicitar auto-merge e exigir conferência final do mantenedor antes do merge manual. Manter a configuração global intacta. O responsável pelo produto confirma esse limite em F6.01. Se exigir revogação automática com auto-merge, parar antes de implementar e rediscutir a solução. O [CI atual](../.github/workflows/ci.yml) não recebe eventos de comentários. Um resultado verde comprova o instante da checagem. A última leitura e o merge são operações distintas, com risco residual de alteração entre elas.

**Transição sem depender da versão em construção**

1. Em F6.02–05 exercer a regra e o evento de versão localmente. Concluir as revisões F6.06–07 e a validação da Fábrica sem depender do novo check remoto.
2. Em G6, após `TECHNICALLY_APPROVED` e autorização externa, conferir a promoção e o plano do Ship. Usar o caminho assistido para enviar a branch e abrir o PR de produto em rascunho, sem auto-merge. A versão coordenadora anterior solicita auto-merge em `ship`. Não executar esse comando para o ensaio. Preservar issue, evidências e proteções.
3. Observar o check recusar por ausência de registro, com os demais controles aprovados. Publicar a atestação da mesma revisão e reexecutar o check consultando o registro atual. A [reexecução do Actions](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs) usa a revisão do evento original. Se a base ou a ponta mudar, obter uma execução do evento atualizado e renovar a análise.
4. Marcar o PR como pronto, aguardar o CI correspondente e reconferir a atestação imediatamente antes do merge. Integrar manualmente somente com AC6.1–2 e o caso local de AC6.3 comprovados. Confirmar o controle na branch padrão e no PR real de versão antes de `RELEASE_READY`. Se falhar, interromper o corte, corrigir por PR e repetir as verificações afetadas.

| ID | Após | Responsável e saída verificável |
|---|---|---|
| F6.01 | Entrada | Produto e arquitetura · confirmar titular, regra do registro, alcance do merge manual e risco residual. Sem concordância, bloquear a implementação. |
| F6.02 | 01 | Testes · definir exemplo comum de registro e demonstrar falta de bloqueio para prova ausente ou de outra revisão. Distinguir SHA da ponta do merge temporário do Actions. |
| F6.03 | 01 | Integrador · conferir em leitura permissões, evento, acesso ao registro e reexecução. O mantenedor confere o diff do workflow e do verificador contra a base confiável antes de aceitar a evidência da candidata. Verificar que o PR em rascunho é viável ou usar PR comum sem auto-merge, mantendo retenção manual. |
| F6.04 | 02 + 03 | Desenvolvimento · produzir o resumo, conferir o registro no [CI](../.github/workflows/ci.yml) e permitir ao Ship abrir ou atualizar PR sem solicitar auto-merge. Paralelizar escritas apenas em alvos isolados. Um dono liga o resultado ao `quality`. |
| F6.05 | 04 | Integrador · conferir localmente eventos de PR comum, de versão e push. Simular registro ausente, válido e invalidado no mesmo cenário. Preparar o roteiro assistido de G6 sem publicar a candidata. |
| F6.06 | 05 | Revisor técnico · verificar identidade do emissor por metadados do GitHub, base e ponta vigentes, estados contraditórios, ausência de provas privadas e comportamento do CI em push. |
| F6.07 | 05 | Revisor de requisitos · rastrear pareceres até o registro de exemplo e verificar o procedimento de operação individual e de interrupção do merge pelo guia. |
| G6 | 06 + 07 | Validador e produto · validar a candidata local e cumprir a transição descrita acima. Conferir AC6.1–3 nas etapas indicadas antes de encerrar o corte. |

**Aceite G6**

- **AC6.1** · Sem registro, `quality` recusa o PR pelo motivo esperado. Com registro íntegro do titular para aquela base e ponta, resultado aprovado, dois pareceres distintos e zero P0/P1, o check passa se testes e segurança passarem. Rejeitar atestação de outra conta, texto no corpo do PR, registro incompleto ou conflitante e falha de consulta.
- **AC6.2** · Na conferência final, reler o PR e o registro pelo ID e comparar base, ponta, autor e conteúdo com a execução aprovada. Edição, retirada, nova revisão, conflito ou consulta indisponível interrompem o merge mesmo com o check anterior verde. Resolver o conflito, registrar nova atestação válida e exigir nova verificação. Demonstrar em simulação que uma leitura válida seguida de alteração ou ausência resulta em parada. No PR real registrar a leitura final e confirmar auto-merge desligado. Não exigir commit vazio ou exclusão de comentário real.
- **AC6.3** · Antes do merge do produto, confirmar localmente que o PR de versão usa o parecer dos arquivos gerados e que o push não requer dados de PR. Depois do merge, verificar `quality` no push real e no PR de versão, com atestação própria e merge manual. A exceção do [vínculo de issue](../release-bootstrap/scripts/check-linked-issue.mjs) não dispensa revisão.

**Paralelismo e retorno.** As duas frentes de F6.04 não podem escrever no mesmo arquivo. F6.06 e F6.07 precisam terminar antes da autorização de merge. Se o controle travar o próprio PR, corrigir na branch mantendo o check obrigatório. Após publicação, uma reversão requer PR revisado sob a política vigente, com conferência manual preservada.

<a id="f7"></a>
## F7 · Entregar documentação e manutenção pelo Ship

**Resultado.** Uma mudança como a documentação do [PR #4](https://github.com/rronqui/Fabrica-Software-Paseo/pull/4) pode percorrer o fluxo normal, sem fingir que é uma correção ou funcionalidade.

**Contrato proposto.** Preservar `--bug` e `--feat`. Acrescentar uma única seleção de tipo com título para `docs`, `refactor` e `chore`. Usar `chore` para manutenção de dependências e infraestrutura sem mudança funcional, `fix` para correção urgente e `feat` para comportamento novo. Não introduzir modo de urgência que ignore controles. Classificar pelo efeito antes de escolher a rota. Não presumir que a extensão do arquivo determina o risco.

| ID | Após | Responsável e saída verificável |
|---|---|---|
| F7.01 | Entrada | Arquitetura · fechar a sintaxe, tipos aceitos, rótulos disponíveis, risco, impacto esperado em release e compatibilidade de entrada e saída. |
| F7.02 | 01 | Testes · demonstrar com `node:test` a recusa de `docs` na abertura e no reconhecimento da branch. Conferir a cobertura complementar do [protocolo do Ship](../scripts/ship-protocol.test.mjs). |
| F7.03 | 01 | Leitor de requisitos · mapear documentação pura, refatoração, dependência e correção urgente para os controles aplicáveis, confrontando política, hooks e Release Please. |
| F7.04 | 02 | Desenvolvedor · usar uma lista comum de tipos no parser, issue, branch, commit e PR. Tratar rótulo ausente antes de criar a issue. Preservar seleção de provas e conferência de entrega. |
| F7.05 | 03 + 04 | Integrador · reproduzir o caminho documental completo com Git e GitHub simulados, conferir o caso misto, a skill, o guia e os exemplos de abertura e entrega. |
| F7.06 | 05 | Revisor técnico · conferir reconhecimento simétrico entre `new` e `ship`, entradas incompatíveis, título convencional, vínculo da issue e compatibilidade das duas rotas antigas. |
| F7.07 | 05 | Revisor de requisitos · confirmar que nova lógica disfarçada de documentação exige reclassificação e que o guia não promete release para todo commit. |
| G7 | 06 + 07 | Validador e produto · verificar AC7.1–3 e fechar a versão que disponibiliza as novas rotas. |

**Aceite G7**

- **AC7.1** · Uma demanda `docs` cria issue vinculada e chega ao PR com tipo preservado. Manutenção e refatoração passam pelo mesmo mapeamento. A falta de rótulo opcional tem tratamento definido sem criar configuração remota por conta própria.
- **AC7.2** · Documentação pura requer revisão semântica sem teste de comportamento artificial. Código funcional em mudança mista segue TDD. Uma atualização de dependência tem a regressão e a avaliação de risco pertinentes. Correção urgente mantém o gate e a prova de regressão.
- **AC7.3** · `fix` e `feat` continuam funcionando. Uma entrega documental pode terminar integrada sem mudar versão. A capacidade nova do Ship constitui o incremento funcional desta fase.

**Paralelismo e retorno.** F7.03 pode avançar com F7.04. Serializar mudanças no motor e nas regras de títulos. Ao voltar à versão anterior, preservar issues e branches existentes e concluir as rotas novas em modo assistido sob os mesmos controles.

<a id="f8"></a>
## F8 · Tornar a recuperação observável

**Resultado.** Quem opera uma entrega consegue distinguir atualização saudável, falha com restauração comprovada e falha ainda sem recuperação confirmada.

**Contrato proposto.** Reutilizar `deploy`, `versionCheckUrl`, a checagem de versão e a reversão do [Ship](../ship/bin/ship.mjs). Emitir ao final um resultado legível com versão esperada, observada quando disponível, causa, ação, duração e estado de recuperação. Quando houver retorno automático, confirmar a versão anterior com a configuração anterior. Um comando de start bem-sucedido não prova restauração do serviço.

| ID | Após | Responsável e saída verificável |
|---|---|---|
| F8.01 | Entrada | Operador e produto · registrar alvo isolado, dados fictícios, versões, URL e limites de cada sondagem, prazo total por etapa, sinal de saúde, responsável, autorização, interrupção e recuperação. Distinguir pacote, serviço e dados persistentes. |
| F8.02 | 01 | Testes · distinguir com `node:test` retorno confirmado de tentativa de retorno sem confirmação. Reutilizar simulações compatíveis e manter o [ensaio Vitest do Ship](../ship/bin/ship.test.mjs) como regressão. |
| F8.03 | 01 | Operador · preparar o roteiro do ensaio local, versão anterior conhecida e critério de limpeza. Para aplicação com dados, documentar a prova de restauração exigida antes de uma mudança incompatível. |
| F8.04 | 02 | Desenvolvedor · registrar resultado e duração no sucesso e na falha. Reutilizar a sondagem limitada na restauração e identificar ausência de sinal. Medir o prazo de ensaio externamente, sem acrescentar parâmetro à CLI. |
| F8.05 | 03 + 04 | Integrador · executar atualização e falha controlada em alvo isolado, observar o retorno e conferir que a distribuição da CLI sem servidor preserva a instalação e a reversão. |
| F8.06 | 05 | Revisor técnico · conferir ordem das operações, configuração anterior, limite de espera, código de saída e ausência de tentativas duplicadas ou dados privados no resultado. |
| F8.07 | 05 | Revisor de requisitos · seguir o guia como operador e identificar versão ativa, consequência para o usuário e responsável pelo próximo passo em cada resultado. |
| G8 | 06 + 07 | Validador e produto · verificar AC8.1–3, conferir limpeza do ensaio e fechar a versão com o alcance realmente observado. |

**Aceite G8**

- **AC8.1** · Para o serviço de ensaio, registrar em F8.01 o valor efetivo de `versionCheckTimeoutMs` por tentativa (padrão de 10.000 ms) e o prazo total de observação de cada etapa. O [Ship](../ship/bin/ship.mjs) permite até 20 tentativas e 19 intervalos de 100 ms. Dimensionar a janela do ensaio com esses limites e a margem de execução registrada. Medir da primeira sondagem até uma resposta HTTP 2xx com a versão exata da unidade esperada. Sem confirmação dentro da janela, a etapa não passa. Para restaurar, usar a configuração anterior. Uma atualização que falhou após a parada mantém a saída de falha mesmo com retorno confirmado.
- **AC8.2** · Se a versão restaurada não responder, divergir ou faltar sinal confiável, o resultado mantém a recuperação pendente, indica ação humana e interrompe a promoção. Uma prova simulada basta para a falha do próprio retorno.
- **AC8.3** · A CLI sem serviço não exige endpoint, infraestrutura ou banco. Para alvo com dados persistentes, o roteiro identifica backup, prova de restauração e limite de reversibilidade. Se aplicável e ausente, bloquear aquela implantação. Não exigir banco artificial, acesso público ou restauração real de produção para aprovar a ferramenta.

**Paralelismo e retorno.** Preparação do roteiro e desenvolvimento podem coincidir. Apenas o operador autorizado manipula o alvo e cada ensaio começa no estado conhecido. Em falha, interromper operações, reativar a versão anterior quando seguro e verificar o sinal. Abrir incidente se a restauração não for comprovada. O ensaio não certifica um ambiente de produção.

<a id="f9"></a>
## F9 · Medir ciclos reais e decidir a adoção

**Resultado.** A versão entrega um resumo operacional reutilizável, baseado em execuções reais, e uma decisão fundamentada sobre manter ou ampliar a supervisão.

**Contrato proposto.** Obter uma visão consolidada sob demanda a partir de [summary](../core/summary.mjs) e dos registros de fechamento. Preservar o contrato atual. Aceitar lista explícita de execuções e observações externas atribuídas, sem banco, coletor contínuo ou envio de telemetria. Uma execução com várias tentativas conta uma vez. O relatório indica origem, período, quantidade observada e lacunas por indicador.

| ID | Após | Responsável e saída verificável |
|---|---|---|
| F9.01 | Entrada | Produto e validador · escolher dois ciclos reais distintos, versão e ambiente comparáveis, janela de observação com início e fim, escopo do próximo piloto e responsável pela reversão. Fixar esses dados antes de ler os resultados. |
| F9.02 | 01 | Testes · estender o [caso de resumo](../tests/summary.test.mjs) com repetição do mesmo ID e dados parciais. Mostrar a necessidade de distinguir zero, desconhecido e inaplicável. |
| F9.03 | 01 | Leitor de requisitos · reconciliar registros dos ciclos com issues, PRs e datas. Identificar intervenções não registradas, escopo, defeitos observados e incidentes, sem estimar dados ausentes. |
| F9.04 | 02 | Desenvolvedor · produzir a visão comparável por execução, sem escrita nos checkpoints. Deduplicar por alvo e ID, conservar origem e separar ensaio de evidência operacional. |
| F9.05 | 03 + 04 | Integrador · gerar o balanço, conferir manualmente um ciclo de ponta a ponta pelo procedimento documentado e propor a decisão de adoção, com limitações. |
| F9.06 | 05 | Revisor técnico · recalcular indicadores da amostra, conferir deduplicação, compatibilidade do resumo individual e preservação de dados privados. |
| F9.07 | 05 | Revisor de requisitos · verificar comparabilidade das demandas e se as conclusões respeitam o alcance dos casos e o período de observação. |
| G9 | 06 + 07 | Validador e produto · verificar AC9.1–3, fechar a versão e registrar separadamente a decisão de adoção. |

### Indicadores e fontes

| Indicador | Regra de apuração |
|---|---|
| Tempo de entrega | Tempo entre abertura da demanda e entrega aceita, com datas e fuso. Duração da execução local aparece separadamente. |
| Intervenções manuais | Contar intervenções operacionais não planejadas registradas pelo coordenador. Excluir aprovações humanas previstas. |
| Retrabalho | Contar reentradas distintas da mesma tarefa e execução com motivo. Não somar novamente sessões coletadas em retomada. |
| Defeitos após entrega | Contar defeitos confirmados e vinculados à entrega dentro da janela definida. Sem acompanhamento, registrar desconhecido. |
| Tempo de recuperação | Intervalo entre falha observada e restauração confirmada. Sem incidente, inaplicável. Sem confirmação, pendente. |

**Aceite G9**

- **AC9.1** · Os mesmos registros produzem as mesmas contagens e durações. Cada medida é conferível até a fonte. Nenhuma leitura incompleta vira custo ou tempo estimado, zero defeitos ou prova de estabilidade.
- **AC9.2** · Dois ciclos reais distintos, por exemplo uma correção e uma capacidade nova, sustentam a validação de uso. Reaproveitar histórico confiável, inclusive entregas anteriores deste projeto. Se faltar um caso, aguardar a demanda real pertinente, sem inventar trabalho. Não exigir incidente real para completar a medição.
- **AC9.3** · Registrar decisão e responsável usando as regras abaixo, pela ordem indicada. Aplicar a decisão ao escopo de uso. Uma decisão conservadora é um resultado válido para o relatório. A publicação da ferramenta continua sujeita aos bloqueios técnicos comuns. Dois ciclos verificam o método e não justificam estabilidade universal ou promoção automática para 1.0.

| Prioridade | Evidência observada | Decisão de adoção |
|---|---|---|
| 1 | P0/P1 aberto no uso avaliado, perda de integridade ou recuperação necessária ainda pendente | Restringir o fluxo afetado e registrar a correção necessária antes de retomá-lo |
| 2 | Sem condição de restrição, mas falta observação no ambiente pretendido, a janela ainda está aberta, há dado obrigatório desconhecido ou não há retorno demonstrado | Manter apenas o escopo acompanhado já aprovado |
| 3 | Dois ciclos distintos no ambiente pretendido com aceites rastreáveis, janela encerrada, indicadores apurados ou justificadamente inaplicáveis, zero P0/P1 em aberto, retorno demonstrado em ensaio ou incidente resolvido e responsável identificado | O produto pode autorizar somente o piloto delimitado em F9.01. Sem autorização, manter o escopo atual |

Se ainda não houver os dois ciclos exigidos em AC9.2, manter G9 aberto. A decisão prudente de não ampliar o uso não substitui essa evidência.

**Paralelismo e retorno.** A coleta de evidências não altera o produto e pode seguir durante F9.04. Na falta de histórico compatível, registrar os limites e manter a decisão pendente quando atingir um critério obrigatório. Para voltar, usar o resumo individual e o registro de fechamento sem migrar execuções.

## Leitura rápida das dependências

A tabela de cada fase é a referência. F4, F5, F7, F8 e F9 compartilham o mesmo desenho. F6 exige também a confirmação de viabilidade antes de programar o produtor e o consumidor.

```mermaid
flowchart LR
  A["01 · SDD aprovado"] --> B["02 · TDD · RED"]
  A --> C["03 · Preparação independente"]
  B --> D["04 · GREEN e refatoração se necessária"]
  C -. "Também antes de 04 na F6" .-> D
  C --> E["05 · Integração"]
  D --> E
  E --> F["06 · Revisão técnica"]
  E --> H["07 · Revisão de requisitos"]
  F --> I["Gate · Aprovação técnica"]
  H --> I
  I --> J["PR de produto, CI e versão pronta"]
  J --> K["Publicação verificada e fechamento"]
```

Sem estimativas de duração, a cadeia com mais etapas é `01 → 02 → 04 → 05 → (06 e 07) → G`. Se `03` terminar mais tarde, a integração aguardará essa frente. Na F6, `04` já aguarda as duas. Quando houver estimativas reais, atualizar o caminho crítico pelo término mais tardio dos predecessores. Aumentar o número de agentes não reduz a espera por uma decisão externa.
