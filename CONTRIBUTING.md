# Contribuir com a Fábrica

[Início](README.md) · [Issues](https://github.com/rronqui/Fabrica-Software-Paseo/issues) · [Segurança](SECURITY.md)

Para começar, reproduza o exemplo em `node examples/demo.mjs` e identifique o primeiro ponto em que a saída ou a explicação diverge do esperado. Correções de exemplos e traduções são bem-vindas.

## Proponha a mudança

Procure uma issue existente ou [abra uma](https://github.com/rronqui/Fabrica-Software-Paseo/issues/new/choose). Inclua o resultado esperado, um exemplo mínimo e as versões relevantes. Use apenas dados fictícios. Para vulnerabilidades, siga a [política de segurança](SECURITY.md).

Trabalhe em uma branch própria. Se precisar de um fork, mantenha a referência à issue deste projeto. Combine alterações de contrato com os mantenedores antes de implementar. Os [critérios de aceite](spec.md), o [plano](plan.md) e as [tarefas](tasks.md) registram as decisões de engenharia.

## Impacto na documentação

Siga a [política de documentação](docs/documentation-policy.md) desde o planejamento. Inclua no PR os guias afetados e como verificou a mudança. Se o uso permanecer igual, explique por quê e indique a prova.

## Teste localmente

Na raiz de um clone confiável, use [Node.js compatível](docs/installation.md). No Windows, o teste de bootstrap exige Git for Windows x64 2.54.0.windows.1. Leia os [requisitos dos hooks](docs/releases.md#preparar-um-clone) antes de instalá-los.

```sh
npm ci --ignore-scripts
npm --prefix plugins/fabrica-monitor ci --ignore-scripts
npm run build:monitor
npm --prefix plugins/fabrica-monitor run typecheck
npm --prefix plugins/fabrica-monitor test
node --test tests/documentation.test.mjs tests/package.test.mjs tests/package-routing.test.mjs tests/v012-distribuicao.test.mjs
npm test
npm run test:bootstrap
```

- Para um comportamento novo ou corrigido, mostre a falha no teste antes da implementação e o resultado após a mudança.
- Para documentação, execute os exemplos, abra os links e confira a renderização. Mantenha [português](README.md) e [inglês](README.en.md) em sintonia. Inclua os arquivos usados pela cópia portátil em `package.json`.
- Restrinja o diff ao objetivo da issue. Exclua credenciais, registros de execução e dados pessoais.

## Envie o pull request

Use Conventional Commits no commit e no título, por exemplo `docs: esclarecer a retomada de uma demanda`. Inclua `Closes #N` no corpo do PR com o número da issue, descreva os testes e declare as limitações. Confira o [fluxo de entrega](docs/releases.md) e acompanhe os [três controles](docs/governance.md). Quando uma ação exigir permissões de mantenedor, peça ajuda no PR sem anexar provas privadas.

Discuta o comportamento observado e trate as pessoas com respeito. Para sugerir uma prioridade, consulte o [roadmap](ROADMAP.md).
