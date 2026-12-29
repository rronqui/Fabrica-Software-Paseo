---
name: ship
description: Operar o fluxo de releases de um repositório já disciplinado (pós release-bootstrap) — cria issue + branch, implementa (direto ou via tdd-orchestrator), abre e reconcilia PRs conforme a política do projeto, acompanha release e faz deploy local. Use quando o usuário pedir para implementar/entregar uma mudança, corrigir bug, gerar release ou atualizar o servidor de um projeto que segue o fluxo issue→branch→PR→release.
---

# ship — operação diária do fluxo de releases

Companheira da skill `release-bootstrap` (que instala o maquinário): esta skill OPERA o
fluxo. O motor determinístico é `bin/ship.mjs` (nesta skill); decisões de implementação
seguem o protocolo abaixo.

## Integração e autorização de entrega

Confira o [registro da Fábrica](../docs/cli.md#registro-da-demanda) desde o início, inclusive em correção rápida ou release. Exija `track ALVO ID check` antes de implementar. No Ship controlado, informe `FABRICA_RUN_ID` mesmo com caminhos de qualidade personalizados e mantenha `report.context.run_id` igual ao ID. Na coordenação manual, registre as etapas reais de entrega, release e deploy. Antes de operar em outra pasta, use `track ALVO ID link PASTA` e passe ao processo `FABRICA_RUN_ROOT` absoluto do alvo original e `FABRICA_RUN_ID`. Na retomada, confira o histórico e os efeitos já confirmados. Confira o acompanhamento após cada registro e ao terminar. Use `track ALVO ID sync` para recuperar publicação pendente sem repetir efeitos. Exija `tracking.complete` e as duas confirmações na mesma geração para declarar o acompanhamento completo. Informe pendências do Monitor e do Progress separadamente.

Leia [entrega integrada](references/integrated-delivery.md) antes dos efeitos.
O fluxo abaixo só opera as ações Git/publicação/deploy autorizadas. Alignment
mantém short/full; entrega local fica com caller/TDD sem bootstrap obrigatório.
Antes de revisão/validação, use a fonte única
[qualidade](../tdd-orchestrator/references/quality-policy.md).
TDD external transfere prova ao ship; após entrega, ship coordena uma única
[triagem retro](../retro/references/protocol.md), nunca durante implementação.
Reserve o auto-merge aos PRs comuns elegíveis. Preserve o rollback autorizado. Use a seleção de capacidades e as observações do [contrato](../contracts/interface-contract.md).
[Origem/licença](SOURCE.md).

## Pré-requisitos

- Repo já bootstrapped (`../release-bootstrap`): ruleset/CI/release-please/hooks.
- Use `gh` autenticado, Git e Node >= 20 em `setup`, `new`, `ship`, `reconcile` e `deploy`.
- `ship.config.json` na raiz do repo (crie com `bin/ship.mjs setup` e preencha).
- [Revisão independente](../deep-review/SKILL.md) com os papéis autorizados.
- Skills alignment, bug-diagnosis e conflict-resolution instaladas.

## Manifesto — ship.config.json

| Campo | Significado |
|---|---|
| dbPath | Banco local para backup no deploy (null se não houver); deve resolver para arquivo regular, não symlink nem arquivo especial |
| backupDir | Diretório do backup (opcional; default: `<dirname(dbPath)>/backup`); origem insegura bloqueia o deploy após stop sem publicar snapshot |
| schemaWatchPaths | Array de caminhos (opcional; `null` e campo omitido preservam o default legado `["src/lib/db.ts"]`); se qualquer um mudou no pull, o deploy avisa sobre possível migração de schema (forward-only) |
| buildCommand | Build de produção (`null` = pular, com evidência `build: NA`) |
| stopCommand | Para o servidor antes de pull/build/start e prova quiescência antes do snapshot; quando configurado, deve ser string não vazia e sua falha bloqueia o deploy (fail-closed), com ou sem `dbPath` |
| startCommand | Inicia o servidor e é obrigatório, válido e não vazio quando `stopCommand` é usado; o deploy já rebuildou via buildCommand — não usar flag de build aqui; DEVE retornar (wrapper/daemonizador como pm2/npm script) |
| versionCheckUrl | URL para conferir a versão servida (null = pular); exige HTTP 2xx, versão estrita SemVer existente e igual à unidade resolvida explicitamente (por padrão a unidade raiz); a checagem remove comentários HTML e procura a partir do texto âncora `Versão da aplicação` (se presente na página) senão a primeira ocorrência |
| versionCheckUnit | Unidade `packages` representada por `versionCheckUrl` (opcional; default `"."`); nunca usa uma unidade raiz implícita equivocada |
| versionCheckTimeoutMs | Timeout da checagem HTTP de versão em milissegundos (opcional; default 10000; valores não positivos usam o default) |

### Fonte de versão e monorepo

Antes de qualquer efeito remoto de `new` ou `ship`, o motor valida
`release-please-config.json`, `.release-please-manifest.json` e o `package.json`
de cada unidade declarada em `packages`. Cada unidade deve usar
`release-type: node`, possuir uma versão SemVer resolvível e corresponder a uma
entrada SemVer do manifesto; unidade ausente, inválida, não-Node ou fora do
repositório falha com `E_VERSION_SOURCE` (fail closed), sem fallback para a raiz.
O `release-please-config.json` também precisa ser um arquivo regular acessível (não
link simbólico); configuração inacessível, dangling ou inválida falha fechado.
Uma configuração sem `release-please-config.json` continua suportando o projeto
raiz, desde que o `package.json` raiz tenha versão SemVer válida.
Quando `versionCheckUrl` está configurado, a checagem compara a versão servida,
após resposta HTTP 2xx, com a versão SemVer estrita da `versionCheckUnit`
explicitamente resolvida no manifesto; ausência, invalidez ou divergência bloqueia
e aciona rollback quando o serviço já foi parado. Em configuração multi-package,
defina a unidade representada pela URL, sem mascarar a validação fail-closed das
demais unidades.
Sem uma URL que identifique a unidade, mantenha `versionCheckUrl` como `null`. Nesse caso o Ship valida as fontes e deixa a versão esperada sem valor.

## Subcomandos do motor

Rode com `node <caminho desta skill>/bin/ship.mjs <subcomando>`. As rotas de execução usam a raiz do repo; `plan` também funciona fora de Git e aceita `--root`.

| Comando | Efeito |
|---|---|
| `bin/ship.mjs new --bug "título"` / `--feat "título"` / `--type docs "título"` (também `refactor` e `chore`) | Valida fontes de versão e pré-requisitos antes dos efeitos e novamente após atualizar a default. Cria a issue e a branch `tipo/N-slug` a partir da default validada |
| `bin/ship.mjs plan --target <branch> [--root <diretório>] [--run <id>] [--report <relativo>] [--context <relativo>]` | Valida qualidade e contexto independentes obrigatórios; emite JSON declarativo `PLANNED`, com sete passos `NOT_EXECUTED`, sem Git/GitHub, subprocessos, rede, escrita, publicação ou deploy |
| `bin/ship.mjs ship "descrição"` (`--run <id>` opcional) | Valida fontes de versão e pré-requisitos. Depois faz commit `<tipo>: descrição (#N)` (prefixo vem da branch), push, PR com exatamente um `Closes #N` canônico e solicitação de auto-merge squash conforme a política. `--body-file <arquivo>` valida todos os marcadores `Closes #N` contra a issue da branch antes de qualquer commit/push/PR e, em PR existente, faz retry body-only sem exigir commit |
| `bin/ship.mjs reconcile URL_DO_PR` | Com adesão à F6, reavalia o PR indicado. Pode publicar ou retirar resultados, desarmar pedidos e solicitar auto-merge de produto. Para versão, o responsável decide e o coordenador integra manualmente. |
| `bin/ship.mjs deploy` | Valida configuração/comandos, `versionCheckUnit` e fontes SemVer antes de qualquer efeito; também revalida as fontes e a unidade após o pull antes do build novo, preservando `build: NA` com reason/evidence quando aplicável. Falha após `stopCommand` aciona o rollback idempotente descrito a seguir. |

`plan` requer Node e provas válidas. A raiz de `--root` é o diretório atual por padrão. Exemplo a partir da distribuição, com um projeto que já contém a prova independente da revisão.

```sh
node ship/bin/ship.mjs plan --root "../projeto" --target main
```

Espere `PLANNED` com sete etapas `NOT_EXECUTED`. Para selecionar uma execução, `--run ID` restringe o plano a `.factory/runs/ID/` e exige o vínculo correspondente. Para caminhos personalizados, indique o par completo e seguro com `--report` e `--context` em `plan` ou `--quality-report` e `--quality-context` em `ship`. Não misture execuções nem substitua uma seleção explícita que falhou. O resumo da onda não é um relatório.

Um contexto personalizado isolado como `.omp/approved.json` não identifica a execução. Acrescentar apenas `--context .omp/approved.json` ao exemplo deve bloquear o plano com código 1 mesmo que o digest coincida com o do relatório padrão.

Flags são únicas; valores ausentes, outra flag, desconhecidos ou posicionais
bloqueiam. Não há modo legado sem relatório. O target é solicitado, não resolvido
ou verificado remotamente; o plano não autoriza entrega nem atesta prontidão.

### Abertura por tipo e retomada

Escolha um único seletor. Em `--type`, mantenha o tipo e o título em argumentos consecutivos. `--desc <texto>` e `--run <id>` podem ficar antes ou depois da seleção, uma vez cada. Seletores conflitantes, argumentos extras, `--type fix`, `--type feat`, tipos desconhecidos e título normalizado vazio bloqueiam antes dos efeitos.

| Tipo da branch | Seletor | Prefixo da issue | Rótulo |
|---|---|---|---|
| `fix` | `--bug` | `[bug]` | `bug` obrigatório |
| `feat` | `--feat` | `[feat]` | `enhancement` obrigatório |
| `docs` | `--type docs` | `[docs]` | `documentation` opcional |
| `refactor` | `--type refactor` | `[refactor]` | `refactor` opcional |
| `chore` | `--type chore` | `[chore]` | `chore` opcional |

Na abertura, uma consulta bem-sucedida que não encontre um rótulo opcional gera um aviso e permite criar a issue sem ele. Falha na consulta bloqueia a abertura. O motor só consulta rótulos existentes. A abertura valida a descrição normalizada e usa o título bruto na issue e para gerar o slug. Com a issue 42, `new --type docs "feat!: Guia"` gera `[docs] feat!: Guia` e `docs/42-feat-guia`.

`ship` usa o tipo e o número da branch, inclusive ao retomar uma branch já existente. Nas rotas `fix` e `feat`, a normalização consome apenas um prefixo convencional inicial `fix` ou `feat`. Nas três novas rotas, consome no máximo um dos cinco prefixos. Na branch do exemplo, `ship "feat!: guia"` gera o commit `docs!: guia (#42)` e o PR `docs!: guia` com `Closes #42`. O exemplo usa `!` para indicar quebra de compatibilidade. Escreva o assunto da entrega em minúsculas para atender à regra `subject-case` do hook local `commit-msg`. O Ship preserva a caixa informada.

Em caso de erro na abertura, identifique se a criação falhou comprovadamente ou se a solicitação ficou sem confirmação. A restauração da branch local ainda pode deixar uma issue criada. Antes de repetir, confira no repositório autorizado título, autor, horário, corpo, número, estado e branch correspondente, quando houver. Repita apenas após confirmar a ausência da issue. Se ela existir, reconcilie de modo assistido com o mesmo número e vínculo e reaproveite a branch existente. Se persistir a dúvida, pare. Na entrega, reaproveite o PR existente. Com adesão, siga a [reconciliação da F6](references/integrated-delivery.md#f6) antes de repetir qualquer efeito.

### Fronteiras de validação e rollback do deploy

O deploy separa validação de efeitos em duas fronteiras:

- **Pré-efeitos (antes de `stopCommand`)**: valida configuração, comandos, `versionCheckUnit`,
  fontes SemVer e alinhamento da branch default; quando `stopCommand` existe, `startCommand`
  já deve ser válido e não vazio. Falhas nesta etapa encerram o deploy sem parar o
  serviço.
- **Pós-`stopCommand` bem-sucedido ou potencialmente interrompido**: mantém uma única
  fronteira de rollback para snapshot, pull/config reread, revalidação das fontes
  SemVer, diff/schema, build (ou `build: NA` com reason/evidence), restart e
  `versionCheck`. Desde a primeira tentativa de parada, mesmo parcial, uma falha
  exige aguardar um único retorno. Após tentar iniciar a candidata, mesmo que o
  início falhe, o Ship exige nova prova de parada. Tenta o comando ativo e, se
  necessário, o anterior distinto. Preserva o diagnóstico da falha inicial.
  Sem parada comprovada, bloqueia reset e reinício. Com parada comprovada,
  tenta repor a revisão anterior, executar o build aplicável e iniciar o serviço.
  Só confirma o retorno com HTTP 2xx e SemVer exata usando URL, unidade, versão
  e timeout anteriores, capturados antes das alterações.

### Como ler o resultado

Após localizar a raiz Git, leia a última linha `DEPLOY ` com o JSON do
[contrato](../contracts/interface-contract.md#12-f8--resultado-do-deploy).
Compare `expected` e `observed` para a candidata pós-pull e `recoveryExpected`
e `recoveryObserved` para o retorno. A última SemVer válida de resposta 2xx
pode divergir. Nesse caso a versão saudável permanece incerta. Sem sinal
configurado ou valor resolvido, o campo correspondente fica `null`.

| Saída e canal | Resultado | Ação do operador |
|---|---|---|
| 0 · stdout | `CONFIRMED` · `NOT_REQUIRED` | A candidata respondeu com HTTP 2xx e versão exata. Acompanhe o serviço. |
| 0 · stdout | `UNVERIFIED` · `NOT_REQUIRED` | Atualização sem URL. A saúde é desconhecida. Confira manualmente se houver serviço. |
| 1 · stderr | `BLOCKED` · `NOT_ATTEMPTED` | Corrija a pré-condição que impediu a atualização. |
| 1 · stderr | `FAILED` · `NOT_ATTEMPTED` | Falha sem tentativa de parada. Confira o estado manualmente. |
| 1 · stderr | `FAILED` · `CONFIRMED` | Mantenha a anterior confirmada e investigue a falha antes de repetir. |
| 1 · stderr | `FAILED` · `PENDING` | Falta comando necessário, alguma etapa falhou ou o sinal anterior falta, diverge ou não responde. Pode haver indisponibilidade. Suspenda a promoção e abra incidente. |

`cause` identifica a falha original. Siga `action` e evite repetir o retorno.
`durationMs` inclui a recuperação. Cada sondagem tem até 20 tentativas e 19
intervalos de 100 ms, com timeout próprio por tentativa. Com o padrão de
10.000 ms, reserve 201.900 ms por etapa antes da margem. Meça cada janela
externamente no ensaio. Restrinja o acesso aos diagnósticos e logs de
subprocessos, que podem incluir informações privadas.

**Pacote e dados.** A CLI sem serviço dispensa endpoint e banco. Antes de
uma implantação incompatível com dados persistentes, exija backup verificável,
prova de restauração, limite de reversibilidade e decisão favorável registrada
pelo responsável pelos dados. Bloqueie a implantação se faltar qualquer um
desses elementos. O retorno do serviço não comprova restauração dos dados.

## Protocolo de entrega (agente)

### Qualidade compartilhada em todos os caminhos

O `setup` preserva configurações existentes. Ao criar `ship.config.json`, usa `qualityPolicyVersion: 1` e os seguintes caminhos.

| Campo | Padrão |
|---|---|
| `qualityReport` | `.factory/runs/release-bootstrap/quality.json` |
| `qualityContext` | `.factory/runs/release-bootstrap/quality-context.json` |

Sem `--run` e sem seleção personalizada, valide o par dessa execução. Só se ambos os arquivos atuais estiverem comprovadamente ausentes é permitida a leitura do par completo `.omp/state/quality.json` e `.omp/state/quality-context.json`. Um par parcial, inválido, inseguro ou inacessível bloqueia. Não crie nem grave em `.omp`. Refaça o relatório e obtenha o contexto independente para a mesma revisão. Não recapture a base após implementar.

Um par antigo validado retorna `legacy: false`. O aviso `E_QUALITY_LEGACY` identifica apenas a dispensa histórica em fluxo opcional sem política, seleção ou provas. Para trabalho novo, adote a política 1 e os campos acima. A dispensa não serve para `plan` nem comprova revisão. Preserve as reconferências de qualidade antes dos efeitos.

Antes de implementar, leia a fonte única
[política](../tdd-orchestrator/references/quality-policy.md). Capture baseline, classifique risco e planeje documentação/verificações no
relatório de qualidade. Trivial, diagnóstico e TDD compartilham essa política;
não execute um segundo ciclo TDD para um bug já diagnosticado.
Para vincular as recomendações ao destino Git, inclua desde o planejamento
`report.context.environment.deliveryTarget` no contexto coberto pelo digest
independente. [Vínculo da entrega](references/integrated-delivery.md#pós-entrega)

O gate mecânico de qualidade usa `tdd-orchestrator/lib/quality.mjs` e sua CLI
`bin/quality.mjs`; `planning` verifica prontidão antes da implementação e
`delivery` exige relatório, documentação e revisão atuais antes da publicação.
Consulte o contrato de argumentos da CLI e forneça o relatório ao motor ship.
Uma aprovação TDD vigente pode ser reaproveitada se escopo, conteúdo, critérios,
ambiente, independência e protocolo satisfizerem a rodada de entrega. Se faltar
alguma prova, complete a rodada existente; não invente uma aprovação.

Documentação funcional e segurança são avaliadas semanticamente pelos revisores
já atribuídos, na mesma revisão do código/testes. A validação de hashes não
substitui essa leitura. P0/P1 válidos abertos bloqueiam a entrega, inclusive após
o teto de rodadas; o teto interrompe a automação para decisão de correção ou
adiamento, sem conceder dispensa do gate.

1. **Intake**: rode `new`. Se o usuário já forneceu issue/branch, pule.
2. **Alinhamento (obrigatório para todo pedido)**: leia `../alignment` e
   conduza a entrevista de alinhamento antes de qualquer roteamento:
   mudança trivial → rodada rápida (até 3 perguntas); comportamental → até a
   fronteira esvaziar; pedido totalmente especificado → declare o fechamento
   rápido com o motivo (nunca pule em silêncio). O resultado do alinhamento
   dirige o roteamento do passo 3, inclusive para merge, release, deploy e
   revisão isolada.
3. **Roteamento da implementação**:
   - **Somente documentação** (`docs`): implemente diretamente e obtenha revisão semântica independente de instruções, exemplos e links. Teste artificial de comportamento é inaplicável.
   - **Refatoração** (`refactor`): preserve o comportamento e rode regressão proporcional ao que foi alterado.
   - **Dependência ou infraestrutura sem efeito funcional** (`chore`): avalie o risco e rode a regressão pertinente.
   - **Nova funcionalidade** (`feat`, inclusive ao acrescentar lógica a uma mudança de documentação): leia
     `../tdd-orchestrator` e execute o protocolo dela com estas respostas fixas:
     - Fase 0 passo 2 (branch): "use a branch existente `<branch>`; merge_target
       `<default>` — delivery: external; a entrega final será via PR pelo fluxo
       ship, nunca merge local".
     - Fase 0 passo 10 (ok do plano): apresente ao usuário e aguarde.
     - Entrega final passo 5: com `delivery: external` registrado, o passo encerra
       sozinho (`merge_status: SKIPPED`, sem pergunta). Prossiga para o gate de
       revisão (passo 4) e siga a rota de publicação do passo 5 conforme a adesão.
       O ruleset do repo bloqueia push direto; merge local na default é sempre
       errado neste fluxo.
   - **Correção de bug** (`fix`, inclusive em mudança mista ou urgente): exija TDD com prova de regressão e gates completos. Leia `../bug-diagnosis` e execute-a como a
     própria disciplina de implementação — o loop completo até a Fase 6 (feedback
     loop vermelho → minimizar → hipotetizar → instrumentar → fix com teste de
     regressão → limpeza/registro). Ela SUBSTITUI o roteamento trivial/comportamental
     para correções de bug: NÃO re-rota o fix; após a Fase 6 prossiga direto para o
     gate de revisão (passo 4).
4. **Gate de revisão (obrigatório)**: o gate revisa COMMITS, nunca working tree.
   Antes de qualquer deep-review: se o working tree tem mudanças não commitadas,
   commite a implementação preparando apenas os arquivos autorizados e conferidos e mensagem `<tipo>: implementação (#N)`
   — o `<tipo>` vem do prefixo da branch (`fix`, `feat`, `docs`, `refactor` ou `chore`), sem
   duplicar prefixo (commitlint); no caminho TDD a árvore já chega limpa e este
   commit não acontece. Depois verifique `git rev-list --count <default>..HEAD`
   com `git status --short` vazio: zero → nada para revisar; informe o usuário e
   PARE (não dispare revisores sem material). Se após o commit ainda sobrarem
   mudanças não commitadas (arquivos regenerados por hook/build), classifique-as
   no inventário de qualidade e determine se afetam o produto revisado. Alteração
   relevante exige nova revisão sobre o conteúdo que será entregue; não a ignore.
   O gate de branch revisa commits. Com material e a implementação
   concluída (suíte verde no caso TDD), leia `../deep-review` e execute-a em
   modo **branch base** com base = branch default do repo (informe-a como chamador;
   NUNCA pergunte ao usuário nem use outro modo), passando como instruções
   adicionais: "`docs/review-feedback.md` é log do gate — fora do escopo de
   achados". Depois percorra os sub-passos 4.1–4.5 — valem para qualquer caminho
   de implementação (trivial, TDD ou correção de bug). Rodada = uma execução da
   deep-review + as correções que ela gera; o teto é de **2 rodadas**.

   **4.1 Triagem**: classifique cada achado como válido ou falso positivo com
   justificativa concreta (caminho de código/condição de disparo). Só P0/P1 válidos
   bloqueiam. Sem P0/P1 válido → siga ao passo 5 (4.5 é executado no caminho).

   **4.2 Roteamento** — para cada P0/P1 válido, classifique ANTES de corrigir:
   - **Discreto**: localizado (poucos arquivos), sem tocar `interface-contract.md`
     nem fronteira de módulo, sem mudar comportamento documentado além do que o
     próprio achado descreve → entra no loop de correção (4.3).
   - **Estrutural**: toca `interface-contract.md`, cruza fronteira de módulo (novo
     tipo/variante/evento sem branch no lado consumidor) ou muda decisão de design →
     PARE e pergunte ao usuário:
     - (a) abandonar este ship e abrir um novo ciclo ship+TDD do zero para o fix
       estrutural (este ship encerra aqui; não execute 4.5 — o gate do novo ciclo gera o próprio feedback);
     - (b) corrigir agora no loop mesmo assim — registrada na evidência, essa
       escolha isenta o fix da reclassificação de contrato em 4.3 (a decisão já foi
       do usuário);
     - (c) adiar a entrega e registrar o achado ainda aberto; não publicar.
     A espera pela decisão não consome rodada do teto de 2; a correção pela escolha
     (b) acontece dentro do ciclo normal de rodadas (4.3/4.4).

   **4.3 Loop de correção** — para achados discretos, nesta ordem:
   1. **Mini-RED**: achado reproduzível → escreva o teste de regressão ANTES do
      fix, numa costura que exercite o padrão real do bug (critério da Fase 5 de
      `../bug-diagnosis`), e veja-o falhar. Sem costura correta OU repo sem
      infraestrutura de testes → registre "sem costura" + motivo na evidência e
      siga sem o teste.
   2. **Fix**: correção que cruza fronteira de módulo, toca múltiplos arquivos ou
      introduz/muda tipo compartilhado → solicite ao coordenador o papel `backend-developer`
      ou `frontend-developer` (briefing: achado completo, caminho do teste de
      regressão já falhando — ou o passo de reprodução manual se o achado está
      "sem costura" —, critério de done; testes são read-only para o
      delegado — ele implementa só o fix); delegação falhar (agente desconhecido,
      output inválido ou bloqueio) → aplique você mesmo. Fix localizado → aplique
      você mesmo.
   3. **Doc**: fix restaura comportamento pretendido → nada a atualizar. Fix muda
      comportamento documentado (spec, README de API, contrato de payload) →
      atualize a doc afetada no mesmo commit; doc não trivial → delegue ao
      `spec-kit-author` (mesma regra de fallback da delegação do fix).
      Fix toca `interface-contract.md` → reclassifique como estrutural e volte a
      4.2 (exceto se a escolha (b) já estiver registrada na evidência).
   4. **Verde + commit**: rode a suíte de testes do projeto até verde (repo sem suíte: registre "sem suíte" na evidência e siga) e commite
      preparando apenas os arquivos autorizados e conferidos e mensagem `<tipo>: correções da revisão (rodada K) (#N)`
      (nunca via ship.mjs) — teste de regressão, fix e doc no mesmo commit.

   **4.4 Re-review e teto**: após o commit de correção, repita a deep-review sobre
   o diff completo da branch com as mesmas instruções adicionais (log do gate fora
   do escopo de achados):
   - Sem P0/P1 válido → siga ao passo 5 (4.5 no caminho).
   - Com P0/P1 válido e rodada < 2 → os achados novos voltam à triagem (4.1) da
     próxima rodada, incluindo a classificação de roteamento (um fix pode gerar
     achado estrutural).
   - Com P0/P1 válido após a 2ª rodada → PARE e pergunte ao usuário:
     - (a) corrigir os achados restantes mesmo assim → aplique a disciplina de 4.3
       aos achados restantes e obtenha autorização para nova rodada de revisão
       independente; somente sua aprovação atual permite seguir ao passo 5;
     - (b) adiar a entrega com os achados documentados, mantendo o gate bloqueado;
     - (c) abandonar → este ship encerra; registre os achados na evidência apenas;
       não execute 4.5 (não commitar feedback em branch que não será publicada).
     Registre a escolha na evidência. Nunca shipar por conta própria nesse estado.
   Achados P2/P3 (de qualquer rodada) são não bloqueantes: guarde-os para a
   evidência do passo 5.

   **4.5 Feedback persistente** — execute imediatamente antes do passo 5, em todo
   caminho que chega lá: havendo qualquer P0/P1 VÁLIDO no gate (qualquer rodada),
   registre os achados em `docs/review-feedback.md` do repo — o registro é
   idempotente pela chave (categoria, caminho): se já existe linha com a mesma
   categoria e o mesmo caminho (ou ambas sem campo `arquivo:`, no caso
   transversal), não anexe duplicata. Formato de cada entrada nova:
   `- <data ISO> [P<n>] <categoria curta>: <o que observar> (arquivo: <caminho>)`
   (crie o arquivo com o header `# Feedback de review` se não existir). Houve
   entrada nova → commit separado: `docs: feedback de review (#N)`; nada novo →
   pule o commit. Falso positivo NUNCA vira entrada.
5. **PR**: grave a evidência do gate em `.git/ship-review-evidence.md` (veredito
   consolidado, contagem de achados por prioridade, triagem de falsos positivos,
   P2/P3 não bloqueantes com localização, decisão de escalation se houve; quais
   P0/P1 válidos tiveram teste de regressão vs "sem costura"; docs atualizadas por
   commit; classificação (discreto/estrutural) de cada P0/P1; linhas anexadas em
   `docs/review-feedback.md`; inclua também a saída do validator se houve TDD;
   inclua a hipótese confirmada do diagnóstico e achados de arquitetura se o
   caminho foi correção de bug (../bug-diagnosis)). Mantenha a evidência completa privada.
   Confira a revisão final inclusive após o commit de feedback. Renove as provas
   se o conteúdo mudou. Confira a política e a autorização antes de cada efeito.

   - **F6, PR comum novo.** Em `active` ou `preparing`, com os gates aprovados e autorização para publicar a
     ponta revisada e abrir o PR, use a interface do repositório para abrir o PR
     sem auto-merge. Em `preparing`, abra em rascunho. Inclua a descrição
     e `Closes #N` da issue. Só após a abertura obtenha a URL canônica e o número
     atribuído ao PR. Por exemplo, para a issue #42, se a abertura devolver PR #47,
     use 47 no vínculo.
   - **F6, PR existente.** Use a URL atual, sem nova abertura ou push para retomar.
   - **Nos dois casos F6**, confirme número, base e SHAs completos reais no PR.
     Confira a ponta contra a revisão aprovada e componha a [prova privada vinculada](references/integrated-delivery.md#f6).
     Com autorização para os efeitos da reconciliação, execute
     `bin/ship.mjs reconcile URL_DO_PR`. Se faltar autorização, ferramenta ou
     confirmação, pare. Se a ponta mudou, renove as provas antes de prosseguir.
     Se o Ship bloquear por `quality`, confira todas as páginas por SHA
     conforme o [contrato F6](../contracts/interface-contract.md#f6). Na mesma árvore,
     `Quality` bloqueia mesmo sozinho. Um `quality` na ponta e outro no temporário
     não são duplicatas. Corrija a origem antes de reconciliar. Se o merge já ocorreu,
     mantenha a confirmação pendente até validar o CI integrado, sem repetir o pedido.
     Confira checks e status paginados na ponta e no integrado separadamente.
     Um check `fabrica/review` na ponta ou status `Quality` no integrado suspende
     a confirmação. Se faltar uma leitura, pare. Para retomar, reconfira o par
     na ponta e o `quality` do push integrado sem exigir vínculo ao PR ou novo
     CI na ponta quando o temporário foi usado.
     Em cada página, compare o `head_sha` de todos os checks com o SHA consultado,
     inclusive no temporário e fora de `quality`. Se divergir, pare. Após o merge,
     uma recusa informa que ele ocorreu, que a confirmação está pendente e o motivo.
     Corrija a causa indicada e retome com `reconcile` sem reenviar o pedido.
     Se a primeira página do integrado trouxer um check `fabrica/review` e a
     segunda um `quality` de outro SHA, trate primeiro o homônimo de status.
     Confira novamente todas as páginas antes de confirmar. Mesmo uma divergência
     de SHA só em `lint` mantém a confirmação pendente.
     Se aparecer `Retirada pendente`, preserve o recibo e não reenvie status
     manualmente. Uma primeira negativa sem resposta mantém esse aviso mesmo
     se o histórico confirmar o efeito. Só o Ship pode prosseguir após perda
     simples ao retirar um sucesso, conforme o [contrato, §14.3](../contracts/interface-contract.md#143--mudança-e-retirada).
     Para [primeira negativa e retomada (Q72)](../contracts/interface-contract.md#q72),
     confira se a prova original pertence ao PR mesmo quando a recusa indicar
     rota inválida. Em versão, confira a base e a versão dos gerados no título
     atual antes de retomar. Se a ponta foi compartilhada, recuperar exclusividade
     sem eventos ainda exige reavaliação. Preserve a intenção e o histórico.
     Use `reconcile` para conferir o efeito anterior. Uma confirmação dispensa
     reenvio e uma prova nova não reativa a intenção vencida. Confira à parte
     o desarme e a retirada de aprovações afetadas.
     Ao [conferir uma recusa (Q73)](../contracts/interface-contract.md#q73),
     se houver P1 na revisão e faltar a validação atual, espere só a primeira
     negativa de revisão. Corrija também a falta antes de pedir aprovação.
     Após leitura indisponível, restabeleça o acesso e use `reconcile`.
     Se houve troca comprovada da prova ou do título de versão, restaurar o
     valor não libera a tentativa antiga. Preserve o recibo, reconcilie os
     efeitos e resolva as pendências antes de reavaliar.
     Se a base avançou e o pedido rearmou, confira o componente na base atual
     e o estado do auto-merge. Sem correspondência confirmada, pare e leve
     a divergência ao coordenador. Mesmo sem publicação, confira se houve
     desarme autorizado, inclusive após erro.

     Na primeira recusa de versão, use o [mapa de verificadores](../contracts/interface-contract.md#q77)
     para conferir a causa inicial e os status do PR. Mesmo sem inventário,
     compare as execuções dos eixos entre si e com os autores. Examine
     separadamente a cópia privada e o relatório em disco, inclusive hashes
     de base e impacto das alterações. Se a mesma instrução devolver bytes
     diferentes, preserve o recibo e estabilize a fonte antes de uma nova
     avaliação com `reconcile`. Voltar aos bytes iniciais durante a leitura
     não resolve o conflito. Se uma referência malformada vier antes da
     duplicata (Q77.3, complemento Q78), o erro inicial continua sendo
     `E_QUALITY:rejected:quality`. Confira também a primeira referência.
     Com histórico vazio e sem outra rejeição, espere zero envios mesmo
     com essa mensagem. A falta da coleta por conflito não comprova perda.
     Na [primeira recusa Q79](../contracts/interface-contract.md#q79),
     confira se o relatório e o contexto foram reconferidos. Com contexto
     de versão 2 e relatório íntegro, a recusa permanece. Espere dois
     `failure` se os bytes forem estáveis e nenhum envio por essa prova
     se mudarem ou a releitura falhar. Se aparecer um rótulo genérico,
     confira o tipo do caminho ou ID e os demais campos. Uma revisão
     ausente pode ser a primeira mensagem mesmo com reprovação comum.
     Na [conferência Q80](../contracts/interface-contract.md#q80), se faltar
     o digest, confira também a versão do contexto. Na primeira decisão
     sem histórico, com destino confirmado e provas estáveis, a versão 2
     exige dois `failure` mesmo com `missing:quality`. Com versão 1 e só
     essa falta, espere zero envios. Se a comparação funcional parar em
     `docs: [null]` com `inconclusive:quality`, corrija a referência e
     confira se o documento atualizado consta do inventário e do delta.

     Na [conferência Q81](../contracts/interface-contract.md#q81), se houver
     também um controle nulo só em disco, confira se o contexto é distinto
     do relatório e dos recibos e se a releitura confirma os bytes. Nessas
     condições, mantenha a previsão de zero ou dois envios de Q80 mesmo
     com a falta adicional. Corrija o controle e o contexto antes de retomar.
     Se `docs: {}` causar `inconclusive:quality`, informe uma lista de
     referências à documentação funcional atualizada e refaça contexto
     e recibos antes de validar novamente.

     Na [Q102](../contracts/interface-contract.md#q102), na primeira
     negativa direta de versão, confira separadamente a lista de autores e os
     relatórios privado e validado em disco. Mesmo sem as listas de arquivos
     e autores, compare o segundo retorno sem distinguir caixa. Se só o
     autor vigente em disco coincide, mesmo com outro autor ou vínculo
     vencido na cópia privada, espere um único `failure` em `fabrica/review`
     sob as guardas v1. A primeira causa continua `E_QUALITY:missing:review`.
     Divergência isolada ou coincidência só em prova vencida não justifica
     envio. Complete as listas e revalide conforme Q101.

     Na [Q101](../contracts/interface-contract.md#q101), o PR pode estar
     desarmado e a confirmação ainda faltar no recibo. Se a gravação e a
     repetição falharem, preserve o recibo, corrija a escrita local e retome
     com `reconcile` no destino original sem repetir o desarme manualmente.
     Na primeira negativa direta de versão, confira a revisão interna e o
     contexto da autoria nas cópias privada e em disco. Com listas ausentes,
     uma coincidência só em prova alheia não justifica publicar `failure`.
     Complete as listas e revalide com provas vigentes.

     Na [Q100](../contracts/interface-contract.md#q100), se o primeiro desarme
     não surtir efeito, confira o pedido ativo no destino original antes de
     nova tentativa autorizada via `reconcile`. Se a gravação falhar, preserve
     o recibo. `Desarme pendente.` indica falta de confirmação durável.
     A confirmação pode já estar salva mesmo com saída 1. Corrija a gravação
     e reconcilie antes de publicar, sem repetir a ação por conta própria.
     Na primeira negativa de versão, `E_QUALITY:missing:review` pode vir com
     `failure` só na revisão. Confira se o autor do relatório assinou um
     retorno, inclusive com outra caixa. Complete as listas e obtenha
     retorno independente se houver coincidência antes de revalidar.

     Na [Q99.6–7](../contracts/interface-contract.md#q99-6), se falhar a gravação
     da confirmação na versão, preserve o recibo e corrija a causa local antes
     de retomar com `reconcile`. A confirmação pode já estar salva. Em produto
     de volta a pronto, a saída 0 com `Desarme pendente.` e confirmação
     pendente permite que o auto-merge ainda esteja ativo. Confira o PR original
     e reconcilie sem repetir o desarme, inclusive após tratar erro de limpeza.

     Na [Q99.4](../contracts/interface-contract.md#q99-4), se a retomada de
     versão indicar leitura inconclusiva e desarme pendente, a leitura atual
     falhou e a ação anterior continua sem confirmação. Preserve o recibo,
     restabeleça a leitura e retome com `reconcile` no PR original sem repetir
     o desarme. O aviso de desarme sozinho não indica falha de leitura.
     Se houver erro de gravação ou divergência, trate a causa indicada.

     Na [Q99](../contracts/interface-contract.md#q99), se aparecer
     `Desarme pendente.`, compare a base e a origem com o destino da tentativa.
     Mesmo no mesmo PR, outra referência ou outro SHA não comprova o desarme.
     Preserve o recibo, confira merge e eventual rearme e use `reconcile`
     no PR original após resolver a divergência, sem repetir a ação às cegas.

     Na primeira negativa de versão, `E_QUALITY:missing:review` pode coexistir
     com um único `failure` de revisão. Se faltarem arquivos, confira também
     o formato de `review.returns`, mesmo sem autores. Restaure as listas
     e confira o vínculo e a vigência da prova antes de reconciliar.
     A falta isolada de uma lista não justifica forçar um envio.

     Na [Q98](../contracts/interface-contract.md#q98), um único aviso de
     gravação local recuperada pode abranger as intenções e a confirmação
     do desarme. Preserve a confirmação válida. Investigue a leitura se
     houver também aviso de leitura inconclusiva. Não repita o desarme
     nem force envios. Resolvidos os impedimentos, use `reconcile` no PR
     original e confira no histórico cada retirada devida.

     Na [Q97 A](../contracts/interface-contract.md#q97), o aviso de desarme
     concluído vale para o pedido anterior. Se surgir também aviso de novo
     pedido ativo no mesmo destino, reconcilie o PR original antes de
     publicar, mesmo se as retiradas tiverem sucesso. Outra ponta recusada
     não comprova rearme. Pare no conflito. Se a gravação das intenções
     falhar e for recuperada, confira separadamente eventual erro de leitura.
     Aguarde nova chamada de `reconcile` e confira as retiradas pelo histórico.

     Na [Q96 A](../contracts/interface-contract.md#q96), confira no recibo
     a mesma ação e destino do aviso de desarme concluído. Se outra ponta
     for recusada depois, pare no conflito. Se a gravação das intenções
     falhar e a imagem própria for recuperada, preserve a confirmação
     válida. Nos dois casos, não repita o desarme. Resolvido o conflito,
     use `reconcile` no PR original para a retirada pendente.

     Na [Q95 A](../contracts/interface-contract.md#q95), se falhar a gravação
     do recibo, aguarde nova chamada para enviar status, mesmo após recuperação
     local. O desarme autorizado pode ocorrer nessa chamada. Se houver
     `Retirada pendente.`, use `reconcile` no mesmo PR e confira no histórico
     quais sucessos próprios ainda exigem retirada. Pare em conflito ou perda
     de reserva. Se as leituras das retiradas já confirmarem o desarme,
     confira a confirmação no recibo e o aviso em stderr. Com
     `Desarme pendente.`, reconcilie antes de avançar. Não repita o pedido.

     Na [Q94 A](../contracts/interface-contract.md#q94), confira o PR e a
     base antes de retomar. Se outro PR, inclusive de produto, usar a ponta
     de uma versão terminal, pare e preserve o recibo. Se a versão aprovada
     em A integrou em B, preserve a prova de A e use `reconcile` no mesmo
     PR. Mesmo sem SHA ou após reinício, não use a aprovação de A em B
     nem desarme B reaberto. Com os avisos de merge pendente e de prova
     não vigente, suspenda a entrega e confira a causa `E_QUALITY`.
     Sem merge, se o título divergir durante retirada ou após desarme,
     confira os dois controles no histórico antes de retomar. Reconcilie
     pendências sem repetir ações já confirmadas.

     Na [Q93 A](../contracts/interface-contract.md#q93), use `reconcile`
     no mesmo PR de versão. Se o título mudou enquanto faltavam os gerados,
     mesmo após leitura nula, aguarde a comparação de todas as observações.
     Restaurar o título não libera a entrega. Se houver divergência, confira
     no histórico as retiradas próprias e refaça a avaliação. Na dúvida sem
     merge, preserve o desarme autorizado e as retiradas independentes.
     Se houve merge, mesmo antes do primeiro recibo ou logo após desarme,
     suspenda a entrega ao receber `Merge consumado. Confirmação pendente.`
     Mesmo com PR aberto e armado, não publique nem desarme novamente.
     Confirme apenas por leitura do mesmo destino, com prova, SHA e CI.

     Na [Q92 A](../contracts/interface-contract.md#q92), retome com
     `reconcile` e o mesmo recibo após reinício. Se o título voltou ao
     esperado, aguarde a comparação pendente antes de reutilizar a aprovação.
     Se houve merge sem SHA, confirme apenas por leitura, mesmo que o PR
     reapareça armado. Confira o SHA posterior e o resultado da CI.

     Na [Q91 A](../contracts/interface-contract.md#q91), se a prova falhar,
     conserve o primeiro título até compará-lo aos gerados. Interrompa o
     avanço na dúvida. Se faltar resposta da revisão, recupere a autoridade
     e use `reconcile` para conferir o histórico antes de retirar um sucesso.
     Confira primeiro se o recibo do mesmo destino já registra merge.
     Mesmo se o PR parecer aberto e armado, nesse caso confirme só por
     leitura. Confira SHA e suspensão após erro de gravação e pare em conflito.

     Na [Q90 A](../contracts/interface-contract.md#q90-ship), ao retomar
     uma versão aprovada, confira o primeiro título do mesmo destino
     contra os gerados. Mesmo se o texto voltar ao esperado, confira a
     suspensão e as retiradas dos sucessos atribuíveis. Se só a revisão
     estava verde, deixe a validação pendente. Reavalie antes de avançar.
     Se faltar o título, interrompa e confirme a leitura antes de concluir
     que houve divergência. Se o merge ocorrer antes do último verde,
     confira o SHA e o resultado já nessa chamada. Com confirmação
     pendente, mantenha a entrega suspensa e use `reconcile` para
     confirmar, sem reenviar status ou desarmar.

     Na [Q89](../contracts/interface-contract.md#q89), se o título mudar
     no mesmo destino e a leitura da proteção falhar, confira a causa e
     os dois avisos de Q88 mesmo com auto-merge desligado. Sem autoridade,
     interrompa os envios. Na retomada, confira a baixa de cada retirada
     e o fim dos avisos correspondentes. Na primeira recusa, confira gate
     original e cópia. Evidência válida e origem CODIGO com status ausente
     ou nulo mantêm `rejected:gates` sem justificar `failure`. Verifique
     campos inválidos e outros FAIL pelo mapa antes de concluir.

     Na [Q88](../contracts/interface-contract.md#q88), confira também
     `Retirada pendente.` junto de `Confirmação pendente.` se a proteção
     ficar inconclusiva ou a gravação inicial falhar e se recuperar após
     a troca de título. Siga a retomada Q87 abaixo. Confira que o aviso
     de retirada cessou após confirmar todos os controles afetados.
     Para a primeira negativa, compare versão observada, SHA e alvo de
     cada etapa com o mapa. Versão malformada pode exigir negativa mesmo
     com ensaio positivo. Falta de evidência de PASS, por si só, impede
     aprovação sem autorizar envio. Confira outros FAIL nas duas cópias.

     Na [Q87](../contracts/interface-contract.md#q87), se a proteção falhar
     após ler título divergente no mesmo destino em uma das duas janelas
     da Q85, confira a suspensão local e as retiradas pendentes, mesmo com
     auto-merge rearmado. Sem autoridade atual, não publique nem desarme.
     Reconfirme a autoridade e retome com `reconcile` mesmo se o título
     voltou ao original. Confira cada retirada e solicite renovação.
     Na primeira negativa, confira o gate original mesmo sem o texto do
     resultado. Um FAIL estruturado vigente pode exigir só a negativa de
     validação. Compare a execução do ensaio com a da validação. Inspeção
     FAIL alheia isolada não autoriza envio, mesmo com `rejected:release`.

     Na [Q85](../contracts/interface-contract.md#q85), se o título divergir
     dos gerados antes do sucesso de validação ou na conferência final,
     pare e confira a suspensão e a retirada de cada sucesso atribuível.
     Mesmo após restaurar o texto, reconcilie pendências e peça renovação
     ao coordenador. Se faltar apenas o título, restabeleça a leitura.
     Na primeira recusa, confira o resultado, os dois registros de gates
     e cada etapa do ensaio. Um FAIL comprovado de validação pode acompanhar
     `missing:validation` ou `missing:release`. Se faltar apenas o status
     de um gate, complete a prova mesmo com `rejected:gates` e zero envios.

     Na [Q82.1](../contracts/interface-contract.md#q82), confira também os
     caminhos das evidências de todos os achados, inclusive os corrigidos.
     Se algum coincidir com o contexto, mesmo variando a caixa, separe os
     arquivos e refaça as provas antes de retomar. Nesse cenário, a entrega
     continua recusada por `missing:quality` mesmo sem POSTs. Com arquivos
     distintos, conteúdo idêntico não impede os dois `failure` da versão 2.

     Confira separadamente as demais provas, retiradas e desarme.
     Se faltar acesso à prova, interrompa o envio e informe o coordenador
     sem expor o conteúdo. Para consulta de status já publicado, use o
     histórico do PR sem iniciar nova publicação.

     Na primeira recusa de versão com `missing` ou `mismatch`, consulte a
     [tabela por campo e origem](../contracts/interface-contract.md#q76).
     Compare os dois status do PR com as reprovações comprovadas. Confira os
     pareceres vigentes mesmo sem inventário e os campos presentes no relatório
     em disco mesmo se faltar a revisão. Sem caminho, confira apenas o formato
     do hash da referência. Corrija também as faltas, inclusive se nenhum
     status mudou. Se não puder reconferir a prova, preserve o recibo e
     restabeleça o acesso antes de usar `reconcile`. Não reenvie manualmente.

     Na [recusa por ausência ou leitura inconclusiva](../contracts/interface-contract.md#q75),
     se falhar a leitura da trava, preserve o recibo e confira a conta atual
     com o coordenador antes de reconciliar. O pedido pode continuar armado.
     Se aparecer `missing`, confira também os dois status no PR. Em versão,
     verifique o formato dos retornos mesmo sem inventário e a evidência de
     segurança em disco mesmo sem evidência de revisão. Em produto local,
     recupere a rota ausente antes de avaliar a modalidade das promoções.

     Ao [retomar a recusa (Q74)](../contracts/interface-contract.md#q74),
     se aparecerem `reserva ou mudança de política` e `Retirada pendente.`,
     confira o auto-merge mesmo com dois sucessos visíveis. A retirada pode
     continuar pendente após o desarme. Preserve o recibo e a reserva.
     Se a trava persistir ou faltar confirmação de autoridade, pare e avise
     o coordenador. Após resolver o conflito, use `reconcile`.
     Na primeira decisão, corrija a rota ou o inventário ausente mesmo sem
     negativa publicada. Relatório de versão de schema incompatível pode
     reprovar ambos os controles mesmo faltando evidência de revisão.
     Se o título mudou antes do envio, reconcilie o histórico. Só o coordenador
     fornece a renovação vinculada à suspensão após comprovar que nada foi
     enviado nesse caso. Sem acesso ao histórico ou com efeito incerto, pare.
     Resposta vazia não comprova ausência de envio. A decisão de versão
     continua manual.

     Resposta divergente, JSON inválido não vazio, erro genérico ou falha de
     gravação interrompem os envios de status nessa chamada. Confira no PR se o Ship
     desarmou o auto-merge quando autorizado, inclusive se falhou a gravação
     da confirmação histórica, da suspensão por compartilhamento ou da
     retirada inicial antes do primeiro POST. Mesmo com duas aprovações
     visíveis, não presuma que o pedido foi desarmado. Se aparecer `recibo divergente`
     ou `reserva de publicação perdida`, pare. Preserve o recibo e a reserva e esclareça a divergência
     com o coordenador antes de retomar. Se o conflito vier após `Merge consumado. Confirmação pendente.`,
     o merge já ocorreu, mesmo se a prova ou o CI integrado também tiver sido recusado.
     Resolva também a causa indicada. Confira o commit integrado e retome apenas a confirmação
     por `reconcile` após resolver o conflito. Não peça outro merge.
     Leia os avisos em conjunto conforme a tabela de §14.3 (Q66 A).
     Desde a primeira tentativa, se aparecerem `Retirada pendente.` e
     `Desarme pendente.`, confira tanto os status quanto o auto-merge.
     Com ponta compartilhada, a falha na releitura também deixa o desarme
     sem confirmação. Preserve a recusa e peça reavaliação ao coordenador.
     Se o compartilhamento surgir antes do envio, confirme a exclusividade
     e confira as pendências indicadas antes de retomar. Se a retirada já foi
     confirmada e só o desarme ficou pendente, preserve a reprovação e
     confira o auto-merge sem reenviar a retirada. Se a política impedir
     a retirada ou o desarme, confira a reserva e a versão da política com
     o coordenador. Essa reserva é distinta da reserva de publicação.
     Após merge, preserve o motivo da reprovação junto à recusa de prova.
     Se o CI final ficar pendente e a gravação falhar, confira o CI do SHA
     integrado e resolva o conflito antes de reconciliar, sem repetir o merge.
     Um diretório onde já se constatou recibo regular ou ausência, mesmo
     antes da primeira gravação, indica divergência. Preserve-o e avise
     o coordenador. Na primeira inspeção, objeto inválido por si só não
     comprova substituição.
     Se falhar a conferência do recibo ou da reserva, pare e restaure a
     leitura antes de concluir que houve divergência ou perda. Se falhar
     a liberação, trate a reserva como ainda pendente de limpeza.
     Preserve os arquivos e confirme a propriedade com o coordenador.
     Não force remoção nem repita efeitos para esclarecer a dúvida.
     Se falhar a gravação após resposta contraditória e faltar
     histórico, deixe a retirada pendente. Restaure a gravação e confira destino,
     exclusividade da ponta e histórico. Se outro emissor assumiu a validação,
     pare. Resolvida a causa, use `bin/ship.mjs reconcile URL_DO_PR` no mesmo
     PR. O Ship retoma só os efeitos ausentes. Se a revisão já foi retirada,
     resta apenas a validação autorizada. Se falhar a gravação da confirmação
     recuperada pelo histórico, trate `Retirada pendente.` da mesma forma.
     Se também aparecer `Desarme pendente.`, o pedido pode continuar ativo
     ou a releitura do PR pode ter falhado. Avise o coordenador e confira o
     estado no PR sem repetir o pedido. Se houver também conflito de recibo
     ou reserva, pare e preserve ambos até esclarecer a causa, mesmo que
     o PR já mostre o auto-merge desativado. O conflito pode surgir na
     própria releitura. Se ela mostrar merge consumado, suspenda a entrega
     e avalie a correção com o coordenador, mesmo se a gravação falhar.
     Se o Ship também informar falha ao conferir ou liberar a reserva,
     siga todos os avisos anteriores. Preserve a reserva e o recibo.
     Não presuma que a limpeza terminou nem repita a operação.
     Em PR interno autorizado, o Ship verifica o compartilhamento antes de
     sair por desarme, com ou sem recibo. Isso vale também se alguém rearmar
     o pedido depois de um desarme confirmado. O recibo do desarme não
     comprova aprovação. Se a leitura falhar, confira no PR o resultado da
     tentativa autorizada e restabeleça a leitura antes de prosseguir.
     Se faltar autoridade ou o PR estiver fora do escopo, pare e avise o
     coordenador. Não force o desarme.
     Se o produto voltar a rascunho com pedido do Ship ainda ativo, confira
     já na primeira retomada, mesmo após reabertura, a retirada da revisão
     revogada e a manutenção da validação vigente. Confira também o desarme,
     mesmo sem perda. Se o pedido persistir, não avance nem renove a prova.
     Na retomada, deixe o Ship reconciliar o histórico sem repetir a retirada.
     Na consolidação só de modo, uma diferença de caixa no ID do validador
     não impede detectar perdas. Para nova aprovação, confira a grafia exata.

     Após compartilhamento da ponta, recupere a exclusividade e conclua a
     retirada. Para renovar sucessos ou pedir auto-merge, apresente reavaliação
     concluída após a última suspensão e vinculada a ela. Descarte a avaliação
     pronta antes do compartilhamento, inclusive se o PR tiver reaberto ou se
     a primeira gravação do recibo falhou e a exclusividade voltou sem eventos.
     Repetir `reconcile` não renova a prova. Mesmo na segunda retomada,
     não publique status nem peça auto-merge com a prova antiga. Solicite ao
     coordenador a renovação do [§14.2](../contracts/interface-contract.md#142--publicação-e-retomada).
     Em PR de versão, a decisão de integrar continua manual.
     Se o Ship informar merge com prova revogada, suspenda a
     entrega, confira o commit no recibo e avise o coordenador. Não tente
     retirar resultados nem desarmar o PR já integrado.
   - **Com ausência de adesão confirmada**, abra o PR comum com
     `bin/ship.mjs ship "descrição curta"`. O corpo inclui `Closes #N` e a descrição.
     Antes do auto-merge, confirme também a ausência de indícios locais e remotos.
     Confira todas as páginas de checks e status da ponta. Mesmo um status antigo
     `Fabrica/Review`, uma colisão ou leitura incerta impede o pedido. Sem adesão,
     não use `reconcile`. No legado confirmado, o CI pode estar pendente.
     Um check de outro SHA também impede o auto-merge legado.
     Sem política, reconfira a proteção clássica antes do pedido. Se habilitada,
     compare o resumo com a leitura completa mesmo sem contextos. Se esta faltar,
     vier vazia ou divergir, pare e confira a origem. Priorize indícios F6.
     Confira também campos aninhados e listas. Um usuário de `restrictions.users`
     ausente ou contraditório impede o pedido. Dados adicionais coerentes e
     revisão independente são compatíveis com o legado. Na primeira leitura e
     na reconferência, examine cada lista do resumo e do detalhe, inclusive
     entradas extras. Mesmo com uma entrada correta, dois logins para o mesmo
     `id` na mesma lista impedem o pedido em qualquer ordem. Confira a origem
     e releia a proteção. Um usuário adicional distinto é compatível.
     Em `setup` e `upgrade`, na proposta ou aplicação, se aparecer
     `additional-protection` por usuário ausente ou trocado no detalhe,
     corrija a divergência na origem e solicite nova proposta. Com
     `additional-protection-unavailable`, restabeleça a consulta antes de
     tentar novamente. Ambos bloqueiam sem alterações. Respeite reservas
     e retornos pendentes conforme o [contrato do bootstrap](../contracts/interface-contract.md#144--contrato-do-release-bootstrap).
     Para adesão, confira nomes únicos sem distinguir caixa em cada ruleset
     do projeto e da regra efetiva. Uma colisão só no projeto já impede a proposta.
     Mantenha `quality` do Actions e extras distintos. Em colisão, corrija a
     configuração antes de solicitar nova proposta.
     Use `--body-file` apenas com resumo público conferido e sem dados privados.

   Se faltar confirmação do auto-merge, consulte o PR e a política antes de
   retomar. Não substitua a automação por merge manual do produto.

   Se o PR entrar em conflito com a base antes do merge: na branch do PR rode
   `git fetch origin` e depois `git merge origin/<default>`, resolva cada hunk
   seguindo `../conflict-resolution`; rode os checks aplicáveis e calcule o
   identificador/digest do snapshot resolvido. Para a re-review anterior ao commit,
   use `deep-review` em modo `UNCOMMITTED`, capturando no mesmo instante `staged`,
   `unstaged` e `untracked` em `local_revision_context` e fixando sua `revision`
   ao identificador do snapshot; não use `BRANCH_BASE`, que revisaria a árvore
   anterior ao conflito. Só então obtenha veredito válido e revisão final aprovada
   sobre o snapshot resolvido, e execute `git commit` e push.
   Sem veredito válido, a publicação do PR fica bloqueada; um finding P0/P1,
   revisão ausente ou snapshot divergente mantém o merge bloqueado e retorna o
   fluxo à triagem. Reavalie a nova ponta conforme a política vigente.
6. **Release**. Mantenha o auto-merge desligado no PR do Release Please.
   Com adesão, siga o [procedimento de versão](references/integrated-delivery.md#versão).
   Em qualquer projeto, exija autorização específica do responsável pela versão
   antes do merge manual e confirme a tag, a release e o pacote.

7. **Deploy**. Somente com autorização específica, rode `deploy`, confira o backup aplicável e siga a [ação do resultado](#como-ler-o-resultado).

## Pós-entrega — retrospectiva

Após registrar a entrega efetivamente concluída, aplique `../retro` para
uma triagem evidenciada e eventual análise. Ship é o único dono dessa triagem
quando TDD foi invocado com `delivery: external`; reutilize suas fontes em vez
de repetir análise. Uma release/deploy posterior só cria outro escopo de retro
se houver episódio novo pertinente. Entrega pendente não vira concluída para
liberar retro. Falha da triagem é pendência pós-entrega, sem reabrir produto ou
aplicar melhorias automaticamente. O protocolo e os gatilhos têm uma fonte em
`../retro/references/protocol.md`.

Na triagem nova, passe também `deliveryTarget` com `host`, `repositoryId` e
`repository` copiados do alvo que o Ship comprovou por leitura autenticada no PR
da entrega deste run, o mesmo conferido por `verifyTarget`, nunca do
`.git/config`. Com propostas, confira `followUp` na resposta de `retro`. A CLI
prepara os itens localmente. Use `node bin/factory.mjs retro-issues prepare "ALVO" ID`
só para recuperar o preparo. Na entrega direta sem checkpoint, leia `followUp`
de `validateRetro` e siga o protocolo portátil. Apresente cada item e a próxima
ação antes de encerrar. Peça decisão explícita por proposta elegível e registre
no relatório final a decisão ou pendência por item e os links confirmados, sem
dados privados. Não abra demanda. Só o operador humano pode chamar `publish`
no canal protegido. Decisão gravada sem vínculo continua
válida e deixa as propostas `PENDING` com `RETRO_TARGET_UNRESOLVED`. Consulte
[obter o vínculo da entrega](references/integrated-delivery.md#pós-entrega) e as
[operações](../docs/cli.md#recomendacoes-da-retrospectiva).

## Armadilhas

- Em `new`, siga os seletores e a posição dos argumentos descritos em [Abertura por tipo e retomada](#abertura-por-tipo-e-retomada).
  Argumentos não consumidos em `new` e `--body-file` repetido em `ship` falham antes de efeitos. Uma unidade usa
  `include-component-in-tag: false`; múltiplas unidades exigem `true`. A versão
  corrente não pode ser inferior a `initial-version`.
- Backup Linux exige Python >=3.8 em instalação de sistema protegida. O preflight resolve e
  verifica o interpretador antes de parar o serviço; o snapshot usa execução
  isolada `-I -S`. Deploy/rollback de host Linux é ensaiado em serviço descartável.

- Número de PR ≠ número de issue no GitHub (contagem compartilhada) — use a URL que os
  comandos retornam.
- Commitlint valida o commit. Passe a `ship` um assunto em minúsculas. O motor emite o prefixo convencional da branch.
- pre-push bloqueia push direto na default by design; `deploy` exige estar na default.
- O `setup` inclui `.factory-install/` nas exclusões sem criar a pasta. Mantenha também `.factory/runs/` e `.omp/` fora do índice. Se `git ls-files` indicar estado operacional rastreado, o Ship bloqueia antes da preparação. Revise o índice sem apagar originais. Mesmo antes de `setup`, o Ship exclui cada entrada e todos os descendentes de `git add -A`.
- O gate roda ANTES de `bin/ship.mjs ship` — depois dele o auto-merge pode fundir
  enquanto você corrige.
- Loop de review: triagem de falsos positivos e teto de 2 rodadas são obrigatórios;
  corrigir código correto para satisfazer achado errado é regressão.
- O gate é path-agnostic: roda após implementação trivial, TDD ou correção de bug.
  Repo sem suíte de testes não pula o gate nem o commit — registra "sem suíte" na
  evidência.
- Correção do gate: achado reproduzível exige teste de regressão escrito ANTES do
  fix (mini-RED); sem costura correta, registre o motivo — nunca finja cobertura.
- Fix que toca `interface-contract.md` não é correção de loop: reclassifique como
  estrutural e devolva a decisão ao usuário (exceto se a escolha (b) de 4.2 já
  estiver registrada na evidência).
- Achados novos de uma re-review voltam à triagem (4.1): um fix pode introduzir
  achado estrutural, e ele também precisa de roteamento.
- `docs/review-feedback.md` registra só achado VÁLIDO: falso positivo ali vira
  checklist errado no próximo peer review.
- O gate revisa commits: implementação no working tree é commitada ANTES da
  deep-review (`<tipo>: implementação (#N)`); sem commits além da base, o gate
  informa e para — nunca revise working tree em modo "não commitadas" no gate.
- `docs/review-feedback.md` é idempotente pela chave (categoria, caminho): a
  mesma lição é registrada uma vez, não uma por rodada.
- Commits de correção do gate são manuais; `ship.mjs ship` roda UMA vez, no final.
  No caminho TDD a árvore chega limpa ao ship — o motor publica os commits locais
  não publicados, é esperado.
- Alinhamento é obrigatório para todo pedido e nunca pode ser pulado em silêncio:
  trivial roda confirmação rápida; pedido já especificado exige declaração explícita
  do fechamento. O checkpoint também governa merge, release, deploy e revisão isolada.
- Diagnóstico de bug exige feedback loop vermelho ANTES de qualquer hipótese;
 pular para hipótese sem loop é a falha que a disciplina previne.

## Passagem da fábrica

Para uma execução da fábrica em modo Git, informe `--run ID` em `plan` e confirme a entrega vinculada e o contexto aprovado. O resultado inclui a revisão, a baseline e as referências às etapas RED, GREEN e validação. Os caminhos padrão desse modo ficam em `.factory/runs/ID`. Confira a revisão novamente antes de cada efeito autorizado. O modo sem identificador valida relatórios independentes e não comprova a passagem de uma onda específica.

Em `new` e `ship`, use `--run ID` uma vez, com um ID válido da Fábrica. A seleção lê exclusivamente `.factory/runs/ID/quality.json` e `quality-context.json`, com a política vigente obrigatória e `context.run_id` igual a `ID`. A configuração do bootstrap pode ficar intacta. Em `new`, prepare a prova de planejamento e seu contexto independente. O motor confere os dois antes e depois de atualizar a branch default. Passe a opção em par, como em `new --feat "Ajustar" --run demanda-a`. Texto embutido em um valor de título ou descrição permanece literal.

Em `ship`, prepare a prova de entrega com promoção Git vigente e aprove o contexto independente com a branch corrente completa, incluindo o número da issue. Identidade, branch e promoção são verificadas a cada revalidação da qualidade. Use `ship ajustar --run demanda-a` ou `ship --run demanda-a ajustar` para selecionar a execução e usar o título `ajustar`. Para migrar chamadas cujo texto continha o argumento isolado `--run`, passe toda a descrição em um único argumento, como em `ship "ajustar --run demanda-a"`. Essa forma omite o seletor e preserva a política de entrega do alvo.

Para relatórios independentes e consolidações sem promoção Git própria, use `ship` com `--quality-report` e `--quality-context`, sem `--run`. O seletor é incompatível com ambos os caminhos explícitos.
