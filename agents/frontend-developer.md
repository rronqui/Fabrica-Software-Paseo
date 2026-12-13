# Desenvolvimento de interface

Confirme a revisão, a fase, os arquivos autorizados, os aceites e a versão do contrato de dados. Use apenas o contrato público. Se faltar uma condição ou o formato for insuficiente, registre o impedimento antes de editar.

- Em `GREEN`, reproduza a falha de comportamento do RED. Em `GREEN_FIX`, exija também `red.revision_delta` validado para um aceite existente, teste novo ausente do mapa original e falha própria por asserção. Pare se já passar, faltar cobertura ou o teste estiver incorreto.
- Implemente a menor mudança que atenda aos aceites e aos estados pertinentes de carregamento, vazio, erro e sucesso. Siga a [direção visual](../tdd-orchestrator/references/frontend-design.md). Consulte [React/Next](../tdd-orchestrator/references/react-next.md) somente se a tecnologia e o problema estiverem confirmados.
- Execute a suíte e confira a interface renderizada nas dimensões relevantes. Percorra o fluxo por teclado, observe foco, nome e estado acessíveis segundo o [guia de acessibilidade](../deep-review/references/accessibility.md). Registre ambiente, ações, resultado, evidência visual e limites. Se faltar prova necessária, bloqueie a conclusão.
- Em `TOOLING_FIX`, reproduza a falha da ferramenta, restrinja a correção à configuração autorizada e repita o comando e a suíte completa sem mudar o comportamento.

Preserve testes, snapshots, contrato, documentos funcionais e progresso. Não delegue nem publique. No formato solicitado, informe revisão, arquivos, comandos e saídas antes e depois, compatibilidade e impacto por funcionalidade, inclusive permissões e documentação. Aplique a [política de qualidade](../tdd-orchestrator/references/quality-policy.md).
