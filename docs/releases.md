# Entrega da Fábrica

[Início](../README.md) · [Uso no Paseo](paseo.md) · [Arquitetura](arquitetura.md)

O repositório público é [rronqui/Fabrica-Software-Paseo](https://github.com/rronqui/Fabrica-Software-Paseo). A branch padrão é `main`. O pacote Node é privado e o fluxo não publica no npm. A versão da distribuição vem do [package.json](../package.json) da raiz. Confira as mudanças de cada versão no [changelog](../CHANGELOG.md).

## Preparar um clone

Use Node compatível com `package.json`. A referência do CI é Node 22.23.2. No Windows, o instalador de hooks requer o Git for Windows x64 2.54.0.windows.1 homologado pela Fábrica. Execute na raiz de um clone confiável.

```sh
git remote set-head origin --auto
npm ci --ignore-scripts
npm run hooks:install
node bin/factory.mjs --version
npm test
npm run test:bootstrap
```

O instalador preserva hooks de terceiros e exige que o destino seja a raiz Git. O hook de commit valida Conventional Commits. O de push bloqueia a branch padrão como origem e como destino. A criação inicial da referência remota precede a instalação desse bloqueio no primeiro checkout.

## Entregar uma mudança

Este guia trata de contribuir com a própria Fábrica. Para entregar mudanças em outro projeto, confira a configuração e os controles do alvo. O modo `git` da CLI da Fábrica registra quem assume a entrega. A publicação usa o [procedimento Ship](../ship/SKILL.md) e o escopo autorizado.

1. Abra uma issue e trabalhe em uma branch própria. Use o tipo correspondente ao efeito da mudança no commit e no título do PR. Use `!` ou `BREAKING CHANGE:` para indicar uma quebra de compatibilidade. [Abertura por tipo](#abrir-e-entregar-por-tipo).
2. Inclua `Closes #N` na descrição, substituindo N pelo número da issue local. O [CI](../.github/workflows/ci.yml) verifica a referência e executa a auditoria de dependências, a busca de segredos, as suítes e a verificação do pacote no Linux e no Windows. A prova do instalador roda no Linux e pode ser reproduzida no Windows homologado.
3. Confira o resultado de `quality` na revisão atualizada com a base. O [ruleset](../.github/ruleset.json) exige PR, vincula o check ao GitHub Actions e bloqueia exclusão e atualização sem avanço direto de `main`. Para PRs comuns, habilite o auto-merge no PR quando desejado. Reserve o merge de versão para decisão humana.

O projeto não tem banco, servidor ou build compilado. A CLI lê a versão de `package.json`. O CI verifica a CLI extraída de `npm pack` e o manifesto de versão. Um plano ou uma execução verde do CI não substitui o parecer independente da entrega.

### Selecionar as provas da demanda

Em uma versão que inclua F4, execute a partir da raiz do alvo. Coloque o relatório de planejamento em `.factory/runs/demanda-a/quality.json` e o contexto aprovado de forma independente em `.factory/runs/demanda-a/quality-context.json`. Use `context.run_id` igual a `demanda-a`. O Ship aplica a política vigente e revalida as provas após atualizar a branch padrão, antes de abrir a issue. Os caminhos do bootstrap em `ship.config.json` podem ficar intactos.

```sh
node ship/bin/ship.mjs new --feat "Ajustar" --run demanda-a
```

Para entregar, prepare o relatório e o contexto de entrega nos mesmos caminhos. A execução precisa de promoção Git vigente. Registre e aprove a branch inteira em `context.environment.branch`, incluindo o número da issue. A branch corrente e a promoção são conferidas a cada revalidação da entrega. A conferência do plano é somente leitura.

```sh
node ship/bin/ship.mjs plan --target main --run demanda-a
node ship/bin/ship.mjs ship ajustar --run demanda-a
```

Use o seletor uma vez. Em `ship`, o argumento exato `--run` seleciona a demanda antes ou depois da descrição. Na migração de chamadas legadas com esse argumento no texto, passe a descrição inteira em um argumento. Por exemplo, `ship "ajustar --run demanda-a"` preserva o texto literal e segue o modo legado. Em `new`, use o par `--run ID`. Valores como `--desc "Ajustar --run demanda-a"` são preservados literalmente.

Para consolidar A+B sem uma promoção Git que cubra todo o conjunto, use um relatório da base de A à saída de B com seu contexto aprovado. Confira com `plan --target main --report RELATORIO --context CONTEXTO` e passe os mesmos arquivos a `ship` por `--quality-report RELATORIO --quality-context CONTEXTO`. Use esse modo explícito também para relatórios independentes. A combinação dos caminhos explícitos com `--run` é inválida. Em versões anteriores à F4, siga a [abertura assistida](evolucao.md#primeira-entrega-e-cortes-seguintes) se a prova do bootstrap bloquear `new`.

### Abrir e entregar por tipo

Em uma versão que inclua F7, use `new --type docs|refactor|chore "título"`, escolhendo um dos três valores. Mantenha tipo e título juntos. `--desc` e `--run` são opcionais antes ou depois da seleção, uma vez cada. Use `--bug` para `fix` e `--feat` para `feat`. Selecione uma única rota. `--type fix`, `--type feat`, tipo desconhecido, argumento extra e título normalizado vazio bloqueiam a abertura antes dos efeitos.

Classifique pelo efeito real. `docs` exige revisão semântica independente de instruções, exemplos e links, sem teste de comportamento artificial. `refactor` preserva o comportamento e exige regressão proporcional. `chore` cobre dependência ou infraestrutura sem efeito funcional, com avaliação de risco e regressão pertinente. Atualizar o guia e adicionar uma opção funcional exige `--feat` e TDD da lógica. Uma correção em mudança mista ou urgente exige `--bug`, TDD com prova de regressão e gates completos. [Matriz normativa](../spec.md#f7--tipos-de-demanda-do-ship).

Com as provas de planejamento e de entrega preparadas nas respectivas etapas, o fluxo documental usa estes comandos:

```sh
node ship/bin/ship.mjs new --type docs "Atualizar guia" --run demanda-a
node ship/bin/ship.mjs ship "docs: atualizar guia" --run demanda-a
```

Se a issue receber o número 42, a abertura cria `[docs] Atualizar guia` e `docs/42-atualizar-guia`. `new` valida a descrição normalizada e usa o texto original no título da issue e como entrada do slug. Na entrega, a branch determina o tipo e o número. O exemplo gera o commit `docs: atualizar guia (#42)` e o PR `docs: atualizar guia` com `Closes #42`. Escreva o assunto em minúsculas para atender à regra `subject-case` do hook local `commit-msg`. O Ship preserva a caixa informada. Em `fix` e `feat`, somente esses dois prefixos são consumidos. Nas três rotas novas, vale um prefixo inicial de qualquer dos cinco tipos.

Na abertura, `documentation`, `refactor` e `chore` são rótulos opcionais. Ausência após uma consulta bem-sucedida gera aviso e a issue segue sem rótulo. Erro de consulta bloqueia a abertura. Os rótulos `bug` e `enhancement` continuam obrigatórios. Consulte a [tabela de abertura](../ship/SKILL.md#abertura-por-tipo-e-retomada) para a correspondência completa.

Uma falha antes da solicitação de criação pode confirmar que nenhuma issue foi criada. Erro ou resposta inválida após a solicitação pode deixar o resultado sem confirmação mesmo após restaurar a branch local. Confira no repositório autorizado título, autor, horário, corpo, número, estado e branch correspondente, quando houver. Só repita depois de confirmar a ausência. Se a issue existir, reconcilie de modo assistido com o mesmo número e vínculo e reaproveite a branch existente. Se a dúvida persistir, pare.

Na retomada, preserve commits e PR existentes e confira `quality` na revisão vigente para o auto-merge. Para voltar a uma versão anterior, siga a [entrega assistida](../plan.md#f7--arquitetura-dos-tipos-do-ship), conservando a issue, a branch, o vínculo e as provas exigidas. Uma entrega puramente documental pode integrar sem mudar a versão. A nova capacidade do Ship nesta F7 é `feat`.

## Preparar uma versão

O [Release Please](../.github/workflows/release-please.yml) só opera sobre a branch padrão. As versões vêm de [package.json](../package.json) e do [manifesto](../.release-please-manifest.json). Mantenha a configuração de uma unidade, com tags `vX.Y.Z`, sem fixar a próxima versão.

- **Automático.** O responsável configura o segredo de Actions `RELEASE_PLEASE_TOKEN` com credencial dedicada a este repositório e permissões de escrita em conteúdo, issues e PRs. Sem ele, o push registra um aviso e dispensa a geração. A conclusão desse job por si só não comprova a criação de uma versão.
- **Manual.** Em Actions, escolha `release-please`, `Run workflow`, `main` e marque `native` para usar a identidade temporária do job. Para abrir um PR assim, o repositório precisa permitir que o Actions crie PRs. Qualquer mudança dessa permissão exige autorização. Restaure a configuração anterior após o uso temporário. Pode ser preciso aprovar o CI do PR no GitHub.
- **Aprovação.** Confira o changelog, `package.json`, lockfile, manifesto e `quality` na revisão proposta. Faça o merge manual do PR de versão. A execução seguinte cria a tag e a release no GitHub. No modo manual, dispare novamente após o merge e confira a revisão da tag.

Os históricos locais, provas da execução, inventário da máquina e backups ficam fora do repositório. Preserve-os separadamente. Para restaurar a distribuição anterior, use o pacote aprovado e o procedimento de reversão do [guia da Fábrica](../README.md).

## Implantação e recuperação

**Atualizar a distribuição.** A CLI dispensa endpoint e banco. Antes de atualizar, preserve o pacote aprovado, o hash de referência e o registro `.factory-install`. Confira as alterações locais. Desde a versão 0.8.0, o [instalador](../install.mjs) trata arquivos retirados da distribuição. Se o conteúdo ainda corresponder ao instalado, ele restaura o original salvo ou remove o arquivo que a instalação criou. Se o conteúdo tiver sido modificado localmente, ele preserva o arquivo.

**Desfazer a instalação.** Para arquivos que ainda correspondem à instalação, o [comando de reversão](../README.md#se-você-acabou-de-clonar-o-repositório) com `--rollback` restaura os originais ou remove os arquivos criados pelo instalador. Se o destino estava vazio, a CLI pode ser removida. Confira os caminhos em `preserved` mesmo com `ok: true`. Eles indicam divergências locais que o comando manteve. Para selecionar uma versão anterior, reinstale o pacote correspondente.

**Voltar à versão aprovada.**

1. Suspenda a adoção e a promoção. Preserve as evidências e proteja as alterações locais.
2. Confira o hash de referência do pacote anterior e extraia-o à parte. Use o instalador desse pacote. Se ele não aceitar o manifesto atual, prepare um destino novo e isolado. Isso pode ocorrer ao voltar da 0.7.0 para a 0.6.0.
3. Na raiz do pacote extraído, substitua `DESTINO` pela pasta existente escolhida e execute os comandos abaixo. Se faltar prova, houver divergência ou a versão estiver incorreta, interrompa a recuperação. Confirme a compatibilidade das demandas em aberto antes de retomar.

```sh
node install.mjs --dest DESTINO
node install.mjs --dest DESTINO --check
node DESTINO/bin/factory.mjs --version
```

**Dados persistentes.** Antes de uma implantação incompatível, o responsável pelos dados deve registrar backup verificável, prova de restauração, limite de reversibilidade e decisão de prosseguir. Bloqueie a implantação se faltar qualquer evidência ou autorização aplicável. Um snapshot isolado é insuficiente. Reverter o pacote ou confirmar o serviço anterior não desfaz migrações.

**Serviço.** Somente com autorização específica, siga o [guia do Ship](../ship/SKILL.md#como-ler-o-resultado). Na versão com F8, confira o código de saída e o resumo final `DEPLOY `. Restrinja o acesso aos demais logs. Com saída 0, acompanhe a candidata `CONFIRMED`. Em `UNVERIFIED`, a saúde permanece desconhecida e requer conferência manual se houver serviço.

Com saída 1, interrompa a promoção. Corrija a pré-condição em `BLOCKED`. Em `FAILED`, verifique manualmente o estado se não houve tentativa de parada. Mesmo uma parada parcial exige aguardar o único retorno. Se confirmado pela sondagem anterior, mantenha a versão anterior e investigue antes de repetir. Em `PENDING`, a versão ativa é incerta. Abra incidente e evite nova reversão automática.

<a id="f6"></a>
## F6 · Implantação da governança de PRs

**Disponível na v0.7.0 (ativação opt-in por repositório).** Projetos que não ativarem a F6 continuam operando normalmente no fluxo legado descrito acima. Este roteiro complementa o [contrato](../contracts/interface-contract.md#f6) e os [marcos de G6](../tasks.md#f6). Ativar regras, publicar status, consumir Actions ou integrar versões exige autorização operacional no alvo. A decisão de versão permanece separada e manual.

**F6 · Q127 · P1 e P2 · AC6.3/4/7 · §14.3.** Em `ship` com PR existente ou `reconcile`, confira o número do PR e o destino do desarme no recibo de produto, mesmo quando a ponta coincidir.

- **Q127a** Se 42 tinha aprovação e 41 integrou durante desarme autorizado, preserve a decisão de 42 e respeite suspensões. Não repita ações em 41, mesmo se voltar aberto ou faltar SHA. Em divergência, suspenda a entrega e confira o histórico.
- **Q127b** Se 41 integrou primeiro, inclusive em base B após aprovação em A, reavalie 42 na ponta exclusiva com três execuções novas vinculadas à suspensão. Confira a aprovação de 42. Para completar o SHA de 41, reconcilie 41 por leitura do destino e evento originais. Confira que só a evidência de 41 mudou.

**F6 · Q126 · P1 · AC6.3/4/7 · §14.3.** Em `ship` e `reconcile` para PR de produto, confira o recibo antes de retomar.

- **Q126a** Se a identidade divergir com agendamento ou desarme pendente, mesmo só na preparação de `ship --body-file`, mantenha a suspensão e comprove nova avaliação vinculada antes de pedir merge. Restaurar o destino não basta. Se houve apenas indisponibilidade, repita a consulta.
- **Q126b** Se o PR 41 integrar em B durante o desarme autorizado de auto-merge externo, confira o registro em B mesmo com recibo mínimo. A aprovação de A não vale em B. Sem SHA, consulte com `reconcile` no destino B até histórico e evento coincidirem. Se reaparecer aberto em C, mudar de ponta ou houver contradição, não repita desarme, publicação ou pedido.

**F6 · Q125 · P2 · AC6.3/4/7 · §14.3.** Mesmo com o PR 42 renovado e aberto na mesma ponta, é possível consultar o merge do PR 41. Em `ship` ou `reconcile` no alvo original, confira que apenas o SHA ausente de 41 foi preenchido quando histórico e evento coincidem. Se a leitura faltar, falhar ou divergir, mantenha a pendência e repita a consulta depois. A confirmação não envia pedidos nem altera a decisão de 42. Elegibilidade, publicação e pedido de merge exigem ponta exclusiva. O desarme protetivo autorizado independe dessa exclusividade e exige destino e autoridade vigentes.

**F6 · Q124 · P1 e P2 · AC6.3/4/7 · §14.3.** Se o PR 42 renovar a entrega na mesma ponta após o merge em rascunho do PR 41, mantenha a decisão de 42. Em `ship` e `reconcile`, mesmo que 41 reapareça aberto em outra ponta ou base após erro, não repita desarme, publicação ou pedido de merge. Se faltar o SHA de 41, use `reconcile` no alvo original. Só o registro histórico de 41 será completado quando a leitura e o evento de merge coincidirem. Se o histórico faltar, divergir ou falhar, deixe a confirmação pendente e repita a consulta depois.

**F6 · Q123 · P1 e P2 · AC6.3/4/7 · §14.3.** Em `ship` e `reconcile`, o merge registrado do mesmo PR encerra as ações mesmo sem SHA ou pedido pendente. Se a ponta ou a base mudar, não desarme, publique nem peça novo merge. Confira o PR e o alvo original da integração, inclusive na base alternativa. Se faltar o evento, o histórico divergir ou a consulta falhar, mantenha a suspensão. Retome com `reconcile` para completar o SHA quando a leitura e o evento coincidirem. A aprovação não muda de base.

**F6 · Q122 · P1 · AC6.3/4/7 · §14.3.** Se o PR aprovado em A foi integrado em B durante o desarme, trate o merge como definitivo em `ship` e `reconcile`, mesmo sem SHA. Se voltar a aparecer aberto em A, B ou C ou o histórico divergir, mantenha a entrega suspensa. Não repita o desarme nem peça auto-merge. Use `reconcile` apenas para conferir a integração em B e completar o SHA se confirmado. A aprovação de A não vale para B.

**F6 · Q121 · P1 · AC6.3/4/7 · §14.3.** Se o repositório mudar na releitura do primeiro desarme de produto, `ship` e `reconcile` suspendem a aprovação mesmo que o agendamento já estivesse confirmado. Não considere o merge alheio uma entrega. Ao restaurar o PR e voltar a pronto, obtenha nova avaliação vinculada antes de pedir auto-merge. Se apenas a rede falhou, retome com `reconcile` para conferir o desarme antes de repetir.

**F6 · Q120 · Desarme após a volta a pronto.** Se o pedido de produto continuar ativo após tentar desligá-lo em rascunho, voltar a pronto sem outra mudança mantém os dois status em `success` e exibe uma vez cada aviso, `Confirmação pendente. Retome com reconcile.` e `Desarme pendente.` A saída normal é 0, sem nova escrita remota. Retome com `reconcile`. Tanto ele quanto `ship` devem verificar o mesmo PR e a autorização vigente antes de repetir, mesmo se o agendamento já estava confirmado. Se já desligado, a releitura confirma sem reenviar. Só considere entregue a integração do próprio PR com SHA.

**F6 · Q119 · Retomar pelo mesmo PR.** Se a confirmação de um pedido de produto falhar, preserve o recibo e retome com `reconcile`. Ao reencontrar esse PR, `ship --body-file` também deve reconhecer a pendência, mesmo após vários desarmes sem confirmação. Se já desligado, a releitura confirma sem reenviar. Se ainda ativo, só repetir após conferir destino, base protegida vigente, método, emissor e permissão do mesmo pedido. Se o PR indica B e a proteção indica C, interrompa a tentativa. Merge de outro destino não confirma entrega. Reavalie a geração atual antes de rearmar. O tratamento do corpo do PR e o envio da branch permanecem iguais.

**F6 · Q118 · Retomar um desarme pendente.** Se a primeira releitura do pedido de produto falhou e o desarme ficou pendente, preserve o recibo e retome com `reconcile`, mesmo se o comando respondeu. Se o cancelamento já ocorreu, a releitura o confirma sem repetir. Se ainda estiver ativo, a retomada só repete após conferir destino, mesma base protegida vigente, pedido próprio, emissor e permissão. Em caso de recusa, confira esses dados antes de tentar novamente. Um PR de outro destino não confirma integração. A avaliação suspensa exige reavaliação vinculada à geração atual.

**F6 · Q117 · Retomar após avanço da base.** Se a primeira releitura do pedido de produto falhar, retome com `reconcile`. Se só avançou o SHA da mesma base protegida, a avaliação fica suspensa. Com destino e autoridade reconfirmados, a própria retomada desarma o pedido ativo do PR aberto, mesmo em rascunho, e confere o resultado. A suspensão local sozinha não comprova o desarme. Se houver pendência, confira a base e as permissões e repita `reconcile`. Um pedido já desligado não será desarmado de novo. Com avanço, comprove a reavaliação da geração atual antes de publicar. Sem avanço, a retomada pode confirmar o pedido existente sem reenviá-lo.

**F6 · Q99.18 · Retomar após troca do recibo.** Se aparecer `recibo divergente` durante a releitura e um diretório permanecer no lugar do recibo, uma nova chamada de `reconcile` consulta o PR solicitado uma vez e recusa com `recibo privado inválido`. A consulta não autoriza merge nem desarme. Preserve o diretório e solicite a verificação do armazenamento privado antes de tentar novamente.

**F6 · Q116 · Conferir proteção e retomar produto.** Sem política, se a proteção for inconclusiva, confira o tipo de cada regra efetiva e do projeto, mesmo que a primeira leitura tenha passado. Corrija listas, objetos ou texto em branco na fonte e repita a verificação antes de pedir auto-merge. Se houver indício de adesão como `Fabrica/Review`, reconcilie a política primeiro.

Se a leitura após o pedido falhar, use `reconcile` sem reenviar. Nova indisponibilidade mantém a confirmação pendente. Se o PR 41 aparecer integrado com a mesma URL mas outro repositório de base, trate a entrega como suspensa, mesmo em nova consulta. Confira origem e destino. Restaurar os dados com pedido ativo não recupera a aprovação da mesma geração. Confirme a integração própria pelo SHA registrado no recibo.

**F6 · Q99.17 A · Legado e confirmação de produto.** Sem política, `fabrica/review-extra` ou uma URL de proteção contendo `fabrica/review-app` com verificação `audit` não indicam adesão por si. Confira também as regras locais. Se aparecer `Fabrica/Review` mesmo só na releitura, reconcilie a adesão antes de prosseguir. Corrija leituras inconclusivas.

Se o PR 41 voltar integrado com mesma URL, número e labels válidos, mas outro repositório base, confira a divergência e a suspensão no recibo. Não considere seu merge confirmado nem reenvie o pedido. Se apenas faltou resposta, retome com `reconcile`. Para integração própria, confira o SHA registrado.

**F6 · Q115 A · Destino após pedido de produto.** Se você pediu merge no PR 41 e a primeira releitura mostrar o PR 42, aberto ou integrado, confira a suspensão no recibo do PR 41. O merge do PR 42 não confirma o seu pedido. Mesmo que o PR 41 volte a aparecer com pedido ativo na mesma geração, não reutilize a aprovação nem reenvie o pedido. Se apenas faltou leitura, retome com `reconcile`. Para merge próprio consumado, confira o SHA registrado.

**F6 · Q114 A · Retomada do produto.** Se a primeira releitura revelar outra referência, como `release/foo`, ou outro repositório base mesmo com labels ilegíveis, mantenha a suspensão. Restaurar os dados na mesma geração não revalida a aprovação nem autoriza novo pedido. Se apenas faltar leitura, retome com `reconcile`. Um aviso de gravação local pode acompanhar o desarme confirmado. Confira o destino e o recibo sem repetir a ação.

**F6 · Q113 A · Retomada após o pedido de produto.** Se falhar a gravação da resposta, preserve o recibo e o erro. Não reenvie o pedido nem substitua um recibo divergente. Confira primeiro se o merge já ocorreu. Em rascunho armado com revisão revogada, confira a suspensão e o desarme autorizado na mesma chamada, mesmo com retirada pendente.

Ao restaurar a prova e a prontidão, use `reconcile` com reserva, autoridade e destino confirmados. Espere a retirada só da revisão atribuível e a validação válida preservada. Se o nome da base divergiu logo após o pedido, restaurá-lo não confirma o agendamento da mesma geração. Não reutilize a aprovação suspensa. A versão continua manual.

**F6 · Q112 A · Ambiente e confirmação do produto.** Em `ship` e `reconcile`, o Git fica sem os quatro tokens e as duas referências privadas de §14.1 em qualquer grafia de caixa. O `gh` conserva seu ambiente. Não registre valores para conferir o filtro.

Após o pedido, confira o recibo. Se a base mudar ou faltar a identificação de um repositório, trate a confirmação como suspensa. Preserve a intenção, confira origem e base e use `reconcile` sem reenviar o pedido. Se o mesmo PR voltar a rascunho armado, confira as retiradas e o desarme autorizado na própria chamada. Se continuar armado, reconcilie de novo. Merge já consumado tem precedência. A versão continua manual.

**F6 · Q111 A · Integração e negativa de versão.** Se na consulta final faltar ou mudar o nome da origem ou da base, espere suspensão sem pedido de merge, mesmo com IDs e SHAs iguais. Confira os dois repositórios antes de retomar. A versão continua manual.

Após resposta vazia à primeira negativa de versão, preserve o recibo e use `reconcile`. Sem `review.files`, com `BLOCKED` e IDs canônicos, espere uma única repetição após confirmar ausência de efeito e todos os vínculos. Se a lista capturada faltar no recibo, nenhuma retomada deve reenviar. Não edite o histórico. Sem `review.authors` também, um P3 sem `confidence` impede atribuir colisão só pelo ID. Confira o parecer completo e eventuais erros de formato antes de interpretar `missing:review`.

**F6 · Q99.16 A · ID em branco na negativa antiga.** Se faltou `review.files` e um ID continha apenas espaço ou tabulação, preserve o recibo e use `reconcile`. Após resposta vazia, com ausência de efeito confirmada e demais vínculos íntegros, espere uma única falha de revisão se o campo `executions` estiver ausente. Se houver lista incompatível, espere bloqueio sem reenvio. Confira saída 1, stdout vazio, `missing:review`, mesma referência e histórico anterior. Nova consulta não deve reenviar. Preserve espaços junto ao texto. Não edite o recibo nem use essa comparação para renovar.

<a id="q99-15"></a>
**F6 · Q99.15 A · Negativa anterior à atualização.** Se o primeiro envio de revisão teve resposta vazia, preserve o recibo e use `reconcile`. Confira a [mesma negativa vigente](../contracts/interface-contract.md#q99-15) e o histórico. Se o histórico completo comprovar ausência de efeito, espere um único `failure` de revisão na referência original. Se já aplicado, confira a confirmação sem reenvio. Após as retiradas, repita `reconcile`. Espere saída 1, causa original e `Entrega recusada.`, sem nova pendência nem envio. Em conflito ou dúvida, não force a repetição. Não corrija espaços nos IDs. Para decisão suspensa, siga [Q110](#q110).

<a id="q110"></a>
**F6 · Q110 A · Autoria da renovação.** Antes de [retomar a versão](#q99-14), confira no recibo e em cada `previous` os [IDs de execução](../contracts/interface-contract.md#q110) de revisores e validador. Zero pareceres explícitos com validador identificado é válido. Se faltar a lista ou um ID tiver espaço na borda, mantenha a suspensão. Não edite o recibo nem tente reutilizar a execução sem o espaço. Sem execuções conhecidas na captura, espere a causa original e `Decisão suspensa` antes da leitura da renovação. Se a leitura detectar ID histórico inválido ou reutilização, espere `E_QUALITY:execução anterior ou incerta`. Em ambos os casos, confirme saída 1, mesma referência e nenhum envio. Use `reconcile` para conferir ações e histórico.

<a id="q99-14"></a>
**F6 · Q99.14 A · Retomada de versão direta.** Se o título mudou antes do POST, confira o recibo suspenso mesmo sem status no PR. Restaurar o título não basta. Use `reconcile` para conferir histórico e ações. Se houver ação pendente ou dúvida sobre envio ou autoria, mantenha a suspensão. Com a ausência de envio comprovada, confira a [prova exigida para renovar](../contracts/interface-contract.md#q99-14) na mesma ponta. Mesmo com zero retornos explícitos ou um `BLOCKED` identificado na negativa original, obtenha dois novos pareceres e nova validação com ensaio vinculado, sem reutilizar execuções. Confira os dois registros de renovação e repita `reconcile`. Verifique a nova referência, a anterior preservada e os dois controles passando de `pending` a `success`, sem merge.

<a id="q109"></a>
**F6 · Q109 A · Primeira negativa de versão direta.** Em `ship` ou `reconcile` com histórico vazio e destino confirmado, compare o diagnóstico com os [efeitos no PR](../contracts/interface-contract.md#q109). Sem `review.files`, prioridade 4 em achado completo reprova só revisão mesmo sem `evidence` (`missing:review`). Prioridade 3 válida por si só não gera envio. Sem `evaluated.head`, o FAIL da inspeção do pacote vinculado reprova só validação (`inconclusive:material`). PASS ou FAIL de outra versão não gera envio nesse contraste. A entrega continua bloqueada mesmo sem envio. Confira destino e gerados, recupere a prova original e use `reconcile` antes de repetir.

<a id="q108"></a>
**F6 · Q108 A · Primeira negativa de versão direta.** Em `ship` ou `reconcile`, compare a primeira causa com os [efeitos esperados no PR](../contracts/interface-contract.md#q108). Sem arquivos e autores de revisão, retornos vazios ou espaço inicial no autor ou revisor privado mantêm `missing:review` e reprovam só revisão. Com os bytes originais, digest `"bad"` na base de `package.json` reprova ambos mesmo com normalização não comprovada. Um hash válido apenas divergente não gera envio. Sem a ponta avaliada, o modo `"100600"` na base reprova ambos apesar de `inconclusive:material`. A falta isolada não gera envio. A entrega segue bloqueada. Confira destino e vínculo, corrija a prova e use `reconcile` antes de repetir.

<a id="q107"></a>
**F6 · Q107 A · Primeira negativa de versão direta.** Em `ship` ou `reconcile`, confira os controles do PR além da primeira mensagem. Nas [condições da tabela Q107](../contracts/interface-contract.md#q107), se faltarem a lista de arquivos e o autor do relatório, `E_QUALITY:missing:review` acompanha um único `failure` de revisão quando a lista de autores está vazia ou contém `42`. Com lista válida, não há envio. Se a entrega usa `100644`, o modo avaliado `100600` reprova ambos os controles e `100755` apenas diverge. Ambos dão `E_QUALITY:mismatch:inventory`. Se também faltar `contextDigest`, prevalece `E_QUALITY:missing:material` e o modo inválido ainda reprova ambos. A entrega continua bloqueada. Corrija as provas e use `reconcile` antes de repetir qualquer envio.

<a id="q99-13"></a>
**F6 · Q99.13 · Primeira negativa de versão direta.** Se `ship` ou `reconcile` indicar `E_QUALITY:missing:material`, confira os dois controles do PR antes de retomar. Com as [guardas confirmadas](../contracts/interface-contract.md#q99-13) e histórico vazio, a falta isolada de um digest não publica status. Se o outro estiver malformado, espere um `failure` em cada controle mesmo com a mensagem de falta. Com apenas o formato inválido, a causa é `E_QUALITY:rejected:material` e os dois controles falham. A entrega permanece bloqueada. Corrija a prova e use `reconcile` para conferir pendências sem repetir envios manualmente.

<a id="q99-12"></a>
**F6 · Q99.12 · Revisão da proposta.** Em `setup` ou `upgrade`, inclusive na retomada, leia `"required_reviewers":0` como lista vazia e `"required_reviewers":null` como quantidade indeterminável. Mesmo com `check` em `legacy`, pode haver [proposta com quantidade desconhecida](../spec.md#q99-12). Confira a regra na origem antes de aplicar. Use o [digest retornado](../contracts/interface-contract.md#q99-12) em `--proposal` com `--apply`. Uma troca de revisor pode manter o resumo e mudar o digest. Se receber `proposal-mismatch`, solicite e revise uma nova proposta.

<a id="q99-11"></a>
**F6 · Q99.11 · Antes da adesão.** Mesmo com projeto local válido e mínimo de aprovações zero, consulte `differences` em `check`. O estado `legacy` confirma o legado. A regra remota ainda pode exigir responsáveis pelo código, aprovação do último envio e revisores obrigatórios ao mesmo tempo. No [exemplo v1](../contracts/interface-contract.md#q99-11), `required_reviewers` com `observed` igual a 2 indica dois revisores exigidos, sem identificá-los. Confira cada divergência com os responsáveis pela regra antes de repetir `setup` ou `upgrade`. A [recusa](../spec.md#q99-11) não grava alterações.

Se o projeto declara `required_reviewers=[]`, procure também `project.required_reviewers` nas três operações. No mesmo exemplo, `expected` vale 0 e `observed` vale 2. São os mesmos dois revisores. Evite somar as entradas. O projeto é válido, mas diverge da regra remota (`protection.projectOK=false`). Se aparecer `null`, confira o formato da lista na origem antes de interpretar a contagem. O relatório deve omitir as identidades dos revisores.

<a id="q99-10"></a>
**F6 · Q99.10 · Diagnóstico antes da entrega.** Nos [três cenários](../spec.md#q99-10), siga o [diagnóstico v1](../contracts/interface-contract.md#q99-10).

- Se o resumo clássico vier incompleto e a regra exigir `fabrica/review`, reconcilie a adesão sem política antes de repetir o Ship. Sem indício, confira a inconsistência entre as fontes ou a falta de campos. O Ship recusa o merge em qualquer das duas leituras.
- Antes da adesão, confira `differences` mesmo com `check` em `legacy`. Contagem zero permite que a regra ainda exija aprovação dos responsáveis pelo código ou do último envio. Compare `expected` e `observed` antes de rever a proposta bloqueada de `setup` ou `upgrade`.
- Se `check` indicar `unknown` no token ou workflow, confira acesso e metadados da lista afetada e repita a leitura sem revelar segredos. A leitura inconclusiva não prova ausência. A prova manual continua válida independentemente da automação.

<a id="q105"></a>
**F6 · Q105 A · Auto-merge legado.** O Ship confere a proteção ao preparar a entrega e novamente antes do merge. Se sair com código 1 nos [casos Q105](../spec.md#q105), nenhum pedido de merge foi enviado. Para `proteção clássica inconsistente`, confira resumo e detalhe, inclusive listas de usuários e IDs. Para `proteção inconclusiva`, confira se cada verificação exigida tem nome útil como `audit`. Se aparecer `indício de adesão sem política, reconciliar`, reconcilie a política primeiro, mesmo com outro dado inválido. Corrija a origem e repita a entrega com as duas leituras do [contrato](../contracts/interface-contract.md#q105).

<a id="q104"></a>
**F6 · Q104 A · Primeira negativa direta de versão.** Se faltar o ID da atribuição de requisitos R, confira a grafia do último retorno técnico vigente contra a atribuição `T2`. Nos [exemplos](../spec.md#q104), stderr mantém `E_QUALITY:missing:review`. Sob Q72, `t2` gera um único `failure` em `fabrica/review`. Com `T2` ou `T3`, espere zero POST. Só com a lista completa é possível afirmar que `T3` é alheio. Confira o [vínculo](../contracts/interface-contract.md#q104), recupere o ID ausente e corrija a grafia divergente. Se houver confirmação pendente, retome com `reconcile`.

<a id="q103"></a>
**F6 · Q103 A · Primeira negativa direta de versão.** Confira separadamente a primeira causa em stderr e o envio de [revisão v1](../contracts/interface-contract.md#q103). Por exemplo, com dois PASS vencidos e sem `review.authors`, espere `E_QUALITY:missing:author`. Sob Q72, papel uniforme inválido ainda gera um único `failure` em `fabrica/review`. Com papel válido e sem outro erro, espere zero POST. Se faltar `review.files`, confira também se dois retornos vigentes repetem o mesmo ID mesmo com um retorno vencido entre eles. Se houver confirmação pendente, retome com `reconcile`. Corrija o despacho e recupere as provas ausentes antes de repetir a operação.

<a id="q99-9"></a>
**F6 · Q99.9 · Primeira negativa direta de versão.** Confira a primeira causa e os envios conforme o [contrato v1](../contracts/interface-contract.md#q99-9). Em ambos os casos a saída é 1.

- Com `E_QUALITY:missing:material` por falta de `material.revision`, recupere a revisão esperada do material. Se as demais provas estiverem íntegras, mesmo um segundo `BLOCKED` na revisão antiga não gera POST.
- Com `E_QUALITY:stale:review`, confira papel, cobertura por eixo e IDs. Só vencimento gera zero POST. Se T1 respondeu duas vezes na revisão atual com R vencido, se um ID vigente é alheio ou se ambas as atribuições atuais têm o mesmo papel inválido com os dois retornos vencidos, espere sob Q72 um único `failure` em `fabrica/review`. Corrija o despacho quando necessário, renove as provas na revisão esperada e retome com `reconcile`.

<a id="q99-8"></a>
**F6 · Q99.8 A · Roteiro consolidado após Q102.** Consulte o [contrato v1](../contracts/interface-contract.md#q99-8) para distinguir os dois bloqueios.

- Na primeira negativa direta de versão com listas completas, se apenas o segundo retorno estiver vencido, mesmo em `BLOCKED` ou coincidindo com autor, espere saída 1 e `E_QUALITY:stale:review` sem POST. Renove a prova para a revisão esperada e retome com `reconcile`. Uma rejeição independente válida continua sujeita às guardas de envio.
- Em `setup` ou `upgrade` com proteção clássica habilitada, resumo e detalhe iguais com `restrictions.users` como `{}` ou `[{"id":null}]` bloqueiam proposta e aplicação com `additional-protection-unavailable`. Confira as duas leituras e refaça a proposta com dados legíveis. Preserve o histórico e qualquer retorno pendente, sem gravar `preparing`.

**Escopo de uso.** Q25 e Q26 foram aceitas pelo responsável para coordenador único e escritores confiáveis. A emissão não é exclusiva e a revogação pode tardar. Se o alvo exigir garantias maiores, suspender a adoção. Só o coordenador conduz o ensaio autorizado após 01 e a ativação após aprovação técnica e autorização do alvo.

Na primeira fatia, fornecer ao Ship o destino esperado independente e as provas locais de [§14.1](../contracts/interface-contract.md#f6). Usar o conjunto final na consolidação. Se a ponta divergir, mesmo com arquivos iguais, interromper e obter provas da revisão correta. A elegibilidade local não publica status. Sem ferramenta ou evidência verificável, registrar a pendência. O planejamento permanece em leitura.

**Consolidação local de produto (F6.05).** Use o [perfil privado de §14.1](../contracts/interface-contract.md#f6) com o [roteiro de fase](evolucao.md#como-consolidar-uma-fase). Preserve o inventário inicial e os recibos fora do produto. Não abra PR por fatia nem use uma execução isolada em `--run` para representar o conjunto.

1. Confira cada origem enquanto vigente. Nos registros preservados, compare a primeira base, cada tentativa e a saída aprovada. Confira os atores e a avaliação final. Use a última base para o handoff e a primeira para medir a contribuição acumulada. Se uma transição ficar sem explicação, suspenda.
2. Para reproduzir a composição, parta da base da fase, justifique os intervalos até 04a e confira sua saída contra a entrada de 04b. Registre as alterações dos cinco documentos entre 04b e 04d. Compare 04c na própria árvore paralela, preserve seus seis arquivos exclusivos e confira a resolução dos cinco documentos comuns contra as duas frentes. Compare com o inventário integrado preservado antes de acrescentar a nova promoção local e os ajustes finais. Documente cada diferença adicional de base, inclusive a atualização do SDD.
3. Por exemplo, se um arquivo exclusivo entrou no bootstrap e inexiste na base da fase e nas duas bases dessa fatia, sua linha em `paths` leva o caminho, dois nulos e o digest promovido. Preserve o modo da ponta avaliada. Para um guia compartilhado registre também em `integration` o digest e o modo finais e quais mudanças foram reunidas. Confira separadamente cada ajuste do manifesto e do teste legado.
4. Liste em `review.authors` cada autor do diff integral uma vez, sem distinguir caixa. Confira RED e GREEN de cada promoção e inclua também os autores das tentativas superadas. Escolha fora dessa lista o revisor do relatório, os revisores dos dois eixos e o validador agregado. Obtenha relatório próprio da fase, contexto independente, revisão e validação integrais. Confira a referência independente de todas as promoções e resoluções antes de montar a prova privada. Use o vínculo preservado do único PR de produto e confronte-o com o destino real na entrega autorizada. Em recusa, preserve os registros, corrija a origem e repita a avaliação conjunta. A falta legítima de PR local não retira validação.
5. Na suspensão, confira faltas e reprovações em todas as promoções antes de comparar os registros. Uma revisão de aprovação divergente na reavaliação, por si só, preserva os controles. Se houver também GREEN com saída 1 na mesma fatia ou em outra, confira a retirada apenas da validação conforme §14.3, salvo perdas adicionais.

**Operação prevista para o Ship.** Na ativação autorizada, use a distribuição conferida e extraída fora do checkout. Mantenha na configuração confiável do coordenador o mesmo caminho persistente em `FABRICA_POLICY` e `--policy`, inclusive ao trocar de instalação. Aponte `FABRICA_PROOF` para o JSON privado vigente de [§14.1](../contracts/interface-contract.md#f6). Preserve os bytes originais das exceções de base para conferir finais de linha.

Para retomar sem novo push, execute a partir do projeto `node CAMINHO_DA_DISTRIBUICAO/ship/bin/ship.mjs reconcile URL_DO_PR`, substituindo os dois marcadores. Em preparação, mantenha o PR em rascunho para observar o par. Após ativação verificada, marque o produto pronto separadamente e retome pelo mesmo URL. Confira se o par válido foi preservado. Para versão, siga a sequência abaixo.

**PR de versão do Release Please após adoção da F6**

1. Use o URL do PR gerado. Confira a automação, o repositório de origem, a branch do componente e a base protegida segundo o projeto. Compare os quatro gerados Node com a base e com a avaliação completa conforme o [perfil de versão em §14.1](../contracts/interface-contract.md#f6). Se na retomada o título faltar ou não for texto, suspenda e consulte o PR novamente. Preserve as aprovações se essa for a única dúvida. Se houver mudança de script ou classe duvidosa, interrompa. Não passe pela entrega de produto.
2. Prepare fora do checkout o JSON privado indicado por `FABRICA_PROOF`. Use `route: "direct"`, `proven.prClass: "version"` e `promotions: []`. Preencha os vínculos próprios e os registros de `material.release` conforme o [ensaio de AC6.3.2](../contracts/interface-contract.md#f6). Antes do ensaio, identifique a distribuição estável por versão e hash. Inspecione a candidata, meça os hashes dos tarballs usados e leia a versão instalada após instalar e após restaurar no mesmo destino isolado. Preserve os resultados originais em privado. O Ship confere os vínculos sem repetir o ensaio. Se faltar uma medição, refaça a prova. Se a leitura for incerta, suspenda e reconcilie. Não publique os dados.
3. Execute o mesmo `reconcile` acima. Em `ship` e `reconcile`, antes de desarmar, mesmo após erro, confira na observação atual a proteção, a política ativa, a autoridade do emissor e o destino conforme [§14.3](../contracts/interface-contract.md#f6). Compare ID e nome completo da base e da origem com o mesmo repositório autorizado, além do PR, classe, referências e ponta. Se a origem for externa, a permissão cair ou a nova leitura falhar ou indicar outro alvo, suspenda sem desarmar nem publicar status. O pedido pode continuar armado. Esclareça a divergência e retome com `reconcile` para nova conferência. A leitura inicial e o recibo não bastam. No alvo autorizado, confirme o desarme relendo o PR. Faça essa conferência mesmo se a primeira consulta vier sem título textual. Nesse caso, suspenda o avanço e preserve os sucessos se não houver outra perda. Confira cada controle no servidor conforme [§14.3](../contracts/interface-contract.md#f6). Se faltarem os pareceres após publicar só a revisão, confirme `failure` na revisão e `pending` na validação, mesmo com o pedido ainda armado. Retome sem repetir a retirada confirmada. Só publique ou reaproveite sucessos com desarme confirmado, PR conclusivo e prova válida. Confira novamente o desarme antes do último verde. Após reabertura no mesmo destino, confira qual ensaio pertence ao recibo. Se só o hash instalado original divergir, confirme a retirada apenas da validação. Uma diferença no ensaio substituto não demonstra perda do original. Nunca arme auto-merge para versão.
4. Com os três controles verdes e os requisitos de `RELEASE_READY` atendidos, solicite ao responsável autorização específica para aquele PR, SHA e versão. Confira a decisão fora de `FABRICA_PROOF`. Sem decisão vigente, mantenha o PR aberto. Após autorização, repita `reconcile` e a conferência final de §14.2. Imediatamente antes de liberar a ponta, consulte de novo a hora e a autorização do responsável para o mesmo repositório, PR, SHA e versão. Se venceu, foi revogada ou não puder ser confirmada, mantenha o PR aberto. Se algo mudou, interrompa e renove a avaliação aplicável e a decisão. Só o coordenador faz o merge manual condicionado ao SHA conferido. Confirme integração e CI antes de conferir tag, release e pacote.

**Retomada e perda de prova**

- Se houver reserva de recuperação, regra divergente ou prova ausente, interrompa e reconcilie com o responsável. Preserve a reserva e o histórico.
- Após troca de PR, reabertura ou compartilhamento, confirme a exclusividade da ponta e obtenha nova avaliação vinculada à geração atual conforme [§14.2](../contracts/interface-contract.md#f6). Fechar o outro PR e reenviar a prova antiga não basta.
- Se a ponta compartilhada deixou a suspensão sem destino e o PR 41 fechou e reabriu nesse intervalo, confira os IDs pelo recibo do 41 ao recuperar a exclusividade. Mesmo com nova avaliação pronta, espere recusa no primeiro `reconcile`, sem troca de referência nem novos sucessos. Confira somente as retiradas comprovadas. Valide a renovação contra a suspensão registrada e retome depois. Sem reabertura e com histórico contínuo, a renovação válida já pode ser usada na primeira retomada.
- Se a suspensão for do PR 42 e você voltar ao 41 aprovado, confira os eventos do 41 pelo recibo original conforme [§14.3](../contracts/interface-contract.md#f6). Não desconte eventos do 42. Com o mesmo destino, ponta exclusiva e status atribuíveis, se o 41 reabriu e perdeu só a revisão, confirme já no primeiro `reconcile` a recusa e apenas uma publicação de `failure` em `fabrica/review`. A validação continua verde. Não avance nem renove nessa chamada. Repetir com a mesma prova não deve gerar publicação.
- Com a ponta novamente exclusiva e o histórico confirmado, confira cada status conforme [§14.3](../contracts/interface-contract.md#f6). A falta isolada do recibo de revisão em disco preserva a validação. Se apenas o recibo vincular a prova original, uma anotação extra no destino não muda a conferência. Com a ponta avaliada íntegra e sem outra perda, mantenha os dois sucessos sem rearmar o auto-merge. Se faltar um caminho obrigatório como `README.md`, confirme a retirada dos dois sucessos. Se apenas a leitura do contexto falhar ou o digest divergir, mantenha a entrega suspensa e esclareça a divergência antes de renovar.
- Se a retirada ficar pendente, recupere o transporte e retome pelo mesmo comando. Confira separadamente o status de falha e o desarme. Não force o merge.
- Se houver apenas agendamento, acompanhe o PR. Aguarde a confirmação do commit integrado e do CI final. Se a aprovação estiver inválida após integração, suspenda a implantação e encaminhe a correção por PR revisado.

### 1. Diagnosticar o alvo

O `release-bootstrap` disponibiliza quatro operações para a F6 na v0.7.0: `check` para diagnosticar sem escrita, `setup` para preparar projeto novo, `upgrade` para atualizar projeto existente e `restore` para voltar à política anterior conforme a etapa 4. A ativação é opt-in e exige autorização no repositório alvo.

Use `node release-bootstrap/scripts/f6.mjs OPERAÇÃO --repo DONO/NOME --root ALVO --policy ARQUIVO` com um arquivo confiável fora do checkout. `check` só lê. Em `setup`, `upgrade` e `restore`, consulte primeiro sem flags de aplicação. Confira o destino e o delta, autorize a proposta e repita os mesmos argumentos com `--apply --proposal DIGEST`. Se divergir, releia e autorize nova proposta. Se estiver ocupado, aguarde o escritor. Para operação interrompida ou retorno pendente, siga a etapa 4.

- Confira a política v1 pelos exemplos de [§14.4](../contracts/interface-contract.md#144--contrato-do-release-bootstrap). Se faltar um controle obrigatório, reconcilie antes de retomar. O Ship retém a entrega durante aplicação ou retorno pendente mesmo sem registro de adesão. Use o legado somente quando a ausência de adesão, reserva, reconciliação e indícios locais ou remotos estiver confirmada.
- Identifique a branch padrão e o repositório. Leia [as regras aplicáveis](https://docs.github.com/en/rest/repos/rules), proteções adicionais, bypasses, origem dos checks, auto-merge, política de atualização, direitos, PRs e integrações com escrita. Leia a proteção clássica completa se habilitada. Confira separadamente a capacidade de publicar status e a autoridade para alterar e restaurar a política. Suspenda se a leitura for incompleta ou se houver perfil incompatível, inclusive fila de merge ou aprovação humana obrigatória.
- Compare o [modelo](../release-bootstrap/templates/github/ruleset.json), o [arquivo do projeto](../.github/ruleset.json) e o servidor. Preserve `quality` da integração correta do Actions, demais checks e suas origens, exigência de PR, atualização estrita e customizações. A ordem dos mesmos pares de contexto e aplicativo é equivalente. Com proteção clássica desabilitada e contextos vazios, a lista de checks pode estar vazia ou omitida. Preserve a referência original. Reconcilie controles locais ausentes ou divergentes, inclusive se `do_not_enforce_on_create` dispensar na criação um controle exigido pelo projeto. Aplique somente o delta. Confira a [origem por aplicativo nas regras do GitHub](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets). Os dois contextos emitidos via conta do `gh` não garantem exclusividade da conta.
- Em 14/12/2026 a consulta neste projeto indicou auto-merge habilitado, `quality` obrigatório, ausência do segredo de repositório `RELEASE_PLEASE_TOKEN` e permissão de criação de PRs pelo Actions desativada. Reconsultar ao executar. Diagnosticar separadamente a emissão dos status, o CI, a geração automática e a rota manual de versão descrita acima. Não criar credencial nem modificar permissões para concluir o diagnóstico.

**F6.05 · Q49 A.** Use a mesma conta e preserve o diretório pessoal ao trocar a distribuição. Para adesão anterior, mantenha o caminho explícito e confira a inclusão do vínculo privado na proposta antes de aplicar. Não mova a política nem apague o vínculo ou a reserva manualmente. Se houver conflito, suspenda e confira o destino e o caminho original com o coordenador. Mesmo em ponta nova sem `FABRICA_POLICY` e `FABRICA_PROOF`, espere bloqueio durante o retorno. Siga a etapa 4 e confirme a limpeza do vínculo e da reserva antes de voltar ao legado.

Se a regra estiver conforme e `issuer` pedir verificação, confira o emissor mais recente na ponta antes de declarar prontidão. Não altere a regra para corrigir falta de autoria. Uma grafia como `Fabrica/Review` exige investigação e não cumpre `fabrica/review`. No Windows, `ship --run` aceita a mesma raiz com barras do Git ou do Node. Se a recusa persistir, confira o checkout da execução antes de repetir.

### 2. Provar viabilidade antes de implementar (F6.03)

Com autorização para o alvo, os efeitos e o retorno, usar um laboratório isolado com política equivalente e CI real. Pode ser uma branch de destino exclusiva com regra restrita a ela se não houver interferência na branch padrão, nas automações ou em outros PRs. Não presumir acesso a um laboratório anterior. Sem isolamento ou autorização, manter 04 bloqueada. O laboratório verifica o comportamento do servidor. Deixar provas inválidas, variações de conclusão, divergências de política, expiração, perda de resposta e retomada para simulação local.

1. Usar `gh` e a [API de status](https://docs.github.com/en/rest/commits/statuses) para ensaiar o protocolo com uma mudança inofensiva revisada, sem código novo na Fábrica. Confirmar o emissor e a releitura dos contextos. Para torná-los obrigatórios, confirmar [sucesso recente no repositório nos últimos sete dias](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks). Usar uma ponta distinta para observar ausência real de status. Nunca fabricar parecer positivo sobre produto real.
2. Preservar a política inicial do laboratório. Aplicar e reler a regra estrita com os três controles obrigatórios somente no destino isolado. Confirmar a origem do Actions e que a identidade de entrega não usará bypass.
3. Usar o mesmo PR pronto e atualizado, com a mesma ponta quando possível. Sem armar auto-merge, deixar apenas um controle sem sucesso por vez, com os demais aprovados. Confirmar que o servidor identifica esse controle como impedimento. Aproveitar a espera ou uma falha controlada do CI real para `quality`. Para os contextos da Fábrica, alternar qual fica pendente, com resultados restritos ao ensaio. Não publicar substituto do Actions. Registrar o motivo, a ponta e o SHA de merge temporário considerado pelo GitHub. Se houver outro impedimento, a observação é inconclusiva. Se um controle for ignorado, interromper o desenho.
4. Com os três resultados em `success`, reconferir base, ponta e proteção e só então solicitar a integração. Confirmar o fluxo positivo de [auto-merge](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/automatically-merging-a-pull-request) sem intervenção de mantenedor e com a ponta esperada. A integração imediata por solicitação automática também satisfaz o cenário. Não considerar o simples agendamento como merge. Observar também o retorno à política anterior e conferir o estado final. Conservar referências e remover somente recursos cuja limpeza tenha sido autorizada.

**Saída de 03.** Sem atribuição inequívoca do bloqueio, sem demonstração de merge ou sem retorno comprovado, não liberar desenvolvimento. Simulação local, rascunho, evento de CI ou tela verde isolada não substituem essa prova.

### 3. Ativar sem bloquear a própria mudança

| Momento | Ação do coordenador | Condição para avançar |
|---|---|---|
| Preparação | Em projeto novo, preparar primeiro CI, branch e PR protegido. No existente, preservar a configuração vigente. Registrar a regra anterior, as proteções independentes e a adesão em `preparing`. Manter a diferença autorizada, a reversão e a distribuição confiável recuperável. | Decisão de confiança aceita, prova isolada concluída, aprovação técnica e autorização para o alvo. Sem conflito com entregas em curso. |
| Observação | Usar cópia isolada da distribuição candidata conferida por hash e revisão, com autoridade separada dos testes e do checkout. Abrir o PR do produto sem auto-merge, inicialmente em rascunho. Publicar o par verdadeiro sobre a ponta já revisada e validada antes de exigi-lo. | Ambos os contextos confirmados, emissor esperado, política anterior intacta e nenhum pedido de merge. A CLI 0.6.0 não pode assumir esse papel. |
| Ativação | Reler a configuração. Se mudou, recalcular a proposta. Aplicar apenas a diferença aprovada que inclui os dois contextos. Verificar a regra efetiva, registrar `active` e repetir a atualização sem nova escrita. | Mesmo alvo e regras preservadas, controles reconhecidos, nenhum bloqueio indevido em outro PR. Se a aplicação for parcial, suspender a entrega e recuperar. |
| Produto | Marcar pronto e contar os 10 minutos da tentativa desde a confirmação do par para acompanhamento, incluindo a primeira consulta de CI. Se a lista vier sem `quality` ou a conclusão for `skipped` ou desconhecida, parar sem esperar nem pedir merge. Corrigir a causa e reler conforme [§14.2](../contracts/interface-contract.md#f6). Se o prazo expirar, registrar a pendência sem armar o merge e retomar no mesmo PR sem republicar o par válido. Após os três sucessos, reconferir PR, base, ponta, política, provas e resultados. Somente então solicitar auto-merge com [conferência da ponta](https://cli.github.com/manual/gh_pr_merge). | Integração automática confirmada, árvore integrada conferida e CI verde na branch padrão. Se houver mudança, reconciliar antes de prosseguir. |
| Versão | Gerar o PR pela rota autorizada. Verificar sua origem, diff gerado, pareceres, validação, pacote, instalação e retorno próprios. Confirmar auto-merge desligado, inclusive na retomada, antes de publicar ou reutilizar os dois resultados dessa revisão. Exigir os três `success` e repetir a conferência final após a autorização. | Sem auto-merge de versão. Obter decisão específica sobre a revisão vigente. Após integrar, confirmar tag, release e pacote. Restaurar permissões temporárias mesmo em falha. |

O bootstrap informa separadamente a situação de cada capacidade. Declare o fluxo comum pronto com ciclo protegido, prova do emissor e autoridade para alterar e restaurar a proteção. Antes de exigir os contextos, confira o `creator.id` na entrada mais recente de cada contexto do histórico paginado da ponta. Confira separadamente o check do Actions e as regras efetivas. Registre a geração de versão como indisponível, desconhecida ou comprovada pela rota usada. Com workflow presente, segredo ausente e execução manual comprovada, registre a indisponibilidade da automação e a prova da alternativa manual.

### 4. Recuperar sem retirar proteções preexistentes

- **Antes de exigir o par**, interromper a ativação, verificar que não há auto-merge armado, reconciliar resultados pendentes e manter as regras anteriores.
- **Após ativar**, suspender novas entregas, verificar PRs e desarmar pedidos em andamento. Recuperar primeiro a mesma distribuição emissora verificada e retomar pela leitura do servidor. Se a situação remota for incerta, registrar a pendência sem afirmar que o merge foi impedido.
- **F6.05 · Q50 A · Aquisição interrompida.** Se o bootstrap identificar aquisição pendente, suspenda Ship e `reconcile` mesmo sem lock ou com política anterior. A falta das variáveis não libera o legado. Preserve o vínculo. Confirme com o coordenador a ausência do escritor e a correspondência do destino, caminho, operação e eventual reserva. Na dúvida ou em disputa, pare. Para [retomar a aquisição](../contracts/interface-contract.md#144--contrato-do-release-bootstrap), repita a operação original com os mesmos argumentos e `--resume`. Confira a nova proposta e repita com `--resume --apply --proposal DIGEST` usando o novo digest. Aguarde a confirmação do resultado e da liberação da reserva antes de reavaliar a entrega.
- **Divergência antes dos efeitos (Q51 A).** Se o ID autenticado do emissor mudar ou a política surgir, desaparecer ou mudar em relação à proposta original, mantenha Ship e `reconcile` suspensos mesmo sem `FABRICA_POLICY` e `FABRICA_PROOF`. Preserve o lock, o vínculo e os dados encontrados. Reconcilie com o coordenador antes de retomar. `--resume` não autoriza trocar a origem. Se só mudar o nome da regra do mesmo alvo e as demais verificações passarem, o bootstrap recusa a proposta, retira o lock próprio e confirma sua ausência antes de retirar a aquisição própria. Preserve vínculos anteriores e solicite nova proposta.
- **Após interrupção com reserva já normalizada**, mesmo com marcador de limpeza, mantenha a reserva e a prova mesmo se a adesão já estiver ausente. Somente após confirmar que o escritor está ausente, repita a operação original com os mesmos argumentos e `--resume`. Confira a identidade da reserva, o estado efetivo e o delta na nova proposta. Repita a invocação mantendo `--resume` e acrescentando `--apply --proposal DIGEST`. Mantenha a entrega suspensa se a situação do escritor for inconclusiva ou a fronteira não puder ser provada.
- **Se restar só o marcador de limpeza**, mantenha o Ship suspenso. Repita `restore --resume` com os mesmos `--repo`, `--root` e `--policy`. Confira na nova proposta o mesmo destino, regra e proteções do retorno confirmado, sem adesão nem reserva. Autorize somente a retirada local do vínculo repetindo o comando com `--apply --proposal DIGEST` da nova proposta. A CLI exclui outros escritores e reconfere o estado. Se o vínculo residual não comprovar limpeza nem aquisição, houver disputa, mudança ou dúvida, pare e reconcilie com o coordenador. Não refaça a adesão.
- **Para recuar**, confira e autorize a proposta de `restore`. Sob reserva, registre `restoring`, desfaça apenas o delta F6 e confira a regra anterior e as proteções independentes. Preserve a referência até a releitura remota depois de limpar a adesão. Se um controle independente sumir, passar a exigir um contexto F6 ou ficar inconclusivo, mantenha a reserva e o emissor. Se a adesão já estiver ausente, confirme a proteção pela referência da reserva e verifique a ausência da adesão. Aguarde a gravação do marcador sob reserva e a remoção da reserva e do vínculo, nessa ordem. Retire o emissor após `restored` e `retire-issuer`. Preserve `quality`, evite bypasses e exija provas válidas antes de publicar sucesso. Reinstale e confira a distribuição anterior preservada em destino isolado. Nesta fase, use a 0.6.0. Em destino inicialmente vazio, `--rollback` pode remover a CLI.
- **Após merge**, reverter configuração não desfaz código integrado. Conferir o commit, reter a próxima publicação e corrigir por PR revisado. Preservar tags, provas e o registro da decisão. Retomar somente após verificar política, emissor e revisão válidos.
