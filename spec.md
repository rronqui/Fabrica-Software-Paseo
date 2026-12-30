# Especificação funcional • Fábrica de Software com Paseo

**Referência v0.3** · [Situação da execução](docs/execucao.md) · [Plano](plan.md) · [Tarefas](tasks.md) · [Contrato](contracts/interface-contract.md)

## Objetivo e escopo

Como responsável por uma demanda, quero escolher um ambiente de execução disponível, delegar por competência e verificar a entrega com as mesmas regras de engenharia do UsefulSkills. Quero poder mudar de modelo ou retomar a demanda sem editar a definição dos papéis, perder o histórico ou aceitar trabalho incompleto.

**Referência funcional congelada** — [UsefulSkills 0.5.0, revisão 946bb59](https://github.com/rronqui/UsefulSkills/tree/946bb59e554bcfc871d724861c07aca67a3d1b44). Usar a [matriz original](https://github.com/rronqui/UsefulSkills/blob/946bb59e554bcfc871d724861c07aca67a3d1b44/docs/capability-matrix.md), a [política compartilhada](https://github.com/rronqui/UsefulSkills/blob/946bb59e554bcfc871d724861c07aca67a3d1b44/tdd-orchestrator/references/quality-policy.md) e os contratos de cada skill como referência de comportamento. A matriz abaixo preserva os identificadores originais.

**Mudanças intencionais** — Provedor, modelo, esforço, descoberta e transporte saem das regras dos papéis. O Paseo será a primeira integração avaliada. A equivalência será julgada pelos resultados observáveis, inclusive recusas e recuperação. Diferenças em relação ao OMP devem ficar explícitas. Manter a versão original disponível e sem migração destrutiva.

**Fora do escopo inicial** — novo servidor MCP, segundo orquestrador, banco de dados, fila distribuída, interface própria, adaptadores adicionais e seleção automática treinada por IA. Não se exige provar compatibilidade com todo modelo do catálogo, atestar o modelo físico quando o provedor não o expõe ou operar infraestrutura real para validar o núcleo.

## Configuração por projeto

O projeto herda o cadastro pessoal do host. O operador autorizado pode [simular e confirmar alterações](docs/configuracoes.md) pelo Paseo no computador e no Android. A primeira leitura posterior à confirmação deve refletir o resultado, sem modificar o padrão pessoal ou outro projeto. Uma revisão desatualizada exige nova conferência. O editor compartilha o motor da CLI e o instalador automatiza seu registro no host compatível.

### Oferta do Paseo e concessão local

- A pessoa deve poder pesquisar destinos e inspecionar modelos sem cadastro na pasta aberta. O editor distingue o horário da consulta da idade da coleta, informa bloqueios e preserva os provedores que responderam corretamente.
- A escolha rápida e a guiada devem apontar para o mesmo ID. Por atividade ou lote, a projeção estrutural considera o rascunho, o risco, a rota e a classe de dados. A simulação não executa trabalho. O despacho revalida a decisão real.
- O proprietário pode autorizar uma combinação pela atividade, sem terminal. A autorização imediata é limitada à conta e ao projeto, pode ser revogada ou renovada e preserva as restrições obrigatórias. O editor oferece ajuda curta sob demanda para cada ajuste. O operador também pode reservar combinações em terminal local. Cada lote admite até 50 combinações explícitas. O cadastro e a escolha de uso são decisões separadas. A gravação do conjunto revisado é atômica e a revogação suspende o uso.
- A revisão e a confirmação devem recusar opções afetadas sem comprovação atual. Mudanças que apenas restringem o acesso podem prosseguir sem o provedor. O editor deve recuperar o resultado por recibo em caso de resposta perdida.
- A instalação deve preservar projetos e demandas anteriores. O retorno a um leitor antigo requer acervo compatível e preservação do histórico. Consulte o [contrato do editor](contracts/interface-contract.md#editor-do-projeto) e o [roteiro de ensaio](docs/configuracoes-ensaio.md).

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

<a id="f6"></a>
## F6 · Governança automática de PRs

**F6.05 · Q55 B · P2 de [§14.1](contracts/interface-contract.md#f6).** Como coordenador, quero consolidar promoções locais de produto que tornam um arquivo executável sem declarar uma alteração fictícia de bytes. Hoje a exigência de listas idênticas impede essa entrega.

1. **AC6.2** Com as demais provas válidas, se apenas o modo de um caminho passa de `100644` a `100755` ou vice-versa, admitir elegibilidade com esse caminho nos dois eixos de revisão e fora de `report.changes`. Se também mudarem os bytes, exigir o caminho em ambos os controles.
2. **AC6.7 e AC6.2** Bloquear modo sem autorização específica, justificativa ausente ou trocada, revisão incompleta ou modo entregue divergente. Preservar TDD, promoções, demais perfis, confidencialidade do diagnóstico e decisão local sem efeitos.

**Q55 B · Suspensão (§§14.1 e 14.3).** Como coordenador, quero retirar apenas os sucessos cuja prova se perdeu. Hoje a recusa pode deixar ambos vigentes. Na mesma consolidação local de produto, com recibo elegível vinculado ao destino e à prova originais e entrega integral reconstruída, considerar as demais provas válidas.

3. **AC6.2 e AC6.4** Se o caminho de modo isolado sumir de `review.files` e das atribuições dos dois eixos juntos, perder só revisão. A concordância entre listas reduzidas não comprova cobertura.
4. **AC6.7 e AC6.4** Se faltar só a linha obrigatória em `local.integration`, perder só validação. Se também faltar a cobertura, perder ambas e manter a recusa inicial por diff.
5. **AC6.4** Sem vínculo ou reconstrução, ou diante de mera divergência de outra avaliação, manter a suspensão sem inferir essas perdas. Preservar a decisão normal e os demais controles.

**Q55 B · Ausências cruzadas.** Como coordenador, quero que a falta de uma prova inteira não oculte a perda comprovada na outra origem. Com o mesmo vínculo e a entrega reconstruída, aplicar a matriz de [§14.1](contracts/interface-contract.md#f6).

6. **AC6.4 e AC6.7** Sem os retornos da revisão e sem a autorização de modo na integração original, apontar as duas perdas e manter a recusa inicial por falta de revisão.
7. **AC6.4 e AC6.2** Sem a validação atual e com a cobertura original reduzida como no item 3, apontar as duas perdas e manter a recusa inicial por diff. Em ambos os casos, distinguir ausência de substituição comprovada e preservar o item 5.

**Q55 B · Retorno inutilizável.** Como coordenador, quero identificar a perda da autorização de modo mesmo quando o formato dos pareceres impede a leitura da revisão.

8. **AC6.2, AC6.4 e AC6.7** Na suspensão do item 6, com validador original identificado, substitua a ausência dos retornos por `review.returns = {}`. Manter `eligible = false` e o primeiro diagnóstico `E_QUALITY:rejected:review`, com ambas as perdas conforme [§14.1](contracts/interface-contract.md#f6). Isolar a leitura das origens nos dois sentidos e preservar os controles dos itens 1 a 7.

**Proposta após a 0.6.0, ainda sem ativação.** Em projetos que adotarem a F6, o coordenador deve conseguir entregar uma mudança comum sem solicitar comentário, aprovação humana ou clique de merge a cada PR. O produto continua decidindo a publicação da versão. A [arquitetura](plan.md#f6) delimita o ambiente de confiança, o [contrato](contracts/interface-contract.md#f6) define a decisão e as [tarefas](tasks.md#f6) ordenam as provas.

**História funcional.** Como coordenador, quero saber se as provas cobrem exatamente a mudança que vou entregar, para impedir o reaproveitamento de um parecer em outra ponta, inclusive quando os arquivos coincidem. Hoje o CI isolado deixa essa verificação a cargo do operador.

**História de versão · F6.04d (AC6.3).** Como coordenador, quero retomar o PR gerado pelo Release Please e distinguir uma proposta tecnicamente conferida de uma versão autorizada pelo responsável. O risco é integrar uma versão com a aprovação do produto ou deixar um pedido antigo consumar o merge ao completar os controles. Para o perfil Node deste projeto, aplicar [§§14.1–14.4](contracts/interface-contract.md#f6) nos seguintes cenários.

1. **AC6.3.1 · Reconhecimento.** Com automação, origem, destino e diff integral comprovados, aceitar os quatro gerados coerentes de uma versão crescente. Trocar só a origem, manter a precedência da versão, alterar um script no próprio pacote ou acrescentar código bloqueia. Recusar classificação duvidosa e tentativa de entregar versão como produto, sem recorrer ao legado.
2. **AC6.3.2 · Avaliação.** Com prova direta própria, revisão integral nos dois eixos e validação independente do pacote, instalação e retorno da mesma revisão, admitir os gerados sem TDD fictício. Exigir que o hash do tarball inspecionado acompanhe a instalação e que o mesmo destino isolado volte à versão e ao hash do pacote anterior. Recusar prova do produto, execução reutilizada, pacote de outra versão ou extensão da dispensa ao código novo. Após reabertura no mesmo destino, divergência comprovada no ensaio original vinculado ao recibo retira só a validação. Diferença na avaliação substituta ou leitura incerta não demonstra perda original. Mesmo na primeira consulta da retomada, título ausente, nulo ou não textual suspende o avanço. Se essa for a única dúvida, conservar ambos os sucessos sem publicar status e ainda tentar o desarme autorizado com releitura. Título textual divergente comprova perda comum. Apurar outras perdas demonstráveis no mesmo destino mesmo sob suspensão.
3. **AC6.3.3 · Retomada.** Sem desarme confirmado, leitura conclusiva do PR e prova válida, bloquear publicação, reutilização de sucessos e avanço. Reconfirmar o desarme antes do último verde. Mesmo com desarme sem efeito, retirar uma só vez cada sucesso atribuível afetado, sem exigir o par aprovado. Se o pedido voltar após a revisão e faltarem os pareceres, confirmar remotamente a retirada da revisão e manter a validação pendente. Preservar a renovação da geração, inclusive com falha parcial. Nunca pedir auto-merge de versão.
4. **AC6.3.4 · Decisão.** Mesmo com três sucessos, reter a versão sem autorização válida. Com autorização específica, repetir os controles e a leitura final. Se a base mudar ou a autorização vencer ou for revogada durante a reconciliação, bloquear na consulta final. Com tudo vigente, liberar apenas o merge manual da ponta conferida pelo coordenador.

A simulação local deve ser reproduzível, idempotente e sem exposição da prova. Preservar prazo por tentativa, contratos v1 e integração automática do produto elegível. Preparação da distribuição e ativação real pertencem a 05 e G6.

**Retomada de produto em 04b (AC6.1–5 e AC6.7).** Como coordenador, quero retomar pelo URL do PR sem outro push e saber se ainda posso confiar na aprovação. Se apenas a revisão foi confirmada, o Ship reconfere as provas e completa a validação faltante. Se outro PR usou a mesma ponta durante a avaliação, fechar esse PR não devolve validade ao recibo. Depois de uma reabertura também preciso de nova avaliação. Se surgir um P1 enquanto o CI estiver indisponível, quero distinguir a retirada confirmada dos efeitos ainda pendentes (AC6.4).

**F6.05 · Primeira retomada (AC6.4 e AC6.3.2).** Como coordenador, quero que uma revisão revogada deixe de aparecer como aprovada já na primeira chamada. Com recibo elegível, mesmo destino, ponta exclusiva e histórico atribuível, se o produto aprovado tiver pedido externo que continua armado após o desarme, retirar só o sucesso da revisão perdida e preservar a validação íntegra. Na retomada, repetir o desarme pendente sem republicar nem avançar. Se a reabertura mudar apenas a geração de produto ou versão, suspender imediatamente e tratar as perdas comprovadas nessa chamada. Sem perdas, conservar os sucessos. Em ambos os casos de reabertura, exigir renovação para avançar.

**AC6.4 · Retorno ao PR aprovado.** Como coordenador, quero ver a revisão perdida já ao retomar o PR 41, aprovado sem eventos. Fecho o 41 e consulto o PR 42 na mesma ponta exclusiva, com dois eventos próprios. A entrega fica suspensa sem retirada. Fecho o 42 e reabro o 41. Com destino original, ponta exclusiva e histórico de status atribuível, os dois eventos do 41 contam mesmo que o 42 tenha igual quantidade. Se apenas a revisão foi revogada, a primeira chamada publica somente `fabrica/review` em `failure`, mantém a validação em `success` e bloqueia avanço e renovação. A repetição com a mesma prova não publica nada.

**F6.05 · Q49 B · Retomada sob suspensão.** Como coordenador, quero que o Ship reconheça uma reabertura mesmo quando o compartilhamento impediu registrar um destino único. A descoberta da adesão, o diagnóstico e a compatibilidade Windows permanecem em A. B limita-se aos seguintes cenários locais de [§§14.2–3](contracts/interface-contract.md#f6).

1. **AC6.4** Aprovar o PR 41, compartilhar a ponta, suspender sem destino e fechar e reabrir o 41 antes de recuperar a exclusividade. Na primeira constatação, mesmo com renovação disponível, recusar avanço, renovação e novos sucessos. Retirar apenas perdas comprovadas e atribuíveis no destino original. Sem perda, conservar o par. Sem reabertura, admitir renovação válida já ao recuperar a exclusividade. Após reabertura, admitir retomada autorizada posterior.
2. **AC6.3.2–3** Como coordenador, quero que `ship` e `reconcile` só desarmem o PR interno com proteção, política ativa, autoridade do emissor e destino confirmados na observação vigente, inclusive em erro. Cada nova observação invalida a confirmação anterior. Mesmo com PR inicialmente armado, se a segunda consulta perder permissão, ficar indisponível ou revelar outra identidade, suspender sem desarme nem status. O mesmo vale para origem externa. Com escopo e autoridade confirmados, tentar o desarme e reler mesmo com título inconclusivo, mantendo o avanço suspenso. Em caso de perda, retirar uma só vez os sucessos atribuíveis afetados mesmo se o desarme falhar ou não surtir efeito.
3. **AC6.1 e AC6.4** Com o par confirmado e CI em curso, uma primeira leitura de 20 s deixa no máximo 580 s na tentativa. Expirar sem pedir merge e retomar sem republicar. Lista do SHA selecionado sem `quality`, conclusão `skipped` ou desconhecida bloqueiam imediatamente.

**AC6.4 · Retirada após suspensão.** Como coordenador, quero saber qual aprovação perdeu sua prova ao recuperar a exclusividade da ponta. Com histórico atribuível, se faltar apenas o recibo de revisão no relatório em disco, espero que a validação permaneça verde. Se o mapa avaliado perder um caminho obrigatório, espero a retirada de ambos, mesmo quando o contexto independente divergir ou sua leitura falhar. Sem perda comprovada, esses dois impedimentos isolados mantêm a suspensão sem retirar os sucessos. Repetir a retomada não duplica efeitos confirmados. Se só o recibo vincular a prova original, uma anotação livre no destino não deve ocultar a perda de `README.md` na ponta. Com o mapa íntegro nas mesmas condições, espero conservar os dois sucessos sem rearmar o auto-merge.

No rascunho posso observar o par e, após ativação verificada, aproveitar a mesma decisão íntegra. Para produto novo ou existente, só aceito o pedido com CI vinculado ao PR e só considero a entrega concluída com commit e CI final confirmados. Um pedido agendado continua pendente. A fatia recusa versões, inclusive as geradas pelo Release Please.

**História de consolidação local · F6.05.** Como coordenador, quero reunir o Ship e o bootstrap desenvolvidos em árvores distintas em um único PR de produto, preservando as provas de cada fatia para que ninguém revise ou valide a própria contribuição e nenhuma reprovação local passe despercebida na suspensão. A reabertura de F6.01 limita-se ao [§14.1](contracts/interface-contract.md#f6). A decisão continua local, determinística e sem escrita, rede, execução do candidato ou exposição de dados privados.

- **AC6.2.1** Em `consolidated`, aceitar duas ou mais promoções locais verificadas enquanto vigentes, com referência independente ao conjunto completo e destino real do PR final. Recusar mistura com Git, substituição, duplicação, omissão, tentativa superada, aprovação vencida ou troca da ponta mesmo com conteúdo igual. Preservar as três rotas, a cadeia Git v1 e a versão.
- **AC6.2.2** Aceitar sequência, intervalo documental comprovado e base paralela quando cada alteração da fase até a entrega tiver origem e resolução conferidas. Preservar os seis arquivos exclusivos do bootstrap, resolver os cinco documentos comuns e incorporar a nova fatia e os ajustes de integração. Bloquear perda, conflito aberto, alteração alheia ou modo divergente. Exigir os dois eixos independentes e os dez controles sobre o resultado inteiro. Recusar omissão de autor RED ou GREEN local em `review.authors` mesmo com referência válida. Sem distinguir caixa, aceitar autoria repetida entre fatias com uma só entrada e demais autores legítimos. Nenhum autor pode revisar o relatório, atuar em qualquer eixo ou validar o conjunto.
- **AC6.2.3** Ao conferir perdas, uma fatia local íntegra sem PR próprio preserva ambos os controles. Perda comprovada só de sua origem afeta apenas validação. Na suspensão, divergência isolada de `approval.revision` na reavaliação preserva ambos. Com `handoff.green.exit_code = 1` na mesma promoção, antes ou depois dela, retirar só validação se as demais provas estiverem íntegras. Acumular falhas simultâneas de revisão e prova comum conforme §14.3. Dúvida suspende sem presumir perda.

**Cenários locais de AC6.2 e AC6.7.** Dado um destino independente e provas vigentes, a entrega direta, a promoção individual e a consolidação podem resultar em elegibilidade local para o Ship. Na consolidação, basta perder a origem de uma fatia ou a revisão do conjunto para bloquear. Mantidos os mesmos bytes, trocar apenas o SHA esperado da ponta deve impedir a decisão positiva. Com ausência de adesão confirmada, preservar as chamadas anteriores conforme §14.4. Uma decisão local favorável ainda exige as verificações posteriores do servidor.

**Requisitos não funcionais.** A primeira fatia funciona sem rede ou transporte, em leitura, com resultado reproduzível para as mesmas entradas e sem expor provas privadas. Na fase completa, limitar a espera do CI a 10 minutos por tentativa (§14.2), preservar a retomada idempotente e suspender em caso de dúvida sobre identidade ou vigência.

**F6.05 · Q53 A.** Como coordenador, quero reconhecer a entrega e suas provas antes de alterar o PR, mesmo quando as leituras discordam. Valem os limites e a confiança v1 do [contrato](contracts/interface-contract.md#f6).

1. **AC6.5** Mesmo com sucesso antigo, grafia ambígua ou colisão entre status e check em qualquer página impede comprovar o emissor, ativar ou declarar prontidão. Histórico canônico continua sujeito à última ocorrência e à origem.
2. **AC6.4** Na suspensão, uma reprovação no original, na cópia ou pelo validador prevalece para retirada mesmo com digest divergente. No mesmo destino exclusivo e atribuível, retirar só a validação perdida uma vez. Divergência isolada bloqueia sem provar perda.
3. **AC6.3.1–3** Em PR de versão armado, componente diferente ou identidade incerta impede desarme e status, inclusive após erro. Confirmado o alvo completo e a autoridade, título inconclusivo isolado ainda permite o desarme devido.
4. **AC6.2, AC6.3 e AC6.7** Ao abrir PR comum com autorização, sem auto-merge, vincular a ponta revisada ao número real só depois da abertura. Para PR existente, conferir o destino e reconciliar sem recriar.

**F6.05 · Q54 A · AC6.1 e AC6.5.** Como coordenador, quero que o Ship recuse a mesma ambiguidade de `quality` que impede o bootstrap de comprovar a origem ([§§14.2 e 14.4](contracts/interface-contract.md#f6)).

1. **AC6.5** Na ponta ou no merge temporário, `quality` aprovado e `Quality` de outro emissor, mesmo em páginas distintas, bloqueiam o pedido. O mesmo vale para duplicata exata ou variante isolada, ainda que a outra árvore esteja válida.
2. **AC6.1** Com os demais controles satisfeitos, um `quality` válido por árvore ou apenas no temporário permite prosseguir. Sem candidato no temporário, avaliar a ponta. No commit integrado, ambiguidade ou grafia inválida deixa a confirmação pendente, sem novo pedido.

**F6.05 · Q55 A.** Como coordenador, quero evitar que um indício F6 passe pelo legado ou que o Ship confirme um squash com resultados ambíguos ([§§14.2 e 14.4](contracts/interface-contract.md#f6)).

1. **AC6.5 e AC6.7** Mesmo na última página da ponta, `Fabrica/Review`, `FABRICA/VALIDATION`, colisão de nomes reservados ou leitura inconclusiva impedem o auto-merge legado. Confirmada a ausência de adesão e indícios, preservar o pedido comum mesmo com CI pendente. Sem adesão, bloquear `reconcile`.
2. **AC6.1, AC6.4 e AC6.5** Após o squash, um check `fabrica/review` na ponta ou um status `Quality` no integrado suspende a confirmação, assim como duplicidade, grafia inválida ou página indisponível em qualquer dos dois SHAs. Sem novos efeitos nem reenvio. Com o par vigente na ponta e o push integrado válido, aceitar CI prévio só no temporário, mantidas as demais garantias da Q53 e Q54 e os prazos vigentes.
3. **AC6.1, AC6.4, AC6.5 e AC6.7** Como coordenador, quero que cada check corresponda ao SHA consultado. Se a última página da ponta trouxer um check de outro SHA, bloquear o legado e a seleção mesmo com `quality` válido no temporário. Aplicar a mesma recusa no temporário e na confirmação da ponta e do integrado. Manter a pendência, sem exigir sucesso adicional na ponta ou no legado.
4. **AC6.4 e AC6.5** Como operador, quero distinguir merge consumado de confirmação concluída. Em toda recusa de confirmação após o merge, inclusive por status ou check ambíguo, informar que o merge ocorreu, a confirmação está pendente e o motivo específico. Preservar sigilo, suspensão, precedência dos diagnósticos e ausência de novos efeitos remotos ou reenvio.

5. **AC6.1, AC6.4, AC6.5 e AC6.7** Como operador, quero identificar primeiro a colisão que impede confirmar o squash. Se a mesma consulta do integrado traz o check `fabrica/review` do SHA correto na primeira página e `quality` de outro SHA na segunda, informar o homônimo como no caso simples. Mesmo sem colisão, um `lint` de outro SHA mantém a confirmação suspensa. Em ambos os casos valem as garantias do item 4.

**F6.05 · Q56 A · [§14.4](contracts/interface-contract.md#144--contrato-do-release-bootstrap).** Como coordenador, quero evitar tanto um pedido legado baseado em proteção incerta quanto uma adesão que o Ship recusaria.

1. **AC6.5 e AC6.7** Sem política, com proteção habilitada e resumo sem contextos, bloquear o auto-merge se a resposta completa for `{}` ou contradisser o resumo, mesmo só na releitura. Se `restrictions.users` indicar um usuário, recusar lista vazia, identidade trocada ou conteúdo conflitante. Aceitar o mesmo usuário com dados adicionais e revisão independente. Priorizar o indício F6. Preservar o legado com leitura coerente e controles independentes, satisfeitas as demais condições.
2. **AC6.5** No mesmo ruleset, `quality` e `Quality` de integrações distintas ou extras `audit` e `Audit` impedem proposta aplicável e gravação em `setup` e `upgrade`, mesmo quando só `snapshot.project` contém a colisão e a regra efetiva está limpa. Recusar nomes inválidos sem exceção inesperada. Preservar `quality` canônico do Actions com `audit` único e o retorno autorizado.
3. **AC6.7** Demonstrar cada causa isoladamente com regressão e controle positivo nas fixtures existentes, sem ampliar efeitos, dependências ou política v1.
4. **Q58 A · AC6.5 e AC6.7** Como coordenador, quero que uma entrada correta não oculte outra contraditória. Na leitura inicial ou na releitura, bloquear o pedido se o usuário `41` com login `fixture-user` coexistir com `41` e login `other`, em qualquer ordem. Examinar cada lista de controles comuns no resumo e no detalhe, inclusive listas aninhadas e entradas extras. Admitir usuário distinto, enriquecimento compatível e omissões permitidas por §14.4.

**F6.05 · Q59 A · Q60 A · Q61 A · Q62 A · Q63 A · Q64 A · Q65 A.** Como coordenador, quero que o primeiro compartilhamento invalide a avaliação mesmo com falha de gravação ou com auto-merge rearmado depois de um desarme confirmado. Quero que o recibo desse desarme impeça a reutilização de uma prova anterior ao compartilhamento. Como operador, quero saber se o merge ocorreu e quais ações continuam pendentes. Como coordenador, quero distinguir uma retirada recuperável de um conflito que exige intervenção, preservar a decisão de outro emissor, distinguir a primeira negativa da retirada de um sucesso e poder desarmar o auto-merge mesmo se a retirada ficar pendente antes ou depois do primeiro POST, sem repetir efeitos. Quero também evitar que a adesão grave uma proteção que o Ship recusaria.

1. **AC6.4** Com dois sucessos e perda comum, retirar ambos se o destino, a exclusividade e a autoria continuarem comprovados. Se após retirar a revisão outro emissor publicar na validação, parar antes do segundo POST. Manter a pendência também com destino divergente, ponta compartilhada ou leitura incerta. Tentar o desarme autorizado independentemente. Reconciliar resposta perdida sem duplicar efeitos. Perda isolada afeta só o controle correspondente. Quero também que a retirada respeite o que o Ship descobre ao reconferir o PR.
   - **1a** Com retirada pendente e reavaliação já concluída, outro PR passa a compartilhar a ponta só na terceira leitura do PR, antes do POST. Invalidar essa avaliação e preservar a retirada. Recuperada a exclusividade, concluir a retirada sem novos sucessos nem auto-merge com a prova antiga. Admitir reavaliação válida posterior à nova suspensão. Mesmo com reabertura ou pedido rearmado, aplicar 1d à invalidação por compartilhamento.
   - **1b** Se essa leitura revelar merge consumado sem auto-merge armado, gravar de imediato o commit e a suspensão, avisar o operador e encerrar sem escrita remota adicional, mesmo que a próxima consulta falhasse.
   - **1c** Na primeira decisão negativa, zero bytes de resposta exigem `Retirada pendente.` e nenhum outro POST de status na chamada, mesmo com confirmação histórica. Ao retirar dois sucessos, só continuar após perda simples de resposta nas condições de §14.3. Contradição, erro genérico ou falha ao salvar, inclusive após resposta contraditória, interrompem os POSTs até o fim da chamada. Com retorno normal, erro genérico, resposta contraditória ou vazia no primeiro POST, aplicar a mesma recuperação se falhar uma vez a gravação da confirmação histórica da revisão. Antes ou depois da substituição, manter os POSTs interrompidos, preservar a intenção durável da validação e confirmar o desarme autorizado. Reconciliar a revisão sem repeti-la e retomar só a validação autorizada. Na reprovação explícita e na perda comum, se falhar a gravação da intenção antes do primeiro POST, não enviar nenhum status. Se falhar a gravação da resposta contraditória e faltar histórico, manter o efeito incerto. Em toda saída sem confirmação persistida, realinhar o recibo em memória à última imagem durável comprovadamente própria sob a mesma reserva antes de tentar e confirmar o desarme autorizado (§14.3), inclusive em 1a. Retomar só efeitos comprovadamente ausentes.
   - **1d** Com duas aprovações e pedido armado, pode falhar a primeira gravação da revogação e da retirada, antes mesmo da ação `failure`, ou a da nova suspensão em 1a. Com erro pontual antes ou depois da substituição, interromper os POSTs de status, tornar duráveis a suspensão vigente, a revogação e a pendência sob a mesma reserva e confirmar o desarme independente autorizado. Desde a primeira escrita, se o recibo mudou durante a leitura da prova, preservar a alteração alheia e parar sem desarmar. Aplicar a mesma proteção na recuperação e ao confirmar pelo histórico na retomada (§14.3).
   - **1e** Em PR interno autorizado, verificar compartilhamento e geração antes de toda saída por desarme de auto-merge, com ou sem recibo. Um desarme real pode deixar recibo inelegível sem suspensão. Se o pedido for rearmado e outro PR passar a usar o mesmo SHA, registrar a suspensão antes do segundo desarme. Preservar referência e intenções. A regra vale também para versão e produto agendado que voltou a rascunho. Com prova elegível, preservar a apuração das perdas antes do desarme de pedido externo ou de versão (§§14.2–3). Se a leitura falhar, bloquear avanço e manter o desarme devido. Sem recibo, ao observar a ponta compartilhada, gravar a suspensão completa já na primeira imagem. Com `EIO` único antes ou depois da substituição, recuperar sob reserva (§14.3). Restaurada a exclusividade sem eventos, recusar a avaliação anterior em duas retomadas consecutivas, sem POST de status nem auto-merge. Isso não cancela retirada devida por intenção anterior. Com ou sem esse erro, confirmar por releitura o desarme autorizado independente da gravação inicial, sem ampliar escopo ou autoridade. Preservar renovação válida.
   - **1f** Na retomada de 1c após contradição sem histórico, se falhar a gravação da confirmação recuperada antes ou depois da substituição, informar `Retirada pendente.`, realinhar e verificar o resultado do desarme autorizado sem repetir o POST. Se o pedido rearmado continuar ativo ou falhar a releitura do PR após a tentativa, informar também `Desarme pendente.` sem perder o primeiro aviso nem prosseguir com a validação nessa chamada. A falha de leitura deixa o resultado desconhecido. Ao terminar a releitura obrigatória, mesmo com pedido ativo ou leitura falha, conferir a imagem do recibo e a reserva. Se o conflito surgir nessa leitura, informar a causa segura junto às pendências. Se a escrita do desarme encontrar conflito e a releitura revelar merge, avisar que o merge ocorreu e orientar a suspensão da entrega mesmo que falhe a gravação desse fato. Preservar terceiros e impedir novos efeitos desde o conflito.
   - **1g** Mesmo com escrita parcial ou falha de sincronização, remover apenas o temporário criado pela tentativa. Preservar reservas e arquivos alheios.
   - **1h** Se o recibo divergir ou a reserva se perder durante a confirmação do merge, preservar juntos o aviso de merge consumado, a confirmação pendente e a causa segura de §14.2. Isso inclui a recusa da prova ou do CI integrado antes da gravação final quando só a releitura de recuperação detectar o conflito. Preservar terceiros e demais recusas específicas, sem novos efeitos remotos. Como coordenador, quero receber em 1f, 1h e nas demais recusas todos os avisos devidos até o fim da limpeza. Se falhar a conferência ou liberação da reserva, manter a recusa e os fatos anteriores, acrescentando só a causa segura aplicável, sem presumir o resultado.
2. **AC6.5 e AC6.7** Com proteção habilitada e contextos vazios, se o resumo exigir o usuário 41 em `restrictions.users`, detalhe vazio nessa lista ou só com 42 bloqueia proposta e aplicação sem gravação. Exigir a coerência de Q58 também na adesão. Aceitar 41 enriquecido e outro usuário distinto se as demais condições valerem.
3. **AC6.7** Preservar as matrizes de 1–2, inclusive 1a–1g de Q59–63. Preservar os 184 casos da Q64 e demonstrar a fidelidade das páginas simuladas independentemente do Ship. Preservar o RED causal de 1e, 1f e 1h e do rearme de 1e sem observador. No seguimento S3, exigir RED das três perdas de diagnóstico de 1f e 1h, controles anteriores aprovados e GREEN integral das duas suítes juntas. Uma falha de preparação ou de prazo não prova o defeito. Registrar versão do Node e tempos de ambas as fases, até 25 s por arquivo e 30 s por subprocesso da CLI. Preservar isolamento, política v1, contratos públicos e demais fluxos.

**F6.05 · S3 · Q66 A · Revisão df5904e0.** Como operador, quero distinguir o que ainda preciso reconciliar, o que não foi possível conferir e o que comprovadamente mudou, mesmo quando a recuperação ou a limpeza também falha. Hoje a última exceção pode ocultar a primeira causa. Aplicar a [tabela de §14.3](contracts/interface-contract.md#143--mudança-e-retirada) a `ship` e `reconcile`, mantendo 1c, 1f e 1h, sigilo, prazos, autoridade, elegibilidade e efeitos de §§14.2–3.

1. **Q66.1 · AC6.4/7** Se a intenção falhar antes do primeiro POST ou a resposta for contraditória, conservar causa e retirada pendente mesmo com desarme falho, ativo ou sem confirmação. Acumular a incerteza do desarme quando devida. Manter a retomada histórica sem duplicação.
2. **Q66.2 · AC6.4/7** Com ponta compartilhada e erro de transporte na releitura após desarme, informar compartilhamento e desarme sem confirmação, sem erro bruto, com uma única tentativa autorizada e nenhum POST.
3. **Q66.3 · AC6.4/7** Com recibo ou reserva intactos e leitura final falha, identificar o objeto da conferência inconclusiva. Preservar os avisos anteriores e bloquear efeitos na dúvida. Distinguir ausência comprovada, conflito real, reserva alheia e erro de remoção. Exigir propriedade para remover.
4. **Q66.4 · AC6.7** No caso 47, exigir a causa específica da falha de liberação e excluir perda, falha de conferência e sucesso. Preservar as demais asserções e os 114 nomes de publicação em ordem e multiplicidade. Exigir RED por asserção nas três causas anteriores e GREEN integral, inclusive conjunto.

**F6.05 · S3 · Estabilização após Q66 (AC6.4/7).** Como operador, quero saber por que a entrega foi recusada e o que ainda exige confirmação para retomar sem repetir efeitos. O coordenador autorizou apenas o diagnóstico local de `ship` e `reconcile` na base `f29808b4`. Valem a [precedência de §14.3](contracts/interface-contract.md#143--mudança-e-retirada) e os limites de Q26 e Q45.

1. **I1** A causa comprovada persiste. Se a ponta passar a ser compartilhada na reconferência antes do primeiro POST e falhar a releitura após o desarme, conservar reprovação, compartilhamento e pedido de reavaliação.
2. **I2** Manter cada pendência legítima até sua confirmação contratual. Em I1 informar ambas, com zero POSTs de status e uma tentativa de desarme. Com retirada confirmada e pedido ainda ativo, manter a reprovação `E_QUALITY` e só o desarme pendente.
3. **I3** Leitura inconclusiva do recibo ou da reserva identifica a falha de conferência sem presumir conflito.
4. **I4** Distinguir objeto inicial inválido da troca de recibo regular já observado por diretório durante a releitura do desarme. Só a segunda situação comprova substituição. Informar divergência e preservar terceiros.
5. **I5** A limpeza conserva a saída anterior, inclusive prefixos e avisos de recuperação, sem duplicações.
6. **I6** Preservar decisões, efeitos, ordem, autoridade, elegibilidade, prazos, interfaces públicas e v1. Nenhuma persistência adicional.
7. **I7** Exibir apenas mensagens seguras, sem dados privados nem erros brutos. Exigir RED causal nos três P2, GREEN e controles dentro dos limites de AC6.7.

**F6.05 · S3 · Corretiva única sobre `d2aa6ec3` (AC6.4/7).** Como operador, preciso distinguir o que impediu cada efeito do que ainda falta confirmar. O coordenador mantém I1–I7 e os três casos anteriores. Aplicar a mesma [precedência de §14.3](contracts/interface-contract.md#143--mudança-e-retirada) aos cinco cenários.

1. **I1, I2, I5** Após merge, se a leitura alcançada no caso 46 comprovar revisão inelegível, conservar a causa específica, a recusa genérica e a perda da reserva. Se o CI final estiver pendente e a gravação encontrar recibo divergente, conservar pendência e conflito. Em ambos preservar o prefixo, sem falso sucesso nem repetição na saída normal.
2. **I1, I2, I6, I7** Informar o impedimento de política tanto antes do POST de retirada quanto antes do desarme após retirada confirmada. Manter a releitura e somente as pendências reais, sem repetir efeitos.
3. **I3, I4, I6** A distinção de I4 também vale se a primeira inspeção comprovar ausência e surgir um diretório antes da primeira gravação. Exigir divergência e preservar terceiros.

**F6.05 · Q67 A · Revisão integral 319b64e8.** Como operador, quero que a primeira retomada retire sucessos sem prova e que o motivo do bloqueio me indique se devo corrigir a proteção ou restabelecer a consulta. O coordenador autorizou um ciclo local distinto da estabilização já aprovada. Preservar Q26, Q45, autoridade, elegibilidade, proteções, sigilo, prazos e saídas v1.

1. **Q67.1 · AC6.4 · §14.3** Em produto interno de volta a rascunho com pedido próprio armado, par elegível atribuível e mesma ponta exclusiva, com ou sem reabertura, retirar só a revisão revogada na primeira chamada, mesmo com desarme ineficaz. Na segunda, não repetir o POST confirmado. Mesmo sem perda, desarmar quando autorizado. Nunca avançar nem renovar com o rascunho armado.
2. **Q67.2 · AC6.2/4/7 · §14.1** Na suspensão de Q55 B por mudança só de modo, variar a caixa em qualquer uma das duas representações do validador original deve conservar as perdas independentes e o primeiro diagnóstico. Manter o bloqueio de execução alheia e o rigor da nova aprovação.
3. **Q67.3 · AC6.5/7 · §14.4** Na proposta e aplicação de `setup` e `upgrade`, exigir em `runF6` o motivo de divergência do exemplo Q59 A e distinguir consulta indisponível. Ambos bloqueiam sem efeitos. Preservar controles compatíveis, incerteza, reserva e retorno.

**F6.05 · Q68 A · AC6.5/7 · [§14.4](contracts/interface-contract.md#f6).** Como operador de `setup` ou `upgrade`, preciso reconhecer uma transição interrompida mesmo sem lock, para evitar intervir na proteção enquanto devo aguardar ou reconciliar. O P2 comum dos pareceres sobre 2405c71e restringe a correção de Q67.3 ao diagnóstico de `runF6`.

1. **Q68.1** Com aquisição confirmada no mesmo destino antes da criação do lock e divergência simultânea de proteção, conservar `busy` se o PID puder estar vivo, inclusive com `--resume`. Com morte comprovada e sem autorização de retomada, conservar `reconciliation-pending`.
2. **Q68.2** Após liberar o lock, se persistir o marcador de limpeza do destino e falhar a inspeção de proteção, conservar `restore-pending`, inclusive em `upgrade`. Ausência ou incerteza local não comprova transição.

Sem efeitos adicionais, exposição de dados ou nova autorização. Preservar v1, Q26, Q45, §14.1, Ship integralmente e os controles de Q67, incluindo reserva presente, proposta, aplicação e retorno normais.

**F6.05 · Q69 A · AC6.5/7 · [§14.4](contracts/interface-contract.md#f6).** Como operador de `setup` ou `upgrade`, preciso saber quando reconciliar proteções já lidas. Na candidata 12273d57, uma segunda divergência pode me levar a tentar restabelecer uma consulta que funcionou. O coordenador limitou Q69 ao P2 do parecer técnico F6-total-technical-8.

1. **Q69.1** Na proposta e aplicação, sem impedimento prioritário, duas fontes legíveis incompatíveis produzem `additional-protection`. Manter o diagnóstico de Q59 A se, além da troca de usuário, divergir `strict` ou houver troca dos emissores entre dois contextos válidos.
2. **Q69.2** Consulta indisponível ou dados insuficientes produzem `additional-protection-unavailable` sob a mesma precedência. Preservar Q68.1–2 e a reserva. Fontes compatíveis, inclusive com detalhe enriquecido, conservam a elegibilidade anterior.

Ambos os erros bloqueiam sem escrita nem exposição de dados. Manter v1, autorização, destinos, Q26, Q45, §14.1 e Ship integralmente. Sem novas leituras ou efeitos.

**F6 · Q127 · DRAFT · P1 e P2 · AC6.3/4/7 · §14.3.** Como operador de produto em `ship` com PR existente ou `reconcile`, quero retomar o PR correto quando dois PRs usam a mesma ponta.

1. **Q127a** Com decisão de 42, só desarmar 41 por proteção com autoridade vigente e destino exato. Persistir o merge observado de 41 mesmo sem SHA. Em erro, troca de base ou ponta, retorno à original ou evento contraditório, zero novos desarmes, POSTs ou pedidos para 41. Recusar integração alheia. Preservar alvo, prova, elegibilidade e histórico de 42, sem transferir aprovação nem dispensar suspensões obrigatórias.
2. **Q127b** Se 41 integrar primeiro, inclusive aprovado em A e desarmado em B, permitir renovar 42 após reavaliação vinculada com três execuções novas. Apenas listar 42 aberto não basta. Completar o SHA de 41 só com destino e evento originais coerentes, mantendo a aprovação renovada de 42 e demais pendências.

Exigir recuperação durável em v1 dentro dos prazos de Q125. Preservar reabertura, pedidos próprios Q119–121, guardas Q126, versão e bootstrap.

**F6 · Q126 · DRAFT · P1 · AC6.3/4/7 · §14.3.** Como operador de `ship` ou `reconcile`, quero que a retomada de um PR de produto preserve uma divergência já vista e encerre ações após o merge.

1. **Q126a** Com agendamento ou desarme pendente, conferir identidade sob a reserva correta desde a primeira leitura do PR existente, inclusive na preparação de `ship --body-file`, antes de classificar ou agir. Mesmo número e URL em outro repositório de base exigem suspensão durável antes da recusa. Restaurar o destino não confirma a aprovação antiga nem permite novo pedido sem reavaliação vinculada. Preservar indisponibilidade isolada, retorno coerente, merge próprio e fluxo sem pendência.
2. **Q126b** Se o PR 41 integrar no destino exato B do desarme autorizado de auto-merge externo, persistir o merge com ou sem SHA, inclusive com recibo mínimo. Preservar eventual aprovação em A sem transferi-la. Recusar alvo alheio. Mesmo após erro, reabertura em C, troca de ponta ou histórico contraditório, impedir novos efeitos nesse PR. Só completar o SHA por leitura coerente da integração original. Preservar pedidos próprios, versão, Q125 e sigilo v1.

**F6 · Q125 · DRAFT · P2 · AC6.3/4/7 · §14.3.** Como operador de `ship` ou `reconcile`, quero confirmar o merge de 41 sem interromper a entrega renovada de 42. Hoje, 42 aberto na mesma ponta impede até a leitura dos eventos de 41.

1. **Q125** Com 41 integrado em rascunho e sem SHA na evidência anterior, aceitar a confirmação de Q124b mesmo com 42 ainda aberto. Se o alvo original, o histórico e o evento confirmarem C, gravar apenas C em 41. Leitura ausente, inconclusiva ou contraditória mantém a pendência e permite nova consulta. Preservar integralmente a decisão de 42 e demais vínculos. Sem pedido, desarme, POST, transferência de aprovação, promoção ou reativação. Elegibilidade, publicação e pedido de merge exigem ponta exclusiva. O desarme protetivo autorizado independe dessa exclusividade e exige destino e autoridade vigentes.

**F6 · Q124 · DRAFT · P1 e P2 · AC6.3/4/7 · §14.3.** Como operador de `ship` ou `reconcile`, quero confirmar a integração anterior sem interferir na entrega vigente.

1. **Q124a · P1** O PR 41 integrado em rascunho, com ou sem SHA, continua terminal após renovação legítima do PR 42 na mesma ponta. Buscar pelo PR em toda a cadeia v1 antes de reservar pela ponta. Mesmo se 41 reaparecer aberto e armado em outra ponta ou base, inclusive em erro, não desarmar, publicar, pedir merge, criar reserva acionável ou transferir decisão.
2. **Q124b · P2** Se 41 voltar fechado e integrado no alvo original com SHA C e evento C, completar por leitura apenas seu registro. Com D contra C, evento ausente ou histórico indisponível, manter a confirmação pendente e permitir nova consulta. Preservar vínculos, decisão e retomada legítima de 42, isolamento entre PRs, versão e pré-merge.

**F6 · Q123 · DRAFT · P1 e P2 · AC6.3/4/7 · §14.3.** Como operador de `ship` ou `reconcile`, quero retomar a entrega de um PR já integrado sem repetir ações nem perder a possibilidade de confirmar o SHA correto.

1. **Q123a · P1** Antes de escolher a reserva pela ponta, reconhecer o merge registrado do próprio PR, mesmo sem pedido pendente ou SHA. Se reaparecer aberto com outra ponta ou base, inclusive em recuperação de erro, não criar segunda reserva capaz de agir, desarmar, publicar ou pedir merge. Outro PR na mesma ponta conserva seu fluxo e sua classificação.
2. **Q123b · P2** Na raiz ou na base alternativa, só completar o SHA após confirmar por leitura o alvo e o evento no histórico. Se a leitura indicar D e o evento C, faltar evento ou a leitura for inconclusiva, manter o merge terminal sem fixar SHA. Aceitar C quando ambos confirmarem C. Preservar aprovação, isolamento, v1, versão e fluxo pré-merge.

**F6 · Q122 · DRAFT · P1 · AC6.3/4/7 · §14.3.** Como operador de `ship` ou `reconcile`, quero retomar uma entrega sem agir novamente sobre um PR já integrado.

1. **Q122a** Após aprovação em A e merge observado do PR vinculado na base B do desarme, encerrar ações mesmo sem SHA e em recuperação de erro. Se o PR reaparecer aberto com auto-merge ativo ou o histórico divergir em A, B ou C, nenhuma repetição pode gerar desarme, POST ou pedido.
2. **Q122b** Preservar o vínculo em B e a aprovação em A sem transferi-la. Recusar outra integração em A, mesmo com SHA válido. Só completar por leitura o SHA ausente da integração original confirmada. Manter isolamento entre PRs, fluxo anterior ao merge, versão e compatibilidade v1.

**F6 · Q121 · DRAFT · P1 · AC6.3/4/7 · §14.3.** Como operador de `ship` ou `reconcile`, quero que uma divergência durante o primeiro desarme de produto impeça reutilizar a aprovação ao voltar a pronto.

1. **Q121a** Com agendamento confirmado e PR de volta a rascunho, desde a gravação do desarme até sua confirmação, verificar identidade sob reserva em cada leitura, inclusive na mesma chamada e em recuperação de erro, com ou sem resposta. Antes de classificar ou interpretar `merged`, persistir suspensão por destino comprovadamente alheio, mesmo com `merged=true` e labels ilegíveis. Sem anúncio de merge, SHA ou efeito alheio.
2. **Q121b** Restaurar o PR original e voltar a pronto sem reavaliação não autoriza novo auto-merge, mesmo na mesma ponta. Preservar renovação vinculada, merge próprio com SHA, confirmação tardia sem reenvio e repetição sob autoridade atual. Falha de rede isolada não prova divergência. Manter sigilo, idempotência, Q99.7 e fluxos sem pendência.

**F6 · Q120 · DRAFT · P1 e P2 · AC6.3/4/7 · §14.3.** Como operador, quero retomar em `ship` ou `reconcile` o desarme inconclusivo do meu pedido de produto, mesmo se o agendamento foi confirmado desde o início ou só na volta a pronto.

1. **Q120a · P1** Após desarme sem efeito em rascunho, com ou sem resposta, voltar a pronto sem outra mudança mantém Q99.7, avisos, status e idempotência. Na retomada, inclusive em erro, PR em B com proteção em C, destino divergente, troca de emissor ou método ou falta de autoridade impedem desarme. Se ainda necessário, repetir só com prova vigente. Confirmar desligamento tardio sem reenvio. Uma confirmação encerra as tentativas correspondentes, sem apagar pendência posterior.
2. **Q120b · P2** Conferir identidade antes de classificar cada leitura ou interpretar `merged`. Mesmo número, URL e ponta em outro repositório de base não autorizam anúncio, SHA ou efeito. Confirmar integração própria com SHA. Preservar sigilo, suspensão até reavaliação vinculada, versão, demais desarmes e retiradas e fluxos sem pendência.

**F6 · Q119 · DRAFT · P1 e P2 · AC6.3/4/7 · §14.3.** Como operador, quero retomar o mesmo pedido de produto com segurança por qualquer entrada de entrega, inclusive `ship --body-file` com PR existente. A intenção pendente do PR determina a recuperação, independentemente do comando.

1. **Q119a · P1** Desde a primeira observação na entrega até confirmar, manter o vínculo sob reserva, inclusive em erro e após um ou mais desarmes pendentes com ou sem resposta. Aplicar Q116–118 a cada tentativa. Se o PR 41 ainda indica B e a proteção já indica C, recusar repetição. Destino divergente, método ou emissor trocado e perda de autoridade também impedem repetir. Com B vigente e pedido próprio ativo comprovado, repetir e reler. Já desligado, confirmar sem reenvio.
2. **Q119b · P2** Conferir identidade antes de classificar cada resposta ou interpretar `merged`. Mesmo número e URL em outro repositório de base não permitem anúncio, registro de SHA ou efeito. Confirmar merge próprio com SHA. Preservar sigilo, suspensão até reavaliação vinculada e fluxo sem pendência. Corpo do PR e envio da branch ficam fora do escopo.

**F6 · Q118 · DRAFT · P1 e P2 · AC6.3/4/7 · §14.3.** Como operador, quero retomar com segurança o pedido próprio de produto cuja primeira releitura falhou e cujo desarme ficou sem confirmação.

1. **Q118a · P1** Sob reserva, manter a intenção e a suspensão após um ou mais `disable` pendentes, com ou sem resposta. Se o PR 41 avançou de A para B e ainda indica B quando a proteção já indica C, não repetir, nem ao recuperar erro. A cada retomada, exigir as guardas de Q117 e pedido ativo próprio com emissor e autoridade atuais antes de repetir. Com B comprovado e pedido ainda ativo, repetir e reler. Já desligado, confirmar por releitura sem reenvio. Pedido alheio, troca de emissor ou perda de permissão impedem desarme.
2. **Q118b · P2** Conferir identidade em cada resposta antes de classificar ou anunciar integração. Mesmo número e URL com outro repositório de base e `merged=true` não geram anúncio, registro de SHA ou efeito. Confirmar merge próprio com SHA. Preservar sigilo, isolamento, demais desarmes e retiradas e exigir reavaliação vinculada à geração atual sem reutilizar a avaliação suspensa.

**F6 · Q117 · DRAFT · P1 · AC6.3/4/7 · §14.3.** Como operador, quero que a retomada de um pedido próprio de produto pendente por falha da primeira releitura retire o auto-merge quando só avançar o SHA da mesma base protegida.

1. **Q117a · Avanço exclusivo** Sob reserva, observar antes da classificação e de interpretar `merged`, persistindo a suspensão da avaliação antiga ao detectar a divergência. No PR 41 aberto, pronto ou em rascunho, reconfirmar destino e autoridade atuais conforme o contrato v1, desarmar o pedido ativo na mesma retomada e reler a confirmação. Em duas retomadas, um único desarme se já desligado na segunda. Sem aprovação antiga, novo pedido ou POST pelo destino vencido.
2. **Q117b · Limites** A observação não concede autoridade. Destino distinto, base atual sem comprovação ou falta de autoridade impedem desarme. Sem avanço, manter confirmação legítima sem reenvio. Preservar Q116, sigilo, persistência e recuperação de resposta incerta, demais retiradas e reavaliação vinculada. Confirmar merge próprio com SHA, sem efeito, registro ou anúncio de integração alheia.

**F6 · Q99.18 · DRAFT · P2 · AC6.4/7 · §14.3.** Como operador, quero que cada nova chamada de `reconcile` confira o PR solicitado mesmo quando um diretório já ocupa o lugar do recibo.

1. **Q99.18 · Q65 1f** Se a inspeção parar nesse diretório, consultar o PR uma vez e recusar por `recibo privado inválido`. Não seguir, adotar, alterar ou remover o objeto, expor dados privados ou autorizar efeitos. A troca durante uma releitura continua sendo divergência.
2. **Q99.18 · Controles** Sem anomalia, manter as consultas normais. Com intenção própria pendente, preservar a reserva e a observação anterior à classificação de Q116, o isolamento entre PRs e a precedência de indícios e erros.

**F6 · Q116 · DRAFT · Operação após Q99.17.** Como operador, quero impedir auto-merge quando não consigo verificar a proteção e retomar um pedido de produto sem atribuir a ele a integração de outro destino.

1. **Q116a · P1 · AC6.5/7 · §14.4** Sem política, exigir tipo textual legível e não vazio em cada regra efetiva e do projeto na preparação e na releitura. Array, objeto, texto vazio ou só espaços bloqueiam o legado sem efeito, mesmo só na segunda consulta. Preservar a prioridade de indícios reais e a comparação integral sem distinguir caixa de Q99.17a. Com tipo válido, `Fabrica/Review` indica adesão, `audit`, sufixos e URLs em metadados por si só não.
2. **Q116b · P2 · AC6.3/4/7 · §14.3** Se a leitura após o pedido falhar, conferir a primeira observação disponível em `reconcile` antes de classificar ou interpretar `merged`. No PR 41, mesma URL e base de outro repositório, suspender mesmo se a resposta for recusada. Nunca anunciar ou registrar merge alheio, inclusive com suspensão anterior. Restaurar os dados com pedido ativo na mesma geração não recupera a aprovação nem permite reenvio. Nova falha de rede isolada mantém pendência. Merge próprio confirma com SHA.

Manter isolamento sob reserva, inclusive entre PRs do mesmo commit, recuperação Q113 e compatibilidade v1. Escopo local de produto, sem promoção, mudança de bootstrap ou da posição de versão.

**F6 · Q99.17 A · DRAFT · Dois P2 após a promoção 29.** Como operador, quero continuar uma entrega legada com verificações adicionais e saber se a integração anunciada corresponde ao meu pedido.

1. **Q99.17a · AC6.5/7 · §14.4** Sem política, na preparação e na releitura, comparar cada contexto reservado por inteiro, sem distinguir caixa, nas regras efetivas e locais, no resumo e na proteção clássica completa aplicável. Com fontes legíveis e sem outro indício, `fabrica/review-extra` ou `audit` com URL contendo `fabrica/review-app` permitem o legado. Recusar por adesão se surgir `fabrica/review` ou `Fabrica/Review`, mesmo só na segunda consulta. Preservar prioridade dos indícios reais, configuração explícita, vínculo, reserva e recusa por leitura inconclusiva.
2. **Q99.17b · AC6.3/4/7 · §14.3** Após pedido de produto no PR 41, com mesma URL e número, labels válidos e `merged=true`, se `base.repo.full_name` divergir ou houver outra divergência comprovada de repositório, referência ou destino, recusar com diagnóstico seguro e manter suspensão Q115. Sem anunciar “Merge consumado”, registrar integração alheia, renovar autorização ou repetir efeitos. Preservar precedência e confirmação do merge próprio, recuperação por resposta perdida, avisos de gravação, desarme e retirada independentes.

**F6 · Q115 A · DRAFT · AC6.3/4/7 · §14.3.** Como operador, quero que a retomada do pedido de produto no PR 41 preserve a suspensão se a primeira releitura mostrar o PR 42, aberto ou integrado.

1. **Q115 · P2** Comparar os campos conhecidos do destino antes de interpretar `merged` ou descartar a resposta por classificação. Divergência comprovada exige suspensão no recibo próprio sob reserva, sem atribuir integração alheia nem conferir autoridade ou produzir efeitos no outro alvo. Restaurar o PR 41 na mesma geração com pedido ativo não libera `armed=true`, aprovação antiga ou reenvio. Preservar a precedência do merge próprio consumado e o registro do seu SHA. Indisponibilidade isolada mantém a confirmação pendente e permite retomada legítima.

**F6 · Q114 A · DRAFT · AC6.3/4/7 · §14.3.** Como operador, quero que a retomada conserve a divergência que a classificação ocultaria e me avise se falhar o registro do desarme.

1. **Q114a · P2** Na primeira releitura após pedir merge de produto, suspender a decisão sob reserva no recibo próprio se um campo conhecido provar outro destino, mesmo com `head.ref=release/foo` ou `base.repo.full_name` divergente e labels ilegíveis. Sem autoridade ou efeitos no alvo alheio. Restaurar os dados na mesma geração com pedido ativo não autoriza `armed`, aprovação antiga ou novo pedido. Leitura indisponível deixa a confirmação pendente e admite retomada legítima.
2. **Q114b · P2** Se falhar a gravação de `answered` do desarme antes ou depois da troca, avisar da falha local sem dados sensíveis, separá-la do erro remoto e interromper os POSTs restantes. Reler e conservar a confirmação válida do mesmo destino sem repetir o desarme. Preservar intenção e diagnóstico de conflito.

**F6 · Q113 A · DRAFT · AC6.3/4/7 · §14.3.** Como operador, quero retomar um pedido de merge de produto sem perder uma revogação ou divergência já observada.

1. **Q113a · P1** Com resposta normal ou perdida e falha ao gravar `answered` antes ou depois da substituição, realinhar apenas imagem própria comprovada sob reserva. Recusar conflito real. Conservar intenção e erro, bloquear novos POSTs nessa chamada e reler o PR. Merge consumado prevalece. Nunca repetir pedido incerto.
2. **Q113b · P1** No mesmo destino, se o PR voltar a rascunho armado com revisão revogada, apurar e persistir perda e suspensão já nessa chamada sob reserva, mesmo na falha de (a). Desarmar independentemente da retirada após reconfirmar autoridade e destino. Sem essas garantias ou reserva, recusar a ação. Com prontidão e prova restauradas na chamada seguinte, retirar só a revisão atribuível, manter validação válida e não reutilizar a avaliação suspensa nem pedir merge de novo.
3. **Q113c · P2** Divergência na primeira releitura suspende a decisão no recibo v1 sem efeito no alvo alheio. Restaurar até o nome da base na mesma geração com o pedido ainda ativo não apaga a divergência nem confirma `armed`. Reconciliar só com autoridade e destino vigentes, sem aprovação antiga ou novo pedido.

**F6 · Q112 A · DRAFT · AC6.2/3/4/7.** Como operador, quero manter credenciais e referências privadas fora do Git e reconhecer apenas o agendamento autorizado do produto.

1. **Q112a · AC6.2/7 · §14.1 · P1** Em `ship` e `reconcile`, excluir do ambiente de cada chamada Git as seis chaves do contrato em qualquer caixa, desde a primeira consulta e no adaptador, mesmo sem política. Preservar as demais chaves, o ambiente do coordenador e os dados de `gh`, sem expor valores em nenhum sistema operacional.
2. **Q112b · AC6.3/4 · §§14.2–14.3** Após pedir auto-merge, inclusive com resposta incerta, priorizar merge consumado. Só confirmar `armed=true` no mesmo PR aberto e pronto, com destino integral, emissor e método devidos. Mesmo com SHAs iguais, nome, ID ou referência ausente ou divergente de origem ou base suspende a confirmação, sem ação no alvo alheio. Preservar intenção e divergência observada, sem repetir pedido incerto.
3. **Q112c · AC6.3/4 · Q67.1** Se o mesmo produto voltar a rascunho com pedido ativo, apurar perdas e tratar o desarme na própria chamada, mesmo com retirada pendente. Reconfirmar autoridade e destino antes de desarmar. Sem novo pedido, inclusive sob falha de escrita. Preservar Q111 antes do envio, produto válido e versão manual.

**F6 · Q111 A · DRAFT · AC6.3/4/7.** Como operador, quero impedir uma integração com destino incerto e distinguir uma negativa comprovada de uma prova incompleta, inclusive após reinício.

1. **Q111a · AC6.3/4 · P1** Na última consulta do passo 5 de §14.2, exigir origem e base internas completas em produto e versão. Mesmo com IDs e SHAs iguais, nome ausente ou divergente em qualquer lado implica zero pedidos de merge. Manter sucesso do produto válido e decisão manual da versão.
2. **Q111b · AC6.4/7** Na primeira negativa de versão sem `review.files`, com retorno `BLOCKED`, IDs canônicos e resposta vazia sem efeito, remover só `proof.executions` do recibo impede todo novo POST, inclusive em retomadas sucessivas. Com lista íntegra ou omissão genuína por identidade incerta, preservar a repetição legítima e a confirmação.
3. **Q111c · AC6.4/7** Na primeira negativa direta de versão sem `review.files` e `review.authors`, um parecer `PASS` com achado P3 sem `confidence` não permite enviar `failure` por coincidência de autoria. Exigir parecer completo para colisão nas três fontes, mantendo a reprovação comprovada e os erros de formato Q109.

Preservar sigilo, idempotência, diagnósticos e compatibilidade v1. Sem ampliação de permissões.

**F6 · Q99.16 A · DRAFT · AC6.4/7.** Como operador, quero retomar uma negativa legítima sem repetir uma falha com uma lista de execuções que a versão anterior jamais gravaria.

1. **Q99.16a** Na comparação Q99.15, exigir o conjunto completo pré-Q110 conforme §14.2. Um único ID desconhecido ou em branco impede a lista inteira. Preservar o controle com texto e espaço final.
2. **Q99.16b** Sem `review.files`, com ID de revisão igual a um espaço ou uma tabulação e resposta vazia sem efeito, confirmar a ausência no histórico. Repetir uma única falha de revisão com recibo antigo íntegro sem `executions`, nenhuma com lista artificial. Nova consulta sem envio. Manter saída 1, stdout vazio, causa `missing:review`, referência e histórico anterior, sem avanço.
3. **Q99.16c** Preservar Q71.1, Q72, Q73, Q99.14, Q110 e Q99.15, inclusive negativas válidas, bloqueio por mudança de título, alvo ou prova e rigor na captura e leitura de toda renovação. Manter esquema, demais decisões, desarme, retiradas, dependências e bootstrap.

<a id="q99-15"></a>
**F6 · Q99.15 A · DRAFT · AC6.4/7.** Como operador, quero concluir a mesma negativa de versão após atualizar o adaptador. A diferença entre os registros de execução pode travar a retirada ou indicar pendência já resolvida.

1. **Q99.15a** Sem `review.files`, com espaço final no `executionId` de um revisor e resposta vazia ao primeiro POST, retomar o recibo v1 pré-Q110 vigente e não suspenso. Com ausência de efeito comprovada, enviar um único `failure` de revisão na mesma referência. Com efeito comprovado, confirmar sem repetir. Concluir conforme o [contrato](contracts/interface-contract.md#q99-15) e reconciliar novamente sem POST nem pendência espúria.
2. **Q99.15b** Exigir comparação integral da negativa vinculada, inclusive se restar outro controle a retirar. Prova ou título alterados e conflitos impedem envio. Preservar Q72 por tentativa, Q73.2 e [Q110](#q110) na captura e em toda renovação.
3. **Q99.15c** Preservar formato v1, recibos íntegros, primeiras causas, desarme, retiradas, proteção, bootstrap e dependências. Captura incerta continua sem IDs. Conferir retomadas legítimas e bloqueadas de Q99.14 e Q110 nos [limites locais](tasks.md#q99-15).

<a id="q110"></a>
**F6 · Q110 A · DRAFT · AC6.4/7.** Como operador, quero renovar uma negativa vinculada de versão suspensa antes do envio somente se puder distinguir as novas execuções de todas as anteriores. Um espaço na borda do ID pode ocultar reutilização e liberar aprovações indevidas.

1. **Q110a** Na primeira negativa de [Q99.14](#q99-14), aplicar o [formato v1](contracts/interface-contract.md#q110) a cada revisor e ao validador. Lista ausente ou ID inválido mantém a autoria incerta e veta a renovação, sem lista parcial, preservando causa e suspensão. Zero retornos explícitos com validador válido têm autoria conhecida.
2. **Q110b** Mesmo com renovação completa, bloquear ID inválido em qualquer elo gravado ou reutilização entre papéis ou caixas distintas. Em `space` (espaço final no revisor), `padding` e `validator` (espaço inicial no revisor ou validador), inclusive se o ID reaparecer sem espaço, exigir saída 1, zero POSTs, sem substituição nem avanço.
3. **Q110c** Com zero, um ou dois pareceres anteriores conhecidos, ausência de efeito comprovada e todos os vínculos, renovar com quatro POSTs e histórico intacto. Preservar elegibilidade, desarme, retiradas, bootstrap, dependências e demais fluxos. Manter compatibilidade v1 e os [limites de prova](tasks.md#q110).

<a id="q99-14"></a>
**F6 · Q99.14 A · DRAFT · AC6.4/7.** Como operador, quero renovar na mesma ponta uma negativa de versão direta suspensa antes do envio, mesmo quando a revisão original teve menos de dois retornos. O mínimo histórico universal impede essa retomada.

1. **Q99.14a** Sem `review.files`, com `review.returns=[]` ou um retorno identificado `BLOCKED`, trocar o título antes do POST persiste a suspensão sem ação nem status. Restaurar o título ou renovar parcialmente mantém o bloqueio. Com ausência de efeito comprovada e [renovação completa](contracts/interface-contract.md#q99-14), obter os quatro envios do controle de dois pareceres, nova referência e histórico preservado, sem merge.
2. **Q99.14b** Aceitar lista curta conhecida só na negativa vinculada. Exigir ao menos três execuções em cada aprovação anterior e na nova avaliação. Vetar autoria incerta, reutilização em toda a cadeia sem distinguir caixa, prova incompleta ou ação pendente.
3. **Q99.14c** Preservar primeira negativa e causa v1, Q72 por envio, Q73.2, Q74.4, Q108, Q109, Q99 e §14.3. Sem alterar elegibilidade, retiradas, desarme, bootstrap ou dependências, nem produzir efeitos fora do destino. Exigir [provas cumulativas e revisão independente](tasks.md#q99-14).

<a id="q109"></a>
**F6 · Q109 A · DRAFT · AC6.4/7.** Como operador, quero identificar no PR a reprovação comprovada mesmo quando falta outra prova. Na primeira negativa de versão direta com histórico vazio e destino confirmado, os dois P2 de Q108 exigem estes [cenários v1](contracts/interface-contract.md#q109).

1. **Q109a** Conferir cada formato presente de cada achado independentemente das ausências. Sem `review.files`, prioridade 4 em achado completo reprova só revisão com ou sem `evidence`. Prioridade 3 válida ou falta isolada não bastam. Preservar `missing:review`.
2. **Q109b** Conservar a versão comprovada pelos gerados Git da tentativa. Sem `evaluated.head`, só o FAIL de inspeção vinculado ao pacote correto reprova validação nesse contraste. PASS ou FAIL de outra versão não gera envio. Preservar `inconclusive:material`.
3. **Q109c** Manter Q108, Q72 por tentativa, Q77, Q85.4, Q88.2 e v1 sem avanço, alteração de elegibilidade, desarme ou retiradas independentes. Exigir [prova cumulativa isolada](tasks.md#q109) sem mudar bootstrap ou dependências.

<a id="q108"></a>
**F6 · Q108 A · DRAFT · AC6.4/7.** Como operador, quero ver no PR cada reprovação comprovada mesmo se faltar autoria ou a reconstrução Git parar cedo. A revisão integrada de Q107 encontrou três P2 nesses dois caminhos. Aplicam-se os [cenários v1](contracts/interface-contract.md#q108) à primeira negativa de versão direta com histórico vazio e destino confirmado.

1. **Q108a** Conferir separadamente cada formato presente da revisão e do vínculo privado antes de exigir o conjunto, filtrar ou comparar. Retornos vazios ou identidade privada com espaço inicial reprovam só revisão mesmo com as faltas indicadas. Preservar `missing:review` sem inferir colisão.
2. **Q108b** No adaptador Git, reprovar ambos os controles por formato inválido verificável em qualquer lado vinculado mesmo antes da decisão. Falta, divergência bem formada ou normalização inconclusiva isoladas não autorizam POST.
3. **Q108c** Reconfirmar Q72 a cada tentativa. Preservar primeira causa, efeitos autorizados, desarme, retiradas e elegibilidade de Q99.2 e Q100–107. Exigir [provas locais isoladas e limitadas](tasks.md#q108).

<a id="q107"></a>
**F6 · Q107 A · DRAFT · AC6.4/7.** Como operador, quero saber quais controles reprovaram a prova mesmo quando a primeira mensagem indica falta ou divergência. Dois P2 persistem sobre Q99.13 aprovada localmente. Escopo restrito à primeira negativa de versão direta sob as [condições e cenários v1](contracts/interface-contract.md#q107).

1. **Q107a** Detectar lista de autores vazia ou identidade presente malformada apesar das duas ausências de revisão. Publicar só em revisão. Com lista válida e apenas as ausências, não publicar. Preservar Q102–104.
2. **Q107b** Detectar formato inválido de blob vinculado em cada árvore confiável, inclusive com inventários diferentes ou material incompleto. Publicar em ambos os controles. Falta ou divergência válida isolada não gera envio.
3. **Q107c** Preservar diagnóstico inicial, elegibilidade, retirada independente, desarme e guardas por envio. Exigir [provas locais limitadas e revisão independente](tasks.md#q107) em ciclo único. Versão separada.

<a id="q99-13"></a>
**F6 · Q99.13 · DRAFT · AC6.4/7.** Como operador, quero identificar a reprovação comum mesmo quando falta parte da prova. A guarda coletiva oculta os dois avisos sem permitir a entrega.

1. **Q99.13a** Na primeira negativa de versão direta, com destino, título, vigência e leituras confirmados, Q72 satisfeita, histórico vazio e restante válido, exigir a [matriz de cinco casos](contracts/interface-contract.md#q99-13). Nenhum sucesso ou avanço.
2. **Q99.13b** Conferir independentemente o formato v1 de cada campo presente do material comum. Preservar a primeira causa e distinguir rejeição comprovada de ausência, divergência e incerteza. Manter elegibilidade, desarme e retiradas.
3. **Q99.13c** Revalidar a F6 integral e demais origens com lock Q106 intacto, nos [limites locais e etapas independentes](tasks.md#q99-13). Versão separada.

<a id="q99-12"></a>
**F6 · Q99.12 · DRAFT · AC6.5.** Como operador, quero revisar e retomar uma proposta sem divulgar revisores no relatório compartilhado. Mesmo após corrigir os vetos, a proposta ainda expõe identidades fora de `differences`.

1. **Q99.12a** Conferir o [relatório v1 completo](contracts/interface-contract.md#q99-12) serializado por operação, inclusive proposta original e retomada. Sem projeto ou com parâmetro local omitido, um objeto remoto com `id` em `required_reviewers` mantém `check` em `legacy` e `setup` e `upgrade` em `proposal`, com quantidade indeterminável. Com lista local vazia explícita, manter `legacy` e as duas recusas, com `projectOK=false`. Preservar diferenças e eliminar listas e identidades de revisores em toda a saída.
2. **Q99.12b** Duas identidades diferentes no mesmo formato produzem o mesmo resumo de revisores e digests distintos. Recusar o digest anterior sem escrita. Preservar cálculo privado, política, elegibilidade e aplicação.
3. **Q99.12c** Renovar [provas e avaliações cumulativas](tasks.md#q99-12) de Q99.10 e Q99.11, Q105 e seis contrastes Q104, dentro dos limites de tempo e isolamento.

<a id="q99-11"></a>
**F6 · Q99.11 · DRAFT · AC6.5.** Como operador antes da adesão, quero saber quais exigências humanas remotas impedem a proposta mesmo quando meu projeto local é válido. Q99.10b deixou vetos sem explicação.

1. **Q99.11a** Com projeto legítimo ou ausente, em `decideF6` e `runF6`, conferir `differences` de `check`, `setup` e `upgrade`. Mesmo com zero aprovações mínimas, mostrar cada veto remoto isolado ou simultâneo conforme o [contrato v1](contracts/interface-contract.md#q99-11), preservando contagem e fila.
2. **Q99.11b** Com veto, manter legado comprovado e recusar propostas sem escrita. Booleanos falsos, lista vazia ou parâmetros opcionais ausentes não acrescentam exigência. Preservar sigilo, prioridades, compatibilidade, elegibilidade e retorno, sem ampliar E/S ou alterar Ship e leitura de metadados. Com projeto válido que declara `required_reviewers=[]` e lista remota não vazia, manter a divergência `project.required_reviewers` e `protection.projectOK=false`. Nas três operações, exibir só quantidades nas duas entradas de revisores, com `null` para formato indeterminável. O relatório serializado inteiro deve omitir as identidades dos revisores.
3. **Q99.11c** Revalidar cumulativamente Q99.10a–c, os dois controles Q105 por consulta e os seis contrastes Q104 com [provas e revisões renovadas](tasks.md#q99-11).

<a id="q99-10"></a>
**F6 · Q99.10 · DRAFT.** Como operador, quero identificar o que reconciliar ou verificar sem perder provas válidas. Q105 já impede o merge indevido. Restam três diagnósticos incorretos no [contrato v1](contracts/interface-contract.md#q99-10).

1. **Q99.10a · AC6.5/7.** No legado, simular resumo habilitado com `required_status_checks={}` na preparação ou só na reconferência. Com `fabrica/review` efetivo, pedir reconciliação. Sem indício, apontar inconsistência clássica. Zero pedidos de merge nos quatro casos.
2. **Q99.10b · AC6.5/7.** Sem projeto local nem adesão, ativar isoladamente cada veto humano remoto com contagem zero. Mostrar campo, esperado e observado nas três operações, mantendo legado comprovado e propostas bloqueadas.
3. **Q99.10c · AC6.6.** Em `check`, testar `[null]` e `[{}]` em cada lista de versão. Só a dimensão ilegível fica desconhecida. Preservar estado comum, prova manual e leitura independente.

Sem ampliar E/S ou expor segredos. Preservar Q26, Q45, Q56 e Q104–105 nos [limites do ciclo](tasks.md#q99-10).

<a id="q105"></a>
**F6 · Q105 A · DRAFT · AC6.5/7.** Como operador sem política, quero que o Ship interrompa o auto-merge se a proteção não puder ser interpretada, mesmo que a primeira consulta tenha sido válida. Aplicar o [contrato v1](contracts/interface-contract.md#q105) na preparação e na reconferência.

1. **Q105a** Com proteção clássica habilitada, exigir resumo e detalhe legíveis por si e coerentes entre si. Bloquear `restrictions.users` igual a `{}` ou `[{"id":null}]` mesmo se idêntico nas duas fontes ou só no detalhe da última consulta. Admitir resumo parcial legítimo, usuário `41` com dados complementares e revisão independente de terceiros.
2. **Q105b** Bloquear entrada da regra efetiva sem `context`, com `null` ou só espaços, inclusive se surgir apenas na reconferência. Preservar `audit` válido. Em ambos os critérios, exigir saída 1 e zero pedidos de merge nas recusas, com prioridade para indício F6 explícito. Controles positivos dependem das demais guardas.
3. **Q105c** Renovar [contraprovas, suíte e reinícios](tasks.md#q105) sem ampliar E/S, mudar a rota com política, a elegibilidade de adesão ou v1. Preservar Q26, Q45, Q56 e Q104.

<a id="q104"></a>
**F6 · Q104 A · DRAFT · AC6.4/7.** Como operador, quero que a primeira negativa direta de versão sinalize a grafia incorreta de um ID conhecido mesmo quando falta outro ID, sem acusar vínculo alheio por falta de prova.

1. **Q104a** Aplicar o [vínculo exato](contracts/interface-contract.md#q104) aos retornos vigentes. Preservar primeira causa v1, Q26, Q45 e Q71–103, inclusive autoria Q102, perdas, gravação, elegibilidade e demais rotas. Sem ampliar E/S.
2. **Q104b** No simulador, T1 e T2 dividem a cobertura técnica. Intercalar o retorno vencido de requisitos R entre o primeiro técnico vigente T1 e o último vigente indicado na tabela. Variar apenas esse último ID e a presença de `assignmentId` na atribuição de R. Conferir POST sob Q72 e stderr nos seis casos, todos com saída 1 e stdout vazio.

| IDs das atribuições | T2 | t2 | T3 | Primeira causa |
| --- | ---: | ---: | ---: | --- |
| Completos | 0 | 1 | 1 | `E_QUALITY:stale:review` |
| Sem ID de R | 0 | 1 | 0 | `E_QUALITY:missing:review` |

3. **Q104c** Exigir [provas e aprovação independente de ameaças](tasks.md#q104) na candidata antes dos dois pareceres. Retomar Q99 somente com a causa resolvida.

<a id="q103"></a>
**F6 · Q103 A · DRAFT · AC6.4/7.** Como operador, quero que uma prova incompleta não oculte um erro demonstrável de despacho na primeira negativa direta de versão.

1. **Q103a** Avaliar papel, IDs, vínculos, caminhos e cobertura com os [dados próprios de cada verificação](contracts/interface-contract.md#q103). Ausência ou vencimento isolado não prova rejeição. Desconsiderar opinião e colisão antigas.
2. **Q103b** Simular 12 casos de Q99.9. Com dois PASS vencidos, cruzar papel uniforme válido ou inválido com nenhuma omissão, falta de `review.authors` ou de `evidence` do segundo retorno. Com T1 e T2 dividindo a cobertura técnica, intercalar R de requisitos vencido entre T1 e T2 ou T1 e T1 vigentes. Em cada sequência omitir nada, `review.files` ou `evidence` de R. Sob Q72, exigir um único `failure` de revisão em cada caso dos trios com papel inválido ou T1 repetido e zero POST nos demais. Preservar saída 1, stdout vazio e primeira causa v1.
3. **Q103c** Preservar Q26, Q45 e Q71–102, inclusive Q99.9, autoria Q102, perdas, elegibilidade e gravação. Sem ampliar E/S ou alterar reinícios, outras origens, rotas, bootstrap ou consumidores. Ver [provas](tasks.md#q103).

<a id="q99-9"></a>
**F6 · Q99.9 · DRAFT.** Segunda correção de vigência conforme Q99 e Q102 A. Como operador, quero que a primeira negativa direta de versão distinga uma opinião sem vigência comprovada de um despacho comprovadamente inválido, mesmo com dados parciais. Três P2 de [revisão v1](contracts/interface-contract.md#q99-9).

1. **Q99.9a · AC6.4/7** Sem `material.revision`, com revisão e retornos na mesma revisão antiga, segundo `BLOCKED` e demais provas íntegras, exigir saída 1, `E_QUALITY:missing:material` e zero POST. Nenhuma opinião supre a referência ausente.
2. **Q99.9b · AC6.4/7** T1 e T2 dividem o eixo técnico e R cobre requisitos. Com execuções distintas e retornos PASS T1 atual, R vencido e T1 atual, detectar duplicidade. Detectar também ID vigente alheio no último retorno. Em duas atribuições atuais com papel uniforme inválido, detectar o erro mesmo com ambos os PASS vencidos. Nos três cenários, saída 1, `E_QUALITY:stale:review` e sob Q72 um único `failure` de revisão. Com despacho válido e só vencimento, zero POST.
3. **Q99.9c** Preservar primeira causa, perdas, origens e reinícios de Q99.8, sem ampliar E/S ou alterar bootstrap, gravação, outras rotas e consumidores. Aplicar os [controles locais](tasks.md#q99-9).

<a id="q99-8"></a>
**F6 · Q99.8 A · DRAFT.** Após a aprovação local de [Q102](#q102), a coordenação retoma Q99 A. Como operador, quero evitar tanto um status negativo baseado em parecer vencido quanto a adoção de uma proteção que não consigo verificar. Dois P2 independentes, conforme o [contrato v1](contracts/interface-contract.md#q99-8).

1. **Q99.8a · AC6.4/7** Na primeira negativa direta de versão, com as quatro listas completas, segundo retorno vencido em `BLOCKED` ou coincidente com autor e sem outra reprovação, exigir saída 1, stdout vazio, `E_QUALITY:stale:review` e zero POST. Mesmo com retorno vencido, detectar rejeição estrutural independente ou parecer vigente contrário. Preservar primeira causa, elegibilidade, retiradas, origens Q102 e guardas Q72.
2. **Q99.8b · AC6.5/7** Sem reserva e com proteção clássica habilitada, se resumo e detalhe trouxerem ambos `restrictions.users` igual a `{}` ou ambos `[{"id":null}]`, bloquear proposta e aplicação de `setup` e `upgrade` por leitura insuficiente, sem efeito. Aceitar resumo parcial legítimo e identidades complementares nas condições de Q59 e Q68–70.
3. **Q99.8c** Demonstrar os dois limites e a continuidade dos reinícios nos [controles locais](tasks.md#q99-8), sem ampliar E/S, alterar v1, Q26, Q45 ou os demais comportamentos de Q71–102.

<a id="q102"></a>
**F6.06–07 · Q102 A · Ship · DRAFT.** Como operador, quero que a primeira negativa direta de versão identifique quem revisou o próprio trabalho mesmo quando outra fonte de autoria falha. O [contrato v1](contracts/interface-contract.md#q102) refina apenas [Q101.2](#q101).

1. **Q102.1 · AC6.4/7** Comparar cada retorno completo vigente, sem distinguir caixa, com autores comprovados separadamente na lista e nos relatórios privado e validado em disco. Sem `review.files` e `review.authors`, se o segundo retorno coincide só com o autor vigente em disco, mesmo com outro autor ou vínculo interno vencido na cópia privada, sob as guardas de envio exigir saída 1, stdout vazio, primeira causa `E_QUALITY:missing:review` e um único `failure` em `fabrica/review`.
2. **Q102.2 · AC6.4/7** No mesmo cenário sem colisão válida nem outra reprovação, divergência isolada, leitura inconclusiva, ausência ou coincidência só em origem vencida mantêm a causa e zero POST. Preservar dupla leitura estável, vínculo e sigilo sem E/S adicional.
3. **Q102.3** Demonstrar independência das origens e continuidade da gravação e dos reinícios nos [controles](tasks.md#q102). Preservar v1, Q26, Q45 e Q71–101 no restante.

<a id="q101"></a>
**F6.06–07 · Q101 A · Ship · DRAFT.** Como operador, quero distinguir desarme observado de confirmação gravada e evitar que autoria de outra avaliação reprove a revisão atual. Escopo local dos dois P2 de [Q100](#q100), conforme o [contrato v1](contracts/interface-contract.md#q101).

1. **Q101.1 · AC6.4/7** Na suspensão Q96.2, se a confirmação e a repetição falharem antes da substituição, informar a falha de escrita sem expor dados privados e a pendência durável uma vez. Com uma falha recuperada ou confirmação já gravada, respeitar a imagem própria reconferida. Manter um desarme e zero POST nessa chamada.
2. **Q101.2 · AC6.4/7** Na primeira negativa direta de versão sem listas de arquivos e autores, a atribuição do segundo retorno só na cópia privada com revisão interna ou contexto divergente não comprova colisão. Manter zero POST e a primeira causa. Com autoria vigente comprovada, preservar a negativa exclusiva da revisão, inclusive em outra caixa.
3. **Q101.3 · AC6.4/7** Demonstrar nos [controles e reinícios](tasks.md#q101) estabilidade, sigilo e ausência de efeitos duplicados nas três rotas de confirmação e nas duas fontes de autoria. Preservar v1, Q26, Q45 e Q71–100 fora destes refinamentos.

<a id="q100"></a>
**F6.06–07 · Q100 A · Ship · DRAFT.** Como operador, quero saber se a confirmação do novo desarme ficou salva e identificar uma revisão sem independência mesmo com listas incompletas. Escopo local dos dois P2 de [Q99.6–7](#q99-6) e [Q99.2](#q99), conforme o [contrato v1](contracts/interface-contract.md#q100).

1. **Q100.1 · AC6.4/7** Na retomada de versão parcial após primeiro desarme ignorado, pedido ainda ativo admite nova tentativa autorizada no mesmo destino. Se a releitura comprovar desarme e salvar a confirmação falhar, distinguir gravação de leitura, interromper envios e indicar pendência só enquanto faltar confirmação durável própria. Contrastar sucesso e falha antes e depois da substituição nas rotas direta, histórica e com suspensão. Preservar sigilo, idempotência, recuperação e avisos de produto.
2. **Q100.2 · AC6.4/7 · Q77.1** Na primeira negativa direta de versão, comparar a execução vigente com os autores conhecidos das duas fontes sem distinguir caixa. Mesmo sem arquivos e autores listados, o segundo retorno assinado pelo autor comprovado do relatório exige só a negativa de revisão sob as guardas existentes. A mera falta das listas mantém zero envios. Preservar primeira causa, vínculo e estabilidade.
3. **Q100.3 · AC6.4/7** Antes dos pareceres, demonstrar nos [controles e reinícios](tasks.md#q100) que apenas os diagnósticos e o efeito de revisão previstos mudam. Preservar v1, Q26, Q45 e Q71–99 nos demais casos. Decisão de versão separada.

<a id="q99-6"></a>
**F6.06–07 · Q99.6–7 · Decisão A · Ship · DRAFT.** Como operador, quero distinguir uma falha ao salvar o recibo de uma falha de leitura e saber se o pedido continua ativo ao voltar de rascunho. Os dois P2 refinam [Q99.4–5](#q99-4) e [Q99.1](#q99) conforme o [contrato](contracts/interface-contract.md#q99-6).

6. **Q99.6 · AC6.4/7** Na retomada de versão de Q99.4 com leitura bem-sucedida, se falhar a gravação da confirmação do desarme anterior, informar persistência e interromper envios. Antes da substituição, manter a pendência. Depois, respeitar a confirmação comprovada em disco. Não alegar leitura inconclusiva. Preservar Q92.1 e Q99.4 quando a leitura realmente falhar.
7. **Q99.7 · AC6.4** Em produto com agendamento próprio, se o desarme em rascunho não surtir efeito e apenas o PR voltar a pronto, manter a pendência junto à confirmação genérica enquanto o pedido seguir ativo, inclusive em repetição e falha de limpeza. Preservar sigilo, idempotência e decisão nos dois fluxos. Não acrescentar E/S para diagnosticar.

<a id="q99-4"></a>
**F6.06–07 · Q99.4 · Decisão A · Ship · DRAFT.** Como operador que retoma uma versão parcialmente aprovada, quero distinguir a falha da leitura atual do desarme anterior ainda sem confirmação para saber por que devo reconciliar o PR original.

4. **Q99.4 · AC6.4/7 · Q92.1** Sem troca de referência, se a releitura falha sem causa mais específica e o desarme anterior segue pendente, exibir uma vez cada aviso do [contrato](contracts/interface-contract.md#q99-4). Manter revisão em `success`, validação em `pending`, desarme sem confirmação e zero novos efeitos.
5. **Q99.5** Pendência isolada, falha de gravação ou divergência comprovada não justificam aviso de leitura inconclusiva. Preservar causa específica, demais avisos, precedência do merge, sigilo, idempotência, destinatário e autorização de [Q99.1–3](#q99).

<a id="q99"></a>
**F6.06–07 · Q99 A · Ship · DRAFT.** Como operador, quero saber se o pedido que tentei desarmar continua pendente e ver a reprovação comprovada de revisão mesmo com inventário incompleto. Os dois P2 técnicos de [Q98](#q98) mostram que o número do PR pode ocultar uma troca de ponta e que a falta de autores pode ocultar um formato inválido.

1. **Q99.1 · AC6.4 · §14.3 · Q96.1** Em produto e versão, confirmar desarme apenas com leitura autorizada sem pedido no destino integral da tentativa, inclusive na recuperação e em releitura posterior. No mesmo PR, trocar só SHA ou só referência de origem antes da confirmação mantém a pendência sem aviso de sucesso, assim como pedido ainda ativo. Preservar confirmação válida anterior, merge observado, aviso de rearme e retiradas independentes.
2. **Q99.2 · AC6.4/7 · Q75.2 e Q77** Na primeira negativa de versão direta, avaliar separadamente o formato de cada lista presente antes de exigir o conjunto. Sem `review.files`, com `review.returns = {}` e demais guardas satisfeitas, enviar somente um `failure` de revisão, com ou sem autores. Com retornos válidos, só a falta de arquivos ou autores não justifica envio. Preservar primeira causa v1 independentemente da ordem dos campos, vínculo, vigência e elegibilidade.
3. **Q99.3** Demonstrar no [passo 4](tasks.md#q99) os controles anteriores, os dois contrastes, seus consumidores e as 65 sequências de reinício. Conservar sigilo, autoridade e idempotência conforme o [contrato](contracts/interface-contract.md#q99).

<a id="q98"></a>
**F6.06–07 · Q98 · Ship · DRAFT.** Como coordenador, quero distinguir gravação recuperada de leitura falha ao reconciliar uma versão com título divergente. O P2 técnico de [Q97](#q97) mostra que a exceção da confirmação pode falsear o diagnóstico. Escopo exclusivo dos [avisos §14.3](contracts/interface-contract.md#q98).

1. **Q98.1** Com terceira leitura válida, falha recuperada ao gravar intenções ou confirmação do desarme, isolada ou conjunta, antes ou depois da troca da imagem, gera um aviso seguro de gravação por chamada e nenhum de leitura. Com leitura realmente falha, manter seu aviso, inclusive em conjunto. Preservar confirmação válida e causas independentes sem expor dados internos.
2. **Q98.2** Manter decisões, leituras, guardas, merge, saídas, recibo v1, suspensão, intenções e efeitos de Q97. Após falha de gravação, nenhum POST ou novo desarme na chamada, salvo o desarme independente já autorizado. Na retomada, retirar uma vez cada sucesso próprio devido.
3. **Q98.3** Comparar base e candidata pelo [passo 4](tasks.md#q98), com 383 controles, 59 sequências e contrastes da confirmação. Só os avisos em escopo podem mudar.

<a id="q97"></a>
**F6.06–07 · Q97 A · Ship.** Como coordenador de uma versão suspensa, quero distinguir a ação concluída do pedido vigente e saber qual operação falhou antes de reconciliar. Somente diagnóstico dos dois P2 de Q96, conforme [§14.3](contracts/interface-contract.md#q97).

1. **Q97.1** Em [Q96.1](#q96), após desarme confirmado na quarta leitura, avisar uma vez se a quinta válida mostrar novo pedido ativo no mesmo destino, mesmo se o envio posterior falhar. Conservar confirmação e avisos aplicáveis. Contrastar pedido ausente, sempre ativo e outra ponta recusada.
2. **Q97.2** Em Q96.2, com terceira leitura válida, identificar com segurança o EIO local recuperado antes ou depois de substituir o recibo ao ampliar intenções. Preservar causas independentes, inclusive leitura realmente falha, suspensão, confirmação, intenções e pendências. Nenhum POST após erro até nova chamada, então uma retirada por sucesso próprio devido.
3. **Q97.3** Renovar 383 controles e comparar avisos e efeitos pelo [passo 4](tasks.md#q97). Sem leituras ou efeitos adicionais, exposição de dados internos, dependências ou infraestrutura novas.

<a id="q96"></a>
**F6.06–07 · Q96 A · Ship.** Como coordenador de uma versão suspensa, quero saber qual desarme foi confirmado e quais retiradas ainda devo reconciliar. A demanda limita-se aos dois P2 de Q95, conforme [§14.3](contracts/interface-contract.md#q96).

1. **Q96.1** Terceira leitura armada com título divergente, quarta autorizada com `auto_merge: null` e quinta armada de outra ponta recusada. Manter a mesma ação confirmada no recibo e um único aviso de conclusão, o conflito e a retirada pendente. Nenhum efeito na outra ponta. Leitura inválida ou pedido ainda armado não prova desarme.
2. **Q96.2** Trocar execuções elegíveis e concluir a suspensão inicial. A terceira leitura válida do mesmo destino comprova desarme e título divergente. Com EIO recuperável antes ou depois de substituir o recibo ao ampliar intenções, preservar confirmação e aviso sem repetir desarme. Manter suspensão, causas, intenções e retirada pendente. Zero POST após erro até nova chamada, então reconciliar e retirar uma vez cada sucesso próprio devido.
3. **Q96.3** Exigir reprodutibilidade entre processos e preservar os 380 controles conforme [passo 4](tasks.md#q96), sem infraestrutura ou dependências novas.

<a id="q95"></a>
**F6.06–07 · Q95 A · Ship.** Como coordenador, quero distinguir a retirada ainda devida do desarme já confirmado ao recuperar uma versão suspensa. Aplicar a [precedência de §14.3](contracts/interface-contract.md#q95) aos dois achados de Q94.

1. **Q95.1** Com par aprovado e pedido armado, trocar execuções elegíveis, provocar EIO na suspensão antes ou depois da substituição e divergir o título só na releitura do desarme. Recuperar a imagem própria com suspensão e ambas as intenções, desarmar uma vez sob autoridade vigente e avisar da retirada pendente. Nenhum POST após a falha até nova chamada. Na retomada retirar cada sucesso próprio devido uma vez conforme histórico. Conflito ou perda de reserva mantém a parada. Sem erro, retirar ambos na chamada como em Q94.
2. **Q95.2** Se a terceira leitura após uma tentativa de desarme mostrar pedido ativo e título divergente, mas as leituras autorizadas das retiradas já mostrarem ausência no mesmo destino, encerrar com recibo e diagnóstico concordantes, sem repetir efeitos. Manter pendência sem confirmação válida, inclusive com pedido ativo. Preservar merge, falhas e avisos devidos.
3. **Q95.3** Exigir reprodutibilidade entre processos, 377 controles e regressões conforme [passo 4](tasks.md#q95), sem nova infraestrutura ou dependência.

<a id="q94"></a>
**F6.06–07 · Q94 A · Ship.** Como coordenador, quero retomar a entrega sem agir sobre outro PR, perder um merge observado ou deixar verde um controle cuja prova caiu durante a própria recuperação. [Contrato](contracts/interface-contract.md#q94) · [Provas](tasks.md#q94).

1. **Q94.1 · AC6.3/4** Antes de cada efeito, inclusive em erro, conferir autoridade e destino. Outro PR na mesma ponta, mesmo de produto armado, não recebe ação nem altera o recibo terminal de versão. No mesmo PR e ponta, após aprovação em A e merge em B, preservar identidade e prova de A e evidência terminal inelegível de B mesmo sem SHA. Reiniciar com B aberto e armado não libera efeitos nem transfere aprovação. Preservar mudança lícita de base, histórico, reconciliação, retornos e desarme autorizado.
2. **Q94.2 · AC6.3/4** Se o título divergir só ao retirar validação ou confirmar desarme, recalcular ambos os controles na chamada. Com par próprio confirmado e guardas válidas, terminar em `failure/failure`, mesmo se revisão já foi percorrida. Reconciliar respostas perdidas, preservar avisos e pendentes, sem duplicar ações, repetir falha ou agir após merge.
3. **Q94.3 · §14.3** Merge com par aprovado, histórico coerente e título divergente mantém suspensão, zero efeitos remotos e os três diagnósticos do contrato.
4. **Q94.4 · Passo 4 Q93** Exigir comparação reproduzível entre processos para toda a lista de [tarefas](tasks.md#q94), 372 controles e regressões antes dos pareceres. Preservar v1, Q26, Q45, Q71–93, bootstrap aprovado, produto automático e versão manual, sem nova infraestrutura ou dependência.

<a id="q93"></a>
**F6.06–07 · Q93 A · Versão direta.** Como coordenador, quero retomar a entrega sem que um título restaurado oculte uma divergência ou que a falta de decisão local permita novo desarme após merge. [Transições](contracts/interface-contract.md#q93).

1. **Q93.1 · AC6.3.2–3/4** Com aprovação total ou parcial, conservar cada observação textual relevante antes de falha posterior. Cobrir título legítimo e depois divergente em duas chamadas sem reconstrução, na ordem inversa e com primeiro texto divergente após leitura nula. Mesmo após restauração, bloquear avanço até comparar com os gerados. Só divergência comprovada exige histórico, retirada própria proporcional e reavaliação. Dúvida isolada preserva desarme autorizado, avisos e retiradas independentes enquanto não houver merge.
2. **Q93.2 · AC6.3/4/7** Merge em qualquer leitura encerra efeitos nesse destino, inclusive na inicial, na segunda sem recibo ou logo após desarme com recibo mínimo e SHA ausente ou nulo. Sem decisão válida, guardar apenas evidência inelegível. Após reinício com PR aberto e armado, exigir saída 1, suspensão e aviso Q91.3, sem POST nem desarme. Confirmar só por leitura, preservando SHA válido.
3. **Q93.3 · §14** Aplicar a mesma regra sob reserva na entrada, recuperação e conclusão. Isolar PRs de mesma ponta e preservar autoridade atual, elegibilidade, negativas, CI e retorno histórico. Memória constante por destino, sem texto livre persistido, leituras remotas adicionais ou gravações redundantes. Manter CLI, v1, Q26, Q45, Q71–92, bootstrap aprovado, produto automático e versão manual.

<a id="q92"></a>
**F6.06–07 · Q92 A · Versão direta.** Como coordenador, quero retomar após reinício sem que uma leitura restaurada apague evidência ou reabra efeitos após merge. [Transições e saídas](contracts/interface-contract.md#q92).

1. **Q92.1 · P1 · AC6.3.2–3/4** Com aprovação completa ou parcial, se faltar reconstrução até o fim da chamada, preservar o título ainda sem comparação mesmo se falhar a reconfirmação. Dúvida repetida bloqueia avanço sem provar perda. Após restauração, distinguir título legítimo elegível de divergência que exige retiradas próprias e reavaliação.
2. **Q92.2 · P2 · AC6.3/4/7** Merge na leitura 7 sem SHA continua terminal após reinício. PR aparentemente reaberto e armado permanece suspenso sem desarme. Permitir confirmação posterior por leitura com SHA coerente e CI vigente.
3. **Q92.3 · §14** Preservar sigilo, idempotência, recibos v1 e interface pública. Outro PR na mesma ponta não herda observações. Manter Q26, Q45, Q71–91, bootstrap aprovado, produto automático e versão manual.

<a id="q91"></a>
**F6.06–07 · Q91 A · Versão direta.** Como coordenador, quero retomar sem perder evidências por falhas transitórias nem alterar um PR já integrado. [Precedência e saídas](contracts/interface-contract.md#q91).

1. **Q91.1 · P1 · AC6.3.2–3/4** Em `proof-complete` e `proof-partial`, falha na prova privada ou reconstrução seguida de título restaurado não apaga o primeiro texto do mesmo destino. Até compará-lo aos gerados, bloquear avanço sem inferir perda. Com divergência comprovada, suspender e retirar ambos os sucessos próprios ou só a revisão no parcial. Exigir reavaliação vinculada.
2. **Q91.2 · P1 · AC6.4 · §§14.2–3** Em `lost-response`, preservar perda comum e apuração da revisão enviada mesmo sem resposta ou reconfirmação. Com autoridade recuperada e título restaurado, retirar uma vez após comprovação histórica, sem promover validação, reprovar pendência legítima ou substituir sucesso alheio.
3. **Q91.3 · P2 · AC6.3/4** Em `merged-armed` e `merged-loss`, merge na leitura 7 ou no recibo do mesmo destino encerra efeitos remotos inclusive na recuperação. Se parecer aberto, manter suspensão e aviso de confirmação pendente. Outro PR do mesmo SHA não herda o recibo.
4. **Q91.4 · P2 · AC6.4/7** Em `merge-EIO`, registrar SHA e suspensão já na primeira chamada apesar de falha pontual antes da substituição. Exigir recuperação limitada sob reserva, sem sobrescrever conflito nem repetir efeitos.

Preservar sigilo, idempotência, desarme autorizado e perdas independentes conforme a precedência, v1, Q26, Q45, Q71–90, produto automático, versão manual, histórico, CI e bootstrap aprovado em paralelo.

<a id="q90-ship"></a>
**F6.06–07 · Q90 A · Retomada de versão direta.** Como coordenador, quero que a primeira evidência de perda ou integração determine a retomada. Na Q89, restaurar o título ocultava a perda e a recusa genérica adiava o registro do merge. [Contrato](contracts/interface-contract.md#q90-ship).

1. **Q90.1 · P1 · AC6.3.2–3/4 · §§14.2–3** Com aprovação vigente no mesmo destino, título textual inicial divergente dos gerados invalida a prova comum mesmo se restaurado na segunda leitura. Antes de avançar ou depender de confirmação falível, persistir suspensão e intenções por sucesso atribuível. Sob autoridade e exclusividade confirmadas, retirar ambos no par completo ou só revisão no parcial, sem completar validação. Exigir reavaliação vinculada. Ausência ou título inconclusivo isolado bloqueia sem provar perda. Não atingir outro destino.
2. **Q90.2 · P2 · AC6.3/4 · §14.2** Se a reconferência antes de um sucesso revelar merge consumado, confirmar ou suspender duravelmente com SHA e aviso já nessa chamada. Na leitura 7, deixar validação pendente. Nenhum efeito remoto adicional, inclusive ao retomar.

Manter sigilo, idempotência, identidade, proteção, desarme e retiradas independentes, diagnósticos e retorno histórico v1, Q26, Q45, Q71–89 e bootstrap. Q90.3–4 ficam fora desta fatia.

<a id="q90-bootstrap"></a>
**Q90 A · Adesão local.** Como operador, quero detectar uma origem inválida antes de gravar a política e distinguir uma aquisição interrompida no meu destino de uma proteção incompatível em outro. Na Q89, um check extra pode passar sem validação da origem.

1. **Q90.3 · P2 · AC6.5 · §14.4** Em `setup` e `upgrade`, bloquear proposta e aplicação antes de qualquer escrita, inclusive `preparing`, se o ruleset efetivo trouxer origem adicional inválida. Para `audit` extra, negar `0` e `"303"`, admitir `303`, `null` e ausência conforme o [contrato](contracts/interface-contract.md#q90-bootstrap). Manter origens obrigatórias e retorno histórico.
2. **Q90.4 · P3 · AC6.5/7** Fixar em teste a precedência Q68.1 nas duas operações antes do lock. Com PID comprovadamente morto, proteção adicional impeditiva e sem `--resume`, exigir `reconciliation-pending` no destino original e `additional-protection` no alheio. Nenhum efeito em ambos.

Preservar v1, Q26, Q45, Q71–89, desarme e retiradas. Q90.1–2 do Ship ficam fora deste recorte.

<a id="q89"></a>
**F6.06–07 · Q89 A · Versão direta.** Como coordenador, quero distinguir retiradas sem confirmação de reprovações comprovadas. Na Q88, sem rearme, uma exceção omitia um aviso. Uma origem válida sem veredicto podia gerar uma negativa indevida.

1. **Q89.1 · AC6.3.2–3/4 · §14.3** Após título divergente no mesmo destino, se a proteção exigida ficar ilegível, inclusive por erro comum dentro de `withdraw` sem auto-merge ativo, manter causa segura, `Retirada pendente.` e `Confirmação pendente.` uma vez enquanto aplicáveis. Nas leituras 7 e 10, exigir suspensão e intenções duráveis antes da reconfirmação falível, nenhum efeito sem autoridade e retomada com baixa individual conforme o [mapa](contracts/interface-contract.md#q89).
2. **Q89.2 · AC6.4/7 · §14.2** Na primeira negativa, gate original ou cópia com `evidence` válida, `origin: CODIGO` e `status` ausente ou nulo mantém `rejected:gates` sem justificar `failure`. Validar os campos presentes sem executar acessores ou inferir PASS. Detectar valor inválido e reprovação independente em outro gate ou registro.

Preservar idempotência, avisos Q88, desarme e retiradas independentes, elegibilidade, perdas e diagnóstico inicial v1. Escopo local dos dois P2, sem ampliar publicação.

<a id="q88"></a>
**F6.06–07 · Q88 A · Versão direta.** Como coordenador, quero saber quais retiradas ainda preciso confirmar e quando a prova vigente exige a primeira negativa. Na Q87 uma interrupção pode ocultar a pendência e a coleta pode atribuir ou suprimir uma reprovação indevidamente. Escopo restrito aos quatro P2 do [mapa vigente](contracts/interface-contract.md#q88).

1. **Q88.1 · AC6.3.2–3/4 · §14.3** Nas duas janelas de [Q87.1](#q87), título divergente no mesmo destino exige registrar causa e pendências por sucesso atribuível antes de persistir ou reconfirmar. Mesmo com EIO pontual recuperado ou proteção inconclusiva, somar `Retirada pendente.` às mensagens aplicáveis, inclusive `Confirmação pendente.`, até confirmar as retiradas. Após conclusão, omitir o aviso de retirada. Preservar suspensão durável, retomada e desarme independente autorizado.
2. **Q88.2 · AC6.4/7 · §§14.1–2** Exigir vínculo próprio de inspeção, instalação e retorno também na verificação conjunta. Instalação com saída 1 de outro SHA válido ou inspeção FAIL de outra versão observada válida, isoladas, não autorizam negativa. Vinculadas exigem só `failure` de validação. Manter reprovações independentes.
3. **Q88.3 · AC6.4/7 · §14.1** No ensaio vigente com resultados positivos, versão malformada `0.06.1` exige só `failure` de validação por formato. Ausência ou outra versão válida isoladas impedem aprovação sem negativa.
4. **Q88.4 · AC6.4/7 · §14.2** Sem `result.evidence` e sem evidência do gate original `tests` PASS, manter `missing:validation` sem negativa por mera falta. Distinguir conteúdo inválido presente em cada registro e reconhecer outro FAIL válido.

Preservar elegibilidade, primeira causa e perdas v1, leitura sem executar acessores, independência dos controles e limites de tempo do [roteiro](tasks.md#q88).

<a id="q87"></a>
**F6.06–07 · Q87 A · Versão direta.** Como coordenador, quero retomar uma entrega interrompida sem reutilizar aprovação invalidada e publicar a primeira negativa apenas por reprovação demonstrada na avaliação vigente. Na Q86 a falha de proteção pode apagar o efeito da troca de título, a falta de texto oculta um FAIL e um ensaio alheio pode gerar negativa.

1. **Q87.1 · P1 · AC6.3.2–3/4 · §14.3** No mesmo destino, antes do sucesso de validação ou na conferência final, título textual divergente já observado suspende a aprovação mesmo com auto-merge rearmado. Persistir suspensão e intenções de retirada por sucesso atribuível antes de reconfirmar proteção. Se a leitura falhar, bloquear sem POST nem desarme. Com autoridade restabelecida, reconciliar as retiradas mesmo após restaurar o título. Exigir renovação. Título ausente ou inconclusivo isolado só bloqueia avanço.
2. **Q87.2 · P2 · AC6.4/7 · §14.2** Na primeira negativa, com vínculos vigentes, resultado e cópia PASS, sem `result.evidence`, gate original FAIL com origem e evidência próprias exige só `failure` de validação. Falta isolada não publica.
3. **Q87.3 · P2 · AC6.4/7 · §14.1** Na primeira negativa, inspeção de pacote FAIL de outra execução não autoriza publicação. Vinculada à avaliação vigente exige só `failure` de validação.

Limitar aos [três casos do mapa](contracts/interface-contract.md#q87). Preservar Q26, Q45, Q71–86, §14, bootstrap, elegibilidade, primeira causa e perdas v1, sigilo, idempotência e [limites de prova](tasks.md#q87).

<a id="q85"></a>
**F6.06–07 · Q85 A · Versão direta.** Como coordenador, quero que uma troca comprovada de título invalide as aprovações na própria chamada e que a primeira negativa identifique uma reprovação mesmo com prova incompleta.

1. **Q85.1 · P1 · AC6.3.2–3 e AC6.4** Com versão elegível no mesmo destino, título textual divergente dos gerados antes do sucesso de validação ou na conferência final suspende a avaliação, invalida o material comum e exige retirar já os sucessos atribuíveis. Bloquear novo sucesso. Restaurar o título exige renovação para ambos. Título ausente isolado apenas impede avanço. Preservar desarme sob autoridade atual, PR externo e outros destinos.
2. **Q85.2 · P2 · AC6.4/7** Na primeira decisão vigente com destino confirmado, FAIL do validador sem cópia dos gates ou gate FAIL na cópia sem originais exige só `failure` de validação.
3. **Q85.3 · P2 · AC6.4/7** Em qualquer registro, status interno ausente ou nulo isolado recusa sem negativa. Valor presente inválido ou FAIL reprova validação, inclusive se outro gate estiver incompleto.
4. **Q85.4 · P2 · AC6.4/7** Inspeção reprovada sem versão observada no retorno exige só `failure` de validação. Conferir também instalação e retorno independentemente.

Nos três P2, falta isolada recusa sem POST. Preservar vínculos, elegibilidade, perdas e primeira causa v1 conforme o [mapa e exemplos](contracts/interface-contract.md#q85). Manter sigilo, idempotência e prazos de [prova local](tasks.md#q85).

<a id="q82"></a>
**F6.05 · Q82 A · AC6.4/7.** Como operador, quero que uma evidência de achado usada também como contexto não provoque dois status de falha indevidos. Em 2d72aa6a isso ocorre mesmo com a entrega recusada.

1. **Q82.1** No [cenário Q81.1 com versão 2 e achado corrigido](contracts/interface-contract.md#q82), caminho idêntico ou diferente só em caixa impede usar a evidência como contexto. Sem outra origem de rejeição, zero POSTs. Caminhos distintos com bytes e hash iguais mantêm rejeição comum e dois `failure`. Sempre recusar com perda comum e `E_QUALITY:missing:quality`.

Preservar estabilidade, sigilo, primeira causa, interface e elegibilidade v1, demais origens, Q26, Q45, §§14.1–3, Q71–81, desarme, retiradas independentes e bootstrap.

<a id="q81"></a>
**F6.05 · Q81 A · AC6.4/7.** Como operador, quero corrigir a primeira falha indicada e ver os dois status quando outra prova já demonstra a recusa. Em 51fb900e um controle nulo oculta a versão inválida e um objeto em `docs` muda a primeira causa. Limitar a correção aos [dois casos do mapa](contracts/interface-contract.md#q81).

1. **Q81.1** Primeira decisão de versão sem histórico, destino confirmado, cópia privada válida e bytes estáveis. Acrescentar um controle nulo só no relatório em disco. No contexto distinto sem digest, a versão 2 exige rejeição comum e dois `failure`. Com 1, zero rejeições e envios. Ambas mantêm perda comum e `E_QUALITY:missing:quality`. Conferir caminhos disponíveis e violações independentes mesmo com faltas, sem aproveitar colisões ou prova instável.
2. **Q81.2** Em alteração funcional com `docs: {}`, inventário correspondente, contexto e recibos recalculados e sem causa específica anterior, recusar com `E_QUALITY:inconclusive:quality` sem lançar. Preservar rejeição estrutural, ordem e curto-circuito v1.

Manter Q26, Q45, §§14.1–3, Q71–80, interface e elegibilidade v1, sigilo, desarme, retiradas independentes e bootstrap.

<a id="q80"></a>
**F6.05 · Q80 A · AC6.4/7.** Como operador, preciso identificar a primeira causa v1 e ver cada reprovação comprovada. Em 2e65caba a ausência de digest encobre a versão inválida e uma referência nula muda o diagnóstico. Aplicar o [mapa de qualidade](contracts/interface-contract.md#q80) só nestes dois casos e seus limites.

1. **Q80.1** Primeira decisão de versão com destino confirmado, sem histórico, relatório íntegro e contexto independente estável sem `context_digest`. Manter `E_QUALITY:missing:quality` e perda comum. Com apenas `schema_version` igual a 2, reprovar ambos os controles e enviar dois `failure`. Com 1, nenhuma rejeição ou POST. Classificar cada campo presente independentemente. Excluir a contribuição em conflito ou sem reconferência, preservando outras rejeições.
2. **Q80.2** Com mudança funcional, `docs: [null]`, inventário correspondente, contexto independente e recibos recalculados e válidos, manter a recusa por `E_QUALITY:inconclusive:quality` sem lançar exceção. Respeitar a ordem e a primeira causa específica anterior, sem estender a regra a qualquer nulo.

Preservar Q26, Q45, §§14.1–3, Q71–79, interface e elegibilidade v1, mensagens seguras, classificação por origem, desarme, retiradas independentes e bootstrap.

<a id="q79"></a>
**F6.05 · Q79 A · Primeira recusa de versão direta.** Como operador, quero corrigir a primeira causa indicada e confiar nos status mesmo quando o contexto falha ou um campo não pode ser exibido. Na base d2e20351, a saída por contexto pode dispensar a releitura e a montagem da mensagem pode interromper a coleta. Valem as [guardas do mapa](contracts/interface-contract.md#q77), com destino confirmado e histórico vazio.

1. **AC6.4/7 Q79.1** Reconferir os bytes consumidos em toda saída de contexto capaz de gerar perda ou reprovação, mesmo sem perda anterior. Com relatório íntegro e contexto independente legível com `schema_version: 2`, manter `E_QUALITY:rejected:quality`. Relatório e contexto estáveis exigem dois `failure`. Mudança ou falha na reconferência impede perda e reprovação por essa prova no produtor e no consumidor. Sem outra origem, zero POSTs. Preservar evidências independentes e distinguir campo ausente de campo rejeitado conforme §14.3.
2. **AC6.4/7 Q79.2** Com privada válida e `review: null` só em disco, aplicar separadamente os [dois casos de mensagem](contracts/interface-contract.md#q79). Cada caso preserva `E_QUALITY:missing:quality` e exige dois `failure`. Mensagens estruturais não podem converter valores JSON não textuais em texto nem interromper verificações independentes. Conservar mensagens v1 para valores válidos.
3. **AC6.7 Q79.3** Os nomes de segurança e digest de recibo no mapa devem localizar os verificadores atuais sem alterar origens, dependências ou interface.

Preservar Q26, Q45, §§14.1–3, Q71–78 inclusive conflito por avaliação e primeira causa v1, desarme, retiradas independentes e bootstrap.

<a id="q77"></a>
**F6.05 · Q77 A · AC6.4/7 · Primeira negativa de versão.** Como operador, quero que cada status reflita as reprovações comprovadas, mesmo se a primeira mensagem apontar outra causa, para corrigir a prova sem atribuir falhas a leituras instáveis. Na base 548d4d3b, a falta de inventário ou uma saída antecipada pode ocultar uma rejeição e a releitura final pode mascarar bytes conflitantes. Aplicar o [mapa de verificadores](contracts/interface-contract.md#q77) à versão direta com destino confirmado, histórico vazio e guardas satisfeitas.

1. **Q77.1** Sem `review.files`, com dois pareceres completos, vigentes e PASS, uma execução repetida entre eixos ou coincidente com autor exige um único `failure` de revisão após normalização v1. Preservar `missing:review` também na falta isolada, que gera zero POSTs.
2. **Q77.2** Nas duas cópias estáveis, acumular rejeições por origem mesmo sem digest calculável. Com privada válida e só no disco revisão nula e impacto inválido na primeira alteração com motivo válido, preservar `missing:quality` e publicar dois `failure`. Hash malformado em `baseline.files` só na privada também exige ambos. Falta, divergência ou leitura inconclusiva isoladas não bastam.
3. **Q77.3** Com rejeição de segurança no disco e duas referências à mesma instrução, A/B/A em cada avaliação exige zero POSTs em vez de dois. O conflito impede transmitir perdas e negativas da prova mesmo após retorno a A. Manter o bloqueio se B persistir, aceitar evidência independente e avaliar de novo uma prova estável sem herdar o conflito.
   **Complemento Q78 a Q77.3.** Se uma primeira referência malformada em `context.instructions` fixar `rejected` antes das duas leituras conflitantes, manter a recusa e o diagnóstico v1 `E_QUALITY:rejected:quality`. O operador deve poder identificar o primeiro defeito sem que ele justifique retirar ou reprovar controles com base nessa prova instável. Reconferir os bytes, impedir o repasse por `onLosses` e impedir que a falta da coleta gere perda ou rejeição na decisão. Sem outra origem rejeitada, exigir zero POSTs no cenário inicial.

Limitar a correção aos três P2. Manter sigilo, interface, primeiro diagnóstico e elegibilidade v1, reconferência de bytes, retiradas independentes por perda, desarme e bootstrap. Preservar Q26, Q45, §§14.1–3 e Q71–76. Sem mudança nas demais rotas ou na autorização de merge.

<a id="q76"></a>
**F6.05 · Q76 A · AC6.4/7 · Primeira negativa de versão.** Como operador, quero ver quais controles reprovaram mesmo quando a primeira mensagem indica uma falta, para corrigir todas as causas antes de reconciliar. Na base 8b14ad07, uma verificação conjunta pode ocultar uma negativa demonstrável. Aplicar a [tabela de decisão](contracts/interface-contract.md#q76) à primeira decisão estável, com destino confirmado, histórico vazio e guardas satisfeitas.

1. **Q76.1** Sem inventário, reconhecer separadamente o bloqueio e o P1 vigente de um retorno completo. Só a revisão reprova. A falta isolada continua sem negativa.
2. **Q76.2** Com cópia privada válida, variar apenas o disco. A falha de segurança com revisão nula e o hash malformado sem caminho nem evidência de revisão reprovam ambos os controles. Retirar a falha ou restaurar o hash válido nos respectivos cenários deixa apenas faltas, sem negativa.
3. **Q76.3** Nas mesmas condições de disco, reconhecer a negativa semântica nos dois sentidos e a falta de independência declarada mesmo sem autor. Só a revisão reprova.

Em todos os cenários, conferir cada campo presente sem depender da ordem, preservar a primeira causa v1 e reconferir os bytes consumidos antes de transmitir rejeições. Exigir no máximo um efeito por controle, sem leitura de caminho ausente, exposição de provas ou mudança de elegibilidade, desarme e retiradas independentes.

<a id="q75"></a>
**F6.05 · Q75 A · AC6.4/7 · [Contrato](contracts/interface-contract.md#q75).** Como operador, quero que o Ship só desarme com autoridade atual e que cada status negativo corresponda a uma reprovação comprovada. Em eeb96642, uma leitura interrompida pode conservar autorização antiga e uma ausência pode produzir ou esconder negativas. O coordenador limitou o ciclo local a essas duas regras.

1. **Q75.1 · P1** Invalidar a autoridade anterior antes de qualquer leitura falível de política para confirmar escrita. Após revogação, no caso `policyConflict` de retirada, a primeira consulta da trava lança `EIO` transitório e a conta muda de 202 para 909. Mesmo recuperado o acesso, exigir zero desarmes e zero POSTs. Preservar o desarme independente com confirmação vigente, inclusive na trava temporária comprovada de Q74.1.
2. **Q75.2 · dois P2** Na primeira decisão, a ausência só impede verificações que dependem do dado. Na versão sem `review.files` e com `review.returns` igual a `{}`, manter `missing:review` e publicar apenas o `failure` de revisão. No produto com duas promoções locais válidas e só `route` ausente, manter `missing:route` sem rejeição ou `failure`.
3. **Q75.3 · P2** Na versão com cópia privada válida, retirar `review.evidence` e invalidar `security.checks[0].evidence.sha256` apenas em disco. Reconferidos os bytes, preservar `missing:quality` e publicar dois `failure` na primeira decisão pela reprovação comum independente.

Manter sigilo, retiradas independentes, compatibilidade v1, Q26, Q45, §§14.1–3 e controles Q71–74. Sem alteração de bootstrap ou infraestrutura.

<a id="q74"></a>
**F6.05 · Q74 A · AC6.4/7 · [Contrato](contracts/interface-contract.md#q74).** Como operador, quero que uma retirada bloqueada ainda permita cancelar o pedido armado com segurança, que os status reflitam as reprovações comprovadas e que uma intenção suspensa antes do envio permita nova avaliação. O coordenador limitou a correção local ao P1 e aos quatro P2 de 49729153.

1. **Q74.1 · P1** Após revogação por P1 de revisão, trava transitória antes do POST mantém os dois sucessos visíveis e a entrega recusada. Informar conflito e retirada pendente. Com autoridade vigente comprovada, desarmar uma vez e reler o PR uma vez após o conflito. Sem autoridade atual ou com trava persistente, impedir o desarme.
2. **Q74.2 · dois P2** Na primeira decisão estável de versão, omitir só `route` ou só `review.files`. Recusar pelo motivo de ausência original com zero POSTs em cada caso. Reprovação independente continua valendo, inclusive no sentido inverso de Q73.1.
3. **Q74.3 · P2** Com prova privada válida, mudar no relatório em disco `schema_version` para 2 e remover `review.evidence`. Em condições estáveis, reprovar o material comum na primeira decisão e publicar um `failure` por controle, mesmo com a perda de revisão.
4. **Q74.4 · P2** Título alterado na terceira leitura de Q72.3 suspende a intenção antes do envio. Restaurá-lo não autoriza repetição. Com ausência de envio comprovada, histórico reconciliado e renovação válida, admitir nova avaliação com autoria e intenção anteriores preservadas. Incerteza ou falta de evidência bloqueia a retomada.

Preservar Q26, Q45, §§14.1–3, v1 e Q71–73, inclusive retirada independente, sigilo, persistência entre chamadas, A/B/A, resposta de zero bytes, proteção de produto e decisão manual de versão. Sem mudança de bootstrap ou infraestrutura.

<a id="q73"></a>
**F6.05 · Q73 A · AC6.4/7 · [§§14.1–3](contracts/interface-contract.md#q73).** Como operador, quero distinguir falta de prova de reprovação no PR e retomar uma recusa sem repetir uma decisão vencida nem desarmar outro componente. Escopo local limitado pelo coordenador aos três P2 de d5db4361.

1. **Q73.1** No cenário estável Q71, P1 de revisão e ausência de `validation.current` produzem só `fabrica/review` em `failure`. Na situação inversa, só `fabrica/validation`. Duas reprovações explícitas independentes produzem ambas com respostas normais. Falta isolada mantém a recusa sem primeira negativa. Preservar a retirada de sucessos atribuíveis.
2. **Q73.2** Após zero bytes sem efeito pela prova reprovada A, reconciliar com B elegível e depois A, sem eventos. Repetir com título alterado e restaurado. Zero novos POSTs pela avaliação anterior nas duas chamadas. A troca comprovada também invalida na última leitura antes do POST e entre controles. Preservar intenção, autoria, histórico e invalidação entre chamadas. Confirmar efeito anterior sem duplicar. Indisponibilidade transitória bloqueia o envio sem provar troca.
3. **Q73.3** Se a base avançar e o pedido rearmar antes da negativa, nenhum POST de status pelo destino antigo. Com componente alterado ou incerto, nenhum desarme. Com componente e autoridade reconfirmados, manter o desarme permitido inclusive no erro.

Preservar sigilo, não duplicação, produto após desarme, repetição vigente Q71, suspensão Q72, decisão separada de versão, Q26, Q45, v1 e bootstrap.

<a id="q72"></a>
**F6.05 · Q72 A · AC6.4/7 · [§§14.1–3](contracts/interface-contract.md#q72).** Como operador, quero que cada primeira reprovação publicada corresponda à prova vigente daquele PR, inclusive ao retomar. O coordenador limitou a correção aos três P2 locais de 4b8bceb7. Uma recusa pode anteceder a verificação do destino ou sobreviver à perda de validade da avaliação.

1. **Q72.1** Em versão reconhecida, exclusiva, desarmada e sem histórico, rota inválida com `proven.prNumber` de outro PR mantém `E_QUALITY:rejected:route` e produz zero POSTs. Exigir vínculo também em produto, em todas as rotas. Preservar autoridade e elegibilidade.
2. **Q72.2** Após zero bytes sem efeito, compartilhamento e retorno à exclusividade sem eventos, `reconcile` não repete o POST pela avaliação suspensa. Preservar intenção, histórico e exigência de reavaliação. Se o efeito já ocorreu, reconhecê-lo sem duplicar. Com ausência comprovada e avaliação ainda válida, manter a retomada Q71.
3. **Q72.3** Se o título de versão divergir dos gerados na terceira leitura do PR, impedir o primeiro POST. Se título ou prova mudar entre controles ou na repetição, preservar efeitos confirmados e bloquear novo envio pela decisão anterior.

Manter sigilo, desarme independente, retirada parcial atribuível, produto após desarme, interrupção por zero bytes e decisão separada de versão. Sem mudança de Q26, Q45, v1 ou bootstrap.

**F6.05 · Q71 A · AC6.4/7 · [§§14.2–3](contracts/interface-contract.md#q71).** Como operador, preciso ver a primeira reprovação explícita nos controles afetados e poder retomar o mesmo PR após corrigir a prova. O coordenador reuniu os dois P2 da revisão integral deba94b5. Exigir política ativa, autoridade e ponta exclusiva nos cenários abaixo.

1. **Q71.1** Em `reconcile` de versão interna reconhecida, título conclusivo, histórico vazio e auto-merge desligado, publicar `failure` nos controles explicitamente reprovados mesmo sem sucesso anterior. Com resposta de zero bytes, interromper novos POSTs de status na chamada mesmo se o histórico confirmar o efeito. Na retomada, distinguir efeito confirmado de ausência comprovada e evitar duplicação. Conservar a decisão separada de versão.
2. **Q71.2** Em produto sem eventos, após desarme isolado confirmado, a primeira reprovação na mesma ponta publica `failure` com destino completo e geração conferidos. Conservar autoria e histórico do desarme. Corrigida a prova, permitir retomada nesse destino sem retirada indevidamente pendente.

Em ambos, manter recusas por incerteza de identidade, destino ou evidência, suspensão, proteção de ponta compartilhada, perdas parciais, intenções anteriores e sigilo. Preservar Q26, Q45, v1 e bootstrap.

**F6.05 · Q70 A · AC6.5/7 · [§14.4](contracts/interface-contract.md#f6).** Como operador, preciso distinguir uma proteção a reconciliar de uma consulta a recuperar. O coordenador restringiu Q70 aos dois P2 técnicos de e7ee60e9. Na proposta e aplicação de `setup` e `upgrade`, após as prioridades de Q68 e reserva, avaliar cada leitura pelo papel que cumpre, independentemente da elegibilidade para adesão.

1. **Q70.1** Com troca de usuário comprovada, `enforce_admins` com apenas `url` no resumo e a mesma URL mais `enabled` booleano no detalhe preservam `additional-protection`. Manter também os conflitos simultâneos de Q69.1.
2. **Q70.2** A exigência válida de revisão pelos donos do código ou da última alteração mantém o veto de adesão. Com fontes legíveis e incompatibilidade comprovada, informar `additional-protection`. Consulta indisponível ou dados insuficientes mantêm `additional-protection-unavailable`.

Preservar Q69.2, sigilo e bloqueio sem efeitos. Nenhuma leitura ou escrita adicional, mudança de autorização, destino, v1, Q26, Q45, §14.1 ou Ship.

### Requisitos e aceite

| ID | Requisito | Evidência que permite aceitar |
|---|---|---|
| RF6.1 · AC6.1 | Preservar `quality` do Actions e exigir também `fabrica/review` e `fabrica/validation` na branch protegida. | Demonstrar no servidor que cada controle, isoladamente, impede o merge quando ausente, pendente ou com falha, com os demais satisfeitos. Basta uma dessas condições por controle no ensaio remoto. O Ship exige três resultados `success` vigentes sobre o conteúdo aprovado. Resultado ausente, desconhecido, `skipped` ou `neutral` não autoriza a integração. Um push após integração mantém o CI normal sem procurar dados de PR. |
| RF6.2 · AC6.2 | Atribuir uma decisão única ao conteúdo efetivamente revisado. | Dois pareceres independentes cobrem o diff inteiro, sem P0/P1 aberto, e uma terceira instância valida os dez controles aplicáveis. Prova incompleta, autor repetido, arquivo sem origem, promoção vencida ou contexto trocado impedem o sucesso. O PR só expõe resultados mínimos. |
| RF6.3 · AC6.3 | Automatizar a entrega comum e separar a decisão de versão. | Sem solicitar merge antecipado, o Ship aguarda os controles em curso até o limite acordado. Após três sucessos, reconfirma PR, base, ponta, política e provas antes de integrar automaticamente o PR comum elegível. Um PR aberto fora do Ship exige reconciliação equivalente. O PR gerado pelo Release Please recebe análise própria, pacote e retorno conferidos, com auto-merge comprovadamente desligado, inclusive na retomada. Alterar a proposta invalida a autorização daquela revisão. |
| RF6.4 · AC6.4 | Impedir que o Ship reutilize aprovação fora do escopo. | Mudanças de base, ponta, alvo, PR ou prova suspendem a entrega. Demonstrar expiração da espera sem pedido de merge, retomada sem duplicação, falha parcial, resposta perdida, retirada antes do merge e tratamento de merge já consumado. Ausência de confirmação nunca é reportada como bloqueio remoto comprovado. |
| RF6.5 · AC6.5 | Preparar projetos novos e atualizar existentes com segurança. | Diagnosticar sem escrita. Ship e bootstrap reconhecem o mesmo alvo, estado e controles pelo [§14.4](contracts/interface-contract.md#144--contrato-do-release-bootstrap). Preservar customizações e bloquear controles ausentes, origens divergentes ou perfil incompatível antes de escrever. Preparar a adesão antes do primeiro status quando necessário e demonstrar o emissor antes de exigir os contextos. Aplicar somente o delta da proposta vigente e repetir sem escrita quando conforme. Autoridade insuficiente ou estado parcial impedem prontidão. |
| RF6.6 · AC6.6 | Distinguir governança de PR e automação de versão. | Diferenciar workflow presente, segredo ausente, permissão desconhecida e capacidade demonstrada por rota. Com workflow presente, sem `RELEASE_PLEASE_TOKEN` e com execução manual comprovada, informar automação indisponível e alternativa manual comprovada. Preservar o fluxo comum viável e proteger os valores dos segredos. |
| RF6.7 · AC6.7 | Evoluir sem quebrar consumidores ou deixar o alvo sem saída. | Comprovar as rotas de prova aceitas, modo local, planejamento somente leitura, instalação isolada, recuperação do emissor e restauração da política anterior. Verificar a entrega real do produto e da versão com rastreabilidade até a tag e o pacote aprovado. |

**F6.05 · Q49 A · Reinício seguro.** Como coordenador na mesma conta confiável, quero que o Ship encontre uma transição interrompida mesmo quando a ponta nova já não mostra a adesão. O vínculo privado deve sobreviver à troca da distribuição, sem credenciais, cópia da política ou dependência de configuração de teste. Aplicam-se [§§14.1 e 14.4](contracts/interface-contract.md#f6).

1. **AC6.5–7 · Descoberta.** Após restaurar a regra e apagar a adesão, interromper antes da confirmação. Reiniciar sem `FABRICA_POLICY` e sem `FABRICA_PROOF`. Bootstrap reconhece a reserva e Ship bloqueia inclusive o merge legado. Caminhos conflitantes ou leitura incerta suspendem a entrega. Após retomada autorizada e retorno confirmado com limpeza concluída, sem outros indícios, preservar o legado. Manter a avaliação de capacidades de AC6.6 independente da descoberta.
2. **AC6.5 · Diagnóstico.** Com os dois nomes canônicos exigidos sem restrição de aplicativo, emissor ausente ou distinto impede prontidão sem acusar mudança da regra. Com apenas `Fabrica/Review` no projeto ou proteção independente, impedir legado e recusar equivalência com o controle obrigatório.
3. **AC6.2 e AC6.7 · Windows.** Na mesma execução válida, trocar as barras da raiz devolvida pelo Git deve preservar o handoff de `ship --run`. Outra raiz continua recusada. Planejar continua sem efeitos.
4. **AC6.5 e AC6.7 · Limpeza interrompida.** Como coordenador, quero concluir o retorno sem repetir efeitos remotos. Interromper após gravar o marcador, antes e depois de liberar a reserva. Nos dois casos o Ship continua bloqueado. Com reserva, retomar normalmente. Só com o marcador válido, exigir nova autorização e prova da mesma fronteira sob exclusão para retirar o vínculo. Concorrência, divergência, incerteza ou vínculo sem estado nem marcador mantêm o bloqueio.

**F6.05 · Q50 A · P1 de AC6.5 e AC6.7.** Como coordenador, quero impedir que uma entrega passe pelo legado enquanto a primeira adesão está reservada, mesmo antes de existir política. Escopo limitado à aquisição inicial de [§14.4](contracts/interface-contract.md#144--contrato-do-release-bootstrap).

5. **Descoberta contínua.** Interromper a aplicação autorizada de `setup` após criar o vínculo de aquisição ou na primeira releitura com lock e regra intacta. Em ponta nova, com caminho explícito ou sem ambas as variáveis, Ship e `reconcile` bloqueiam sem publicar nem integrar. Vale também com política anterior. Diagnóstico, proposta e recusas prévias não escrevem.
6. **Retomada exclusiva.** Em ambos os cortes, só a mesma operação no destino comprovado, com dono ausente e proposta renovada, pode prosseguir. Entre concorrentes, só um confirma a reserva, normaliza o vínculo e conclui os efeitos autorizados. Nova interrupção continua recuperável. Preservar vínculo válido anterior.
7. **Divergência · Q51 A.** Como coordenador, quero que o desfazimento pré-efeitos preserve a descoberta em caso de conflito. Na primeira releitura sob reserva, tanto em adesão nova como com política anterior, comparar com o alvo, o ID autenticado do emissor e o registro completo da proposta original, inclusive ausência. Se o ID mudar ou o registro surgir, desaparecer ou mudar, conservar reserva e vínculo sem apagar nem sobrescrever dados. Suspender para reconciliação e bloquear o legado no Ship e em `reconcile` mesmo sem ambas as variáveis. Se apenas o nome da regra do mesmo alvo mudar, com origem íntegra e posse comprovada, desfazer só a aquisição própria na ordem de [§14.4](contracts/interface-contract.md#144--contrato-do-release-bootstrap). Manter bloqueio em conflito de caminho ou identidade, incerteza ou divergência na retomada. Preservar o cenário 4 e o legado sem indícios.

**AC6.5 e AC6.7 · Proteção e retorno.**

- Se o repositório ou a regra impedir squash, quero identificar a incompatibilidade antes de preparar o alvo, sem escrita nem prontidão. Se a restrição surgir depois, interromper a adesão e preservar o retorno autorizado. Antes da adesão, mostrar também fila e aprovação obrigatória presentes só no servidor, sem efeitos sobre o legado confirmado.
- Mudança da proteção após consultar a proposta invalida o digest anterior mesmo se o novo estado for compatível. Alterar política ou servidor exige reserva por destino. A aquisição do cenário 5 a precede e a limpeza local do cenário 4 pode sucedê-la. Se a operação cair após limpar a adesão, o Ship permanece bloqueado mesmo após reinício. O legado só é permitido com ausência confirmada de adesão, reserva, reconciliação e demais indícios.
- Se o projeto ainda exigir um contexto F6 e o servidor tiver perdido essa exigência, `check` e `restore` bloqueiam sem escrita, inclusive sem registro ou reserva. Bloquear também quando a proteção efetiva dispensar um controle obrigatório na criação, exigir aprovação humana ou usar fila de merge. Indicar qual controle divergiu.
- Perda de proteção independente, inclusive da aplicação aos administradores após a limpeza, ou exigência F6 em proteção independente mantém o emissor e o retorno pendente. Após confirmar ausência de escritor, reler e autorizar nova proposta. Uma vez recuperada a proteção, concluir sem repetir a escrita remota já confirmada.
- Aceitar os mesmos pares de contexto e aplicativo em qualquer ordem. Com proteção clássica desabilitada e sem contextos, aceitar `checks` omitido ou vazio. Conservar a referência original e bloquear troca ou perda de origem. Só retomar uma fronteira anterior com prova verificável e nova proposta.

**Limites de produto.** Não se promete revogação instantânea, exclusividade do emissor nem vinculação nativa por número de PR. O responsável aprovou Q25 e Q26 para coordenador único e escritores confiáveis. Só o coordenador conduz ensaio e ativação após os respectivos gates. A decisão de versão permanece separada. A solução não inclui serviço contínuo, banco, mudança da política de aprovação de versões, novo modelo de agente ou provisionamento automático de credenciais pessoais.

<a id="v090"></a>

## v0.9.0 · Fronteira de execução e roteamento autorizado

**História funcional.** Como operador, quero escolher provedor, modelo e esforço para uma atribuição da Fábrica dentro do cadastro que autorizei. Quero simular a escolha, reservar cada envio com um recibo interno e recuperar a mesma sessão após perder a resposta ou reiniciar o coordenador. A primeira intenção roteada fixa a autoridade e o workspace existente da raiz real para todo o run, inclusive se essa intenção ficar `absent`. Posso usar destinos diferentes em etapas distintas se a política congelada, o vínculo fixado e as concessões vivas permitirem. Quero que a recoleta preserve a reserva e a prova histórica diante de informação inconclusiva e só invalide a prova por contradição vinculada à origem da tentativa. Continuo usando `options` nos planos legados, com coleta conservadora de sessão fechada, e posso consultar o estado local sem o módulo Paseo. No Windows, quero que a preferência pessoal se aplique à raiz exata do alvo e que o envio confirmado para essa mesma raiz dispense reconciliação por mera diferença de grafia.

A emenda R2 foi aprovada pelo responsável e pelo comitê, com risco alto pela mudança do vínculo de envio. A–G descrevem a entrega da Fábrica. O aplicativo Paseo, daemon, perfis, configurações e workspaces permanecem como fornecidos. A rota R2 nunca cria workspace. A documentação registra o comportamento a verificar, com homologação e publicação condicionadas aos gates finais. As anotações de rodadas anteriores permanecem como histórico da candidata experimental. A matriz abaixo prevalece em caso de conflito. [Modelo de ameaças e gates](plan.md#v090-threat-model) · [Tarefas e provas](tasks.md#v090) · [Contrato canônico](contracts/interface-contract.md#v090)

**Regra vigente do mapa por atribuição.** As quatro origens de preferência e o snapshot `version: 1` desta seção continuam exatos para runs abertos sem `preferByAssignment`. Com o mapa válido no cadastro pessoal valem a quinta origem e o snapshot `version: 2` da [preferência por atribuição](#preferencia-por-atribuicao).

| Fase / gate | Critério | Resultado observável |
| --- | --- | --- |
| A / G-A | **AC01** | Um SDD em cinco documentos UTF-8 cobre A–G, fronteira de alto risco, dados e efeitos, migração e recuperação. |
| A / G-A | **AC02** | Um contrato canônico cobre públicos, entradas, saídas, erros, efeitos, invariantes, consumidores, compatibilidade e controles negativos. Duas leituras independentes de requisitos e arquitetura da mesma revisão e decisão da coordenação precedem RED. |
| B / G-B | **AC03** | `adapter` opcional na raiz de `begin` aceita somente `paseo`, padrão também para checkpoints antigos. Outro valor falha com `INVALID_ADAPTER`, saída 1, antes de efeitos. Carregar tardiamente pelo registro fechado do pacote. `begin`, `status`, `summary`, `balance` e `--version` funcionam sem módulo. Ação remota sem o módulo falha com `ADAPTER_UNAVAILABLE` antes da reserva. |
| B / G-B | **AC04** | `resolveWorkspace(root)` lista em modo de leitura e resolve identidade da raiz real exata. Uma linha única com ID nativo válido e sem duplicata basta. Múltiplas linhas da raiz exigem desempate válido por `PASEO_WORKSPACE_ID` do processo. Sem correspondência ou com vínculo inconclusivo, recusar com `ROUTING_IDENTITY_UNVERIFIED` antes de reservar. Com `options` da 0.8.x, `closed` fica `unknown`, inclusive com `Archived: true` e cauda plausível com envelope final válido. Preservar a reserva, sem consumir resultado ou reenviar. Somente na rota R2, `closed` com `Archived` booleano pode indicar conclusão, com vínculo, histórico integral verificável e última mensagem do assistente em envelope válido, sem erro, cancelamento, pendência ou lacuna. Cauda truncável e JSON final isolado mantêm `unknown` e a reserva. Preservar `idle`, `active`, erro, cancelamento, prova positiva de ausência por dublê e operação legada. |
| C / G-C | **AC05** | `routing: {}` abre JSON v1 roteado, sem `options`, com `balanced` e cadastro privado obrigatório de esquema fechado. Cadastro experimental com `modeEvidenceRef` dá `ROUTING_REGISTRY_INVALID` e checkpoint incompatível dá `ROUTING_CHECKPOINT_INVALID` antes de gravar ou enviar. Persistir snapshot e limites válidos. Omitir `routing` mantém `options` da 0.8.x. |
| C / G-C | **AC06** | Projeto só restringe e integra o inventário. Intersectar dados, provedores e demais limites. Pedido exato indisponível bloqueia. Preferências atômicas seguem demanda, pessoal por raiz real, pessoal global e padrão. Em `projects`, identificar o alvo pela grafia canônica nativa exata, preservando raízes distintas que diferem apenas em caixa e recusando repetição da mesma chave canônica. As chaves são declarações do operador e não são resolvidas no sistema de arquivos. Preservar proveniência e veto a revogação material. |
| D / G-D | **AC07** | Consultar provedores uma vez e modelos no máximo uma vez por provedor pertinente. Preservar limites e opções qualificadas sob falha parcial. Sem consulta de versão. |
| D / G-D | **AC08** | Usar o ID nativo de modo do cadastro. Uma lista inequívoca e completa de IDs pode excluir modo ausente. Quando o modo específico ficar sem verificação no catálogo, sinalizar de forma mínima. Títulos jamais viram IDs. Autorizar dados e aplicar pisos e orçamento pelas guardas próprias. As concessões de escrita e teste pertencem à etapa e à verificação do resultado. |
| D / G-D | **AC09** | Aplicar `balanced` entre elegíveis, com economia comparável para rotina, classe adequada para desenvolvimento e qualidade para arquitetura, revisão crítica e alto risco. Sem base comum, desempatar pela ordem aprovada e explicá-la. Teto exige custo verificável na unidade e moeda aceitas. |
| D / G-D | **AC10** | `routing discover`, `doctor`, `simulate` e `explain` explicam a mesma decisão com entradas e erros sanitizados. `queries` contém só `providers` e `models`, também em erro. A simulação dispensa workspace, sessão, reserva e checkpoint novo. |
| E / G-E | **AC11** | Aplicar a política às oito atribuições nas fases roteadas. Preservar parecer válido da candidata na revisão parcial. Completar os dois eixos e a validação independente antes de avançar. |
| E / G-E | **AC12** | Congelar decisão e proveniência. Antes de reservar e novamente antes de iniciar, validar política, veto vivo, contexto, autoridade, workspace, revisão, dados, escopo e orçamento. Toda nova intenção tem `modeReceipt` obrigatório no mesmo CAS, com `workspace`, `hostId`, `target`, `test` e `writes`, validado contra decisão e etapa também na releitura. |
| E / G-E | **AC13** | Persistir intenção e correlação única antes de enviar. Fixar autoridade, raiz e workspace pela primeira intenção roteada do run, inclusive `absent`. Conferir o mesmo ID nas etapas seguintes e na retomada. Na confirmação inicial de `start`, exigir a mesma raiz canônica comprovada pelas guardas de identidade, aceitar grafia equivalente e gravar o ID válido e único na mesma intenção. Raiz divergente ou inconclusiva após envio mantém a reserva e gera `ROUTING_START_UNCONFIRMED` segundo as guardas vigentes. O núcleo valida vínculo, provedor, modo, modelo, esforço, escopo, atribuição, revisão, envelope e delta. A independência usa a tupla `(adaptador, autoridade, ID de execução)`. |
| E / G-E | **AC14** | Desistência comprovada antes da invocação segue a regra de ausência. Toda dúvida após invocar mantém reserva e correlação, inclusive erro de modo, retorno vazio ou sem ID. Recuperar a mesma execução em outra instância, sem reenvio automático ou troca de destino. Retorno idêntico é idempotente. |
| E / G-E | **AC15** | Progresso sanitizado deriva de registros duráveis. Resposta duplicada e releitura preservam a mesma projeção sem evento adicional. |
| F / G-F | **AC16** | Validar pacote, instalação, atualização e retorno em Windows e Ubuntu, com distribuição anterior, histórico, personalizações e rota `options` preservados. Conferir a retirada dos consumidores experimentais já integrada e reusar as [provas de T16](#v090-t16). |
| F / G-F | **AC17** | Conferir exemplos distribuídos e alinhar guia bilíngue e documentação de instalação, diagnóstico e recuperação conforme [T17](#v090-t17). Explicar ID de modo, limite do catálogo e recusa sem conversão do formato experimental. Explicar que a concessão de teste autoriza a execução dos testes e que a coleta verifica o delta final contra o escopo autorizado. |
| G / G-G | **AC18** | Piloto Windows na candidata final identificada, em projeto descartável autorizado, com dados fictícios, workspace existente, IDs de modo conferidos antes do primeiro envio, interrupção só do coordenador e recuperação sem segunda sessão. Comparar separadamente os executores aprovados, no mesmo papel e aceite. |
| G / G-G | **AC19** | Auditar os 19 aceites, dez controles de segurança, riscos e evidências na mesma candidata e hash. Evidência parcial ou via de auditoria pendente impede homologação. |

**AC04 · Cenários da rodada 2 ratificados pela coordenação.**

1. Um caminho completo que identifica a pasta original pode confirmar o vínculo pelas guardas existentes. No Windows, uma unidade implícita ou um namespace de dispositivo deixa a observação inconclusiva. Ausência ou ilegibilidade, por si só, também deixa a observação inconclusiva.
2. Se uma resposta vinculada à mesma origem e ao ID aponta para um arquivo regular comprovado como raiz, a recoleta aplica à prova anterior a refutação de AC13. Se a pasta for trocada durante a resposta de `inspect`, uma contradição verificável da origem confirmada conserva sua precedência.
3. Se a lista de workspaces contradiz o vínculo durante a coleta, uma única consulta adicional deve confirmar a autoridade, o home e o contexto originais antes da refutação. Mudança ou falha de confirmação preserva a prova anterior e a reserva. O fluxo nominal mantém suas consultas.
4. Como operador, quero recuperar no Windows a sessão `closed` da atribuição original sem repetir o envio. Com histórico completo e as demais guardas AC04 satisfeitas, aceitar também o primeiro `tool_call` de nome `agent_message` concluído com `agentMessage` em objeto, conforme a [forma canônica](contracts/interface-contract.md#v090-observacao-ac04). Evento errado, texto ausente, inválido ou vazio mantêm `unknown`; a abertura textual de B continua válida.

[Classificação e efeitos](contracts/interface-contract.md#v090-observacao-ac04) · [Provas da rodada 2](tasks.md#v090-ac04-r2)

<a id="v090-g-r2-criterios"></a>

### Fase G · Correção da rodada 2 de homologação

Os pareceres cumulativos de requisitos e técnico identificaram quatro divergências. O responsável e o comitê aprovaram a emenda R2. A coordenação ratificou o recorte e a fronteira de ameaças para esta correção local da Fábrica. Aplicam-se os seguintes cenários de aceite.

1. **AC04.** Uma coleta legada recebe `closed`, `Archived: true` e cauda com envelope final válido. A tentativa permanece `unknown`, reservada, sem consumo de resultado ou novo envio. Um `idle` identificado continua podendo chegar à validação e ter o resultado recusado por revisão inválida. A conclusão de `closed` por histórico integral comprovado continua exclusiva da rota R2.
2. **AC06.** Duas raízes Windows canônicas distintas diferem apenas em caixa. A preferência pessoal aplicável é a da chave que coincide exatamente com a forma canônica nativa do alvo. Sem correspondência, vale a próxima origem elegível. O cadastro não autoriza acesso aos caminhos de `projects`.
3. **AC13.** `start` devolve um ID válido e único e uma grafia Windows alternativa da mesma raiz existente. A confirmação grava o ID na intenção original com um único envio. Raiz divergente ou inconclusiva conserva a reserva, com recuperação pela mesma correlação.
4. **AC17.** A orientação para validação descreve a autorização de executar testes e a conferência posterior do delta. A coleta recusa alteração final fora do escopo autorizado. Escrita durante a execução e alterações transitórias não são impedidas por essa conferência.

Os requisitos de segurança, migração e compatibilidade continuam aplicáveis. [Ameaças e recuperação](plan.md#v090-g-r2-plano) · [Tarefa corretiva](tasks.md#v090-g-r2-tarefa) · [Contrato vigente](contracts/interface-contract.md#v090)

<a id="v090-d-criterios"></a>

### Fase D · Simular uma decisão balanced a partir de C

Como operador de um run local roteado, quero consultar, diagnosticar, simular e explicar uma escolha usando a política congelada em C, para entender por que a opção atende à atribuição e à classe de dados antes de qualquer envio. A coordenação ratificou as decisões da fatia D e a fronteira de ameaças. O consumo futuro pela autorização de despacho é de E. A distribuição 0.8.1 continua podendo operar o percurso legado. [Contrato D](contracts/interface-contract.md#v090-routing-decision) · [Fronteiras](plan.md#v090-d-threat-model)

| Critério | Cenário e aceite |
| --- | --- |
| **AC07** | Limitar a avaliação a 512 provedores, quatro chamadas simultâneas e 90 s monotônicos incluindo espera, com limites Paseo por chamada e contagem só de chamadas iniciadas. Lista global inconclusiva falha fechado. Em falha parcial de B, preservar A qualificado. Provedor proibido fica sem consulta individual. Duplicata ambígua e esforço sem anúncio eliminam a opção afetada. Preservar o catálogo legado. |
| **AC08** | `defaultMode` confirma apenas o ID padrão informado. Se a lista apresenta títulos e o ID escolhido é alternativo, a decisão pode considerar a opção e sinaliza modo não verificável. Se a lista completa de IDs inequívocos exclui o modo, recusar antes de reserva. Escrita e teste seguem a concessão do papel e as guardas da etapa. |
| **AC09** | Sem preferência aplicável e com A/B/C de classes 1/2/3 e preços 1/3/8 na mesma base, rotina de baixo risco escolhe A, desenvolvimento prefere B e arquitetura ou revisão escolhe C. Alto risco exige pelo menos classe 2 e escolhe C ou B sob teto 4. Apenas A em fase crítica bloqueia. Com teto 4 e B sem preço, C só congela A, e arquitetura bloqueia por piso sem consultar B. Com apenas B sem base de custo, `begin` retorna `ROUTING_COST_BASIS`. |
| **AC10** | Os quatro verbos recebem ID e consulta JSON fechada, com risco lido do alinhamento. Inventário alterado ou incompatível recusa a simulação. A API pura é comum aos diagnósticos D e à futura decisão E sobre os mesmos fatos. A saída explica pedido, origem, opções, descartes e escolha, com códigos estáveis e `observed: null`. Sucesso retorna 0 e bloqueio 1, ambos com JSON sanitizado. Aridade, ação e consulta inválidas precedem a leitura do estado. ID fornecido não portátil, alvo ou run ausentes geram recusa de elegibilidade. Aplicar a precedência canônica, inclusive quando houver falha simultânea de checkpoint ou coleta. Nenhuma consulta altera run, workspace ou sessão, cria reserva ou chama despacho. |

**Correção 2/2 de v090-d-catalogo (`e755976`).** A coordenação manteve AC07–10 e ratificou a fronteira da correção. A matriz fixa de atribuições pertence à distribuição e o snapshot C continua fechado. Como operador, consigo simular com um checkpoint C válido sem conversão. Se a política do checkpoint v2 incluir `assignments`, mesmo com a matriz canônica e integridade válida, recebo `ROUTING_CHECKPOINT_INVALID` antes de qualquer coleta (AC08/AC10). Se a consulta tiver sintaxe JSON inválida ao mesmo tempo, recebo primeiro `ROUTING_QUERY_INVALID`, sem exposição da entrada (AC10).

A correção histórica exercitou redirecionamento da fonte experimental de modo. Na R2, continuam vigentes a proteção do cadastro, os limites de tempo, o descarte de resultados tardios, a precedência e a rejeição de chaves ambíguas de provedor ou modelo. [Contrato](contracts/interface-contract.md#v090-routing-decision) · [Provas da correção](tasks.md#v090-d-correcao-2)

**Limites e qualidade.** O diagnóstico é repetível para os mesmos fatos normalizados, inclusive relógio e revisão, com ordem estável. Entradas v1 são limitadas como em C. Conteúdo externo, caminhos, prompts, credenciais, IDs de sessão e provas brutas ficam fora da resposta. Prova local de D abaixo de 20 segundos, com CLI real em filho controlado e decisão pura em catálogos sintéticos. G-D depende das provas e do gate da coordenação. [T07–T10](tasks.md#v090-d-provas)

<a id="v090-ac07-g"></a>

#### Fase G · Interoperabilidade do catálogo AC07

A simulação da candidata `12976b2` registrou `CATALOG_ERROR` em um provedor que oferecia variantes junto de um modelo simples compatível. A correção ratificada preserva a consulta ao modelo simples com chave exata mesmo quando a lista inclui variantes que o cadastro local não admite.

1. **AC07-G.1** A lista com `modelo-demo` e `modelo-demo[1m]` preserva a observação de ambos, com chaves exatas. Com apenas a variante, o destino local `modelo-demo` recebe `MODEL_ABSENT`. Duplicar a variante torna ambígua somente aquela chave.
2. **AC07-G.2** Aplicar os limites de [AC07 para IDs observados](contracts/interface-contract.md#v090-ac07-g-contrato). Aceitar variante de 101 caracteres e recusar 102 ou sufixo irregular. Linha ou esforço inválido conserva `CATALOG_ERROR` para o provedor afetado. A coleta mantém os limites e contadores de D.
3. **AC07-G.3** A decisão considera apenas a chave exata do modelo registrado e aplica as regras R2 de catálogo, esforço e modo. A variante observada permanece fora do cadastro e do despacho. A simulação continua sem efeitos e AC18 exige piloto próprio.

<a id="v090-e1-criterios"></a>

### Fase E1 · Autorizar e iniciar uma atribuição roteada

Como operador de um run local roteado, quero que a etapa autorizada use a mesma decisão de D e confirme que o destino ainda pode receber os dados antes de iniciar uma sessão, para impedir envios obsoletos ou duplicados e preservar o vínculo para recuperação. A coordenação aprovou D da R2 em `4f404ba` e ratificou esta fatia de despacho interno. A cobertura integral de AC11 e G-E depende da integração de E. Na candidata experimental, E1 havia sido ratificada sobre D promovida em `7931f76`. [Plano](plan.md#v090-e1-threat-model) · [Contrato](contracts/interface-contract.md#v090-routing-dispatch)

| Critério | Aceite de E1 |
| --- | --- |
| **AC11.1** | Em run local `READY`, derivar uma das oito chaves D, permissões e revisão da requisição interna real. Exigir fase, papel, eixo, tarefa, escopo exato, base, guardas e limites por opção e de quantidade compatíveis. Com os mesmos fatos normalizados, decidir como D em uma única avaliação de catálogo e usar somente o alvo escolhido. |
| **AC12.1** | Desde a primeira intenção, fixar host e classe de todos os dados acessíveis no run. Exigir `status` JSON com `serverId` válido em C e igual à autoridade escolhida, `home` string não vazia igual ao `PASEO_HOME` absoluto do operador, `localDaemon` igual a `"running"` e `connectedDaemon` igual a `"reachable"`, ambos strings. Exigir em `workspace ls --background` JSON uma única linha pelo `workspaceId` selecionado pela resolução de leitura R2, com raiz real canônica exata. Nas etapas seguintes, usar o ID persistido na primeira intenção. Validar o cadastro vivo antes do catálogo e aplicar o veto vivo nas duas fronteiras de efeito, antes da reserva e antes de iniciar. Veto por remoção ou perda de autorização de qualquer alvo congelado, alteração material ou limite mais estreito. Preferência nova ou concessão adicional jamais muda o snapshot. |
| **AC12.2** | Reservar por CAS antes de chamar `start`, com decisão sanitizada, escolha, chave lógica, revisão, identidades e correlação opaca única. A etapa tem um único envio possível em E1. Só prova positiva de desistência do emissor antes de invocar `start`, vinculada à intenção intocada, permite `absent`. Resposta perdida, identidade incerta após invocação ou conflito de gravação conservam a reserva. Com ID nativo confirmado, o estado fica ativo, sem conclusão. |

**Cenários vigentes · E parte 1 (AC11–12 e vínculo de AC13).**

1. Com os mesmos fatos de D, E conserva a escolha e o aviso de modo não confirmado quando aplicável. O despacho usa o ID nativo cadastrado, sem arquivo de prova ou consulta de versão.
2. Na seleção da primeira intenção, confirmar a autoridade e resolver uma única vez um workspace existente da raiz. Nas duas barreiras de efeito e na seleção das etapas seguintes, conferir por ID. Se a primeira intenção ficar `absent` ou `PASEO_WORKSPACE_ID` mudar depois dela, outra chave continua vinculada ao ID gravado. Um ID substituto, mesmo na mesma raiz, impede a nova reserva.
3. Antes do início, a intenção, a correlação única e o recibo fechado exigido em AC12 já existem no mesmo CAS. Recibo ausente, adulterado, com campo extra ou com vínculo divergente da primeira intenção é inelegível na releitura da origem.
4. Se B perder autorização enquanto A está em resolução, vetar antes da reserva. Se houver falha material depois da reserva e antes de invocar, a intenção intocada pode receber a desistência local. Se a resposta se perder após invocar, preservar reserva e correlação para reconciliar a mesma tentativa.

[Contrato de despacho](contracts/interface-contract.md#v090-routing-dispatch) · [Provas da fatia](tasks.md#v090-e-r2-parte-1)

**Rodada 2/2 de E1.** Sobre `19aad8a`, após `v090-e-autoridade`, a coordenação ratificou as decisões de E1 e o modelo de ameaças. A revisão identificou um P1 de comportamento e três P1 de cobertura.

- **AC11.1 · Validação interna.** Dois pareceres E1 válidos e concluídos, um por eixo, vinculados às atribuições e à revisão integrada, liberam `requestValidation` pelas guardas de `wave`. A validação ocupa a oitava chave D e usa o mesmo despacho E1. Histórico, parecer ou prova de tentativa ausente ou divergente bloqueia a validação, inclusive quando falta o registro oficial em `progress`.
- **AC12.1 · Vetos.** Uma concessão posterior que venceria em nova abertura continua fora da decisão congelada. Em etapa diferente, `hostId` ou `dataClass` válido mas diferente do fixado na primeira intenção gera `ROUTING_CONTEXT_INVALID`. A prova cobre as três verificações de identidade e os limites de capacidade, de quantidade e de preço por opção, conforme a correção P1 abaixo.
- **AC12.2 · Prova de tentativa.** A intenção e o registro oficial da tarefa em `state.progress` são persistidos no mesmo CAS. Criar `{taskId,attempt:0,reentryIds:[]}` somente se ausente, preservar o registro se presente e gravar `job.attempt` igual ao contador. Nenhum CAS perdedor grava intenção ou progresso. A prova de tentativa permanece após desistência, início ativo ou início incerto.

**Limites e qualidade.** Usar erros sanitizados e manter provas brutas fora do checkpoint. Preservar limites de D, esquema C, histórico e percurso legado. A reconciliação e a coleta interna seguem AC13 abaixo. A CLI roteada aguarda E2b. Projeção externa de progresso, reentradas e revisão dupla parcial seguem os gates posteriores de E2. RED local determinístico em menos de 20 s, após leitura independente e liberação expressa. [Provas](tasks.md#v090-e1-provas)

<a id="v090-e-identidade"></a>

### Fase E · Autorização e identidade por tentativa

A coordenação ratificou na demanda `draft` o replanejamento local T11–T13 após o bloqueio de `v090-e-local`. Como operador, quero que uma atribuição roteada use uma opção autorizada e que uma resposta de início perdida possa ser recuperada na sessão original, para aproveitar a execução já iniciada e preservar a independência das provas. A unidade autorizada é a tentativa, da seleção pelo preço até a reconciliação da sessão. Na continuação de `v090-e-identidade`, sobre `66f20be4`, a coordenação ratificou AC11–13 e esclareceu a fronteira de exclusividade de AC13.1. [Ameaças](plan.md#v090-e-identidade-threat-model) · [Contrato](contracts/interface-contract.md#v090-execution-identity)

| Critério | Aceite da fatia |
| --- | --- |
| **AC11.1 / AC12.1–2 · Correção P1** | Em `begin` C, sem `exact`, um único alvo a preço 3 na base válida, sob teto 2, gera `ROUTING_POLICY_EMPTY` antes de existir run. Sob teto 3, o alvo pode ser despachado se as demais guardas passarem. Redução da concessão viva gera `ROUTING_LIVE_VETO`. `ROUTING_DISPATCH_LIMIT` fica restrito a capacidade, bloqueio da tarefa ou quantidade de intenções (`limit`). Preço é por opção. Orçamento financeiro agregado é inaplicável. |
| **AC13.1 · Vínculo desde o início** | Vincular a confirmação à intenção, ao ID nativo opaco e à autoridade do daemon. A confirmação inicial por CAS verifica unicidade da chave dentro do estado privado do run. `active` confirma o handle declarado e a reserva. A prova depende de `find` e `inspect` correlacionados, mesmo com ID conhecido. Entre runs, a exclusividade depende de agente novo por `start` e vinculação única e estável das labels no adaptador e daemon confiáveis. ID cru é preservado. Mesmo ID sob outra autoridade e IDs que diferem em caixa são distintos. |
| **AC13.2 · Reconciliação interna** | Usar o adaptador, host, autoridade, workspace e raiz originais com a conexão estável do operador. Conferir a correlação exata mesmo com ID já conhecido. Se a resposta de início se perder, recuperar a execução existente. Sem vínculo seguro, conservar a reserva e bloquear avanço. Uma autoridade divergente impede consultar sessões na conexão divergente. Alterar preferências ou catálogo não altera a coleta. |
| **AC13.2 · Barreira final da sessão na R2** | Aplicar a [reconfirmação AC04/AC13](contracts/interface-contract.md#v090-execution-identity) uma vez após observação vinculada, inclusive `active` ou `unknown`, ou contradição positiva de `find`, `inspect` ou logs. Diante de falha, troca de autoridade ou contexto perdido, preservar a prova anterior e a reserva, inclusive se a resposta aparentar refutar o vínculo. A mesma origem confirmada dá precedência à contradição positiva sobre troca simultânea da raiz. Um retorno positivo exige raiz real estável. |
| **AC13.3 · Resultado e independência** | Aprovar somente observação vinculada com `provider`, `model`, `effort` e `mode` presentes e iguais à escolha, resposta da atribuição e revisão corretas e delta permitido. Preservar idempotência e rejeitar conflito terminal. Aplicar a identidade canônica à autoria, planejamento, revisão, validação e contagem. Recusar autor como próprio revisor RED e reuso da sessão entre intenções no run. Contar somente execuções roteadas comprovadas no `summary` interno, antes da projeção E2b. |

**Cenários.** Após perda da confirmação, uma única correspondência íntegra permite recuperar a sessão sem outro início. Lista vazia, duplicata, label divergente, raiz ou workspace divergente, ID divergente ou observação inconclusiva conservam a reserva. Resultado terminal com campo de execução ausente ou divergente fica sem aprovação. Duas coletas concorrentes idênticas não duplicam a conclusão. Uma resposta terminal concorrente divergente invalida a prova conforme o contrato. A distinção de caixa e de autoridade precisa permanecer nos consumidores que verificam independência. Se dois runs obtiverem o mesmo handle, somente a intenção com o conjunto completo de labels e correlação única conferidos no daemon pode obter prova. A outra fica em `unknown` com a reserva, sem aprovação, contagem comprovada ou reenvio. Em ambiguidade, ambas ficam sem prova utilizável. Provedor sem garantia de sessão nova e labels estáveis, ou ambiente em que o operador altera labels, fica fora das integrações suportadas.

**AC13.3 · Cenário de validação na rota completa.** Como operador, quero que a validação independente só comece quando cada parecer da revisão integrada tiver prova de execução correlacionada utilizável. Com os dois pareceres concluídos e as demais guardas satisfeitas, a oitava etapa (`validate`) pode iniciar. Se faltar somente a prova do parecer técnico, com o parecer, a revisão e a tentativa oficial intactos, a validação recusa antes de qualquer despacho, sem nova intenção ou mudança de checkpoint. A mesma guarda recusa prova inválida. [Contrato](contracts/interface-contract.md#v090-execution-identity) · [Prova da rota](tasks.md#v090-e-red-revision)

**Limites e qualidade.** Roteamento apenas local. A fronteira com Ship preserva F6. Legado intacto. CLI roteada bloqueada até E2b. Reentradas, revisão dupla parcial, projeção externa e gates posteriores seguem a sequência vigente. O RED_REVISION focal fica abaixo de 20 s, determinístico, sem pulos, rede, daemon real ou falhas de infraestrutura. A regressão separada preserva as 107 expectativas originais de E1 e inclui o cenário adicional de AC13.3. [Provas e predecessores](tasks.md#v090-e-identidade-provas)

<a id="v090-e-recoleta"></a>

#### Fase E · Rodada 2/2 de recoleta após `v090-e-prova`

A coordenação ratificou o contrato de `0e977fc` e os esclarecimentos de AC13.2–3 desta rodada de T11–T13. No fechamento de `v090-e-recoleta`, confirmou AC13.2a e AC13.3a–c, incluindo os três P1 e o P2, e fixou a precedência de AC13.3b. Como operador, quero recuperar a prova de um parecer pela sessão original, para que o histórico continue disponível e apenas uma coleta nova e correlacionada possa restaurar sua utilização após invalidação. O problema observado inclui retorno terminal histórico sem confirmação atual, refutação de workspace tratada como incerteza, restauração concorrente de prova e exposição de detalhes em falha de inventário.

| Critério | Resultado observável |
| --- | --- |
| **AC13.3a · Resultado da chamada** | Um job terminal só devolve resultado terminal utilizável após confirmação terminal correlacionada nesta chamada. Timeout, lista vazia, transporte falho, ambiente não confirmado ou leitura não terminal rejeitam com `ROUTING_COLLECTION_INCONCLUSIVE`, preservando prova, checkpoint e reserva. Ambiguidade ou contradição confirmada invalidam a prova por CAS antes da mesma rejeição. Histórico fica disponível e os consumidores e a contagem recusam a prova invalidada. Um job ainda não terminal conserva a reserva em `unknown` na incerteza e perde a utilização da prova na contradição. |
| **AC13.2a · Origem da observação** | Na autoridade original confirmada, duplicata do ID do workspace ou raiz contraditória refuta o vínculo, inclusive no Paseo real. Ausência, falha de leitura e origem incerta preservam a prova histórica. Aplicar a distinção também em `find`, `inspect` e logs. O despacho E1 conserva `ROUTING_IDENTITY_UNVERIFIED`. |
| **AC13.3b · Geração e recuperação** | Capturar a geração antes de observar. Na mesma intenção e ID, conflito definitivo entre digests terminais tem precedência em toda releitura, inclusive após invalidação ou falha de CAS. O conflito preserva o primeiro resultado, mantém a prova inutilizável e é definitivo. Mudança de intenção ou ID impede aplicar a observação. Sem conflito terminal, descartar a observação positiva com `ROUTING_COLLECTION_INCONCLUSIVE` quando a geração divergir antes da publicação ou no CAS. Se a confirmação gravar primeiro, a refutação confirmada ainda invalida por CAS a prova da mesma intenção. Uma nova coleta sequencial completa e estável pode restaurar a prova com digest idêntico após invalidação ou confirmar idempotentemente a prova ainda utilizável. |
| **AC13.3c · Falha de inventário ou delta** | A falha na coleta roteada rejeita com `ROUTING_COLLECTION_INCONCLUSIVE`, sem detalhes ou escrita parcial, e permite nova coleta da mesma sessão. O delta calculado com mudança fora do escopo segue a recusa vigente. |

**Cenário de recuperação.** Um parecer terminal válido sofre timeout na recoleta. A chamada falha e o resumo continua contando a prova histórica. Em outra chamada, a autoridade original confirma duas entradas com o ID do workspace. A prova fica invalidada e o parecer deixa de habilitar a validação. Se uma chamada que já aguardava logs confirmar o mesmo digest, a chamada falha por obsolescência. Uma nova coleta completa da sessão original com o mesmo digest pode tornar a prova utilizável. Se a chamada em curso confirmar outro digest terminal da mesma intenção e ID, registra o conflito definitivo, devolve o job inválido após a gravação e preserva a primeira resposta. Coletas posteriores mantêm o bloqueio.

A coleta tem diagnóstico fixo e efeitos atômicos no checkpoint. A entrega permanece local, sob as guardas de C/D/E1, do legado e de Ship/F6. A CLI roteada segue bloqueada até E2b. Reentradas e projeção externa ficam fora da rodada. [Contrato](contracts/interface-contract.md#v090-execution-identity) · [Modelo de ameaças](plan.md#v090-e-recoleta-threat-model) · [Provas](tasks.md#v090-e-recoleta-provas)

<a id="v090-e-conflito-criterios"></a>

#### Fase E · T11–T13 após v090-e-conflito

A coordenação autorizou um novo ciclo pela delegação vigente e ratificou AC11–13 de `42724e3`, os três P1 e os dois P2 de `v090-e-conflito` e a fronteira de ameaças desta rodada. Os registros anteriores de E documentam as decisões de suas respectivas rodadas. Os critérios abaixo refinam AC13 e preservam as guardas de AC11–12.

**História funcional.** Como operador, quero que a recoleta da sessão original só retire uma prova quando houver refutação vinculada e só aprove a saída após a verificação atual, para que uma resposta incompleta ou uma corrida entre coletas preserve o histórico correto e uma alteração posterior no produto impeça um novo aceite indevido.

| Critério | Resultado observável |
| --- | --- |
| **AC13.2b · Evidência em `find` (P1)** | Na conexão e autoridade confirmadas, toda linha participa da classificação. Contradição de identidade, raiz ou label legível, ou pelo menos duas linhas integralmente verificáveis, refuta mesmo com outras linhas incompletas ou com linhas completas iguais. Sem refutação, somente uma resposta com uma única linha completa confirma a sessão. `[null,null]` e uma linha completa acompanhada de outra ilegível deixam a coleta inconclusiva e preservam a prova. Origem incerta impede aplicar refutação. Workspace e diagnóstico de despacho E1 conservam suas regras. |
| **AC13.3d · Refutação e geração (P1)** | Após resposta de início perdida, duas coletas partem da mesma intenção sem ID. Se uma grava X e a outra refuta a sessão X em `inspect` ou logs depois de confirmá-la em `find`, a refutação invalida a prova de X ao reler, inclusive após perda de CAS. Se o job vigente tiver Y, ou se a refutação carecer de ID relacionado e o ID vigente tiver mudado, preservar a geração vencedora. O conflito de digest da mesma intenção e ID precede a barreira de geração. A confirmação positiva antiga sem conflito continua inconclusiva. |
| **AC13.3e · Guardas de saída em toda coleta terminal (P1)** | Em geração estável, terminal correlacionado de mesmo digest percorre configuração, parsing, inventário e delta em cópia isolada, inclusive com prova utilizável. Saída válida com inventário original confere idempotência. Falha de leitura ou cálculo, ou inventário diferente do primeiro terminal, rejeita com `ROUTING_COLLECTION_INCONCLUSIVE`, preservando checkpoint e estado da prova. O primeiro terminal com delta fora do escopo conserva `Unexpected change`. Configuração ausente ou divergente impede aprovação também em repetição. A primeira resposta permanece no histórico e uma rejeição gravada permanece inválida. |
| **AC13.3f · Releituras e conflito verificáveis (dois P2)** | Toda releitura do checkpoint para decidir ou repetir o CAS que falhe por I/O devolve `ROUTING_RESERVATION_CONFLICT` sanitizado e preserva o estado vigente. No conflito confirmado, `conflictDigest` tem exatamente o digest da segunda resposta terminal. |

**Cenários de limite.** Com prova válida, uma lista com linha correta e `null` conserva a contagem histórica e a coleta terminal fica inconclusiva. Se a outra linha tem raiz legível contraditória, a prova perde validade após CAS e os consumidores passam a recusá-la. Se, após o primeiro terminal, uma fase posterior altera legitimamente um arquivo, a mesma resposta terminal fica inconclusiva e o histórico fica intacto, mesmo quando a alteração ainda caberia no escopo da primeira atribuição.

A coleta conserva a reserva, usa diagnósticos fixos na fronteira pública e só muda estado por CAS. O corte é interno e local. A CLI roteada segue guardada até E2b. Legado, reentradas, projeção externa e Ship/F6 ficam fora da mudança. [Contrato](contracts/interface-contract.md#v090-execution-identity) · [Ameaças](plan.md#v090-e-conflito-threat-model) · [Provas](tasks.md#v090-e-conflito-provas)

<a id="v090-e-geracao-criterios"></a>

#### Fase E · T13 rodada 2/2 · Geração no retorno sem gravação

A coordenação ratificou AC11–13 da revisão `12ff48d`, aprovada em 110 testes focais e 108 regressões E1, e fechou o P1 e o P2 coincidentes nos dois pareceres. Esta rodada refina somente AC13.3.

**História funcional.** Como operador, quero que a recoleta confirme a geração depois de validar a saída, para que uma invalidação concorrente durante a conferência do produto impeça a devolução de uma prova obsoleta.

- **AC13.3g · Confirmação do retorno sem gravação (P1).** Depois de inventário, delta, parsing e demais guardas aplicáveis, a releitura sanitizada da geração é o último ato observável antes de um retorno positivo sem gravação. Geração igual à usada na decisão confirma o retorno. Se divergir, reaplicar a ordem do contrato à geração vencedora. Para a mesma intenção e ID, conflito de digest mantém precedência, inclusive sob CAS concorrente. Sem conflito, confirmação obsoleta rejeita com `ROUTING_COLLECTION_INCONCLUSIVE` e preserva o vencedor. A regra vale também para os demais retornos positivos sem gravação.
- **AC13.3h · Troca de intenção durante CAS (P2).** Se outra gravação vencer com o mesmo ID X e correlação diferente, a coleta terminal anterior fica inconclusiva. A chamada perdedora faz uma única tentativa de gravação e preserva o checkpoint vencedor integralmente.

**Cenários e limites.** Com mesma resposta terminal, prova utilizável, guardas satisfeitas e geração igual na releitura final, retornar idempotentemente sem gravar. Se outra coleta invalidar a prova durante uma guarda de saída, rejeitar a confirmação anterior, inclusive se outra chamada já tiver restaurado a prova. Uma releitura falha ou o esgotamento de três repetições retorna `ROUTING_RESERVATION_CONFLICT` sanitizado. Para mutações, o CAS continua sendo a barreira final. A confirmação vale no ponto observado da última leitura ou do CAS. Alterações posteriores seguem possíveis. [Contrato](contracts/interface-contract.md#v090-e-geracao-confirmacao) · [Ameaças](plan.md#v090-e-geracao-threat-model) · [Provas](tasks.md#v090-e-geracao-provas)

<a id="v090-e-transicao-criterios"></a>

#### Fase E · T13 · AC13.4 · Estado vencedor da tentativa

Após o teto de `v090-e-geracao`, a coordenação, por delegação do responsável, ratificou AC11–13, as decisões abaixo e a fronteira de ameaças da demanda `draft`. Como operador, quero que a coleta interna aplique a evidência da sessão original ao estado vencedor da tentativa pela mesma regra em cada releitura, para preservar o resultado histórico e impedir que uma prova refutada habilite a etapa seguinte. O problema aparece quando a decisão inicialmente idempotente em `unknown` encontra uma confirmação concorrente na leitura final.

| Critério | Cenário e resultado observável |
| --- | --- |
| **AC13.4 · P1** | Com `unknown` já invalidado, uma refutação vinculada pode inicialmente dispensar escrita. Se a leitura final encontrar prova utilizável de X, em `active` ou terminal, invalidá-la por CAS. No primeiro caso, devolver `unknown` com reserva. No segundo, rejeitar com `ROUTING_COLLECTION_INCONCLUSIVE` e conservar o terminal histórico. Valer também após CAS perdido. A mesma intenção e os vínculos completos são obrigatórios. X é o ID original ou o X confirmado em `find` quando o ID inicial estava ausente. Y e outra intenção ficam intactos. |
| **AC13.4 · P2** | Se outra coleta assentar conflito definitivo da mesma execução durante uma guarda de saída, devolver o vencedor inválido, com zero gravações da chamada perdedora. Divergência de digest vinculada ainda sem conflito assentado prevalece sobre geração e guarda de saída e é registrada por CAS. Se quatro decisões de escrita perderem seus CAS, devolver `ROUTING_RESERVATION_CONFLICT` sanitizado e conservar o vencedor. Resultado rejeitado pelas guardas e refutação de identidade têm efeitos distintos sobre a prova. |

**Limites e qualidade.** Uma única decisão pura vale na primeira releitura, na releitura final após guardas e após perda de CAS. Confirmação positiva de geração antiga fica inconclusiva fora do conflito prioritário. Incerteza preserva confirmação concorrente, prova e reserva. Conflito definitivo e ausência assentada permanecem definitivos. A coleta observa o adaptador uma vez. Sucesso sem escrita tem a releitura final como barreira, mutação usa CAS. Aplicar no máximo quatro decisões totais e sanitizar falhas de I/O do checkpoint. Manter controles de AC11–13, a CLI guardada até E2b e o legado. Prova de ausência remota e retry de execução ficam para T14. [Contrato](contracts/interface-contract.md#v090-e-transicao) · [Ameaças](plan.md#v090-e-transicao-threat-model) · [Provas](tasks.md#v090-e-transicao-provas)

<a id="v090-e-persistencia-criterios"></a>

#### Fase E · T13 rodada 2/2 · AC13.4b · Falhas de persistência

A coordenação ratificou AC13.4 e as decisões de AC13.4b na demanda `draft`. O parecer técnico anterior ficou em PASS e o de requisitos em BLOCKED. A matriz e as provas anteriores de AC13.4 permanecem como base desta rodada. Como operador, quero que a coleta interna distinga perda da versão esperada de falha de persistência, para conservar a geração publicada e o histórico da tentativa mesmo se a gravação devolver erro.

| Critério | Cenário e resultado observável |
| --- | --- |
| **AC13.4b · P1** | O store sinaliza `CHECKPOINT_STALE_VERSION` somente quando a leitura preliminar encontra versão diferente ou quando o `rename` falha por colisão de destino confirmada por releitura. Preserva a mensagem de perda de versão. Só o sinal explícito com mudança confirmada permite repetir a decisão. Com erro genérico ou `EIO`, mesmo que a geração tenha mudado antes ou depois da publicação, a coleta retorna `ROUTING_RESERVATION_CONFLICT` sanitizado sem repetir. Uma falha de sincronização POSIX após o `rename` pode deixar a geração visível com durabilidade não confirmada. Conservar toda geração publicada. |
| **AC13.4b · P2** | Falha na primeira leitura de `reconcile` retorna `ROUTING_RESERVATION_CONFLICT` sanitizado, pois a rota ainda é indeterminada. Com snapshot válido, vale AC13.4. Se a guarda de saída lançar ou o inventário divergir numa repetição, confirmar a geração antes de rejeitar. Se outra coleta tiver assentado conflito definitivo do mesmo vínculo, devolver o vencedor inválido intacto, sem nova gravação. Com geração estável e falha da guarda, retornar `ROUTING_COLLECTION_INCONCLUSIVE`. Com divergência de geração, aplicar a mesma matriz e o mesmo limite. Falha de I/O do checkpoint prevalece sobre o resultado das guardas. |
| **AC13.4b · P3** | A ausência pré-invocação assentada por E1 inclui `absenceProof` da mesma intenção. Ao recoletar esse estado definitivo, devolver o job intacto, sem consulta ao adaptador, gravação ou envio. |

Manter quatro decisões totais, a leitura que verifica divergência e a releitura para o retry, a evidência original e os diagnósticos sem detalhes privados. Preservar o legado identificado, as demais entradas, a CLI roteada guardada até E2b e os limites de AC11–13. T14 segue fora da fatia. [Contrato](contracts/interface-contract.md#v090-e-transicao) · [Ameaças](plan.md#v090-e-persistencia-threat-model) · [Provas](tasks.md#v090-e-persistencia-provas)

<a id="v090-e-colisao-criterios"></a>

#### Fase E · T13 · AC13.4c · Colisão nativa de checkpoint

A coordenação ratificou a decisão e o modelo de ameaças em `draft`. Como operador, quero que a coleta interna reconheça a disputa real de publicação no Windows e no POSIX para reavaliar o vencedor sem perder a evidência da sessão original. No ensaio Windows da coordenação, dois escritores partiram da geração 1. O `rename` nativo do perdedor devolveu `EPERM` e deixou a geração 2 vencedora intacta, mas o store devolveu o erro de I/O.

| Critério | Cenário e resultado observável |
| --- | --- |
| **AC13.4c · Colisão confirmada** | Se o `rename` de publicação falhar com `EEXIST`, `ENOTEMPTY` ou `EPERM` em `win32`, classificar a perda de versão somente após leitura íntegra de geração maior que a esperada. A classificação preserva o vencedor. A coleta verifica a mudança e relê o checkpoint para reaplicar AC13.4 com a evidência original, dentro das quatro decisões totais e sem novo envio. |
| **AC13.4c · Falha definitiva** | Com `EPERM` fora de `win32`, código fora da lista ou avanço sem confirmação íntegra, preservar a falha de I/O no store. Na coleta, falhas definitivas, inclusive `EACCES`, `EIO` e sincronização, retornam `ROUTING_RESERVATION_CONFLICT` sanitizado sem repetir a decisão. Se a chamada perdeu e sua releitura falhou, ela publica zero gerações (AC13.3f). Se a própria chamada publicou e a sincronização posterior falhou, conservar a geração visível com durabilidade por confirmar (AC13.4b). |

Valem a matriz AC13.4, a CLI roteada guardada até E2b e os limites locais de T13. [Contrato](contracts/interface-contract.md#v090-e-transicao) · [Ameaças](plan.md#v090-e-colisao-threat-model) · [Provas](tasks.md#v090-e-colisao-provas)

<a id="v090-e2-t14"></a>

#### Fase E2 · T14 · Retomada roteada comprovada

**História funcional.** Como coordenador, quero recuperar uma atribuição interrompida sem executar duas vezes a mesma etapa. Enquanto a submissão estiver incerta, conservo a reserva e procuro a sessão original. Posso comprovar e usar a execução vigente pelo ID original conforme AC13, mesmo se o contador adicional de E1 estiver ausente ou inexato. Com ausência definitiva comprovada, posso pedir expressamente uma nova tentativa da mesma etapa, no mesmo destino e dentro dos limites originais. A coordenação ratificou esta fatia e sua fronteira de ameaças sobre a base integrada `9585f86`. O contrato registrado em `8c2820c` foi ratificado com três complementos após leituras INCOMPLETE: confirmação de durabilidade, sinal de falta de acesso e retorno de versão. Na ratificação de `dce45d0`, a coordenação fechou a lacuna apontada pela arquitetura sobre a numeração inicial e a sequência das intenções.

| Critério | Cenário e resultado observável |
| --- | --- |
| **AC14.1 · Reconectar sem reenviar** | Se a resposta de início se perder e a sessão original for encontrada com vínculo completo, coletar por AC13 no mesmo ID. Lista vazia, timeout, ambiguidade, submissão aberta ou prova incompleta conservam a reserva e impedem o reenvio. |
| **AC14.2 · Assentar ausência** | Aceitar a desistência local E1 ou a prova definitiva do adaptador dublê confiável, vinculada à tentativa consultada e à submissão encerrada. Antes de usar `startSettled` ou ausência, inclusive local imediata ou relida por outro processo, confirmar a geração íntegra vigente no store. Visibilidade, método ausente, erro ou disputa sem confirmação bloqueiam com `ROUTING_RESERVATION_CONFLICT` e zero novos inícios. Depois de falha do `save`, manter o estado e encerrar a chamada. ID conhecido, prova positiva, conflito definitivo, prova antiga de outra tentativa ou mudança da geração consultada impedem assentar ausência. Contador ausente, inválido ou incoerente na cadeia bloqueia o uso da ausência com `ROUTING_EXECUTION_ATTEMPT_INVALID`, preservando a reserva. A guarda de sequência se limita à via negativa e à reserva de sucessor. Paseo v1 fica limitado à reconciliação positiva e à desistência local. |
| **AC14.3 · Retomar expressamente** | As chaves `draft`, `requirements`, `architecture`, `RED`, `GREEN`, `review-technical`, `review-requirements` e `validate` podem retomar pelo núcleo a partir do último ID ausente. Depois de falha de gravação, uma chamada posterior só pode usar a prova após confirmar a geração vigente e revalidar a tentativa completa e todas as guardas. A intenção inicial de cada chave grava `executionAttempt` igual ao inteiro `1`. Os sucessores usam `2` e `3` em sequência, sem inferir valores faltantes ou inexatos. O vencedor da reserva atômica obtém o ID com o sufixo correspondente, correlação inédita e vínculo ao antecessor. O mesmo diagnóstico de contador de AC14.2 impede reservar um sucessor em cadeia inválida. Duas chamadas concorrentes sobre a mesma ausência permitem no máximo uma nova reserva e um novo início. A chamada comum continua retornando `ROUTING_STAGE_RESERVED` após ausência. Destino distinto, poderes alterados ou guardas insatisfeitas bloqueiam. |
| **AC14.4 · Limitar reserva e correção** | Consumir uma unidade de `limit` por intenção, inclusive ausente, com até três por chave. Recoleção e ausência sem execução conservam o contador de correções. RED/GREEN, revisão bloqueada por falta de acesso sem achados e validação terminal reentram pelas entradas existentes, com motivo e provas. Para releitura roteada, o leitor deve ter retornado `BLOCKED`, `findings: []` e `evidence` string com prefixo literal `ACCESS_UNAVAILABLE:` e descrição não vazia após o prefixo. O motivo obrigatório da coordenação sozinho é insuficiente. A reserva de uma correção também exige a sequência de sucessão de AC14.3. Uma correção interrompida por ausência conserva o mesmo `reentryId` e sua cobrança original. Falha terminal SDD exige novo run autorizado. |
| **AC14.5 · Consumir somente retorno vigente** | Preservar AC11–13, histórico, autoria, independência e os dez controles de validação. Um terminal com prova inutilizável, conflito definitivo, inventário incompatível ou delta indevido jamais libera uma correção ou um consumidor. A coleta positiva, a leitura e o resumo histórico e os consumidores da prova AC13 seguem pelo ID da atribuição e pela última atribuição real cabível, com prova vigente e guardas próprias, independentemente de `executionAttempt`. Após a retomada de uma etapa, a saída comprovada e vigente da tentativa cabível pode seguir até promoção local. |

**Revisão ratificada · AC14.2–5.** Como coordenador, ao reabrir o checkpoint ou percorrer duas ausências sucessivas, quero que cada ausência usada para autorizar um novo envio mantenha a origem e os vínculos da própria tentativa. Uma desistência anterior à invocação exige `not-invoked` sem marcador de encerramento. Uma ausência definitiva do dublê exige `definitive-absence` e `startSettled` exato da mesma intenção. Em ambas, conferir chave e tentativa, ausência de ID e de prova positiva e ausência de conflito definitivo. Aplicar essas condições ao assentar, ler e reaproveitar ausências, inclusive às ausências antecessoras que sustentam a sucessão. Só a última tentativa da chave pode autorizar `retryAbsent`. Marcador faltante para prova remota, marcador trocado ou origens misturadas preservam a reserva, com `ROUTING_COLLECTION_INCONCLUSIVE` na coleta ou `ROUTING_STAGE_RESERVED` na retomada, sem mutação ou envio. Preservar a precedência de `ROUTING_EXECUTION_ATTEMPT_INVALID` na via negativa elegível e as guardas de geração, correção e consumo vigente. A via positiva AC13 continua disponível conforme suas guardas.

**Limites desta rodada.** A coordenação ratificou o conjunto parcial T14 sobre T13 `9585f86` para a revisão cumulativa. A revisão mantém o critério de releitura de AC14.4 e a distinção entre evidência ausente e valor inválido. O focal de recuperação deve manter os 53 casos anteriores e acrescentar os novos, com meta inferior a 20 s, limite de 25 s por arquivo e de 30 s para o processo. Os 52 casos congelados de transição seguem como regressão separada. O pacote deve declarar explicitamente todos os módulos novos de T14.

**Limites e requisitos não funcionais.** Somente núcleo local roteado. CLI, revisão dupla parcial e projeção externa de progresso ficam em T15. Preservar C, os envelopes, legado e Ship/F6. No retorno de versão, suspender envios e manter checkpoints com extensões T14 ou sucessoras em runtime compatível. Reconciliar nessa versão antes de voltar a enviar. Preservar as gerações, sem downgrade em lugar ou conversão. No checkpoint privado, registrar apenas vínculos normalizados, com erros sanitizados. O focal isolado deve terminar em menos de 20 segundos, sem rede ou daemon. [Contrato](contracts/interface-contract.md#v090-routing-recovery) · [Ameaças](plan.md#v090-e2-t14-threat-model) · [Provas](tasks.md#v090-e2-t14-provas)

<a id="v090-ac14-6"></a>

#### AC14.6 · Cadeia de retomada e refutação após perda da resposta

A coordenação ratificou os quatro P1 de `v090-e-prova-ausencia` na rodada 2/2 sobre `3b98bd6`. Como coordenador, quero retomar a etapa após reinício apenas quando a cadeia até a tentativa consultada comprovar cada passagem. Se a resposta de início se perder, quero que a coleta ainda invalide prova refutada da sessão vinculada, inclusive quando outro coletor a confirmar primeiro.

| Critério | Cenário e resultado observável |
| --- | --- |
| AC14.6.1 · Refutação vinculada | Após perda ou resposta inválida, `unknown` conserva `startSettled` exato. Refutação do ID original ou de X confirmado em `find` antes de `inspect` ou dos logs entra primeiro na matriz AC13. Confirmação concorrente de X no CAS ou na releitura final permite invalidar sua prova. Repetição é idempotente. Outra intenção e Y ficam intactos. Conflito definitivo vinculado conserva precedência. Sem vínculo nem confirmação concorrente compatível, e sem prova definitiva, rejeitar inconclusivo e preservar reserva e marcador, sem nova consulta. O `intent` E1 antigo sem marcador segue AC13 integral. |
| AC14.6.2 · Cadeia integral | Ao assentar ou reler ausência ou reservar sucessor, além da sequência, exigir correlação exclusiva no run para cada tentativa usada. Até o ID consultado, toda antecessora deve ser ausência integralmente comprovada ou terminal que habilitou correção legal. Uma antecessora aberta, estado indevido, correlação repetida, conflito ou prova invalidada bloqueia. |
| AC14.6.3 · Correção encadeada | Desde o último terminal corrigido da etapa, exigir vínculo exato, revisão da saída, motivo não vazio preservado, `reentryId`, `attempt` e cobrança única coerentes com o progresso oficial, inclusive pelas ausências. Sem terminal, vínculo de correção bloqueia. Uma correção ausente válida, reaberta após reinício, pode gerar sucessor sem nova cobrança de correção e com um único início autorizado. |
| AC14.6.4 · Efeitos e limites | Recusas preservam história, reserva e vencedor, sem gravação ou envio indevidos. Preservar identidade, atribuição, poderes, revisão, limites, AC11–14.5 e a prova positiva independente do contador de envio. Sem alteração no legado, na guarda da CLI ou no esquema C. Focal isolado com meta de 20 s, limites de 25 s por arquivo e 30 s por processo, sem skips. |

[Contrato](contracts/interface-contract.md#v090-routing-recovery) · [Ameaças](plan.md#v090-ac14-6-threat-model) · [Provas](tasks.md#v090-ac14-6-provas)

<a id="v090-ac14-7"></a>

#### AC14.7 · Origem da autorização de cada tentativa

Após duas rodadas de `v090-e-cadeia`, a coordenação ratificou, por delegação de replanejamento, os quatro P1, o ajuste POSIX e a fronteira de ameaças desta fatia. Como coordenador, quero reconstruir a autorização de cada tentativa pela etapa oficial e pelos fatos disponíveis na consulta, inclusive sob concorrência, para distinguir ausência histórica válida de autorização vigente para novo início. Registros concordantes entre si podem repetir uma atribuição ou revisão indevida.

| Critério | Cenário e resultado observável |
| --- | --- |
| AC14.7.1 · Atribuição oficial | Para cada uma das oito chaves, conferir desde a primeira intenção tarefa, fase, eixo, papel ou fallback, escopo exato permitido pela tarefa, poderes de teste e identidade da escolha no snapshot. Duas tentativas que repetem os mesmos campos forjados continuam inelegíveis. Campos extras do pedido carecem de autoridade. |
| AC14.7.2 · Revisão e correção | Uma primeira intenção com revisão divergente da guarda oficial e uma sucessão que apenas repete esse digest são recusadas. Sem correção, vale a revisão da etapa. Só o terminal com autorização e prova vigentes de correção legal pode avançar a base pela sua saída comprovada. Preservar vínculo, motivo e cobrança única através das ausências. Revisão divergente na reserva retorna `ROUTING_STALE`. |
| AC14.7.3 · Prefixo histórico e sucessão | A consulta de ausência assentada usa a cadeia e as cobranças até o ID consultado. Um contador de tarefa ou outro campo indevido em tentativa posterior não invalida esse prefixo. IDs e correlações usados continuam exclusivos no run. Assentar ausência ou reservar sucessor exige o progresso atual inteiro. Na via negativa ou sucessora, sequência inválida prevalece sobre inelegibilidade, inclusive com ID de execução incompatível. |
| AC14.7.4 · Evidência inconclusiva | Com `unknown`, sem ID nem prova e com `startSettled` presente mas inválido, busca vazia ou ambígua devolve `ROUTING_COLLECTION_INCONCLUSIVE`, sem tocar geração ou `reason`. Refutação vinculada, conflito definitivo e prova positiva preservam a matriz AC13 e sua independência do contador de envio. Recusas da via negativa ou sucessora preservam a reserva e o vencedor, sem gravação ou início indevidos. |
| AC14.7.5 · Leitura POSIX | Criar um diretório irmão pode mudar apenas o `nlink` do ancestral e ainda permite ler a mesma fonte de autorização. Troca de ancestral ou fonte regular com hardlink continua bloqueada. Revalidar tipo, identidade, caminho real e permissões aplicáveis, com as guardas de arquivo regular preservadas. |

AC11–14.6, o formato E1, o esquema C, o legado e a guarda da CLI continuam aplicáveis. A prova focal deve ser local, sem skips, com meta inferior a 20 s isolada, teto de 25 s por arquivo e 30 s por processo. [Contrato vigente](contracts/interface-contract.md#v090-ac14-7-contrato) · [Ameaças e recuperação](plan.md#v090-ac14-7-threat-model) · [Provas](tasks.md#v090-ac14-7-provas)

**Prova complementar de AC14.7.1 e AC14.7.3.** Como coordenador, quero continuar consultando pelo ID original uma ausência local E1 comprovada em AC13.4. Uma intenção E1 com tarefa, escopo, escolha no snapshot e revisão oficiais mantém a leitura de ausência já assentada, sem nova observação do adaptador, gravação ou início. Com sequência válida, se faltar a tarefa oficial ou a escolha no snapshot, a mesma consulta retorna `ROUTING_COLLECTION_INCONCLUSIVE` e preserva a geração e a reserva. Os dois cenários exercitam o [contrato aprovado](contracts/interface-contract.md#v090-ac14-7-contrato).

#### AC14.7 · Rodada 2/2 sobre `1f01fa7`

A coordenação ratificou os sete P1 e a fronteira de ameaças. Como coordenador, quero comprovar a desistência com os fatos da reserva, consultar a ausência pelo ID original e retomar a etapa apenas sob autorização vigente.

| Critério | Cenário e resultado observável |
| --- | --- |
| AC14.7-R2.1 · Desistência | Com reserva intacta, mudança de host ou classe antes de `start` produz `not-invoked` gravado e confirmado por CAS e devolve o `ROUTING_CONTEXT_INVALID` original. A prova local usa a imagem e o contexto comprovados na reserva, mesmo com mutação externa de inventário ou prova. Em disputa, preservar a geração vencedora. Reservar e enviar exigem contexto vivo. |
| AC14.7-R2.2 · Prefixo | Uma ausência assentada continua consultável quando apenas o total `progress.attempt`, campos ou cobranças do sufixo posterior estiverem incoerentes. Validar o prefixo e os lançamentos consumidos, sem gravação ou início. A decisão atual exige progresso integral. |
| AC14.7-R2.3 · Vigência | Com prova definitiva mas sucessora já registrada na chave, a tentativa aberta fica inelegível para assentar ausência. Com sequência válida, devolver `ROUTING_COLLECTION_INCONCLUSIVE` sem gravação ou início. |
| AC14.7-R2.4 · Revisão após correção | Na reserva por ausência, revisão divergente da saída comprovada do terminal que fundamenta correção devolve `ROUTING_STALE` antes de reservar ou iniciar. |
| AC14.7-R2.5 · Origem e workspace | Exigir decisão oficial gravada, motivo possível e recibo R2 coerente com alvo, host, workspace e etapa. Formato experimental, recibo ausente ou incompatível impede retomada na R2. Preservar os registros na distribuição de origem. |
| AC14.7-R2.6 · Revisão viva | Verificar revisão viva nas oito etapas antes do gerador e novamente nas barreiras, inclusive nos dois eixos de revisão e na validação. Inventário ou prova de etapa obsoleta devolve `ROUTING_STALE`. Preservar prioridade do contador e os diagnósticos dos demais vetos. |
| AC14.7-R2.7 · Exclusividade | Colisão de ID, correlação ou chave de execução em qualquer ponto do run invalida o terminal que fundamenta correção, inclusive quando ele é usado por uma cobrança em `validCharges`. |

Manter a matriz AC13, o legado, o esquema C, os limites de T14 e a guarda da CLI. [Contrato](contracts/interface-contract.md#v090-ac14-7-contrato) · [Ameaças](plan.md#v090-ac14-7-threat-model) · [Provas](tasks.md#v090-ac14-7-r2-provas)

<a id="v090-t14-admissibilidade"></a>

#### T14 · Admissibilidade de entrada e identidade global sobre `c18ae49`

Consumidores internos podem consultar a árvore antes de reconhecer a reserva, confundir obsolescência de prova com decisão de revisão ou aceitar uma identidade ocupada por job sem `routingKey`. Após o teto de `v090-e-contexto`, a coordenação, por delegação, ratificou este delta e o modelo de ameaças. Como coordenador, quero distinguir etapa reservada, prova obsoleta e parecer bloqueante para preservar a tentativa correta e retomar somente sob autorização vigente.

| Critério | Cenário e resultado observável |
| --- | --- |
| AC14.8.1 · Admissibilidade | Nas oito etapas, com entrada comum válida e ausência assentada, retornar `ROUTING_STAGE_RESERVED` antes de consultar inventário ou revisão viva. Inclui SDD com ambiente e contexto válidos e árvore divergente. Pela retomada explícita `retryAbsent`, conservar sequência, vínculo e cobrança autorizados e derivar a revisão viva. Se a árvore divergir da revisão autorizada, retornar `ROUTING_STALE`. Com a revisão restabelecida e as demais guardas satisfeitas, permitir a sucessão prevista em T14. |
| AC14.8.2 · Prova de parecer | Com inventário intacto, na validação roteada comum e por `retryAbsent`, a prova de identidade AC13 de um parecer concluído efetivamente consumido, em qualquer eixo, pode estar ausente, refutada ou inutilizada por conflito terminal definitivo. Em cada caso, retornar `ROUTING_STALE` sanitizado. Isso vale para o parecer final e para o parecer por falta de acesso que autorizou a única releitura legal, mesmo se o conflito marcar `valid: false`. Parecer ausente, resposta incompleta, vínculo ou histórico estruturalmente inválido, decisão bloqueante, limite de rodada e protocolo inválido preservam seus diagnósticos próprios. |
| AC14.8.3 · Identidade global | Em toda leitura histórica roteada, o prefixo do checkpoint seleciona os jobs e contabiliza as cobranças. Para cada job consumido como prova AC13, a exclusividade de `assignmentId`, `correlation` e da tupla válida `(adapter, authority, executionId)` é conferida na mesma lista integral de jobs do checkpoint, excluindo apenas o próprio registro. A regra cobre cadeia, `validCharges` de outra etapa e origem da revisão em `stageRevision`. |

Na rodada 2/2, a coordenação aceitou três causas dos cinco P1 na revisão de `0bc06d6` e ratificou os refinamentos de AC14.8.2–3 acima. Como coordenador, quero distinguir a perda da prova de um parecer consumido de uma falha no retorno, e reconstruir a origem da revisão sem aceitar identidade duplicada, para preservar o histórico e autorizar somente sucessão comprovada.

**História funcional de AC14.8.3.** Como coordenador, quero reler uma ausência ou reconstruir a revisão autorizada de uma etapa anterior com a mesma garantia de identidade, para preservar a reserva quando outro job ocupar um dos vínculos da prova.

Sobre `ba4f7fe`, após o teto de `v090-e-consumo`, a coordenação ratificou por delegação este complemento de AC14.8.3 e sua aplicação a AC14.7-R2.7. Os dois pareceres convergiram na mesma causa: o prefixo limitava a exclusividade da atribuição e da correlação, enquanto a tupla nativa já usava a lista integral. A decisão da rodada 2/2 sobre a tupla permanece incorporada ao critério.

- Na leitura da ausência de GREEN que consome uma cobrança por correção de RED, duplicar no sufixo apenas o `assignmentId` ou apenas a `correlation` do terminal RED torna a cobrança inelegível.
- Na derivação da revisão com prova de etapa anterior aprovada, sem reentrada nem cobrança, um job posterior sem `routingKey` torna a prova inelegível ao duplicar qualquer um dos três vínculos, mesmo quando os demais são distintos.
- Com prova exclusiva e demais guardas satisfeitas, a leitura resolve a revisão e a ausência originais. Dados futuros alheios à prova ficam fora da seleção e da contagem. IDs nativos que diferem em caixa ou pertencem a autoridades distintas continuam distintos quando os demais vínculos são exclusivos.

A recusa preserva checkpoint, geração, reserva e histórico, com zero gravação, consulta ao adaptador ou envio. Aplicam-se os diagnósticos existentes. A fatia se limita a AC14.8.3 e ao efeito sobre R2.7. [Contrato](contracts/interface-contract.md#v090-t14-admissibilidade-contrato) · [Fronteira](plan.md#v090-t14-consumo-threat-model) · [Provas](tasks.md#v090-t14-consumo-provas)

As recusas desta rodada preservam checkpoint, reserva e histórico, com zero gravação, consulta de adaptador ou envio. Valem o protocolo AC11–14, o agregador, a rota legada e a guarda da CLI. A prova focal tem meta de 20 s isolada e exige execução sem skips. [Contrato](contracts/interface-contract.md#v090-t14-admissibilidade-contrato) · [Ameaças e migração](plan.md#v090-t14-admissibilidade-threat-model) · [Provas](tasks.md#v090-t14-admissibilidade-provas)


<a id="v090-t15"></a>

#### Fase E2b · T15 · Operação roteada e progresso confirmado

**História funcional.** Como operador de um run local roteado, quero usar a CLI para avançar pelas atribuições oficiais, retomar a revisão dupla após uma interrupção e observar progresso confirmado, para concluir a entrega sem duplicar envios nem expor o conteúdo privado. Na rodada 2, o operador precisa receber os dois eixos na mesma leitura final da candidata e distinguir reserva incerta de resultado terminal inválido antes de retomar. A regressão de inicialização de D também impede o diagnóstico independente. A coordenação ratificou o fechamento de AC11 e AC15, o escopo local e a fronteira de ameaças na demanda confirmada `draft`. Após o teto de R2 em `v090-e-projecao`, os dois revisores apontaram o mesmo P1. Uma edição persistente na candidata pode passar despercebida durante a confirmação final do checkpoint. A coordenação ratificou o replanejamento restrito a AC11.3. Como operador, quero que os dois eixos e a candidata correspondam ao mesmo ponto de observação para interpretar o retorno e reconciliar os envios com segurança. As provas, a implementação e a aprovação de G-E pertencem a etapas posteriores. [Plano e ameaças](plan.md#v090-t15-threat-model) · [Contrato](contracts/interface-contract.md#v090-t15-contrato) · [Provas](tasks.md#v090-t15-provas) · [Uso](docs/cli.md#operacao-roteada)

| Critério | Aceite |
| --- | --- |
| **AC11.2 · Entradas oficiais** | A CLI encaminha preparação, mudança, coleta, revisão, validação e `retry-absent` às operações existentes. Sem host e classe válidos e autorizados pelo ambiente do operador, retorna `ROUTING_DISPATCH_BLOCKED` antes de carregar o adaptador, inclusive em checkpoints anteriores e em coleta terminal. Contexto sintaticamente válido que diverge do vínculo conhecido é recusado pela guarda própria. Com contexto válido, coleta usa a reconciliação AC13 da intenção original, inclusive em terminal. Atos locais, `begin`, diagnóstico D, estado privado e entradas legadas preservam seu percurso. |
| **AC11.3 · Revisão dupla recuperável** | `review both` tenta `technical` e depois `requirements` para a mesma candidata, permitindo que os leitores executem em paralelo. Cada eixo parte da geração vigente. Conferir `integratedRevision` contra o inventário real após cada tentativa, inclusive a última, e, na barreira final comum, antes e depois de `confirmRouting` bem sucedido, contra a mesma candidata fixada e seu inventário real. O ponto protegido é a confirmação bem sucedida da geração pelo store. Classificar ambos os eixos no mesmo snapshot final confirmado, inclusive se o primeiro for refutado durante o segundo. Divergência interrompe novas reservas e retorna saída 1 com `ROUTING_STALE`. Preservar efeitos, erros de tentativa, correlações e vínculo de `submitted`. Saída parcial ou inconclusiva é 1, sem envio extra. Repetir só pode iniciar o eixo sem intenção. Distinguir submissão confirmada, envio anterior, pendência sem intenção, reserva incerta, ausência e terminal. Ausência só admite retomada explícita. A validação exige os dois pareceres válidos da mesma revisão e independência comprovada. A promoção exige a validação consolidada. Aplicam-se os limites, papel, fallback e guardas vigentes. |
| **AC15.1 · Saídas públicas mínimas** | A CLI projeta operações e resumo roteado usando listas permitidas. Resumo e painel usam a classificação da origem oficial. Com origem comprovada, `intent` e `unknown` com reserva são `uncertain` mesmo com prova invalidada. Terminal com conflito definitivo AC13 é `invalid`, inclusive em `collect`, resumo e painel, com prova ausente ou invalidada. A classificação distingue estado do job, ausência comprovada e sucesso da operação. O resumo deriva de uma geração confirmada e a leitura não publica evento. `summary PASTA RUN` com argumento excedente retorna `ROUTING_REQUEST_INVALID`, sem reproduzir o argumento nem chamar o adaptador. O protocolo público omite dados externos ou do operador, caminhos, conteúdo de jobs, mensagens livres e provas privadas. Erros públicos são constantes próprias conhecidas. `status` privado e `summary(state)` continuam disponíveis aos seus consumidores atuais. |
| **AC15.2 · Publicação opcional** | Com destino injetado, o núcleo só oferece transições após persistência e confirmação da geração. Quando o integrador configura o run antes de `begin`, a primeira gravação roteada é de `begin` e gera uma única oferta `opened` após essas duas barreiras. A mesma execução, transição e revisão da projeção produzem a mesma chave, inclusive depois de reiniciar com o mesmo escopo. Destino com upsert idempotente mantém uma única entrada por chave. Resposta idêntica ou releitura não cria transição adicional. Falha do destino, síncrona ou assíncrona, e sua indisponibilidade preservam retorno, decisão, checkpoint, contagem e envios. A operação funciona sem destino, fila, rede ou serviço obrigatório. |
| **AC07–10 · Regressão de D (histórico de T15)** | A rodada anterior exercitou importações independentes com a dependência de verificação de versão então vigente. A R2 exige importação independente após a retirada desse caminho e preserva as regras de escolha e diagnóstico compatíveis. |

**Cenários.** Se o primeiro parecer terminal for refutado enquanto o segundo eixo é tentado, a visão final reflete a refutação e sai com 1. Se o inventário divergir só durante a última tentativa, a conferência final devolve `ROUTING_STALE` e preserva ambos os efeitos já gravados. Se o segundo eixo falhar antes da reserva, a repetição de `both` pode iniciar apenas esse eixo. Se falhar após a reserva, preserve ambos os registros e colete a tentativa incerta pelo ID original. Se assentar ausência, use a retomada explícita pelo último ID elegível. Uma revisão divergente entre os eixos bloqueia a nova reserva. Uma resposta terminal repetida passa por AC13 e conserva a projeção quando o fato confirmado for igual. Se um destino falhar durante a promoção válida, a entrega local conserva o mesmo resultado.

**Integração final R2 · AC11–15 e regressão AC07–10.** Como operador, quero obter a mesma escolha em simulação e despacho sob os mesmos fatos, avançar pelas oito atribuições com recibo obrigatório e retomar a tentativa original sem novo envio após perda de resposta. Listas exaustivas que excluem todos os modos configurados impedem envio. Se a escolha original se tornar indisponível e houver outro alvo elegível, a retomada devolve `ROUTING_STALE`. Revogação material do cadastro devolve `ROUTING_LIVE_VETO`. AC11.3 e AC15 mantêm revisão parcial e progresso idempotente.

**AC14.7 item 7 · Releituras.** Como operador, quero conservar o erro de origem e saber que o checkpoint está inválido se a última releitura ou `confirmRouting` falhar com erro autenticado, tanto em operação simples quanto em `review both`. Sem erro anterior no campo aplicável, informar `ROUTING_CHECKPOINT_INVALID` em `error`. Com os campos aplicáveis ocupados, preservar os erros anteriores e emitir o código uma vez por `diagnostic` no stderr, exceto se o código já estiver em `error`. Conservar `ROUTING_STALE` quando devido. Se ambos os códigos só couberem no stderr, emitir uma linha por código, primeiro `ROUTING_STALE`, depois `ROUTING_CHECKPOINT_INVALID`. A operação retorna saída 1 e estado `unconfirmed` nos resultados aplicáveis, preserva os efeitos anteriores e encerra sem envio adicional, mensagem livre ou novo campo JSON. Falha genérica ou imitativa mantém a classificação vigente. [Contrato vigente](contracts/interface-contract.md#v090-ac14-7-contrato) · [Ameaças e recuperação](plan.md#v090-e-coleta-r2-threat-model)

**Retirada física · AC07–10.** Os dois módulos da prova experimental saem do disco e do manifesto quando cessar o último uso. A distribuição mínima usa o cadastro fictício no esquema R2. Preservar `options` da 0.8.x, provas de execução, gerações e versões dos envelopes.

**Cenários do replanejamento de AC11.3.** Com ambos os eixos ativos, se um arquivo inventariado sofrer edição persistente dentro da confirmação final e a geração permanecer igual, a conferência posterior deve produzir saída 1 e `ROUTING_STALE`, preservando os dois envios. Se a confirmação falhar, aplicar o erro e os estados previstos em R2, com saída 1. Com a candidata estável e os dois envios ativos válidos, a confirmação permite saída 0. Se só a geração avançar após a confirmação bem sucedida, a resposta continua referida à geração confirmada.

**Limites.** Entrega local com adaptador oficial fixo e escopo congelado. Sem destino ou provedor escolhidos via CLI, despacho remoto novo, painel obrigatório ou extensão das autorizações de Ship/F6. A consistência da visão dupla vale no ponto da confirmação bem sucedida. A segunda conferência protege esse ponto anterior. Aplicar validação otimista, sem lock global nem confirmação recursiva. A garantia exclui gerações que avancem após o ponto, alterações posteriores e edições transitórias desfeitas entre observações. Escrita externa arbitrária pode impedir uma visão atômica entre arquivos. A prova focal R2 tem meta inferior a 20 s em execução isolada. Os critérios de E anteriores continuam cumulativos.

<a id="v090-t16"></a>

#### Fase F · T16 · Exemplos de distribuição e abertura local

A coordenação aprovou E em `8a2dfa4` e ratificou as decisões e fronteiras de T16 sobre a base de desenvolvimento 0.8.1. Como operador, quero conferir o conteúdo da distribuição e abrir uma demanda fictícia de rota curta em um alvo descartável. Assim posso inspecionar o alinhamento e o estado local mesmo sem o módulo Paseo.

| Critério | Aceite |
| --- | --- |
| **AC16.1** | O manifesto inclui explicitamente os três novos JSON UTF-8 estritos definidos no [contrato](contracts/interface-contract.md#v090-t16-contrato), além do exemplo legado, da política e dos módulos já distribuídos. Nenhum destino real, credencial, dado pessoal real ou prova de modo é incluído nos exemplos. |
| **AC16.2** | Em distribuição de prova sem o módulo Paseo e sem rede, o plano opt-in abre com alinhamento `READY` e rota `short`. `status` lê o checkpoint roteado, `summary` fornece a visão mínima e `balance` aceita observação sintética separada. O plano legado conserva papel, critério, escopos, `options` e formato de saída legado. |
| **AC16.3** | Perfil descartável e alvo separado. Cadastro ausente, inseguro ou inválido e plano que combina `routing` com `options` são recusados conforme o contrato antes de gravar o run. A consulta v1 para RED é válida para a política fictícia. O ensaio F usa o cadastro fictício ajustado em E ao esquema R2. A consulta permanece hipotética e o envio depende das guardas e do contexto autorizados. |
| **AC16.4** | Prova focal local em menos de 20 s, sem daemon ou rede, com diagnóstico sanitizado, sem chamada ao adaptador e sem tocar no perfil real. A abertura só grava estado no alvo de prova. |

T16 entrega exemplos e prova local. Runtime, instalador, dependências, versão, agentes e políticas ficam fora do corte. T17 cobre AC17, orientação completa e matriz. A condição histórica de G-F continua exigindo ensaio de distribuição, atualização e retorno isolados em Windows e Ubuntu pela coordenação. [Plano](plan.md#v090-t16-threat-model) · [Provas](tasks.md#v090-t16-provas) · [Guia](README.md#ensaio-roteado)

<a id="v090-t17"></a>

#### Fase F · T17 · Orientação para o operador

Como operador, quero usar os exemplos distribuídos para distinguir uma escolha hipotética de um envio autorizado e atualizar ou voltar à versão anterior preservando meus registros e personalizações.

- **AC17.1** Os exemplos mantêm demanda, papel e escopos. O legado usa `options` e o opt-in usa `routing: {}` com cadastro privado válido. Os guias em português e inglês apresentam os formatos e a estratégia padrão. Os roteiros vigentes da CLI, arquitetura e instalação dispensam arquivo de prova de modo.
- **AC17.2** A CLI e o resumo em inglês identificam `modeVerification: "unverified"` e apontam para o cadastro e o contrato vigentes. Com catálogo de títulos, o destino autorizado pode ser escolhido sem inferir ID. Um modo alternativo autorizado fica sem confirmação quando só há títulos e o ID padrão é outro. Uma lista exaustiva válida que exclua o modo produz `MODE_INCOMPATIBLE` para o destino. Essas simulações não alteram checkpoint, reservam ou enviam. Envio depende das guardas vigentes e de workspace existente. Resposta perdida mantém a reserva até prova conclusiva da mesma tentativa.
- **AC17.3** Os links vigentes resolvem no repositório e no pacote. A versão da CLI extraída coincide com os manifestos. Instalação, atualização e retorno em Windows e Ubuntu preservam histórico, personalizações e acesso ao legado. Registros experimentais recusados são reconciliados no ambiente e distribuição de origem, sem conversão implícita.

F reusa as provas de T16 aprovadas na integração E. As provas focais usam os arquivos reais do manifesto e catálogo sintético, sem rede. Para uso da candidata prevalece o contrato vigente. As seções das fases anteriores registram a evolução. [Plano](plan.md#v090-t17-plano) · [Provas](tasks.md#v090-t17-provas) · [Contrato](contracts/interface-contract.md#v090-t17-contrato)

### Replanejamento de C após v090-c-fix

Na base `aa2cc6d`, G-C ficou bloqueado e a candidata de C não foi promovida. A coordenação ratificou os quatro fechamentos abaixo e autorizou um novo ciclo SDD/TDD local, vinculado ao bloqueio e com teto de duas rodadas. A correção cobre apenas AC05–06. [Provas e predecessores](tasks.md#v090-provas-c-fix) · [Contrato](contracts/interface-contract.md#v090-captura-plano)

| Critério | Resultado observável |
| --- | --- |
| **AC05.1** | Classificar e consumir uma única captura do plano. No máximo de 1 MiB, manter os bytes em memória limitada. Acima dele, capturar em blocos pequenos em área temporária privada do operador fora do alvo. Opt-in acima do limite falha antes de materializar o plano, inclusive com chave tardia ou escapada. Legado grande segue compatível a partir da captura estável. Alteração detectada nos metadados da origem ou falha de captura impede a abertura. Limpar o temporário também na falha tratável, sem expor conteúdo ou caminho. |
| **AC05.2** | A coordenação ratificou em `v090-c-captura` que o mesmo par `[question, answer]` é duplicata semântica em qualquer ordem das chaves e que respostas diferentes para a mesma pergunta são conflito pela regra vigente de alinhamento. Ambos falham com `ROUTING_PLAN_INVALID` antes dos efeitos da abertura. Perguntas diferentes continuam válidas, inclusive com a mesma resposta. |
| **AC05.3** | Usar a validação portátil de `runId` no plano opt-in. IDs reservados como `CON` falham com `ROUTING_PLAN_INVALID` antes de consultar a política ou acessar runs. Preservar a precedência de `INVALID_ADAPTER`. |
| **AC06.1** | Classe de qualidade 1, 2 ou 3 é um filtro válido mesmo sem destino correspondente. Uma preferência sem candidato registra `incompatible` e a próxima origem participa. Com política viável, uma exigência dessa classe falha com `ROUTING_EXACT_UNSATISFIED`. Referência a identidade inexistente continua `ROUTING_REFERENCE_INVALID`. |
| **AC05.4** | Com plano acima de 1 MiB e isolamento inconclusivo, inclusive `EACCES` ou `ELOOP` na consulta ao alvo, classificar a mesma entrada por blocos, em memória limitada e apenas para diagnóstico. Impedir auxiliar, materialização integral, acesso à política, estado, base e despacho. Preservar as guardas da captura e a abertura de legado válido com alvo resolvível. A precedência vigente para ambos os percursos é AC05.5. [Contrato](contracts/interface-contract.md#v090-captura-plano) |

### Replanejamento de C após v090-c-precedencia

G-C ficou bloqueado em `62fc23f`, após duas rodadas. O responsável ratificou preservar `INVALID_ADAPTER` quando identificável mesmo com outros erros no plano, e delegou os replanejamentos técnicos seguintes à coordenação, mantendo os gates. A coordenação ratificou o diagnóstico abaixo e o modelo de ameaças para um novo ciclo de causa raiz com até duas rodadas, limitado a AC05–06. [Plano e fronteiras](plan.md#v090-threat-model) · [Provas e decisão do responsável](tasks.md#v090-provas-c-multierro)

**AC05.5 · Diagnóstico com falhas simultâneas.** Como operador, ao abrir um run local, quero receber um único diagnóstico determinístico antes de qualquer efeito de abertura, para corrigir a entrada na ordem certa. Captura insegura, UTF-8 ou sintaxe JSON inválidos e classificação inconclusiva retornam `Plano inválido.`. Em objeto JSON bem formado e classificável, o último `adapter` próprio da raiz, quando presente e diferente da string decodificada `paseo`, produz `INVALID_ADAPTER` mesmo junto de erro de estrutura opt-in, duplicata, profundidade, tamanho, ID ou resolução do alvo. Escapes, posição tardia e ordem dos membros não alteram essa regra, salvo a ordem das ocorrências do próprio adaptador. Membros aninhados e texto em strings não selecionam rota nem adaptador. Com adaptador válido ou ausente, continuam as recusas vigentes e a compatibilidade legada. No percurso excepcional, um plano legado acima de 1 MiB sem `routing` próprio, com vírgula final ou com valor de `adapter` ausente, retorna somente `Plano inválido.` seguido de quebra de linha em stderr, com saída 1, stdout vazio e efeitos nulos. A matriz fixa os aceites e controles. [Precedência e matriz canônicas](contracts/interface-contract.md#v090-precedencia-plano)

### Cenários e limites

- **Legado e ausência do módulo.** Em cópia temporária sem o módulo Paseo, os cinco comandos locais mantêm suas saídas compatíveis. Um plano sem `adapter` e um checkpoint antigo resolvem para `paseo`; um plano com `"adapter": "paseo"` mantém a seleção explícita no checkpoint. `null`, caminho, comando ou qualquer outro valor presente são recusados mesmo sem o módulo. Uma ação remota sem o módulo falha antes de reservar.
- **Sessão fechada e perda da resposta.** Com `Archived: false` ou `true`, lastro de identidade, histórico verificável e envelope final válido, o adaptador pode observar conclusão. Erro, cancelamento, pendência, ausência de dados ou cauda insuficiente mantêm `unknown`. O núcleo invalida revisão divergente. Após perda de resposta, consultar a mesma correlação e conservar a reserva até a prova suficiente.
- **Abertura e recusa locais.** Com cadastro pessoal válido e `routing: {}`, nasce um run com política congelada e alinhamento local. Cadastro ausente, link, estratégia desconhecida, `options` presente ou formato inválido falham antes de gravar estado. Sem `routing`, o cadastro pode estar ausente e a rota legada segue válida. A 0.8 recusa o run novo roteado.
- **Validação de entrada e retomada (AC05–06, rodada 2).** No legado e no opt-in, o diagnóstico combinado de entrada segue AC05.5. No opt-in, escopos inválidos, inclusive conflitos entre caminhos ausentes, divergência de caixa em prefixos e conflito de tipo, são recusados antes da política e sem antecipar acesso ao estado do run. Alvo que contém o cadastro pessoal canônico é recusado antes da leitura, mesmo quando o homedir está fora do alvo. A candidata recusa checkpoint com JSON ou UTF-8 indecifrável com diagnóstico comum sanitizado, inclusive no legado, e preserva os diagnósticos do v1 identificável.
- **Interseção e precedência.** Com A, B e C registrados, se o plano autoriza A e B e o alvo limita aos provedores A e C, só A permanece após a interseção. Um pedido exato de B falha. Se a interseção já estiver vazia, o erro é de política mesmo com `exact`. Referências inválidas têm prioridade sobre essas falhas. O teto do plano continua valendo. Uma preferência parcial por A descarta a tupla inferior incompatível de B inteira. Uma mudança posterior no cadastro preserva o snapshot do run. Em E1, a mudança também pode vetar um envio conforme AC12.1. [Exemplos e erros](contracts/interface-contract.md#v090-routing-schema)
- **Desempate e seleção.** Uma linha da raiz real continua válida quando o contexto do processo aponta para outra pasta. Duas linhas da mesma raiz só passam com um ID de contexto único daquela raiz. ID duplicado, ausência de correspondência ou raiz duvidosa bloqueia. Pedido exato indisponível bloqueia mesmo com alternativa. Escopo de revisão continua limitado pela atribuição e pelo delta.
- **Revogação e revisão parcial.** Entre reserva e envio, a autorização é revogada. O envio fica bloqueado e os registros anteriores permanecem íntegros. Receber novamente o mesmo parecer válido de um eixo mantém o trabalho pendente até a prova independente do eixo faltante na revisão correta.
- **Fora do corte.** Segundo adaptador real, criação de funcionalidade de backlog, otimização adaptativa e escalada automática. Trabalho de C–G não entra na implementação de B.

**Requisitos não funcionais.** Falhar de forma segura em caso de prova insuficiente. Manter integridade de revisão, checkpoints e limites existentes, inclusive após interrupção e concorrência. Minimizar dados enviados e expostos em diagnóstico. Em C, limitar cada arquivo de entrada v1 a 1 MiB, a 32 níveis de objetos ou arrays e a 512 itens por coleção, com até 32 saltos de alias. Esses limites se aplicam ao opt-in. Identificar a chave `routing` na raiz de forma incremental, com memória limitada antes de materializar um plano acima do teto, inclusive quando a chave vem no fim ou tem escapes JSON. Usar diagnósticos estáveis sanitizados e prova local em menos de 20 segundos, sem rede ou daemon. A partir de D, manter catálogo e simulações proporcionais, sem chamadas duplicadas por decisão e sem exigir Paseo para consultas locais da fase B. Vínculos, critérios e provas devem permitir auditoria sem expor credenciais, prompts ou transcrições. [Modelo de ameaças](plan.md#v090-threat-model)

<a id="guias-permanentes"></a>

## Guias de uso permanentes

**História funcional.** Como operador, quero abrir o README no meu idioma, instalar a Fábrica, rodar a demonstração offline e iniciar a primeira demanda por um roteiro que descreva somente a distribuição que uso. Não quero seguir instruções de uma candidata, de uma fase interna ou de uma versão obsoleta. Quero achar histórico, migração, contrato e operação em destinos previsíveis e continuar usando os links que já guardei. [Plano](plan.md#guias-permanentes-plano) · [Contrato](contracts/interface-contract.md#guias-permanentes-contrato) · [Provas](tasks.md#guias-permanentes-provas) · [Guia de operação](docs/execucao.md)

Os IDs AC09–AC11 e T01–T05 desta seção pertencem aos guias. Não se confundem com os de mesmo número da [matriz da fronteira de execução](#v090).

| Critério | Resultado verificável |
| --- | --- |
| **AC09 · Uso atual** | `README.md` e `README.en.md` apresentam o uso atual na mesma ordem: instalar, rodar a demonstração offline, iniciar a primeira demanda, rotear, supervisionar e recuperar. Os dois levam à mesma primeira experiência, o comando relativo `node examples/demo.mjs`, executado na raiz da distribuição com o Node no `PATH`, com o mesmo resultado observável. Nenhum roteiro ativo manda seguir uma candidata, uma fase interna ou uma distribuição obsoleta. A versão aparece só quando muda a ação do leitor, como escolher a distribuição compatível para retomar um trabalho, e vem do manifesto. |
| **AC10 · Destinos e compatibilidade** | Histórico, migração, contrato e operação têm cada um um destino, conforme o [mapa de destinos](contracts/interface-contract.md#guias-permanentes-destinos). As 16 âncoras de atalho continuam acessíveis. As 28 referências internas a elas apontam ao destino canônico, e cada ID antigo continua resolvendo. Todo link local resolve no repositório e no conteúdo distribuído. As âncoras canônicas novas, citadas pelos cinco documentos do SDD, são entregues junto com os guias, e a resolução desses links é conferida a partir dessa entrega. |
| **AC11 · Prova e leitura** | Testes automatizados conferem comandos, exemplos, links, âncoras e marcadores dos guias reais e falham por comportamento observável, não pela grafia de um título. A revisão humana confirma, nos dois idiomas, como iniciar, simular, interpretar um bloqueio, retomar e aprovar uma issue, para as ações que a distribuição oferece. Notas de compatibilidade continuam permitidas. |

**Cenários.**

- **Primeira experiência.** Na raiz da distribuição, com o Node no `PATH`, sem rede, conta ou provedor, `node examples/demo.mjs` mostra `demo-1`, `READY`, `short`, `PENDING`, zero trabalhos e `Preparar RED`. Os dois READMEs descrevem esse resultado e indicam o passo seguinte. Em automação, a mesma demonstração roda por caminhos absolutos para o Node e para o script, a partir de qualquer diretório de trabalho e com o `PATH` vazio, com o mesmo resultado.
- **Link guardado.** Um link para um ID antigo, como `README.md#v090-d-uso`, abre o README perto de um atalho visível para a seção canônica. Links internos dos documentos usam o destino canônico.
- **Distribuição anterior.** Quem usa o plano legado com `options` encontra uma nota de compatibilidade e o link do guia legado. Não encontra um roteiro de transição.
- **Falha.** Link sem destino, âncora ausente, comando inexistente, exemplo que não executa ou instrução de transição em trecho de uso atual reprovam a prova.

**Limites.** Entrega documental. Não mudar CLI, instalador, esquemas, política de roteamento, custos, dados, perfil, versão nem o aplicativo Paseo. A versão muda só pelo processo de release. Um guia descreve apenas o comportamento da distribuição que o contém. Funções ainda não distribuídas, como a escolha por atribuição e a publicação das recomendações da retrospectiva, não aparecem como instrução. A escolha por atribuição passa a ser descrita na distribuição que a entrega, conforme a [preferência por atribuição](#preferencia-por-atribuicao). A ação de aprovar uma issue, em AC11, passa a ser conferida quando a distribuição oferecer a publicação. Preservar marca, imagens com texto alternativo, atalhos de idioma e UTF-8 sem BOM.

**Requisitos não funcionais.** Prova offline com `node:test`, sem rede, credenciais ou política privada. Invocada por caminhos absolutos para o Node e para o script, a demonstração roda de qualquer diretório, inclusive com o `PATH` vazio, grava só em área temporária e deixa o diretório de trabalho como estava. Exemplos e guias usam dados fictícios. Links externos são URLs explícitas e valem só para arquivos fora do pacote. [Modelo de risco](plan.md#guias-permanentes-ameacas)

<a id="preferencia-por-atribuicao"></a>

## Preferência por atribuição

**História funcional.** Como operador, quero indicar no meu cadastro pessoal um destino preferido para uma atribuição específica, como Opus apenas na revisão de requisitos, sem deslocar arquitetura, revisão técnica ou as demais etapas, e trocar livremente as outras chaves. Se o preferido não for elegível, quero que voltem a valer as preferências que já existiam e a classificação `balanced`, sempre dentro do que autorizei. Quero simular antes de enviar, ver qual preferência prevaleceu e retomar ou voltar à distribuição anterior sem perder o histórico. [Plano](plan.md#preferencia-por-atribuicao-plano) · [Contrato](contracts/interface-contract.md#preferencia-por-atribuicao-contrato) · [Provas](tasks.md#preferencia-por-atribuicao-provas) · [Guia](README.md#preferencia-por-atribuicao) · [Ameaças](plan.md#preferencia-por-atribuicao-ameacas)

Os IDs AC01–AC08, AC12, AC13 e T06–T11 desta seção pertencem à preferência por atribuição. Não se confundem com os de mesmo número da [matriz da fronteira de execução](#v090) nem dos [guias permanentes](#guias-permanentes). Esta seção rege o mapa por atribuição. As seções anteriores que descrevem quatro origens e o snapshot `version: 1` continuam exatas para runs abertos sem o mapa.

**Problema.** A escolha de uma etapa só pode ser influenciada hoje pela ordem dos destinos ou por preferências gerais. Arquitetura e as duas revisões compartilham a classificação por qualidade, por isso trocar a ordem dos destinos de classe 3 desloca as três juntas. Uma regra exclusiva do planejador não cobriria a CLI usada diretamente.

| Critério | Resultado verificável |
| --- | --- |
| **AC01 · Sem mapa, nada muda** | Um cadastro sem `preferByAssignment` conserva o fluxo e as saídas atuais: snapshot `version: 1` com quatro origens, mesma serialização canônica e digest, mesmas decisões, recibos e diagnóstico v1. Planos com `options` continuam abrindo sem exigir cadastro. Registros antigos não são regravados. |
| **AC02 · Mudança isolada** | Um mapa só com `review-requirements` muda apenas essa escolha. `requirements`, `architecture`, `review-technical` e as demais chaves permanecem iguais para a mesma oferta. `RED` e `GREEN` podem divergir entre si, cada um pela sua chave. |
| **AC03 · Precedência** | A cadeia é demanda, mapa pessoal na chave solicitada, preferência pessoal da raiz canônica, preferência pessoal global e padrão distribuído, seguida de `balanced` sobre o grupo restante. As oito escolhas do cenário normal e as oito do alto risco obedecem aos cenários abaixo, inclusive em conflito com a demanda e com a raiz. O diagnóstico mostra o resultado de cada origem. |
| **AC04 · Forma recusada na abertura** | Campo fora da raiz do cadastro pessoal, inclusive em objeto aninhado do plano legado, chave fora das oito ou com outra caixa, duplicata inclusive escapada, mapa vazio, mais de oito membros, valor que não seja string com ID ou alias e alias cíclico falham em `begin` com o código da origem. Referência inexistente falha com `ROUTING_REFERENCE_INVALID`. Todas as entradas do mapa são validadas, mesmo as que o run não usará. Nenhum checkpoint, consulta ao catálogo ou envio decorre da falha. |
| **AC05 · Alternativa** | Preferido conhecido e inelegível cede lugar ao restante da cadeia, sem nova coleta. Falha isolada de provedor ou modelo descarta só os candidatos atingidos. Falha global ao obter provedores gera `ROUTING_CATALOG_FAILED`. Sem elegível, `ROUTING_NO_ELIGIBLE` ou, com `exact`, `ROUTING_EXACT_UNSATISFIED`. `exact` nunca é relaxado. |
| **AC06 · Sem ampliação de autorização** | Nenhuma preferência amplia destinos, provedores, dados, custo, piso, teto, capacidade, limite ou concorrência, nem altera o inventário ou atravessa autoridade, raiz e workspace fixados. Uma redução material posterior no cadastro continua vetando o envio com `ROUTING_LIVE_VETO`, mesmo que outro destino pudesse atender. |
| **AC07 · Paridade** | Para o mesmo snapshot, chave, classe de dados, risco e oferta, simulação, explicação e despacho escolhem o mesmo destino pelo mesmo motivo, por uma única função pura. A simulação mantém `observed: null`, não grava nem envia, e a alternativa não exige consulta adicional ao catálogo. |
| **AC08 · Persistência e recuperação** | Somente com mapa válido o snapshot passa a `version: 2` e congela o mapa normalizado sob o digest. Decisão e recibo v2 registram as cinco origens. Reinício, edição posterior do cadastro, corrupção, mapa em snapshot v1, v2 sem mapa, origem trocada e decisão incompatível têm resultado determinístico, inclusive com o digest recomputado. Tentativa incerta preserva reserva e correlação, sem novo envio automático. |
| **AC12 · Coexistência e retorno** | Instalação, atualização, coexistência com a distribuição anterior e retorno são comprovados em Windows e Ubuntu, preservando personalizações, histórico e formatos originais. A distribuição anterior recusa o cadastro com o campo e o snapshot v2. Nenhum dado v2 é rebaixado para v1. |
| **AC13 · Entrega rastreável** | Cada etapa registra revisão, hashes, controles de qualidade, segurança e decisão de prontidão. O PR de versão exige aprovação humana separada, fora desta entrega. |

**Cenários de referência.** Hipóteses: cadastro pessoal na ordem Sonnet 5.5, Sol, Astra, Opus 5.5, Luna e Haiku. Os quatro primeiros usam esforço alto e classes 2, 2, 3 e 3. Elegibilidade confirmada, sem preços comparáveis, sem outra preferência aplicável e piso 2. Mapa com as oito chaves do [exemplo do contrato](contracts/interface-contract.md#preferencia-por-atribuicao-cadastro). As alternativas resultam da classificação `balanced` e não formam uma segunda lista configurável. Nenhum provedor vem fixado na distribuição.

| Atribuição | Sem mapa | Com mapa, risco normal | Se faltar só o preferido |
| --- | --- | --- | --- |
| `draft` | Sonnet | Sol | Sonnet |
| `requirements` | Sonnet | Sol | Sonnet |
| `architecture` | Astra | Astra | Opus |
| `RED` | Sonnet | Sonnet | Sol |
| `GREEN` | Sonnet | Sonnet | Sol |
| `review-technical` | Astra | Astra | Opus |
| `review-requirements` | Astra | Opus | Astra |
| `validate` | Sonnet | Sonnet | Sol |

- **Alto risco.** Plano com piso 3 e preferência da demanda por Opus, com o mapa ativo. A demanda antecede o mapa. Com o catálogo completo, Opus atende às oito atribuições. Sem Opus na oferta, Astra atende às oito. Sem os dois, a decisão bloqueia com `ROUTING_NO_ELIGIBLE`. O piso 3 vem do plano. Os pisos nativos do produto não mudam.
- **Conflitos.** Para `review-requirements`, com quatro destinos elegíveis, a demanda que prefere Sol vence o mapa que indica Opus. Sem preferência da demanda, Opus vence a raiz que prefere Astra. Se Opus ficar inelegível, a raiz volta a valer. Se a raiz também não se aplicar, valem a preferência global e depois o padrão distribuído. `balanced` classifica o grupo restante. Um seletor da demanda que mantém dois destinos admite refinamento pela chave. Uma escolha obrigatória exige `exact`, pois uma preferência pode ficar sem efeito.
- **Preferência inaplicável.** Um ID existente excluído pelos filtros da abertura, como piso, dados, provedor ou custo, torna a preferência da chave `incompatible`, sem erro e sem copiar dados do destino excluído.
- **Edição posterior.** Editar só o mapa afeta runs abertos depois. Runs já abertos usam o mapa congelado. Uma redução material das autorizações continua vetando o envio ao vivo.
- **Depois da reserva.** A alternativa só vale antes da primeira intenção da chave. Depois dela, falha de início, perda de resposta ou reaparecimento do preferido não liberam nova sessão. `ROUTING_STALE` indica decisão divergente da primeira intenção e `ROUTING_START_UNCONFIRMED` preserva reserva e correlação.
- **Retorno.** Para voltar à distribuição anterior, o operador usa uma cópia do cadastro sem o campo e reconcilia os runs v2 na distribuição que os abriu. Nenhuma conversão é gravada.

**Limites.** Manter as oito atribuições, modos, pisos nativos, custos, política de dados, adaptador, autoridades e lista de modelos. Só o cadastro pessoal aceita o mapa. Plano, arquivo do alvo, `projects`, padrões distribuídos e `options` não aceitam. Ficam fora: mapa por demanda, listas de substitutos, escalonamento por erro de teste, troca de sessão iniciada, segunda coleta para a alternativa, nova versão de entrada, alteração de cadastros instalados, caminhos ignorados, versão do pacote e o aplicativo Paseo. O uso real depende de o operador acrescentar o campo ao próprio cadastro depois das provas de retorno nos dois sistemas.

**Requisitos não funcionais.** Custo adicional limitado às oito chaves e a uma origem extra por decisão. Nenhuma consulta extra ao catálogo: no máximo uma de provedores e uma de modelos por provedor relevante, concorrência do coletor até 4, prazo global de 90 s e de até 30 s por consulta. Provas offline com `node:test`, dublês e fixtures sintéticas em memória, com suíte focal muito abaixo de 25 s por arquivo no Windows. Saídas sem segredo, caminho pessoal, alias ou seletor bruto. Arquivos em UTF-8 sem BOM. [Modelo de ameaças](plan.md#preferencia-por-atribuicao-ameacas)

<a id="recomendacoes-da-retrospectiva"></a>

## Recomendações da retrospectiva no projeto

**História funcional.** Como operador, quero que toda retrospectiva avalie somente o produto da demanda e que, depois de uma análise válida, a coordenação me mostre localmente as propostas prontas. Quero aprovar cada proposta individualmente e, só então, criar uma issue no GitHub do projeto atendido, com a label `factory:retrospective`. Sem destino confirmado ou sem minha aprovação, nada sai da máquina. Um problema no GitHub não altera a entrega, e repetir a operação devolve o mesmo link. [Plano](plan.md#recomendacoes-da-retrospectiva-plano) · [Contrato](contracts/interface-contract.md#recomendacoes-da-retrospectiva-contrato) · [Provas](tasks.md#recomendacoes-da-retrospectiva-provas) · [Guia](README.md#recomendacoes-da-retrospectiva) · [Ameaças](plan.md#recomendacoes-da-retrospectiva-ameacas)

Os IDs AC14–AC23 e T12–T18 desta seção pertencem às recomendações da retrospectiva. Não se confundem com os de mesmo número da [matriz da fronteira de execução](#v090). O AC04 citado nesta seção é o da [preferência por atribuição](#preferencia-por-atribuicao).

**Problema.** O relatório de análise aceita achados de ambiente, instrução e execução e propostas sem destino declarado. Assim, uma sugestão sobre a condução da demanda pode ser confundida com uma melhoria do produto. Não existe caminho para transformar uma proposta aprovada em issue do projeto atendido com consentimento por item, identidade verificada, reserva durável e reconciliação sem duplicação.

| Critério | Resultado verificável |
| --- | --- |
| **AC14 · Preparo após análise válida** | `prepare` monta localmente de 0 a 3 prévias somente quando há triagem completa do dono atual, `required: true`, participação aceita, entrega revalidada e análise completa na mesma revisão com provas atuais. A triagem e a leitura conferem a raiz e o ID do run aberto antes de acessar caminhos do checkpoint. A revalidação confere os gatilhos na ordem canônica e a coerência de `required` com eles e com `opt_out`. Dispensa, opção de não participar, triagem incompleta ou incoerente, análise ausente ou análise salva cuja prova atual não confere não autorizam emissão. `prepare` e `status` não usam rede. |
| **AC15 · Destino do projeto atendido** | O candidato vem do `.git/config` da raiz canônica do run, nunca da instalação da Fábrica, do diretório do terminal ou da conta autenticada. Alfa e Beta com o mesmo título geram chaves e destinos distintos. Na entrega Git, a triagem nova do Ship fixa o vínculo verificado da entrega, com host, nome completo e ID numérico do repositório, e o candidato e a identidade remota precisam coincidir com ele. A triagem e a leitura de uma decisão vinculada exigem igualdade exata com `report.context.environment.deliveryTarget`, definido no planejamento e validado pelo digest do contexto independente. Troca de remoto, mesmo antes do primeiro envio, resulta em `RETRO_TARGET_MISMATCH`, e decisão do Ship sem esse vínculo fica pendente. Sem remoto GitHub, com remotos divergentes, origem incerta junto do candidato, fork, projeto aninhado ou identidade remota diferente da vinculada, nenhuma escrita. São exemplos de origem incerta uma URL do GitHub não reconhecida ou com credencial, aspas ou barras invertidas em qualquer posição da URL de um remoto, inclusive em caminhos locais do Windows, inclusão de configuração e continuação de linha por barra invertida no `.git/config`. |
| **AC16 · Consentimento e canal humano** | `publish` exige canal do operador verificado, consentimento para a leitura e aprovação da prévia exata de um único item. Sem canal, encerra de imediato com `RETRO_OPERATOR_CHANNEL_UNAVAILABLE`, sem aguardar entrada nem acessar a rede. Login do ator com controles, quebra de linha ou formatação de terminal impede a apresentação da prévia e a aprovação. Recusa grava `SKIPPED` sem tentativa futura automática. Alteração material após a aprovação impede o envio. Nenhuma classe de dados de roteamento habilita publicação. |
| **AC17 · Texto mínimo e retenção** | Título, corpo e labels derivam somente de `action`, `success_criterion`, `priority` e de um marcador opaco, sem vínculo por posição com achados. Texto fora da lista positiva ou com indício de segredo, caminho, link, menção ou segurança fica retido com `RETRO_REVIEW_REQUIRED`, sem prévia na saída e sem pedido externo. Indícios de link incluem endereços sem esquema com `www.`, formato de domínio ou IPv4. |
| **AC18 · Label preexistente** | Criar somente se `factory:retrospective` já existir. Sem a label, `LABEL_SETUP_REQUIRED` e zero criação de issue ou label. Se a issue criada vier sem a label, guardar o número, indicar `LABEL_REPAIR_REQUIRED` e reconferir a mesma issue depois do reparo manual. |
| **AC19 · Ocorrência estável** | A chave é a raiz original real do run, como o sistema a resolve, inclusive a caixa no Windows, o ID do run e o ID da proposta. O registro fica fora do alvo e da distribuição, sem contê-los, e a sobreposição bloqueia com `RETRO_STORE_UNTRUSTED` antes de qualquer gravação. Cada operação localiza a ocorrência no registro privado do perfil do operador antes de ler a retrospectiva atual ou resolver um remoto, e esse registro é soberano para publicar. Uma intenção registrada prevalece sobre qualquer prévia nova. Cada avanço exige recibo íntegro. Os estados `PARTIAL` e `CONFIRMED` exigem número e URL correspondentes ao destino congelado. Mudança posterior da árvore, do destino ou da prévia não cria nova chave. `CONFIRMED` devolve o mesmo número e link e `SKIPPED` devolve a recusa, sem rede e sem chamada de criação. |
| **AC20 · Concorrência e incerteza** | Sob concorrência local, uma única decisão por ocorrência, reserva ou recusa, vence, e os demais processos apresentam a decisão registrada, sem recusa tardia falsa. Uma prévia tardia nunca substitui a decisão, e nenhum estado registrado retrocede. Queda, erro parcial ou resposta perdida depois da reserva resultam em `UNKNOWN`, resolvido só por leitura autorizada. `UNKNOWN` e `PARTIAL`, inclusive depois de mudança da árvore ou do remoto local, seguem somente a reconciliação por leitura no destino congelado no registro, com autorização de leitura, sem exigir que a entrega atual ainda seja aprovada, sem nova aprovação, sem aceitar outra origem e sem nova issue. Zero resultados, vários, PR, marcador copiado ou página incompleta mantêm estado e código. Mesmo com número conhecido, a confirmação e a reconciliação exigem o autor, o marcador e o conteúdo aprovados e data de criação a partir de cinco minutos antes da intenção. Nunca há segundo pedido de criação. |
| **AC21 · Entrega intacta** | Links confirmados e pendências aparecem por item. `status` lista as ocorrências reservadas pelo par original de raiz e run mesmo quando a entrega atual não confere, sem nova análise. Revisão, promoção, digest, decisão da entrega, triagem e análise permanecem idênticos antes e depois. Nenhuma recomendação é executada. |
| **AC22 · Dois donos e distribuição** | TDD na entrega local e Ship na entrega Git chegam ao mesmo preparo. As provas usam GitHub simulado, sem credenciais. O pacote distribui os módulos e guias novos, e a coordenação comprova instalação, regressão e retorno em Windows e Ubuntu. |
| **AC23 · Somente o produto** | Toda retrospectiva, antes de qualquer publicação, aceita apenas achados com `category: "product"` e propostas com `target: "product"`, ligados à execução e à revisão por evidência atual. O validador compartilhado do núcleo e a biblioteca portátil recusam as demais categorias, destino ausente ou diferente e o mesmo desvio no preparo local. A pertinência é verificada pelo coordenador responsável. Quando o produto da demanda é a própria Fábrica, uma melhoria verificável de funcionalidade entregue é elegível. Da análise ao registro e à CLI, IDs de proposta excluem controles e formatação Unicode e separadores de linha e parágrafo. Repetir a triagem com a mesma prova e sem análise nova reutiliza a decisão histórica, sem autorizar emissão fora do escopo. Gatilhos, dispensa, opção de não participar e limite de 3 propostas não mudam. |

**Cenários.**

- **Alfa.** Uma melhoria de importação comprovada produz uma prévia. O operador consente a leitura, confere destino e texto, aprova e recebe a issue #42 de Alfa com a label. Repetir `publish` devolve #42 sem chamada de criação. A segunda proposta recusada fica `SKIPPED`. A terceira, com indício de segurança, fica retida.
- **Processo recusado.** Em Alfa, um achado `execution` sobre retrabalho dos agentes, ou uma proposta de reorganizar a equipe declarada com outro destino, inclusive sem achado correspondente, é recusado antes de gravar a análise, sem prévia nem chamada externa.
- **A Fábrica como produto.** Numa demanda que desenvolve a Fábrica, a correção do diagnóstico exibido ao operador é elegível com `product`. A troca do agente que implementou a demanda continua fora do escopo. Os gatilhos da triagem são idênticos nos dois casos.
- **Beta sem GitHub.** A prévia de uma melhoria de Beta fica `PENDING` com `RETRO_TARGET_UNRESOLVED`. Nada é enviado.
- **Sem canal humano.** Em sessão de agente, pipe, CI ou terminal que não atenda às condições do contrato, `publish` sai 1 com `RETRO_OPERATOR_CHANNEL_UNAVAILABLE`, sem rede e sem gravação.
- **Resposta perdida.** A criação ocorre e a resposta se perde. O item fica `UNKNOWN`. Uma nova chamada só lê o repositório reservado, encontra a única issue com o marcador, o autor e o conteúdo esperados e confirma o vínculo. Sem conclusão, continua `UNKNOWN`.
- **Mudança depois da reserva.** Com um item `UNKNOWN` de Alfa, a árvore recebe outra revisão e o remoto local passa a apontar para Beta. `status` ainda lista o item pelo par original. `publish` lê somente o repositório Alfa congelado no registro, com consentimento de leitura, sem reaprovar nem consultar Beta, e confirma #42. Sem correspondência única, o item continua `UNKNOWN`.
- **Ship com Alfa e Beta.** A triagem do Ship de Alfa fixa host, nome e ID do repositório Alfa entregue. Se o remoto local for trocado para Beta antes do primeiro envio, o item fica `PENDING` com `RETRO_TARGET_MISMATCH`, sem consulta a Beta. Uma decisão do Ship gravada sem esse vínculo fica `PENDING` com `RETRO_TARGET_UNRESOLVED`. Runs de Alfa e Beta com a mesma proposta têm chaves e destinos distintos.
- **Histórico.** Uma análise gravada antes desta regra, com categoria antiga, permanece intacta. `prepare` responde `RETRO_SCOPE_INVALID` e nenhum item dela é publicável.

**Limites.** Uma única label obrigatória e preexistente. Três operações e seis estados visíveis. Ficam fora: criação ou edição de labels, comentários, edição, fechamento ou exclusão de issues, deduplicação por tema entre demandas, publicação automática, mapa no plano, novo agente, nova análise, mudança de branch, PR, alteração do fluxo, das credenciais ou da governança de PRs do Ship, salvo a chamada do preparo e a passagem à triagem do alvo que o Ship já comprovou, credenciais na linha de comando, em variável de ambiente ou em arquivo, persistência no alvo, autorização por ambiente, argumento, arquivo de aprovação ou modelo, e exclusão garantida entre máquinas independentes. Uma raiz movida ou recriada em outro caminho sem a coordenação original é outra origem, fica bloqueada, fora da garantia contra repetição, e não autoriza repetir a publicação. O cadastro de modelos nunca escolhe o repositório nem autoriza publicação.

**Requisitos não funcionais.** Somente APIs nativas do Node. Até 10 s por chamada e 20 s de rede acumulada por tentativa interativa, excluindo o tempo humano. `Retry-After` e limites de serviço geram pendência, sem nova tentativa automática. Registro privado fora da árvore do projeto e da distribuição, sem credenciais. Provas focais offline com `node:test`, dublês, relógio controlado, fatos sintéticos do canal do operador e `fetch` dublê no adaptador, injetados só pela API interna, os três arquivos focais juntos muito abaixo de 25 s no Windows. Saídas sanitizadas, sem credencial, caminho pessoal, evidência bruta ou texto retido. Arquivos em UTF-8 sem BOM. [Modelo de ameaças](plan.md#recomendacoes-da-retrospectiva-ameacas)

<a id="v011-spec"></a>

## 0.11.0 · Política pessoal e execução por fatias

**Especificação de destino · [Q136 A, rodada 1/2](#v011-q136-spec) · [Q136 A, rodada 2/2](#v011-q136-r2-spec) · [Q137 A, rodada 1/2](#v011-q137-spec).** [Contrato §19](contracts/interface-contract.md#v011-contract) · [Plano](plan.md#v011-plan) · [Trabalho e provas](tasks.md#v011-tasks)

### Objetivo e limites

Como operador, quero administrar provedores, modelos, esforços, qualidade, dimensionamento, paralelismo e estratégia em um só arquivo. Para cada demanda, quero informar o trabalho e seus limites, prever a decisão, executar as partes independentes e retomar sem perder alterações ou repetir uma entrega. Quero distinguir capacidade disponível, orçamento de intenções e resultado comprovado.

**A Fábrica deverá funcionar sem depender de isolamento ou de permissões especiais de leitura, escrita e execução.** O fluxo local usa conta comum e funciona em pasta sem Git. Só a escolha explícita de worktrees exige Git e árvores reproduzíveis. A entrega é local, com Paseo como adaptador. Modelos concretos pertencem ao operador. A classificação dos dados e a autorização do trabalho continuam explícitas.

Não incluir implantação, publicação, migração automática, configuração por ID, novos provedores embutidos, escolha automática de ambiente, treinamento, telemetria remota, otimização histórica de modelos, estimativa de fatura ou execução entre projetos. As operações opcionais de outras versões mantêm seus próprios contratos.

**História de retomada · Q133 A.** Após `v011-q132-b`, seis falhas reproduzidas em Windows e Linux afetam a leitura da sessão, a correção do lote, o diagnóstico do checkpoint, duas etapas da transferência de propriedade e a recoleta de prova. Como operador, quero retomar a tentativa certa, corrigir apenas a proposta rejeitada e consultar o que uma fatia comprovou mesmo depois que outra alterou legitimamente a mesma fonte. Preciso distinguir esse resultado histórico da autorização de entregar a versão atual.

O responsável autorizou a alternativa A para desenvolvimento local da política 3. A [matriz do §19.9](contracts/interface-contract.md#v011-transitions) especializa a conferência histórica e conserva o §15 nos demais casos. O rascunho requer revisão independente.

**Continuação autorizada pelo responsável · rodada corretiva 2/2.** Após `v011-q133-a`, na revisão `aaa086e0ec91fa23b38db395539f2aa3a6cfb601170241c1227f40f533fbb937`, a promoção aceitou uma cadeia danificada mesmo após recoleta inconclusiva. Como operador, quero que a coleta informe o que a minha chamada conseguiu confirmar e que a entrega confira a história necessária mesmo quando vou direto a `promote`. Quero também recuperar a onda após a correção de B sem perder a prova legítima de A. O recorte abaixo complementa os mesmos critérios da política 3 e preserva a história anterior.

### Requisitos verificáveis

| ID | Comportamento exigido | Aceites |
|---|---|---|
| V11-R01 | Resolver uma política determinística por demanda, com diagnóstico local, compatibilidade e permissões comuns. | 01–04 |
| V11-R02 | Escolher destinos elegíveis conforme perfil, dados, qualidade, esforço e orçamento. Preservar o vínculo após reserva. | 05–07 |
| V11-R03 | Validar o grafo e determinar o trabalho mínimo e os limites sem contagem auxiliar. | 08–10 |
| V11-R04 | Adaptar vagas ao trabalho disponível e usar o histórico real somente para ajustar a capacidade inicial. | 11–13 |
| V11-R05 | Executar propostas em paralelo no modo comum, com verificação e prova individual pelo núcleo. | 14–15 |
| V11-R06 | Coordenar worktrees explícitos com identidades distintas, candidata e entrega local controlada. | 16–18 |
| V11-R07 | Preservar arquivos, recuperar tentativas e impedir sobreposição de integradores. | 19–21 |
| V11-R08 | Exigir prova integrada e independente, manter rastreabilidade e demonstrar operação portátil. | 22–24 |

### Critérios de aceite da 0.11.0

Cada linha é obrigatória. Um resultado bloqueado só satisfaz o cenário que exige a recusa. Exercitar também o caminho de sucesso.

| ID | Cenário | Resultado observável |
|---|---|---|
| V11-AC01 | Validar perfil em Windows e Linux com conta comum, diretório ancestral legítimo redirecionado e projeto sem Git. Variar arquivo ausente, ilegível, trocado na leitura ou dentro do alvo. | O perfil comum funciona sem alterar permissões. Casos inválidos falham antes da abertura, sem buscar a configuração antiga. |
| V11-AC02 | Variar chaves repetidas ou desconhecidas, nulo, alias cíclico, referência inválida em perfil inativo, excesso de bytes, níveis e itens. | Rejeição determinística com campo ou origem segura. O leitor aceita entradas válidas nos limites inclusivos. |
| V11-AC03 | Executar prévia, abrir por CLI e API com as mesmas entradas e histórico. Repetir ID, misturar formatos ou selecionar entrega Git. | Mesma política e digest. Prévia sem escrita ou rede, abertura sem sessão. Uma única abertura aceita. Mistura e entrega incompatível rejeitadas. |
| V11-AC04 | Retomar planos com `options`, políticas 1 e 2 e uma nova política 3. Alterar digest, grafo ou versão. Na política 3, simular falha de leitura ou confirmação após admitir `collect`, inclusive com erro anterior. | Leitores anteriores preservam decisões e recibos compatíveis. Estado inválido ou futuro impede mutação. Nenhuma conversão em lugar. Na coleta admitida, preservar `ROUTING_CHECKPOINT_INVALID` autenticado, `unconfirmed` e saída 1, distinguindo disputa de geração e imitação. |
| V11-AC05 | Simular as oito atribuições em risco baixo com análise e em risco alto, com esforços distintos de mesma classe. Retirar o preferido e depois o único obrigatório. | A rota completa não muda o perfil baixo. Só `balanced` admite alternativa elegível. `fixed` não reduz esforço. As decisões equivalem às do despacho com os mesmos fatos. |
| V11-AC06 | Cruzar dados, teto de custo, unidades, autoridades, restrições locais, seletor exato e catálogo incompatível. | Nenhuma preferência amplia autorização. Recusar incompatibilidade estática antes da abertura e indisponibilidade antes da reserva. |
| V11-AC07 | Editar preferências, faixas, otimização e depois retirar autorização ou reduzir teto efetivo. Repetir tentativa já reservada. | Alterações administrativas não recalculam o histórico. Veto material impede novos envios. Coleta preserva identidade e decisão originais. |
| V11-AC08 | Abrir grafo A e B independentes, C dependente de ambas. Variar ciclos, dependência ausente, critério descoberto, caminhos equivalentes e recurso exclusivo. | C aguarda a integração de A e B. Grafo inválido é recusado. Conflito de recurso serializa mesmo em worktrees. |
| V11-AC09 | Variar N entre 1, 5, 6, 15, 16, 30, 31, 60 e 61 nas faixas de referência. Informar `taskCount`. | Limites 20, 20, 40, 40, 72, 72, 144, 144 e faixa ausente. Campo removido é recusado. N deriva exclusivamente do plano. |
| V11-AC10 | Com 15 fatias completas, aplicar tetos 35 e 36. Com 30 completas, manter limite anterior de 64. Disputar a última margem em dois processos. | Mínimos 36 e 66. Recusar insuficiência sem aumentar limites. Uma única reserva pode vencer e a repetição nunca consome a vaga de uma etapa obrigatória. |
| V11-AC11 | Começar em três vagas, teto oito, fila suficiente, duas ondas limpas, saturação e retomada. Variar modo estático e vaga única na revisão dupla. | Alvos 3, 4 e 2 sem ajuste duplicado. Estático não aprende. Com uma vaga, completar somente o eixo pendente após a coleta. |
| V11-AC12 | Comparar quatro e cinco execuções reais elegíveis, picos sustentados de cinco, base três e teto oito. Repetir com teto três e incluir duplicatas e ensaios. | Inícios 3 e 4. Com teto três, iniciar em 3. Ensaios, vagas ociosas e recoletas não contam como amostras novas. |
| V11-AC13 | Alternar observação, automático e desligado. Injetar saturação, aumento de retrabalho, falha grave e histórico incompleto. | Recomendar sem aplicar na observação. Recuar à base na abertura seguinte quando indicado. Nunca mudar modelo nem reclassificar tentativa iniciada. |
| V11-AC14 | Receber duas propostas válidas em ordem inversa. Alterar conteúdo após manifesto, caminho, base ou produto durante coleta. | Confirmar hashes e concluir em ordem estável. Divergência impede qualquer escrita do lote no produto e qualquer TAP. Para proposta adulterada, inclusive `payload` divergente na coleta ou antes da aplicação, persistir diagnóstico da tentativa e fatia `blocked`, verificáveis após reabertura. Edição externa do produto continua conflito. O retorno do autor sozinho não constitui prova. |
| V11-AC15 | Uma fatia apresenta RED por erro de ferramenta ou GREEN inválido. Outra já tem prova válida. | Diagnóstico ligado à reentrada. Restaurar apenas a fase própria comprovada, conservar o teste aceito e o trabalho independente. RED exige falha de asserção prevista. Após AC14, repetir a retomada e corrigir só a rejeitada por `request`. Revalidar a proposta independente preservada, exigir nova prova e concluir sem duplicar aplicação ou envio. |
| V11-AC16 | Solicitar worktrees sem Git, com base local alterada, dependências ausentes, workspace ambíguo ou caminho trocado. | Nenhuma reserva sobre ambiente inválido. Não mudar implicitamente de modo. Preservar diretórios e trabalho local. |
| V11-AC17 | Integrar duas árvores com arquivos novos e preparar sucessora. Depois introduzir colisão e falha conjunta apesar de provas individuais verdes. | Sucessora enxerga os dois deltas válidos. Falha bloqueia a entrega e preserva versões. Original intacto antes da publicação local autorizada. |
| V11-AC18 | Publicar candidata aprovada com workspace preexistente e árvore com pendência. | Inventário final equivalente ao aprovado. HEAD, branch e índice intactos. Somente recursos temporários próprios reconciliados podem ser encerrados. |
| V11-AC19 | Remover ou corromper uma cópia de base, inclusive sem tarefa literal `slice`. Simular edição de usuário, destino recriado e arquivo novo em conflito. | Bloquear a mutação afetada. Conservar versões divergentes. Ausência de cópia necessária jamais dispensa a verificação. Após transferência de dono, reconferir inclusive identidades das cópias e dos destinos antes de retomar. |
| V11-AC20 | Interromper antes e depois de cada efeito do diário, inclusive com disco cheio, arquivo aberto e recuperação concorrente. | Retomar idempotentemente ou parar com diagnóstico e material recuperável. Nenhuma restauração cega ou promoção parcial. Na aquisição inicial e ao suceder `pending`, simular ENOSPC antes da criação, com zero e com alguns bytes gravados. Interromper também a retirada de `takeover` morto, inclusive após remover o marcador retirado. Com evidência suficiente, retomadas concorrentes dão uma única integração. Dono ambíguo permanece intacto. |
| V11-AC21 | Disputar envio, perder resposta, confirmar ausência e repetir coleta de dois RED em fatias distintas. | Identidades separadas, uma intenção por tentativa, incerteza ocupa vaga, ausência definitiva consome intenção e recoleta não duplica efeito. Antes do primeiro terminal, sessão ativa que deixa de ser localizada ou excede o tempo de consulta passa por CAS a `unknown` com `Cannot verify execution`, projeta `uncertain` e sai com 1. Reconfirmar atividade e depois término com a mesma correlação e reserva. Separar contradição de incerteza e preservar terminal histórico. Conferir também AC04 e a recoleta de AC22. |
| V11-AC22 | Tentar autoaprovação, adulterar teste aprovado, repetir revisão sobre versão obsoleta e alterar base de A com C dependente. | Bloquear aprovação. Revalidar A e C, preservar B comprovadamente independente e invalidar pareceres globais obsoletos. Em cenário distinto, após integrar A e B, a dependente C acrescenta uma exportação na fonte de A e preserva o teste de A. `collect` idêntico do GREEN de A confirma o histórico apenas pela cadeia completa até o inventário atual. Adulteração ou elo ausente deixa a coleta inconclusiva. Conflito terminal tem precedência. Prova obsoleta nunca autoriza promoção. Exercitar `shared` e conferir `worktree`. |
| V11-AC23 | Executar o mesmo grafo com respostas determinísticas nos dois ambientes em Windows e Linux e piloto autorizado com Paseo. | Resultado funcional equivalente, rastreabilidade completa, sem ajuste de ACL ou privilégios. Medir duração, preparação, ocupação, reservas, reentradas, conflitos e recuperação. |
| V11-AC24 | Instalar cópia limpa, usar guia com entradas fictícias e migrar manualmente mantendo trabalhos antigos. Inspecionar saídas e testar retorno. | Exemplos reproduzíveis em distribuição compatível, nenhum segredo nas saídas, perfil anterior preservado, execuções reconciliadas pelo leitor correto. |

**Requisitos não funcionais.** Determinismo para entradas iguais, decisões explicáveis, consulta local sem processos por destino, memória limitada por entradas e propostas, ausência de serviço permanente e de dependência de execução nova no modo comum. Nunca descartar evidência única para cumprir meta de latência. Informar cobertura e resultados do piloto antes de afirmar ganhos. Uma análise documental não satisfaz os aceites de execução. Em Q133 A, exigir persistência após reinício, idempotência sob concorrência, diagnósticos sanitizados e o [limite da prova focal da rodada 2/2](tasks.md#v011-q133-r2).

<a id="v011-q133-r2-spec"></a>

### Cenários de aceite da rodada 2/2

| Critérios | Situação e resultado observável |
|---|---|
| V11-AC04, V11-AC21 | Uma chamada observa atividade e outra assenta o terminal. A primeira não anuncia sucesso. Na disputa, reaplicar [AC13.4 e §19.9](contracts/interface-contract.md#v011-transitions) ao vencedor com a evidência original, inclusive diante de refutação e conflito de digest. Distinguir leitura genérica após admissão, corrupção autenticada e falha da confirmação final. Preservar canais, saída e efeitos do vencedor. |
| V11-AC11, V11-AC21 | Confirmar sessão aberta, perder contato, refutar o vínculo e reconfirmá-lo. Conferir ID e prova correlacionada na mesma geração, preservação na incerteza, invalidação na contradição e renovação só por confirmação vinculada. Em `unknown` com saturação comprovada, manter a vaga reservada e contabilizar o evento uma vez mesmo após reinício. |
| V11-AC15, V11-AC21, V11-AC22 | Em `shared`, aplicar A e restaurar B após falha da prova GREEN. Corrigir B por `request`, integrar a onda e fazer C suceder A. Com restauração comprovada, recoletar A sem repetir trabalho nem eleger a tentativa recusada. Desvio na restauração impede confirmar a cadeia. |
| V11-AC19, V11-AC21, V11-AC22 | Em ambos os modos, após A e C integrarem a mesma fonte e a revisão atual ser aprovada, adulterar o `.data` de A ou retirar um elo. Promoção direta e promoção após recoleta inconclusiva falham sem entregar. Repetir a conferência antes de confirmar a entrega. Preservar casos íntegros com e sem sucessão e reentradas válidas. |
| V11-AC19, V11-AC20 | Interromper a transferência de posse e retomar. Depois da retirada sincronizada, limpar `slot` e `interrupted` comprovadamente próprios. Preservar o vencedor e todo material estranho ou ambíguo, inclusive em nova retomada. |

<a id="v011-q134-spec"></a>

### Q134 A · continuidade da execução e da prova · rodada 1/2

Após `v011-q133-b`, o responsável autorizou novo ciclo local da política 3 sobre a revisão `e8dfc54a77b81ee45a142f5d735e20ffc4912610e20f2ae83320b9a113ceb848`. Quatro falhas foram reproduzidas em Windows e Linux. Como operador, quero impedir uma entrega com documentação sem lastro, concluir correções rastreáveis mesmo com tentativas ausentes ou escritas intermediárias e dimensionar a próxima execução só pela simultaneidade confirmada.

Os cenários detalham os 24 aceites existentes. Aplicar o [§19.9](contracts/interface-contract.md#v011-q134-contract) nos dois modos conforme a origem dos efeitos. Preservar os limites anteriores, a recuperação após reinício e a execução com conta comum. O [plano](plan.md#v011-q134-plan) e as [provas focais](tasks.md#v011-q134) delimitam a rodada de risco alto.

| Critérios | Reprodução e resultado exigido |
|---|---|
| V11-AC14/19/20/21/22 | Em `shared` com rota completa, `draft` propõe alterar só `spec.md`. Após os dois leitores, uma fatia integrada e aprovação atual, retirar todo o lote documental do diário mantendo checkpoint legível, documentos e recibo. Hoje há entrega indevida. `promote` direto deve sair com 1 sem gravar entrega. Com cadeia íntegra ou conferência `COMPLETE` sem delta, concluir normalmente. |
| V11-AC15/19/20/21/22 | Em uma fatia `worktree`, a primeira edição GREEN falha na prova. A segunda intenção, de `request`, termina em ausência comprovada por veto antes do envio. A terceira, por `retry-absent`, conclui e passa pela validação. Eliminar o falso `INTEGRATION_CONFLICT`, mantendo três intenções e uma correção. Recusar ausência ou base sem prova. |
| V11-AC14/15/19/20/21/22 | A e B independentes integram, C depende de A e escreve na mesma fonte. Após reprovação global, corrigir GREEN de A preservando a contribuição de C. Hoje a entrega válida é recusada. Com C revalidada pela prova acumulada e novos pareceres e validação, promover sem repetir B. Sem revalidação de C ou com quebra na sucessão física, recusar. |
| V11-AC11/12/13/21 | Confirmar A ativa, refutar sua identidade, observar e encerrar B, depois reconfirmar A ativa na mesma fase. O pico esperado é 1 em vez dos 2 registrados hoje, inclusive no histórico elegível. Sobreposição efetivamente confirmada deve continuar medindo 2. |

**Controles pendentes.** Em V11-AC21, publicar X ativo somente na releitura final de uma decisão idempotente sem escrita. A refutação original deve alcançar X sem nova observação. Em V11-AC19/20/21/22, após entrega e retirada legítima efetiva das árvores, reconfirmar o mesmo recibo apenas com história íntegra. Diante de adulteração, preservar a entrega histórica sem confirmá-la nem repetir a transferência.

<a id="v011-q134-r2-spec"></a>

### Q134 A · retomada de uma onda em curso · rodada 2/2

Após o bloqueio técnico e de requisitos de `v011-q134-a`, o responsável autorizou a correção local sobre `b0d4bcbeb0d27a090bc663d2eae90133f7a41adb0b1cb72dadbede0c307a3f8f`. Como operador, quero retomar do último efeito comprovado, mesmo quando só parte da onda terminou, sem perder edições, repetir sessões ou entregar com histórico incompleto. Aplicam-se os mesmos aceites e o [§19.9](contracts/interface-contract.md#v011-q134-r2-contract).

| Critérios | Cenários independentes e resultados |
|---|---|
| V11-AC14/19/20/21/22 | Em `shared` completo com `draft` aplicado por `PROPOSED`, retirar o lote documental após abrir RED ou após interromper RED com lote preparado. Mesmo com estado legível, a retomada bloqueia antes de aplicar ou restaurar. Zero nova escrita no produto e zero TAP. Preservar pendências, prefixo aplicado e material de recuperação. |
| V11-AC14/15/19/20/21/22 | Em `shared`, A e B independentes. GREEN de A passa e B responde `BLOCKED` sem editar. Corrigir B sobre a saída de A. Em outro caso, ambas falham em TAP com `RESTORED`. Corrigir e provar A sozinha, depois B em outro lote. Nos dois casos integrar, recoletar as provas válidas, promover após aprovação e reconfirmar uma única entrega. |
| V11-AC15/19/20/21/22 | Em `worktree`, A→C→nova A. Interromper a sincronização de A, cair após seu fechamento antes da reserva ou perder o catálogo. Retomar e repetir o pedido autorizado sem duplicar sincronização, reserva ou sessão. Preservar C e a origem. Recusar desvios de vínculo ou revisão. |
| V11-AC19/20/21/22 | Mover a transferência intacta para antes da integração impede reconfirmar. Em outro ensaio, recriar na árvore de C uma fonte sincronizada de B nunca editada por C, com bytes iguais, impede promover. Manter válidas edições autorizadas e retirada comprovada após entrega. |

Para V11-AC11/12/13/21, preservar os picos corrigidos e comparar prévia e abertura com a mesma janela de cinco execuções elegíveis em cada modo conforme as [provas da rodada](tasks.md#v011-q134-r2).

<a id="v011-q135-spec"></a>

### Q135 A · retomar a operação certa · rodada 1/2

Após o encerramento de Q134 A, o responsável escolheu Q135 A para desenvolvimento local de risco alto sobre `03593d6e848177058bb2fc7aa8d846f3e8a09d4c0bd3edb9bd533f6bce4fa1e1`. Três P1 foram reproduzidos em cópias independentes no Windows e no Linux. Como operador, quero corrigir uma fatia mesmo quando a restauração devolveu os mesmos bytes, retomar apenas na árvore autorizada e poder conferir a entrega sem perder o registro das transferências desfeitas.

| Critérios existentes | Cenário e resultado observável |
|---|---|
| V11-AC14/15/20/21/22 | Em `shared`, A1 e B1 independentes falham no TAP de GREEN e voltam a `RESTORED`. A2 solicitada sozinha também falha e é restaurada. B2 válida sobre o mesmo digest hoje encontra `INTEGRATION_CONFLICT` antes da escrita. Retomar deve aplicar e provar só B2. Corrigir A com A3 sobre o resultado de B2, integrar ambas, validar e entregar uma vez após os pareceres. A1, B1 e A2 permanecem no histórico. |
| V11-AC16/18/19/20/21 | Em `worktree`, após A→C, interromper a sincronização da correção de A já preparada, antes da escrita ou durante a aplicação. Trocar só `workspaceId` na linha `created` de A no adaptador. Hoje a retomada grava quatro linhas sem consultar o Paseo. Vínculo divergente ou indisponível deve preservar a pendência e o prefixo sem escrita, restauração, TAP, reserva ou envio. Com o vínculo restabelecido, concluir uma vez, retomar de novo sem efeito e admitir o mesmo `request` sem duplicação. |
| V11-AC04/19/20/22 | Em `worktree`, após aprovação e TAP válido na candidata, falhar no TAP do destino em `promote`. Restaurar, promover com sucesso e reconfirmar o mesmo recibo. Omitir do estado legível apenas o lote `RESTORED`, mantendo `COMMITTED`. Hoje há reconfirmação indevida. Exigir recusa de promoção e retomada, conservando arquivos e entrega histórica. Se a lacuna anteceder a entrega, bloquear antes de repetir efeitos. |

Aplicar o [§19.9](contracts/interface-contract.md#v011-q135-contract) com o mesmo resultado em memória e após reinício, com permissões comuns, sem nova varredura por arquivo. A [matriz focal](tasks.md#v011-q135) detalha controles e decisões pendentes.

<a id="v011-q135-r2-spec"></a>

### Q135 A · autorização antes de cada efeito · rodada 2/2

Após `v011-q135-a`, o responsável autorizou a correção local de risco alto sobre `09db6f4a9a7e1b2cf83478520c42cd481deee9af82e5798fd068318d984b4469`. Como operador, quero retomar sem pular uma proposta coletada nem consumir saldo quando a árvore preparada perdeu o vínculo único com o Paseo.

| Critérios existentes | Cenário e resultado observável |
|---|---|
| V11-AC04/14/15/19/20/21/22 | Em `shared`, após coletar GREEN válidas de A e B e antes de preparar o lote, marcar só A como processada sem prova, diagnóstico ou efeito. Hoje B é escrita e executa TAP. Com o conteúdo de A intacto ou adulterado, exigir recusa antes de qualquer efeito, preservando propostas e prefixo. Sem alteração, processar A e B em ordem. A mesma garantia cobre RED e proposta documental de `draft`, inclusive durante o lote. |
| V11-AC16/18/19/20/21 | Em `worktree`, integrar A, depois C dependente, e corrigir A. Interromper a sincronização e concluí-la com `wave resume` sem reserva. Outro ID na mesma raiz de A hoje permite consumir uma intenção. Recusar o pedido enquanto houver ambiguidade. Se o vínculo se perder após a reserva, impedir o envio. Recuperado o vínculo, continuar uma única vez sem repetir sincronização. |

Aplicar o [§19.9](contracts/interface-contract.md#v011-q135-r2-contract) com permissões comuns, inclusive após reinício. A [matriz](tasks.md#v011-q135-r2) distingue os dois P1 demonstrados em Windows e Linux do controle P2 de autoridade.

<a id="v011-q136-spec"></a>

### Q136 A · autorização de reversões e sessões · rodada 1/2

Após `v011-q135-b`, o responsável escolheu Q136 A para desenvolvimento local de risco alto sobre `c2bda3a1907877a9a82c6c4681723812a951a962dfb341e8ddc1855fcd4f7cd6`. Como operador, quero retomar uma onda sem desfazer trabalho por uma falha impossível e corrigir o teste e a implementação na mesma árvore autorizada sem gastar intenções em sessões indevidas.

Os dois P1 foram reproduzidos em Windows e Linux na revisão de origem. Estes cenários refinam os mesmos 24 aceites da política 3 conforme o [§19.9](contracts/interface-contract.md#v011-q136-contract).

| Critérios | Falha observada e resultado exigido |
|---|---|
| V11-AC04/14/15/19/20/21/22 | Em `shared`, interromper GREEN com A aplicada antes do TAP e B preparada. Com diagnóstico de prova cujo código é texto, digest correspondente, A bloqueada e intenção de desfazer, a retomada hoje restaura A, escreve B, roda TAP e sai com 0. Exigir saída 1 e prefixo intacto. Uma falha legítima permite restaurar só A, concluir a reversão interrompida e prosseguir com B uma vez. Sem diagnóstico, provar A primeiro. |
| V11-AC15/16/18/19/20/21/22 | Em `worktree`, após A→C e reprovação global, reabrir RED de A e aceitar a nova prova. Outro ID na mesma raiz de A hoje permite a `request GREEN` consumir uma intenção e iniciar uma sessão. Exigir recusa antes de ambos. Retirado o conflito, concluir GREEN sobre o teste aceito, preservar C e integrar uma vez. Se o vínculo se perder após reservar e antes do envio, conservar a intenção sem iniciar sessão, inclusive na sucessora admissível. |

Exigir a mesma decisão em todas as entradas, com cache ou reinício, permissões comuns e diagnóstico sanitizado. Preservar registros legíveis, recibos e transições legítimas. [Riscos e recuperação](plan.md#v011-q136-plan) · [Provas e pendências](tasks.md#v011-q136)

<a id="v011-q136-r2-spec"></a>

### Q136 A · retomar sem repetir nem perder fatos · rodada 2/2

O responsável autorizou a continuidade local de risco alto após `v011-q136-a` na base `5370947aea1a074ec6624f88c11e4d02630d3e00d05df6e24c494d0874945ffb`. Apesar dos 236 testes aprovados nos dois sistemas, as revisões técnica e de requisitos bloquearam a rodada anterior. A coordenação confirmou as seis falhas por asserção em Windows e Linux.

Como operador, quero saber quando ainda posso repetir um pedido e quando preciso aguardar a sessão original. Se a base desaparecer durante a prova, quero preservar a aplicação pendente. Se uma prova for refutada, quero ver a contradição e liberar as vagas à medida que as sessões terminarem, sem aprovar trabalho obsoleto.

Os números remetem à [matriz de operações do §19.9](contracts/interface-contract.md#v011-q136-r2-contract) e refinam os mesmos 24 aceites da política 3.

| Critérios | Cenários e resultados observáveis |
|---|---|
| V11-AC04/15/16/18/19/20/21/22 | **1.** Perda da resposta de GREEN seguida de falsa desistência não permite nova sessão. **2.** Validação negativa com todos os gates aprovados não abre correção RED. Um negativo coerente pode abri-la. **3.** Mesmo retirado o veto, ausência sem confirmação durável não permite novo débito nem envio. Confirmada a ausência legítima e satisfeitas as guardas, admitir uma única sucessora. |
| V11-AC04/14/15/19/20/21/22 | **4.** Se a cópia de A sumir após o TAP, parar antes de restaurar A ou aplicar B. Com a base recuperada, concluir uma vez. **5.** Com histórico divergente de A, registrar o conflito terminal comprovado de B e conservar sua primeira resposta. **6.** Se a refutação do RED tornar GREEN obsoleto, coletar seu término negativo, liberar sua vaga e encerrar sem sucesso após a drenagem. |

Manter o resultado após reinício, sob disputa e com permissões comuns. Preservar evidências e diagnósticos sanitizados. [Ameaças e recuperação](plan.md#v011-q136-r2-plan) · [Provas e revisão pendente](tasks.md#v011-q136-r2)

<a id="v011-q137-spec"></a>

### Q137 A · reconhecer o efeito de uma tentativa · rodada 1/2

Após `v011-q136-b-check`, o responsável autorizou replanejamento e desenvolvimento local de risco alto na candidata preservada de revisão `5144bcc64b305633a398f62c1ede111714e5e0a1956994d95d013cdc7860ba56`. A coordenação confirmou a identidade da candidata e preservou o original. Os dois eixos apontaram três causas. Segundo a coordenação, os quatro cenários falharam por asserção em Windows e Linux.

Como operador, quero saber quando reconciliar um envio, quando recuperar uma cópia e quais sessões ainda ocupam vagas. Preciso retomar o trabalho sem repetir efeitos nem perder evidência de uma execução refutada.

Na política 3, estes cenários refinam os 24 aceites existentes conforme as [operações do §19.9](contracts/interface-contract.md#v011-q137-contract).

| Critérios | Cenário e resultado observável |
|---|---|
| V11-AC04/10/15/20/21 | **3 · Publicação.** Se falhar a gravação da reserva ou da desistência, antes ou depois de ficar visível, indicar conflito de reserva e sair com 1, ressalvada corrupção autenticada. Conservar a geração vencedora e seu saldo. Não repetir a gravação nem enviar por inferência. Depois de invocar, reconciliar a mesma tentativa. |
| V11-AC14/19/20 | **4 · Base.** Se uma cópia necessária desaparecer durante a prova e continuar ausente na próxima retomada com lote pendente, exigir recuperação já na entrada, sem novo TAP ou efeito no produto. Reposta e verificada a cópia, completar só o que falta, uma vez, nos dois modos. |
| V11-AC11/15/20/21/22 | **6 · Drenagem.** Após refutação, duas observações incertas de A não impedem registrar o término comprovado de B na mesma retomada em que estiver disponível. De duas vagas ocupadas passar a uma, independentemente da ordem de consulta. Ao terminar A, sem outras pendências, chegar a zero e encerrar sem sucesso uma única vez. |

Exigir resultados estáveis sob reinício, disputa e repetição em Windows e Linux com permissões comuns. Manter diagnósticos sanitizados, compatibilidade e limites de autorização. [Plano e ameaças](plan.md#v011-q137-plan) · [Provas e decisões pendentes](tasks.md#v011-q137) · [Guia](docs/propostas/guia-0.11.0.md#v011-q137-guide)

## Correções compatíveis da 0.11.1

A partir da 0.11.0, o operador deve poder sair do rascunho sem ambiguidade no CI, preparar recomendações sem expor dados pessoais e distinguir o resultado do pedido de integração. O instalador e os guias ganham provas na distribuição existente. Aplicam-se os oito casos do contrato de interface para a 0.11.1.

| Issue | Critério de aceite |
|---|---|
| #45 | 45A–C. Um único quality válido por SHA continua a identificar o CI ao marcar pronto. Um commit novo exige prova nova. Manter a recusa de ambiguidade. |
| #49 | 49A–B. Retenção local de telefone com DDD e CPF formatados em qualquer dos dois campos completos, inclusive além do título. Versão, data, percentual e número de issue legítimos passam para aprovação. |
| #47 | 47A. Distinguir agendamento confirmado, prontidão prévia, integração imediata e recusa explícita no Ship legado. Expor a incerteza sem repetir o pedido. |
| #46 | 46A. Reinstalar A após B de mesma versão restaura os arquivos gerenciados e o funcionamento da CLI, preservando arquivos alheios. |
| #48 | 48A. Comandos compartilhados equivalentes nos READMEs e links e âncoras válidos em todos os guias instalados, inclusive subpastas. |

O aceite da onda funcional é local. O aceite de entrega inclui o ensaio 45B, a diferença consolidada das cinco issues, revisão e validação independentes e os controles do PR. A troca de instalação sucede a publicação verificada.

## Retrospectiva · fechamento e duplicidades

O responsável pela entrega deve apresentar cada recomendação de produto antes de concluir o relatório, inclusive em entregas diretas sem checkpoint de execução Git. O operador decide por item. Um parecer favorável à entrega não aprova publicações.

- RT-AC1. A retrospectiva apresenta as recomendações e a próxima ação antes de encerrar. Com análise válida e propostas, a resposta distingue os itens que precisam de decisão, revisão privada ou reconciliação e os que já têm resultado. Não revelar material retido nem consultar a rede na preparação. Preservar dispensa, recusa e análise sem propostas. A rota portátil exige verificar duplicidades, pedir decisão específica e registrar o resultado no relatório, sem simular um checkpoint.
- RT-AC2. O publicador confere duplicidades antes da aprovação e da criação. Após consentimento para leitura, pesquisar títulos em issues abertas e fechadas no repositório confirmado, com ou sem label. Coincidência ou busca incompleta impede o envio. Uma nova coincidência após aprovação também impede a reserva. Repetir uma criação confirmada devolve o link sem novo pedido.

### Correções previstas para 0.11.2

Preservar RT-AC1 e RT-AC2 e os registros anteriores. Sem publicação automática, migração, isolamento ou permissões especiais. Aplicam-se os §§18 e 21 do contrato.

- A05 e A06. Bloquear duplicata encontrada na página seguinte mesmo com rel sem aspas ou REL em maiúsculas. Examinar ambas as buscas e interromper diante de lista parcial ou paginação ambígua. Ignorar PRs.
- A07. Distinguir o i sem ponto na comparação de títulos. Manter as equivalências de acentos compostos e de caixa já aceitas.
- A08. Recusar proposta alterada durante a consulta final. Sem reserva e sem criação mesmo se a segunda busca não encontrou coincidência.
- #56. No Ship legado, após consultar os controles, confirmar separadamente agendamento e integração do mesmo PR e commit com zero novos pedidos de merge. Preservar a recusa de mudança de ponta.

## 0.12.0 · Condução e retomada de uma demanda local

Como responsável pela demanda, quero iniciá-la uma vez, saber quando preciso decidir e retomá-la pelo ID. Se uma fatia falhar, preciso distinguir o defeito de uma falha de execução e conservar as provas independentes. Quero conferir o tempo observado mesmo quando o processo termina sem concluir.

A entrega reúne condução (#57), correção seletiva (#58) e observação (#59). O [contrato](contracts/interface-contract.md) §22 define o comportamento comum à [operação pela CLI](docs/cli.md) e ao motor. A condução termina na entrega local verificável. Decisões humanas, publicação de propostas e transferência ao Ship conservam suas autorizações próprias.

### Critérios de aceite da 0.12.0

1. A autonomia local é estrita e congelada sem alterar a operação manual anterior
2. A abertura recupera somente a geração zero abandonada e preserva a base publicada
3. A classificação separa causa comprovada de autorização e pausa na ambiguidade
4. A prova falha preserva a causa da asserção em privado antes da reversão
5. O relatório por geração calcula atividade e espera sem somar intervalos simultâneos
6. O balanço recebe reentradas únicas com motivo saneado e distingue cobertura incompleta
7. A correção aprovada de teste inválido retorna de GREEN a RED sem afetar outra fatia
8. A recuperação seletiva preserva independentes e revalida dependências com orçamento e vínculo válidos
9. A projeção por fatia atualiza somente o destino confirmado e descarta duplicatas
10. Falha do painel preserva os efeitos e a reconstrução da última visão confirmada
11. Run e resume preservam decisões obrigatórias e a entrega local verificável
12. A espera acompanha atividade longa e limita somente incerteza sem reenvio
13. O relatório pela CLI respeita o corte confirmado e exporta F9 sem acionar sessões
14. A distribuição entrega os comandos e módulos operacionais sem artefatos de piloto

### Cenários de referência

- **Interrupção.** Dois operadores disputam o mesmo ID. Só um captura a base. Após perda da resposta de início, retomar reconcilia a intenção. Uma sessão ainda ativa após 20 minutos pode terminar e avançar. Com 120 segundos contínuos de incerteza, o operador recebe orientação e a vaga permanece ocupada.
- **Correção.** A e B são independentes. C depende de A. Se o teste de A for demonstrado inválido durante GREEN, só A volta a RED e exige novo aceite. Se um bloqueio global for atribuído a A, revalidar C após corrigi-la, preservar B válida e renovar os controles globais. Uma alteração externa impede sobrescrita e promoção.
- **Conferência.** Em 35 s, A executa de 2 a 12 e B de 7 a 17 e de 20 a 26. Há espera operacional de 0 a 2 e de 17 a 20, e decisão obrigatória de 26 a 35. São 21 s ativos, 5 s operacionais e 9 s humanos. O esforço é 26 s, o pico é 2 e a média é 26/35. B falha em 17 e restaura o controle em 26. Os 9 s de recuperação já estão na janela. Com B corrigida uma vez e A aprovada de primeira, há uma reentrada e uma aprovação inicial entre duas. Refutar A deixa 16 s ativos, pico 1 e 5 s sem classificação.

Exigir permissões comuns, modo compartilhado funcional, tempos reproduzíveis, privacidade das provas e tolerância à indisponibilidade do painel. A [matriz de trabalho](tasks.md) vincula esses cenários às provas, incluindo compatibilidade dos leitores e equivalência com a condução manual.

### Casos de regressão da 0.12.0

Os títulos abaixo detalham os aceites indicados entre parênteses e orientam as provas da mesma entrega local.

- (3, 7) A reabertura de RED depende de controle independente verificável na releitura
- (6, 8, 13) O F9 conserva a causa comprovada da correção sem atribuir causa incerta
- (9, 10) Duas invocações do Progress preservam a visão recente sem repetir uma atualização
- (12) O prazo contínuo de incerteza impede outra coleta após o limite
- (11) A falha terminal recusa a condução sem confundir a consulta com a execução
- (5, 13) O relatório distingue conflito sem restauração de transferência que aguarda decisão
- (3, 8) A refutação da causa global impede outro envio e a aplicação da correção
- (7, 8) O saldo considera as demais fatias com prova reprovada antes de reabrir RED

<a id="v013-impacto-memoria"></a>

## 0.13.0 · Quem usa o campo que vai mudar?

Ao pedir uma classificação no cadastro de clientes, preciso saber quais telas, exportações e contratos dependem do campo, qual decisão protege os clientes antigos e como conferir a compatibilidade depois de integrar. A análise de impacto (#60) funciona sozinha. A memória de engenharia (#61) começa desligada e também pode ser usada sozinha. A entrega destas mudanças é local, de risco alto e com análise na rota completa.

O coordenador prepara o pedido e o plano a partir de fontes autorizadas. Destaca consumidores comprovados, dúvidas, testes e ordem possível. Diante de dois cadastros plausíveis, pede um exemplo. Agrupa decisões independentes e explica o custo de incluir ou excluir cada consumidor. O responsável decide escopo, uso de fontes e entrega. Aceitar uma resposta não amplia permissões. Uma dúvida material persiste até decisão, mesmo se o índice desaparecer. O operador pode inspecionar os arquivos ou usar a [CLI](docs/cli.md#v013-analise-local).

### Critérios de aceite da 0.13.0

1. Referências locais vinculam projeto, bytes, linhas e escopo sem ler caminhos indevidos
2. Mapa rastreia consumidores ESM e contratos, separa lacunas e não executa o alvo
3. Sugestões respeitam evidência, dependências, conflitos, teto de leitura e escopo
4. Memória autorizada preserva origem e vigência entre sessões e isola projetos
5. Revogações e conflitos prevalecem sobre o limite e o índice pode ser removido ou reconstruído
6. Comprovante de impacto identifica revisão vencida e vincula plano e decisões
7. Comparação identifica consumidor sem cobertura no delta da candidata e conserva a prova de origem
8. CLI de impacto e memória opera localmente sem alterar comandos anteriores
9. Abertura e retomada preservam o vínculo de impacto antes da reserva e informam erros estáveis
10. Revisão e validação recebem a cobertura da candidata sem divulgar memória
11. A distribuição inclui as funcionalidades e os guias de uso sem dados privados

### Casos de referência para as duas capacidades

Fixar esta expectativa antes do RED. No projeto sintético, `contratos/cliente.json` identifica `api.mjs` como provedor de `Cliente`. A tabela começa na API. Na variante de serviço externo, acrescentar um consumidor declarado com identificador e origem verificável, sem presumir acesso ao serviço.

| Origem | Primeira linha da amostra | Resultado esperado | Verificação |
|---|---|---|---|
| `api.mjs` | `export const Cliente = {};` | Semente, distância 0 | Preservar o campo antigo |
| `form.mjs` | `import { Cliente } from './api.mjs';` | Importação direta, distância 1 | `form.test.mjs` |
| `export.mjs` | `export { mostrar } from './form.mjs';` | Reexportação via formulário, distância 2 | `export.test.mjs` |
| `plugin.mjs` | `const carregar = nome => import(nome);` | Lacuna na linha 1 | Confirmar destino ou decidir risco |
| `cores.mjs` | `export const cor = 'azul';` | Sem relação demonstrada | Fora da escrita solicitada |

Na segunda linha do formulário usar `export const mostrar = () => Cliente;`. A adapta a API. B lê o resultado de A. Só na variante com pedido independente de cores existe C. Com capacidade dois, ordem A/B/C e recursos distintos, A e C podem começar juntas. B espera A. O exportador pode continuar inalterado com prova atual de compatibilidade. Ao comparar, uma importação removida ainda exige explicação.

Em duas raízes P e Q há decisões sobre `Cliente`. P registra D1 para preservar o campo, teste associado, D2 aprovada que substitui D1 e hipótese H1. Uma variante contém D3 incompatível com D2. Q possui regra própria. Em outra sessão autorizada, recuperar D2 com origem e vigência sem reabrir a pergunta de negócio. Mesmo pedindo um único resultado, o conflito com D3 aparece antes da seleção. Excluir ou editar D2 suspende a chave. Uma nova decisão explícita é necessária para voltar a D1. A hipótese só aparece se solicitada.

### Limites de aceitação

Aplicar a [matriz T01 a T17](tasks.md#v013-provas), os [limites e interfaces](contracts/interface-contract.md#v013-contrato) e a [fronteira de ameaças](plan.md#v013-ameacas). Operação offline com permissões comuns, sem executar código do alvo na análise, sem dependência nova em produção e sem correção automática. Separar observação de inferência e decisão de autorização. Resolver incerteza material antes de congelar ou entregar. Compatibilidade inclui planos sem mapa, comandos e provas antigos e distribuição sem dados privados. Continuam fora do produto a medição de ganhos, a coleta do piloto, o compartilhamento entre projetos, a indexação residente e qualquer alteração no Paseo, roteamento ou publicação.

## 0.13.0 · Progress automático no Paseo (#78)

Quero acompanhar a demanda no ticket reservado pela coordenação mesmo quando o produto está em outra pasta. Preciso saber o que está acontecendo, quem deve agir e quanto saldo resta, sem abrir o terminal, configurar uma variável ou copiar um ID.

### Critérios de aceite do Progress

1. O detalhe acompanha fase, dependências, saldo, responsáveis e estimativas válidas sem expor dados privados
2. Somente o ticket comprovadamente vinculado à demanda no painel do coordenador recebe a projeção
3. A condução manual e as ondas atualizam o Progress sem configuração pelo usuário nem alteração da autonomia
4. A ausência de vínculo ou falha do painel preserva o fluxo, o relatório local e a compatibilidade

### Cenários observáveis

- **T18.** Dois painéis têm o mesmo título e um ticket T01. Só a reserva da edição atual na pasta confirmada pelo coordenador permite atualizar o detalhe. Se a marca sumir, o ticket for reutilizado ou houver dúvida, a atualização para.
- **T19.** A executa GREEN, B aguarda reconciliação e C depende de A. O detalhe mostra fase, ocupação sobre capacidade, teto, saldo, bloqueio ou decisão, papel e ação. Listas longas mostram contagens. Só há estimativa ao vivo com pelo menos cinco ciclos comparáveis válidos.
- **T20.** A abertura manual mostra a próxima ação e preserva todas as vagas. A retomada recompõe o detalhe. As ondas e decisões autorizadas atualizam a visão, inclusive na pausa para aceite independente de RED e na promoção explícita.
- **T21.** Se o painel falhar, o operador conserva a mesma decisão e pode consultar o relatório completo. Consultas e exportação F9 não acessam o painel. A próxima condução vinculada confere o que já está visível.
- **T22.** Reproduzir esses limites com a instrução do coordenador e a CLI da distribuição, inclusive com pastas distintas. Conferir a equivalência dos guias e o caminho explícito anterior.

O [contrato §24](contracts/interface-contract.md#progress-automatico) delimita a observação. O detalhe pode ficar desatualizado e não comprova entrega. A [CLI](docs/cli.md#acompanhar-pelo-progress) mantém o relatório e as decisões locais como referência. A [matriz](tasks.md#progress-provas) separa as provas por responsável.


<a id="monitor-014"></a>
## Monitor da Fábrica · escopo de entrega local

Quem acompanha várias demandas precisa descobrir em qual projeto agir, por que uma frente espera e o que mudou desde a última consulta. O Monitor será uma superfície nativa de leitura do Paseo, instalada uma vez no host, utilizável em projetos externos sem modificar o alvo. A autoridade sobre a execução continua com o motor. A seção é aditiva aos contratos da CLI, Progress, memória, relatório e F9.

Valem conjuntamente R01–R17 de `docs/propostas/monitor-fabrica.md`, os oráculos e limiares C01–C34 de `docs/propostas/monitor-aceite.md` e os percursos visuais de `docs/propostas/monitor-fabrica.html`. Preservar esses arquivos e a ata. A decisão posterior do usuário restringe U a computador Windows e Android no emulador oficial Android Emulator. Excluir iOS e a prova específica com VoiceOver. O emulador não comprova comportamento em aparelho físico. Para C22 e C30 prevalecem os testes técnicos por plataforma e os prazos do [protocolo](docs/monitor-ensaio.md). Aprovação do desenho não comprova aprovação do produto. Escopo funcional indivisível em um release, sem publicação nesta demanda.

### Critérios numerados e rastreabilidade

Cada linha identifica o título literal do teste principal. Os casos compartilhados exigem integração além da prova da fatia. A matriz original conserva todos os seus passos, com a alteração de plataforma acima.

| Nº | ID | Critério | Requisitos | Casos |
|---|---|---|---|---|
| 1 | leitura | Lista e lê somente cortes íntegros autorizados sem criar arquivos e isola legado e corrupção | R11 R12 R13 | C03 C13 C15 C17 |
| 2 | instalacao | Instala e reverte o Monitor com consentimento separado e preserva automação, CLI e demais plugins | R01 R11 R12 R13 | C17 C18 C31–C34 |
| 3 | modelo | Ordena projetos e preserva contexto, foco, pausa, diferenças e validade das conexões | R01 R03 R10 R11 R13 R14 R15 | C01 C02 C13–C16 C25–C27 |
| 4 | projecao | Projeta grafo, fases, agentes, capacidade e ações por lista positiva sem expor dados privados | R02–R05 R08 R09 R12 R14 R16 | C04–C09 C15–C17 C25 C28 |
| 5 | tempo | Reconstrói cortes, mudanças, dependências e tempos comprovados com cobertura e estimativa elegível | R06–R09 R11 R15–R17 | C07 C08 C10–C13 C26 C28 C29 |
| 6 | visual | Apresenta fluxo nativo adaptável e acessível com detalhes, histórico, agentes e relações textuais | R02–R11 R14–R17 | C04–C12 C19–C22 C24–C30 |
| 7 | servidor | Isola catálogo, assinaturas e navegação por chamador e libera observadores após reconciliação | R01 R04 R07 R11–R13 R15 R16 | C02 C03 C09 C11 C13–C18 C23 C24 C27 C28 C34 |
| 8 | cliente | Integra painel, tela global, selo e navegação no Paseo sem misturar hosts ou perder seleção | R01 R03–R05 R07 R10–R16 | C01–C03 C09 C11 C13–C16 C18–C28 C30 C34 |
| 9 | guia | Documenta uso, operação, recuperação e protocolo reproduzível de aceite em computador e Android | R01–R17 | C01–C34 |
| 10 | pacote | Constrói e distribui plugin autocontido e tipado da mesma versão com paridade do leitor | R01 R11–R13 | C15–C18 C23 C24 C31–C34 |

### Cenários de referência

1. Em Atlas, uma demanda ativa abre diretamente. Com duas, a pessoa escolhe. Sem ativas, encontra encerradas ou vazio. Pelo cabeçalho, aba ou comando chega ao mesmo painel. Em Todos os projetos, Atenção coloca a decisão de Orla antes da falha de Núcleo. A busca sem acento e a posição sobrevivem à ida e volta no mesmo host. Um destino sem autorização desaparece inclusive das contagens.
2. No grafo A → {B, C} → D, uma reserva ocupa uma vaga e consome uma tentativa. Só atividade confirmada incrementa agentes ativos. A pessoa seleciona C em Processo e encontra a mesma tentativa em Agentes e Tempo. Mesmo após B passar, D aguarda a condição conjunta. Inspecionar ou pausar a tela mantém o motor intacto.
3. A falha de B abriu e foi resolvida durante a ausência. O que mudou mostra ambos os fatos, cada qual em seu corte. A fila atual exclui a falha resolvida. Em replay, a entrega futura permanece oculta. Voltar ao agora mostra a ponta conferida. Um recibo válido conserva a entrega local mesmo depois de outra revisão. Sem ele, nenhuma promoção interrompida, validação ou terminação adversa comprova entrega.
4. Uma segunda tela revogada deixa de receber dados, mesmo com o mesmo número de geração. Uma assinatura válida continua. A indisponibilidade do Monitor ou do Progress mantém sessões, saldo, decisões, recibos, códigos e operações equivalentes no mesmo roteiro determinístico.
5. Em uma consulta sem conta ou sessão exposta, a enumeração autorizada do próprio handler delimita o que pode ser lido. Um segundo chamador com alvos disjuntos recebe zero dados ao apresentar a referência ou o cursor do primeiro. Conferir o acesso antes e depois, mesmo quando as listas variam em itens alheios. Sem capacidade verificável, a operação fica indisponível. Com a mesma permissão sobre um alvo, os clientes conservam históricos de leitura independentes.
6. Um legado compatível com geração 7 oferece o resumo datado da geração 7. Uma cadeia atual com 101 gerações permite ir da 50 à 51 e voltar, sem reler a cadeia a cada passo. Uma nova ponta não desloca a reprodução. Uma alteração no prefixo invalida as páginas anteriores.
7. No balanço de H, a seleção de B e C às 14h09 e a integração às 14h24 delimitam 900000 ms observados de dependência de D. A espera começou antes da onda. Indicar o recorte, conservar a evidência de cada borda e distinguir a pausa humana. Sem um dos marcos não há duração fechada verificável.
8. Ao instalar, a pessoa aceita só o Monitor e recusa ligar plugins. A Fábrica continua instalada e o host permanece inalterado. Se autorizar ambos, a tela distingue arquivos conferidos, host ativo e primeira leitura do cliente. Uma troca de origem não comprovada interrompe a integração opcional.

### Qualidade exigida

A autorização no dispositivo é uma escolha humana independente da ativação do plugin no host. O ensaio com extensão adaptada documentado no [plano](plan.md#monitor-014) não comprova o Monitor instalado, a abrangência das permissões ou versões mínimas. C03, C16, C31 e C34 continuam exigindo evidência própria.

A experiência deve funcionar com autorizações normais, sem isolamento obrigatório, em painel amplo ou estreito, fonte ampliada, conexão intermitente e uso simultâneo. C19–C24 e C30 regem acessibilidade, compreensão, latência e limpeza. O [guia do Monitor](docs/monitor.md) detalha o percurso e as provas ainda necessárias. A interpretação do estado e os limites de dados seguem o [contrato §25](contracts/interface-contract.md#monitor-014). Uma lacuna de evidência permanece visível e impede declarar aprovado o caso correspondente.

<a id="consolidacao-014"></a>
## Adendo de consolidação local 0.14.0

A mesma instalação deve atender projetos novos e existentes sem preparar, escrever ou migrar `.omp`. A pessoa pode conferir e reverter arquivos sem aderir ao Monitor. A entrega permanece local, de risco alto e rota completa, com permissões comuns e sem isolamento obrigatório.

O conflito de tempo da prova conjunta de `monitor-014-dist` impediu a promoção. Preservam-se as seis implementações dos critérios originais 1–6 e a referência aos 16 testes conferidos separadamente. `operacao-014` trouxe transações e compatibilidade como insumo local. Restam os achados P1 e a validação integrada. Nenhuma dessas evidências encerra o aceite.

### Critérios desta consolidação

Os números valem apenas neste adendo. Mantêm-se os [cenários, requisitos e casos originais](#monitor-014) e o [contrato v1](contracts/interface-contract.md#consolidacao-014). As linhas 3–6 retomam integralmente 7–10, respectivamente.

| Nº | Fatia | Título literal | Cenário decisivo |
|---|---|---|---|
| 1 | shipfix | Ship rejeita provas misturadas e protege transações de instalação no Git | Só o contexto personalizado, mesmo com digest coincidente, bloqueia o plano. Estado de instalação rastreado bloqueia a entrega e estado novo fica fora da preparação mesmo sem setup. |
| 2 | posse | Instalador reconfirma origem individual e inventário antes de modificar ou remover o Monitor | Com recibo e inventário próprios, uma origem individual diferente impede atualização e reversão do registro sem efeitos. |
| 3 | servidor | Isola catálogo, assinaturas e navegação por chamador e libera observadores após reconciliação | Acesso revogado durante a leitura impede a saída mesmo sem mudança de geração. Outro assinante autorizado continua. |
| 4 | cliente | Integra painel, tela global, selo e navegação no Paseo sem misturar hosts ou perder seleção | A volta recupera o foco no mesmo contexto. Uma resposta tardia de outro host não abre destino nem repõe dados. |
| 5 | guia | Documenta uso, operação, recuperação e protocolo reproduzível de aceite em computador e Android | Em destino limpo e em atualização, o leitor identifica o par correto, recupera arquivos e distingue consentimentos, execução e primeira leitura. |
| 6 | pacote | Constrói e distribui plugin autocontido e tipado da mesma versão com paridade do leitor | Uma cópia limpa contém o leitor reproduzível, os guias vinculados e seus destinos. O resultado e as falhas coincidem com as fontes. |

Aplicam-se R01–R17 e C01–C34 em computador Windows e Android Emulator oficial. iOS fica excluído. Suporte nativo, desempenho, acessibilidade e percursos técnicos exigem observações próprias e seguem pendentes. Sem publicação ou aprovação presumida.

## Adendo SDD · Correções finais do Monitor 0.14.0

Mantêm-se R01–R17, o §25 e o [protocolo vigente](docs/monitor-ensaio.md). Estes três critérios locais complementam a matriz anterior. A integração anterior segue bloqueada, sem promoção ou publicação.

| Fatia | Título literal do critério | Resultado observável |
|---|---|---|
| 1 · conexao | Mantém a observação e o teto global de quatro leitores mesmo durante uma disputa de publicação | A mesma assinatura passa de 101 por `UNSTABLE` a 103. A consulta direta confirma 103. A quinta operação aguarda uma vaga. Cancelamento e revogação liberam a observação. |
| 2 · painel | Recupera leituras e catálogo com autorização atual e preserva o replay certo por demanda e edição | Em C02, C03, C11, C13, C14, C25 e C27, respostas vencidas e páginas revogadas não reaparecem. A volta de B a A recupera 50 de 101 mesmo após suspensão e avanço a 111. |
| 3 · lista | Mostra a confirmação do catálogo, sua defasagem e o número de leituras indisponíveis nos dois layouts | Mesmo sem seleção, a lista local e a geral indicam quando foram conferidas, avisam após 15 s sem confirmação e mostram a contagem quando positiva, em tela ampla e compacta. |

## Monitor 0.14.0 · Continuidade da leitura

**1. Conserva novidades e o limite de replay durante a retomada e recupera o canal após erro transitório**

- **C02 e C27.** Com `seen=101` e ponta 111, abrir **Demandas** e voltar mantém a referência em 101. Os fatos posteriores continuam disponíveis em **O que mudou**. Os demais gestos conservam as regras do §25.5.
- **C11 e C27.** Ao voltar de B ou da suspensão, A recupera 50 de 101 após validação. Durante a espera, trocar de aba ou receber batidas preserva o corte. Até a validação, o painel não exibe 111 como ao vivo nem a marca como vista ao suspender de novo. O avanço manual e a reprodução param em 101.
- **C14 e C03.** Após `UNAVAILABLE`, a mesma assinatura entrega a próxima mudança mesmo após uma consulta bem-sucedida. Perder acesso elimina a leitura e impede que respostas atrasadas a restaurem.
- **C02 e C03.** Na virada do minuto, a lista continua sem duplicar ou recuperar linhas revogadas quando só o cursor muda.

## Monitor 0.14.1 · Catálogo e coexistência de plugins

- AC-01 e AC-02. Em 14 workspaces, obter cada lote dentro dos 15 s do cliente, inclusive em partida fria. Ao término, comparar os alvos, gerações e indisponíveis com a referência da mesma sessão, sem perda ou duplicação. Preservar a leitura exclusiva dos projetos autorizados e recusar um prefixo revogado.
- AC-03. Exibir os lotes concluídos enquanto a busca prossegue. Preservar os filtros e a ordenação. Permitir abrir uma demanda confirmada e descartar a continuação ao sair. Oferecer paginação manual apenas quando existir cursor.
- AC-04. Aceitar inventários válidos com terceiros Git e npm. Uma troca de origem invalida a confirmação. Nunca assumir um Monitor de outra origem ou mudar a preferência de um terceiro.
- AC-05 e AC-06. Manter a compatibilidade de dados e a reversão. Verificar em cópia construída a suíte anterior e os casos novos. Conservar provas por execução e exigir os controles da entrega antes de integrar.

## Monitor 0.14.2 · Atalho no Android

Com vários projetos no mesmo host e uma conversa à frente, tocar em **Fábrica** no topo deve abrir o Monitor do projeto visível, qualquer que seja a ordem da lista. Repetir o toque deve revelar a mesma aba. Um botão retirado perde o efeito, inclusive após a volta do projeto à lista. Conservar o comando, o catálogo geral e o comportamento do computador.

## Monitor 0.14.2 · Uma demanda do início ao resultado

- Antes de implementar, inclusive em correção rápida ou release, exigir um ID estável, checkpoints íntegros do motor e workspace visível do alvo. Uma pasta de provas avulsa não atende ao critério.
- Na retomada, reencontrar a mesma demanda sem duplicar eventos nem repetir efeitos. Preservar o vínculo com a pasta externa autorizada e recusar a substituição dessa pasta.
- Conferir no computador e no Android a fase e o histórico de atividades, agentes e resultados reais. Distinguir eventos informados pela coordenação das sessões e promoções comprovadas pelo motor.
- Na abertura e na conclusão, distinguir registro local, plugin ativo e leitura confirmada da geração. Com perda de visibilidade, preservar o histórico consultável offline e sinalizar a limitação.

## Monitor de gestão e Progress

- **AC-M1** A coordenação registra uma demanda por edição, sincroniza o Progress sem exigir o Monitor e informa por canal a geração confirmada ou a pendência recuperável. Um evento repetido não avança o plano nem duplica uma entrega.
- **AC-M2** O gestor distingue projeto, demanda, tarefa e tentativa. Uma tarefa aceita conta uma vez. A revisão do escopo só transporta aceites reconfirmados. Um plano incompleto não sustenta porcentagem de conclusão.
- **AC-M3** O painel identifica trabalho atual, responsável confirmado, causa do bloqueio, dependências, fila, etapa e encerramento. A ausência de evidência fica visível. A navegação preserva a seleção e distingue histórico pausado de consulta ao presente.
- **AC-M4** O instalador verifica arquivos, host e leitura por RPC. Cada cliente exige aceite próprio. A substituição depende de provas de uso, acessibilidade, atualização e reversão nos dois clientes conforme o [roteiro](docs/monitor-ensaio.md).
