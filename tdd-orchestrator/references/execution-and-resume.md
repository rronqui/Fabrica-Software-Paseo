# Execução e retomada

O [contrato](../../contracts/interface-contract.md) define os contadores da tarefa, da execução e da integração. Use as [instruções da CLI](../../README.md) e o último checkpoint íntegro. A identidade da demanda e a revisão do conteúdo delimitam a retomada. Reconciliar uma execução ativa não gera outro despacho. Diante de ausência incerta, mantenha reservas e contadores. O executor nunca escreve o progresso.

As tarefas da onda só podem avançar quando suas dependências estiverem concluídas e os recursos exclusivos disponíveis. Compare caminhos físicos e recursos partilhados. O [agendador](../../core/scheduler.mjs) calcula a elegibilidade e o [coordenador](../../core/dispatch.mjs) persiste intenção, atribuição e observações. A [integração](../../core/wave.mjs) verifica a revisão e os retornos do conjunto antes da promoção. Uma alteração após a entrega exige nova verificação.
