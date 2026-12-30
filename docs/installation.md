# Instalar a Fábrica

[Início](../README.md) · [Referência da CLI](cli.md) · [Recuperação](recovery.md)

Use Node.js `^20.19.0`, `^22.12.0` ou `>=24.0.0`. Confira com `node --version`. O pacote é privado no npm e o código é distribuído sob a [licença MIT](../LICENSE). Para consultar o Monitor, a CLI usa o cliente incluído na distribuição.

## Coexistência com a política 3

Para usar planos locais v2 sem substituir uma instalação anterior, execute `node bin/factory.mjs` na raiz da distribuição compatível. O [guia de migração](propostas/guia-0.11.0.md) contém exemplos fictícios. Prepare manualmente `~/.config/fabrica/factory.json` fora do alvo, com uma conta comum. Compare os destinos e os limites com o cadastro anterior antes de enviar trabalho. A instalação não cria nem converte cadastros.

Preserve a distribuição anterior e `routing.json`. Para voltar ao fluxo antigo, use o formato anterior nos trabalhos novos. Reconcilie os trabalhos iniciados no leitor compatível com a política gravada. Aplique revogações em ambos os cadastros enquanto coexistirem.

Identifique a distribuição com `node bin/factory.mjs --version`. O comando lê o [manifesto](../package.json) da cópia em uso. Para retomar registros existentes, confira a [compatibilidade do formato](recovery.md#compatibilidade).

### Configurar a condução local

Para conferir o [plano de uma fatia](../examples/plano-012.json) sem enviar trabalho, use uma pasta de teste fora da distribuição com um módulo fictício `filtro.mjs`, por exemplo `export const filtrar = clientes => clientes`. Reserve `filtro.test.mjs` para o teste. No processo do ensaio, aponte `HOME` no POSIX ou `USERPROFILE` no Windows para um perfil descartável fora do alvo e da distribuição. Salve o primeiro bloco JSON do [guia](propostas/guia-0.11.0.md#cadastro-fictício-para-uma-nova-instalação) em `.config/fabrica/factory.json` desse perfil, em UTF-8 sem BOM. Conserve o modo `shared` e omita `autonomy`. Execute `node bin/factory.mjs config validate` e siga o [ensaio manual](../README.md#abrir-e-retomar-uma-demanda-por-fatias).

Para uso autorizado, guarde antes uma cópia privada do cadastro anterior. Na raiz de `factory.json`, `autonomy` admite `manual` (padrão), `advance` ou `recover`. O plano não pode definir esse campo. Confira o modo, destinos e limites em `config preview` antes da abertura. O teto inicial permanece fixo. Uma redução vale imediatamente e levantar a restrição exige nova chamada para voltar a avançar. Os comandos manuais mantêm suas próprias verificações. Veja as [condições para envio](cli.md) e o [retorno seguro](recovery.md#escolher-a-distribuição-para-retomar).

## Rodar a partir do código

Na raiz da distribuição extraída ou clonada, execute os comandos abaixo. Para uma versão aprovada, use o pacote correspondente da [página de versões](https://github.com/rronqui/Fabrica-Software-Paseo/releases) e confira o hash do arquivo contra a referência aprovada antes de extrair. Em ensaio offline, use a cópia já conferida e disponível localmente.

```sh
node bin/factory.mjs --version
node examples/demo.mjs
```

A demonstração usa o [plano legado](../examples/plano.json), chega a `Preparar RED` e remove o próprio alvo temporário. Para manter uma demanda, use [outro diretório como alvo](paseo.md#1-escolha-onde-trabalhar).

## Preparar a análise local

A instalação começa com a memória desligada. Para conferir a cópia sem abrir uma demanda, siga o [exemplo de impacto](cli.md#v013-analise-local) com uma pasta descartável e o pedido fora dela. Confira se o mapa identifica o formulário na linha 1. O levantamento funciona offline com permissões comuns, sem Git, cadastro de roteamento, sessão ou índice.

Para ativar a memória em um projeto, o responsável revisa a finalidade, os trechos, a edição das fontes, o alcance e o reuso entre sessões. Exclua credenciais, dados pessoais, conversas e registros privados. Guarde manifesto e consultas em área privada fora do produto e da instalação. Confira se a área operacional `.factory/runs` do alvo fica fora do controle de versão e da distribuição. Preserve qualquer demanda antiga que já ocupe `.memory-v1`.

1. Confirme por canal independente a raiz física, o manifesto aprovado, sua vigência e eventuais revogações. Repita essa conferência a cada sessão.
2. Siga o [modelo da CLI](cli.md#v013-analise-local) para fornecer `FABRICA_MEMORY_CONFIRMATION` somente ao processo de `memory rebuild` autorizado. Para `memory query`, use confirmação específica dessa ação. Nunca salve o valor no perfil ou no projeto.
3. Em outra sessão confirmada, consulte sem reconstruir. Se mover ou copiar o projeto, reveja a autorização e reconstrua para a nova raiz. Sem confirmação, continue com a leitura direta autorizada.

Antes de atualizar ou desfazer uma instalação, identifique as demandas com mapa e preserve uma cópia compatível para [retomada e retorno](recovery.md#escolher-a-distribuição-para-retomar). Confira a origem da distribuição, o caminho explícito do executável e a versão. Em uma revisão anterior à publicação, o número do pacote sozinho pode não distinguir as funcionalidades presentes.

## Manter uma cópia separada

**Instale apenas uma distribuição de confiança.** A instalação interativa da distribuição completa integra o editor `fabrica-config` e o [Monitor](#decidir-sobre-o-monitor-no-host) no host local. Ambos executam código com o acesso da conta do host. Confira a origem, a revisão e a presença de `plugins/fabrica-monitor/server/reader.js` e `adapters/monitor-client.cjs`. Quem prepara a distribuição gera esses arquivos com `npm run build:monitor`. O usuário instala a cópia pronta uma vez por host e verifica o acesso em cada cliente.

Na raiz da distribuição de origem, crie um destino vazio, dedicado e sem redirecionamentos. O destino precisa existir e ficar fora da árvore de origem, do alvo da demanda e do perfil pessoal. Use o exemplo abaixo apenas onde `../fabrica-local` ainda estiver livre. Execute uma linha por vez e interrompa se a anterior falhar.

```sh
node bin/factory.mjs --version
mkdir "../fabrica-local"
node install.mjs --dest "../fabrica-local"
node install.mjs --dest "../fabrica-local" --check
node "../fabrica-local/bin/factory.mjs" --version
```

Antes de instalar, registre a versão exibida pela origem e confira no [manifesto](../package.json) os arquivos esperados para a revisão. Depois da instalação, exija saída 0, `ok: true` e `drift: []` no `--check` executado pela mesma origem. A versão da CLI no destino deve coincidir com a versão lida antes da instalação. O `--check` compara conteúdo com a origem usada e pode apontar sobras gerenciadas. A proveniência vem da conferência do pacote ou da revisão. Arquivos locais fora da lista gerenciada exigem conferência própria.

Antes de atualizar um destino, use a origem da versão ainda instalada para medir a divergência. Preserve separadamente os arquivos locais, o manifesto e os backups de `.factory-install`. A atualização pode substituir arquivos gerenciados ainda distribuídos, guardando cópias de alterações locais nos caminhos de `backups` da saída. Para um arquivo retirado da distribuição, o instalador restaura o original salvo ou remove a cópia criada se o conteúdo ainda corresponder ao instalado. Se houver edição local nesse arquivo, ele mantém a edição. Depois da atualização, use a nova origem para conferir conteúdo e versão.

## Configurar o editor no Paseo

O catálogo usa o mesmo plugin `fabrica-config`. A instalação preserva projetos existentes e não concede destinos. Em cada cliente, confira **Modelos e dados → Explorar Paseo** em uma pasta autorizada. Compare os horários da consulta e da coleta. Se aparecer **Somente cadastro**, verifique a versão instalada no host e o acesso da conta. Use o [assistente de concessão](cli.md#reservar-destinos-no-projeto) só para reservar um destino novo. Antes de reverter o pacote, confira a [compatibilidade do acervo](recovery.md#retornar-ao-formato-anterior-do-projeto).

Use a CLI e o host locais do Paseo a partir de 0.23.0, conforme o [manifesto do editor](../plugins/fabrica-config/paseo-plugin.json). O Monitor mantém seu mínimo próprio. O editor e a CLI da Fábrica precisam usar o mesmo perfil do sistema. Confira o caminho das skills e use a CLI da cópia instalada. Um binário antigo executado diretamente pode ignorar políticas por projeto. Mantenha restrições críticas também nas fontes que esses leitores reconhecem.

Quando o lançador do npm no Windows for um `.cmd` ou a CLI do Desktop tiver outra versão, defina `FABRICA_PASEO_CLI` no processo de instalação com o caminho absoluto até `node_modules/@getpaseo/cli/bin/paseo` de um pacote confiável. O instalador confere o nome e a entrada declarados em `package.json` e chama o arquivo diretamente com Node. O pacote `@getpaseo/cli` 0.23.0 requer Node 22.16.0 ou posterior. Se precisar escolher o diretório do host local, use `PASEO_HOME` com caminho absoluto.

Em automação sem terminal, use `--paseo` para instalar ou atualizar as duas integrações no destino existente. A opção admite a instalação do Monitor e a atualização de uma cópia gerida com o suporte global já ligado. Ela preserva uma desativação individual e não autoriza ligar a chave global. Use `--check` e `--rollback` em chamadas separadas. Sem terminal e sem `--paseo`, o instalador só distribui arquivos.

```sh
node install.mjs --dest "../fabrica-local" --paseo
```

Na instalação completa, exija saída **0**, `ok: true`, `editor.status: "active"` e `monitor.status: "active"`. O JSON em stdout usa `ok` para os arquivos. As mensagens humanas vão para stderr. A saída **1** indica erro ou divergência de arquivos. Com saída **2**, confira `editor.reason` e o resultado do Monitor. Se `editor.filesRestored` indicar restauração, a etapa do Monitor pode ter ficado sem execução. Preserve os recibos, corrija a pendência e repita a instalação. O `--check` confere arquivos sem consultar o Paseo.

| O que conferir | Como prosseguir |
|---|---|
| `host`, `expectedVersion`, `version`, `expectedRevision`, `revision` | Confira host local e coincidência das versões e revisões. Se o registro individual divergir do inventário ou do recibo, verifique a origem no Paseo. O instalador preserva registros externos. |
| `configuration` | Com `missing` ou `invalid`, confira `~/.config/fabrica/factory.json` e execute `node "../fabrica-local/bin/factory.mjs" config validate`. Só `valid` permite concluir a instalação. O instalador não cria o cadastro nem altera permissões. Projetos sem ajustes herdam o padrão pessoal. |
| `enabled`, `running`, `globalChanged` | Se a chave estiver desligada, repita a instalação interativa sem `--paseo`. Confira os outros plugins que poderão executar código antes de digitar `ligar plugins`. Mudança no inventário exige nova decisão. Se o editor estiver desabilitado individualmente, só o reative no Paseo se quiser voltar a usá-lo. |
| `client` | O instalador informa `unverified`. Abra **Configurar Fábrica neste projeto** na Central de Comandos ou no painel do workspace e confira a primeira leitura em cada cliente. No Android, confira **Configurações > Plugins > Permitir neste dispositivo**. Essa permissão depende do aparelho. |

Se uma troca falhar, confira a versão observada e o recibo antes de tentar de novo. Em atualização de uma instalação gerida e íntegra, o instalador conserva o manifesto e os arquivos alterados do lote anterior. Em falha confirmada na troca, ele tenta restaurar o conjunto de arquivos antes de reativar o registro anterior. Com `PREVIOUS_RESTORED`, confira a cópia recuperada usando a distribuição anterior. A nova instalação ainda está pendente. Com `INCOMPATIBLE_ROLLBACK`, preserve as cópias e reinstale uma distribuição compatível. Desabilitar o editor não altera as políticas aplicadas pela CLI.

## Atualizar sem preparar estado legado

Use o mesmo procedimento em um destino novo ou existente, sem criar, copiar, alterar ou apagar `.omp`. Se houver dados legados, deixe-os intactos. As demandas ficam em `.factory/runs/<id>/` no projeto. Não mova transações antigas. Preserve a área privada `.factory-install/` fora do controle de versão.

| Local no destino | O que preservar |
|---|---|
| `.factory-install/manifest.json` | Manifesto v1 com os arquivos gerenciados e a situação da reversão. |
| `.factory-install/backups/` | Originais e cópias por lote. |
| `.factory-install/transactions/install-<id>` | Área de trabalho da operação. A conferência não precisa criá-la. |
| `.factory-install/config/` | Cópias imutáveis do editor por revisão e recibo por host em `receipts/`. A cópia associa a CLI do destino ao perfil canônico e à versão do serviço. |
| `.factory-install/monitor/` | Cópia por revisão e recibo por host em `receipts/`. Uma atualização dos arquivos pode deixar a revisão anterior em uso. |

O instalador de hooks usa `.factory-install/transactions/` na raiz canônica do projeto para hooks internos. Para hooks externos já autorizados, a área fica no pai da pasta canônica de hooks. A opção `--allow-external-hooks` continua restrita aos destinos autorizados. Mantenha permissões comuns e resolva conflitos de caminho antes de repetir.

## Decidir sobre o Monitor no host

O [manifesto do Monitor](../plugins/fabrica-monitor/paseo-plugin.json) indica 0.22.4 como mínimo próprio. Para usar os dois plugins, atenda ao mínimo do editor.

1. Na instalação interativa, confira o host, a origem e a revisão. Digite `instalar` para a primeira adesão, `atualizar` para trocar uma cópia própria ou `reativar` para rever uma desativação individual. Enter recusa. Você pode manter o editor e os arquivos mesmo com o Monitor pendente.
2. Para ligar o suporte global, confira os outros plugins que poderão executar código e só então digite `ligar plugins`. Uma mudança no inventário exige nova decisão. Respeite recusas e preserve registros de terceiros. A chave pode permanecer ligada após uma falha ou reversão.
3. Confira `monitor.probe`. O instalador consulta `monitor.catalog` no host local por RPC, com a interface fechada. `empty` confirma um catálogo válido vazio. `read` confirma também a leitura de uma demanda acessível da mesma edição, em geração igual ou posterior à catalogada. Se o catálogo estava vazio, confira a primeira demanda com [`track check`](cli.md#sincronizar-o-acompanhamento). Uma resposta indisponível ou inválida deixa a integração pendente. Siga a [recuperação](recovery.md#reconciliar-o-monitor).
4. Repetir a instalação gerida da mesma revisão ativa verifica novamente a leitura. A indicação `client: "unverified"` mantém em aberto a experiência de cada dispositivo. Abra **Fábrica** no Desktop e no Android e registre a primeira leitura conforme o [protocolo](monitor-ensaio.md). No Android, a decisão em **Configurações > Plugins > Permitir neste dispositivo** vale para o aparelho.

## Proteger o perfil e a configuração

Mantenha o cadastro pessoal em `.config/fabrica/routing.json` sob o diretório pessoal confiável do operador e fora do alvo. Use arquivos regulares sem links ou redirecionamentos no caminho. Em POSIX, mantenha o perfil e os componentes abaixo dele sob propriedade do operador, sem escrita de grupo ou de outros. No Windows, confira a ACL privada do perfil. Guarde cópia privada da configuração fora da distribuição e do alvo. A política padrão distribuída está em [config/routing.defaults.json](../config/routing.defaults.json). O plano e a configuração do projeto operam dentro dos limites do cadastro aprovado. [Contrato de configuração](../contracts/interface-contract.md#v090-routing-schema)

Para o ensaio offline de abertura, aponte `HOME` em POSIX ou `USERPROFILE` no Windows para um perfil descartável fora do alvo. Copie manualmente o [cadastro fictício](../examples/cadastro-ficticio.json) para `.config/fabrica/routing.json` apenas nesse perfil e use o [plano roteado](../examples/plano-roteado.json). A instalação distribui os exemplos como arquivos. Confira a [consulta fictícia](../examples/consulta.json) sem consultar o catálogo nem acionar o adaptador. O [ensaio local da CLI](cli.md#ensaio-local-t16) detalha `begin`, `status` e `summary` e fornece o JSON de entrada e o comando de `balance`. [Contrato do ensaio](../contracts/interface-contract.md#v090-t16-contrato)

<a id="preferencia-por-atribuicao"></a>

### Acrescentar a preferência por atribuição

Antes de acrescentar `preferByAssignment` ao cadastro privado, guarde fora da distribuição e do alvo uma cópia privada do cadastro sem o campo. Acrescente o membro à raiz e mantenha `version: 1` e o restante do arquivo. A Fábrica nunca grava o campo no cadastro. Para ensaiar, copie o [cadastro por atribuição](../examples/cadastro-por-atribuicao.json) para `.config/fabrica/routing.json` em um perfil descartável e abra o [plano roteado](../examples/plano-roteado.json). A sintaxe, a simulação e os códigos estão no [guia da CLI](cli.md#preferencia-por-atribuicao). Para voltar à distribuição anterior, siga o [retorno da preferência](recovery.md#retorno-da-preferencia).

Para `ROUTING_REGISTRY_REQUIRED`, confira se o cadastro existe no perfil escolhido. Para `ROUTING_REGISTRY_UNTRUSTED`, confira o caminho, os links e a proteção do perfil. Para `ROUTING_REGISTRY_INVALID`, confira o JSON e o schema. Em `ROUTING_PLAN_INVALID`, confira o ID e se o plano roteado contém `options`. Cada recusa antecede a abertura do run.

Para rejeições de formatos antigos, siga a [orientação de recuperação](recovery.md#escolher-a-distribuição-para-retomar) antes de preparar um novo cadastro ou abrir outro run.

<a id="operador-da-publicacao"></a>

### Operador da publicação

A criação de issues das [recomendações da retrospectiva](cli.md#recomendacoes-da-retrospectiva) é do operador humano. Use uma conta do sistema distinta da conta que executa agentes, o daemon e o alvo. No Windows, crie uma conta local padrão própria e abra-a por login próprio ou por `runas /user:CONTA` em um console novo. No Ubuntu, use um usuário próprio por login ou `sudo -iu CONTA`. Instale a distribuição com o instalador verificado dentro do perfil dessa conta, que a conta dos agentes não acessa pelas permissões padrão. Mantenha o alvo fora desse perfil, em local legível pela conta do operador. No Ubuntu, o diretório pessoal não pode ter escrita de grupo ou de outros, e os checkpoints do run pertencem a outra conta.

A credencial GitHub, com escopo mínimo para ler o repositório e criar issues, é digitada sem eco quando `publish` pede a leitura. Ela fica só na memória do processo. Nunca a informe por argumento, variável de ambiente, arquivo, pipe ou resposta de modelo. Aprove cada proposta digitando o ID exibido. Digitar `recusar` registra a recusa, e qualquer outra entrada cancela sem registro. O mantenedor do repositório cria antes a label `factory:retrospective`. A Fábrica não cria, edita nem remove labels.

`publish` bloqueia de imediato com `RETRO_OPERATOR_CHANNEL_UNAVAILABLE`, sem rede e sem gravar, quando falta terminal interativo, há automação conhecida (`CI`, `GITHUB_ACTIONS` ou variável `PASEO_*`), a distribuição não está no perfil da conta atual ou contém o alvo, o alvo está dentro do perfil ou o registro privado não é confiável. O terminal sozinho não autentica uma pessoa. No Windows, o Node não expõe o dono de um arquivo, por isso a separação depende da conta própria e da posse da credencial. Executar agentes na conta do operador anula essa separação. Onde as condições não se verificam, use somente `prepare` e `status`. [Canal do operador](../contracts/interface-contract.md#recomendacoes-da-retrospectiva-operador)

## Habilitar o uso com agentes

Use apenas cadastro autorizado, mantido pelo operador responsável, com os destinos, IDs nativos de modo e classes de dados aprovados. Informe ao coordenador o caminho da instalação verificada. Antes de enviar pela rota roteada, [simule a escolha](cli.md#simular-e-configurar-o-envio) e confirme a conexão autorizada e o workspace existente conforme o [primeiro envio](cli.md#primeiro-envio). O [tutorial](paseo.md) cobre a rota legada. Para publicar, configure também Git, GitHub CLI e os [controles do repositório](governance.md).

## Desfazer

Use a mesma distribuição de origem. O comando abaixo corresponde ao destino descartável criado neste guia.

```sh
node install.mjs --dest "../fabrica-local" --rollback
```

Em instalação gerida, a reversão do editor exige que o vínculo ainda pertença à Fábrica. Se for preciso mudar o host, digite `reverter` no terminal após conferir a operação. Sem autorização, o instalador preserva os arquivos e devolve 2. A primeira instalação permite retirar o registro criado. Para repor um registro anterior, o instalador recupera o lote de arquivos correspondente. Confira `editor.filesRestored`, `editor.filesRemoved` e a versão da CLI. Só a restauração dos mesmos módulos verificados comprova essa compatibilidade automaticamente.

Se houver documentos pessoais ativos e a reversão retirar o motor compatível, a operação fica bloqueada, inclusive nas cópias instaladas só como arquivos. Para voltar, reinstale uma distribuição compatível ou revise e confirme a retirada de cada personalização pela [CLI](cli.md). Restaurar valores herdados não retira um documento ativo. Preserve os arquivos de recuperação e a área de recibos.

Confira o Monitor separadamente. Se a reversão do editor restaurar o lote ou ficar pendente, o comando pode terminar antes da etapa do Monitor. Quando o terminal oferecer `reverter` para o registro gerenciado do Monitor, confira a revisão antes de aceitar. Sem essa autorização, registro e cópias permanecem. A chave global continua sob controle do usuário.

O comando desfaz os efeitos registrados em `.factory-install/manifest.json`. Para arquivos que ainda correspondem ao conteúdo instalado, ele restaura o original registrado ou remove o arquivo criado pela instalação. Uma atualização mantém a referência ao original dos arquivos que continuam gerenciados. A versão imediatamente anterior pode já ter sido substituída e a CLI pode desaparecer se o destino começou vazio.

Confira `restored`, `removed` e `preserved` mesmo com `ok: true`. `preserved` indica caminhos cujo estado diverge do instalado e do original esperado. Confira os arquivos e as cópias antes de limpar o destino. Conserve o manifesto e os backups. Se a reversão for interrompida e o manifesto ficar em `rolling-back`, preserve o estado, apure o erro e conclua a reversão pela mesma origem antes de reinstalar nesse destino. Para selecionar uma versão específica, use o [ensaio de retorno com o pacote anterior](recovery.md#ensaiar-o-retorno-à-080).

## Monitor 0.14.1 em um host com outros plugins

O instalador reconhece terceiros instalados por diretório, Git e npm. Confira a lista antes de autorizar uma alteração global. Se a origem de um plugin mudar durante a confirmação, confira o inventário de novo. A atualização e a reversão do Monitor exigem a cópia local gerenciada pela Fábrica. Preserve o recibo e as cópias em `.factory-install/monitor/`.
