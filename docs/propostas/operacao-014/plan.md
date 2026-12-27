# Plano de implementação local

[Critérios](spec.md) · [Contrato](contracts/interface-contract.md) · [Sequência e provas](tasks.md) · [Operação](guia.md)

## Arquitetura e dependências

Aplicar o princípio de [funcionamento no ambiente do usuário](../../arquitetura.md#funcionamento-no-ambiente-do-usuário). Coordenar as escritas por arquivo, com testes distintos. Os números abaixo correspondem aos critérios. Nenhuma frente edita fontes de outra.

1. **Transações.** Alinhar a validação inicial em `install.mjs`, a escolha do dispositivo no preflight, a criação e a restauração em `tdd-orchestrator/lib/fs-transaction/index.mjs`, inclusive o programa PowerShell embutido. Conferir `release-bootstrap/scripts/install-hooks.mjs` como segundo consumidor. Reutilizar o motor comum evita dois protocolos de recuperação. Conservar a API que o instalador usa para conferir arquivos antes da integração opcional.
2. **Ship.** Unificar a escolha do par em `ship/bin/lib.mjs` e `ship/bin/ship.mjs`. Aplicá-la ao modelo de configuração, ao planejamento e à entrega. Delegar a validação a `tdd-orchestrator/lib/quality.mjs` na fase correta. Procurar cada arquivo separadamente permitiria combinar aprovações de origens diferentes. Manter os consumidores com caminhos explícitos, inclusive `ship/lib/f6-decision.mjs` e `core/retro.mjs`.
3. **CLI.** Adaptar somente `core/monitor-install.mjs`. Normalizar identidade, chave e inventário antes das decisões de `manageMonitor`. Reutilizar o diário por host, as verificações de distribuição e as releituras em cada efeito. O chamador `install.mjs` e a interface `io.run/ask/tell` continuam compatíveis. Interpretar todo campo ausente como falso permitiria habilitação indevida.

## Fronteira de ameaças (threat-model)

Antes do RED, requisitos e arquitetura devem conferir estas fronteiras na mesma revisão dos cinco textos. Uma decisão de autorização sem prova suficiente bloqueia o avanço da frente.

| Ativos e fronteira de confiança | Vetor no escopo | Controle e observação exigida |
| --- | --- | --- |
| Arquivos do usuário, hooks e backups entre origem, destino e área temporária | Link, junção, alias, troca de ancestral ou de arquivo entre inspeção e escrita, volumes distintos | Confinar à raiz autorizada, conferir identidade, dispositivo e bytes antes de cada efeito. Recusar conflito e conferir sentinelas externas intactas, inclusive na reversão. |
| Relatório, contexto independente, recibos e fontes entre disco e aprovação do Ship | Prova parcial, obsoleta, trocada, origem de outra execução ou link rompido tratado como ausência | Selecionar o par indivisível, conferir revisão, contexto e cadeia de provas. Interromper diante de substituição ou erro de leitura antes do próximo efeito. |
| Chave global, consentimento e registro entre CLI, operador e host | Endpoint remoto, identidade alterada, inventário ambíguo, cópia alheia ou resposta perdida | Conferir identidade local estável, duas decisões quando cabíveis e posse por recibo e bytes. Reconsultar após cada efeito e preservar as preferências de terceiros. |
| Segredos e estado privado entre arquivos locais, diagnósticos e entrega | Inclusão no índice, na descrição ou em evidência bruta | Manter exclusões, simular estado rastreado e conferir bloqueio. Registrar somente resultados sanitizados, sem perfis, credenciais, saídas brutas ou caminhos privados. |

Risco residual explícito para o operador: ligar plugins pode iniciar outros códigos locais e a chave pode permanecer ligada após falha ou reversão. Uma interrupção pode deixar cópias em uso e estado pendente. Preservá-los para reconciliação. A prova local não cobre host comprometido, segurança interna de terceiros, primeiro uso do painel ou autorização no Android. Não há dispensa de controles de integridade.

## Compatibilidade e recuperação

Sem migração de dados. Manter as exclusões antigas e a leitura de provas permitida pelo contrato. Não procurar transações antigas. Reutilizar o manifesto do destino para retomar reversão interrompida. Se houver conflito, preservar a entrada divergente e o material de recuperação. No Ship, recompor a prova inteira da revisão correta pelo fluxo responsável. No Monitor, reler o estado antes de qualquer nova decisão. Ver [guia](guia.md).

## Impacto documental — plan.documentation

Seguir a [política de documentação](../../documentation-policy.md). Este complemento tem impacto funcional. Depois das três frentes, o coordenador classifica cada caminho em `changes` e liga funcionalidades, critérios, provas e documentos na revisão integrada.

| Critério | Fontes comuns para conferência posterior | O que reproduzir com dados fictícios |
| --- | --- | --- |
| 1 | `docs/installation.md`, `docs/recovery.md`, `docs/arquitetura.md` | Destino limpo e atualização interrompida, caminhos novos, originais e desvios preservados. |
| 2 | `docs/cli.md`, `docs/releases.md`, `contracts/interface-contract.md` | Configuração nova, precedência dos pares, diagnóstico de prova parcial e seleção explícita. |
| 3 | `docs/installation.md`, `docs/paseo.md`, `docs/cli.md`, `contracts/interface-contract.md` | Duas confirmações, recusa, inventário e distinção entre host e cliente. |

Conferir ainda `spec.md`, `docs/catalogo.md`, `ROADMAP.md` e a equivalência de `README.md` e `README.en.md`. Registrar `none` apenas com justificativa e prova, por exemplo para sintaxe preservada confirmada pelos testes de contrato. Os critérios documentais exigem que o leitor consiga localizar o par correto, recuperar a instalação e distinguir execução de validação do cliente. A fatia guia prepara as alterações comuns e a coordenação confere a revisão integrada.

### Conferência da consolidação local

O impacto continua funcional. Completar o mapa de fontes comuns na revisão integrada.

| Percurso | Fontes e evidência a obter |
|---|---|
| Instalar, atualizar e retomar | `docs/installation.md`, `docs/recovery.md` e `docs/arquitetura.md`. Conferir destino novo e existente sem escrita em `.omp`, hooks internos e externos autorizados, manifesto, backups e reversão interrompida. Comparar o JSON de arquivos com as regressões do instalador para justificar a interface preservada. |
| Selecionar provas e proteger o índice | `ship/SKILL.md`, `tdd-orchestrator/references/quality-policy.md` e `docs/cli.md`. Simular plano padrão, par explícito, legado condicional, par parcial e contexto isolado com digest igual. Conferir bloqueio de `.factory-install/` rastreada e exclusão integral antes de setup por adaptador. |
| Reconciliar o Monitor | `docs/paseo.md`, `docs/installation.md`, `docs/recovery.md` e `docs/monitor-ensaio.md`. Contrastar inventário, consulta individual, recibo e bytes na troca e reversão. Separar recusas simuladas, adesão individual, chave global, decisão Android e primeira leitura de cada cliente. |

Conferir custos e limites em `README.md`, `README.en.md`, `docs/catalogo.md`, `docs/metrics.md`, `ROADMAP.md` e `plugins/fabrica-monitor/OVERVIEW.md`. Verificar links na distribuição limpa. As provas nativas, humanas e de desempenho continuam pendentes de execução e revisão independente.
