# Entrega da Fábrica

[Início](../README.md) · [Uso no Paseo](paseo.md) · [Arquitetura](arquitetura.md)

O repositório público é [rronqui/Fabrica-Software-Paseo](https://github.com/rronqui/Fabrica-Software-Paseo). A branch padrão é `main`. O pacote Node é privado e o fluxo não publica no npm. A versão da distribuição vem do [package.json](../package.json) da raiz. Confira as mudanças de cada versão no [changelog](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/CHANGELOG.md).

## Preparar um clone

Use Node compatível com `package.json`. A referência do CI é Node 22.23.2. No Windows, o instalador de hooks requer o Git for Windows x64 2.54.0.windows.1 homologado pela Fábrica. Execute na raiz de um clone confiável.

```sh
git remote set-head origin --auto
npm ci --ignore-scripts
npm --prefix plugins/fabrica-monitor ci --ignore-scripts
npm run hooks:install
node bin/factory.mjs --version
npm run build:monitor
npm --prefix plugins/fabrica-monitor run typecheck
npm --prefix plugins/fabrica-monitor test
npm test
npm run test:bootstrap
```

O instalador preserva hooks de terceiros e exige que o destino seja a raiz Git. O hook de commit valida Conventional Commits. O de push bloqueia a branch padrão como origem e como destino. A criação inicial da referência remota precede a instalação desse bloqueio no primeiro checkout.

## Entregar uma mudança

Este guia trata de contribuir com a própria Fábrica. Para entregar mudanças em outro projeto, confira a configuração e os controles do alvo. O modo `git` da CLI da Fábrica registra quem assume a entrega. A publicação usa o [procedimento Ship](../ship/SKILL.md) e o escopo autorizado.

Desde o início, confira o [registro da demanda](cli.md#registro-da-demanda), inclusive em correção rápida ou release avulsa da Fábrica. Use `track ALVO ID check` antes de implementar. Na coordenação manual, registre a entrega, a release e o deploy autorizados no mesmo ID. Se a versão for preparada em outra pasta, vincule-a com `track ALVO ID link PASTA` e forneça ao processo `FABRICA_RUN_ROOT` com o caminho absoluto do alvo original e `FABRICA_RUN_ID` com o ID. Ao retomar, confira o histórico e o estado remoto antes de repetir uma operação. Confira a geração final no [Monitor](monitor.md#conferir-o-registro) e sinalize qualquer perda de visibilidade.

1. Abra uma issue e trabalhe em uma branch própria. Use o tipo correspondente ao efeito da mudança no commit e no título do PR. Use `!` ou `BREAKING CHANGE:` para indicar uma quebra de compatibilidade. [Abertura por tipo](#abrir-e-entregar-por-tipo).
2. Inclua `Closes #N` na descrição, substituindo N pelo número da issue local. O [CI](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/.github/workflows/ci.yml) verifica a referência e executa a auditoria de dependências, a busca de segredos, as suítes e a verificação do pacote no Linux e no Windows. A prova do instalador roda no Linux e pode ser reproduzida no Windows homologado.
3. Confira o resultado de `quality` na revisão atualizada com a base. O [ruleset](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/.github/ruleset.json) exige PR, vincula o check ao GitHub Actions e bloqueia exclusão e atualização sem avanço direto de `main`. Com a [governança ativa](governance.md), confirme também `fabrica/review` e `fabrica/validation`. O Ship solicita o auto-merge para PRs comuns elegíveis. Reserve o merge de versão para decisão humana.

A CLI lê a versão de `package.json`. O comando `npm run build:monitor` gera o leitor do plugin e atualiza seus metadados com a versão da raiz. Execute essa etapa em uma cópia de construção para preservar a árvore revisada. O CI compara a distribuição com o conteúdo extraído de `npm pack` e confere a CLI e o manifesto de versão. A entrega também exige parecer independente.

### Selecionar as provas da demanda

No Ship controlado, informe `FABRICA_RUN_ID` também ao usar caminhos de qualidade personalizados. O registro íntegro deve corresponder a `report.context.run_id`. Arquivos de qualidade isolados não bastam. A seleção com `--run` abaixo corresponde à passagem Git nativa. Para entrega coordenada por fora, siga as instruções de relatório independente ao fim desta seção.

Execute a partir da raiz do alvo. Coloque o relatório de planejamento em `.factory/runs/demanda-a/quality.json` e o contexto aprovado de forma independente em `.factory/runs/demanda-a/quality-context.json`. Use `context.run_id` igual a `demanda-a`. O Ship aplica a política vigente e revalida as provas após atualizar a branch padrão, antes de abrir a issue. Os caminhos do bootstrap em `ship.config.json` podem ficar intactos.

```sh
node ship/bin/ship.mjs new --feat "Ajustar" --run demanda-a
```

Para entregar, prepare o relatório e o contexto de entrega nos mesmos caminhos. A execução precisa de promoção Git vigente. Registre e aprove a branch inteira em `context.environment.branch`, incluindo o número da issue. A branch corrente e a promoção são conferidas a cada revalidação da entrega. A conferência do plano é somente leitura.

```sh
node ship/bin/ship.mjs plan --target main --run demanda-a
node ship/bin/ship.mjs ship ajustar --run demanda-a
```

Use o seletor uma vez. Em `ship`, o argumento exato `--run` seleciona a demanda antes ou depois da descrição. Na migração de chamadas legadas com esse argumento no texto, passe a descrição inteira em um argumento. Por exemplo, `ship "ajustar --run demanda-a"` preserva o texto literal e segue o modo legado. Em `new`, use o par `--run ID`. Valores como `--desc "Ajustar --run demanda-a"` são preservados literalmente.

Para consolidar A+B sem uma promoção Git que cubra todo o conjunto, use um relatório da base de A à saída de B com seu contexto aprovado. Confira com `plan --target main --report RELATORIO --context CONTEXTO` e passe os mesmos arquivos a `ship` por `--quality-report RELATORIO --quality-context CONTEXTO`. Use esse modo explícito também para relatórios independentes. A combinação dos caminhos explícitos com `--run` é inválida. Em versões sem o seletor, siga a [abertura assistida](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/evolucao.md#primeira-entrega-e-cortes-seguintes) se a prova do bootstrap bloquear `new`.

### Abrir e entregar por tipo

Use `new --type docs|refactor|chore "título"`, escolhendo um dos três valores. Mantenha tipo e título juntos. `--desc` e `--run` são opcionais antes ou depois da seleção, uma vez cada. Use `--bug` para `fix` e `--feat` para `feat`. Selecione uma única rota. `--type fix`, `--type feat`, tipo desconhecido, argumento extra e título normalizado vazio bloqueiam a abertura antes dos efeitos.

Classifique pelo efeito real. `docs` exige revisão semântica independente de instruções, exemplos e links, sem teste de comportamento artificial. `refactor` preserva o comportamento e exige regressão proporcional. `chore` cobre dependência ou infraestrutura sem efeito funcional, com avaliação de risco e regressão pertinente. Atualizar o guia e adicionar uma opção funcional exige `--feat` e TDD da lógica. Uma correção em mudança mista ou urgente exige `--bug`, TDD com prova de regressão e gates completos. [Matriz normativa](../spec.md#f7--tipos-de-demanda-do-ship).

Com as provas de planejamento e de entrega preparadas nas respectivas etapas, o fluxo documental usa estes comandos:

```sh
node ship/bin/ship.mjs new --type docs "Atualizar guia" --run demanda-a
node ship/bin/ship.mjs ship "docs: atualizar guia" --run demanda-a
```

Se a issue receber o número 42, a abertura cria `[docs] Atualizar guia` e `docs/42-atualizar-guia`. `new` valida a descrição normalizada e usa o texto original no título da issue e como entrada do slug. Na entrega, a branch determina o tipo e o número. O exemplo gera o commit `docs: atualizar guia (#42)` e o PR `docs: atualizar guia` com `Closes #42`. Escreva o assunto em minúsculas para atender à regra `subject-case` do hook local `commit-msg`. O Ship preserva a caixa informada. Em `fix` e `feat`, somente esses dois prefixos são consumidos. Em docs, refactor e chore, vale um prefixo inicial de qualquer dos cinco tipos.

Na abertura, `documentation`, `refactor` e `chore` são rótulos opcionais. Ausência após uma consulta bem-sucedida gera aviso e a issue segue sem rótulo. Erro de consulta bloqueia a abertura. Os rótulos `bug` e `enhancement` continuam obrigatórios. Consulte a [tabela de abertura](../ship/SKILL.md#abertura-por-tipo-e-retomada) para a correspondência completa.

Uma falha antes da solicitação de criação pode confirmar que nenhuma issue foi criada. Erro ou resposta inválida após a solicitação pode deixar o resultado sem confirmação mesmo após restaurar a branch local. Confira no repositório autorizado título, autor, horário, corpo, número, estado e branch correspondente, quando houver. Só repita depois de confirmar a ausência. Se a issue existir, reconcilie de modo assistido com o mesmo número e vínculo e reaproveite a branch existente. Se a dúvida persistir, pare.

Na retomada, preserve commits e PR existentes e confira `quality` na revisão vigente para o auto-merge. Para voltar a uma versão anterior, siga a [entrega assistida](../plan.md#f7--arquitetura-dos-tipos-do-ship), conservando a issue, a branch, o vínculo e as provas exigidas. Uma entrega puramente documental pode integrar sem mudar a versão.

## Preparar uma versão

O [Release Please](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/.github/workflows/release-please.yml) só opera sobre a branch padrão. As versões vêm de [package.json](../package.json) e do [manifesto](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/.release-please-manifest.json). Mantenha a configuração de uma unidade, com tags `vX.Y.Z`, sem fixar a próxima versão.

- **Automático.** O responsável configura o segredo de Actions `RELEASE_PLEASE_TOKEN` com credencial dedicada a este repositório e permissões de escrita em conteúdo, issues e PRs. Sem ele, o push registra um aviso e dispensa a geração. A conclusão desse job por si só não comprova a criação de uma versão.
- **Manual.** Em Actions, escolha `release-please`, `Run workflow`, `main` e marque `native` para usar a identidade temporária do job. Para abrir um PR assim, o repositório precisa permitir que o Actions crie PRs. Qualquer mudança dessa permissão exige autorização. Restaure a configuração anterior após o uso temporário. Pode ser preciso aprovar o CI do PR no GitHub.
- **Aprovação.** Confira o changelog, `package.json`, lockfile, manifesto e os três controles na revisão proposta. Faça o merge manual do PR de versão. A execução seguinte cria a tag e a release no GitHub. No modo manual, dispare novamente após o merge e confira a revisão da tag.

Os históricos locais, provas da execução, inventário da máquina e backups ficam fora do repositório. Preserve-os separadamente. Para restaurar a distribuição anterior, use o pacote aprovado e o procedimento de reversão do [guia de recuperação](recovery.md).

## Implantação e recuperação

Consulte os [estados de implantação e a reversão do pacote](recovery.md#implantação-e-recuperação).

<a id="f6"></a>

## Governança de pull requests

Veja [como ativar, diagnosticar e restaurar a política](governance.md).

<details>
<summary>Referências históricas de diagnóstico</summary>

<a id="q99-15"></a>

- [Negativa anterior à atualização](historico-governanca.md#q99-15)

<a id="q110"></a>

- [Autoria da renovação](historico-governanca.md#q110)

<a id="q99-14"></a>

- [Retomada de versão direta](historico-governanca.md#q99-14)

<a id="q109"></a>

- [Diagnóstico com histórico vazio](historico-governanca.md#q109)

<a id="q108"></a>

- [Arquivos e autoria ausentes](historico-governanca.md#q108)

<a id="q107"></a>

- [Comparação dos controles após a recusa](historico-governanca.md#q107)

<a id="q99-13"></a>

- [Material de entrega ausente](historico-governanca.md#q99-13)

<a id="q99-12"></a>

- [Revisão da proposta](historico-governanca.md#q99-12)

<a id="q99-11"></a>

- [Antes da adesão](historico-governanca.md#q99-11)

<a id="q99-10"></a>

- [Diagnóstico antes da entrega](historico-governanca.md#q99-10)

<a id="q105"></a>

- [Auto-merge legado](historico-governanca.md#q105)

<a id="q104"></a>

- [Identificador de atribuição ausente](historico-governanca.md#q104)

<a id="q103"></a>

- [Autoria e pareceres vencidos](historico-governanca.md#q103)

<a id="q99-9"></a>

- [Primeira recusa de versão](historico-governanca.md#q99-9)

<a id="q99-8"></a>

- [Roteiro consolidado de diagnóstico](historico-governanca.md#q99-8)

</details>

## Transição do rascunho e confirmação da integração

O CI começa na abertura do PR, inclusive em rascunho. Confira a execução e o emissor antes de marcar pronto. Com base e ponta estáveis, essa transição conserva o mesmo `quality`. Novo commit exige outra prova. Se aparecerem controles concorrentes, interrompa a entrega e confira a origem de cada um. Projetos que já copiaram o modelo devem remover manualmente `ready_for_review` dos eventos de PR e limitar o push à branch padrão do destino.

No Ship legado, observe a diferença entre prontidão prévia, agendamento e integração confirmada. Em caso de recusa, siga a orientação do diagnóstico. Se faltar confirmação, confira o mesmo PR e a mesma ponta antes de considerar outra tentativa. Preserve a decisão humana para integrar a versão.
