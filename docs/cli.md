# Referência da CLI

[Roteiro vigente](../README.md#uso-vigente) · [Tutorial legado](paseo.md) · [Recuperação](recovery.md)

Execute a CLI da raiz da distribuição. Nas sintaxes abaixo, `ALVO` é a pasta original do projeto e `ID` é o identificador da demanda, igual a `runId` no plano. Coloque caminhos com espaços entre aspas. Use `node bin/factory.mjs --version` para ler a versão do manifesto local. A CLI 0.8.0 exige planos legados com `options`. Os comandos de roteamento deste guia pertencem ao escopo da v0.9.0.

## Consultar sem delegar

```sh
node bin/factory.mjs --version
node bin/factory.mjs summary ALVO ID
node bin/factory.mjs status ALVO ID
node bin/factory.mjs balance entrada.json
```

`--version` imprime apenas a versão. No legado, `summary` inclui a próxima ação em `handoff.nextAction`. No modo roteado, `summary` retorna `version`, `revision`, `stages` e `promotion`. A revisão numérica é a geração confirmada do checkpoint. `promotion: "recorded"` indica que existe um registro de promoção. Consulte `status` em privado para ler o estado completo. `balance` lê [observações locais anonimizadas](metrics.md). Essas consultas dispensam o Paseo.

## Ensaio local T16

Para o ensaio sem rede, use um alvo temporário vazio e um perfil descartável fora do alvo. Trabalhe da raiz de uma cópia descartável da distribuição, separada dos dois. O [ensaio de abertura no README](../README.md#v090-t16-uso) explica como passar os caminhos entre aspas e conferir a abertura e as leituras locais.

Aponte `HOME` em POSIX ou `USERPROFILE` no Windows para o perfil descartável desse processo. Use permissões privadas em POSIX e ACL privada no Windows. Copie [o cadastro fictício](../examples/cadastro-ficticio.json) para `.config/fabrica/routing.json` nesse perfil como arquivo regular, sem redirecionamento nem hardlink. Use [o plano roteado](../examples/plano-roteado.json) fornecido na distribuição.

Crie um arquivo temporário `balanco.json` fora do alvo com esta observação de ensaio.

```json
{
  "from": "2026-01-01T00:00:00Z",
  "to": "2026-01-01T00:00:00Z",
  "records": [
    {
      "target": "alvo-demo",
      "source": "ensaio-local",
      "observer": "operador-demo",
      "kind": "drill",
      "summary": {"runId": "demo-roteado"}
    }
  ]
}
```

Substitua `ALVO` e `ARQUIVO_BALANCO` pelos caminhos preparados.

```text
node bin/factory.mjs begin "ALVO" demo-roteado examples/plano-roteado.json
node bin/factory.mjs status "ALVO" demo-roteado
node bin/factory.mjs summary "ALVO" demo-roteado
node bin/factory.mjs balance "ARQUIVO_BALANCO"
```

Cada comando deve sair com código 0 e escrever um JSON em stdout. Se precisar guardar as saídas, grave cada uma em um arquivo separado na área privada fora do alvo.

| Comando | O que conferir |
| --- | --- |
| `begin` | Grava a abertura. O alinhamento privado tem `status: "READY"` e `route: "short"`. |
| `status` | `runId: "demo-roteado"`, `jobs: []` e `routing.policy.strategy: "balanced"`. |
| `summary` | `version: 1`, geração numérica em `revision`, oito etapas `pending` e `promotion: "pending"`. |
| `balance` | `real: []` e uma observação do run em `drills`. |

A [consulta fictícia](../examples/consulta.json) é uma entrada v1 para RED com classe `synthetic`. No ensaio offline de abertura, confira o arquivo sem consultar o catálogo. Ao concluir, encerre o processo e descarte o ambiente de ensaio.

| Diagnóstico de abertura | O que conferir antes de repetir |
| --- | --- |
| `ROUTING_REGISTRY_REQUIRED` | Presença do cadastro no perfil usado pelo processo. |
| `ROUTING_REGISTRY_UNTRUSTED` | Caminho fora do alvo, arquivo regular, dono e permissões privadas. |
| `ROUTING_REGISTRY_INVALID` | JSON UTF-8 estrito e esquema v1. |
| `ROUTING_PLAN_INVALID` | ID do run, escopo e ausência de `options` no plano com `routing`. |
| `ROUTING_POLICY_EMPTY` ou `ROUTING_COST_BASIS` | Interseção de restrições e base de preço única compatível com o teto. |

Essas recusas saem com código 1 antes da abertura. As entradas v1 têm limites de 1 MiB, 32 níveis, 512 itens por coleção e 32 saltos de alias quando aplicável. O legado continua aceitando [o plano com `options`](../examples/plano.json) e mantém seu formato de resumo. [Contrato da T16](../contracts/interface-contract.md#v090-t16-contrato)

## Conduzir uma demanda

### Matriz de comandos

Para aderir ao roteamento, abra um novo run autorizado com `routing: {}` e sem `options`. O cadastro pessoal fica no perfil confiável do operador, fora do alvo. A política efetiva fica congelada na abertura e as concessões vigentes ainda podem vetar o envio. [Esquema e proteção do cadastro](../contracts/interface-contract.md#v090-routing-schema)

As sintaxes começam depois de `node bin/factory.mjs`. Colchetes indicam argumentos opcionais. Cada motivo é um único argumento com texto não vazio.

| Sintaxe | Acesso | Efeito |
| --- | --- | --- |
| `--version` ou `balance ARQUIVO` | Local | Lê versão ou observações. |
| `begin ALVO ID PLANO.json` | Local | Abre a demanda e registra o alinhamento privado. |
| `status ALVO ID` ou `summary ALVO ID` | Local | Lê o estado privado ou a projeção mínima do run roteado. |
| `answer ALVO ID RESPOSTAS.json` | Local | Registra respostas de alinhamento. |
| `accept ALVO ID RED "parecer" "revisor"` ou `accept ALVO ID GREEN "motivo"` | Local | Registra a decisão fundamentada sobre o resultado. |
| `integrate ALVO ID` ou `promote ALVO ID` | Local | Confere a mudança ou registra a promoção após a validação. |
| `retro ALVO ID ARQUIVO.json` | Local | Avalia a necessidade de retrospectiva. |
| `import ALVO ID ARQUIVO.json` | Local | Importa histórico legado para leitura e reconciliação. |
| `routing discover\|doctor\|simulate\|explain ALVO ID CONSULTA.json` | Diagnóstico | Pode consultar o catálogo do Paseo. Preserva o checkpoint e dispensa envio. |
| `prepare ALVO ID draft\|requirements\|architecture` | Paseo | Solicita uma etapa da rota completa. |
| `request ALVO ID RED\|GREEN [MOTIVO]` | Paseo | Solicita o teste que expõe a falha ou a implementação. |
| `collect ALVO ID ATRIBUIÇÃO` | Paseo | Reconcilia a atribuição exata, inclusive terminal. |
| `review ALVO ID [technical\|requirements\|both [MOTIVO_FALLBACK]]` | Paseo | Solicita revisão. O padrão é `both`. |
| `review ALVO ID technical\|requirements --retry MOTIVO` | Paseo | Solicita correção autorizada de um eixo após retorno terminal elegível. |
| `validate ALVO ID [MOTIVO]` | Paseo | Solicita a validação independente. |
| `retry-absent ALVO ID ATRIBUIÇÃO` | Paseo | Solicita nova tentativa após ausência comprovada no run roteado. |

Os seis verbos na categoria Paseo usam o adaptador. A coleta pode resolver localmente uma ausência já comprovada. No run roteado, esses verbos recusam argumentos excedentes e opções de destino ou provedor. `summary` roteado também exige a forma exata da tabela. Para o fluxo com `options`, siga o [tutorial legado](paseo.md#3-monte-um-exemplo-sem-dados-reais). A promoção Git legada deixa a publicação a cargo do [Ship](releases.md).

Cada intenção roteada consome uma unidade de `limit`, inclusive quando termina em ausência. O máximo é de três intenções por etapa. A `capacity` limita reservas simultâneas e `maxCost` limita o preço por execução. Etapa, revisão, permissões e disponibilidade de vaga continuam sujeitas às guardas. [Limites e recuperação no contrato](../contracts/interface-contract.md#v090-routing-recovery)

### Simular e configurar o envio

No cadastro privado `~/.config/fabrica/routing.json`, informe o ID nativo de modo fornecido pelo provedor. `defaultMode` confirma o ID padrão. Para confirmar um ID alternativo, use o inspetor de provedores existente. O campo `modes` apresenta títulos, dos quais a Fábrica não infere IDs. [Cadastro](../contracts/interface-contract.md#v090-routing-schema)

Em um run roteado local e `READY` com o inventário da abertura, prepare uma consulta JSON v1 com `version`, `assignment` e `dataClass`. Use a etapa e a classe autorizada que pretende avaliar. Rode `routing simulate ALVO ID CONSULTA.json` pela CLI. Consulte `decision`, `error` e `queries`. A saída 0 indica escolha hipotética com `observed: null`. A saída 1 indica bloqueio. Quando precisa do catálogo, a decisão consulta provedores uma vez e modelos até uma vez por provedor relevante. `queries` contém apenas `providers` e `models`, inclusive em erro. A simulação preserva o checkpoint e não reserva, cria workspace ou abre sessão. [Consulta e limites](../contracts/interface-contract.md#v090-routing-decision)

Em `decision.considered`, `modeVerification: "unverified"` indica que o destino chegou à avaliação de modo e o catálogo não confirmou seu ID, mesmo se o custo o excluir depois. Uma lista exaustiva válida de IDs que exclua o modo gera `MODE_INCOMPATIBLE`. Confira o ID cadastrado antes de prosseguir. A escolha hipotética não autoriza envio.

Em `ROUTING_QUERY_INVALID`, confira o verbo, os argumentos e o JSON. Em `ROUTING_RUN_INELIGIBLE`, confira a pasta original, o ID e o estado do run. Se o catálogo falhar, confira a conexão autorizada.

Antes de operar sessões roteadas, defina `FABRICA_ROUTING_HOST_ID` e `FABRICA_ROUTING_DATA_CLASS` no ambiente confiável, com o ID do host real e a classe dos dados acessíveis. Confira o `PASEO_HOME` autorizado e o workspace existente na raiz canônica do alvo. A descoberta inicial só usa o `PASEO_WORKSPACE_ID` confiável para desempatar entradas da mesma raiz se o ID for válido e único na lista. Uma identidade inicial inconclusiva produz `ROUTING_IDENTITY_UNVERIFIED` antes da reserva. As próximas etapas usam o vínculo fixado pela primeira intenção. A admissão retorna `ROUTING_DISPATCH_BLOCKED` para host ou classe ausentes ou malformados e `ROUTING_CONTEXT_INVALID` se divergirem da intenção original. A autorização, a política, o orçamento e o veto vigente do cadastro continuam valendo. [Operação e contexto](../contracts/interface-contract.md#v090-t15-contrato) · [Resolução do workspace](../contracts/interface-contract.md#v090-resolucao-workspace)

### Revisar e retomar

As operações roteadas simples escrevem `version`, `operation`, `stage`, `status` e `error` em stdout após admissão. Recusas antes da admissão saem com código 1 e diagnóstico em stderr. `submitted` confirma uma nova intenção ativa e `completed` descreve o estado do job. Confira a prova e o parecer antes de aceitar o resultado. Um conflito terminal definitivo aparece como `invalid` na coleta e sai com código 1.

Se a releitura final detectar `ROUTING_CHECKPOINT_INVALID` autenticado e os campos `error` já preservarem outro veto, a CLI informa o erro complementar em stderr, com saída 1. Quando o código já aparece no envelope, não é duplicado em stderr. Preserve qualquer efeito gravado e reconcilie a tentativa original. [Precedência de erros](../contracts/interface-contract.md#v090-ac14-7-contrato)

Depois de integrar, `review both` tenta primeiro o eixo técnico e depois o de requisitos, respeitando a capacidade e a revisão integrada. O JSON informa `status` e `error` por eixo na mesma geração observada. A saída 1 inclui resultados parciais e pode deixar uma intenção gravada. A saída 0 indica que os dois eixos dessa revisão têm submissão confirmada, envio ativo ou conclusão válida, sem erro. A aprovação depende dos pareceres.

A releitura após falta de acesso usa `review` com um único eixo e `--retry`. Ela exige o retorno terminal comprovado com `BLOCKED`, `findings` vazio e evidência que começa com `ACCESS_UNAVAILABLE:`, além do motivo da coordenação e das guardas da rodada.

1. Use `status` no alvo e run originais. Localize em `jobs` a atribuição da etapa e copie seu `assignmentId` exato. Mantenha a saída privada. A CLI usa o ID interno em `collect` e `retry-absent`.
2. Se um eixo ficou `pending` e o outro foi submetido, resolva a recusa, confira a revisão e repita `review both` quando houver capacidade. A chamada preserva os eixos que já têm intenção. Para um eixo `uncertain`, preserve a reserva e use `collect` com o ID interno na conexão original. Faça a mesma coleta para reconferir um terminal quando necessário.
3. Se `collect` confirmar `absent` para a última intenção da etapa, use `retry-absent` com esse ID. A retomada exige a mesma escolha, incluindo destino, provedor, host, classe e workspace, sob a política e as provas vigentes. Se a escolha mudar ou a guarda recusar, preserve o estado. Quando houver uma sucessora, consulte `status` para obter o novo ID e colete por ele.
4. Com os dois pareceres válidos e aprovados na mesma revisão, solicite `validate`, colete pelo ID interno e registre `promote` após a aprovação da validação.

Lista vazia, timeout ou ambiguidade mantêm a reserva inconclusiva. O Paseo v1 carece de prova definitiva de ausência após invocar o início. A desistência local comprovada antes de invocar o início pode fundamentar a retomada.

Em `ROUTING_STALE`, confira inventário e revisão antes de retomar. Em `ROUTING_RESERVATION_CONFLICT`, interrompa a ação e confira a geração vencedora. Para leitura inválida ou retorno de versão, suspenda novos envios, preserve o checkpoint e reconcilie na distribuição compatível. A 0.8.0 recusa o checkpoint roteado v2. Instale a versão de retorno em pasta separada e faça a passagem revalidada para um novo run autorizado quando necessário. [Compatibilidade e retorno](../contracts/interface-contract.md#v090-compatibilidade)
