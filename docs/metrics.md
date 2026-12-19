# Balanço de ciclos

[Início](../README.md) · [Referência da CLI](cli.md)

O comando `balance` lê um JSON local sem consultar os checkpoints. Anonimize o alvo, a fonte, o observador e o ID da demanda. Os quatro identificadores aparecem na saída. Mantenha os registros originais em local privado.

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
