# Entrega Git e passagem integrada

Use ship quando entrega Git/publicação faz parte do pedido. Chamador/TDD conclui
entrega local sem inicializar Git/ship/bootstrap. Em ambos, entendimento e
[qualidade compartilhada](../../tdd-orchestrator/references/quality-policy.md)
continuam atuais. New/ship/deploy preservam o motor existente e seus recursos.

Antes de qualquer efeito commit/push/issue/PR/merge/release/deploy, confira ação
e autorização exatas, arquivo/delta, revisão e contexto esperado aprovado
independente. Nenhuma dessas ações autoriza as seguintes por inferência.
Reserve o auto-merge ao produto elegível e o rollback ao escopo
autorizado. Não contornar E_UNSAFE_GIT_EXECUTABLE ou grants do runtime.

Roteie mudança simples ao caminho direto proporcional, bug ao diagnóstico e
comportamento complexo ao TDD. Reuse alignment e RED/regressão atuais; não
reiniciar entrevista ou outro ciclo TDD para a mesma prova. No TDD external,
receba resultado, evidências e revisão; ship faz somente sua responsabilidade.
Conflito usa protocolo próprio e revisão do snapshot resolvido antes de efeitos.

Conteúdo final exige eixos de revisão atuais, segurança e documentação, conjunto
exato de retornos e gate, com risco/critério/ambiente vinculados. Aprovação de
conteúdo anterior não acompanha mudança posterior. Retorno inválido/ausente e
controle indisponível não viram PASS/NA. Guardar relatórios brutos e recibos com
source path/hash, sem reescrever schemas/gravidade. Detalhes novos de APIs são
reconciliados no contrato único antes da integração; não inventar opções CLI.

## F6

Execute o Ship da distribuição confiável externa, com a raiz do projeto como
diretório de trabalho. Reserve a identidade de publicação ao coordenador.
Mantenha credenciais, provas e recibos fora do alcance do código e dos testes
do PR. Use um só coordenador por destino.

### Adoção e migração

