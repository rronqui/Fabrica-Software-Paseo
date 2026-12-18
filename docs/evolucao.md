# Evolução da Fábrica · F4 a F9

[Início](../README.md) · [Tarefas e dependências](tarefas-evolucao.md) · [Entrega e versões](releases.md) · [Decisão da F3](piloto.md)

**Atualização de 14/12/2026.** A proposta original partiu da 0.1.0, commit `c754be0`. F4, F5, F7, F8 e F9 chegaram respectivamente às versões 0.2.0, 0.3.0, 0.4.0, 0.5.0 e [0.6.0](https://github.com/rronqui/Fabrica-Software-Paseo/releases/tag/v0.6.0). F6 foi adiada e está em planejamento. Os [requisitos](../spec.md#f6--governança-automática-de-prs) e as [tarefas da F6](../tasks.md#f6) substituem a proposta de atestação por comentário.

## Decisão de produto

Entregar seis incrementos que um usuário possa adotar separadamente. Depois de cada um, deve ser possível instalar a versão, usá-la com os recursos já entregues e interromper o roteiro sem deixar uma migração pela metade. A adoção comprovada continua restrita ao uso local acompanhado no Paseo. Uma release do pacote privado não amplia por si só o suporte a produção, outros ADEs ou outras linguagens.

| Ordem sugerida | Resultado de uma versão completa | Por que vem aqui | Condição para parar após a versão |
|---|---|---|---|
| [F4](tarefas-evolucao.md#f4) · Provas por demanda | Iniciar e entregar duas demandas seguidas sem editar a configuração global | O bloqueio atual afeta o próprio desenvolvimento da Fábrica | O operador já consegue repetir o ciclo com a revisão atual |
| [F5](tarefas-evolucao.md#f5) · Preparação da revisão | Revisores recebem a base correta sem cópia manual | Reduz a intervenção observada no piloto antes de exigir mais provas no PR | Uma demanda local funciona mesmo sem GitHub |
| [F6](tarefas-evolucao.md#f6) · Governança automática | Integrar PR comum elegível sem intervenção humana recorrente | Exigir revisão e validação além do CI | Adoção explícita pelo bootstrap. Preservar o fluxo dos projetos que não adotarem a F6 |
| [F7](tarefas-evolucao.md#f7) · Tipos de demanda | Entregar documentação e manutenção pelo Ship com classificação correta | Resolve o desvio praticado no PR #4 e esclarece o impacto de versão | A entrega usa o procedimento de release já disponível |
| [F8](tarefas-evolucao.md#f8) · Recuperação | Saber se uma implantação autorizada ficou saudável e como voltar | Só adiciona controles onde existe implantação | Projetos sem serviço continuam encerrando na entrega do pacote |
| [F9](tarefas-evolucao.md#f9) · Estabilidade observada | Obter um balanço reproduzível de entregas e decidir o escopo de adoção | Aproveita ciclos reais acumulados sem obrigar a aprovar uma expansão | O relatório continua útil mesmo quando recomenda manter supervisão |

### Dependência técnica e ordem de trabalho

**Uma fase ativa por vez.** A sequência revista é F4 → F5 → F7 → F8 → F9 → F6. Cada fase parte de uma versão aceita, usa contratos públicos existentes e termina com o pacote utilizável. O número identifica o objetivo e seu gate, não fixa uma versão SemVer. Não há uma cadeia de funcionalidades inacabadas entre as fases.

| Fase | Entrada mínima já existente | Se uma fase anterior não estiver instalada |
|---|---|---|
| F4 | Relatório e contexto independentes da política v1, checkout limpo e Ship | Para entregar a própria correção, seguir o caminho assistido abaixo |
| F5 | Inventário de `begin`, escopo da fatia, checkpoints e despacho | Exercitar no alvo local, sem depender dos argumentos novos do Ship |
| F6 | Provas atuais, Ship, bootstrap, GitHub com proteção estrita, emissão e retorno demonstrados | Usar a base 0.6.0. Sem depender de novo provedor de modelos, serviço ou credencial dedicada para o PR comum |
| F7 | Convenções do repositório, parser do Ship e política de impacto | Usar configuração v1 válida por alvo. Se F4 estiver presente, compartilhar o parser já estendido |
| F8 | Configuração de implantação opcional, reversão existente e alvo isolado | Usar o caminho atual de entrega aprovado, mesmo para `fix` ou `feat` |
| F9 | `summary`, registros de entrega e responsável por observar o resultado | Aceitar histórico anterior e observação manual identificada. Ausência de dado fica explícita |

Reordenar apenas antes da abertura de uma fase, por decisão do responsável pelo produto, revisando os pontos de integração e o próximo corte de versão. F4 e F7 editam o mesmo motor. F5 facilita a obtenção de provas para F6. F8 melhora os dados de recuperação da F9. Essas relações justificam a ordem e pedem regressão dirigida quando os dois incrementos coexistirem. Não exigem publicar dois juntos. Um gate aberto interrompe a sequência. Não antecipar tarefas de outra fase para ocupar agentes.

## Evidências da base original de planejamento (0.1.0)

- **Início de demanda.** O [Ship](../ship/bin/ship.mjs) lê caminhos do [bootstrap](../ship.config.json) em `new`. Na cópia examinada faltava o contexto e a verificação do relatório em `planning` retornou `planning baseline is stale`. O comando `plan` verifica uma entrega e, com `--run`, exige promoção Git. Ele não cria o planejamento inicial.
- **Revisão.** O [exemplo do Paseo](paseo.md) pede uma cópia dos bytes anteriores a RED. O [piloto](piloto.md) registrou intervenções e reentradas. Cinco reservas cobrem o caminho ideal do exemplo. Aumentar o limite esconderia o custo das repetições.
- **Integração.** A [regra da branch](../.github/ruleset.json) exige `quality` sem aprovação humana obrigatória. O [CI](../.github/workflows/ci.yml) agrega segurança e testes. A [revisão local](../core/review.mjs) distingue autores, revisores e revisão do produto. Hoje o check remoto não confere esse vínculo.
- **Entrega.** A abertura e o reconhecimento da branch em `ship` aceitam `fix` e `feat`. Já existem [procedimentos de versão](releases.md), comandos de reversão e instalação com recuperação. Este projeto distribui uma CLI privada, sem servidor ou banco próprio.
- **Medição.** O [resumo existente](../core/summary.mjs) fornece duração, atribuições, incidentes e reentradas. Defeitos após entrega, intervenções humanas e restauração exigem observação complementar. O piloto não permite inferir economia ou estabilidade de longo prazo.

## Desenvolvimento com a skill `fabrica`

**A skill `$fabrica` coordena o desenvolvimento de todas as fases, da F4 à F9.** O coordenador usa a instalação estável para conduzir a demanda no Paseo. O repositório em desenvolvimento é o alvo. O Progress acompanha o trabalho e o Ship cuida da entrega Git autorizada. Os [checkpoints da Fábrica](paseo.md) determinam se a execução pode avançar.

### Como a Fábrica desenvolve a si própria

1. **Fixar a ferramenta da fase.** Conferir `fabrica --version` e registrar a instalação utilizada. A referência original era a 0.1.0. Para a F6 usar a 0.6.0 estável na coordenação e a candidata isolada apenas nas provas e na transição autorizada do Ship e do bootstrap. Manter essa instalação separada do checkout e inalterada durante a fase. Os testes exercitam o código candidato. Ensaiar a distribuição nova em destino isolado, inclusive na F5. Usá-la para coordenar a fase seguinte somente após aceitação e verificação da instalação. Preservar a anterior para retorno.
2. **Planejar por comportamento.** Uma fase é uma unidade de release. Na [CLI atual](../core/slice.mjs), cada `runId` comporta uma fatia com um ciclo RED/GREEN aceito. Agrupar aceites do mesmo comportamento quando couberem na mesma prova. Para outro comportamento, abrir uma execução própria e vincular os IDs à mesma fase. Não abrir uma execução por ticket administrativo.
3. **Preparar a demanda.** Guardar o JSON operacional fora do produto. Informar ID, objetivo, aceites, risco, entrega, testes, arquivos de implementação e documentos aplicáveis. Conferir o catálogo atual do Paseo e escolher provedores, modelos, esforço e modos autorizados sem fixá-los nos papéis. Conferir `capacity` e `limit`. O caminho normal curto usa cinco envios e a preparação completa acrescenta três, antes de eventuais reentradas. O orçamento de cada execução deve caber no total autorizado para a fase.
4. **Preservar a revisão.** A [integração](../core/wave.mjs) confere o inventário do alvo inteiro. Na mesma árvore, concluir e conferir uma fatia antes de iniciar a próxima escrita. Para desenvolvimento simultâneo, usar apenas alvos isolados já autorizados, com escopos independentes, e revalidar a candidata reunida. Na ausência deles, paralelizar leituras e preparação sem escrita no produto. Não criar projetos auxiliares por padrão.
5. **Retomar sem duplicar.** Para uma execução existente consultar primeiro `fabrica summary ALVO ID` e `fabrica status ALVO ID`. Reconciliar atribuições pendentes com `collect` antes de novo envio. Preservar os checkpoints, a pasta e a instalação de origem. Se a revisão estiver `STALE`, manter a prova histórica e revalidar o conteúdo atual. Não editar checkpoints para liberar o fluxo.

### Como consolidar uma fase

Em `01`, fixar a base Git e o inventário inicial da fase antes de qualquer escrita. Registrar na issue, por fatia, o aceite, versão coordenadora, alvo, `runId`, base, revisão, pareceres e resultado. Os arquivos de prova ficam fora do produto. Usar a modalidade indicada pelo escopo real da promoção.

| Situação | Caminho de entrega |
|---|---|
| Uma execução cobre todo o diff e a entrega Git foi autorizada | Conferir `summary` e `status` vigentes, relatório e contexto independente. Executar `ship plan --target BRANCH --run ID` para validar o [handoff](../core/handoff.mjs) na mesma base e revisão. |
| Mais de uma fatia, ou integração de árvores distintas | Planejar as fatias com entrega local e o Ship como responsável pela entrega conjunta. Promover cada fatia antes da próxima escrita. Se alguma exigir handoff Git próprio, validá-lo enquanto aquela revisão estiver vigente e guardar o resultado. |
| Falta promoção, uma prova não confere ou a base mudou | Suspender o envio. Reconciliar a diferença, reabrir só os controles afetados e repetir a avaliação conjunta. Se for obrigatória uma única promoção Git da fase, escolher uma única fatia viável ou entregas Git separadas antes de iniciar. |

**Conferência conjunta.** O integrador compara a candidata inteira com a base da fase e associa cada alteração às fatias autorizadas. Em uma árvore sequencial, a saída de A deve coincidir com a entrada de B. Em árvores isoladas, conferir também a resolução de conflitos. Mudança sem origem ou aceite sem cobertura bloqueia. Os dois revisores avaliam o diff total e o validador confirma a suíte e os dez controles nessa revisão.

Para a entrega conjunta, criar um relatório de qualidade da **fase** sobre a captura original e a revisão final, com contexto aprovado de forma independente. Usar um identificador próprio de relatório, sem criar checkpoint fictício. Conferir `ship plan --target BRANCH --report … --context …` e fornecer os mesmos arquivos ao Ship por `--quality-report` e `--quality-context` quando couber. Esse modo verifica o relatório. O validador confere as promoções individuais separadamente. Nunca passar o ID de B como prova de A+B ou trocar de modalidade para contornar uma promoção recusada.

**Exemplo.** A altera a revisão inicial R0 para R1. B parte de R1 e chega a R2. Guardar as duas aprovações e conferir R0 → R2. Se B desfizer um aceite de A, a entrega para mesmo que ambas tenham passado isoladamente.

### Compatibilidade entre versões

Cada fase parte da última versão aceita e preserva os comandos, formatos e comportamentos públicos fora do escopo aprovado. Em `01` identificar os contratos tocados. Em `05` usar a regressão existente e reproduzir o uso anterior mais exposto à mudança no pacote candidato. Conferir instalação, retorno e uso da funcionalidade sem componentes de fases futuras. Quebra imprevista bloqueia o corte. Uma quebra deliberada exige decisão de produto, migração documentada e revisão do versionamento.

Antes de trocar a instalação coordenadora, inventariar demandas abertas. Concluí-las ou retomá-las na instalação original, com a mesma pasta e os checkpoints preservados. Se isso for inviável, bloquear a troca até reconciliar. Iniciar novas demandas com a versão aceita. Não migrar registros por edição manual nem presumir compatibilidade retroativa dos checkpoints.

## SDD e TDD obrigatórios da F4 à F9

O desenvolvimento segue **SDD (desenvolvimento orientado por especificações)** em todas as fases e **TDD (desenvolvimento orientado por testes)** em toda mudança de comportamento. A regra vale também para correções durante a integração, a revisão e a preparação da release. Os pontos de controle abaixo fazem parte dos tickets e gates existentes.

| Momento | Condição para avançar | Onde conferir |
|---|---|---|
| Final de `01` · SDD | Resultado esperado, limites, contrato, exemplos de sucesso e falha e método de verificação de cada aceite acordados. Sem ambiguidade que altere a solução. | Versão da especificação e IDs dos aceites na issue. Na rota curta, usar os critérios já acordados. Na [rota completa](../core/planning.mjs), preparar especificação, plano, tarefas, contrato e guia com leitura de requisitos e arquitetura. |
| Antes de alterar cada comportamento · RED | O teste falha na base pela asserção esperada, demonstrando a lacuna do aceite. Erro de ambiente, importação ou sintaxe não serve como RED. | ID do aceite, teste, comando, revisão de partida e falha observada. |
| Depois da implementação mínima · GREEN | O mesmo teste passa sem enfraquecer a asserção. Se o teste estava incorreto, corrigir a especificação ou o teste e demonstrar RED novamente antes de prosseguir. | Mesmo cenário e comando, resultado e revisão implementada. |
| Depois de GREEN · Refatoração | Refatorar quando houver benefício e repetir os testes pertinentes. Manter o comportamento verde durante uma refatoração pura. | Resultado na revisão candidata e regressão aplicável. |
| Antes de G4–G9 · Rastreabilidade | O revisor de requisitos relaciona cada aceite ao resultado. O validador independente confirma as provas aplicáveis e a revisão final. Um vínculo ausente bloqueia o gate. | Uma linha por aceite na issue ou no PR, com referências às provas existentes. |

**Mudança de requisito.** Reabrir o trecho afetado de `01`, atualizar o exemplo e o aceite antes de alterar o código e invalidar as provas que dependem da decisão anterior. Preservar a base original. As frentes sem dependência dessa alteração podem continuar.

**Proporcionalidade.** Se a base já atende ao aceite, registrar a prova existente e retirar a alteração redundante. Para documentação pura e decisões de produto, usar verificação semântica independente. Não fabricar falhas, duplicar testes ou exigir um novo documento por ticket.

## Como executar cada fase

1. **Entrada e SDD.** Registrar na issue da fase a versão de partida, resultado, exclusões, exemplos, arquivos compartilhados, risco, permissões, dados, volta e aceites do [backlog](tarefas-evolucao.md). O responsável técnico confere [especificação](../spec.md), [contrato](../contracts/interface-contract.md) e [política](../tdd-orchestrator/references/quality-policy.md). O produto resolve somente decisões abertas. Congelar o escopo e capturar a base antes da primeira edição. Atualizar documentos existentes quando o contrato evoluir. Aplicar o conjunto SDD completo quando a rota exigir.
2. **TDD por comportamento.** O autor do teste demonstra RED. O implementador obtém GREEN e avalia se há motivo para refatorar. Completar o ciclo de cada comportamento antes de iniciar o próximo na mesma frente. Frentes independentes podem conduzir seus próprios ciclos em paralelo.
3. **Integração.** Um integrador reúne mudanças em ordem de dependência e fixa a revisão candidata. Comparar o diff completo com a base atual. Revisor técnico e leitor de requisitos trabalham em instâncias distintas dos autores e entre si, simultaneamente quando houver capacidade. O validador independente confere a revisão integrada, os aceites e os dez controles atuais. Preservar o limite de duas rodadas do Deep Review. Esgotado o limite, registrar bloqueio e replanejar.
4. **Validação independente.** Exigir tarefas 01–07, critérios verificáveis localmente, documentação, pacote instalável e caminho de volta. Renovar as provas afetadas quando mudarem conteúdo, base ou contexto. P0/P1, risco alto ou crítico sem resolução e prova obrigatória ausente bloqueiam. Registrar responsável e decisão para P2/P3. Usar `NA` apenas nos controles que o admitem, com justificativa verificável.
5. **Fechamento.** O responsável técnico recomenda a candidata. O validador registra a evidência e o responsável pelo produto decide sobre publicação e adoção. Seguir os três estados abaixo dentro do mesmo gate.

### Estados de G4 a G9

Registrar o último estado comprovado na issue e no Progress, com SHA, evidência, responsável e pendência. São marcos de acompanhamento da fase, sem mudar os estados internos da CLI.

| Estado | Evidência mínima para registrar | Próxima ação permitida |
|---|---|---|
| `TECHNICALLY_APPROVED` | Validação local da candidata completa, provas das fatias e pareceres aprovados. Identificar separadamente as verificações que exigem o PR real. | Submeter o PR de produto autorizado. Antes de integrar, exigir `quality` na revisão atual e os aceites aplicáveis ao PR de produto. Os controles de pós-merge e do PR de versão ficam para o próximo marco. |
| `RELEASE_READY` | PR de produto integrado, conteúdo conferido e CI verde na branch padrão. PR de versão revisado com `quality` verde, arquivos gerados coerentes, pacote e reversão verificados. | Submeter o merge manual do PR de versão ao responsável pelo produto. |
| `RELEASED` | Merge de versão autorizado, tag no commit correto, release do GitHub e pacote dessa versão conferidos. Registrar a decisão de adoção separadamente. | Encerrar o gate e liberar a abertura da próxima fase na ordem aprovada. |

Se o GitHub estiver indisponível, conservar o último marco válido e indicar o passo bloqueado. Se uma verificação revelar defeito, invalidar o marco afetado e seus sucessores. Uma alteração de conteúdo após a revisão exige nova validação. Uma alteração gerada de versão exige conferir o diff da versão e seu pacote antes do merge. Na F6, os [marcos adicionais de G6](../tasks.md#f6) exigem `success` nos três controles e conferência final antes de solicitar a integração dos PRs de produto e versão. A espera pelo CI tem prazo definido em F6.01. Ao expirar, retomar pelo mesmo PR sem antecipar o merge. A [transição de política](releases.md#f6) começa com prova isolada. Ativar a regra no alvo somente depois da aprovação técnica e da demonstração do emissor. A volta da F6 inclui restaurar a política antes de retirar o último emissor compatível.

### Primeira entrega e cortes seguintes

**Histórico de abertura da F4.** Na consulta inicial não havia tag remota ou release, o segredo dedicado não aparecia no repositório e a permissão nativa de criação de PR por Actions estava desativada. Revalidar antes da execução. A versão `0.1.0` do pacote não prova uma publicação. Escolher com o responsável uma das rotas já [documentadas](releases.md) antes de contar com ela. Não mudar permissões, cadastrar credenciais ou gerar versões como efeito do planejamento.

- **Para abrir a F4 com a ferramenta atual**, preparar a demanda em árvore limpa e registrar a prova de planejamento com contexto independente. Conferir `node tdd-orchestrator/bin/quality.mjs check . RELATORIO planning --quality-context CONTEXTO`. Se `new` bloquear por configuração antiga, abrir a issue e a branch pelo fluxo assistido autorizado, com a mesma conferência da base. Para entrega, usar `ship` com caminhos explícitos ou o procedimento assistido do PR #4 com `plan --target BRANCH --report … --context …` e provas de entrega. Nunca reaproveitar o relatório do bootstrap ou desligar a política. Se o fluxo adotado exigir promoção Git, preservar a conferência de [handoff](../core/handoff.mjs).
- **Um corte por fase.** Preferir um PR de produto com tarefas internas e um PR de versão separado. Se a entrega exigir vários PRs de produto, aplicar validação local, revisão e CI a cada unidade compatível antes de integrá-la. Manter o gate aberto até a conferência do conjunto. Reter o PR de versão até `RELEASE_READY`. Conferir todos os commits desde o último corte, inclusive o histórico inicial. Impedir que outra fase entre no mesmo corte.
- **SemVer.** Usar Conventional Commits pelo efeito real. Correção compatível sugere patch, capacidade nova compatível sugere minor. Quebra exige decisão explícita, migração e nova avaliação. Conferir a proposta real do [Release Please](../release-please-config.json), inclusive a versão inicial e o manifesto. Exigir versão crescente em relação à instalada. Uma mudança apenas documental pode não produzir PR no fluxo Node. Não forçar versão, inventar funcionalidade ou etiquetar uma correção como outra coisa para provocar release.
- **Publicar.** Conferir changelog, lockfile, manifesto, versão da CLI do pacote extraído e `quality` do PR de versão. Revisar também alterações geradas. Manter merge de versão manual. Verificar tag `vX.Y.Z` no commit de versão, release no GitHub, pacote extraído e procedimento de instalação em destino isolado. Registrar SHA e digest do pacote aprovado. Sem publicação no npm. Um job verde que dispensou geração não é release.
- **Decisão final.** A sequência padrão exige `RELEASED`. O produto pode reter um candidato e pausar o roteiro. Registrar o motivo, SHA e pacote recuperável sem marcar a fase como publicada. Retomar a partir do último passo confirmado, conferindo PR, tag e release existentes antes de repetir uma ação. Qualquer mudança na regra de uma versão por fase requer nova decisão explícita.
- **Volta.** Preservar pacote e configuração anteriores até a conferência. Em falha, suspender adoção, restaurar a distribuição aprovada pelo [procedimento existente](../README.md), conferir versão e função afetada. Corrigir a branch por PR. Preservar tags publicadas e registros. Uma correção de versão segue outro corte. Não prometer que uma versão antiga lê checkpoints mais novos.

Detalhes de referência sobre [primeira versão em modo manifesto](https://github.com/googleapis/release-please/blob/main/docs/manifest-releaser.md) e [mudanças que geram release](https://github.com/googleapis/release-please#step-1-ensure-releasable-units-are-merged).

## Gestão sem duplicação

- **Repositório e GitHub.** Este documento define o método. O backlog define resultados e dependências. Na execução, abrir uma issue por fase com checklist dos IDs, critérios e links para o PR. Abrir issue separada apenas para trabalho com dono ou ciclo independente. Manter provas brutas em `.factory/runs/<id>/` fora do Git. Na issue, registrar referências verificáveis sem dados privados.
- **Progress.** Uma execução por fase no workspace coordenador. Um ticket por linha do backlog, ligado à issue ou à seção da fase. Definir estimativas ao abrir, após verificar o tamanho real do diff e o catálogo. Usar `waitsFor` para um predecessor. Quando houver vários, registrar todos na descrição da issue e liberar pelo coordenador somente após conferir o conjunto. O painel mostra andamento, dúvidas e entregáveis. Não autoriza promoção.
- **Paralelismo.** Respeitar `capacity`, `limit`, áreas de escrita e custo aprovado. Um só escritor por arquivo compartilhado. Paralelizar leitura, contratos já decididos, provas e código em áreas disjuntas. Se uma reserva ficar incerta, reconciliar antes de reenviar. Preferir a opção elegível de menor custo adequada ao papel. Reservar maior esforço para contratos, revisão crítica e recuperação. Não criar outro orquestrador ou depender de Playbooks.
- **Registro mínimo de encerramento.** Fase, base, revisão validada, critérios com provas, riscos aceitos, pareceres, resultado do CI, pacote e retorno, decisão, responsável, data e tag ou motivo da retenção. Usar o mesmo registro para alimentar a F9 desde a primeira entrega.
