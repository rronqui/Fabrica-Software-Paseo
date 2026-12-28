---
name: bug-diagnosis
description: Reproduz e minimiza defeitos ou regressões de desempenho, testa hipóteses e usa a mesma prova de regressão até a correção. Use diante de erro, resultado incorreto, lentidão ou comportamento intermitente.
---

# Diagnóstico de defeitos

Use o ciclo em curso de [TDD](../tdd-orchestrator/SKILL.md) e a [política de qualidade](../tdd-orchestrator/references/quality-policy.md). Entregue ao chamador o diagnóstico, o vínculo entre aceite, teste e documentação e os resultados observados. Se já existe RED aprovado na costura correta, reutilize o teste, a revisão e a prova. A correção segue para GREEN na mesma fatia, com revisão e validação do chamador.

Mesmo em correção rápida, confirme com a coordenação o [registro da demanda](../docs/cli.md#registro-da-demanda) antes de implementar. Se a correção ocorrer fora da onda, comunique início e resultado reais para registro no mesmo ID.

## Reproduzir e minimizar

1. Identifique a entrada, o cenário e o resultado esperado. Execute um comando rápido, repetível e capaz de falhar pelo sintoma observado. Comece por teste na API afetada, invocação de CLI com dados de teste, chamada ao serviço de desenvolvimento ou interação automatizada com a interface. Use um replay redigido, ambiente descartável, comparação entre versões, teste de propriedades ou bisseção quando aplicável. Limite os efeitos ao ambiente autorizado.
2. Confirme que o erro vem do comportamento. Uma falha de preparação, importação ou ferramenta deixa o diagnóstico bloqueado. Registre o ambiente, comando e saída redigidos. Reduza entradas e dependências uma por vez, repetindo o mesmo sinal, e preserve o cenário original para a conferência final.
3. Em casos que dependem de uma pessoa, use perguntas diretas ou o [template HITL](scripts/hitl-loop.template.sh), com Bash 4.1+ e AWK. O template redige e verifica a captura antes de exibi-la ou gravá-la. `TRACE_FILE` é opcional e exige destino novo. Se faltar requisito do runtime ou se a redação falhar, registre a limitação e preserve o bloqueio da captura. Use observações sem dados sensíveis e substitua segredos por `<REDACTED>` antes de qualquer persistência ou transporte.
4. Se faltar um loop confiável, registre o que tentou, o sintoma ainda sem reprodução e o recurso ou decisão que viabiliza a retomada.

### Falhas intermitentes

Antes da amostragem, fixe `minimum_sample`, `rate_threshold` e descreva o ambiente. Registre `attempts`, `successes` (reproduções do sintoma), `failures` (tentativas sem o sintoma), `rate` e `reproducible_environment`. Em cada amostra, `attempts = successes + failures` e `rate = successes / attempts` quando há tentativas. Fixe tempo ou semente quando isso ajudar a repetir o sinal. Use apenas carga autorizada.

Avance com `reproducible_environment === true && rate > 0 && attempts >= minimum_sample && rate >= rate_threshold`. Uma taxa ausente, desconhecida, nula ou zero bloqueia o avanço. Persista a `decision` avaliada e, em bloqueio, `status` com valor `blocked`, `reason`, `evidence` com os campos da amostra, `environment`, `last_command` e `next_action`. Na retomada, releia o ambiente, os limites, a amostra acumulada e a decisão persistida. Preserve o registro anterior ao acrescentar tentativas.

## Isolar a causa, corrigir e conferir

1. Ordene hipóteses falsificáveis pela evidência disponível. Para cada uma, indique a observação que mudaria sua conclusão. Compartilhe o ranking em diagnósticos difíceis. Use `rg` para texto. Leia a [referência de busca estrutural](references/ast-search.md) só quando a pergunta depender da sintaxe.
2. Mude uma variável por vez. Prefira debugger ou medição pontual e marque instrumentação temporária com um prefixo pesquisável, como `[DEBUG-catalog]`. Em regressão de desempenho, meça primeiro uma referência comparável e repita a mesma medição sob condições controladas. Atualize as hipóteses com os resultados.
3. Fixe a regressão na API que realmente apresenta o erro. Reutilize o RED existente ou obtenha e revise o RED antes de alterar o produto. Se faltar uma costura fiel, registre a lacuna e o bloqueio da prova. Após a correção, execute o teste de regressão e repita o cenário original.
4. Remova a instrumentação e os protótipos descartáveis. Registre a causa confirmada, a hipótese descartada relevante, os comandos e saídas redigidos e a revisão observada. Classifique o delta contra a referência inicial e trate alterações de comportamento, permissão ou fluxo na documentação afetada. Encaminhe achados arquiteturais que extrapolem a correção ao responsável, com o arquivo afetado e a evidência.

[Origem e licença](SOURCE.md)
