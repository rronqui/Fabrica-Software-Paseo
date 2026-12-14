# Especificação funcional • Fábrica de Software com Paseo

**Referência v0.3** · [Situação da execução](docs/execucao.md) · [Plano](plan.md) · [Tarefas](tasks.md) · [Contrato](contracts/interface-contract.md)

## Objetivo e escopo

Como responsável por uma demanda, quero escolher um ambiente de execução disponível, delegar por competência e verificar a entrega com as mesmas regras de engenharia do UsefulSkills. Quero poder mudar de modelo ou retomar a demanda sem editar a definição dos papéis, perder o histórico ou aceitar trabalho incompleto.

**Referência funcional congelada** — [UsefulSkills 0.5.0, revisão 946bb59](https://github.com/rronqui/UsefulSkills/tree/946bb59e554bcfc871d724861c07aca67a3d1b44). Usar a [matriz original](https://github.com/rronqui/UsefulSkills/blob/946bb59e554bcfc871d724861c07aca67a3d1b44/docs/capability-matrix.md), a [política compartilhada](https://github.com/rronqui/UsefulSkills/blob/946bb59e554bcfc871d724861c07aca67a3d1b44/tdd-orchestrator/references/quality-policy.md) e os contratos de cada skill como referência de comportamento. A matriz abaixo preserva os identificadores originais.

**Mudanças intencionais** — Provedor, modelo, esforço, descoberta e transporte saem das regras dos papéis. O Paseo será a primeira integração avaliada. A equivalência será julgada pelos resultados observáveis, inclusive recusas e recuperação. Diferenças em relação ao OMP devem ficar explícitas. Manter a versão original disponível e sem migração destrutiva.

**Fora do escopo inicial** — novo servidor MCP, segundo orquestrador, banco de dados, fila distribuída, interface própria, adaptadores adicionais e seleção automática treinada por IA. Não se exige provar compatibilidade com todo modelo do catálogo, atestar o modelo físico quando o provedor não o expõe ou operar infraestrutura real para validar o núcleo.

## Limites da portabilidade

- **Modelo.** Alterar modelo e esforço em tempo de execução sem editar a definição do papel. Nenhuma opção fixa de modelo ou provedor no papel.
- **Harness.** Reutilizar o mesmo papel e o mesmo aceite em diferentes executores, sem comandos específicos nas skills canônicas nem mensagens próprias de um executor nas regras de negócio.
- **Ambiente de desenvolvimento.** A primeira versão depende operacionalmente do Paseo. Só o adaptador conhece sua interface específica. A substituição futura exigirá outra integração e sua validação. Portabilidade entre ambientes de desenvolvimento permanece sem demonstração nesta versão.

## Requisitos não funcionais

Usar as provas das tarefas indicadas. A tabela descreve como julgar o resultado sem impor outra bateria de testes.

| ID | Requisito | Critério observável | Tarefas de referência |
|---|---|---|---|
| RNF-01 | Portabilidade | O mesmo papel e critério funcionam em dois harnesses sem edição da fonte canônica | T-008 |
| RNF-02 | Eficiência | Acompanhar os cinco [indicadores do plano](plan.md#eficiência-desde-a-f0) desde F0. Justificar novas sessões ou verificações por contribuição distinta, contexto alterado ou independência necessária | T-006, T-013, T-022, T-023 |
| RNF-03 | Recuperabilidade | Na retomada, o mesmo trabalho não é despachado duas vezes. Uma execução incerta bloqueia reenvio | T-005, T-010 |
| RNF-04 | Integridade | Evidência de outra tentativa, revisão ou autoria inadequada impede a promoção. Salvar progresso não altera o produto | T-007, T-012, T-013 |
| RNF-05 | Manutenibilidade | Na revisão da integração, comandos e eventos específicos do Paseo ficam no adaptador. O núcleo consome o contrato lógico | T-008, T-022 |
| RNF-06 | Segurança | Desde o piloto, envio e escrita respeitam o alvo, os dados, os provedores e permissões autorizados. Exigências sem comprovação bloqueiam a ação afetada | T-001, T-002, T-008, T-018, T-019 |
| RNF-07 | Observabilidade | É possível distinguir tarefa, tentativa, fase, atribuição, instância e execução, localizar resultado, impedimentos e próxima ação e reconhecer dados ausentes | T-002, T-005, T-010, T-013, T-024 |
| RNF-08 | Simplicidade | Reutilizar antes de desenvolver. Preferir recursos nativos que cumpram o contrato. Justificar cada nova abstração ou dependência por lacuna concreta e custo de manutenção. Ao alterar o fluxo, remover mecanismos redundantes e instruções obsoletas no escopo afetado, preservando os aceites | T-006, T-008, T-022, T-023 |

## Critérios de aceite

Cada AC tem uma tarefa principal de mesmo número. Um resultado pode atender vários AC. O aceite integral exige o resultado descrito. Quando um [gate](plan.md#gates-de-decisão) admite um recorte, registrar o que foi observado e o que continua pendente sem fechar o AC inteiro. A [matriz de paridade](#matriz-de-paridade) identifica as capacidades individualmente.

### Preparação e prova de conceito

| ID | Resultado observável esperado |
|---|---|
| AC-001 | Antes de usar agentes, estão identificados o exemplo, as opções permitidas, o limite de consumo, o diretório descartável, a revisão de referência, o responsável e os efeitos autorizados. Registrar se há dois harnesses para comparação ou apenas um para estudo restrito, quais dados cada um pode receber e onde pode escrever. |
| AC-002 | Com escopo e permissões conferidos, é possível selecionar no catálogo uma combinação válida, atribuir uma tarefa e correlacionar um retorno real com a instância criada. Uma cópia incompleta do retorno é recusada sem nova chamada. |
| AC-003 | Uma sessão de outro harness recebe a alteração e o critério sem a conclusão do autor. O parecer identifica a revisão lida. Um P1 válido bloqueia a entrega e o parecer anterior perde validade após mudança relevante. |
| AC-004 | Dois trabalhos independentes têm sobreposição temporal observável e diretórios distintos. Cada um produz seu próprio delta. A integração preserva ambos, entrega A e Z nessa ordem e mantém a entrada original. |
| AC-005 | Ao reabrir o coordenador, identifica-se a execução iniciada antes da interrupção, sem duplicar trabalho. Quando não há identificação conclusiva, o reenvio permanece bloqueado. Uma indisponibilidade controlada resulta em alternativa elegível ou bloqueio explicado. A alternativa só conta como executada se observada. |
| AC-006 | As provas do exemplo ligam o aceite a RED, GREEN, revisão e validação integrada. O parecer aponta a interface escolhida, os indicadores disponíveis e o impacto de cada impedimento conforme a [classificação de G0](plan.md#como-classificar-impedimentos-em-g0). Uma restrição temporária deixa a prova correspondente pendente. |

### Fase 1 • Núcleo mínimo

| ID | Resultado observável esperado |
|---|---|
| AC-007 | A execução pode retomar de um checkpoint íntegro. Salvar progresso mantém a revisão do produto, alterar um arquivo de produto muda a revisão. Estado legado suportado preserva provas válidas e reabre apenas o que perdeu validade. |
| AC-008 | O mesmo papel e o mesmo critério podem ser atribuídos a dois harnesses sem alterar os arquivos do papel. O núcleo filtra por restrições e capacidades. O coordenador escolhe entre opções elegíveis segundo a política de custo e esforço do contrato. A evidência separa pedido, resolução e observação. |
| AC-009 | Uma demanda completa fecha sem perguntas artificiais. Uma dúvida material fica registrada antes de executar. O plano separa complexidade e modo de entrega. O modo local funciona sem criar Git, issue, PR ou instalação implícita. |
| AC-010 | Só tarefas prontas recebem novas reservas. Ciclos bloqueiam o plano. Escritas conflitantes ocorrem em série. A comprovação integral exige observar trabalho independente simultâneo no núcleo integrado. Trocas normais de fase ou agente e reconexões preservam o contador da tarefa. Cada reentrada conta uma vez. A retomada recupera o trabalho identificado e impede reenvio sem comprovação de ausência ou término. |
| AC-011 | Uma mudança comportamental produz falha observável antes da solução, implementação que atende ao aceite e evidência de validação. O autor da solução preserva o teste aprovado. Refatoração sem benefício pode ser dispensada com motivo. |
| AC-012 | A revisão confronta comportamento e requisitos na revisão correta, com instâncias independentes e cobertura completa por eixo. Revisor ausente, duplicado, autor ou resultado antigo bloqueia a aprovação. P0/P1 bloqueiam a entrega. |
| AC-013 | O núcleo distingue execução encerrada, resultado válido e aprovação. O conjunto exato de resultados esperados foi reconciliado. É possível rastrear o pedido até a alteração, o teste e a evidência. A integração só avança após revisão e validação do conjunto atual. Mudança posterior reabre os controles afetados. |

### Fase 2 • Paridade funcional

| ID | Resultado observável esperado |
|---|---|
| AC-014 | Demanda ambígua ou estrutural aciona leitura e crítica independentes quando pertinentes. Termos, consumidores, compatibilidade, erros e decisão arquitetural estão coerentes com spec, plano, tarefas, contrato e guia. Mudança simples não exige cerimônia adicional. |
| AC-015 | Para uma interface alterada, confirmar o comportamento renderizado e a acessibilidade pertinente. Selecionar referências de React/Next, PostgreSQL ou outras especialidades apenas em contexto aplicável. A revisão considera riscos reais da mudança e conserva evidência das verificações necessárias. |
| AC-016 | Um defeito é reproduzido, minimizado e corrigido com regressão, sem reiniciar outro ciclo TDD. Busca estrutural é opcional. Em conflito de Git, conservar a intenção das partes, validar o resultado antes de continuar ou registrar bloqueio retomável, sem abortar automaticamente. |
| AC-017 | Em repositório autorizado, o bootstrap identifica a branch padrão, prepara CI, hooks, proteção e versionamento compatíveis com o alvo. Um controle local não é relatado como proteção ativa no servidor. |
| AC-018 | O plano local pode ser desenvolvido e conferido separadamente. Funciona fora de Git, valida contexto e produz sete passos não executados, sem escrita, subprocessos ou rede. O caminho Git preserva vínculos, revisão e repetição segura. Publicação, merge, release e deploy têm decisões próprias, com recuperação prevista para falha após parada. |
| AC-019 | Toda operação de hospedagem identifica alvo, efeitos autorizados, validação e recuperação. Em ausência de autorização ou de caminho de recuperação o fluxo para antes de alterar o host. Uma revisão documental só qualifica o procedimento. |
| AC-020 | Existe um único responsável pela triagem depois da entrega revalidada. Registrar gatilho, dispensa ou opção de não participar. Quando houver análise, produzir de zero a três propostas verificáveis sem executá-las automaticamente. |
| AC-021 | O pacote contém as dez skills, doze papéis, referências aplicáveis, licenças e atribuições. Em destino temporário, a verificação detecta divergência sem modificar arquivos. Reinstalação preserva extras e a reversão preserva alterações alheias. |
| AC-022 | O parecer identifica evidência, resultado e limitações para cada CAP, para o pacote e para cada ambiente declarado. Consolida os cinco indicadores disponíveis desde F0 e as exceções de cada ambiente. Não há regressão bloqueante no escopo promovido. Uma capacidade operacional não exercitada permanece pendente nesse ambiente. |

### Fase 3 • Adoção e melhoria

| ID | Resultado observável esperado |
|---|---|
| AC-023 | O piloto permite localizar duração, agentes acionados, retrabalho, falhas e consumo ou custo disponíveis. Dado ausente permanece desconhecido. Só propor otimização com gargalo observado, comparação pertinente e critério para mantê-la ou descartá-la. |
| AC-024 | Uma demanda diferente percorre o escopo admitido. O registro permite identificar a próxima ação sem depender da conversa original. A volta ao fluxo anterior está demonstrada em ambiente descartável, sem perder o trabalho produzido. A decisão final nomeia escopo, restrições e responsável. |

**Momento da paridade.** Em G2, usar as medições disponíveis desde F0. Em F3, reaproveitá-las para decidir se vale otimizar.

## Escopo de compatibilidade

- **Núcleo** — regras e validadores independentes do transporte, exercitados por comportamento.
- **Integração** — cada combinação anunciada identifica o harness e a versão observados, ações validadas, limitações de permissões e estratégia de retorno. A presença no catálogo permite avaliação.
- **Operação** — diferenciar procedimento revisado, simulação em ambiente descartável e efeito externo observado. A decisão de adoção menciona o nível demonstrado.
- **Documentação especializada** — para material de referência, conferir conteúdo, atribuição, aplicabilidade e acionamento no contexto certo. Não instalar uma stack apenas para demonstrar a existência do guia.

O histórico de testes e as evidências do projeto original orientam a seleção das provas. A aprovação da nova integração depende da revisão e do ambiente que efetivamente serão usados.

## Matriz de paridade

Registrar na última coluna a decisão e a referência da prova por ambiente. Usar uma referência compartilhada quando o mesmo resultado comprovar várias linhas. Indicar qualquer exceção na linha correspondente. A estratégia é uma intenção de migração. Preservar mantém o comportamento, reutilizar aproveita código existente, adaptar altera a integração e redesenhar revê a política.

As provas citadas estão em `.omp/state/execucao/` no projeto de origem. As decisões técnicas valem para o escopo descrito no [relatório](docs/execucao.md). A validação local usa Windows, com exceções Linux indicadas. A aprovação de uma referência é documental. A decisão de produto em G2 permanece separada.

| Capacidade | Comportamento | Tarefa | Aceite | Estratégia | Resultado e evidência |
|---|---|---|---|---|---|
| CAP-001 | Entrada, aceites e autorização | T-009 | AC-009 | Adaptar | Local aprovado com decisões e limites em F1/9-10-12.json e F2/t014-15-final.tap |
| CAP-002 | Rotas curta e completa | T-009 | AC-009 | Preservar | Local aprovado para as duas rotas em F2/t014-15-final.tap |
| CAP-003 | Entrega local sem Git | T-009 | AC-009 | Preservar | Windows aprovado em F1/promoted.json, alvo sem Git |
| CAP-004 | Leitura independente de requisitos | T-014 | AC-014 | Adaptar | Leitura real aprovada em F2/contract-collect-requirements.json e F2/contract-proof.json |
| CAP-005 | Contexto de revisão e reaproveitamento | T-012 | AC-012 | Adaptar | Local aprovado com revisão vigente em F1/green-wave.tap e F1/promoted.json |
| CAP-006 | Arquitetura proporcional | T-014 | AC-014 | Preservar | Aprovada a decisão documental no contrato §8 e F2/contract-collect-architecture.json |
| CAP-007 | Contratos de API e consumidores | T-014 | AC-014 | Preservar | Aprovados os consumidores no contrato §8, F2/t018-handoff.md e F2/contract-collect-architecture.json |
| CAP-008 | Crítica independente da especificação | T-014 | AC-014 | Adaptar | Crítica independente aprovada em F2/contract-collect-architecture.json e F2/contract-proof.json |
| CAP-009 | Dependências, IDs e recursos | T-010 | AC-010 | Reutilizar | Local aprovado em F1/green-scheduler.tap e F1/9-10-12.json |
| CAP-010 | Capacidade e paralelismo observado | T-010 | AC-010 | Adaptar | Windows aprovado com 25,805 s simultâneos em F1/resume.jsonl e F1/9-10-12.json |
| CAP-011 | Escrita exclusiva, aliases e recursos comuns | T-010 | AC-010 | Adaptar | Aprovado em F2/g2-tests.log e F2/wsl-all-node.tap, junction no Windows e symlink de arquivo no Linux |
| CAP-012 | Completude dos retornos e respectivas revisões | T-013 | AC-013 | Adaptar | Local aprovado em F1/promoted.json após segunda validação |
| CAP-013 | Modelo, esforço e escalada justificada | T-008 | AC-008 | Redesenhar | Política local aprovada em F1/selection-green.tap e F1/t011.json |
| CAP-014 | Modelo solicitado, resolvido e observado | T-008 | AC-008 | Adaptar | Windows aprovado em F1/T008-codex.json e F1/T008-opencode.json, sem atestar modelo físico |
| CAP-015 | Tentativas, falhas e continuidade | T-010 | AC-010 | Adaptar | Retomada aprovada em F1/resume.jsonl e F1/t011.json, falhas injetadas identificadas em F1/9-10-12.json |
| CAP-016 | Checkpoint e passagem de contexto | T-007 | AC-007 | Adaptar | Local aprovado em F1/78.json e G1.json, retomada no mesmo ambiente |
| CAP-017 | Fatias de comportamento e TDD | T-011 | AC-011 | Preservar | RED e GREEN aprovados na mesma fatia em F1/t011.json |
| CAP-018 | Revisão técnica e de requisitos | T-012 | AC-012 | Preservar | Dois pareceres aprovados em F1/promoted.json |
| CAP-019 | Rastreabilidade entre spec, código, testes e provas | T-013 | AC-013 | Preservar | Rastreabilidade local aprovada em G1.json e F1/promoted.json |
| CAP-020 | Identidade das instâncias de revisão | T-012 | AC-012 | Adaptar | Instâncias independentes aprovadas em F1/promoted.json e F2/entrega/review-recovery-green.tap, com nova leitura após falta de evidência |
| CAP-021 | Estado TDD, aceites normativos e migração | T-007 | AC-007 | Reutilizar | Migração local aprovada em F1/legacy-out.json e F1/compat.log |
| CAP-022 | Inventário, classificação e revisão do delta | T-007 | AC-007 | Adaptar | Delta local aprovado em F1/78.json e F2/g2-tests.log, links simbólicos também em Linux |
| CAP-023 | Documentação funcional atual | T-014 | AC-014 | Preservar | Guia e documentos aprovados em F2/contract-proof.json e F2/contract-collect-draft.json |
| CAP-024 | Segurança proporcional ao risco | T-015 | AC-015 | Preservar | Aprovada análise do exemplo de baixo risco em F2/t015.md |
| CAP-025 | Integridade e revalidação por fase | T-013 | AC-013 | Adaptar | Revalidação local aprovada em G1.json e F2/t018-handoff.md |
| CAP-026 | Aplicação dos controles no CI e servidor | T-017 | AC-017 | Preservar | Aprovado no GitHub privado em F2/github-enforced.json e F2/github-pr2-actions.json |
| CAP-027 | Plano sem efeitos, publicação, merge e deploy | T-018 | AC-018 | Adaptar | Aprovado no GitHub privado e clone Windows. F2/entrega/ship-plan.json, F2/entrega/merged6.json e F2/entrega/deploy6.json. Release avaliada em CAP-038 |
| CAP-028 | Triagem pós-entrega | T-020 | AC-020 | Reutilizar | Aprovada nas duas rotas. F2/t020-f1.json e F2/entrega/retro-result.json após deploy pelo Ship |
| CAP-029 | Retrospectiva com até três propostas | T-020 | AC-020 | Preservar | Limites aprovados em F2/t020.md, uma proposta não executada em F2/entrega/triagem.json |
| CAP-030 | Duração, custo, retrabalho e defeitos | T-022 | AC-022 | Adaptar | Medições locais aprovadas em G0.json, G1.json e docs/execucao.md. Custo total desconhecido |
| CAP-031 | Domínio, glossário e decisões | T-014 | AC-014 | Preservar | Revisão documental aprovada em F2/t014-19.md e contrato §8 |
| CAP-032 | Design e verificação renderizada | T-015 | AC-015 | Preservar | Renderização aprovada em F2/t015-ui.txt e F2/t015-catalogo.png |
| CAP-033 | Acessibilidade | T-015 | AC-015 | Preservar | Foco e teclado aprovados em F2/t015-ui.txt, sem leitor de tela |
| CAP-034 | Segurança de aplicação por tecnologia | T-015 | AC-015 | Preservar | Aprovada seleção do guia JS para DOM em F2/t015.md, sem extrapolar para outras tecnologias |
| CAP-035 | Referências React e Next.js | T-015 | AC-015 | Preservar | Seleção documental aprovada em F2/t015.md, sem executar a stack |
| CAP-036 | Referências PostgreSQL | T-015 | AC-015 | Preservar | Seleção documental aprovada em F2/t015.md, sem banco em execução |
| CAP-037 | Busca estrutural opcional | T-016 | AC-016 | Preservar | Guia opcional aprovado em F2/t016.md, uso dispensado no caso reduzido |
| CAP-038 | Preparação de release, proteção e versões | T-017 | AC-017 | Adaptar | Aprovada no GitHub privado. F2/t017.md e F2/github-enforced.json comprovam os controles. Auto-merge comum em F2/release-proof/timeline8.json e F2/release-proof/ci8.json. Release Please com identidade temporária e CI autorizado em F2/release-proof/pr11-checked.json, F2/release-proof/published.json e F2/release-proof/verified.json. Sem ensaio com PAT |
| CAP-039 | Operação autorizada de host Linux | T-019 | AC-019 | Adaptar | Aprovada operação isolada em F2/t019-wsl.json e F2/host-docker/host-operation.json, com reversão em F2/host-docker/limpeza.json. Sem exposição pública, ACME ou firewall de provedor |
| CAP-040 | Escrita e validação de instruções para agentes | T-014 | AC-014 | Adaptar | Instruções aprovadas em F2/sdd-source-green.tap, F2/sdd-summary-green.tap e F2/contract-proof.json |
| CAP-041 | Diagnóstico e regressão | T-016 | AC-016 | Preservar | Regressão aprovada em F2/t016.md e F2/t016-catalog-green.tap |
| CAP-042 | Conflitos resolvidos pela intenção | T-016 | AC-016 | Preservar | Merge e rebase locais aprovados em F2/t016.md e F2/t016-git-hitl.txt |

Cada linha aponta para o responsável principal. A segurança de CAP-024 se aplica desde T-001 por RNF-06. T-015 consolida as referências especializadas. Para CAP-030, T-022 reúne dados desde T-006 e T-023 os utiliza no piloto. T-021 confere o pacote transversalmente.

## Aplicação da F2

Para AC-014, a rota completa usa quatro documentos e um guia do próprio alvo. A implementação só começa após a leitura de requisitos e a crítica arquitetural independentes. Exemplo de rejeição verificável é alterar o contrato entre os pareceres e o início de RED. Para AC-015, a escolha do implementador e a revisão se aplicam ao mesmo conteúdo aprovado. Para AC-018, finalizar a onda no modo Git entrega o conjunto à etapa externa e preserva as decisões de autorização.

## F4 · Ship por demanda

**Proposta em construção.** Hoje, a abertura de uma segunda demanda no mesmo checkout pode ficar presa às provas do bootstrap. O operador precisa abrir uma issue e entregar sua mudança com a prova vigente da execução escolhida. O escopo é a seleção de provas em `new` e `ship`. A [seção F4 do backlog de evolução](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/tarefas-evolucao.md#f4) e o [plano de evolução](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/evolucao.md) registram o objetivo e a sequência da fase.

- **AC4.1** · Aceitar `--run <id>` opcional uma única vez, com valor válido segundo a Fábrica. Abrir A e depois B no mesmo alvo com caminhos obsoletos no bootstrap. Cada comando lê exclusivamente `.factory/runs/<id>/quality.json` e `quality-context.json` da execução selecionada, sem alterar `ship.config.json` ou recorrer a outra prova. Em `ship`, o argumento exato `--run` tem precedência sobre a descrição, antes ou depois dela. `ship Ajustar --run demanda-a` seleciona a execução e usa o título `Ajustar`. `ship "Ajustar --run demanda-a"` preserva a descrição literal em um único argumento e segue o modo legado. Em `new`, interpretar `--run` como par opção/valor, preservar texto embutido nos valores válidos e rejeitar valor ausente. As formas `--` e `--run=` ficam fora da sintaxe do seletor.
- **AC4.2** · Com `--run`, aplicar sempre a política vigente. Exigir `context.run_id` do relatório validado igual ao ID selecionado. Em `new`, a issue e a branch ainda serão criadas. Em `ship`, a branch aprovada no contexto independente deve coincidir por inteiro com a corrente, inclusive o número da issue. Entregar B na branch de A deve falhar mesmo com inventários idênticos. Prova trocada, contexto ausente, base obsoleta ou mistura com caminhos explícitos bloqueiam antes do efeito correspondente. Uma base que se torna obsoleta na atualização bloqueia a abertura da issue. Repetir as verificações nos pontos já previstos de revalidação.
- **AC4.3** · Uma entrega por `ship --run` exige promoção Git vigente para a execução por meio de `verifyGitHandoff`, sem criar artefatos de promoção. Consolidar A+B com um relatório que cubra da base de A à saída de B e seu contexto independente pela modalidade explícita existente. Preservar essa modalidade, a política legada sem `--run`, as proteções de versão e de qualidade e o comportamento somente leitura de `plan`, cujo `--run` já exige promoção Git. Contratos de qualidade, hooks e regras de CI continuam vigentes.

**Requisitos não funcionais.** A seleção é determinística e usa apenas leitura do estado operacional. O diagnóstico deve apontar o argumento, a prova, a identidade, a base ou a promoção que precisa ser reconciliada. O histórico registra a captura e as aprovações anteriores quando os arquivos correntes passam de planejamento a entrega.

## F5 · Preservar a base da fatia automaticamente

**Proposta em construção.** Como coordenador de uma fatia, quero disponibilizar aos dois revisores os bytes anteriores à primeira alteração e indicar quais arquivos ainda não existiam. A cópia manual do exemplo atual deixa a revisão dependente de uma etapa externa ao fluxo e pode faltar na retomada. A demanda confirmada rege os aceites abaixo. [Tarefas normativas da F5](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/tarefas-evolucao.md#f5) · [Plano de evolução](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/evolucao.md).

A base é o conjunto de originais autorizados, associado ao inventário inicial. A candidata é o conteúdo da revisão integrada em análise. Um arquivo novo estava ausente no inventário inicial. Uma cópia perdida tem hash registrado no inventário e precisa de recuperação. O recorte abrange uma fatia local da CLI nas rotas curta e completa, inclusive quando a modalidade prepara a passagem local ao Ship. Publicação e demais efeitos externos dependem de decisão de produto própria.

| Critério | Cenário e resultado esperado |
|---|---|
| AC5.1 | Ao iniciar uma fatia, validar o escopo de `tests`, `sources` e `documents` e fixar o identificador, o inventário e o escopo no checkpoint inicial antes de qualquer cópia. Preservar apenas seus originais autorizados em `.factory/runs/<runId>/base/<caminho>`, fora do inventário, antes da primeira escrita de draft na rota completa ou de RED na curta. Após GREEN, cada eixo recebe os caminhos de leitura e as ausências iniciais e é instruído a ler pessoalmente e relatar em `evidence` o arquivo, um detalhe exclusivo da base e uma diferença verificável na candidata. A instrução deixa a descoberta do detalhe a cargo do leitor. No piloto acompanhado, o coordenador retoma a execução, verifica os dois relatos na mesma revisão e registra os dois IDs de execução, com `capacity: 1`, `limit: 5`, zero cópias manuais e zero reentradas. |
| AC5.2 | Para cada caminho autorizado, a presença de chave própria em `baseline.files` identifica um original cujo SHA-256 precisa coincidir com o da cópia. A ausência inicial é identificada explicitamente pelo confronto entre escopo e chaves próprias do inventário. Na reabertura, reutilizar o conjunto íntegro de cópias, inclusive do legado. Se a captura falhar parcialmente após o checkpoint, reter o ID, o checkpoint inicial e as cópias já gravadas. Recusar outro `begin` com o mesmo ID e recusar cópias órfãs preexistentes em uma nova demanda. Se uma cópia exigida faltar ou divergir, bloquear reserva e envio. Recuperar somente originais de origem comprovada e com SHA-256 igual ao inicial, mediante recuperação externa autorizada. Sem recuperação, abandonar a tentativa e abrir nova demanda com novo ID sobre base reconciliada. `status` e `summary` continuam consultáveis, inclusive a partir da versão inicial após falha parcial. |
| AC5.3 | Revalidar a base antes de cada despacho da fatia e novamente após as operações assíncronas, antes da reserva. Base já inválida implica zero novas reservas e envios. Restringir o acesso aos caminhos canônicos autorizados, rejeitar links e aliases de caixa na origem e no destino e usar os acessos vigentes. Verificar a identidade canônica inclusive antes de classificar uma ausência. A API genérica sem fatia, os contadores, a capacidade e as identidades independentes mantêm seu comportamento. Se somente o leitor identificar falta de acesso, retorna `BLOCKED` com `findings` vazio. O coordenador reconcilia o retorno antes de repetir ao abrigo das regras existentes. A presença da cópia sozinha é insuficiente para comprovar leitura. |

**Requisitos não funcionais.** A preservação usa bytes exatos, exclui a área operacional do inventário e deixa a revisão do produto inalterada. Escritas limitam-se ao destino autorizado e preservam cópias e checkpoints existentes. Diagnósticos identificam a causa e o caminho afetado sem expor conteúdo original. A prova dirigida e o piloto distinguem integridade local, acesso pelo leitor e comparação efetivamente observada. [Plano da F5](plan.md#f5--arquitetura-da-preservação-da-base) · [Trabalho e provas](tasks.md#f5--uma-fatia-de-preservação-da-base).

## F7 · Tipos de demanda do Ship

**História funcional da issue #13.** Como operador do Ship, quero abrir e entregar uma demanda de documentação ou manutenção com seu tipo real, da issue ao PR, para preservar o vínculo, aplicar a prova adequada e evitar impacto de versão indevido. Antes da F7, as rotas automatizadas aceitam apenas correções e funcionalidades. A fase acrescenta tipos à CLI a partir da base com F4. Produto adiou F6. Seus controles propostos ficam fora deste incremento. [Contrato da F7](contracts/interface-contract.md#11-f7--tipos-de-demanda-do-ship).

- **AC7.1.** Aceitar `new --type docs|refactor|chore "título"` com uma seleção exclusiva, tipo e título adjacentes e `--desc` e `--run` opcionais, uma vez cada, antes ou depois da seleção. Usar um mapeamento comum para os cinco tipos na abertura e na entrega. Preservar tipo no prefixo da issue, branch `tipo/N-slug`, commit convencional com `(#N)`, título do PR e vínculo `Closes #N`. Consultar o rótulo opcional antes da issue. Se a consulta for bem-sucedida e o rótulo estiver ausente, avisar e omiti-lo. Se falhar, bloquear a abertura. A CLI não cria rótulos. Entradas inválidas, conflitantes, extras ou com título normalizado vazio falham antes dos efeitos.
- **AC7.2.** Classificar pelo efeito real conforme a matriz normativa abaixo. O operador e os revisores aplicam a regra. A CLI usa a seleção de abertura e o tipo da branch na entrega. A classificação por extensão, análise automática de código e tratamento especial de urgência ficam fora do escopo.
- **AC7.3.** Preservar `--bug`, `--feat`, os rótulos obrigatórios `bug` e `enhancement`, diagnósticos legados, preflight, gates, seletor `--run`, caminhos explícitos de provas, `plan`, retomada, títulos compatíveis e auto-merge sujeito a `quality`. Uma entrega documental pode ser integrada sem mudar versão. A nova capacidade do Ship desta F7 é `feat` e segue a política de versões vigente. Nas rotas legadas, só `fix` e `feat` são consumidos como prefixos convencionais. Nas novas, valem os cinco prefixos e as regras vigentes para `!`. Distinguir falha confirmada de criação e resultado sem confirmação. Na incerteza, reconciliar conforme o contrato antes de repetir.

| Efeito real | Tipo | Prova exigida |
|---|---|---|
| Corrigir exclusivamente instruções no README | `docs` | Revisão semântica independente, consistência dos exemplos e links. Teste artificial de comportamento é inaplicável. |
| Reorganizar código preservando comportamento | `refactor` | Regressão proporcional ao comportamento afetado. |
| Atualizar dependência ou infraestrutura sem efeito funcional | `chore` | Avaliação de risco e regressão correspondente. |
| Documentar e acrescentar uma nova opção funcional | `feat` | TDD da nova lógica e revisão do guia no mesmo escopo. |
| Alterar documentação e corrigir comportamento, inclusive com urgência | `fix` | TDD com prova de regressão e gates completos. A urgência segue a mesma rota de controle. |

**Cenários de interface.** Com issue 42, `new --type docs "Atualizar guia"` gera `[docs] Atualizar guia` e `docs/42-atualizar-guia`. Em entrega nessa branch, inclusive quando ela já existia, `ship "docs: atualizar guia"` gera commit `docs: atualizar guia (#42)` quando houver mudança a commitar e PR novo `docs: atualizar guia` com `Closes #42`. `new --type fix "Corrigir busca"`, `new --type constructor "Atualizar guia"`, `new --type docs --run demanda-a "Atualizar guia"`, `new --type docs "docs:"` e `new --feat "Nova opção" --type docs "Atualizar guia"` falham sem criar issue ou branch.

**Texto de abertura e de entrega (AC7.1).** Nas cinco rotas, `new` valida a descrição normalizada, conserva o título bruto após o prefixo da issue e passa o mesmo texto bruto a `slugify`. Para formar os títulos do commit e do PR, `ship` normaliza apenas a descrição recebida na entrega e consome no máximo um prefixo de tipo reconhecido pela rota. Por exemplo, se a issue receber o número 42, `new --type docs "feat!: Guia"` gera `[docs] feat!: Guia` e `docs/42-feat-guia`. Nessa branch, `ship "feat!: guia"` gera o commit `docs!: guia (#42)` e o PR `docs!: guia` com `Closes #42` no corpo.

**Cenários de compatibilidade e recuperação.** `new --feat "docs:"` aceita o título literal. Para a issue 42 em `feat/`, `ship "docs!: guia"` gera `feat: docs!: guia (#42)` no commit novo e `feat: docs!: guia` no PR novo. Se o resultado da solicitação de criação da issue ficar sem confirmação, o operador consulta o repositório autorizado e só repete após confirmar a ausência da issue. Se encontrar a issue correspondente, reconcilia a entrega com o mesmo vínculo. Se a dúvida persistir, para.

**Requisitos não funcionais.** Resolução determinística do tipo, títulos convencionais com limite de 72 e identificação preservada, mensagens que diferenciam ausência opcional de erro de consulta, nenhuma dependência adicional e regressão local com processos Git/GH simulados. Permanecem fora desta mudança o seletor de provas da F4, a diferença preexistente de separadores do Git no Windows, hooks, workflows e configuração do Release Please.

## F8 · Recuperação observável no Ship

**História funcional da issue #16.** Como operador de uma implantação autorizada, preciso saber se os usuários recebem a versão esperada e quando interromper a promoção. Reiniciar o processo deixa em aberto qual versão responde. A decisão de produto v0.6 refina a v0.5 da F8 de `docs/tarefas-evolucao.md` sobre a base 0.4.0. O [contrato](contracts/interface-contract.md#12-f8--resultado-do-deploy) rege somente `deploy`.

- **AC8.1** · Após localizar a raiz Git, cada término controlado produz um único resumo final com versões por etapa, causa, duração total monotônica e ação, sem dados privados. Uma candidata 1.1.0 confirmada por HTTP 2xx e versão exata da unidade pós-pull sai com 0. Se a candidata divergir após parada, aguardar um único retorno seguro. Mesmo se a configuração anterior confirmar 1.0.0, a atualização falhou e sai com 1. Cada etapa tem até 20 tentativas e 19 intervalos de 100 ms. Medir os prazos externamente no ensaio.
- **AC8.2** · Pré-condição negada bloqueia antes de alterações. Falha sem tentativa de parada exige verificação humana. Parada parcial já exige recuperação. Mesmo se o novo start falhar parcialmente, comprovar nova parada antes do reset. Sem segurança, deter o retorno. Falha impeditiva, ausência de sinal anterior, silêncio ou versão divergente deixam a recuperação pendente. Suspender promoção e abrir incidente. Preservar a causa original e manter a versão ativa incerta.
- **AC8.3a** · Instalar e reverter a CLI sem serviço, endpoint ou banco. Atualização concluída sem URL sai com 0 e saúde desconhecida. Manter salvaguardas, configuração e demais comandos.
- **AC8.3b** · Para mudança incompatível com dados persistentes, exigir no [guia](README.md#f8--operação-e-recuperação) prova de backup e restauração, limite de reversibilidade e decisão do responsável. Sem evidência aplicável, bloquear essa implantação. O retorno do serviço não atesta recuperação dos dados. Aceite por leitura independente.

Sem nova opção, arquivo operacional ou mecanismo de reversão. A duração inclui a recuperação e os diagnósticos ficam separados do resumo. O ensaio isolado não certifica produção.

## F9 · Balanço operacional

- **AC9.1** — Consolidar ciclos por alvo e ID com origem e janela explícitas. Separar ensaios, duração local e tempo de entrega. Preservar lacunas, privacidade, resumo individual e checkpoints. Conferir API e CLI em `tests/summary.test.mjs`.
- **AC9.2** — Verificar separadamente dois ciclos reais distintos, fontes, limites e conferência manual de um ciclo. Sem exigir incidente.
- **AC9.3** — Registrar decisão, responsável, restrições e retorno segundo as prioridades do plano de evolução em F9. A medição não autoriza ampliação automática.