1. Consulte a [governança do bootstrap](../../release-bootstrap/SKILL.md#governança-f6-por-adesão-explícita)
   e o [roteiro de ativação e retorno](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/releases.md#f6).
   Comece por `check` em leitura. Use `setup` para projeto novo já protegido
   ou `upgrade` para existente. Preserve as exigências adicionais e a regra
   anterior. Confira e autorize cada proposta antes de aplicar.
2. Aponte `FABRICA_POLICY` para o mesmo arquivo persistente de `--policy`
   e `FABRICA_PROOF` para outro JSON privado. Use caminhos absolutos externos
   ao checkout. Use `ARQUIVO` para identificar o caminho da política. Confira host, ID do repositório, referência da branch, estado
   e origens dos controles da política v1 contra a proteção efetiva.
3. Em `preparing`, use apenas `reconcile` no PR de produto em rascunho,
   exclusivo da ponta e sem auto-merge. Confirme a emissão real do par e o
   CI antes de exigir os dois contextos. Após o bootstrap confirmar `active`,
   confira a política novamente, marque o PR pronto com autorização e retome
   na mesma URL. Confirme o ciclo protegido antes de declarar prontidão.
4. Se houver reserva `ARQUIVO.lock`, regra removida, indício de adesão sem registro ou leitura
   incerta, suspenda a entrega e diagnostique com `check`. Para recuar, desarme
   os pedidos autorizados e siga `restore`. Em `restoring`, mantenha o emissor
   disponível até confirmar a proteção anterior e reconciliar o registro.

Somente a ausência comprovada de adesão preserva a entrega v1 por `ship`.
Nesse caso `reconcile` não publica. Omitir variáveis, retirar regras ou trocar
a seleção de relatório não libera a entrega. `plan` continua local e sem efeitos.

### Prova e publicação

Prepare o [JSON privado da decisão](../../contracts/interface-contract.md#f6)
para a revisão atual. Em `proven`, vincule o destino avaliado ao PR, à classe,
à origem e aos SHAs completos da base e da ponta. O Ship consulta o destino
atual e reconstrói as duas árvores. Conserve em `material` relatório, contexto
independente, inventários e digests. Exija em `review` dois pareceres independentes
dos autores e entre si sobre todo o diff, sem P0/P1 aberto. Em `validation`,
exija uma terceira execução independente com os dez controles justificados.

Para produto, use `direct` sem promoções, `single` com a promoção Git vigente
ou `consolidated` com todas as promoções e avaliação do conjunto.
Em consolidação local, confira as contribuições por caminho, os autores de
todas as tentativas e a referência independente conforme §14.1. Vincule o
conjunto ao PR final. Em consolidação Git, confira a cadeia e os destinos
por promoção. Preserve TDD para mudança comportamental. Em documentação pura,
justifique os controles inaplicáveis. Um PR aberto fora do Ship exige a mesma prova.

Na consolidação local de produto (§14.1, Q55 B), se `install.mjs` passar de
`100644` a `100755` com os mesmos bytes, deixe esse caminho fora de
`report.changes` v1. Confira em `local.integration` o digest original, o modo
final e o motivo aprovado contra a referência independente. Inclua o arquivo
na revisão de ambos os eixos e confira o modo na base e na ponta entregues.
Se os bytes também mudarem, inclua o arquivo no relatório. Sem prova do modo
ou sem meios de conferir a entrega, interrompa a aprovação. Mantenha os
controles habituais nas demais rotas, inclusive documentação e versão.

Na suspensão desse exemplo, confira o recibo aprovado, o destino, a prova
original e a entrega reconstruída conforme [§§14.1 e 14.3](../../contracts/interface-contract.md#f6).
Se `install.mjs` sumiu da revisão e das atribuições, confira a perda de
`fabrica/review`. Verifique também a linha de autorização do arquivo.
Se ela sumiu, confira a perda de `fabrica/validation`, mesmo que o primeiro
diagnóstico indique apenas o diff. Preserve o controle ainda válido.
Sem meios de confirmar o vínculo ou reconstruir a entrega, mantenha a
suspensão. Não deduza perda a partir de uma avaliação substituta.

Se faltarem os retornos da revisão, confira mesmo assim a autorização de
`install.mjs` na integração original. Se faltar a validação atual, confira
a cobertura do arquivo na revisão original. Se `review.returns = {}`, preserve
`E_QUALITY:rejected:review`. Com o validador original identificado e sem a
linha de autorização de `install.mjs`, confira as duas perdas. Um identificador
inválido em qualquer origem não comprova troca de execução. Nos cruzamentos da tabela
de [§14.1](../../contracts/interface-contract.md#f6), confirme as duas perdas
mesmo que a recusa mostre só a primeira falha. Antes da retirada, confirme
a exclusividade da ponta e a atribuição do histórico ao recibo (§14.3).

Para retomar ou avaliar um PR existente, rode
`node <distribuição>/ship/bin/ship.mjs reconcile URL_DO_PR` com a URL HTTPS
canônica. O comando não cria nem edita o PR, não o marca pronto e não faz push.
Pode alterar status e pedidos de merge. Verifique as autorizações antes de rodar.

- Confira `quality` do Actions e os últimos status `fabrica/review` e
  `fabrica/validation` da ponta, inclusive emissor e referência do recibo.
  Só três resultados `success` vigentes permitem avançar. O Ship aguarda
  o CI em curso por até dez minutos por tentativa. Para produto pronto,
  reconfirma PR, base, ponta, política, provas e resultados antes de solicitar
  auto-merge com a ponta esperada. Confirme o commit integrado e o CI final.
- Após expiração, resposta perdida ou publicação parcial, confira o PR,
  o histórico e a intenção no recibo em `ARQUIVO.ship` antes de retomar com `reconcile`.
  Preserve o recibo para reaproveitar efeitos confirmados. Uma resposta
  incerta não comprova integração nem bloqueio remoto.
- Mudança de contexto ou reabertura exige nova avaliação. Para renovar um
  recibo suspenso, vincule `renewal` e o registro independente
  `<caminho de FABRICA_PROOF>.renewal.json` à suspensão e às novas execuções
  conforme o contrato. Não transfira sucessos entre pontas ou PRs.
- Se uma prova perder validade, reconcilie separadamente o desarme autorizado
  e a retirada dos sucessos afetados. Exija ponta exclusiva e histórico
  atribuível antes da retirada. Se o merge já ocorreu, registre o commit,
  retenha a publicação seguinte e encaminhe a correção por PR revisado.

### Versão

Use somente `reconcile` para o PR do Release Please. Confira autor, origem,
base, componente, título e diff gerado. Suspenda se a classe for incerta.
No perfil Node da raiz, confira SemVer crescente, pacote, manifesto, lockfile
aplicável e changelog. Exija prova própria com `route` igual a `direct`,
`proven.prClass` igual a `version` e `promotions` vazio. Em `material.release`,
registre a inspeção do pacote e o ensaio de instalação e retorno no mesmo
destino isolado, com hashes e versões medidos na validação dessa revisão.

Confirme o auto-merge desligado em cada retomada e antes de publicar ou
reutilizar sucessos. Se estiver armado, confirme o desarme autorizado e
reavalie. Após os três sucessos, obtenha a decisão externa do responsável
para o repositório, PR, SHA e SemVer. Repita `reconcile`, confirme os três
sucessos, o auto-merge desligado e a autorização ainda vigente. Só então
integre manualmente com `gh pr merge URL_DO_PR --squash --match-head-commit SHA_DA_PONTA`.
Qualquer alteração da proposta exige nova decisão. Confira commit, CI final,
tag, release e pacote aprovado.

## Pós-entrega

Depois da entrega concluída, ship é único dono da
[triagem retro](../../retro/references/protocol.md) na rota external. TDD não
duplica triagem. Retro não reabre delivery nem implementa propostas. Relatório
final distingue produto entregue, ações externas realmente realizadas, limites
e estado pós-entrega. Instalar skill não publica nem acessa host.

Para o vínculo da entrega Git, use o alvo comprovado da entrega deste run, cujo
`expected` e `proven` foram conferidos por `verifyTarget` a partir da leitura
autenticada do PR. Copie somente `host`, `repositoryId` e `repository` para
`deliveryTarget` da triagem nova do Ship. Confira a igualdade exata com
`report.context.environment.deliveryTarget`, definido desde o planejamento e
validado pelo digest do contexto independente. Se o contexto omitir ou divergir
desse alvo, a triagem que solicita o vínculo fica `INCOMPLETE`.
Nunca derive esses valores do
`.git/config`, do remoto local ou da conta autenticada. A triagem grava a cópia
em `delivery_proof.target`, e o preparo e a publicação das recomendações exigem
que o candidato local e o ID remoto coincidam com ela. Uma divergência deixa a
proposta `PENDING` com `RETRO_TARGET_MISMATCH`, sem consultar outro repositório.
Com propostas, apresente os itens de `followUp` e a próxima ação antes de
encerrar. A CLI `retro` prepara localmente. Use `retro-issues prepare` apenas
para recuperar o preparo. A publicação individual cabe ao operador no canal
protegido, sem branch ou abertura de demanda.

Na entrega direta sem checkpoint, siga o [protocolo portátil](../../retro/references/protocol.md)
com `followUp` de `validateRetro`. Confira duplicidades no destino comprovado
com leitura autorizada. Mantenha o acompanhamento no relatório privado, sem
criar um run. Em ambos os caminhos, peça decisão explícita por proposta elegível.
Registre cada decisão ou pendência e apenas os links confirmados no relatório
final. Preserve a recusa e omita dados privados. Silêncio não autoriza envio.
