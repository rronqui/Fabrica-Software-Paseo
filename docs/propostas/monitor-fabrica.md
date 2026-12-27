# Monitor da Fábrica no Paseo

**Proposta de entrega única · 27/12/2026 · computador, iOS e Android**  
[Explorar o protótipo](monitor-fabrica.html) · [Matriz de aceite e roteiro de validação](monitor-aceite.md) · [Diretriz arquitetural](../arquitetura.md#funcionamento-no-ambiente-do-usuário)

**Decisão solicitada.** Disponibilizar o Monitor para qualquer projeto que use a Fábrica. Incluir todas as capacidades descritas neste plano no mesmo pacote da Fábrica, com uma única decisão de liberação. O nome Monitor e o número 0.14.0 são sugestões. Este documento planeja o produto. Não altera o contrato vigente, não instala o plugin e não autoriza publicação.

## 1. O que a pessoa precisa descobrir

Ao abrir uma demanda, identificar em poucos segundos onde o processo está, quem trabalha em cada frente, o que impede avanço e quem tem a próxima ação. O coordenador precisa enxergar paralelismo e dependências. Quem revisa precisa distinguir uma prova produzida de uma aceita. Quem acompanha pelo telefone precisa localizar a mesma tarefa que estava vendo no computador e entender o que mudou durante uma desconexão.

**Exemplo de leitura.** Implementação, onda 2. B e C estão em GREEN. D só pode começar depois da integração de B e C. A já foi integrada. A coordenação acompanha as duas tentativas. Se B terminar, C continua em destaque. Se a prova de B for invalidada, D continua em espera e o motivo muda. Nenhuma animação, relógio ou evento de chat move o processo por conta própria.

### Requisitos funcionais

| ID | Comportamento observável obrigatório |
|---|---|
| R01 | Entrar pela aba Fábrica no workspace, pelo atalho do cabeçalho ou pelo comando equivalente. Mostrar indicador resumido na linha do workspace quando houver vínculo inequívoco e informação recente. Selecionar entre demandas em curso e encerradas, distinguindo ensaio de execução real. Nunca trocar a seleção silenciosamente. |
| R02 | Mostrar do início ao fim a rota aplicável, posição, ondas conhecidas, fatias, tarefas globais e por fatia, dependências diretas, junções, retornos e todos os pontos ativos. Dar acesso a antecessores e sucessores. Ocultar da contagem o que não se aplica. |
| R03 | Exibir “Agora” com fase, atividades simultâneas, estado do vínculo, instante da última confirmação, bloqueios, próxima ação global e papel responsável. Destacar decisões locais mesmo quando outras frentes avançam. Voltar ao ponto atual com um comando. |
| R04 | Ao selecionar uma atividade, abrir caminho completo, legenda em linguagem comum, papel, executor quando comprovado, tentativa, horário, duração observável, dependências, impacto, evidência resumida, próxima ação e histórico. Permitir abrir a sessão existente e voltar ao contexto se o vínculo for válido. |
| R05 | Mostrar agentes e frentes, vaga ocupada, capacidade efetiva e saldo de tentativas separadamente. Diferenciar ativo, reservado, em reconciliação, encerrado, falho e sem vínculo. Seleção sincronizada entre todas as visões. |
| R06 | Oferecer Gantt e lista cronológica equivalente com filtro por fase, agente, fatia e incidente, escalas de tempo, tempos paralelos, espera, tentativa e correção. Exibir cobertura e lacunas. |
| R07 | Reproduzir execuções encerradas e inspecionar cortes anteriores de uma ativa. Pausar, avançar, retroceder, ir a um evento, mudar velocidade e voltar ao último estado. Nunca operar agentes pela reprodução. |
| R08 | Comparar plano congelado com realizado, mostrar dependências que retêm outras tarefas, maior espera comprovada, repetições e suas causas, revalidações e desvios. Cada explicação abre a evidência correspondente. |
| R09 | Informar duração, progresso verificável e estimativa histórica com mediana, intervalo e amostra só quando cabível. Explicar dados ausentes. Não inferir avanço pelo tempo nem inventar percentual geral. |
| R10 | Permitir acompanhamento simultâneo em desktop e telefone, em retrato, paisagem, janela estreita e tablet. Manter paridade funcional com teclado, mouse, leitor de tela e toque. |
| R11 | Preservar seleção e contexto durante mudanças de tamanho, tema e atualizações. Comunicar desconexão, defasagem, ausência de registros, formato incompatível, perda de acesso e falha parcial, com recuperação previsível. |
| R12 | O instalador da Fábrica detecta o Paseo, oferece a ativação assistida, registra, habilita e verifica o Monitor na mesma execução, sem comandos adicionais no caminho compatível. Integrar atualização, desativação e reversão ao ciclo da Fábrica. Continuar operando com Monitor ou Progress ausentes. Monitor estritamente de consulta, sem aprovar, retomar, cancelar, despachar, alterar autonomia ou consumir saldo. |
| R13 | Em qualquer workspace, selecionar outro projeto acessível do host que use a Fábrica, inclusive fora do repositório da Fábrica. Mesmas informações, funções e qualidade nos dois dispositivos. Distinguir raízes, projetos, demandas e edições homônimas. Uma instalação por host, sem copiar o plugin por projeto. |
| R14 | Oferecer filtro “Atenção” no panorama de projetos. Mostrar pendências com responsável, duração observada, impacto e acesso à atividade. Separar decisão, bloqueio e observação desatualizada de uma espera normal. |
| R15 | Mostrar “O que mudou” desde uma referência conhecida, com eventos relevantes, inclusive impedimentos já resolvidos. Abrir o quadro correspondente, voltar ao atual e escolher uma nova referência sem modificar a demanda. |
| R16 | Explicar por que uma atividade espera, quais condições ainda faltam e quais trabalhos dependem dela. Permitir percorrer as relações até o ponto que retém o avanço, consultar a evidência e voltar ao contexto original. |
| R17 | Ao encerrar, resumir resultado, maior espera observada, correções e decisões. Associar cada conclusão a evidência e oferecer uma pergunta concreta para a retrospectiva. Preservar cobertura parcial e desfechos adversos. |

### Como reduzir o trabalho de supervisão

**Uma consulta deve bastar.** Ao voltar de uma reunião, a pessoa encontra um aceite pendente em Orla e uma falha em Núcleo. Abre Núcleo, vê que a prova de B falhou, que C aguarda integração e que D depende de ambas. A coordenação já sabe o que conferir. Depois da correção, o painel mostra o evento que liberou a dependência. A pessoa pode voltar à fila sem perder a busca. Todo o percurso usa as informações já produzidas pela Fábrica.

| Pergunta | Resposta na interface | Limite de interpretação |
|---|---|---|
| Onde precisam de atenção? | Em Todos os projetos, alternar entre a lista completa e as demandas com pendência. Uma linha por demanda, com todos os motivos locais acessíveis. | A contagem é de demandas distintas no conjunto verificado. Mostrar abrangência parcial e quantas não puderam ser confirmadas entre as autorizadas. |
| Quem precisa fazer o quê? | Mostrar verbo, objeto, papel e efeito esperado. Exemplo, “Revisor independente avalia os testes de B e C para liberar GREEN”. | Só usar “Sua decisão” quando a identidade da pessoa e a atribuição forem demonstráveis. Abrir contexto não concede autorização. |
| O que aconteceu enquanto eu estava fora? | Resumo de mudanças por ordem temporal, destacando aberturas, resoluções, reentradas e mudança de fase. Um toque abre a evidência no corte exato. | Mostrar o intervalo observado. Sem referência válida, oferecer o histórico com data explícita. |
| Por que D ainda espera? | Listar B e C, o estado de cada prova e a condição conjunta de integração. Destacar no fluxo o item selecionado e acessar seus pré-requisitos. | Resolver um dos dois impedimentos não garante iniciar D. Separar dependência, disponibilidade de vaga e decisão do motor. |
| O que vale melhorar no próximo ciclo? | Ao fechar, oferecer síntese com ligação aos eventos relevantes e uma pergunta de retrospectiva derivada dos fatos. | Espera longa não comprova desperdício. Não avaliar pessoas, atribuir culpa ou prometer economia de tempo. |

**Prioridade visível e reproduzível.** Agrupar decisões humanas confirmadas, depois bloqueios com intervenção necessária, depois acompanhamento normal e encerradas. Em cada grupo ordenar por número de descendentes distintos pendentes, do maior para o menor, depois pela espera comprovada mais antiga e pelo alias. Valores desconhecidos vêm depois dos conhecidos. Sem pontuação opaca. Destacar problemas de atualização em um aviso separado. Se a classificação só cobrir as páginas lidas, indicar “entre as demandas verificadas”. Manter a linha em foco estável até atualizar a lista. Busca, filtro e retorno respeitam a identidade do host.

**Poucos avisos, com desfecho.** Consolidar repetições pela mesma edição, atividade, tentativa e motivo. Uma atualização de duração não gera outro aviso. Fechar um impedimento exige evidência do evento correspondente. Se desaparecer da leitura, indicar estado desconhecido. Uma nova tentativa pode abrir um incidente próprio. O destaque visual é interno ao Monitor, sem envio de notificações externas, monitoramento residente ou novas mensagens a agentes.

## 2. Arquitetura proposta

A base de leitura é a revisão **bb3ff69** de `origin/main`, versão 0.13.0. A árvore local tem mudanças em andamento. Antes do desenvolvimento, comparar novamente com a revisão de integração. As localizações abaixo são da base analisada. O levantamento e a crítica independente identificaram que o detalhe textual do Progress é abreviado, pode estar em outra pasta e não contém o grafo. Um HTML publicado serve à demonstração, mas não resolve a leitura contínua autorizada em dispositivos diferentes. Recomendo plugin próprio no mesmo repositório.

```text
Fábrica · máquina que executa a demanda
  checkpoint confirmado + plano congelado + cadeia de transições
                 │ leitura validada pelo núcleo
                 ├── CLI e relatório existentes ── Progress permanece independente
                 └── projeção do Monitor na distribuição instalada
                             │ objetos públicos validados
                     plugin no host do Paseo
                     consulta inicial / assinatura / histórico paginado
                             │ conexão existente do Paseo
                ┌────────────┴─────────────┐
              desktop                 iOS e Android
             painel amplo           tela compacta adaptável
```

### Fronteiras e consumidores

| Fonte verificada em bb3ff69 | Decisão de implementação e compatibilidade |
|---|---|
| `core/store.mjs` · `openRun`, `verifyChain`, `transitions` | Reutilizar a leitura de gerações confirmadas. Para replay acrescentar um leitor interno de quadros reduzidos durante passagem validada. Transições isoladas não descrevem todos os estados. Não alterar arquivos de checkpoint nem resultados do leitor atual. |
| `core/factory-wave.mjs` · `reportView` e sua função interna `describe` | Usar o recibo e a visão do corte, inclusive após nova entrega no alvo. A inspeção da árvore atual feita por `view` tem outra finalidade. Não disparar avanço, recuperação ou coleta. |
| `core/factory-scheduler.mjs` · `active`, `selectWave` | Ler ocupação, ondas reais, conflitos comprovados e grafo. Reserva incerta pode ocupar vaga. Não rodar um agendador paralelo nem prometer quantidade futura de ondas. |
| `core/progress-projection.mjs` · `confirmedSummary`, `progressEdition`, `factoryProjection` | Compartilhar regras puras de aliases, estados e próxima ação. Criar saída estruturada independente do texto curto. Preservar formato de eventos, vínculo, guardas e limites do Progress. |
| `core/factory-report.mjs` · `factoryReport`, `estimateRemaining` | Reusar métricas e elegibilidade. Aplicar lista positiva de campos antes de sair do host. Preservar `report`, `--f9` e balanço. |
| `core/factory-run.mjs`, `core/factory-cli.mjs`, `adapters/progress.mjs` | Referências para leitura de ciclos, edição, bloqueio e corte. A observação não chama o caminho de publicação. Nenhuma mudança de decisão, saída, tempo limite ou efeito da CLI por causa do painel. |
| `install.mjs`, `package.json`, manifestos de distribuição e testes de pacote | Distribuir `plugins/fabrica-monitor/` com a mesma versão. Conferir que os arquivos necessários estão no pacote limpo e que o plugin carrega apenas o núcleo empacotado correspondente. |

**Divisão mínima.** Um módulo interno proposto em `core/` prepara a visão pública, sem React ou Paseo. No plugin, `index.server.ts` resolve contexto, controla assinatura e chama o leitor da distribuição. `shared/` define os esquemas aceitos por ambos os lados. `index.client.tsx` registra contribuições e `client/` contém a interface React Native. Usar os componentes do host, sem DOM, CSS, WebView, servidor HTTP, banco, fila persistente ou biblioteca de grafos no produto. Desenhar linhas e conectores ortogonais com primitivas nativas e texto equivalente para relações. O HTML anexo é um instrumento de avaliação visual.

**Ambiente de execução e testes.** O servidor é o subprocesso de plugin que o próprio Paseo gerencia, sem processo autônomo, porta ou serviço nosso. Liberar os observadores, timers, contexto e referências ao cancelar a assinatura, mudar de alvo ou perder o último ouvinte. A raiz do plugin contém os manifestos e as entradas oficiais. Código adicional somente em `server/` (incluindo o leitor gerado), `shared/` e `client/`.

No desenvolvimento, fixar no pacote do plugin TypeScript para `tsc --noEmit`, `@getpaseo/plugin` para contratos, React, React Native e tipos compatíveis para TSX e Zod para validação de fronteira. Não acrescentar dependências de produção ao núcleo. O Paseo compila as entradas e provê os módulos permitidos no cliente. Para dependências do servidor não disponíveis em tempo de execução, usar o empacotador da construção, fixado somente como ferramenta de desenvolvimento se necessário. Testar a projeção pura em `node --test` com arquivos `.test.mjs` do roteiro existente e os esquemas e seletores puros em Vitest, com dependências de desenvolvimento do plugin instaladas pelo lock. Incluir ambos na verificação da distribuição. Validar a UI nativa no plugin carregado com C19–C24 e C30. Não importar React Native nos testes Node nem usar o navegador como prova do cliente nativo.

**Pacote e instalação.** O instalador distribui o Monitor junto da Fábrica. A ativação é opcional e explícita por host. O instalador preserva as opções individuais dos demais plugins. Ligar a chave global pode iniciar outros plugins e exige consentimento específico.

1. Construir a pasta versionada `plugins/fabrica-monitor/` com `paseo-plugin.json`, `package.json`, lock de construção, entradas cliente e servidor e o leitor ESM com seu fechamento de imports locais, gerado dos mesmos fontes do núcleo. Nenhum import do leitor aponta fora da pasta. Incluir individualmente os arquivos regulares de `plugins/fabrica-monitor/` em `package.json#files` da Fábrica. `core/package.mjs` continua recusando `node_modules`, atalhos e caminhos inválidos. Comparar leitor original e empacotado em fixtures idênticas.
2. Usar os pontos de importação públicos do SDK. O leitor usa Node e os módulos da Fábrica. Para o servidor, incluir no artefato gerado as dependências de execução que o host não fornece, sem incorporar o SDK do host nem distribuir `node_modules`. Comprovar resolução sem downloads no primeiro uso e sem herdar dependências da raiz. Se não for possível, revisar o empacotamento antes de liberar.
3. A prova inicial fixa as versões mínimas de CLI, host e clientes e testa o pacote fora da árvore de desenvolvimento. O instalador consulta capacidades reais e distingue disponibilidade do host de compatibilidade dos clientes. A primeira abertura do painel valida a comunicação com cada cliente. O Monitor nunca será exigido para iniciar o Paseo.

### Instalação e ativação assistidas pelo instalador da Fábrica

**Resultado esperado.** Na instalação interativa normal, a pessoa confirma o Monitor no host local e o próprio `install.mjs` conclui o processo. Não precisa instalar um segundo pacote, editar arquivos, executar comandos do Paseo ou repetir o procedimento em cada projeto. O celular usa o host já conectado. O fluxo é proposto para a mesma entrega do Monitor, sem alteração do Paseo.

**Exemplo do assistente, com nomes fictícios**

```text
Fábrica · Monitor no Paseo deste computador
Instalar e ativar o Monitor para os projetos acessíveis neste host?
O plugin executa código local da distribuição da Fábrica.
[Instalar e ativar]  [Continuar só com a Fábrica]

O suporte a plugins está desligado.
Ligar agora também pode iniciar 2 outros plugins habilitados.
• Calendário
• Relatórios
A chave continuará ligada mesmo se a instalação do Monitor falhar.
[Ligar plugins neste host e continuar]  [Manter desligado]
```

O segundo aviso só aparece se for necessário mudar o estado global. Exibir a contagem e todos os nomes ou IDs públicos relevantes, inclusive quando o número for zero. Na ausência de resposta, a escolha segura é não habilitar. A confirmação para o Monitor não substitui a autorização global.

| Situação | Comportamento do instalador |
|---|---|
| Instalação limpa com terminal interativo | Usar a entrada existente `node install.mjs --dest <diretório>`. Apresentar a opção durante a mesma execução. Oferecer o Monitor só depois de validar a origem e o destino. Se o instalador principal falhar, não tocar no Paseo. |
| Suporte global já ligado | Com adesão, instalar e habilitar somente o Monitor. Não mudar a chave nem recarregar a configuração global. |
| Suporte desligado ou não definido | Comprovar valor efetivo, inventário e host. Se o valor ausente tiver padrão conhecido de desligado, tratá-lo como desligado. Pedir o segundo consentimento. Somente após confirmação válida, ligar pela interface oficial local e verificar. |
| Recusa, cancelamento antes da mudança ou entrada não interativa | Concluir a instalação da Fábrica sem nova ativação. Sem pergunta bloqueante em automação, sem interpretar silêncio, opção genérica ou configuração anterior como permissão para ligar a chave global. Reabrir o assistente por reinstalação idempotente. |
| Atualização de Monitor já ativo e gerenciado | Preservar adesão e atualizar na instalação interativa com autorização da nova origem ou versão. Sem autorização de atualização, manter a versão ativa anterior, apontar a diferença e não alegar que o Monitor foi atualizado. |
| Desativado anteriormente pelo usuário | Respeitar a escolha ao atualizar ou reinstalar. Só reativar após opção explícita de reativação. Se o suporte global estiver desligado, também exigir o segundo consentimento. |
| Host ausente, remoto, inacessível, configuração ambígua, ID ocupado por outra origem ou versão incompatível | Explicar o impedimento, concluir a parte independente da Fábrica e não instalar em outro host. A instalação se faz no computador que hospeda a demanda. Não iniciar daemon, elevar privilégios, editar configurações à mão nem alterar um plugin de terceiros. |

#### Sequência verificável

1. **Detectar.** Localizar a CLI e conferir versão, estado e identidade do daemon local com `paseo --version` e `paseo status --json`. Fixar o mesmo destino local para todas as chamadas, inclusive `--home` quando aplicável. Não combinar destino remoto e configuração local. Executar binário e argumentos separados, com limite de tempo. Instalação e manutenção usam a autoridade já disponível ao responsável. A leitura cotidiana do Monitor continua usando apenas o acesso normal ao workspace.
2. **Inspecionar.** Consultar `paseo daemon config get pluginsEnabled` e `paseo plugin ls --json`. Conferir identidade, origem, estado individual, itens obrigatórios e demais registros que podem iniciar. O estado global desligado não prova que o Monitor foi individualmente desativado. Considerar elegíveis os outros plugins cuja opção individual não seja explicitamente falsa. Se o inventário for incompleto ou a versão não permitir essa distinção, não mudar a chave. Restringir a consulta à informação necessária, sem incluir credenciais, caminhos privados ou configuração integral no relatório.
3. **Confirmar antes do efeito.** Vincular a decisão à instalação, ao host, à revisão do pacote e ao conjunto de plugins mostrado. Revalidar imediatamente antes da mudança. Se mudar o host, interromper a operação do Monitor. Se mudar a lista, a origem ou o estado, reapresentar o impacto e renovar o consentimento cabível. Não persistir autorização global para outra execução. A CLI não garante transação entre leitura e escrita. Verificar novamente depois de cada efeito e informar divergências.
4. **Habilitar o suporte quando autorizado.** Usar `paseo daemon config set pluginsEnabled true` com valor booleano no mesmo host local. A interface documentada pode recarregar a configuração ao salvar. Confirmar o resultado antes de considerar `paseo reload --json`, reservado ao caso em que a versão exige recarga explícita. Não repetir uma operação de resultado incerto sem reconciliar o estado. Não reiniciar o daemon. Falha, recusa de permissão ou estado inconclusivo impedem avançar no Monitor. Não alterar opções individuais de outros plugins.
5. **Registrar e ativar.** Depois da instalação e conferência dos arquivos da Fábrica, preparar a cópia do plugin em caminho estável por revisão dentro da área gerenciada da instalação. Verificar a cópia contra o pacote íntegro antes de confiar no código. Executar `paseo plugin install <pasta-local> --json` para a origem nova e consultar o registro. Usar `paseo plugin enable <id> --json` se ainda for necessário e autorizado. Não marcar como obrigatório. Em origem idêntica e saudável, nenhuma nova escrita. Usar `paseo plugin reload <id> --json` só quando cabível para a mesma origem. Uma troca de caminho exige substituir o registro próprio pelos comandos de ciclo de vida e reter a versão anterior para eventual retorno.
6. **Verificar.** Consultar o ID exato em `paseo plugin ls <id> --json` até confirmar a origem esperada, habilitação e estado `running`, com prazo limitado. Conferir versão e conteúdo no manifesto e arquivos verificados quando a listagem não informar a versão. No carregamento, o servidor do Monitor verifica o leitor com uma entrada de teste local, valida o contrato e registra os manipuladores. Falha de inicialização impede declarar êxito. O instalador confirma comunicação com o host e carregamento do plugin. Na primeira abertura, o cliente realiza consulta de leitura e confere versão do contrato, inclusive quando não houver demandas. Só essa resposta prova comunicação ponta a ponta. Nenhum agente ou demanda precisa ser criado.
7. **Informar.** Exibir no próprio assistente o resultado separado para Fábrica, host, chave global, Monitor, versão e comunicação. Se o cliente ainda não abriu, usar “Verificação do painel na primeira abertura”. Só indicar “Ativo e verificado no cliente” com essa evidência. Explicar em uma frase o próximo passo em caso de falha. Não afirmar disponibilidade em todos os dispositivos sem validá-los.

**Exemplo após instalação bem-sucedida**

```text
Fábrica                         Instalada
Paseo                          Host local conectado
Suporte a plugins              Habilitado com sua autorização
Monitor                        Instalado e ativo · versão do pacote conferida
Comunicação com o host         Confirmada
Painel                         Verificação na primeira abertura
Acesso                         Abra Fábrica no projeto desejado
```

#### Compatibilidade, falhas e reversão

- **Contrato existente.** Em `bb3ff69`, `install.mjs` só aceita destino, conferência ou reversão. Preservar argumentos, JSON único em stdout, significado de `ok` e códigos de saída da instalação de arquivos. Perguntas e relatório humano ficam em stderr no terminal interativo. A etapa opcional informa separadamente “ativo”, “mantido”, “não solicitado”, “pendente” ou “falhou”. Não converter sucesso dos arquivos em confirmação do plugin. `--check` continua estritamente local e sem efeitos. Em automação sem interação, conservar a saída anterior e não realizar alterações no host.
- **Isolar as versões.** O instalador atual pode substituir arquivos no mesmo destino e `--rollback` retorna ao original, não necessariamente à versão imediatamente anterior. Registrar no Paseo apenas a cópia verificada por revisão, fora dos arquivos que uma atualização comum sobrescreve, por exemplo em `.factory-install/monitor/<revisão>/`. Reutilizar as validações de caminhos e transações do instalador. Guardar na mesma área um recibo mínimo por host com revisão, origem própria, ID, estado anterior e etapa confirmada, sem tokens. O recibo não confere autoridade por si só. Não registrar o diretório de desenvolvimento, caminhos sujeitos a redirecionamento ou o diretório do projeto observado.
- **Falha parcial.** Reconciliar no mesmo host uma operação interrompida ou com timeout antes de tentar de novo. Se uma troca falhar, remover somente o registro novo de propriedade comprovada, restaurar a cópia anterior verificada e conferir seu estado. Se a origem divergir ou não for possível confirmar o resultado, parar a integração, preservar os arquivos necessários e orientar recuperação. O motor permanece utilizável. Nunca prometer reversão automática de efeitos de outros plugins.
- **Chave global.** A decisão de habilitar o suporte global permanece independente do resultado do Monitor. Não desligá-lo automaticamente em falha, desativação ou reversão, pois isso interromperia outros plugins. Informar a mudança efetiva e a opção oficial de revisão em Configurações → Plugins. Em caso de cancelamento após mudança, informar o que já aconteceu.
- **Reversão de arquivos.** `--rollback` mantém o contrato do instalador e não muda o host silenciosamente. Antes de uma reversão interativa, oferecer desfazer a integração gerenciada em separado. Só com confirmação e identidade verificadas, restaurar o registro anterior próprio ou remover o Monitor novo. Sem confirmação, manter as cópias referenciadas e avisar que a integração permanece. A reversão não interativa preserva registros e cópias. Não apagar cópia em uso, de origem incerta ou necessária à recuperação.
- **Documentação da entrega.** Atualizar `docs/installation.md`, o guia de uso, o contrato e a ajuda do instalador na implementação. Comprovar em C18 e C31–C34, antes da liberação conjunta.

### Identidade, acesso e limites de dados

1. Declarar explicitamente a permissão de leitura `workspace.read` em RPCs e assinaturas. O padrão omitido pode exigir `daemon.manage`. Resolver host e workspace com `context.paseo` no escopo de quem fez a chamada. Revalidar acesso antes de ler e antes de emitir, inclusive em consultas locais de arquivo, que por si só não verificam a conta do Paseo. Não usar `server.paseo`, credenciais do dono ou CLI para contornar a falta de acesso. A visão Todos os projetos lista projetos pelo nome já autorizado no Paseo. O servidor determina raiz e identidade física pelas interfaces disponíveis. Listar somente execuções confirmadas desse alvo autorizado. Não aceitar caminho, nome de arquivo, comando, título de ticket ou ID de execução externo como autorização.
2. Se a pasta do coordenador for distinta, o Monitor oferece abrir o workspace do alvo já acessível. Só permitir exibição cruzada com associação explícita validada no host e acesso atual aos dois lados. Na ausência dessa prova, orientar a abertura no alvo. Sem varrer pastas vizinhas. Binding do Progress não transfere autoridade ao plugin.
3. Identificar a demanda por referência opaca emitida no host para aquele contexto e edição. Exibir alias estável dentro da edição, hora de abertura, tipo e estado para distinguir homônimas. Troca de raiz, host, permissão ou edição invalida referências, seleção e cache. Nunca misturar dados entre demandas com o mesmo nome ou geração.
4. Liberar somente enums traduzidos, aliases, contagens, tempos, relações, papéis e provedor comprovado. Excluir mensagens, prompts, conteúdo de arquivos, caminhos, nomes privados, hashes, custos privados, credenciais, erros brutos e IDs internos de sessão. Não guardar observações em telemetria nem em estado persistido da aba.
5. “Abrir agente” exige gesto, sessão existente e correspondência atual entre host, workspace, edição, atribuição e tentativa. Resolver no momento do uso por referência opaca, validar novamente e usar navegação oficial com o identificador de roteamento efêmero do Paseo, fora do modelo visual e dos logs. Se indisponível, mostrar motivo e preservar detalhes. Não criar agente ou enviar mensagem.

### Navegação entre projetos sem seleção obrigatória

**Decisão de UX.** Duas entradas para a mesma tela. A aba contextual responde “onde está o trabalho deste projeto?”. A visão “Todos os projetos” responde “onde precisam de mim?”. Um seletor obrigatório repetiria a escolha feita no Paseo a cada abertura. Uma visão global obrigatória exigiria filtrar até mesmo quando há um único trabalho. Abrir apenas no projeto local prejudicaria quem coordena vários. Usar o contexto como padrão e manter a visão global a uma ação de distância resolve os três casos.

| Evento | Resposta do Monitor |
|---|---|
| Abrir Fábrica no projeto com uma demanda ativa | Entrar direto no ponto atual. Mostrar projeto e demanda no topo mesmo no celular. |
| Várias ativas | Resumo do projeto com cartões ou lista. Aplicar a mesma regra de prioridade e desempate da visão geral por grupo, impacto, espera e alias. Seleção explícita. |
| Nenhuma ativa | Exibir encerradas e acesso ao histórico. Se não houver nenhuma, mostrar estado vazio e “Todos os projetos”. Não criar arquivos para descobrir demandas. |
| Abrir “Todos os projetos” | Usar tela global do plugin com projetos e demandas do host acessível, busca, filtros, contagens e indicação de desatualização. Começar com o contexto atual visível. Se houver erro em um projeto, manter os demais. |
| Escolher outro projeto ou demanda | Abrir no contexto do destino pelo Paseo, sem fechar a origem. Preservar filtro e posição ao voltar. Se o host não permitir abrir o painel remoto diretamente, navegar ao workspace e oferecer o mesmo painel já contextualizado. |
| Nova execução, edição substituída ou troca externa de workspace | Nenhuma troca de demanda em andamento por recência. Sinalizar novidade. Ao mudar de contexto, desmontar observação anterior, limpar dados e validar o destino antes de pintar. |

**Descoberta.** Usar exclusivamente a listagem e consulta pelo SDK autorizado do chamador. Confirmar na prova inicial que há listagem, identidade e raiz suficientes. Se faltarem, sinalizar host incompatível e bloquear a aprovação multiprojeto. A CLI de `adapters/paseo.mjs` não comprova a permissão do cliente. Nunca chamar o método que pode criar workspace. Criar no núcleo um listador interno somente de leitura que reutiliza a validação dos diretórios com criação desativada. Não chamar `runsDirectory()` de `core/store.mjs`, que pode criar a pasta. Diretório ausente produz lista vazia. Verificar apenas o diretório conhecido de execuções nas raízes autorizadas, sob demanda, com concorrência limitada e sem seguir atalhos externos. Agrupar duplicatas pela identidade do alvo original, sem somar worktrees como demandas. Não juntar raízes distintas pelo nome. Alvos sem workspace acessível requerem abertura normal do projeto no Paseo. Sem prova de acesso, omitir até as contagens. Sem catálogo persistente. Na visão geral ler resumos por páginas de 20 projetos, até quatro leituras concorrentes, priorizar linhas visíveis e indicar resultados parciais. Não manter assinaturas de todas as demandas. O selo começa ausente, aparece com informação válida, expira após 15 s sem confirmação e não inicia observadores permanentes. Ao trocar de host na tela global, limpar resultados, filtros, referências, cursores e assinaturas antes de consultar o novo host. Uma tela sem host selecionado mostra o comando de escolha do Paseo.

### Contrato interno proposto e atualização

Operações abaixo são **propostas** entre o plugin e a distribuição. O desenvolvimento deve incorporar o contrato aprovado em `contracts/interface-contract.md` antes dos consumidores. Nenhuma nova API pública de rede.

| Operação | Entrada | Resultado e limites |
|---|---|---|
| Catálogo | Contexto validado, filtro enumerado, cursor opaco | Projetos e demandas autorizadas, aliases, situação, contagens e data de confirmação. Busca local por nomes visíveis. Cursor vinculado ao escopo. |
| Acompanhar | Referência de projeto e demanda | Primeiro quadro integral e depois novo quadro coerente a cada mudança. Envelope com versão, referência de edição, geração, instante de confirmação, corte dos fatos e cobertura. |
| Detalhar / histórico | Edição, geração de corte, referência da atividade, cursor e filtros | Relações, tentativas e página de até 50 eventos ou quadros reduzidos em ordem. Ir para evento por geração e posição. Cursores de outro escopo são recusados. |
| Navegar | Gesto e referência da tentativa atual | O servidor revalida e retorna ao cliente somente o destino efêmero. O cliente confirma o host e chama a navegação oficial disponível, como `navigation.openAgent`, e descarta o destino sem registro. Sem vínculo ou API, explicar a indisponibilidade. |

**Quadro.** Contexto, situação, fase, próxima ação e responsável, contagens de ocupação, capacidade, saldo e integradas, grafo com chaves locais, fase e dependências de cada item, onda e tentativas observadas, estados e papéis, instante inicial e final se provados, qualidade do tempo, incidentes, estimativa elegível. Campos obrigatórios validados nas duas pontas. Valor desconhecido é nulo com justificativa, campo inaplicável é omitido. Enum novo recebe “Estado não reconhecido”, sem inferir êxito. Versão estrutural incompatível impede a leitura. Texto de apresentação vem de catálogo controlado. Não enviar o JSON bruto de `report` ou `status`.

1. Registrar `addWorkspacePanel`, `addScreen` para visão global, atalho `addHeaderButton`, item de comando e `addWorkspaceRowBadgeItem`. Usar `useSubscription` para o painel ativo e RPC para consultas pontuais. Verificar no pacote instalado suporte conjunto de app e host. A CLI local observada é 0.22.4, o que não comprova a versão dos clientes móveis.
2. Assinar antes de montar a primeira visão. Observar mudanças do diretório de gerações apenas durante uso. Tratar aviso como sinal para reler, agrupar rajadas de 100 ms, ignorar temporários, confirmar ponta e edição após a projeção. Fazer reconciliação leve de versão a cada 5 s para cobrir avisos perdidos. Sem suporte a assinatura, consultar via RPC enquanto visível a cada 2 s, sem sobreposição. Compartilhar apenas o observador físico entre escopos equivalentes autorizados. Cada emissão usa o contexto vivo do seu assinante. Revalidar o acesso mesmo sem mudança, sinalizar confirmação leve para manter a atualidade e cancelar após o último ouvinte.
3. Aplicar geração crescente dentro da edição. Descartar duplicatas, respostas antigas e mensagens de uma assinatura substituída. Em salto, reler o último quadro completo e buscar eventos ausentes para histórico. Sob escrita concorrente, descartar composição mista e tentar novamente com espera limitada. Evitar validação integral a cada batida sem mudança.
4. Indicar separadamente “Última mudança” e “Conferido há…”. Sessão longa sem mudança não é falha. Queda de conexão retira “Ao vivo” imediatamente. Após 15 s sem confirmação de leitura, sinalizar defasagem, congelar contadores e ocultar estimativa. Manter último quadro identificado só enquanto o contexto seguir autorizado. Negação ou troca de identidade limpa dados imediatamente. Ao retornar do segundo plano, reconectar, validar acesso e recarregar a ponta antes do selo ao vivo. Sem reenvio de comandos.
5. Em replay, fixar edição e corte. Produzir quadros públicos por uma passagem ordenada e validada da cadeia, incluindo gerações já presentes no cache do leitor. Não devolver nada até conferir integridade e identidade. Guardar apenas páginas reduzidas em memória, com limite. Invalidar cursor se o prefixo mudar. Novidades ao vivo incrementam aviso separado. Uma recusa operacional que não gravou transição pode não aparecer. Identificar a próxima ação como a do corte confirmado, sem afirmar que ainda é autorizada.

### Como produzir as melhorias sem outro serviço

Usar as mesmas operações de catálogo, detalhe e histórico. O catálogo recebe a classificação e o resumo de impacto da geração lida. A interface deriva filtros e contagens somente de linhas autorizadas. Abrir uma pendência revalida a edição e a tentativa. Se já mudou, mostrar o desfecho confirmado ou avisar que o vínculo expirou. Não transformar o texto do Progress em fonte de dados.

- **Mudanças.** Em memória do cliente, por host, alvo, edição e demanda, guardar apenas a geração da última consulta reconhecida. Ao retornar à demanda após sair ou suspender a tela, usar a última geração atual efetivamente apresentada em primeiro plano. Enquanto a tela permanece aberta, a referência fica estável até “Marcar como visto”. Abrir histórico, receber um quadro em segundo plano ou visitar a visão global não consome novidades. Sem sincronização implícita de leitura entre aparelhos. Em uma primeira visita, identificar o intervalo como histórico recente e permitir escolher um corte anterior.
- **Reconciliação.** Ler os fatos confirmados no intervalo aberto à esquerda e fechado à direita, em ordem de geração e posição. Comparar somente o primeiro e o último estado perderia uma falha aberta e resolvida no intervalo. Agrupar duplicatas por identidade do fato. Se houver lacuna, exibir “Histórico parcial”, sem afirmar ausência de mudança ou avançar a referência automaticamente. Descartar marcadores na perda de acesso ou troca de edição.
- **Impacto.** Indexar as dependências diretas e inversas do grafo uma vez por edição. Para a atividade consultada, percorrer apenas o ramo alcançável com conjunto de visitados, incluindo passagens por itens concluídos quando necessário. Contar apenas descendentes pendentes distintos. Usar estados atuais para destacar retenções comprovadas. Evitar reprocessar o grafo a cada batida do relógio. Se faltar dado no catálogo, mostrar impacto desconhecido até a consulta detalhada.
- **Fechamento.** Usar o recibo, os pares de retrabalho e os intervalos derivados da cadeia pelo procedimento abaixo. Excluir intervalos abertos da maior espera fechada. Havendo lacunas, qualificar a medida como “maior espera observada”. Usar perguntas predefinidas, por exemplo “O que manteve D em espera nesse intervalo?”. Não criar retrospectiva ou issue automaticamente.

### O que os tempos medem

O relatório de `bb3ff69` agrega durações. Os fatos `wait` e `resume` não têm fatia. Manter dois grupos distintos e identificados no Gantt, na comparação e no balanço.

- **Pausas globais.** Parear fatos confirmados por `waitId` e tipo humano ou operacional, excluindo fatos refutados. Respeitar o corte. Não repartir esses tempos entre atividades. Confrontar os agregados com o relatório e sua cobertura.
- **Dependências por fatia.** Na leitura validada dos quadros, identificar passagens para espera com predecessores ainda não integrados e a primeira geração em que a condição deixa de valer. Usar o instante dos marcos confirmados. Se a fatia já começou em espera, a janela só começa no primeiro marco confiável e é parcial quando o início não foi observado. Uma nova invalidação abre outro intervalo. Não confundir elegibilidade com início do trabalho.
- **Exemplo do HTML.** Os 15 min de D são o trecho observado da barreira da onda 2, desde a seleção de B e C às 14h09 até sua integração às 14h24. D já dependia dessas fatias antes da onda. Rotular como observação parcial da onda, sem extrapolar para o ciclo integral ou para o tempo humano. Para a análise da onda, recortar cada intervalo observado à janela da onda e identificar ambas as bordas truncadas. Comparar trechos somente sob a mesma janela e abrangência. Nunca somar grupos sobrepostos.
- **Limites.** Intervalos sem fim comprovado ficam abertos até o corte, sem ganhar término fictício. Ausência de cadeia íntegra, relógio regressivo ou fato retirado impede atribuir duração precisa. Indicar lacuna e omitir ranking quando não houver fechamentos comparáveis. O detalhe das tentativas separa reserva, início observado e coleta. Nenhuma gravação adicional.

## 3. Semântica da execução

| Ponto do fluxo | Representação e regra |
|---|---|
| Abertura e preparação | Mostrar alinhamento, pendências de requisito, rascunho, requisitos e arquitetura se previstos. Decisão pendente explicita papel e consequência. Uma rota reduzida não ganha fases fictícias. |
| Implementação | Agrupar ondas reais. Cada fatia mostra testes RED, aceite independente, implementação GREEN e prova até integração. Arestas vêm de `dependsOn`. Mostrar espera por vaga ou recurso apenas se comprovada. |
| Integração | Mostrar junção e aplicação de lote quando registrada, seguida de eventual nova onda. Não presumir que uma fase transitória sempre gera checkpoint próprio. |
| Revisão | Representar em paralelo os pareceres técnico e de requisitos. Cada um tem estado e tentativa próprios. Uma correção liga a descoberta à reentrada e às dependentes invalidadas. |
| Validação, promoção e fechamento | Detalhar controles quando a fonte permite. Validação aprovada ainda exige promoção explícita. Só o recibo confirmado identifica entrega local. Término adverso é distinguido. Ship e retrospectiva aparecem como atividades relacionadas separadas somente com registros correlacionados, ou “Sem registro vinculado”. |
| Legado | Só aplicar `progressEdition` ao estado interno `routing.version = 3` e `routing.rule = 2`, distinto da versão do plano de entrada. Para os demais, usar o leitor compatível e referência efêmera da leitura, descartada ao atualizar. Mostrar resumo datado, sem reutilizar seleção, assinar mudanças, comparar edições ou navegar ao agente sem prova. Não migrar nem inventar ondas, duração ou replay. Mesma regra em qualquer projeto. |

**Estado composto.** O destaque inclui todas as tentativas ativas válidas, decisões e bloqueios locais. Sem atividade, focar a próxima ação do motor ou o desfecho. Separar ação global de impedimento local. `intent` é reserva, `unknown` é reconciliação, `active` é execução confirmada, `completed` ainda pode exigir conferência. Ausência comprovada, falha, prova inválida, refutação e correção recebem textos próprios. A conclusão de uma tentativa não garante a da fatia. Integração invalidada pode reduzir a contagem. Exibir “1 de 4 fatias integradas”, com denominador do grafo. Saldo é limite menos tentativas registradas. Não somar tempos simultâneos como duração da demanda.

**Custo da estimativa.** Priorizar o quadro de estado. Calcular a estimativa apenas ao abrir uma demanda elegível, fora da listagem e do replay. Em memória, reutilizar o resultado para a mesma edição, marco, escopo e conjunto de ciclos válidos. Invalidar ao trocar de marco ou mudar o histórico elegível. Se não puder comprovar validade, omitir até recalcular. Nenhuma revarredura de ciclos a cada batida.

**Análise.** Comparar por atividade planejada e tentativa efetiva. Planejado significa ordem parcial, dependências e limites congelados. Mostrar datas ou desvios de prazo somente com baseline temporal comprovada. Contar impacto por descendentes distintos ainda pendentes, sem atribuir causalidade exclusiva a uma de várias dependências. Ordenar esperas fechadas comprovadas por duração e abertas por tempo observado em grupos separados. Retrabalho usa pares e motivos do relatório. Repetição sem causa comprovada permanece desconhecida. A estimativa existente mede o intervalo observado desde a primeira chegada ao mesmo marco de fase e número de integradas até o fim, com ao menos cinco ciclos reais comparáveis aceitos por `estimateRemaining`. Mostrar mediana, mínimo, máximo e amostra somente na visão atual elegível. Sem previsão pontual ou contagem regressiva.

## 4. Projeto da experiência visual

**Hierarquia.** Primeira linha com projeto, demanda, acesso geral e estado da conexão. Abaixo, resumo legível com fase, onda, responsáveis, atenção e próxima ação. Depois, trilha completa de fases e três visões persistentes, Processo, Agentes e Tempo. Comparação dentro de Processo e reprodução em Tempo. Cada tarefa abre detalhe com navegação de volta. Nenhuma ação de intervenção. Usar rótulos como “Aguarda aceite dos testes” antes de códigos técnicos. Mostrar a causa de um estado em até uma ação.

| Espaço útil do painel | Composição definida pelo conteúdo |
|---|---|
| Amplo, a partir de 1100 unidades | Trilha horizontal, fluxo por colunas de dependência e inspetor lateral de cerca de 320. Gantt alinhado à lista. Manter o ponto selecionado e a visão geral simultâneos. |
| Intermediário, 700–1099 | Trilha compacta, fluxo em largura útil, detalhe sobreposto ou abaixo. Ao abrir detalhe, preservar contexto e devolver foco à origem. |
| Compacto, abaixo de 700 ou conteúdo ampliado | Fase atual e resumo acima da dobra. Linha vertical agrupada por onda com ramos paralelos irmãos e junções escritas. Detalhe em tela cheia com Voltar. Tempo prioriza lista com barras relativas. Comparação empilha plano e realizado por item. Sem depender de zoom ou rolagem horizontal. |

Medir painel real com `onLayout`, `layout.compact` e escala de fonte. A largura física do dispositivo não decide sozinha. Respeitar áreas seguras, barras do sistema, teclado virtual e gesto de voltar. Em paisagem curta reduzir cabeçalhos e liberar rolagem. No retorno ao retrato, preservar item, filtros, tempo e foco. Ao receber atualizações, não roubar foco nem mover a área lida. Mostrar “Voltar ao agora” e contagens mesmo com filtros ativos. Em fluxos grandes, agrupar concluídas com expansão acessível, manter pontos críticos visíveis e virtualizar listas. Oferecer busca e navegação textual por dependência para evitar emaranhados.

**Sistema visual.** Usar tokens de tema e espaçamento do Paseo com ritmo de 4/8, tipografia do sistema, números tabulares, títulos de 20–24, corpo de 15–16 e metadados de 13–14 unidades escaláveis. Fundo neutro, superfícies discretas, uma cor de destaque e conectores com contraste. Azul com marcador de atividade, verde com visto, âmbar com relógio para decisão, laranja com barreira para bloqueio, vermelho com alerta para falha, violeta com retorno para correção, neutro com círculo para espera e interrogação para incerteza. Validar cada tema. Texto e ícone sempre acompanham cor. Animação breve de transição, sem piscar, sem movimento contínuo obrigatório e desativada com redução de movimento.

**Acessibilidade e eficiência.** Meta WCAG 2.2 AA aplicável e equivalência nativa. Contraste mínimo de 4,5 para 1 em texto comum, 3 para 1 em texto grande e elementos essenciais. Alvos com pelo menos 48 unidades de toque e separação, alternativa a arrastar e ao passar o mouse. Foco visível e desobstruído, Tab entre conjuntos, setas entre abas, Enter ou Espaço para ativar, Esc ou Voltar para fechar. Leitor anuncia posição, relações e estado, agrupa mudanças relevantes sem vocalizar relógios. Com texto a 200% e largura de 320, manter ordem e funções sem cortar conteúdo. Controle de pausa de atualização visual com retorno ao quadro mais recente, independente da execução. Em vazio, falha, dados parciais ou incompatibilidade, informar consequência e oferecer saída útil.

### Como saber se o Monitor agregou valor

Comparar o mesmo conjunto de tarefas de supervisão com o acompanhamento atual pelo Paseo e com o Monitor. Alternar a ordem por participante e usar demandas equivalentes, com nomes e fatos diferentes. Contabilizar manualmente apenas tempos, acertos e pedidos de atualização em um ensaio consentido. Não ler conversas privadas nem instrumentar agentes.

| Medida | Meta proposta | Como interpretar |
|---|---|---|
| Encontrar fase, atividades e responsável | Até 10 s | Ver C22 em computador e celular separadamente. |
| Localizar o bloqueio de outro projeto | Até 20 s | Exigir projeto, impedimento e papel corretos. |
| Identificar mudança e efeito | Até 15 s | Distinguir falha resolvida de pendência atual. |
| Correspondência com o motor | 100% dos fatos exibidos no mesmo corte | Informação incompleta deve ser identificada. Ocultar uma pendência obrigatória também reprova. |
| Perguntas de andamento por tarefa de supervisão | Investigar redução de 70% | Meta de produto a validar no ensaio. Calcular 100 × (taxa de referência − taxa com Monitor) / taxa de referência. Sem base positiva o resultado é inconclusivo. |
| Esforço operacional do acompanhamento | Zero comandos de terminal, chamadas de modelo, mensagens e tentativas adicionais | Conferir a partir do plugin já instalado e do host conectado. Leituras locais e tráfego da interface têm custo e entram nos testes de desempenho. |

A hipótese de redução de perguntas não é resultado medido nem critério isolado de liberação. Uma queda acompanhada de erros de compreensão não é ganho. Analisar tempo e acerto junto com a quantidade de perguntas.

## 5. Construção e liberação conjunta

Risco alto e rota completa pela fronteira entre projetos, observação remota, dependência da versão de cliente e interpretação de checkpoints. Planejamento local. Nenhuma publicação nesta etapa.

| Ordem interna | Trabalho, responsável e dependência | Evidência necessária |
|---|---|---|
| 1 | Coordenação fixa base atual, inventário, consumidores, ameaças e vínculos. Arquitetura verifica o pacote, navegação, autorização e assinaturas em hosts e clientes reais. | Matriz de capacidades, prova de leitura sem efeitos e protótipo dos estados críticos nos dois tamanhos. |
| 2 | Autor de especificação consolida esquema e erros com fixtures do motor. Conferir `impact map` ou leitura direta dos consumidores. Fixar mínimos compatíveis por teste. | Contrato único, casos negativos e exemplo de cada estado. |
| 3 | Núcleo implementa projeção e histórico. Em paralelo, UI usa fixtures aprovadas e verifica seletores e comportamento adaptável no ambiente descrito. Um responsável por arquivo compartilhado. | Testes RED independentes, aceite, GREEN e conferência das projeções e interações. |
| 4 | Integrar catálogo, vínculo, consulta, assinatura, navegação e visões. Empacotar no instalador e documentar operação, limites e reversão. | Instalação limpa e atualização com projetos externos, celular e computador simultâneos. |
| 5 | Comparar delta com `impact compare` quando mapeado. Revisão independente técnica e de requisitos, acessibilidade e teste de uso. Corrigir achados e revalidar o conjunto. | Mesma revisão para pacote, documentação, contratos, controles da Fábrica e [matriz de aceite](monitor-aceite.md). |

**Regra de saída.** Todos os requisitos e casos aplicáveis aprovados no mesmo pacote, sem defeito crítico, vazamento, regressão funcional ou plataforma obrigatória pendente. A impossibilidade de demonstrar uma capacidade exige corrigir o desenho antes da liberação. Não transferir funções para uma segunda entrega. Reversão desativa o Monitor e restaura o pacote compatível sem tocar nas execuções.

### Referências para implementação

- [Referência da CLI do Paseo](https://paseo.sh/docs/reference/cli) e [ciclo de vida de plugins](https://paseo.sh/docs/reference/plugins.md) para consulta e alteração local da chave global, recarga, instalação e conferência. A ajuda da CLI 0.22.4 foi conferida sem alterar o host. A prova com alteração requer o ambiente de teste da entrega.

- [Permissões de acesso do Paseo](https://paseo.sh/docs/server/access-and-permissions) e [RPC e assinaturas](https://paseo.sh/docs/reference/plugins.md#subscriptions) para verificar o escopo do chamador e a compatibilidade no host.
- [API oficial de plugins do Paseo](https://paseo.sh/docs/reference/plugins.md) e [guia de plugins](https://paseo.sh/docs/plugins.md) para painéis, temas, limites nativos, navegação, assinaturas e instalação.
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/) e [padrão de abas do W3C](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) para contraste, foco, redimensionamento, ordem e navegação.
- [Heurísticas de usabilidade de Nielsen](https://www.nngroup.com/articles/ten-usability-heuristics/) para visibilidade do estado, reconhecimento, controle, consistência e recuperação.
- [CLI da Fábrica na base analisada](https://github.com/rronqui/Fabrica-Software-Paseo/blob/bb3ff69/docs/cli.md) e [contrato do Progress na mesma revisão](https://github.com/rronqui/Fabrica-Software-Paseo/blob/bb3ff69/contracts/interface-contract.md#progress-automatico) para distinguir fatos disponíveis e contratos propostos.
