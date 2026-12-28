---
name: release-bootstrap
description: Preparar controles de entrega em um repositório Git autorizado, incluindo branch padrão, hooks locais, CI, versionamento SemVer e proposta de proteção. Use para estabelecer um fluxo de releases ou adaptar um existente ao projeto de destino.
---

# Preparar a entrega Git

Confirme o repositório, o provedor, o remote e os efeitos autorizados. Use a
[política compartilhada de qualidade](../tdd-orchestrator/references/quality-policy.md)
e consulte [integração de controles](references/quality-enforcement.md) antes de configurar.
O bootstrap prepara os controles. O `ship` opera a entrega e o `tdd-orchestrator`
conduz a implementação comportamental. Uma demanda local pode concluir sem Git.

Quando a preparação integrar uma demanda da Fábrica, confira o [registro original](../docs/cli.md#registro-da-demanda) antes de alterar o projeto. Preserve o mesmo ID na passagem ao Ship. A pasta das provas de bootstrap, sozinha, não registra uma demanda.

## Reconheça o destino

1. Inventarie linguagem, manifests, lockfiles e comandos de instalação, lint, tipos,
   testes, build e execução. Identifique como o artefato expõe sua versão.
2. Confira o caminho da árvore Git e o remote selecionado. Para uma configuração local,
   leia `git symbolic-ref --quiet refs/remotes/<remote>/HEAD` e
   `git config --local --get init.defaultBranch`. A referência simbólica deve apontar
   para a branch do remote selecionado. Uma configuração local explícita pode suprir
   a referência ausente. Em um repositório recém-criado e descartável, registre
   como configuração local a branch escolhida ao inicializá-lo. Valide o nome com
   `git check-ref-format refs/heads/<branch>`. Resolva a origem da divergência
   antes de prosseguir se as fontes discordarem ou se faltar uma branch confiável.
   Para configurar proteção no GitHub, confirme a branch com o campo `default_branch`
   do repositório remoto autorizado.
3. Inspecione a configuração efetiva de hooks (`git rev-parse --git-path hooks`),
   pipelines, versões publicadas e proteções existentes. Em worktrees, verifique se
   o diretório de hooks comum também está no escopo. Preserve recursos do consumidor.

## Configure e prove os controles locais

Os arquivos em [templates](templates/) são modelos inertes. Instale os artefatos
no repositório de destino somente no escopo autorizado. Adapte os modelos ao projeto
e preserve configurações existentes compatíveis.

- **Versionamento.** Para Node, copie `templates/release-please-config.json` para
  `release-please-config.json` e `templates/release-please-manifest.json` para
  `.release-please-manifest.json`. Na inicialização, substitua `0.0.0` pela versão
  SemVer estrita de cada `package.json` correspondente. Confira chaves idênticas nos
  dois manifests, `release-type: node` e uma fonte SemVer resolvível por unidade.
  Preserve releases existentes. Uma unidade isolada na raiz usa
  `include-component-in-tag: false`. Múltiplas unidades usam `true` e componentes
  distintos em cada entrada. Se alguma unidade estiver sem fonte válida ou fora do
  suporte Node do `ship`, registre `E_VERSION_SOURCE` antes de habilitar esse fluxo.
  Use `fix:` para patch, `feat:` para minor e `!` ou `BREAKING CHANGE:` para major.
  Evite `release-as` persistente. Leia a mesma versão no build ou runtime e confira
  sua exposição em `--version`, endpoint ou interface do artefato final.
- **Hooks.** Em Node, adote `templates/commitlintrc.json` como `.commitlintrc.json`
  com `@commitlint/cli` e `@commitlint/config-conventional` instalados no alvo.
  Use Node.js 20 ou superior, compatível com o alvo e suas ferramentas. A partir
  do pacote que contém esta skill, invoque o instalador com a raiz autorizada.

  ```text
  node release-bootstrap/scripts/install-hooks.mjs --repo <raiz-do-repositorio>
  ```

  O instalador verifica a raiz Git e preserva hooks de terceiros. Integre-o ao
  setup do projeto somente quando a localização do pacote e o destino estiverem
  definidos. Em outra stack, use a ferramenta equivalente do alvo e prove os
  mesmos controles. Execute `commit-msg` com mensagem válida e inválida. Exercite
  `pre-push` com quatro campos Git pela entrada padrão. Bloqueie a branch padrão
  como ref local e como ref remota, permita branches de trabalho e entrada vazia.
  `git push --no-verify` contorna o controle local. O teste do pacote usa uma
  árvore temporária e os wrappers reais do Git.

  ```text
  node --test release-bootstrap/test/bootstrap.test.mjs
  ```

- **CI.** Para um alvo GitHub com npm, adapte `templates/github/ci.yml` em
  `.github/workflows/ci.yml`. Leve também `scripts/check-linked-issue.mjs` da skill
  ao caminho `scripts/check-linked-issue.mjs` do alvo se usar esse check. Ajuste a
  instalação e a matriz aos ambientes suportados. Reutilize lint, tipos, testes,
  build e auditorias que o projeto já executa. Em `push.branches`, substitua
  `main` pelo nome da branch padrão do destino se for diferente. Preserve os
  eventos de PR do modelo. Se já copiou o workflow, remova `ready_for_review`
  e aplique o mesmo filtro de push. Assim, marcar o rascunho como pronto
  mantém a execução atual e cada novo commit dispara outra por `synchronize`.
  Agregue os controles exigidos no contexto `quality`. Trate falhas e
  jobs obrigatórios ignorados como falha do gate. Use dados de teste sem credenciais
  reais. Em outro provedor, preserve essas condições e confirme o nome de contexto
  realmente publicado. Use os modelos de issue e PR do GitHub quando aplicáveis.
- **Configuração do Ship.** Use `templates/ship.config.json` se o destino for
  operar o `ship`. Preencha comandos, banco e verificação de versão a partir do
  inventário. Use `backupDir` e `schemaWatchPaths` se aplicáveis. Uma URL de versão
  identifica a unidade em `versionCheckUnit`, com `.` para a raiz. Mantenha a URL
  `null` se o destino não tiver endpoint. A validação das versões dos manifests
  continua aplicável. Defina `qualityReport` e `qualityContext` para a demanda real
  em `.factory/runs/<id>/`. Em `ship plan`, passe `--report` e `--context` de forma
  explícita. Consumidores existentes podem manter os caminhos legados explícitos.

## Configure o servidor somente no escopo autorizado

1. Antes de publicar, audite arquivos rastreados e histórico para segredos e dados
   pessoais. Registre tipo e localização redigidos. Um segredo aberto bloqueia a
   publicação. Confira `.gitignore`, exemplos de ambiente sem valores sensíveis,
   licença e instruções de setup. Preserve a versão anterior e o procedimento de
   backup e migração quando houver dados locais.
2. Para GitHub, ajuste `templates/github/ruleset.json` à branch padrão confirmada.
   Preserve o ruleset existente e reconcilie alterações com autorização. O modelo
   usa o ref exato, PR obrigatório, bloqueio de exclusão e de atualização sem
   fast-forward, e `quality` obrigatório com política estrita. Leia a configuração
   efetiva de volta e confira o contexto emitido pelo CI e a aplicação das regras
   no repositório e na branch reais. Se o plano ou as permissões limitarem a
   proteção, mantenha o estado do servidor pendente ou registre a limitação.
3. Adapte `templates/github/release-please.yml` em
   `.github/workflows/release-please.yml`. Preserve o guard de branch e a execução
   manual somente sobre a branch padrão. Para CI automático, provisione
   `RELEASE_PLEASE_TOKEN` a partir de uma credencial autorizada para o alvo,
   por entrada segura, sem argumento ou log. Confira a presença pelo nome.
   A autenticação local da CLI não autoriza por si só a cópia da credencial.
   Para um ensaio sem segredo pessoal, adapte o disparo manual para selecionar
   explicitamente `github.token`. Confirme a permissão de criação de PRs pelo
   Actions e restaure permissões temporárias ao final. Verifique se o PR de
   versão dispara o CI. A [aprovação de execução](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow)
   pode ser necessária. Se o evento de abertura anteceder o rótulo de release,
   confira o rótulo e atualize a descrição do PR para disparar o CI de novo.
   Exija `quality` aprovado na revisão vigente. O merge do PR de release
   exige decisão manual. Se autorizado, configure auto-merge para PRs comuns e
   leia de volta `allow_auto_merge`. Preserve a referência de issue no PR em retry.

Registre o alvo e a origem da branch identificada, os arquivos preparados, os
checks locais aprovados e os resultados observados no servidor. Considere CI e
ruleset preparados localmente até observar execução e enforcement no provedor.

## Governança F6 por adesão explícita

O modelo mantém apenas `quality` do GitHub Actions (15368 no GitHub.com).
Confirme a integração no alvo. Prepare CI, PR obrigatório, atualização estrita
e auto-merge antes da adesão. Use uma distribuição confiável fora do alvo e
um arquivo JSON exclusivo por destino em diretório persistente protegido fora
do checkout. Confirme o remote, os escritores e as integrações autorizadas.

```text
node release-bootstrap/scripts/f6.mjs check --repo DONO/NOME --root ALVO --policy ARQUIVO
```

- `check` apenas lê. Substitua por `setup` em projeto novo já protegido,
  `upgrade` em existente ou `restore` para propor retorno. Confira o destino,
  a proteção efetiva, o delta local e remoto e o digest. Com autorização,
  repita a mesma operação com `--apply --proposal DIGEST`. Em divergência
  ou após uma etapa parcial, obtenha nova proposta. Repetir uma operação
  já conforme dispensa escrita.
- A CLI usa a sessão atual do `gh` no GitHub.com. Confira separadamente a
  publicação de status e a administração necessária para restaurar a regra.
  Use um ruleset ativo do próprio repositório, exclusivo da branch padrão,
  sem bypass, fork, fila de merge ou aprovação obrigatória. Reconcilie
  controles locais ausentes e origens divergentes antes da adesão.
  Em `setup` e `upgrade`, confira também o `integration_id` dos checks extras
  do ruleset efetivo. Se informado e não nulo, deve ser inteiro seguro positivo.
  Em caso de origem inválida, reconcilie com o responsável antes de solicitar
  nova proposta. Preserve as origens obrigatórias e a referência de retorno.
  Consulte [Q90.3](../contracts/interface-contract.md#q90-bootstrap) para os casos aceitos.
- A primeira aplicação salva a política v1 em `preparing` com a regra anterior
  em `previous` e as proteções independentes em `additional` e `protection`.
  Se faltar prova, mantenha as entregas suspensas. Use um único
  PR em rascunho do próprio repositório, sem auto-merge armado. Após avaliação
  real pelo Ship, leia e autorize a nova proposta. A CLI confere na ponta
  o sucesso recente de `quality` e o `creator.id` do status mais recente de
  cada contexto na lista paginada. Verifica a regra separadamente, acrescenta apenas
  `fabrica/review` e `fabrica/validation` e confirma as regras antes de gravar
  `active`. Uma interrupção exige nova leitura antes da retomada.
- O coordenador registra no JSON confiável, em metadados opcionais `proofs`,
  somente evidências verificadas no alvo. Use `headSha` para identificar a
  ponta ensaiada após fechar o PR e `cycle: true` após confirmar integração
  automática protegida e CI final. Invalide provas vencidas. Registre os
  ensaios de versão separadamente em `manual` e `automatic` (booleanos) e
  a permissão demonstrada de geração automática em `permission` (`granted`
  ou `denied`). Sem prova, mantenha a capacidade pendente. Nunca inclua
  credenciais. A CLI consulta apenas metadados de segredos.
- Use um único coordenador e o mesmo `ARQUIVO` por destino. Durante a aplicação
  a CLI reserva `ARQUIVO.lock` junto da política. O Ship deve reter a entrega
  enquanto houver reserva, reconciliação pendente ou leitura inconclusiva.
  Em `busy`, aguarde. Nunca apague a reserva para liberar o fluxo legado.
- Mesmo sem lock, em `setup` e `upgrade` uma transição confirmada pode ter
  prioridade sobre o erro de proteção ([Q68 A · §14.4](../contracts/interface-contract.md#f6)).
  Em `busy`, aguarde mesmo com `--resume`. Em `reconciliation-pending`,
  suspenda e reconcilie a aquisição. Em `restore-pending`, preserve o emissor
  e conclua o retorno. Preserve o vínculo em todos os casos.
  Sem impedimento prioritário, siga [Q69–Q70 A · §14.4](../contracts/interface-contract.md#f6)
  na proposta e na aplicação. Em `additional-protection`, suspenda e reconcilie
  o resumo com a proteção completa, inclusive se divergirem ao mesmo tempo
  usuários e `strict` ou usuários e emissores por contexto. Em Q70, se houver
  troca de usuário comprovada entre fontes legíveis, mantenha essa orientação
  mesmo que o detalhe acrescente `enabled` à URL de `enforce_admins` do resumo
  ou que uma revisão obrigatória pelos donos do código ou da última alteração
  impeça a adesão. Preserve a exigência de revisão. Em
  `additional-protection-unavailable`, restabeleça a consulta ou obtenha os
  dados faltantes antes de comparar. Nenhum dos motivos autoriza aplicar
  ou retomar.

- Após interrupção, preserve a instalação e a reserva. Somente após confirmar
  a ausência de escritor, declare a retomada com a operação original e
  `--resume --repo DONO/NOME --root ALVO --policy ARQUIVO`. Essa leitura
  confere o PID local e apresenta a identidade da reserva e o estado efetivo.
  Examine a nova proposta, mantenha `--resume` e acrescente
  `--apply --proposal DIGEST` com o novo digest. Se o PID estiver ativo ou
  não puder ser verificado, a retomada fica ocupada.
- Para retorno, suspenda entregas e desarme pedidos pendentes. `restore`
  registra `restoring`, desfaz o delta e confere a proteção anterior, inclusive
  controles independentes, antes de limpar a adesão. A reserva mantém essa
  referência até reconfirmar as proteções e a ausência da adesão. Em
  `restore-pending` mantenha o emissor. Só o retire após `restored`.
  Se faltar a referência histórica, reconcilie com o responsável.

[Origem e licença](SOURCE.md)
