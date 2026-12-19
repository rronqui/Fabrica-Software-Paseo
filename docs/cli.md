# Referência da CLI

[Início](../README.md) · [Tutorial completo](paseo.md) · [Retomar uma execução](recovery.md)

Na raiz da Fábrica, execute `node bin/factory.mjs AÇÃO ALVO ID [argumentos]`. Use a pasta original do projeto como `ALVO`. Escolha um `ID` único para a demanda, igual a `runId` no plano. Coloque caminhos com espaços entre aspas. A CLI imprime JSON para as ações de demanda e encerra com código 1 em caso de erro.

## Consultar sem delegar

```sh
node bin/factory.mjs --version
node bin/factory.mjs summary ALVO ID
node bin/factory.mjs status ALVO ID
node bin/factory.mjs balance entrada.json
```

`--version` imprime apenas a versão. `summary` mostra a próxima ação e `status` traz os detalhes privados da execução. `balance` lê [dados locais anonimizados](metrics.md).

## Conduzir uma demanda

A tabela mostra os argumentos **após** o ID. Siga o [exemplo com arquivos e permissões](paseo.md#3-monte-um-exemplo-sem-dados-reais) antes de enviar trabalho. Cada envio depende da autorização, do orçamento e da etapa atual.

| Ação | Argumentos | Resultado ou efeito |
| --- | --- | --- |
| `begin` | `PLANO.json` | Registra o plano e preserva a base. |
| `answer` | `RESPOSTAS.json` | Atualiza o alinhamento com as respostas. |
| `prepare` | Etapa do planejamento | Solicita o trabalho preparatório da rota completa. |
| `request` | `RED` ou `GREEN` | Solicita o teste que expõe a falha ou a implementação. |
| `collect` | ID da atribuição | Reconcilia o retorno do agente. Consulte `handoff.jobs` antes de repetir. |
| `accept` | `RED "parecer" "revisor"` ou `GREEN "motivo"` | Registra a decisão fundamentada sobre o resultado. |
| `integrate` | — | Confere o conjunto da mudança antes da revisão. |
| `review` | `technical`, `requirements` ou `both` | Solicita revisão em um ou nos dois eixos. O padrão é solicitar os dois. |
| `validate` | — | Solicita a validação independente. |
| `promote` | — | Registra a promoção da revisão aprovada no modo escolhido. |
| `retro` | Arquivo JSON | Avalia a necessidade de retrospectiva. |
| `import` | Arquivo JSON | Importa histórico legado para consulta e reconciliação. |

A promoção Git deixa a publicação a cargo do [Ship](releases.md). Para conferir detalhes de reenvio, restrições de escopo e formato das entradas, consulte o [contrato](../contracts/interface-contract.md) e a [implementação da CLI](../bin/factory.mjs).
