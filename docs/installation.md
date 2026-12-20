# Instalar a Fábrica

[Início](../README.md) · [Referência da CLI](cli.md) · [Recuperação](recovery.md)

Use Node.js `^20.19.0`, `^22.12.0` ou `>=24.0.0`. Confira com `node --version`. A CLI usa módulos nativos, o pacote é privado no npm e o código é distribuído sob a [licença MIT](../LICENSE).

A coordenação usa a CLI estável 0.8.0 para a operação legada. A v0.9.0 segue como candidata até a publicação autorizada. Para identificar a cópia de desenvolvimento ou de ensaio, leia a versão do próprio pacote com `node bin/factory.mjs --version`.

## Rodar a partir do código

Na raiz da distribuição extraída ou clonada, execute os comandos abaixo. Para uma versão aprovada, use o pacote correspondente da [página de versões](https://github.com/rronqui/Fabrica-Software-Paseo/releases) e confira o hash do arquivo contra a referência aprovada antes de extrair. Em ensaio offline, use a cópia já conferida e disponível localmente.

```sh
node bin/factory.mjs --version
node examples/demo.mjs
```

A demonstração usa o [plano legado](../examples/plano.json), chega a `Preparar RED` e remove o próprio alvo temporário. Para manter uma demanda, use [outro diretório como alvo](paseo.md#1-escolha-onde-trabalhar).

## Manter uma cópia separada

Na raiz da distribuição de origem, crie um destino vazio, dedicado e sem redirecionamentos. O destino precisa existir e ficar fora da árvore de origem, do alvo da demanda e do perfil pessoal. Use o exemplo abaixo apenas onde `../fabrica-local` ainda estiver livre. Execute uma linha por vez e interrompa se a anterior falhar.

```sh
node bin/factory.mjs --version
mkdir ../fabrica-local
node install.mjs --dest ../fabrica-local
node install.mjs --dest ../fabrica-local --check
node ../fabrica-local/bin/factory.mjs --version
```

Antes de instalar, registre a versão exibida pela origem e confira no [manifesto](../package.json) os arquivos esperados para a revisão. Depois da instalação, exija saída 0, `ok: true` e `drift: []` no `--check` executado pela mesma origem. A versão da CLI no destino deve coincidir com a versão lida antes da instalação. O `--check` compara conteúdo com a origem usada e pode apontar sobras gerenciadas. A proveniência vem da conferência do pacote ou da revisão. Arquivos locais fora da lista gerenciada exigem conferência própria.

Antes de atualizar um destino, use a origem da versão ainda instalada para medir a divergência. Preserve separadamente os arquivos locais, o manifesto e os backups de `.factory-install`. A atualização pode substituir arquivos gerenciados ainda distribuídos, guardando cópias de alterações locais nos caminhos de `backups` da saída. Para um arquivo retirado da distribuição, o instalador restaura o original salvo ou remove a cópia criada se o conteúdo ainda corresponder ao instalado. Se houver edição local nesse arquivo, ele mantém a edição. Depois da atualização, use a nova origem para conferir conteúdo e versão.

## Proteger o perfil e a configuração

Mantenha o cadastro pessoal em `.config/fabrica/routing.json` sob o diretório pessoal confiável do operador e fora do alvo. Use arquivos regulares sem links ou redirecionamentos no caminho. Em POSIX, mantenha o perfil e os componentes abaixo dele sob propriedade do operador, sem escrita de grupo ou de outros. No Windows, confira a ACL privada do perfil. Guarde cópia privada da configuração fora da distribuição e do alvo. A política padrão distribuída está em [config/routing.defaults.json](../config/routing.defaults.json). O plano e a configuração do projeto operam dentro dos limites do cadastro aprovado. [Contrato de configuração](../contracts/interface-contract.md#v090-routing-schema)

Para o ensaio offline de abertura, aponte `HOME` em POSIX ou `USERPROFILE` no Windows para um perfil descartável fora do alvo. Copie manualmente o [cadastro fictício](../examples/cadastro-ficticio.json) para `.config/fabrica/routing.json` apenas nesse perfil e use o [plano roteado](../examples/plano-roteado.json). A instalação distribui os exemplos como arquivos. Confira a [consulta fictícia](../examples/consulta.json) sem consultar o catálogo nem acionar o adaptador. O [ensaio local T16 da CLI](cli.md#ensaio-local-t16) detalha `begin`, `status` e `summary` e fornece o JSON de entrada e o comando de `balance`. [Contrato T16](../contracts/interface-contract.md#v090-t16-contrato)

Para `ROUTING_REGISTRY_REQUIRED`, confira se o cadastro existe no perfil escolhido. Para `ROUTING_REGISTRY_UNTRUSTED`, confira o caminho, os links e a proteção do perfil. Para `ROUTING_REGISTRY_INVALID`, confira o JSON e o schema. Em `ROUTING_PLAN_INVALID`, confira o ID e se o plano roteado contém `options`. Cada recusa antecede a abertura do run.

O formato experimental com `modeEvidenceRef` é recusado com `ROUTING_REGISTRY_INVALID` no cadastro ou `ROUTING_CHECKPOINT_INVALID` no checkpoint. Preserve os arquivos e a distribuição original e reconcilie ali qualquer intenção ou pendência antes de abrir execução equivalente. Para usar a candidata, prepare um novo cadastro no formato vigente e uma nova demanda. Os planos 0.8.x com `options` continuam disponíveis. [Compatibilidade e migração](../contracts/interface-contract.md#v090-compatibilidade) · [Recuperação](recovery.md#escolher-a-distribuição-para-retomar)

## Habilitar o uso com agentes

Use apenas cadastro autorizado, mantido pelo operador responsável, com os destinos, IDs nativos de modo e classes de dados aprovados. Informe ao coordenador o caminho da instalação verificada. Antes de enviar pela rota nova, confirme a conexão autorizada e o workspace existente conforme o [guia da CLI](cli.md#simular-e-configurar-o-envio). O [tutorial](paseo.md) cobre a rota legada. Para publicar, configure também Git, GitHub CLI e os [controles do repositório](governance.md).

## Desfazer

Use a mesma distribuição de origem. O comando abaixo corresponde ao destino descartável criado neste guia.

```sh
node install.mjs --dest ../fabrica-local --rollback
```

O comando desfaz os efeitos registrados em `.factory-install/manifest.json`. Para arquivos que ainda correspondem ao conteúdo instalado, ele restaura o original registrado ou remove o arquivo criado pela instalação. Uma atualização mantém a referência ao original dos arquivos que continuam gerenciados. A versão imediatamente anterior pode já ter sido substituída e a CLI pode desaparecer se o destino começou vazio.

Confira `restored`, `removed` e `preserved` mesmo com `ok: true`. `preserved` indica caminhos cujo estado diverge do instalado e do original esperado. Confira os arquivos e as cópias antes de limpar o destino. Conserve o manifesto e os backups. Se a reversão for interrompida e o manifesto ficar em `rolling-back`, preserve o estado, apure o erro e conclua a reversão pela mesma origem antes de reinstalar nesse destino. Para selecionar uma versão específica, use o [ensaio de retorno com o pacote anterior](recovery.md#ensaiar-o-retorno-à-080).
