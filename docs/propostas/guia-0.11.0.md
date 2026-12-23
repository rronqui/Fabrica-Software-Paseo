# Guia de revisão e migração · Fábrica 0.11.0

**Guia de destino.** [Retomada em Q136 A, rodada 1/2](#v011-q136-guide) · [Q136 A, rodada 2/2](#v011-q136-r2-guide) · [Q137 A, rodada 1/2](#v011-q137-guide). Estes exemplos são dados fictícios para conferir o [contrato §19](../../contracts/interface-contract.md#v011-contract). Não executar os novos comandos na versão 0.10.0. A [Revisão 3](analise-0.11.0.md) explica as decisões. O arquivo do operador fica fora do projeto e da distribuição.

## Migrar sem interromper o trabalho

1. Identificar trabalhos pendentes e o leitor que entende cada registro. Guardar a distribuição atual e o cadastro antigo. Preferir encerrar os trabalhos antigos antes da transição. Não apagar nem converter registros.
2. Preparar manualmente `~/.config/fabrica/factory.json` em um perfil comum. Transportar IDs e identidades dos destinos autorizados, dados, aliases usados, preferências por projeto, tetos e custos existentes. Não transportar tokens. Substituir os identificadores fictícios pelos do catálogo autorizado somente no cadastro real.
3. Mover o mapa por atribuição para o perfil aplicável. Reproduzir um perfil de risco alto com destino obrigatório apenas se essa for a política aprovada. Manter esforços excepcionais fora dos conjuntos automáticos. Omitir um limite anterior pode ampliar autorização. Havendo faixas anteriores, preservá-las em vez de copiar as faixas ilustrativas.
4. Iniciar com `shared` e `observe`. Após instalar uma distribuição compatível, validar o cadastro e comparar a prévia dos dois riscos e das oito atribuições aplicáveis com a política anterior. Somente depois de verificar a equivalência retirar dependência de script pessoal e instruções duplicadas. Nenhum migrador ou script pessoal é executado pelo motor.
5. Em caso de retorno, abrir novos trabalhos pelo leitor anterior e terminar os de política 3 na distribuição compatível. Durante a coexistência aplicar revogações relevantes em ambos os cadastros. Falta de cadastro não autoriza troca de leitor.

## Cadastro fictício para uma nova instalação

```json
{
  "version": 1,
  "targets": [
    {
      "id": "medio", "adapter": "paseo", "authority": "local-a",
      "provider": "provedor-a", "service": "servico-a", "model": "modelo-a",
      "effort": "medium", "mode": "modo-a", "qualityClass": 3,
      "allowedData": ["synthetic"]
    },
    {
      "id": "alto", "adapter": "paseo", "authority": "local-a",
      "provider": "provedor-a", "service": "servico-a", "model": "modelo-a",
      "effort": "high", "mode": "modo-a", "qualityClass": 3,
      "allowedData": ["synthetic"]
    }
  ],
  "restrictions": { "capacity": 8, "allowedProviders": ["provedor-a"] },
  "parallelism": { "workspace": "shared", "mode": "adaptive", "default": 3 },
  "optimization": { "mode": "observe" },
  "sizing": {
    "tiers": [
      { "upTo": 5, "limit": 20 },
      { "upTo": 15, "limit": 40 },
      { "upTo": 30, "limit": 72 },
      { "upTo": 60, "limit": 144 }
    ]
  },
  "profiles": {
    "low": {
      "strategy": "balanced",
      "restrictions": { "minQualityClass": 2, "allowedTargets": ["medio", "alto"] },
      "preferByAssignment": {
        "draft": "medio", "requirements": "alto", "architecture": "alto",
        "RED": "medio", "GREEN": "alto", "review-technical": "alto",
        "review-requirements": "alto", "validate": "medio"
      }
    },
    "high": {
      "strategy": "fixed",
      "restrictions": { "minQualityClass": 3, "allowedTargets": ["alto"] },
      "defaultTarget": "alto"
    }
  }
}
```

O teto é oito. A capacidade inicial padrão é três. As duas opções têm classe 3. Somente a regra de destino fixo garante esforço alto no segundo perfil. Não usar os dados sintéticos para alimentar o histórico real.

## Dois planos para conferência

Salvar cada bloco em um arquivo separado fora do produto durante o futuro ensaio. Usar uma pasta de teste com os módulos fictícios indicados.

**Uma fatia, arquivo `simples.json`.**

```json
{
  "runId": "simples-011",
  "routing": { "version": 2, "dataClass": "synthetic", "kind": "drill" },
  "demand": {
    "goal": "Filtrar os clientes ativos.",
    "criteria": ["Preservar ordem e entrada."],
    "risk": "low", "delivery": "local"
  },
  "tests": ["filtro.test.mjs"],
  "sources": ["filtro.mjs"]
}
```

**Três fatias, arquivo `onda.json`.**

```json
{
  "runId": "onda-011",
  "routing": { "version": 2, "dataClass": "synthetic", "kind": "drill" },
  "demand": {
    "goal": "Gerar um resumo dos clientes ativos.",
    "criteria": ["Filtrar ativos.", "Ordenar nomes.", "Resumir os ativos em ordem."],
    "risk": "low", "delivery": "local"
  },
  "slices": [
    {"id":"filtro","criteria":[1],"dependsOn":[],"reads":[],"resources":[],
     "tests":["filtro.test.mjs"],"sources":["filtro.mjs"]},
    {"id":"ordem","criteria":[2],"dependsOn":[],"reads":[],"resources":[],
     "tests":["ordem.test.mjs"],"sources":["ordem.mjs"]},
    {"id":"resumo","criteria":[3],"dependsOn":["filtro","ordem"],
     "reads":["filtro.mjs","ordem.mjs"],"resources":[],
     "tests":["resumo.test.mjs"],"sources":["resumo.mjs"]}
  ]
}
```

### Prévia esperada sem histórico

```sh
fabrica config validate
fabrica config preview ALVO simples.json
fabrica config preview ALVO onda.json
```

| Plano | N | M | L | Máximo teórico | Margem | Primeira onda |
|---|---:|---:|---:|---:|---:|---|
| simples-011 | 1 | 5 | 20 | 15 | 15 | slice |
| onda-011 | 3 | 9 | 20 | 27 | 11 | filtro, ordem |
| onda-011 com rota completa | 3 | 12 | 20 | 36 | 8 | filtro, ordem após preparação |

A margem é administrativa. Não assegura que todas as repetições sejam admissíveis. A terceira fatia só entra após integração das primeiras. Para a rota completa usar ID novo, risco alto ou análise obrigatória e acrescentar ao topo `documents` com `spec.md`, `plan.md`, `tasks.md`, `contracts/interface-contract.md` e `guia.md`, nessa ordem. Risco baixo com análise mantém o mapa de preferências. Risco alto exige `alto` nas oito chaves.

### Operação e retomada futuras

A abertura com `fabrica begin ALVO onda-011 onda.json` não despacha trabalho. Verificar a seleção de uma instância com `fabrica routing simulate ALVO onda-011 consulta.json`. A consulta depende de catálogo compatível ou adaptador de ensaio.

```json
{"version":2,"assignment":"RED","sliceId":"filtro","dataClass":"synthetic"}
```

Com o envio autorizado e contexto confirmado, `fabrica wave next ALVO onda-011` pode consumir reservas. Consultar `fabrica wave status ALVO onda-011` antes de prosseguir. Em `redReview`, o revisor distinto deve conferir o teste e a prova atuais. Usar `fabrica accept ALVO onda-011 RED filtro decisao.json` somente com o identificador e digest retornados para aquela tentativa, identidade comprovada em `reviewer` e motivo em `reason`. Repetir para a fatia correspondente. Uma decisão antiga não serve para uma nova tentativa.

Se houver interrupção, `fabrica wave resume ALVO onda-011` reconcilia e não inicia outro trabalho. Em conflito, preservar arquivos, propostas e registro. Não limpar as árvores, repetir o envio ou substituir o original. Depois das provas integradas, dois pareceres e validação da mesma revisão, `fabrica promote ALVO onda-011` é a ação de entrega local.

Para avaliar worktrees, usar um novo trabalho, configurar explicitamente `parallelism.workspace` como `worktree` e conferir o preparo da base Git, dependências e vínculos do Paseo. Falta de suporte bloqueia o envio afetado. Não usar seleção automática de ambiente. Para habilitar o aprendizado em trabalhos reais, escolher `optimization.mode` igual a `auto`. A regra requer cinco execuções reais comparáveis, sem incluir estes exemplos.

<a id="v011-resume"></a>

### Retomar uma onda na política 3 · Q133 A

O responsável autorizou esta mudança para desenvolvimento local após `v011-q132-b`. Use a [matriz do §19.9](../../contracts/interface-contract.md#v011-transitions) para interpretar a saída em distribuição compatível. A 0.10.0 e os registros antigos continuam com seus leitores. A retomada usa permissões comuns do usuário.

1. Consulte `fabrica wave status ALVO onda-011`. Para conferir uma sessão, use `fabrica collect ALVO onda-011 ATRIBUIÇÃO`, substituindo o último argumento pelo `assignmentId` da tentativa original. O nome da fatia não identifica a tentativa.
2. Se uma sessão ativa desaparecer ou a consulta expirar antes do término, `uncertain` com saída 1 mantém a vaga ocupada. Use `fabrica wave resume ALVO onda-011` e confira a mesma tentativa até reconfirmar atividade ou término. Reserve `retry-absent` para ausência definitiva comprovada. Se já havia terminal, o estado anterior pode aparecer com erro e saída 1. Nesse caso a coleta não confirmou o resultado.
3. Em `unconfirmed`, leia o código no JSON e confira também stderr. `ROUTING_CHECKPOINT_INVALID` pode acompanhar outro erro. Preserve o registro para diagnóstico. Em disputa de geração, consulte o estado vencedor. Não edite o checkpoint nem repita o envio. Se a leitura falhar depois da admissão, `ROUTING_RESERVATION_CONFLICT` com saída 1 também pode indicar que não foi possível confirmar o registro. Uma consulta posterior bem-sucedida não muda o recibo da chamada anterior.
4. Se o conteúdo proposto por `ordem` divergir do manifesto em RED, confira `PROPOSAL_INVALID` e a fatia `blocked`. O lote aguarda correção. Com as tentativas encerradas e a base íntegra, use `fabrica request ALVO onda-011 RED ordem "Corrigir conteúdo divergente do manifesto"`. Retome a onda, confira a nova prova e faça o aceite correspondente. A proposta independente de `filtro` será reconferida sem outro envio. Se o próprio produto mudou, preserve as versões e resolva o conflito antes de avançar.
5. Se faltar espaço durante a transferência de propriedade, libere espaço fora dos registros da execução e retome a mesma onda. Não apague `owner.json`, `pending.json`, `takeover`, `slot`, `interrupted` ou cópias de recuperação. A retomada só limpa resíduos próprios identificados depois de retirar e sincronizar a área de transferência. Se `RECOVERY_REQUIRED` persistir e a posse não puder ser comprovada, mantenha o bloqueio e encaminhe o diagnóstico ao responsável.

**Variação de conferência histórica.** Antes de abrir um novo ensaio, copie o plano de três fatias com outro `runId`, por exemplo `historico-011`. Mantenha as dependências de `resumo` (C) em `filtro` (A) e `ordem` (B). Em C use `sources` igual a `["filtro.mjs"]` e `reads` igual a `["ordem.mjs"]`. Mantenha os três testes distintos. Depois de integrar A e B, C acrescenta uma exportação de resumo em `filtro.mjs` preservando a função e o teste de A.

Com o novo ID e a atribuição GREEN original de A, a recoleta da mesma resposta deve devolver o mesmo recibo de sucesso se o diário comprovar toda a sucessão até o inventário atual. Uma lacuna impede confirmar o histórico. Uma resposta terminal conflitante torna a prova inválida mesmo com lacuna. Confira também a candidata no ensaio `worktree`. Para promover, exija as provas integradas, pareceres e validação da revisão atual.

#### Conferências da rodada 2/2 após `v011-q133-a`

- **Sessão e capacidade.** Uma sessão pode ter identidade confirmada e atividade desconhecida. Nesse caso, `uncertain` mantém a vaga reservada. No perfil adaptativo do exemplo, uma saturação confirmada com alvo 4 e fator 0,5 reduz o alvo a 2. Repetir a coleta do mesmo evento mantém 2. Um timeout isolado não reduz o alvo. Se outra chamada concluir a tentativa enquanto esta observa atividade, confira `error` e a saída 1 mesmo que apareça `completed`. Recolete a tentativa original para confirmar o terminal.
- **Correção em pasta comum.** No ensaio `historico-011`, suponha que a aplicação de A passou e a prova GREEN de B falhou. Confira `fabrica wave status ALVO historico-011`. Com B bloqueada, restauração concluída, base íntegra, saldo e nenhuma tentativa aberta, use `fabrica request ALVO historico-011 GREEN ordem "Corrigir a ordenação após falha da prova"`. Depois da nova prova de B, integre a onda e prossiga com C. A tentativa restaurada fica no histórico. Só a sucessora de B vale para a integração. Confira o GREEN original de A com `fabrica collect ALVO historico-011 ATRIBUIÇÃO`.
- **Entrega local.** Em qualquer dos modos, `fabrica promote ALVO historico-011` confere a cadeia mesmo sem o `collect` anterior. Se faltar um elo ou a cópia `.data` de A divergir, a aprovação da revisão de C não basta. A promoção falha com saída 1. Preserve o diário e as versões, consulte as pendências e encaminhe ao responsável qualquer divergência não conciliada. Não reconstrua uma cópia antiga a partir da fonte atual.

<a id="v011-q134-guide"></a>

#### Conferir a continuidade · Q134 A · rodada 1/2

Em distribuição compatível com a [regra do §19.9](../../contracts/interface-contract.md#v011-q134-contract), use um ID novo por ensaio. As variações abaixo são independentes. Mantenha a 0.10.0 e os trabalhos anteriores com os leitores correspondentes.

- **Documentação.** Na variante de rota completa de `simples.json`, em `shared`, suponha que só `spec.md` mudou. Confira a conclusão dos cinco documentos e os dois leitores. Se a promoção acusar conflito apesar do recibo, preserve proposta, cópias e diário e consulte `wave status`. Não refaça a proposta para preencher uma lacuna. Quando os cinco arquivos já estavam adequados e foram conferidos sem alteração, não há lote a recuperar.
- **Correção em árvore.** Em outro ensaio simples, com ID `arvore-011` e `worktree`, se a edição GREEN falhar na prova, preserve a árvore. Com a tentativa encerrada, base conferida e saldo, use `fabrica request ALVO arvore-011 GREEN slice "Corrigir o filtro de ativos"`. Se um veto posterior à reserva resultar em `absent` comprovado, resolva a causa do veto. Com autorização vigente, use `fabrica retry-absent ALVO arvore-011 ATRIBUIÇÃO` com o ID da segunda intenção. A terceira continua a mesma correção. Em `uncertain`, consulte a tentativa original sem reenviar.
- **Fonte compartilhada.** Em uma nova cópia de `historico-011` com ID `correcao-011`, após reprovação global da implementação e com correção admissível, use `fabrica request ALVO correcao-011 GREEN filtro "Corrigir o filtro preservando o resumo"`. Confira a exportação de resumo, a prova acumulada que cobre `resumo` e a preservação de `ordem`. Aguarde os novos pareceres e a validação antes de promover.
- **Reconfirmação.** Após a entrega de `arvore-011` e o encerramento e retirada pelo núcleo das árvores temporárias próprias, repetir `fabrica promote ALVO arvore-011` deve confirmar o mesmo recibo sem copiar de novo. Se a conferência falhar, preserve o destino e os registros para diagnóstico. Não remova nem recrie árvores manualmente.
- **Capacidade.** Se a identidade de `filtro` for refutada e `ordem` iniciar e terminar antes da nova confirmação ativa de `filtro`, o pico dessa fase é 1, mesmo com duas vagas reservadas. Se a consulta perder uma disputa, confira a saída e o estado da mesma tentativa. Os ensaios continuam fora do histórico real.

<a id="v011-q134-r2-guide"></a>

#### Retomar uma correção · Q134 A · rodada 2/2

- **Pasta comum.** Em `historico-011`, se `filtro` passou e `ordem` respondeu `BLOCKED` sem editar, solicite apenas a correção de `ordem` sobre a versão com `filtro`, nas condições de `request` acima. Não há arquivo de `ordem` a restaurar. Se ambas falharam em TAP e foram restauradas, corrija e prove `filtro` primeiro e depois `ordem`. Se faltar o lote documental de uma rota completa, preserve também o RED interrompido e consulte as pendências sem reaplicar nem restaurar manualmente.
- **Árvores.** Na variante `worktree` de `correcao-011`, após interrupção ou falha de catálogo, consulte `fabrica wave status ALVO correcao-011` e use `fabrica wave resume ALVO correcao-011`. Se a preparação estiver conciliada, sem reserva e com autorização vigente, repita o mesmo pedido de `filtro`. Se já houver reserva, acompanhe a tentativa original. Se a [conferência](../../contracts/interface-contract.md#v011-q134-r2-contract) detectar transferência fora de ordem ou troca de `ordem.mjs` na árvore de `resumo`, preserve as versões e o recibo anterior para diagnóstico.

<a id="v011-q135-guide"></a>

#### Retomar sem repetir efeitos · Q135 A · rodada 1/2

Em distribuição compatível com o [§19.9](../../contracts/interface-contract.md#v011-q135-contract), use um novo ID por ensaio. Os exemplos partem de cópias do plano `historico-011` descrito acima. Mantenha o cadastro e a instalação 0.10.0 intactos.

- **Correções independentes em `shared`.** Em `lotes-011`, suponha que as primeiras tentativas GREEN de `filtro` e `ordem` foram restauradas e que a segunda de `filtro`, solicitada sozinha, também falhou e foi restaurada. Confira `fabrica wave status ALVO lotes-011`. Com saldo, base íntegra e tentativas encerradas, use `fabrica request ALVO lotes-011 GREEN ordem "Corrigir a ordenação"`. Após o retorno, use `fabrica wave resume ALVO lotes-011` e confira a prova de `ordem`. Solicite a terceira tentativa de `filtro` sobre essa versão. Conclua a onda e `resumo` antes dos pareceres, validação e entrega.
- **Vínculo em `worktree`.** Em `vinculo-011`, se a sincronização da correção de `filtro` após `resumo` parar, consulte `fabrica wave status ALVO vinculo-011`. Se o Paseo estiver indisponível ou indicar outro workspace, preserve as árvores e a pendência. Recupere o acesso à autoridade e ao workspace originais. Use `fabrica wave resume ALVO vinculo-011`. Repetir a retomada não cria sessão. Repita o mesmo pedido autorizado apenas se a preparação terminou sem reserva.
- **Entrega em `worktree`.** Em `entrega-011`, se o TAP falhar no destino, aguarde a restauração confirmada. Com histórico íntegro, causa resolvida e aprovação vigente, use `fabrica promote ALVO entrega-011`. Após sucesso, a repetição confirma a mesma entrega. Se faltar o registro da transferência desfeita, a saída 1 impede nova confirmação mesmo com recibo visível. Preserve destino, cópias e histórico e encaminhe o diagnóstico ao responsável. Não edite o checkpoint nem reaplique arquivos manualmente.

<a id="v011-q135-r2-guide"></a>

#### Conferir antes de repetir um pedido · Q135 A · rodada 2/2

Em versão compatível com o [§19.9](../../contracts/interface-contract.md#v011-q135-r2-contract), use novas cópias de `historico-011`.

- **Pasta comum.** Em `propostas-011`, se as propostas GREEN de `filtro` e `ordem` foram coletadas mas falta evidência de processamento de `filtro`, a retomada não pode pular para `ordem`. Se houver conflito, consulte `fabrica wave status ALVO propostas-011`. Preserve propostas, arquivos e diário para reconciliação pelo responsável. Não edite o checkpoint. Uma proposta apenas pendente segue a ordem normal.
- **Árvore preparada.** Em `preparo-011`, após `resumo`, suponha que a sincronização da correção autorizada de `filtro` foi interrompida. Use `fabrica wave resume ALVO preparo-011` e confira `fabrica wave status ALVO preparo-011`. Se dois IDs apontarem para a mesma pasta ou a autoridade mudar, aguarde a confirmação do vínculo original e único. Preserve as sessões e árvores.
- **Pedido seguinte.** Com preparação concluída, autorização vigente, saldo e nenhuma reserva da correção, repita o pedido original, por exemplo `fabrica request ALVO preparo-011 GREEN filtro "Corrigir o filtro preservando o resumo"`. Se a intenção já consumiu saldo e consta como `absent` comprovada, use `fabrica retry-absent ALVO preparo-011 ATRIBUIÇÃO` com o ID dessa intenção e margem disponível. Em `uncertain`, acompanhe a mesma tentativa sem reenviar. Nenhum desses passos exige refazer a sincronização concluída.

<a id="v011-q136-guide"></a>

#### Retomar uma reversão ou corrigir após RED · Q136 A · rodada 1/2

Em distribuição compatível com o [§19.9](../../contracts/interface-contract.md#v011-q136-contract), parta de cópias independentes de `historico-011` com novos IDs.

- **Pasta comum.** Em `reversao-011`, se `filtro` foi aplicado e `ordem` aguarda, consulte `fabrica wave status ALVO reversao-011`. Use `fabrica wave resume ALVO reversao-011` para concluir a prova pendente ou a restauração comprovada de `filtro`. Se houver conflito ou recuperação inconclusiva, preserve arquivos, propostas e recibos e encaminhe o diagnóstico ao responsável. Não desfaça a aplicação manualmente. Uma falha no destino durante a entrega em árvore segue o exemplo de [entrega em worktree](#v011-q135-guide).
- **Árvore em correção.** Em `teste-011` com `worktree`, após reprovação global que exige corrigir o teste, use `fabrica request ALVO teste-011 RED filtro "Cobrir a exportação padrão"` com autorização e margem. Após a resposta, retome a onda, confira `redReview` e faça o aceite independente da nova prova. Com o vínculo original único, use `fabrica request ALVO teste-011 GREEN filtro "Implementar a exportação padrão preservando o resumo"`.
- **Vínculo perdido.** Consulte `fabrica wave status ALVO teste-011`. Se o Paseo estiver indisponível, dois IDs apontarem para a mesma pasta ou a autoridade mudar, preserve a árvore e o teste aceito. Recupere o vínculo original. Sem reserva de GREEN da correção, repita o pedido autorizado. Se já houve débito com ausência comprovada, use `fabrica retry-absent ALVO teste-011 ATRIBUIÇÃO` apenas com margem e o ID da tentativa ausente. Se o envio estiver incerto, acompanhe a mesma tentativa sem reenviar. Não refaça a sincronização concluída.

<a id="v011-q136-r2-guide"></a>

#### Distinguir ausência, conflito e término · Q136 A · rodada 2/2

Em versão compatível com a [matriz do §19.9](../../contracts/interface-contract.md#v011-q136-r2-contract), use cópias independentes do plano `historico-011`. Substitua `ATRIBUIÇÃO` pelo ID da tentativa indicada em cada caso.

- **Correção em árvore.** Em `envio-011`, se a validação negativa contradiz os gates, preserve o relatório e encaminhe a divergência antes de pedir RED. Se a resposta ao pedido GREEN se perder, consulte `fabrica wave status ALVO envio-011` e use `fabrica collect ALVO envio-011 ATRIBUIÇÃO` para a mesma GREEN. Em `uncertain`, a vaga continua ocupada. Em falha de confirmação, preserve a reserva e reconcilie a geração com o responsável. A perda da resposta não comprova ausência. Em caso de desistência comprovada antes do envio, com ausência confirmada, vínculo restabelecido e margem disponível, use `fabrica retry-absent ALVO envio-011 ATRIBUIÇÃO`. A intenção anterior continua debitada.
- **Reversão em pasta comum.** Em `base-011`, se a cópia de `filtro` faltar após a prova, consulte `fabrica wave status ALVO base-011`. Preserve a aplicação de `filtro` e a proposta de `ordem`. Após o responsável reconciliar a cópia original, use `fabrica wave resume ALVO base-011`. Não recrie a base a partir do produto.
- **Conflito e sessões restantes.** Em `conflito-011`, se a recoleta de `ordem` contradisser seu primeiro terminal, `invalid` indica que o resultado não pode ser usado, mesmo havendo outra divergência em `filtro`. Preserve ambas as evidências. Em outro ensaio, `drenagem-011`, se o RED de `filtro` for refutado com GREEN em curso, use `fabrica collect ALVO drenagem-011 ATRIBUIÇÃO` para a GREEN e acompanhe `occupied` e `pending` em `fabrica wave status ALVO drenagem-011`. O término confirmado libera a vaga, mesmo com recibo `invalid`. Acompanhe as demais sessões até o encerramento sem sucesso. Não peça sucessora nem promova.

<a id="v011-q137-guide"></a>

#### Conferir o que ficou pendente · Q137 A · rodada 1/2

Em versão compatível com o [§19.9](../../contracts/interface-contract.md#v011-q137-contract), considere três ensaios independentes com o [plano de três fatias](#dois-planos-para-conferência). Use em cada plano o mesmo `runId` do comando. A representa `filtro` e B representa `ordem`.

- **Falha ao gravar.** Em `reserva-011`, ao receber `ROUTING_RESERVATION_CONFLICT` com saída 1, consulte `fabrica wave status ALVO reserva-011`. Confira `generation`, `remaining` e `pending`. Uma reserva visível não diz se houve envio. Preserve o diário e reconcilie a geração com o responsável. Se o envio for incerto, acompanhe a tentativa original com `fabrica collect ALVO reserva-011 ATRIBUIÇÃO`, usando o ID dessa tentativa. Não repita o pedido. Só use `retry-absent` com ausência comprovada e confirmada, autorização e margem. A desistência mantém o débito.
- **Cópia ainda ausente.** Em `base-011`, se a cópia faltar durante a prova e continuar faltando, `fabrica wave resume ALVO base-011` retorna `RECOVERY_REQUIRED` e sai com 1. Confira a pendência em `fabrica wave status ALVO base-011`. Preserve o lote e recupere com o responsável a cópia original, sem reconstruí-la a partir do produto. Só então retome a onda. Confira que cada efeito restante ocorreu uma vez, no modo escolhido (`shared` ou transferência de `worktree`).
- **Duas sessões após refutação.** Em `drenagem-011`, se A continuar desconhecida e B já tiver terminado, use `fabrica wave resume ALVO drenagem-011`. Confira em `fabrica wave status ALVO drenagem-011` que `occupied` caiu de 2 para 1 e A continua em `pending`. Acompanhe a mesma sessão. Após seu término confirmado, retome para conferir zero vagas ocupadas e encerramento sem sucesso, sem outras pendências. Mesmo com a consulta bem-sucedida, `nextAction` continua `blocked`. Não promova.
