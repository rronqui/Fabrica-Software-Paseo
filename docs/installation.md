# Instalar a Fábrica

[Início](../README.md) · [Primeira demanda no Paseo](paseo.md) · [Recuperação](recovery.md)

Use Node.js `^20.19.0`, `^22.12.0` ou `>=24.0.0`. Para conferir a versão, execute `node --version`. A CLI usa módulos nativos. O pacote é privado no npm e o código é distribuído sob a [licença MIT](../LICENSE).

## Rodar a partir do código

Baixe e extraia o código da [versão desejada](https://github.com/rronqui/Fabrica-Software-Paseo/releases) ou clone o repositório. Para conferir o que está na sua cópia, rode na raiz extraída ou clonada.

```sh
node bin/factory.mjs --version
node examples/demo.mjs
```

A primeira linha informa a versão do pacote. A demonstração termina em `Preparar RED` e apaga o alvo de teste. Para uma demanda persistente, use [outro diretório como alvo](paseo.md#1-escolha-onde-trabalhar).

## Manter uma cópia separada

Na raiz da distribuição confiável, escolha uma pasta dedicada. Ela precisa existir e ficar fora da árvore de origem. O exemplo usa uma pasta nova ao lado da distribuição.

```sh
mkdir ../fabrica-local
node install.mjs --dest ../fabrica-local
node install.mjs --dest ../fabrica-local --check
node ../fabrica-local/bin/factory.mjs --version
node ../fabrica-local/examples/demo.mjs
```

Confira `ok: true`, `drift: []` na verificação e a mesma versão na origem e no destino. Se houver divergência, identifique os arquivos modificados antes de atualizar. Preserve o registro privado `.factory-install` e os originais. O [manifesto](../package.json) define o conteúdo portátil. A instalação não configura o provedor de IA.

## Habilitar o uso com agentes

Abra o projeto que receberá a alteração em uma sessão do Paseo. Informe ao coordenador o caminho da instalação e o pedido. O [tutorial](paseo.md) mostra como conferir os recursos disponíveis, preparar o plano e autorizar a delegação. Para publicar, configure também Git, GitHub CLI e os [controles do repositório](governance.md).

## Desfazer

Use a mesma distribuição de origem e confira os arquivos em `preserved` após a reversão.

```sh
node install.mjs --dest ../fabrica-local --rollback
```

O comando pode remover a CLI de uma pasta inicialmente vazia. Para retornar a uma versão específica, siga o [procedimento de reinstalação](recovery.md#implantação-e-recuperação).
