# Tarefas e provas por critério

A execução pertence ao núcleo. Este documento registra trabalho previsto. Os [critérios](spec.md), o [plano](plan.md), o [contrato](contracts/interface-contract.md) e o [guia](guia.md) formam a referência comum.

## Preparação e ordem

- [ ] **P0 — núcleo.** Aplicar os cinco documentos e vincular a revisão resultante à leitura independente de requisitos e arquitetura. Conferir a fronteira de ameaças, os consumidores e os limites do ensaio antes de liberar RED.
- [ ] **P1 — responsáveis das frentes, após P0.** Reservar somente os arquivos indicados abaixo. Criar dados fictícios sob `.factory/runs/<runId>/` em subpastas distintas. Usar adaptadores para efeitos externos. Não usar dados do perfil, instalação real, Git, daemon, publicação ou rede.
- [ ] **P2 — núcleo, por frente após P1.** Rodar cada arquivo com `node --test` e o título literal associado. Registrar TAP na revisão avaliada. RED exige saída 1 e `ERR_ASSERTION` por comportamento divergente no próprio título. Erro de importação, exceção solta, falha só do arquivo, timeout, cancelamento, salto ou TODO não comprovam RED. Alterar o produto apenas após o RED correspondente. Repetir a prova em GREEN com sucesso e sem mudança do inventário durante o teste.

## Frentes independentes

### 1 — transacoes

Dono da frente `transacoes`. Prova em `tests/v014-transacoes.test.mjs` com o título literal

> Instala, atualiza e reverte com transações em .factory-install sem criar ou consumir .omp

- [ ] **1R, após P1.** Exercitar pacote mínimo em destino descartável. Observar a área de transação durante a operação, comparar árvore antes e depois de `--check`, conferir ausência de criação e preservar uma sentinela legada preexistente simulada. Verificar reversão, restauração dos bytes originais e preservação de edição posterior. Simular redirecionamento de ancestral na área nova e conferir destino externo intacto.
- [ ] **1G, após 1R com RED de P2.** Limitar produção a `install.mjs`, `tdd-orchestrator/lib/fs-transaction/index.mjs` e ao consumidor `release-bootstrap/scripts/install-hooks.mjs` conforme necessário. Conferir preflight, transação e recuperação JS e PowerShell. Não editar `core/monitor-install.mjs`.
- [ ] **1V, após 1G.** Confirmar GREEN em menos de 25 s no Windows. Manter fora desse orçamento as regressões `tests/install.test.mjs` e `tests/v014-instalacao.test.mjs`. Conferir nelas manifesto, arquivos retirados, retorno entre revisões, consentimento e cópias em uso. Verificar também a mesma raiz em inspeção e escrita de hooks internos e externos, autorização e proteção de origens. `release-bootstrap/test/bootstrap.test.mjs` depende de Git real e fica fora do ensaio restrito. Registrar revisão estática e alcance efetivo por plataforma.

### 2 — ship

Dono da frente `ship`. Prova em `tests/v014-ship.test.mjs` com o título literal

> Ship sem --run prioriza provas da Fábrica e admite somente legado válido na ausência do par atual

- [ ] **2R, após P1.** Comparar `setup` com `ship.config.json` e conferir configuração preexistente intacta. Cobrir atual válido com legado divergente, ambas as metades ausentes separadamente, par quebrado, link pendente, ausência total, legado válido e inválido. Incluir política obrigatória e dispensa opcional anterior. Representar o legado por dados simulados, sem depender de pasta antiga real.
- [ ] **2G, após 2R com RED de P2.** Editar somente `ship/bin/ship.mjs` e `ship/bin/lib.mjs`. Aplicar a tabela do contrato à API e aos comandos. Conservar controles de origem e exclusões.
- [ ] **2V, após 2G.** Confirmar GREEN, caminhos explícitos, `--run`, confinamento, alteração de fonte ou recibo após aprovação e recusa de estado rastreado com chamadas simuladas. Comparar com `scripts/ship-quality.test.mjs`, `scripts/ship-plan.test.mjs` e `scripts/quality-context-security.test.mjs`. O coordenador já atualizou `scripts/ship-quality-cli.test.mjs` e informou RED do cenário de `setup` em Vitest. Preservar essa suíte e seus casos antigos. O RED do Node é independente. Não executar casos que chamem Git real nesta entrega.

### 3 — cli

Dono da frente `cli`. Prova em `tests/v014-cli.test.mjs` com o título literal

> Monitor interpreta os formatos da CLI 0.22.4 e reconcilia consentimento e registro local com segurança

- [ ] **3R, após P1.** Reproduzir por adaptador os argumentos e limites de `tests/v014-instalacao.test.mjs` e as respostas observadas do [contrato](contracts/interface-contract.md). Usar três registros iniciais, dois habilitados porém com estado `disabled` e um desabilitado. Conferir lista de elegíveis, duas perguntas e ausência de escrita quando qualquer uma for recusada.
- [ ] **3G, após 3R com RED de P2.** Alterar exclusivamente `core/monitor-install.mjs`. Normalizar os dois formatos, verificar identidade e posse e preservar o protocolo de reconciliação.
- [ ] **3V, após 3G.** Confirmar GREEN com chave ausente, booleana anterior e configurada verdadeira ou falsa, inventário completo e individual sem versão, origem conflitante, ID duplicado, host trocado, chave ambígua, cópia alterada e efeito de resposta perdida. Conferir recibo, estado de terceiros e `client:'unverified'`. Reutilizar sem editar `tests/v014-instalacao.test.mjs` para compatibilidade.

## Integração

- [ ] **I1 — coordenador, após 1V, 2V e 3V.** Integrar as frentes e a documentação comum indicada em `plan.documentation`. Registrar a revisão de cada prova, duração, ambiente, regressões externas e lacunas. Confirmar controles `secrets`, `dependencies` e `threat-model` para risco alto. Conferir referências antigas seguras e exclusões sem registrar conteúdo sensível.
- [ ] **I2 — revisão, após I1.** Confrontar exemplos, links, efeitos e recuperação do guia com a revisão integrada. Verificar equivalência dos dois idiomas. Prever a validação da política com `node --test tests/documentation.test.mjs tests/package.test.mjs tests/package-routing.test.mjs tests/v012-distribuicao.test.mjs` em condições autorizadas. Declarar o que ficou sem execução.
- [ ] **I3 — responsáveis humanos, após integração e autorização própria.** Verificar a primeira abertura do cliente e a permissão no Android. Manter essas verificações pendentes no relato local. Esta sequência não autoriza publicação.
