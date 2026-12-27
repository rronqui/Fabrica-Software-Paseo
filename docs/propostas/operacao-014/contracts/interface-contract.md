# Contrato de operação do Monitor 0.14.0

Esta é a referência do [complemento](../spec.md). Os formatos abaixo mantêm as interfaces públicas. Os caminhos são relativos à raiz indicada em cada seção. Os exemplos de CLI descrevem mensagens de um adaptador local.

## 1. Instalação e transações

**Chamadores e entradas.** `node install.mjs --dest <diretório existente> [--check|--rollback]` exige destino canônico separado da origem. Omitir o modo instala ou atualiza. O instalador de hooks mantém `--repo` e a regra de autorização de `--allow-external-hooks`. Para hooks internos usa a raiz canônica do projeto. Para externos já admitidos usa o pai do diretório canônico de hooks. Não ampliar a autorização de diretórios externos ou compartilhados.

**Motor compartilhado.** Preservar `inspectTargets(targets, { home })`, `transact(operations, { home, sourceScopes, inspectOnly })`, seus padrões e `windowsHostPath`. A inspeção devolve `targets` com identidade, hash, existência e pai usados nas pré-condições. Inspeção e `--check` não criam diretórios. Uma transação vazia continua válida. JavaScript e PowerShell usam `<home>/.factory-install/transactions/install-<id>` com nome exclusivo. Conservar o protocolo `fs-transaction.windows.v1`, nonce, contagem de operações e distinção entre inspeção e confirmação.

Validar cada componente, identidade dos pais e alvos, confinamento das fontes e mesmo dispositivo antes de publicar. Recusar links inseguros, junções, aliases, trocas e destinos conflitantes. Revalidar antes de restaurar. Só descartar temporários próprios confirmados. Não consultar `.omp/install-transactions` nem admitir a árvore legada como destino gerenciado por manifesto.

**Saída e recuperação.** Manter JSON único em stdout, diagnóstico em stderr e código 1 para divergência ou erro. Resultados por modo incluem `ok`, `mode` e `drift` na conferência, `changed` e `backups` na instalação ou `restored`, `removed` e `preserved` na reversão. Preservar `.factory-install/manifest.json` v1 e `.factory-install/backups/<lote>/<arquivo>`. Retomar `rolling-back` até `rolled-back`. Restaurar original verificado, retirar apenas arquivo próprio ainda idêntico sem original e preservar edição alheia. Repetir a reversão concluída não causa novo efeito. Manter cópias e recibos do Monitor fora da limpeza dos arquivos gerenciados.

## 2. Seleção da qualidade no Ship

**Público.** `setup`, `new`, `plan`, `ship` e consumidores de `validateShipQuality(root, { reportPath, contextPath, required, includeCause, onLosses })`. Na criação, `qualityPolicyVersion` vale 1, `qualityReport` vale `.factory/runs/release-bootstrap/quality.json` e `qualityContext` vale `.factory/runs/release-bootstrap/quality-context.json`. Preservar configuração existente e proteção do índice. Escrever regras de exclusão não requer criar a pasta excluída.

**Precedência.** Aplicar a partir da raiz selecionada, inclusive `--root` de `plan`.

1. `--run <id>` seleciona apenas `.factory/runs/<id>/`. Manter validação do identificador e do vínculo da execução, isolamento, regras de combinação de opções, branch e passagem de responsabilidade quando exigidos. Nunca buscar prova em outra execução.
2. Respeitar `--report` e `--context` de `plan`, `--quality-report` e `--quality-context` de `ship`, parâmetros da API e configuração personalizada. Preservar a precedência original de cada comando e os caminhos relativos seguros. Não substituir escolha explícita que falhou nem completar uma prova parcial com outra origem. Uma referência antiga explícita segura continua utilizável nos termos da interface original.
3. Para o padrão sem seleção específica, inclusive a configuração padrão gerada, decidir pelo par abaixo. Os dois nomes são sempre `quality.json` e `quality-context.json`.

| Presença no padrão atual | Legado em `.omp/state/` | Decisão |
| --- | --- | --- |
| Ambos presentes | Qualquer | Validar somente o atual. Falha bloqueia. |
| Um presente, entrada insegura ou erro ao inspecionar | Qualquer | Bloquear. Link pendente, permissão negada e tipo incorreto não provam ausência. |
| Ambos comprovadamente ausentes | Ambos presentes | Validar o par antigo completo, somente leitura, com as mesmas exigências. |
| Ambos ausentes | Parcial, inseguro ou inválido | Bloquear. |
| Ambos ausentes | Ambos ausentes | Bloquear se a prova é obrigatória. Conservar apenas a dispensa histórica já prevista para fluxo opcional sem política nem seleção explícita. |

**Validação e saída.** `new` preserva a fase `planning` e a reconferência após atualização da base. `plan` exige prova válida e mantém a simulação `PLANNED` sem executar etapas. `ship` e a API preservam `delivery`, contexto independente, revisão, fontes, recibos, revisão técnica e controles de qualidade. Manter `proofDigest` e o vínculo com o contexto em cada reconferência, inclusive na repetição que só edita a descrição. Se a origem ou a aprovação mudar, interromper antes do próximo efeito.

