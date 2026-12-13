# Catálogo de capacidades, skills e agentes

[Início](../README.md) · [Uso no Paseo](paseo.md) · [Arquitetura e compatibilidade](arquitetura.md)

Uma **capacidade** descreve o que a Fábrica precisa conseguir fazer. Uma **skill** é um procedimento que orienta o coordenador. Um **papel de agente** define a responsabilidade de quem recebe uma atribuição. A CLI coordena operações específicas desses procedimentos. Não há correspondência de um comando para cada skill.

**Exemplo.** Para alterar a resposta de uma API, comece pelo alinhamento. Se consumidores puderem quebrar, use a análise de arquitetura e a rota completa. Um autor prepara o contrato e duas instâncias o examinam. Só então a implementação passa pelo teste, pela revisão do resultado e pela validação. A publicação segue a autorização de entrega.

## As 42 capacidades

A [matriz de paridade](../spec.md#matriz-de-paridade) registra cada identificador, a tarefa, o aceite, a decisão de migração e o alcance da prova. Use este índice para encontrar a parte pertinente. Alguns itens são procedimentos ou referências especializadas e outros têm execução automatizada.

| Identificadores | Pergunta que o grupo resolve | Resultado observável |
|---|---|---|
| CAP-001 a CAP-005 | O que foi pedido e quem pode agir? | Objetivo, aceites, autorização, rota e leitura independente contextualizada. |
| CAP-006 a CAP-008 | A mudança quebra um consumidor? | Fronteiras, contratos de API e crítica da especificação. |
| CAP-009 a CAP-012 | Que tarefas podem avançar juntas? | Dependências, capacidade, exclusividade de escrita e retornos completos da revisão certa. |
| CAP-013 a CAP-016 | Quem executou e como retomar? | Opções elegíveis, escolha observada, tentativas e checkpoints. |
| CAP-017 a CAP-021 | O comportamento foi demonstrado? | Fatias TDD, dois eixos de revisão, rastreabilidade, identidades e migração de estado. |
| CAP-022 a CAP-027 | A entrega corresponde ao conteúdo verificado? | Inventário, documentação, segurança, revalidação, CI, plano e controles de publicação. |
| CAP-028 a CAP-030 | O que aprendemos com a entrega? | Triagem, propostas limitadas e métricas de duração, custo e retrabalho quando disponíveis. |
| CAP-031 a CAP-037 | Que conhecimento especializado se aplica? | Domínio, interface, acessibilidade, segurança de aplicação, React, Next.js, PostgreSQL e busca estrutural. |
| CAP-038 a CAP-040 | Como preparar o ambiente e orientar agentes? | Controles de release, operação autorizada de host e escrita de instruções. |
| CAP-041 e CAP-042 | Como tratar defeitos e conflitos? | Reprodução com regressão e reconciliação da intenção das mudanças. |

## As dez skills

Quando o harness descobrir uma skill, use a forma de invocação oferecida por ele. Caso contrário, indique o arquivo `SKILL.md` no pedido. O atalho opcional `$fabrica` encaminha o trabalho ao conjunto e não conta como uma décima primeira skill do pacote.

| Skill | Quando escolher | Resultado ou limite |
|---|---|---|
| [alignment](../alignment/SKILL.md) | Começar ou retomar uma demanda. | Explicita objetivo, critérios, dúvidas, risco e modo de entrega. Uma decisão material aberta bloqueia o avanço. |
| [architecture](../architecture/SKILL.md) | Avaliar alteração de contrato, fronteira ou dependência. | Identifica consumidores, compatibilidade e alternativas. A decisão arquitetural precede a implementação. |
| [bug-diagnosis](../bug-diagnosis/SKILL.md) | Um comportamento existente falha. | Reproduz o problema, reduz o caso e verifica a correção com regressão. |
| [tdd-orchestrator](../tdd-orchestrator/SKILL.md) | Entregar uma mudança de comportamento. | Conduz as provas RED e GREEN, integra e solicita revisões e validação antes de promover. |
| [deep-review](../deep-review/SKILL.md) | Conferir uma revisão identificada. | Dois eixos avaliam o mesmo inventário. Parecer ausente, inválido ou bloqueante impede aprovação. |
| [conflict-resolution](../conflict-resolution/SKILL.md) | Um merge ou rebase deixou conflitos. | Reconstrói a intenção de cada lado e revalida o conteúdo reconciliado. |
| [release-bootstrap](../release-bootstrap/SKILL.md) | Preparar um projeto para entrega Git. | Configura ou adapta versão, hooks, CI e regras do servidor dentro do escopo permitido. |
| [ship](../ship/SKILL.md) | Entregar uma mudança em repositório preparado. | Coordena issue, branch, revisão, PR e integração. O merge da versão é manual. Deploy exige autorização própria. |
| [retro](../retro/SKILL.md) | Decidir o que aprender após entregar. | Registra evidência e até três propostas. A implementação das propostas depende de uma nova demanda. |
| [secure-linux-web-hosting](../secure-linux-web-hosting/SKILL.md) | Uma operação Linux foi solicitada explicitamente. | Exige ambiente, permissões, escopo e recuperação definidos. A autorização de uma mudança de aplicação não se estende ao host. |

### Pedidos que você pode adaptar

- **Requisito ainda incerto** — “Use o alinhamento para levantar os critérios de cancelamento de pedidos. Registre decisões abertas e pare antes de editar.”
- **Contrato** — “Use arquitetura para identificar quais clientes dependem do campo atual. Compare uma transição compatível e uma quebra de contrato.”
- **Defeito** — “Reproduza a ordenação incorreta com dois itens. Demonstre a falha antes de corrigir e preserve a ordem de entrada nos empates.”
- **Revisão** — “Revise o PR em relação à branch padrão. Separe riscos técnicos das divergências com os critérios da issue. Não altere arquivos.”
- **Entrega** — “Use Ship para entregar apenas a documentação aprovada por PR. Autorize auto-merge depois de CI verde. Não gere versão nem faça deploy.”

## Os doze papéis

O coordenador escolhe as atribuições pertinentes. Os arquivos de papel não instalam agentes permanentes e não fixam nomes de modelos. A coluna final distingue o que aparece diretamente na CLI da Fábrica dos papéis usados em procedimentos complementares.

| Papel | Responsabilidade | Onde aparece |
|---|---|---|
| [spec-kit-author](../agents/spec-kit-author.md) | Redigir especificação, plano, tarefas, contrato e guia com decisões confirmadas. | `prepare … draft` na rota completa. |
| [requirements-reader](../agents/requirements-reader.md) | Confrontar os documentos com o pedido e apontar inconsistências. | `prepare … requirements`. |
| [architect](../agents/architect.md) | Examinar limites, riscos de compatibilidade e consumidores. | `prepare … architecture`. |
| [test-author](../agents/test-author.md) | Escrever o teste que demonstra a falha esperada. | `request … RED`. |
| [backend-developer](../agents/backend-developer.md) | Implementar o mínimo que satisfaz o teste aprovado. | `request … GREEN` por padrão. |
| [frontend-developer](../agents/frontend-developer.md) | Implementar a interface e conferir estados e experiência de uso. | GREEN quando `implementer` seleciona esse papel. |
| [refactorer](../agents/refactorer.md) | Melhorar a estrutura preservando o comportamento comprovado. | Procedimento de refatoração. Não existe subcomando `refactor` na CLI atual. |
| [integrator](../agents/integrator.md) | Conferir compatibilidade da onda, base e recursos compartilhados. | Papel do procedimento de integração. Para uma fatia local, `integrate` fixa o inventário no núcleo. |
| [deep-reviewer](../agents/deep-reviewer.md) | Examinar a alteração sem herdar as conclusões de quem escreveu. | `review` em instâncias distintas para `technical` e `requirements`. |
| [peer-reviewer](../agents/peer-reviewer.md) | Fazer a revisão independente alternativa com os mesmos critérios. | Substituição justificada para a rodada inteira. |
| [validator](../agents/validator.md) | Executar as verificações e registrar evidência dos controles. | `validate` depois da aprovação dos dois eixos. |
| [host-operator](../agents/host-operator.md) | Executar somente a operação de infraestrutura atribuída. | Procedimento de hospedagem, fora da rota de aplicação. |

### O que pode bloquear uma promoção

- **Revisão.** Os autores não podem revisar o próprio trabalho. Os dois eixos precisam cobrir todos os arquivos atribuídos na mesma revisão. P0 e P1 válidos bloqueiam. P2 e P3 ficam registrados. Confira o [protocolo de revisão](../deep-review/references/fresh-review.md).
- **Validação.** O [validador](../core/validation.mjs) exige os dez controles da [política compartilhada](../tdd-orchestrator/references/quality-policy.md). Testes, rastreabilidade, coerência da especificação, segurança e contrato devem passar. Cobertura, lint, tipos, build e sanidade do Git também exigem resultado. A inaplicabilidade exige justificativa concreta.
- **Revisão desatualizada.** Uma alteração posterior pode invalidar os resultados anteriores. Confira `current.status` na [retomada](paseo.md#5-retomar-sem-duplicar-trabalho). Preserve a base e as provas originais.

## Referências especializadas

| Se o alvo envolve… | Consulte |
|---|---|
| Mudanças de API | [Contratos](../architecture/references/api-contracts.md) e [revisão da especificação](../architecture/references/spec-review.md) |
| Telas e componentes | [Design de interface](../tdd-orchestrator/references/frontend-design.md) e [acessibilidade](../deep-review/references/accessibility.md) |
| React ou Next.js | [Referências React e Next.js](../tdd-orchestrator/references/react-next.md), com `specialties: ["react-next"]` no plano |
| PostgreSQL | [Referências PostgreSQL](../tdd-orchestrator/references/postgresql.md), com `specialties: ["postgresql"]` |
| Dados, permissões e fronteiras de confiança | [Segurança da aplicação](../deep-review/references/application-security.md) |
| Regras de negócio e instruções de trabalho | [Modelagem do domínio](../alignment/references/domain-modeling.md) e [escrita para agentes](../alignment/references/writing-for-agents.md) |

O coordenador seleciona guias a partir da tecnologia observada. Os valores de `specialties` anexam referências às atribuições pertinentes. Não instalam ferramentas ou dependências.
