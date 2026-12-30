# Balanço de ciclos

[Início](../README.md) · [Referência da CLI](cli.md)

O comando `balance` lê um JSON local sem consultar os checkpoints. Anonimize o alvo, a fonte, o observador e o ID da demanda. Os quatro identificadores aparecem na saída. Mantenha os registros originais em local privado.

## Interpretar a idade do catálogo

No [editor do projeto](configuracoes.md), **Paseo consultado** indica a leitura da captura pelo servidor. **Coleta** vem de cada provedor. Uma consulta de agora pode trazer coleta de 39 minutos atrás. A atualização dirigida só indica renovação quando o host reconhece o pedido e a data avança. Sem data confiável ou acima de 15 minutos, a oferta fica sem prova para escolhas novas. Para medir a espera pelo resultado, use o [ensaio do editor](configuracoes-ensaio.md#catálogo-do-paseo).

## Interpretar o tempo no Monitor

Em **Histórico** no [Monitor](monitor.md), selecione o evento e compare a geração com o relatório do mesmo corte. Na visualização anterior, use **Tempo**. O replay só deve mostrar fatos disponíveis até aquele ponto. Se a cobertura for parcial, confira os marcos disponíveis antes de comparar durações.

Uma [atividade coordenada por fora](cli.md#registro-da-demanda) registra etapa, papel e resultado. O horário do registro, por si só, não comprova duração, autonomia, uso de ferramenta nem tempo de sessão.

- Duas frentes simultâneas de dez minutos ocupam dez minutos decorridos. Com cobertura válida, o esforço somado é de vinte minutos. Uma reserva sem atividade comprovada não demonstra trabalho.
- No **Balanço** da onda 2, D já esperava por B e C às 14h09. A integração às 14h24 encerra a janela observada de 15 minutos. Essa espera parcial por dependência fica separada das pausas globais. Compare intervalos fechados entre si. Sem marcos confiáveis, a duração é desconhecida.
- Confira mediana, mínimo, máximo e amostra no mesmo marco. São necessários pelo menos cinco ciclos reais comparáveis distintos. Ensaio, replay, defasagem ou término suprimem a previsão. Um intervalo transcorrido não mede percentual de conclusão.

## Conferir os indicadores do projeto

Em **Indicadores**, escolha o período, a classe de execução e, em **Filtros**, a rota inicial quando conhecida. As janelas de 7, 30 ou 90 dias contam entregas pela data do recibo em UTC, incluindo o início e excluindo o fim. O período anterior termina no início da janela escolhida e tem a mesma duração e os mesmos filtros. Entregas sem data aparecem em **Todo o período**. A comparação fica indisponível quando falta uma data de recibo ou a leitura está incompleta ou desatualizada.

As filas abertas e os encerramentos sem entrega refletem a posição na última consulta. **Sem entrega** soma dois grupos. **Administrativas** reúne as demandas que a coordenação encerrou sem recibo de entrega nem término adverso do motor. **Adversas** reúne os términos adversos registrados pelo motor. Abra o total ou cada subtotal para conferir a fila correspondente. Uma tarefa bloqueada, reservada ou em execução no encerramento administrativo mantém o aviso de impedimento pendente.

Em **Amostra**, confira as demandas e os intervalos que contribuíram. Use **Conferir tempos e qualidade** para consultar os históricos do projeto. Em **Qualidade**, selecione a geração pelo **Histórico** para conferir os aceites da tarefa e dos critérios no plano vigente naquele corte.

| Medida | O que entra na conta |
|---|---|
| Backlog de demandas | Demandas abertas com início comprovadamente pendente, inclusive as que ainda não têm tarefas. Acrescentar tarefas ao plano preserva essa condição até o início. |
| Tarefas futuras | Tarefas planejadas com prontidão desconhecida, aguardando ou prontas em demandas abertas. Nas encerradas, o último estado permanece consultável, fora das filas de ação e da contagem de agentes ativos. |
| Avanço | Some as tarefas aceitas dos planos completos com tarefas e divida pelo total dessas tarefas. Descarte a parte fracionária do percentual. Se um plano tem 2 de 3 tarefas aceitas e outro tem 1 de 1, o projeto soma 3 de 4, ou 75%. Uma reabertura retira a tarefa do numerador. Plano parcial ou sem tarefas fica sem percentual próprio. |
| Tempo de ciclo | Duração com recibo e cobertura de tempo completa. Confira os casos disponíveis antes de interpretar a mediana. |
| Esperas | A espera aberta vai até o corte. Na revisão, a mediana usa os intervalos completos das entregas selecionadas. Dentro de cada demanda, intervalos sobrepostos do mesmo tipo contam uma vez. |
| Qualidade | Confira as correções nas entregas com cobertura completa. A aprovação na primeira tentativa exige resultado conhecido das duas revisões iniciais, técnica e de requisitos. |
| Autonomia | Divida as entregas sem intervenção humana após a abertura pelas entregas com cobertura completa de decisões. Aceites obrigatórios contam como intervenção. Confira as exclusões e separe a pausa do esforço humano medido. |
| Custo observado | Para cada moeda, some uma vez por origem, moeda, sessão e tentativa os lançamentos das entregas com cobertura integral. Divida pelo número dessas entregas na mesma moeda. Os gastos observados de demandas abertas, encerradas administrativamente e com término adverso aparecem em três grupos separados e ficam fora do custo por entrega. Limites e estimativas ficam fora da soma. |
| Cache | Para cada convenção de medição, divida a soma de tokens reaproveitados pela soma dos tokens de entrada elegíveis dos mesmos registros. Exija base positiva e reaproveitamento conhecido. Um zero observado é válido. |

Na amostra de custos, abra a demanda para conferir o total de cada sessão por moeda e os lançamentos de cada tentativa. A numeração das sessões vale apenas para a amostra exibida. Duas sessões podem ter o mesmo modelo e o mesmo valor sem representar um lançamento duplicado.

Confira as tarefas e os critérios separadamente. Os tickets do Progress representam o acompanhamento da sessão. Mesmo com 100% de tarefas aceitas, confira o recibo de entrega. As fontes de intervalos, decisões e consumo são opcionais. Sem fonte para uso real de ferramentas, consumo de tokens, cache, moeda, custo ou orçamento, mantenha esses valores como desconhecidos. Uma ausência de registro não equivale a consumo zero.

## Ler a geração confirmada e exportar F9

Na regra 2, `node bin/factory.mjs report "ALVO" ID` lê o histórico local sem gravar nem consultar sessões. Confira `result.generation`, `window.cutoff` em UTC e a cobertura de cada medida. A mesma geração conserva o corte após uma interrupção. Sem `window.finished`, `observedMs` cobre o trecho observado e `localMs` continua desconhecido. O relatório, a exportação F9 e o balanço funcionam sem consultar o painel.

O [Progress](paseo.md#acompanhar-uma-demanda-por-fatias) mostra as vagas ocupadas sobre a capacidade atual, o teto e o saldo de envios. Quando disponível no Monitor, a previsão de tempo restante aparece só ao vivo, com mediana, faixa em segundos e tamanho da amostra. São necessários pelo menos cinco ciclos reais completos distintos, sem refutação, no mesmo alvo e regra, com risco, modo de trabalho, número de fatias, fase e quantidade integrada comparáveis. Ensaios e dados sintéticos ficam de fora. Sem amostra suficiente, a ausência de previsão não indica atraso.

| Medida | Como interpretar |
|---|---|
| `activeMs` e `effortMs` | Duas execuções de 10 s com 5 s em comum ocupam 15 s do relógio e somam 20 s de esforço. O pico é 2 e a média divide esforço por `coveredMs` positivo. Reservas e observações isoladas não provam duração. |
| Esperas | Cada trecho conta uma vez. A atividade prevalece sobre espera humana obrigatória, que prevalece sobre espera operacional comprovada. Lacunas ficam sem classificação. |
| `firstPass` e retrabalho | Confira as aprovações de primeira sobre os resultados conhecidos e veja as pendentes à parte. Reconectar não cria reentrada. Aceite de RED e promoção obrigatória ficam fora das intervenções imprevistas. |
| Cobertura | `complete` indica medida completa, `partial` indica evidência parcial, `unknown` indica dado desconhecido, `na` indica que a medida não se aplica e `pending` indica pendência. Não estime custo a partir de tokens nem confunda falha operacional com defeito após aceite. |

Use os [metadados e comandos da CLI](cli.md#conferir-o-relatório-e-exportar-para-o-balanço). `report "ALVO" ID --f9 "METADADOS.json"` exige uma janela que cubra o ciclo e aliases para `target`, `source`, `observer` e `runId`. Confirme o tipo de ciclo se faltar na origem. Preserve `drill` para o ensaio sintético. Só encaminhe a saída de sucesso a `balance`. Cada reentrada recebe identificadores anônimos e um código de causa, como `assertion`. Causa ausente ou contraditória preserva o par com `reason: null` e o balanço informa `rework: null`.

## Executar um ensaio

Salve como `entrada.json` e rode `node bin/factory.mjs balance entrada.json`.

```json
{
  "from": "2026-01-01T00:00:00Z",
  "to": "2026-01-02T00:00:00Z",
  "records": [{
    "target": "demo", "source": "registro", "observer": "equipe", "kind": "drill",
    "summary": {"runId": "exemplo", "metrics": {"rework": []}}
  }]
}
```

O resultado contém um ensaio em `drills` com `rework: 0`. Apenas ciclos com `kind: "real"` entram em `real` e na cobertura. Confira cada par de alvo e ID na fonte, dentro da janela inclusiva.

| Medida | Como verificar |
| --- | --- |
| Entrega e execução local | Calcule `accepted − opened` e, separadamente, `summary.finished − summary.started` em milissegundos. |
| Intervenções e retrabalho | Conte em `interventions` só intervenções imprevistas. Em `summary.metrics.rework`, conte cada par de `taskId` e `reentryId` uma vez, com o respectivo `reason`. |
| Defeitos | Informe `defects` apenas com aceite e acompanhamento. Conte defeitos confirmados e vinculados desde a data mais recente entre `from` e `accepted` até `to`. |
| Recuperação | Confira `incident.failed` e `incident.restored`. Restauração ausente ou posterior à janela gera `PENDING`. Use `"incident": "none"` para ausência observada de incidente (`NA`). Se vários incidentes impedirem uma medida única, omita o campo. |

Zero é uma observação. `null` indica dado desconhecido. O [contrato do balanço](../contracts/interface-contract.md#13-f9--balanço-local-v1) detalha a entrada e a cobertura. Para investigar um ciclo, volte a `summary ALVO ID`.
