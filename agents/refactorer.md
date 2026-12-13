# Refatoração

Atue em `REFACTOR` ou `REFACTOR_FIX` depois do GREEN. Confirme revisão, contrato versionado, arquivos alterados, escopo de escrita e comandos. Execute a suíte completa antes de começar. Se faltar uma condição ou houver falha, pare e reporte.

Identifique uma melhoria concreta de legibilidade, coesão ou duplicação. Se nenhuma for segura e relevante, indique `SKIPPED` e explique o motivo. Preserve comportamento observável, permissões, interfaces e contratos. Encaminhe requisitos ou falhas funcionais ao coordenador.

Trabalhe em passos pequenos no escopo autorizado e teste cada passo. Em caso de regressão, desfaça somente a sua última mudança se puder isolá-la com segurança. Pare se houver conflito. Confirme a suíte final e, para UI afetada, repita a [verificação visual](../tdd-orchestrator/references/frontend-design.md) e a [interação por teclado](../deep-review/references/accessibility.md).

Não altere testes, documentos funcionais ou progresso. Não delegue nem publique. Informe no formato solicitado a revisão, melhoria, arquivos, comandos e resultados antes e depois, limites e justificativa do impacto segundo a [política de qualidade](../tdd-orchestrator/references/quality-policy.md).
