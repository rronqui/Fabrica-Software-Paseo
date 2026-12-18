---
name: deep-review
description: Revisão independente da alteração nos eixos técnico e de requisitos, com rastreabilidade por instância e revisão.
---

# Revisão independente

Fixe a revisão, a base, o inventário de arquivos relativos e as execuções de todos os autores. Prefira [deep-reviewer](../agents/deep-reviewer.md). Se indisponível, registre o motivo e use [peer-reviewer](../agents/peer-reviewer.md) para uma rodada inteira. Sem revisor independente disponível, bloqueie. Use uma instância distinta por atribuição, inclusive entre eixos. Siga as regras de [independência e reuso](references/fresh-review.md) ao preparar o contexto e avaliar a validade da prova.

## Divisão do trabalho

Antes de despachar, registre cada atribuição com `assignmentId` único, `role` da rodada, `axis` e `files`. Use caminhos relativos com barras simples, sem segmentos vazios, ponto ou ponto duplo. Em cada eixo, distribua todos os arquivos exatamente uma vez. Mantenha arquivos relacionados juntos quando possível. Os dois eixos examinam o mesmo inventário.

- Em `technical`, confira comportamento, regressões, efeitos nos consumidores e riscos.
- Em `requirements`, vincule cada aceite à regra aprovada, ao código ou contrato e à prova da revisão. Informe correspondência, divergência ou ausência de verificação. Um teste existente só comprova execução com resultado observado.

Em mudanças de interface, confira [renderização](../tdd-orchestrator/references/frontend-design.md) e [acessibilidade](references/accessibility.md), inclusive prova de teclado e foco. Se o projeto e a alteração justificarem, selecione pelo sintoma a referência de [React/Next](../tdd-orchestrator/references/react-next.md) ou [PostgreSQL](../tdd-orchestrator/references/postgresql.md). Registre tecnologia, versão, motivo, verificação e limites. Dispense guias alheios ao cenário.

## Segurança

Use a [política de qualidade](../tdd-orchestrator/references/quality-policy.md) para confrontar dados, exposição, permissões e controles com o risco justificado. Quando a alteração alcançar uma fronteira da aplicação, consulte a [referência da tecnologia afetada](references/application-security.md). Para risco alto, confirme a análise de ameaças aprovada e os testes pertinentes. Ausência de prova obrigatória ou achado grave aberto bloqueia.

Se houver parecer auxiliar autorizado e compatível, preserve o original, a identidade, a revisão, o método, a cobertura, os limites e a gravidade. Vincule-o à verificação correspondente sem convertê-lo em parecer do revisor independente. Não atribua ao parecer execução de controles que ele não cobriu.

## Parecer e consolidação

Use o formato da atribuição. Preserve o retorno original e associe seu identificador ao `assignmentId` registrado. Obtenha `executionId` da execução observada. O parecer normalizado inclui esses dois IDs, `revision`, `status` (`PASS` ou `BLOCKED`), `evidence` com prova concreta e `findings` como lista, vazia se não houver achados. Um arquivo inacessível ou critério obrigatório sem verificação impede aprovação.

Cada achado contém `title` de até 80 caracteres, `body` com gatilho, impacto e correção mínima, `priority` inteira de 0 a 3, `confidence` de 0 a 1, `file_path` da fatia e intervalo inclusivo de até dez linhas em `line_start` e `line_end`, começando em 1.

Passe `{revision, files, authors, assignments, returns}` a [checkReview](../core/review.mjs), com os IDs de execução dos autores em `authors`. O núcleo rejeita parecer inválido, ausente, duplicado, antigo ou sem independência. **Rubrica obrigatória:** reserve `status: "BLOCKED"` exclusivamente para P0/P1 demonstráveis (defeito de segurança, perda de integridade ou violação de critério obrigatório) ou falta de acesso à base (`findings: []`). Quando restarem apenas achados P2/P3 (melhorias, simetria de testes ou casos de borda secundários), retorne `status: "PASS"` preservando todos os achados em `findings` para triagem de follow-up. Um parecer `BLOCKED` ou qualquer P0/P1 resulta em `ok: false`. Limite de **2 rodadas de correção por P0/P1** na mesma frente (controlado por `reviewRound`/`maxReviewRounds` no núcleo): ao atingir o teto sem convergir, pare de abrir novas fatias de remendo e replaneje a causa raiz com o responsável. Preserve o vínculo com as fontes ao agrupar ocorrências.

[Origem e licenças das referências](references/sources.md)
