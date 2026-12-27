# Guia operacional do complemento 0.14.0

Use este guia para interpretar a revisão proposta. Os exemplos descrevem um ensaio com dados fictícios conduzido pelo núcleo. Nenhum comando de instalação ou de host deve ser executado no ambiente real nesta etapa.

## Onde procurar

| Finalidade | Local esperado |
| --- | --- |
| Estado, ensaios e evidências de uma execução | `.factory/runs/<runId>/` no projeto |
| Qualidade padrão do Ship | `.factory/runs/release-bootstrap/quality.json` e `.factory/runs/release-bootstrap/quality-context.json` |
| Manifesto, originais e transações | `.factory-install/manifest.json`, `.factory-install/backups/` e `.factory-install/transactions/` no destino autorizado |
| Cópias e recibos do Monitor | `.factory-install/monitor/<revisão>/` e `.factory-install/monitor/receipts/` no destino |

Não prepare uma pasta `.omp`. Se já houver dados antigos, deixe-os onde estão. Preserve as exclusões de estado e de segredos. Para relatar uma falha, informe o modo, a etapa e a categoria do erro. Omita perfis, credenciais, identificadores privados e saídas brutas.

## Conferir e recuperar arquivos

1. No ensaio, use um destino existente separado da origem. A forma `node install.mjs --dest <destino> --check` deve devolver `mode: "check"`. Uma lista `drift` vazia com `ok: true` indica correspondência. Divergência retorna código 1 sem gravar ou consultar o Paseo.
2. Sem a opção de conferência, a instalação ou atualização informa `changed` e `backups`. Os avisos do Monitor seguem por stderr. Uma resposta positiva sobre arquivos não prova ativação do Monitor.
3. Para interpretar `node install.mjs --dest <destino> --rollback`, compare `restored`, `removed` e `preserved` com os originais fictícios. Se a reversão foi interrompida, confira destino, manifesto e backups antes de retomar o mesmo modo. Um caminho redirecionado, arquivo divergente ou backup inválido exige revisão. Preserve os arquivos em conflito e as cópias em uso.
4. A reversão do registro do Monitor requer decisão própria. Se recusada, o registro e as cópias permanecem e a reversão dos arquivos pode continuar.

## Conferir a qualidade

Após `setup` simulado em projeto novo, confira os dois caminhos da tabela e `qualityPolicyVersion: 1`. Configurações preexistentes permanecem intactas. Na seleção padrão, se houver apenas `quality.json`, a falta de `quality-context.json` bloqueia a operação mesmo com um par antigo válido. Refaça a prova e o contexto independente da mesma revisão pelo fluxo responsável. Não copie um arquivo antigo para completar o par.

Quando os dois arquivos atuais estão ausentes, o Ship pode validar o par completo de `.omp/state/` em leitura. Se a política exigir provas e elas faltarem, o bloqueio permanece. `E_QUALITY_LEGACY` indica a antiga dispensa opcional e não comprova aprovação. Com `--run <id>`, confira somente a execução indicada. Em seleção explícita, corrija a origem indicada se houver erro. No plano simulado, `PLANNED` com etapas `NOT_EXECUTED` indica que nenhum passo de entrega ocorreu.

## Interpretar as duas decisões

No exemplo de CLI 0.22.4, três plugins aparecem no inventário. Dois têm `enabled: true` e `status: "disabled"`. O terceiro está desabilitado. A chave `pluginsEnabled` responde `set: false` sem valor. Nesse cenário confirmado, o suporte global está desligado.

1. Confira o host local e a versão da cópia. A primeira pergunta pede a adesão ao Monitor. A resposta de aceite para uma primeira instalação é `instalar`.
2. Se for necessário ligar o suporte global, confira a lista dos dois outros elegíveis. Eles também poderão iniciar. A segunda resposta é `ligar plugins`. A chave pode continuar ligada mesmo se o Monitor falhar ou for revertido. Enter recusa. Recusar qualquer uma das duas perguntas iniciais preserva a integração sem escrita.
3. Se o host, inventário ou origem mudar, interrompa a decisão e confira novamente. Após timeout, o efeito pode ter ocorrido. Aguarde a reconciliação por leitura do registro e recibo antes de repetir qualquer ação. Uma origem alheia não deve ser removida.
4. `active` com `running: true` confirma o Monitor no host. `pending` ou `failed` exige conferir a CLI, a identidade local, a chave e a origem da cópia. `client: "unverified"` mantém pendente a primeira abertura do painel. No Android, a verificação humana inclui **Configurações > Plugins > Permitir neste dispositivo**.

O [contrato](contracts/interface-contract.md) registra os formatos e limites. As [tarefas](tasks.md) separam as provas do núcleo das verificações humanas pendentes.
