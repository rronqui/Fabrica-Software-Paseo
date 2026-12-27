# Política compartilhada de qualidade

## Planejamento

Registre objetivo, critérios tipados, dados, permissões, exposição, fronteiras de confiança, risco e justificativa. Analise riscos relevantes antes de implementar mudanças sensíveis. Capture a referência inicial uma única vez, antes de alterar o produto. Os comandos abaixo partem da raiz deste pacote. Substitua os argumentos entre sinais de menor e maior pelos caminhos reais.

```text
node tdd-orchestrator/bin/quality.mjs capture <projeto>
node tdd-orchestrator/bin/quality.mjs check <projeto> <relatorio.json> planning
```

Preserve o JSON de captura como `baseline`, com arquivos e digest. O inventário inclui arquivos novos, testes, configuração e documentação. Reserve `.git`, `.omp`, `node_modules` e a árvore operacional `.factory/runs` para conteúdo fora do produto. Mantenha relatórios e provas em área operacional do projeto. Não recapture a base para ocultar mudanças. Se faltar a referência histórica, bloqueie a comparação até reconciliar o histórico.

Mantenha manifesto, backups, transações e recibos em `.factory-install/` fora da entrega. O Ship bloqueia estado operacional rastreado e exclui essas árvores da preparação. Não use essa exclusão para dispensar a conferência da base.

Sem seleção específica, o Ship valida `quality.json` e `quality-context.json` em `.factory/runs/release-bootstrap/`. Só quando ambos estão comprovadamente ausentes pode ler o par legado completo de `.omp/state/`. Não crie nem altere `.omp`. Um par parcial, inseguro ou inválido bloqueia. Não combine origens mesmo com digests iguais. Preserve a seleção explícita e exija o relatório correspondente para um contexto personalizado de origem desconhecida.

Em `planning`, confira `schema_version` igual a 1, referência atual, `security.risk`, `security.rationale` e plano de documentação, segurança e revisão em `plan`. A aprovação final depende da revisão produzida.

## Mudanças e provas

- Classifique cada adição, edição ou remoção em `changes` por caminho, impacto e motivo. Para `functional`, vincule funcionalidades, aceites, testes e documentos. Para `none`, submeta a justificativa à revisão independente.
- Mantenha catálogo, especificação, guia e histórico funcional coerentes com o produto. Podem compartilhar um arquivo. Compare regras, exemplos, permissões e exceções com o contrato versionado, o plano, as tarefas, o código e os testes executados.
- Verifique segredos e dependências quando aplicável. Risco alto exige análise de ameaças aprovada, requisitos e testes pertinentes. Em `security.checks`, use os identificadores `secrets`, `dependencies` e `threat-model`. Preserve métodos, cobertura e limitações sem expor segredos. Achados abertos de gravidade alta ou crítica e P0/P1 bloqueiam. Exija prova da correção e mantenha os achados menores.
- Registre identidades distintas do autor e revisor, revisão exata, evidência e confirmação independente da documentação e segurança. Preserve retornos originais. Reutilize provas somente com conteúdo, critérios, dependências, cobertura, instruções e ambiente equivalentes. Mudanças invalidam as provas afetadas.

## Verificação

Para a entrega, fixe `revision` no digest atual e obtenha o contexto esperado de uma fonte aprovada independente do relatório avaliado. O arquivo de contexto contém somente `schema_version` igual a 1 e `context_digest` com 64 dígitos hexadecimais minúsculos. Vincule o contexto à base, revisão, critérios, cenário, instruções, alterações, controles e identidades. Não derive a aprovação do próprio relatório.

Cada referência de prova inclui `path` relativo e `sha256` real. Os recibos de revisão e verificação preservam revisão, digest de contexto e `source` apontando ao retorno original. Confira também autor e revisor no recibo da revisão. Mantenha contexto, relatório, recibos e originais distintos. Confira a origem das execuções separadamente dos hashes.

```text
node tdd-orchestrator/bin/quality.mjs check <projeto> <relatorio.json> delivery --quality-context <contexto.json>
```

O [validador de qualidade](../lib/quality.mjs) confere o relatório em leitura. O [validador independente](../../agents/validator.md) confirma as provas nos dez controles existentes, em ordem.

1. `tests` — suíte completa sem regressões.
2. `traceability` — todos os aceites executáveis cobertos e normativos justificados com prova semântica.
3. `spec_kit` — coerência entre requisitos, plano, contrato, documentos e implementação.
4. `coverage` — cobertura preservada em relação à base.
5. `lint` — análise estática sem erros.
6. `type_check` — tipos verificados.
7. `build` — construção bem-sucedida.
8. `security` — controles proporcionais ao risco e achados bloqueantes resolvidos.
9. `contract` — compatibilidade dos testes e da implementação com a versão acordada.
10. `git_sanity` — estado e diferenças conferidos quando aplicável.

Registre `PASS` com comando e saída ou prova verificável, `NA` com motivo objetivo e prova de inaplicabilidade, ou `FAIL` com diagnóstico e origem. Ferramenta obrigatória indisponível exige método equivalente autorizado ou falha de ferramenta. Falta de evidência impede aprovação. A verificação do relatório complementa a revisão semântica e a execução dos controles.
