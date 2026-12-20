# Retomar e recuperar

[Início](../README.md) · [Instalação](installation.md) · [Referência da CLI](cli.md) · [Governança](governance.md)

## Localizar o run e a atribuição

Abra a CLI da distribuição compatível. Use a raiz original do projeto e o ID exato usado em `begin`. Consulte `summary` para uma visão local e `status` em privado para localizar o `assignmentId` registrado. No legado, consulte também `handoff.nextAction`, `current.status` e `handoff.jobs`. No roteado, a projeção confirmada mostra os estados das etapas. Os detalhes privados ficam em `status`. Mantenha o alvo original, `.factory/runs/` com checkpoints, histórico e cópias do código sob acesso restrito e fora do Git. [Contrato da CLI roteada](../contracts/interface-contract.md#v090-t15-contrato)

Para coletar, passe a raiz e o ID originais, seguidos do `assignmentId` exato, a `collect`. Esse ID é o da atribuição registrada pela Fábrica. Guarde em privado os identificadores, os resultados e os detalhes de conexão. A coleta roteada também serve para uma atribuição terminal e verifica o vínculo da execução.

No roteado, restabeleça primeiro a conexão com a autoridade original e confira adaptador, host, workspace, raiz e classe de dados da intenção registrada. Use o ambiente confiável da operação, com `FABRICA_ROUTING_HOST_ID` e `FABRICA_ROUTING_DATA_CLASS` válidos, e a conexão Paseo original, vinculada ao `PASEO_HOME` autorizado. A CLI usa os vínculos e a prova oficiais. Uma sessão com nome parecido ou uma configuração fornecida pelo projeto é informação insuficiente para recuperar a autoridade. [Contrato de identidade](../contracts/interface-contract.md#v090-execution-identity)

## Decidir pela evidência disponível

| Estado | Ação |
| --- | --- |
| `active` ou pendência legada com atribuição | Acompanhe ou colete pelo ID registrado. Preserve a reserva enquanto a execução estiver ativa ou o retorno estiver pendente. |
| `uncertain` no roteado | A intenção está reservada em `intent` ou `unknown`. Suspenda novo envio para a etapa e reconcilie o ID original pela via autorizada. Sessão fora da listagem, timeout, busca vazia, ambiguidade e refutação isolada são insuficientes para comprovar ausência. |
| `absent` no roteado | Confirme a ausência com `collect` pelo ID original. A prova vem de uma desistência local registrada antes de invocar ou de uma prova definitiva do adaptador pela autoridade original. Paseo v1 carece dessa prova remota. O encerramento da chamada local, por si só, mantém a situação incerta. |
| `completed`, `failed` ou `invalid` no roteado | Confira a prova e a revisão vigentes. `completed` descreve o job. `failed` pode permitir correção pela entrada explícita da etapa se suas guardas a autorizarem. Em `invalid`, preserve o histórico e bloqueie o avanço baseado na prova inválida. |
| `unconfirmed` no roteado | Preserve a geração encontrada e restabeleça a leitura e sua confirmação na distribuição compatível antes de decidir. |

Após um erro de envio, inclusive de modo, ou perda de resposta depois de invocar o início, preserve a reserva e colete a mesma tentativa. A coleta reconfirma a autoridade original após observar uma sessão vinculada ou uma contradição verificável. Uma contradição na lista de workspaces tem confirmação própria de origem. Se a origem ficar inconclusiva, a reserva e a prova histórica são preservadas. Uma sessão `closed` exige vínculo inequívoco, histórico suficiente e envelope final válido, sem erro, cancelamento ou permissão pendente. [Resolução e coleta](../contracts/interface-contract.md#v090-resolucao-workspace) · [Estados e evidências](../contracts/interface-contract.md#v090-observacao-ac04)

Se a ausência da última tentativa da etapa estiver comprovada e a coordenação autorizar novo envio, use `retry-absent` com a raiz, o ID do run e o mesmo ID de atribuição. Esse comando pode enviar trabalho. A CLI revalida a cadeia, a revisão, a escolha original, a política vigente e os limites de fase, custo, capacidade e tentativas. A tentativa seguinte recebe novo ID e conserva o histórico. Cada nova intenção conta no limite do run. A retomada de uma correção conserva o motivo já gravado. Para uma ausência histórica de um ID anterior, use a coleta para consulta. [Contrato de ausência e retomada](../contracts/interface-contract.md#v090-routing-recovery)

| Diagnóstico | Ação |
| --- | --- |
| `ROUTING_DISPATCH_BLOCKED`, `ROUTING_CONTEXT_INVALID`, `ADAPTER_UNAVAILABLE` ou `ROUTING_IDENTITY_UNVERIFIED` | Confira as duas variáveis do ambiente, a instalação do adaptador e os vínculos originais. Se a conexão ou a autoridade continuarem incertas, mantenha a etapa suspensa. |
| `ROUTING_START_UNCONFIRMED` ou `ROUTING_COLLECTION_INCONCLUSIVE` | Preserve os efeitos já gravados. Releia `status` e, quando a conexão e a evidência permitirem, colete pelo mesmo ID. Se a coleta indicar `invalid`, preserve a primeira resposta e o bloqueio da prova. |
| `ROUTING_CHECKPOINT_INVALID` ou `ROUTING_RESERVATION_CONFLICT` | Preserve o checkpoint e a geração vencedora, inclusive uma gravação já visível. Restabeleça a leitura no runtime compatível. Evite repetir o envio após uma falha de confirmação. |
| `ROUTING_REQUEST_INVALID`, `ROUTING_STAGE_RESERVED` ou `ROUTING_EXECUTION_ATTEMPT_INVALID` | Confira a sintaxe, o ID exato e a última tentativa. Mantenha a reserva quando faltar prova ou quando a sequência gravada estiver incoerente. Preserve os contadores e marcadores originais. |
| `ROUTING_STALE`, `ROUTING_LIVE_VETO` ou `ROUTING_DISPATCH_LIMIT` | Confira revisão, provas, seleção, autorização e limites antes de prosseguir. Quando for preciso mudar a base ou a autorização congelada, reconcilie a origem e revalide o trabalho em um novo run autorizado. |

Leia o código de saída, o campo `error` do envelope roteado e stderr. Uma recusa antes da admissão sai com código 1 e diagnóstico em stderr. Após a admissão, preserve os efeitos registrados mesmo se a releitura falhar. Em revisão, `ROUTING_CHECKPOINT_INVALID` autenticado pode aparecer em stderr quando outro veto ocupa o campo de erro e não é repetido se já aparece no envelope. Uma coleta com `absent` e saída 0 confirma a prova de ausência. [Precedência e saídas](../contracts/interface-contract.md#v090-ac14-7-contrato)

No legado, trate `BLOCKED` com o responsável, confira a revisão e renove provas afetadas em `STALE`, e confirme a revisão e o modo de entrega em `APPROVED` antes da promoção. Em `PENDING`, trate a atribuição existente pelo seu ID antes de qualquer novo envio. Histórico importado fica disponível para leitura e reconciliação. [Compatibilidade](../contracts/interface-contract.md#v090-compatibilidade)

<details>
<summary><strong>Recuperar uma base ausente ou divergente</strong></summary>

O `begin` registra o inventário e preserva os originais do escopo antes da primeira escrita. Se a cópia falhar após o primeiro checkpoint, consulte o mesmo ID. A CLI recusa outro `begin` com esse ID. A retomada aceita cópias íntegras de execuções anteriores que correspondam a `baseline.files`.

Se faltar um original ou o hash divergir, preserve as evidências e reconcilie as atribuições. Com autorização, restaure no caminho canônico apenas bytes de origem comprovada com o SHA-256 inicial. Se os originais forem irrecuperáveis, abandone a tentativa e abra outra demanda sobre a base reconciliada. [Contrato de preservação da base](../contracts/interface-contract.md#10-f5--base-preservada-da-fatia)

</details>

## Implantação e recuperação

Suspenda novos envios e a promoção antes da troca de distribuição. Preserve o pacote aprovado, o hash de referência, a instalação compatível, `.factory-install`, os backups, a configuração pessoal e o estado original dos projetos. Faça cópias verificáveis e guarde-as fora dos destinos de instalação. Para desfazer a instalação, siga o [procedimento de reversão](installation.md#desfazer).

### Ensaiar o retorno à 0.8.0

A coordenação executa este ensaio em Windows e Ubuntu com os pacotes reais, em área isolada e com alvo sintético. Use uma cópia aprovada de 0.8.0 e a mesma candidata avaliada em G-F. Restrinja o ensaio à instalação e aos comandos locais de abertura e leitura. As verificações abaixo fazem parte do ensaio de distribuição após a prova local dos [exemplos T16](../contracts/interface-contract.md#v090-t16-contrato).

1. Confira o SHA-256 do pacote 0.8.0 contra o registro aprovado antes de extrair. Extraia a 0.8.0 e a candidata em raízes distintas. Prepare destinos vazios separados das origens, do perfil e dos alvos. Preserve a referência da candidata e leia sua versão na origem com `node bin/factory.mjs --version`.
2. Instale a 0.8.0 em um destino de ensaio seguindo os [comandos de instalação](installation.md#manter-uma-cópia-separada). Confira `--check` pela origem 0.8.0 e exija `0.8.0` em `--version` no destino antes de abrir um run sintético legado com `begin` e o plano `options` do pacote. Registre a leitura privada de `status` e o `summary` para o ID desse plano. Guarde cópias do estado e da instalação. Mantenha a raiz do alvo sintético no mesmo lugar para as leituras seguintes.
3. No destino de ensaio, faça uma edição sintética em um arquivo gerenciado presente nos dois pacotes, como `README.md`. Registre seu hash e confira que o `--check` da 0.8.0 sinaliza a edição. Atualize esse destino com o instalador da candidata. Confira o backup da edição pelo caminho em `backups` e compare seus bytes com a cópia preservada. Confira `--check` pela origem da candidata e compare a versão do destino com a lida nessa origem. Leia o mesmo run legado na candidata e confira o ID e o estado registrados. Se abrir o exemplo roteado, use outro alvo e o [perfil descartável](installation.md#proteger-o-perfil-e-a-configuração).
4. Para retornar, execute a sequência abaixo a partir da raiz extraída da 0.8.0. Use uma pasta nova ao lado dessa raiz e confirme que o nome está livre antes de criá-la. Rode uma linha por vez e interrompa ao primeiro erro.

```sh
mkdir ../fabrica-retorno-080
node install.mjs --dest ../fabrica-retorno-080
node install.mjs --dest ../fabrica-retorno-080 --check
node ../fabrica-retorno-080/bin/factory.mjs --version
```

5. Exija `ok: true`, `drift: []`, saída 0 na verificação e `0.8.0` no destino de retorno. Com essa CLI, leia `status` e `summary` do run legado na raiz e no ID originais. Confira o estado com o registro anterior, verifique os backups e o histórico preservados e registre o caminho da CLI selecionada. Se conteúdo, versão ou leitura divergirem, suspenda a retomada e conserve as duas distribuições e as evidências.

### Escolher a distribuição para retomar

| Estado preservado | Distribuição |
| --- | --- |
| Run legado compatível e histórico legado | 0.8.0 aprovada e verificada. Retome pelo caminho explícito da CLI de retorno após a leitura bem-sucedida e a conferência das autorizações. |
| Run roteado com checkpoint v2 | A distribuição que lê e opera o checkpoint original. A 0.8.0 recusa o envelope v2. Reconcilie o trabalho ativo na distribuição compatível e preserve o estado e os backups. |
| Cadastro ou checkpoint do formato experimental | Preserve os arquivos e a distribuição de origem. A candidata recusa `modeEvidenceRef` com `ROUTING_REGISTRY_INVALID` no cadastro ou `ROUTING_CHECKPOINT_INVALID` no checkpoint, que também pode sinalizar recibo obrigatório inválido ou ausente. Reconcilie qualquer intenção no ambiente e distribuição originais antes de abrir uma demanda equivalente com cadastro vigente. |
| Run cuja compatibilidade ainda é incerta | A distribuição original verificada para inspeção. Mantenha envios e promoção suspensos até confirmar a leitura e os vínculos. |

Se o trabalho roteado precisar passar para a 0.8.0, reconcilie primeiro a origem e abra um novo run legado após revalidar a base, o escopo e a autorização. Preserve o run original e evite converter checkpoints ou reutilizar registros como autorização. [Contrato de retorno](../contracts/interface-contract.md#v090-compatibilidade)

### Dados persistentes e serviço

Antes de uma implantação incompatível, o responsável pelos dados deve registrar backup verificável, prova de restauração, limite de reversibilidade e decisão de prosseguir. Bloqueie a implantação se faltar evidência ou autorização aplicável. Um snapshot isolado é insuficiente. A restauração de dados exige procedimento próprio quando houver migração.

Com autorização específica, siga o [guia do Ship](../ship/SKILL.md#como-ler-o-resultado). Confira o código de saída e o resumo final `DEPLOY `. Restrinja o acesso aos demais logs. Com saída 0, acompanhe a candidata `CONFIRMED`. Em `UNVERIFIED`, a saúde permanece desconhecida e requer conferência manual se houver serviço.

Com saída 1, interrompa a promoção. Corrija a pré-condição em `BLOCKED`. Em `FAILED`, verifique manualmente o estado se a parada ainda não tiver sido tentada. Mesmo uma parada parcial exige aguardar o único retorno. Se confirmado pela sondagem anterior, mantenha a versão anterior e investigue antes de repetir. Em `PENDING`, a versão ativa é incerta. Abra incidente e evite nova reversão automática.
