# Entrega da Fábrica

[Início](../README.md) · [Uso no Paseo](paseo.md) · [Arquitetura](arquitetura.md)

O repositório privado é [rronqui/Fabrica-Software-Paseo](https://github.com/rronqui/Fabrica-Software-Paseo). A branch padrão é `main`. O pacote Node é privado e o fluxo não publica no npm. A unidade de versão é a raiz. O pacote inicial usa a versão `0.1.0`.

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

**Pacote.** A CLI sem serviço dispensa endpoint e banco. Preserve antes da atualização o pacote 0.4.0 aprovado, seu hash e o registro `.factory-install`. [Desfazer a instalação](../README.md#se-você-acabou-de-clonar-o-repositório) com `--rollback` restaura o estado original gerenciado e pode remover a CLI se o destino era vazio. Não seleciona a versão anterior. Para voltar à 0.4.0, suspenda a adoção e a promoção, preserve as evidências e proteja as alterações locais. Confira o hash aprovado e extraia o pacote à parte. Na origem 0.4.0 extraída, reinstale no mesmo destino com `node install.mjs --dest DESTINO`. Execute `node install.mjs --dest DESTINO --check` sem divergências e confirme que `node DESTINO/bin/factory.mjs --version` informa `0.4.0`. Se faltar prova ou houver divergência, interrompa. Não retome automaticamente. Essa versão exige verificação manual do serviço e leitores compatíveis com a saída antiga.

**Dados persistentes.** Antes de uma implantação incompatível, o responsável pelos dados deve registrar backup verificável, prova de restauração, limite de reversibilidade e decisão de prosseguir. Bloqueie a implantação se faltar qualquer evidência ou autorização aplicável. Um snapshot isolado é insuficiente. Reverter o pacote ou confirmar o serviço anterior não desfaz migrações.

**Serviço.** Somente com autorização específica, siga o [guia do Ship](../ship/SKILL.md#como-ler-o-resultado). Na versão com F8, confira o código de saída e o resumo final `DEPLOY `. Restrinja o acesso aos demais logs. Com saída 0, acompanhe a candidata `CONFIRMED`. Em `UNVERIFIED`, a saúde permanece desconhecida e requer conferência manual se houver serviço.

Com saída 1, interrompa a promoção. Corrija a pré-condição em `BLOCKED`. Em `FAILED`, verifique manualmente o estado se não houve tentativa de parada. Mesmo uma parada parcial exige aguardar o único retorno. Se confirmado pela sondagem anterior, mantenha a versão anterior e investigue antes de repetir. Em `PENDING`, a versão ativa é incerta. Abra incidente e evite nova reversão automática.
