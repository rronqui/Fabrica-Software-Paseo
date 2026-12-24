---
name: retro
description: Registra a triagem após revalidar uma entrega. Em caso de análise, documenta achados e até três propostas verificáveis de melhoria com base em evidências da execução.
---

# Retrospectiva com evidências

Quem conclui a entrega coordena uma única triagem. Na rota local, o TDD autônomo usa o parecer revalidado da onda. Na rota Git, o TDD repassa o resultado ao Ship, que revalida o relatório de entrega com o contexto independente. Consulte o [protocolo](references/protocol.md) e preserve o registro operacional da decisão.

1. Confira o escopo, a execução, a revisão e os retornos de entrega no estado atual. Preserve a opção de não participar. Prova insuficiente deixa a triagem pendente.
2. Registre fontes e motivo. Use os gatilhos de rota completa, primeiro piloto real, falha relevante, retrabalho significativo, intervenção do usuário para destravar a execução e pedido explícito. A rota curta pode dispensar análise quando nenhum gatilho se aplica.
3. Se a triagem requer análise, reconfirme as provas e registre consequência, hipótese de causa e recorrência observada. Produza até três propostas priorizadas, cada uma com evidência, ação, critério verificável e `target: "product"`. Zero propostas é válido.
4. Avalie somente o produto da demanda. Cada achado usa `category: "product"`. Antes de enviar, confronte cada item com o objetivo, os critérios e a evidência do produto entregue. Gestão de agentes, roteamento da equipe, custos da execução, orquestração, ambiente e instruções da Fábrica ficam fora. Quando o produto é a própria Fábrica, uma funcionalidade entregue é elegível. A etiqueta sozinha não comprova pertinência e nenhuma lista de palavras decide. Em dúvida, retire o item e registre a limitação em `limitations` sem copiar o texto excluído.
5. Preserve a entrega e a triagem em seus estados próprios. Com propostas, leia `followUp` na resposta de `retro` ou de `validateRetro` e apresente cada item e sua próxima ação antes de encerrar. A CLI faz o preparo local. Use `retro-issues prepare` apenas para retomar um preparo pendente. Sem checkpoint, siga o procedimento portátil do [protocolo](references/protocol.md). Peça decisão explícita por proposta elegível. Silêncio não autoriza publicação. Registre no relatório a decisão ou pendência por item e só os links confirmados, sem conteúdo privado. A aplicação de uma proposta exige uma demanda própria autorizada, e a criação de issues é do operador humano. [Recomendações](../docs/cli.md#recomendacoes-da-retrospectiva)

[Origem e licenças](SOURCE.md)
