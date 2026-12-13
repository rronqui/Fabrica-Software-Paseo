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

1. Abra uma issue e trabalhe em uma branch própria. Use `fix:` para correção, `feat:` para funcionalidade e `!` ou `BREAKING CHANGE:` para quebra de compatibilidade. Use o mesmo padrão no título do PR.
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
node ship/bin/ship.mjs ship Ajustar --run demanda-a
```

Use o seletor uma vez. Em `ship`, o argumento exato `--run` seleciona a demanda antes ou depois da descrição. Na migração de chamadas legadas com esse argumento no texto, passe a descrição inteira em um argumento. Por exemplo, `ship "Ajustar --run demanda-a"` preserva o texto literal e segue o modo legado. Em `new`, use o par `--run ID`. Valores como `--desc "Ajustar --run demanda-a"` são preservados literalmente.

Para consolidar A+B sem uma promoção Git que cubra todo o conjunto, use um relatório da base de A à saída de B com seu contexto aprovado. Confira com `plan --target main --report RELATORIO --context CONTEXTO` e passe os mesmos arquivos a `ship` por `--quality-report RELATORIO --quality-context CONTEXTO`. Use esse modo explícito também para relatórios independentes. A combinação dos caminhos explícitos com `--run` é inválida. Em versões anteriores à F4, siga a [abertura assistida](evolucao.md#primeira-entrega-e-cortes-seguintes) se a prova do bootstrap bloquear `new`.

## Preparar uma versão

O [Release Please](../.github/workflows/release-please.yml) só opera sobre a branch padrão. As versões vêm de [package.json](../package.json) e do [manifesto](../.release-please-manifest.json). Mantenha a configuração de uma unidade, com tags `vX.Y.Z`, sem fixar a próxima versão.

- **Automático.** O responsável configura o segredo de Actions `RELEASE_PLEASE_TOKEN` com credencial dedicada a este repositório e permissões de escrita em conteúdo, issues e PRs. Sem ele, o push registra um aviso e dispensa a geração. A conclusão desse job por si só não comprova a criação de uma versão.
- **Manual.** Em Actions, escolha `release-please`, `Run workflow`, `main` e marque `native` para usar a identidade temporária do job. Para abrir um PR assim, o repositório precisa permitir que o Actions crie PRs. Qualquer mudança dessa permissão exige autorização. Restaure a configuração anterior após o uso temporário. Pode ser preciso aprovar o CI do PR no GitHub.
- **Aprovação.** Confira o changelog, `package.json`, lockfile, manifesto e `quality` na revisão proposta. Faça o merge manual do PR de versão. A execução seguinte cria a tag e a release no GitHub. No modo manual, dispare novamente após o merge e confira a revisão da tag.

Os históricos locais, provas da execução, inventário da máquina e backups ficam fora do repositório. Preserve-os separadamente. Para restaurar a distribuição anterior, use o pacote aprovado e o procedimento de reversão do [guia da Fábrica](../README.md).