Um par antigo validado produz `legacy: false`. Apenas a dispensa histórica retorna `{ok:true, errors:[], report:null, legacy:true}` e gera o aviso `E_QUALITY_LEGACY` na CLI aplicável. Preservar `ok:false`, erros, causas opcionais, comunicação de perdas e diagnósticos de bloqueio. Nenhum erro habilita a dispensa. Não incluir caminhos de controle em títulos ou descrições. Manter a recusa de estado já rastreado e a exclusão de `.factory/runs/` e `.omp/` da preparação, além das proteções de segredos.

## 3. Integração local do Monitor

**Público e transporte.** `install.mjs` chama `manageMonitor(input, io)` apenas na interação elegível de instalação ou reversão, com arquivos conferidos. Automação, `--check` e falha de arquivos não consultam o host. Preservar `io.run('paseo', argv, 5000)`, `io.ask` e `io.tell`. A leitura exige código zero, resposta não vazia, sem timeout e no formato esperado. `--version` continua independente. Nas demais chamadas, prefixar `--home <home>` quando definido e fixar o diretório confirmado. Manter argumentos separados, sem shell.

| Leitura | Forma admitida e decisão |
| --- | --- |
| `status --json` | Na 0.22.4, `localDaemon:'running'`, `connectedDaemon:'reachable'`, `serverId` válido, `home` real correspondente, `listen:'127.0.0.1:16769'` como exemplo de loopback e `daemonVersion:'0.22.4'`. Preservar também `local:true`, `running:true` e campos anteriores compatíveis. Conferir estabilidade do servidor, diretório, endpoint e versão. Recusar evidência remota ou contraditória. |
| `daemon config get pluginsEnabled` | Sem exigir `--json`, admitir o booleano anterior ou objeto com `source:'configured'`, `path:'pluginsEnabled'`, `set:true` e `value` booleano. Para `set:false` sem `value`, aplicar a regra restrita abaixo. |
| `plugin ls --json` e `plugin ls fabrica-monitor --json` | Array de registros com `id`, `path`, `enabled`, `required`, `status`, `name` e `installation.identity` com `kind:'directory'` e `path`. A forma anterior com `source` permanece válida. A consulta individual exige exatamente o ID pedido. |

**Ausência da chave.** O ensaio informado para 0.22.4 mostrou a chave efetivamente desligada com plugins elegíveis `enabled:true` e `status:'disabled'`. Aceitar `set:false` sem valor nesse cenário confirmado, sem inferir o mesmo de versão desconhecida, inventário inconclusivo ou contraditório. Rejeitar `null`, strings em lugar de booleanos, objeto de outra chave, `set:true` sem valor ou `set:false` com valor. Não persistir um valor para resolver uma dúvida.

**Origem e posse.** Exigir IDs únicos, tipos íntegros e caminhos absolutos de diretório. Quando coexistirem, `source`, `path` e a identidade aninhada precisam concordar em tipo e destino. Nome e versão declarada não provam autoria. Para o Monitor exigir `id:'fabrica-monitor'`, `required:false`, origem própria e caminho exato `<dest>/.factory-install/monitor/<revisão>`. Conferir árvore e bytes, revisão e recibo v1 em `.factory-install/monitor/receipts/<hostKey>.json` vinculado ao servidor e ao diretório. Obter a versão pela cópia verificada quando omitida. Recusar versão informada divergente, registro sem posse ou substituição da cópia.

**Consentimento e efeitos.** Identificar host, versão e ação. Pedir autorização para instalar, atualizar, reativar, desativar ou reverter conforme o estado. Antes de ligar a chave, informar quais outros plugins habilitados poderão iniciar e pedir consentimento distinto. Revalidar os dados após a resposta e antes de cada efeito. Mudança de inventário invalida o aceite correspondente. Recusa inicial não grava cópia, recibo, chave nem registro.

Após autorização, manter a cópia por revisão e o diário com os passos `prepared`, `global`, `registered`, `running`, `disabled` e `restored` conforme a operação. Manter `daemon config set pluginsEnabled true` e `reload --json` apenas quando a resposta exigir recarga e a releitura confirmar a necessidade. Usar `plugin install <cópia> --json` e `plugin enable|disable|remove fabrica-monitor --json` somente sobre o registro próprio conforme a ação. Não modificar preferências alheias nem desligar automaticamente a chave global. Comparar o inventário completo e a consulta individual. Após timeout, observar antes de decidir, sem repetir efeito às cegas. Restaurar a revisão e preferência anteriores somente com prova e autorização.

**Resultado.** Preservar `status` (`active`, `kept`, `skipped`, `pending`, `failed`), `filesOk`, `host`, `enabled`, `globalChanged`, `version`, `running` e `client:'unverified'`. Só confirmar execução com suporte global, registro próprio habilitado e estado `running`. Em `loading` ou dúvida manter confirmação pendente. Não expor stdout ou stderr do host. A situação do Monitor é comunicada separadamente do resultado dos arquivos.
