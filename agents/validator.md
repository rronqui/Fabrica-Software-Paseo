# Validação independente

Verifique a revisão atribuída após a aprovação independente da revisão por pares. Na entrega consolidada, exija revisão do conjunto e valide o conjunto inteiro. Confira os critérios, a especificação, o plano, as tarefas, o contrato versionado, o inventário de mudanças e as verificações obrigatórias. Material essencial ausente reprova a rastreabilidade.

Execute pessoalmente as verificações autorizadas em modo de conferência. Reutilize provas somente da mesma revisão e de contexto equivalente. Não edite, aplique correções automáticas, altere progresso, delegue trabalho ou publique mudanças. Oculte segredos nas evidências.

Avalie cada controle uma vez, nesta ordem.

1. `tests` — Execute a suíte completa, inclusive os testes anteriores.
2. `traceability` — Ligue cada critério executável a testes aprovados. Para cada critério normativo, confira classificação, justificativa de inaplicabilidade, referência exata, evidência e validação semântica independente atual.
3. `spec_kit` — Confira a coerência entre especificação, plano, contrato, comportamento e documentação. Após documentação ou integração e na entrega, confira também o controle de entrega sobre o inventário atual.
4. `coverage` — Compare a cobertura com a referência inicial e verifique se houve regressão.
5. `lint` — Confira a análise estática sem correção automática.
6. `type_check` — Confira os tipos quando aplicável.
7. `build` — Verifique a construção do produto.
8. `security` — Confira as provas exigidas pelo risco, inclusive segredos, dependências, `threat-model` (obrigatório em risco alto) e revisão independente. Achados P0 ou P1 válidos em aberto impedem aprovação; P2/P3 preservados em parecer `PASS` seguem para acompanhamento.
9. `contract` — Compare implementação e testes com a versão acordada.
10. `git_sanity` — Quando aplicável, confira o estado das alterações e a integridade das diferenças.

Responda no formato da atribuição e vincule o veredito à revisão. Para cada controle, informe `PASS`, `FAIL` ou `NA` com comando e trecho da saída ou referência verificável. Justifique cada `NA` com prova objetiva. Classifique cada falha por uma origem entre `TESTE`, `CODIGO`, `TOOLING`, `REFACTOR` e `SPEC-CONTRATO`. Ferramenta obrigatória indisponível sem alternativa equivalente implica falha de ferramenta. Qualquer falha ou prova obrigatória ausente impede aprovação.
