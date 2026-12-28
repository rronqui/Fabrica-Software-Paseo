# Execução do plano

[Referência da CLI](cli.md) · [Matriz de compatibilidade](arquitetura.md#compatibilidade) · [Contrato da operação roteada](../contracts/interface-contract.md#v090-t15-contrato) · [Destinos dos guias](../contracts/interface-contract.md#guias-permanentes-destinos)

## Operação local e evidência de distribuição

Para identificar a distribuição instalada, execute `node bin/factory.mjs --version` na raiz. O comando lê o [manifesto do pacote](../package.json), a referência estável. Este guia só cita um número de versão quando ele orienta uma ação, como escolher a distribuição compatível para [retomar um trabalho](recovery.md#escolher-a-distribuição-para-retomar).

Para a demonstração offline, execute `node examples/demo.mjs` na raiz com o Node no `PATH`. Em automação, use caminhos absolutos para o Node e para o script: a demonstração roda de qualquer diretório, inclusive com o `PATH` vazio, e grava só em área temporária.

Para conferir a distribuição, execute o [ensaio local por fatias](../README.md#abrir-e-retomar-uma-demanda-por-fatias) da raiz da cópia em uso. Com o [plano v2](../examples/plano-012.json) e cadastro em `manual`, `run` deve abrir `simples-012` na geração 1 com `waiting_decision`. Sem outra operação, `resume` deve devolver o mesmo resultado e `report` deve indicar `drill`, a mesma fase e próxima ação e `window.finished` nulo. A conferência dispensa sessões e painel. Para conferir a exportação, use o [balanço F9](metrics.md).

Para conferir o [Progress automático](paseo.md#acompanhar-uma-demanda-por-fatias) na distribuição, use a [instrução da coordenação](../tdd-orchestrator/SKILL.md) com dados fictícios e um ticket autorizado. Repita o ensaio em alvo novo com o painel em outra pasta. Confira a próxima ação no detalhe, a mesma geração na retomada manual e a ausência de novas sessões. Compare com o ensaio sem painel. Nas ondas autorizadas, confira vagas, saldo e a pausa para revisão de RED. `report` e a exportação F9 devem funcionar mesmo com o painel indisponível, sem consultá-lo.

Em trabalho autorizado, confira `result.owner` e `result.nextAction` a cada pausa. Para atestar a entrega local, confira o recibo de promoção e a revisão em `delivered`. Registre separadamente a autorização do Ship e as pendências de cada proposta da retrospectiva.

Nos fluxos anteriores, o plano roteado usa `"routing": {}` e o cadastro pessoal do operador. O plano legado usa `options` e continua disponível. A referência da CLI descreve os comandos gerais e a visão legada de `summary`. Na operação roteada, use o contrato da CLI para a sintaxe exata dos comandos, a revisão dupla, a retomada e os códigos de saída. O `summary` roteado mostra a geração confirmada, os estados das oito etapas e o registro de promoção. `status` e o alinhamento retornado por `begin` são privados. A CLI padrão opera sem publicar eventos de progresso. [Referência da CLI](cli.md) · [Projeção do resumo](../contracts/interface-contract.md#resumo-e-publicação-do-núcleo)

O [ensaio local](../README.md#ensaio-roteado) abre e lê com arquivos fictícios distribuídos. Ele verifica alinhamento `READY`, rota `short`, ausência de jobs, resumo mínimo e balanço com observação em `drills`. A consulta fictícia é validada como entrada e o ensaio termina antes da coleta de catálogo ou do envio de sessões. O plano legado continua disponível para o percurso com `options`. [Contrato dos exemplos](../contracts/interface-contract.md#v090-t16-contrato) · [Guia legado](paseo.md)

[Instalação](installation.md) e [recuperação](recovery.md) cobrem atualização, backup, migração e retorno. A coordenação comprova instalação, atualização e retorno isolados em Windows e Ubuntu antes de homologar uma distribuição. Os registros abaixo descrevem os ambientes e as versões de cada prova histórica. [Retorno de versão](../contracts/interface-contract.md#v090-compatibilidade) · [Entrega e releases](releases.md)

### Conferir impacto e memória na cópia extraída

Use uma pasta limpa com espaços no nome, sem dependências instaladas. Confira a [lista explícita](../package.json) e a origem da cópia. Verifique os módulos `core/references.mjs`, `core/impact.mjs`, `core/impact-coverage.mjs` e `core/memory.mjs`, os guias e os dois READMEs. Exclua do pacote índices, entradas privadas, checkpoints, propostas de execução e dados de piloto.

1. Reproduza o [cadastro fictício da CLI](cli.md#v013-analise-local) fora da distribuição. Sem índice, confira em `impact map` o consumidor `form.mjs` uma vez na linha 1. Repita com o plano proposto e confira `result.impact`. O levantamento não abre a demanda.
2. Com fontes sintéticas e autorização independente, confira a contagem de `memory rebuild` e procure D1 em `memory query` em outra sessão confirmada. Repita `memory remove` com o mesmo ID e confira a preservação da fonte. Não registre o trecho nem a confirmação nas provas de distribuição.
3. Para uma demanda autorizada com mapa e candidata integrada, confira `result.revision`, `delta` e `items` de `impact compare`. Confronte origem e evidência atual inclusive para consumidores removidos. Refaça a comparação após cada nova integração.
4. Em cópias distintas, confira a retomada sem mapa e a [seleção da CLI para retorno](recovery.md#escolher-a-distribuição-para-retomar). Preserve a demonstração inicial, o relatório e F9. Os comandos de impacto e memória não iniciam sessões nem geram eventos de progresso.

Na revisão, registre em `evidence` as lacunas de cobertura e a revisão. Para quebra comprovada, aponte as linhas causais no delta e cite o consumidor. A validação reconfere `traceability` e `contract`. Se faltar prova material, devolva `BLOCKED` com os dez controles, `traceability` em `FAIL`, origem `SPEC-CONTRATO` e a evidência da lacuna. A coordenação suspende a entrega até obter prova ou replanejar. Uma lacuna isolada não identifica uma fatia culpada nem autoriza reenvio.

## Configurações por projeto

A demanda #91 introduz o editor, a resolução da política por projeto e a instalação pelo fluxo da Fábrica. A [validação](configuracoes-ensaio.md) inclui leitura pela CLI após confirmação no Paseo. Os testes `tests/v015-*.test.mjs` verificam motor, persistência, autorização, cliente, pacote e instalador.

Para o catálogo da pasta aberta, `tests/catalogo-oferta.test.mjs` exercita o servidor com transporte sintético. O [ensaio em clientes reais](configuracoes-ensaio.md#catálogo-do-paseo) requer evidências próprias de autorização, legibilidade, atualização e recuperação. Registre a revisão do pacote junto com cada resultado.

## Histórico de execução

**Registro histórico de F0–F3 (v0.1.0, consolidado em 13/12/2026)** — G2 aprovado nos ambientes declarados e G3 aprovado para demandas locais acompanhadas. O [piloto de integridade](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/piloto.md) encerrou o plano de adoção inicial. Para as fases seguintes (F4–F9, versões `v0.2.0` a `v0.7.0`), consulte o [plano de evolução](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/docs/evolucao.md) e o [CHANGELOG](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/CHANGELOG.md). As ressalvas abaixo registram o que se sabia em cada fase inicial. A decisão não inclui operação em produção ou homologação de todos os harnesses.

Os links do laboratório de validação referem-se a um repositório privado separado e dependem da disponibilidade desse ambiente.

Este registro acompanha o [backlog](../tasks.md) e a [especificação](../spec.md). A referência é o UsefulSkills 0.5.0 na revisão 946bb59. Os comprovantes locais ficam em `.omp/state/execucao/`, fora do pacote. O progresso das demandas processadas pela fábrica fica em cada alvo, em `.factory/runs/`.

## G-SDD e G0 aprovados

T-001 delimitou o laboratório descartável e os provedores em `G-SDD.json`. T-002 a T-006 estão em `G0.json` e `F0/`. O teste do catálogo falhou com o item inativo e a ordem incorreta. A revisão independente confirmou o problema. Os dois trabalhos em árvores separadas se sobrepuseram por 17,842 segundos. A retomada reconectou o mesmo trabalho em andamento. O teste integrado e o parecer final aprovaram a revisão d2de27c. O ensaio de bloqueio P1 e a indisponibilidade de um candidato foram simulações controladas.

O piloto levou 171,93 segundos, com cinco agentes e seis envios. Houve uma segunda leitura após esclarecer que a lista nova pode compartilhar os objetos. Não ocorreram falhas de transporte. O custo consolidado permanece desconhecido. A CLI existente recuperou instâncias e respostas, dispensando um servidor adicional. A configuração de execução continua local.

## G1 aprovado no escopo local da F1

- T-007 preserva o estado legado 2.3 e suas migrações. O armazenamento local publica cada versão por renomeação e recusa uma versão de origem desatualizada. O inventário exclui apenas a subárvore operacional nova da raiz. As provas podem ser lidas diretamente. O checksum detecta adulteração acidental, sem proteção externa contra remoção da última versão. No Windows, a sincronização explícita de diretório não está disponível no Node.
- T-008 usou o mesmo texto, revisão e papel de revisão em duas instâncias. Codex e OpenCode devolveram pareceres válidos. Os dois registros `F1/T008-*.json` distinguem preferência, escolha e observação. O código de integração está em `adapters/paseo.mjs`. A prova ocorreu no Windows com Paseo Desktop 0.21.2.
- T-009 aceita uma demanda completa, registra questões materiais e conserva respostas ao retomar a mesma demanda. A verificação local manteve a pasta sem Git e sem arquivos novos.
- T-012 agrega pareceres por eixo e instância e conserva os achados menores. Dois pareceres em sessões independentes aprovaram a mesma revisão, sem achados.

A referência original permanece disponível. Nenhuma autorização de publicação, instalação global ou operação de host está implícita nos gates locais.

### Provas da onda local

- T-007 também passou na CLI com um histórico 2.2, convertido para 2.3. O parecer anterior foi preservado e a integração ficou reaberta. O comando de importação não atribui autorização à nova execução. Provas em `F1/legacy-in.json` e `F1/legacy-out.json`.
- T-010 recuperou em processos diferentes as duas execuções em andamento, sem reenvio. As sessões trabalharam em diretórios distintos por 25,805 segundos simultâneos. Os deltas foram conferidos e os dois testes dos componentes falharam por asserção. Ver `F1/resume.jsonl`, `active.tap` e `sort.tap`. A rejeição definitiva do envio e a resposta contraditória foram simuladas. A lista vazia do adaptador mantém a reserva.
- T-011 obteve RED e GREEN na CLI sobre o mesmo teste aprovado. O primeiro teste foi devolvido por exigir identidade dos objetos. O teste corrigido exige lista nova e compara a entrada com a cópia anterior. A primeira sessão de implementação parou sem usar ferramentas e sem editar. Uma nova sessão reproduziu RED, alterou apenas filtro e ordenação e passou em GREEN. A solução já separa as duas regras sem duplicação. Nenhuma refatoração adicional foi necessária. Ver `F1/t011.json`.
- T-013 integrou a revisão `5791783b10e31c2f07659b4486e3098deb7e4081f23b196a785eb19658158ba9`. A primeira validação sem execução dos comandos impediu a promoção. A segunda executou o teste e informou os dez controles no registro ordenado da evidência. O núcleo recuperou os dez campos sem inferência e validou os cinco obrigatórios. Cobertura histórica, lint, tipos, build e Git foram dispensados com motivo no exemplo local. Não foi demonstrada resposta nativa com esquema obrigatório.
- A demanda integrada durou 493,424 segundos incluindo a coordenação. Oito sessões produziram três reentradas, uma correção do teste e duas por falta de execução de comandos. Os dois incidentes operacionais estão preservados. O consumo por instância está em `F1/promoted.json`. O custo total não é conhecido. O ensaio de portabilidade e as duas sondagens concorrentes são verificações separadas da demanda.

A revisão do código encontrou decisões de alinhamento ausentes nas instruções e bloqueio incompleto da terceira reentrada. Ambos foram corrigidos e reavaliados. O guia de uso e retomada está no [README](../README.md).
O revisor e o validador independentes aprovaram AC-007 a AC-013 no recorte local. A suíte final registrou 51 testes Node e 529 Vitest aprovados. Um teste de link simbólico foi ignorado por falta de privilégio no Windows. O teste de junction passou. Ver `F1/g1-tests.log`.

## F2 · Histórico da validação

O laboratório privado [fabrica-validacao-01a26fac](https://github.com/rronqui/fabrica-validacao-01a26fac) recebeu somente o catálogo de exemplo, testes e arquivos de suporte. A proteção da branch encontrada pela API exige PR e o controle quality. O [PR funcional](https://github.com/rronqui/fabrica-validacao-01a26fac/pull/2) fechou a primeira issue. O [PR de versão](https://github.com/rronqui/fabrica-validacao-01a26fac/pull/4) atualizou o manifesto e o lockfile. Ambos passaram nos jobs de segurança, Windows, Ubuntu e quality antes da decisão de merge. A [pré-release 0.1.0-rc.1](https://github.com/rronqui/fabrica-validacao-01a26fac/releases/tag/v0.1.0-rc.1) aponta para o commit validado ec5527a. Os PRs, merges e a pré-release foram conduzidos pelo coordenador com o conector e a CLI do GitHub. Naquele momento, o auto-merge e o Release Please ainda estavam desligados.

O comando `ship.mjs deploy` atualizou um clone temporário no Windows da revisão 6a727d8 para ec5527a. A versão 0.1.0-rc.1 ficou consistente no manifesto e lockfile. Os dois testes passaram e o Git permaneceu limpo. A biblioteca dispensa serviço e banco. A prova em `F2/t018-local-deploy.json` cobre o deploy local separado da publicação no GitHub.

A validação Linux usou Ubuntu 24.04 no WSL2 e Node 22.23.2 temporário, verificado por SHA-256. O teste de serviço local observou erro de conteúdo com HTTP 200, restauração da resposta e do hash inicial e recusa de conexão depois do encerramento. Não alterou firewall, SSH, DNS ou serviços existentes. Essa evidência vale para o serviço isolado. Não atesta hospedagem pública, TLS ou implantação em produção.

A revisão encontrou e corrigiu omissão da decisão material nas leituras de planejamento, referências indisponíveis no alvo, seleção do papel de revisão para a rodada e ausência de comprovação da entrega no planejamento do Ship. A integração com `--run` foi verificada com trabalho de teste real e respostas simuladas de especialistas. As provas por tarefa ficam em `F2/t014-19.md`, `t015.md`, `t016.md`, `t017.md`, `t018-handoff.md`, `t019-wsl.json` e `t020.md`.

### Cobertura e distribuição da F2

A [matriz](../spec.md#matriz-de-paridade) detalha as 42 capacidades. Os relatórios por tarefa registram o ambiente no momento de cada ensaio. Os comprovantes posteriores do GitHub e do WSL ampliam apenas os cenários indicados aqui. O registro integrado de planejamento e referências é `F2/t014-15-final.tap` com 26 aprovações. Ele inclui a correção posterior ao ensaio parcial de integração.

| Ambiente | Resultado conferido | Limite |
|---|---|---|
| Windows, Node 22.23.2, Git 2.54.0.windows.1 | 59 testes Node e 896 Vitest passaram em `F2/g2-tests.log`. Sem regressão bloqueante no escopo local | Quatro casos ignorados, dois próprios de Linux e dois de links simbólicos por falta de privilégio |
| Ubuntu 24.04 no WSL2 | 59 casos Node e grupos de 336 e 484 aprovações, incluindo os casos ausentes no Windows. Ver `F2/wsl-all-node.tap`, `wsl-linux.log` e `wsl-integrated.log` | Grupos parcialmente sobrepostos. Dois casos exclusivos do Windows foram ignorados no grupo Linux |
| GitHub privado | A regra 29417551 protege main. O PR 8 comprova o auto-merge comum. O PR 11 e a pré-release v0.2.0-rc.1 comprovam a execução do Release Please | Dados fictícios. Disparo explícito com identidade temporária, aprovação de execução do CI e merge de versão manual |
| Paseo no Windows | A validação independente reconferiu a promoção local de G1. Codex CLI 0.177.4 e OpenCode 2.5.1 no laboratório | A preparação do contrato foi observada com três especialistas reais. A passagem automatizada ao Ship usou retornos simulados |

O pacote privado 0.1.0 inclui dez skills, doze papéis, referências, atribuições e licenças. O inventário em `F2/t021-manifest.json` identifica a distribuição de 160 arquivos. A instalação, a detecção de divergência sem escrita, a preservação de arquivos locais e a reversão foram verificadas em destinos temporários. Ver `F2/t021-windows.tap`, `F2/wsl-distribution-final.tap` e os recibos `F2/t021-linux-*.json`. O perfil OMP e o UsefulSkills original continuam disponíveis.

O núcleo reutiliza os validadores de estado, migração, revisão, transações, Git e retrospectiva. A integração com a CLI do Paseo fica no adaptador. Não foi necessário adicionar serviço ou dependência de produção. Os seis diretórios de ensaio das fases anteriores ficam fora da distribuição. No Paseo, o painel Progress pertence à pasta principal. Ele é atualizado pelo coordenador, separadamente dos checkpoints das demandas.

### Indicadores disponíveis para G2

| Etapa | Duração | Agentes | Retrabalho | Falhas | Consumo ou custo |
|---|---|---|---|---|---|
| G0 | 171,930 s | 5 em 6 envios | 1 esclarecimento de escopo | 0 de transporte | Leituras individuais em F0, custo desconhecido |
| G1 | 493,424 s | 8 na demanda | 3 reentradas, uma delas para corrigir o teste | 2 sessões sem execução, recuperadas | Consumo em F1/promoted.json, custo desconhecido |
| F2 documental | 144,285 s entre envio e coleta do ensaio de contrato | 3 nesse ensaio e 2 nas verificações anteriores | Ajuste das instruções e da retomada | 2 recusas anteriores, detalhadas abaixo | Consumo por instância nos recibos, custo consolidado desconhecido |

Na F2, o primeiro autor indicou módulos no lugar dos documentos e o segundo não consultou arquivos. Ambos os resultados foram recusados. O formato agora exemplifica os cinco caminhos em UTF-8. O resumo de retomada informa o mesmo bloqueio do coordenador. Ver `F2/sdd-refusal-summary.json`, `F2/recheck-collect-draft.json` e os pares RED e GREEN de `sdd-source` e `sdd-summary`. A verificação incremental passou em 23 casos após o ajuste.

No ensaio de compatibilidade de API, Codex com Sol 6.2 em esforço médio redigiu o contrato. Duas instâncias OpenCode com Sol 6.1 médio leram os cinco documentos em paralelo. O núcleo conferiu autores distintos e revisão c64f9945 em `F2/contract-proof.json`. Os pareceres separam a API atual da proposta. A autorização desse ensaio terminava na documentação. Não houve implementação da nova assinatura nem criação de outro projeto no Paseo.

Os tempos de G0, G1 e da prova documental cobrem trabalhos diferentes. Não sustentam uma conclusão sobre ganho de velocidade. A triagem local reutilizou cópias de G1. Na primeira avaliação, a triagem após deploy real, a automação remota de versão e merge e a hospedagem pública estavam sem prova. A decisão Q1 exige paridade integral e mantém a F3 fechada. Os ensaios posteriores da F2 atualizam as lacunas abaixo. Nenhuma implantação ou instalação permanente está autorizada por este registro.

### Continuação da F2 após a decisão de produto

Em Q1, o responsável manteve o requisito de paridade integral. Em Q2, autorizou auto-merge de teste e Release Please apenas no laboratório GitHub privado. Em Q3, autorizou um contêiner Linux descartável. Cada prova é limitada ao ambiente indicado.

**CAP-039.** No Debian 12 isolado pelo Docker Desktop, duas sessões SSH independentes e o acesso posterior à restrição foram confirmados. O firewall interno registrou tráfego permitido. O Nginx atendeu a página e o cliente validou nome e confiança local em TLS 1.3 antes da verificação do redirecionamento. A reversão restaurou as configurações e regras. Os contêineres e imagens do ensaio foram removidos e o Docker Desktop permaneceu ativo. Provas em `F2/host-docker/relatorio.md`, `host-operation.json` e `limpeza.json`. Sem portas publicadas, volumes do host ou alteração de SSH, DNS e firewall do Windows ou Ubuntu. O ensaio não qualifica tráfego externo, DNS público, ACME ou firewall de provedor.

**Revisão da entrega Git.** Um leitor bloqueou a publicação por falta dos arquivos originais. O coordenador extraiu os quatro arquivos do commit ec5527a e verificou os hashes da base. O parecer de requisitos continuou válido. A segunda leitura técnica aprovou a mesma revisão em nova instância. A reentrada documentada no contrato §8 preserva o primeiro bloqueio e não se aplica a achados. O teste inclui ausência comprovada do envio e invalidação tardia do antecessor. Ver `F2/entrega/review-recovery-green.tap` e os dois registros `collect-Review-technical*.json`.

**CAP-027 e CAP-028.** O ensaio da [issue 5](https://github.com/rronqui/fabrica-validacao-01a26fac/issues/5) manteve um registro de ponta a ponta. A onda levou 541,072 s até a promoção local, com sete instâncias, duas reentradas e um parecer bloqueado recuperado. O custo consolidado continua desconhecido. O primeiro teste foi corrigido por exceder o contrato. Os dois novos casos falharam na base e os quatro passaram no GREEN com o mesmo arquivo. As provas em `F2/entrega/` incluem o resumo da execução, os pareceres e a validação independente.

O Ship revalidou a promoção e o contexto independente antes dos efeitos. O Git inicialmente rejeitou a exclusão literal de um diretório já ignorado. A correção foi verificada com Git real e mantém dados operacionais fora do índice, com ou sem regras de exclusão no projeto. A suíte direcionada passou em 122 casos no Windows com um caso ignorado. O subconjunto da CLI passou em 33 casos no Linux. As verificações de reentrada passaram em 14 casos nos dois sistemas. As contagens têm sobreposição com testes anteriores.

O [PR 6](https://github.com/rronqui/fabrica-validacao-01a26fac/pull/6) foi integrado após o CI. A primeira tentativa de auto-merge não foi confirmada. O comando foi repetido após o CI e o merge ocorreu de imediato. Todos os 11 arquivos da revisão aprovada coincidiram com a árvore entregue em 879ffcc. O deploy no clone de teste passou nos quatro casos. O Ship registrou uma triagem após o deploy e uma proposta de melhoria, sem implementá-la. Uma revalidação independente confirmou o mesmo registro e a delegação do TDD ao Ship. Ver `F2/entrega/ship-plan.json`, `ci6.json`, `merged6.json`, `deploy6.json`, `retro-result.json` e `triagem.json`.

**CAP-038.** No laboratório, o CI roda em todos os PRs e nos pushes a main. A restrição de push evita que um controle dispensado na branch de trabalho se confunda com o do PR. No [PR 8](https://github.com/rronqui/fabrica-validacao-01a26fac/pull/8), o auto-merge foi habilitado enquanto a proteção ainda impedia o merge. O controle quality concluiu com sucesso às 16h27min03s UTC de 13/12/2026 e o GitHub integrou a configuração quatro segundos depois. Ver `F2/release-proof/pr8-enqueued.json`, `ci8.json`, `timeline8.json` e `pr8-current.json`.

A [primeira execução do workflow de versão](https://github.com/rronqui/fabrica-validacao-01a26fac/actions/runs/49134113124) sinalizou a falta do segredo dedicado e dispensou a geração. O [PR 10](https://github.com/rronqui/fabrica-validacao-01a26fac/pull/10) acrescentou ao laboratório a seleção manual da identidade temporária do job na branch padrão. O teste da opção falhou na base e passou após a alteração. Ver `F2/release-proof/native-test.mjs`, `native-red.log` e `native-green.log`.

O [primeiro disparo manual](https://github.com/rronqui/fabrica-validacao-01a26fac/actions/runs/49136233654) gerou o [PR 11](https://github.com/rronqui/fabrica-validacao-01a26fac/pull/11). A permissão temporária para o Actions criar e aprovar PRs foi restaurada assim que a Action concluiu. O coordenador conferiu as quatro mudanças e autorizou a execução do [CI](https://github.com/rronqui/fabrica-validacao-01a26fac/actions/runs/49136264600). O revisor independente aprovou o conteúdo. Segurança, Ubuntu, Windows e quality passaram em f297de6. O coordenador decidiu o merge manual nesse mesmo SHA. Ver `F2/release-proof/ci11-initial.json`, `pr11-checked.json` e `pr11-merged.json`.

O [segundo disparo](https://github.com/rronqui/fabrica-validacao-01a26fac/actions/runs/49136430735) publicou a [pré-release do catálogo v0.2.0-rc.1](https://github.com/rronqui/fabrica-validacao-01a26fac/releases/tag/v0.2.0-rc.1). Tag e pré-release apontam para c3dd445. A árvore coincide com a revisada e as versões do pacote, do lockfile e do manifesto conferem. O CI de main também passou. Ver `F2/release-proof/published.json`, `tag.json`, `verified.json` e `ci-main11.json`.

A prova acima cobre o GitHub privado autorizado com identidade efêmera e aprovação do CI na fase inicial (`0.1.0`, 160 arquivos). A evolução posterior de F4 a F9 está registrada no [CHANGELOG](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/CHANGELOG.md) até a versão `v0.7.0` (167 arquivos).
