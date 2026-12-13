---
name: alignment
description: Alinhar objetivo, aceites, risco e modo de entrega antes de implementar ou retomar uma demanda de software.
---

# Alinhamento da demanda

1. Registre o objetivo, ao menos um critério verificável, o escopo autorizado e as restrições de dados e permissões. Reaproveite o que a pessoa responsável já decidiu e verifique no projeto os fatos disponíveis.
2. Liste em `questions` somente as decisões materiais abertas que já podem ser respondidas. Apresente a pergunta e a opção recomendada quando houver. Registre cada resposta em `decisions`, com a pergunta original e a resposta recebida. Demanda completa segue diretamente para o fechamento.
3. Classifique uma mudança localizada, reversível e com verificação clara como `low` para usar a rota `short`. Classifique mudanças de risco relevante como `high` para usar a rota `full`, considerando dependências, migração e fronteiras de confiança. Registre no planejamento a razão da classificação. Escolha o modo de entrega separadamente, conforme a autorização da demanda.
4. Passe `goal`, `criteria`, `risk`, `delivery`, `questions` e `decisions` a `align` no [núcleo](../core/alignment.mjs). Ao retomar a mesma demanda, passe o último alinhamento íntegro como segundo argumento. O núcleo conserva respostas confirmadas, reaplica essas respostas às perguntas e mantém as pendências ainda abertas.
5. Registre o resultado no progresso oficial da execução. Com `BLOCKED`, preserve as pendências e aguarde as respostas antes de encaminhar a implementação. Com `READY`, encaminhe os critérios e decisões ao fluxo correspondente, com os controles de qualidade aplicáveis à rota e ao modo.

`align` calcula o alinhamento em memória. Em modo `local`, a entrega ocorre no diretório de trabalho autorizado, sem inicializar Git, abrir issue ou PR, publicar ou instalar ferramentas. Em modo `git`, o fluxo de entrega verifica o repositório e as permissões antes de qualquer efeito externo. [Contrato de execução](../contracts/interface-contract.md).

[Origem e licença](SOURCE.md).

Em mudanças estruturais, use a [leitura independente](references/comprehension-review.md), o [domínio](references/domain-modeling.md) e a [rota de decisão](references/routing-and-persistence.md) conforme o risco. Ao manter este pacote, consulte [escrita para agentes](references/writing-for-agents.md).
