---
name: retro
description: Registra a triagem após revalidar uma entrega. Em caso de análise, documenta achados e até três propostas verificáveis de melhoria com base em evidências da execução.
---

# Retrospectiva com evidências

Quem conclui a entrega coordena uma única triagem. Na rota local, o TDD autônomo usa o parecer revalidado da onda. Na rota Git, o TDD repassa o resultado ao Ship, que revalida o relatório de entrega com o contexto independente. Consulte o [protocolo](references/protocol.md) e preserve o registro operacional da decisão.

1. Confira o escopo, a execução, a revisão e os retornos de entrega no estado atual. Preserve a opção de não participar. Prova insuficiente deixa a triagem pendente.
2. Registre fontes e motivo. Use os gatilhos de rota completa, primeiro piloto real, falha relevante, retrabalho significativo, intervenção do usuário para destravar a execução e pedido explícito. A rota curta pode dispensar análise quando nenhum gatilho se aplica.
3. Se a triagem requer análise, reconfirme as provas e registre consequência, hipótese de causa e recorrência observada. Produza até três propostas priorizadas, cada uma com evidência, ação e critério verificável. Zero propostas é válido.
4. Preserve a entrega e a triagem em seus estados próprios. A aplicação de uma proposta exige uma demanda própria autorizada.

[Origem e licenças](SOURCE.md)
