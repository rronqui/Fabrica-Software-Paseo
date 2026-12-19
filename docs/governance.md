# Governança automática de pull requests

[Início](../README.md) · [Como entregar](releases.md) · [Contrato técnico](../contracts/interface-contract.md#f6)

A governança vincula cada decisão ao repositório, ao PR e aos commits de origem e destino. A equipe adota a política por repositório. Quem usa apenas a CLI local pode continuar sem configurar o GitHub.

## O que acontece no GitHub

```mermaid
flowchart TD
    PR[Pull request] --> CI[GitHub Actions · quality]
    PR --> R[Revisões técnica e de requisitos]
    PR --> V[Validação independente]
    R --> S[Ship verifica provas e autoria]
    V --> S
    S --> A[fabrica/review]
    S --> B[fabrica/validation]
    A --> G{Três controles válidos?}
    B --> G
    CI --> G
    G -->|Não| P[Corrigir e reavaliar]
    G -->|Sim| K{Tipo do PR}
    K -->|Produto elegível| M[Solicitar integração automática]
    K -->|Versão| H[Decisão humana para o commit exato]
```

O CI testa a alteração. Separadamente, o emissor confiável confere a revisão dos arquivos e as evidências de validação. Ele publica os dois resultados da Fábrica. Um check verde isolado pode ter vindo de outra execução ou identidade. Confira também a origem, a base atualizada e os demais requisitos do repositório.

## Diagnosticar antes de ativar

Use uma distribuição confiável fora do código em revisão. Substitua `DONO/NOME` pelo repositório, `ALVO` pelo clone e `ARQUIVO` pelo caminho privado da política fora dele. O diagnóstico é somente leitura.

```sh
node release-bootstrap/scripts/f6.mjs check --repo DONO/NOME --root ALVO --policy ARQUIVO
```

1. Confira branch padrão, proteções clássicas, regras, aplicativos emissores, permissões e integrações com escrita. Preserve a política anterior. Suspenda a ativação se a leitura for inconclusiva.
2. Prove em ambiente isolado que o emissor consegue recusar uma entrega inválida, publicar os controles de uma entrega válida e confirmar a integração. Preserve uma distribuição anterior para recuperação.
3. Solicite uma proposta com `setup` para um projeto novo ou `upgrade` para um existente, no lugar de `check`. Confira o destino e cada mudança proposta. Aplique apenas com autorização explícita para a proposta vigente, usando `--apply --proposal DIGEST`. Uma proposta alterada exige nova análise.
4. Confira novamente o estado remoto e conclua o ciclo acompanhado. A [referência de implantação](historico-governanca.md#f6) detalha a transição, as reservas e as condições para restaurar a política.

## Quando a integração para

- **Resultado ausente ou inconclusivo.** Verifique o commit, a conclusão do CI, a origem e eventuais execuções concorrentes. Preserve o PR e as provas. Com o emissor autorizado, política e provas privadas selecionadas, entre no clone do projeto e rode `node "CAMINHO_DA_DISTRIBUICAO/ship/bin/ship.mjs" reconcile URL_DO_PR` com o caminho absoluto da distribuição confiável. Essa operação pode publicar resultados e solicitar integração de produto.
- **Base ou arquivos alterados.** Atualize a branch conforme as regras e renove as provas afetadas. Uma aprovação anterior pode ter vencido.
- **Versão proposta.** Confira os quatro arquivos gerados, instalação, retorno à versão anterior e os três controles. Registre a decisão humana sobre repositório, PR, commit e versão antes do merge manual. [Publicar uma versão](releases.md#preparar-uma-versão).
- **Adesão interrompida.** Suspenda a entrega. Preserve a política, o vínculo e a reserva. Reconcilie o escritor antes de retomar. Para desfazer a adesão, revise e autorize uma proposta de `restore`. Confira as proteções originais antes de retirar o emissor.

Mantenha os registros de execução em local privado. Para comunicar um defeito que permita contornar esses controles, use o [canal de segurança](../SECURITY.md).
