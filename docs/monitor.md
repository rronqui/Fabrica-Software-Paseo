# Monitor da Fábrica no Paseo

[Início](../README.md) · [Instalação](installation.md) · [Paseo](paseo.md) · [Recuperação](recovery.md) · [Métricas](metrics.md)

O Monitor mostra a última posição confirmada de cada demanda acessível no host selecionado. Comece pelo cartão **Agora** para identificar a fase e quem precisa agir. Abra **Processo** para localizar a tarefa entre suas dependências ou **Tempo** para rever uma decisão.

## Primeira abertura

Use a distribuição conferida da Fábrica no computador que hospeda as demandas. A instalação é única por host. O Android usa o mesmo host já conectado no Paseo. Para o ensaio desta entrega, use o Android Emulator oficial. Não é preciso copiar o plugin para os projetos observados.

Na pasta da distribuição, escolha um diretório de destino existente, separado da origem. O exemplo usa a pasta vizinha `../fabrica-local` para instalar e conferir os arquivos.

```sh
node install.mjs --dest ../fabrica-local
node install.mjs --dest ../fabrica-local --check
```

1. Confira o host e a origem antes de autorizar a execução do código local do Monitor. Em terminal interativo, escolha se quer ativá-lo. Recusar mantém a instalação independente da Fábrica.
2. Se o suporte global estiver desligado, leia a lista dos outros plugins que poderão iniciar. Há uma decisão separada para ligar essa chave. Ela permanece ligada mesmo se a ativação do Monitor falhar. Se o inventário mudar, revise o novo aviso antes de decidir.
3. Confira separadamente arquivos, host, chave, versão e estado do Monitor. A conferência com `--check` verifica os arquivos locais. Em automação, a instalação não pergunta nem altera a integração no Paseo.
4. No Android, se o Monitor não aparecer, confira **Configurações > Plugins > Permitir neste dispositivo**. Leia o pedido e decida se quer permitir. Essa escolha cabe à pessoa que usa o dispositivo. Se recusar, a ativação no host pode continuar e o painel local permanece indisponível.
5. No projeto, abra **Fábrica** pela aba, pelo cabeçalho ou pelo comando. Uma resposta compatível do painel confirma a comunicação daquele cliente mesmo quando não há demandas. Repita no outro cliente. Um processo em execução, sozinho, não comprova essa leitura.

<a id="conferir-o-registro"></a>

## Conferir o registro da demanda

No computador, abra **Fábrica** no projeto original. No Android, use **Ações do projeto → Fábrica** nesse mesmo workspace. No início e ao terminar, confira o alias, a abertura e a geração atual contra o [registro da CLI](cli.md#registro-da-demanda). Em **Tempo**, volte ao agora antes de comparar. Pela RPC do projeto, a coordenação pode localizar o alvo com `monitor.catalog` e confirmar a mesma edição e geração com `monitor.read`. Uma resposta vazia confirma apenas a comunicação.

Acompanhe as atividades por geração. Nas etapas conduzidas por fora, confira a etapa, o papel de quem atuou e o resultado que a coordenação registrou. Uma espera ou falha pede atenção. O encerramento da coordenação leva a demanda às encerradas. As sessões de agentes, provas e promoções do motor conservam seus registros próprios.

Se o painel perder acesso ou não confirmar a geração, informe a perda de visibilidade. Consulte `track ALVO ID history` na CLI, mesmo offline. Ao recuperar a conexão, reconfirme o mesmo registro no projeto original, inclusive se o trabalho continuou em outra pasta.

## Onde precisam de atenção?

Projetos com históricos longos aparecem em lotes. Enquanto **Conferindo registros…** estiver visível, você já pode buscar ou abrir uma demanda da lista. O total e a ordem são atualizados a cada confirmação. Use **Carregar mais** quando houver outra página. Se restar apenas um aviso de leitura indisponível, escolha **Atualizar lista** para tentar de novo.

Com uma demanda ativa, o painel abre no ponto atual. Com várias, escolha uma. Sem ativas, consulte as encerradas ou abra **Todos os projetos**. Confira o host, o nome do projeto, o alias da demanda, a hora de abertura e se o trabalho é ensaio ou real.

Em **Todos os projetos**, escolha **Atenção**. Decisões vêm antes de bloqueios, seguidas de acompanhamento normal e encerradas quando voltar a **Todas**. Dentro de cada grupo, prevalecem maior impacto, espera comprovada mais antiga e alias. Valores desconhecidos ficam por último. A contagem considera uma vez cada demanda verificada. Um aviso de cobertura parcial indica que ainda há páginas ou leituras indisponíveis. A busca aceita nomes sem acento e papéis visíveis.

Exemplo fictício. Orla precisa de um revisor e Núcleo tem uma prova com falha. Procure `nucleo`, abra **Ver bloqueio** e confira a atividade B. Volte à fila para recuperar a busca e a posição. Se o coordenador estiver em outra pasta, abra o projeto do alvo já autorizado. Um vínculo do Progress não transfere permissão. Ao trocar de host, selecione novamente o projeto.

## Como ler o trabalho

A faixa **Agora** mostra fase, onda conhecida, frentes simultâneas, ação do último corte e papel responsável. Uma decisão local pode coexistir com outra atividade em execução. Uma recusa sem registro persistido pode ficar fora desse resumo. Use os fluxos habituais da [CLI](cli.md) e do Paseo para tomar decisões. Nenhum controle do Monitor aprova, retoma, promove ou despacha trabalho.

| Visão | Percurso e interpretação |
|---|---|
| Processo | Siga a trilha das fases e abra a atividade. Use **Fluxo completo** para ver os ramos, **Comparar** para confrontar plano e realizado. Sem datas planejadas não há atraso calculado. |
| Agentes | Acompanhe a mesma seleção. Uma reserva ocupa uma vaga e consome tentativa antes de haver agente confirmado. Reconciliação indica incerteza. Conclusão coletada ainda pode depender de prova e integração. |
| Tempo | Alterne entre Gantt e lista. Filtre por fase, agente, fatia ou incidente e ajuste a escala. Selecione um evento, avance ou retroceda, pause ou mude a velocidade. **Voltar ao agora** recupera a ponta confirmada. |

Em Atlas, A libera B e C. D precisa das duas. Abra D, percorra os predecessores e confira as provas. A aprovação de B sozinha não libera D. Quando B e C compartilham D, o impacto agregado conta D uma vez. Uma reabertura pode reduzir o número de integradas. No detalhe, confira papel, executor comprovado, tentativa, duração, motivo, evidência e próxima condição. **Abrir agente** só leva a uma sessão existente com vínculo atual. Se o vínculo expirou, os detalhes continuam disponíveis enquanto autorizados.

No replay, o painel carrega até 50 quadros de cada vez. Avance e volte dentro da página ou salte para outro evento. Se uma página tiver expirado, aguarde a nova conferência. Se a edição mudar ou a sequência deixar de coincidir, volte à lista e selecione a demanda novamente. O resumo de uma execução antiga mostra a geração realmente lida, mesmo acima de 1, sem navegação, reprodução ou comparação.

**Pausar a visualização** mantém o quadro em leitura e separa as novidades. O motor continua. Em **O que mudou**, abra tanto o início quanto a resolução de um impedimento. Volte ao resumo antes de **Marcar como visto**. A referência fica na memória deste cliente e desta edição. A primeira visita oferece histórico datado. Consultar a fila ou rever um corte antigo não consome novidades. Uma lacuna torna o histórico parcial.

Em **Balanço**, confira o desfecho, as decisões, as correções e uma pergunta para retrospectiva. Só um recibo confirmado indica entrega local. Um encerramento adverso conserva as provas sem indicar sucesso. A pergunta não cria issue, mensagem ou retrospectiva.

## Como interpretar os tempos

- Duas atividades simultâneas de dez minutos ocupam dez minutos da linha do tempo. Com cobertura válida, o esforço somado é de vinte minutos. Uma pausa global de três minutos fica em grupo próprio.
- Em **Balanço**, selecione a onda 2. D já esperava quando B e C foram selecionadas às 14h09. A integração das duas às 14h24 fecha a janela. Os quinze minutos medem apenas a dependência observada nessa onda. Abra os dois marcos para conferir o início recortado e a liberação. Se a espera continuar além da onda, o fim também aparece recortado. Nenhuma pausa humana é deduzida desse trecho. Esperas abertas e fechadas ficam separadas. Relógio regressivo ou marco ausente impede duração precisa.
- A estimativa aparece apenas no estado atual elegível, com pelo menos cinco ciclos reais comparáveis. Mostra mediana, mínimo, máximo e tamanho da amostra para o mesmo marco. Quatro ciclos, ensaio, replay, defasagem ou término não justificam previsão. O tempo transcorrido não indica percentual concluído.

## Conexão, acesso e retorno

**Última mudança** data o fato. **Conferido há** indica o tempo desde a verificação. Uma demanda longa pode continuar atual sem novos eventos. O selo depende de vínculo inequívoco e confirmação recente. Na queda, desaparece a indicação ao vivo. Após 15 segundos sem confirmação, os contadores ficam congelados e a previsão some. Ao retomar, aguarde nova leitura. Uma troca de edição ou perda de acesso elimina o contexto anterior.

| Situação | O que fazer |
|---|---|
| Lista vazia | Confirme o host e o workspace do alvo. Abrir o painel não inicia uma execução. |
| Leitura parcial ou formato antigo | Confira a data e a cobertura. Um resumo legado pode não admitir histórico, navegação ou comparação. A leitura não migra arquivos. |
| Acesso negado, versão incompatível ou falha de leitura | Reabra o alvo autorizado, confira versões e consulte o guia de recuperação. Não aumente privilégios nem tente corrigir checkpoints pelo painel. |
| Atualização pendente | Confira a origem e repita o instalador interativo para decidir a troca. A versão anterior pode continuar ativa. Uma desativação individual exige nova escolha para reativação. |
| Falha parcial ou registro divergente | Preserve as cópias referenciadas. Confira a opção do Monitor em Configurações → Plugins. Não desligue os demais plugins para recuperar o Monitor. |

Para reverter os arquivos ao estado original, use `node install.mjs --dest ../fabrica-local --rollback` na distribuição. A reversão da integração gerenciada requer decisão separada no terminal. Sem ela, o registro permanece. Só uma cópia anterior íntegra e de origem comprovada pode ser restaurada. Se houver dúvida de propriedade, a recuperação da integração fica pendente. A chave global continua independente.

## Experiência nativa e protocolo de aceite

No painel amplo, a partir de 1100 unidades úteis, espere trilha horizontal, colunas por dependência e inspetor de cerca de 320. De 700 a 1099, use detalhe sobreposto ou abaixo. Em largura menor ou texto ampliado, o resumo precede a linha vertical de ondas, com ramos e junções escritos, detalhe em tela cheia, comparação empilhada e lista com barras relativas. Ao girar, mantenha busca, seleção, foco e corte. Use Tab entre grupos, setas entre abas, Enter ou Espaço para ativar e Esc ou Voltar para retornar. Nenhuma relação deve depender só de cor, arraste ou ponteiro.

A matriz de referência é `docs/propostas/monitor-aceite.md`. O protocolo da implementação em `docs/monitor-ensaio.md` deve registrar C01–C34 na mesma revisão e identificar falha, correção e repetição. Usar projetos fictícios externos, comparar cada captura com uma leitura independente do mesmo corte e preservar somente observações anonimizadas. Computador Windows e Android no emulador oficial são as duas classes desta entrega. iOS está fora do escopo. Registrar versão do cliente, host, CLI, hardware, imagem Android, API, configuração do emulador, volume e rede. Não extrapolar medidas para telefone físico.

| Casos | Meta de observação |
|---|---|
| C19–C21 | Testar 320, 360, 390, 430, 699, 700, 768, 1024, 1099, 1100 e 1440 unidades, retrato e paisagem, tablet, janela dividida, teclado, mouse, toque, NVDA e TalkBack. Temas claro e escuro, movimento reduzido, fonte a 200%, foco visível, alvos ≥48 e contraste ≥4,5 para 1 em texto comum e ≥3 para 1 em texto grande ou elemento essencial. |
| C22 e C30 | Testes técnicos por plataforma. Conferir fase, frentes e ação em até 10 s, bloqueio externo em até 20 s e mudança, pendência e dependência em até 15 s. Distinguir reserva de atividade, histórico do atual e falha resolvida da aberta. |
| C23 | Com ida e volta ≤100 ms, 30 aberturas e 100 mudanças isoladas em 30 fatias e 300 gerações. p95 ≤2 s para abrir ou refletir por assinatura e ≤4 s por consulta periódica. Recuperar aviso perdido em até 7 s e reconexão em até 5 s após aceitação da sessão. |
| C24 | Usar 20 projetos e 500 eventos válidos paginados. Documentar maior caso individual se precisar distribuir. Em 30 interações locais, p95 ≤200 ms. Verificar limite de quatro leitores, ausência de varredura completa por quadro e limpeza em até 5 s. |
| C31–C34 | Reservar o ensaio real para host de teste autorizado. C31 e C34 exigem evidência do percurso real e da primeira consulta de cada cliente. O simulador de comandos cobre recusas, falhas e concorrência. |

Medir do gesto até a presença do último dado esperado no cliente. Registrar por plataforma a revisão, o corte, os passos, o tempo, o esperado, o observado e a repetição após qualquer ajuste. Série sem referência independente ou sem fim observável tem resultado inconclusivo. Usar a mediana apenas para resumir tempos, sem aceitar um percurso individual acima do limite.

**Alcance do ensaio anterior.** Com uma adaptação da extensão oficial de exemplo, host de teste 0.22.4 e APK 0.22.4 no Android API 35, a listagem de workspaces funcionou e foi preciso permitir o plugin no dispositivo mesmo com o processo ativo. O ensaio não determina versões mínimas nem confirma o acesso de outra pessoa. A lista depende do que o Paseo autoriza em cada consulta. Um atalho ou uma página aberta antes não garante acesso atual.

**Verificação.** O [roteiro de ensaio](monitor-ensaio.md) distingue os testes automatizados das medições feitas nos clientes. Confira o resultado de cada caso na revisão que está usando. Consulte [critérios](../spec.md#monitor-014), [tarefas](../tasks.md#monitor-014) e [contrato](../contracts/interface-contract.md#monitor-014).

<a id="consolidacao-014"></a>
## Adendo de consolidação 0.14.0 · Atualizar sem preparar .omp

Use as permissões comuns do seu ambiente. Em uma instalação nova ou existente, deixe os dados antigos onde estão. Não crie, altere, copie nem apague `.omp`. A Fábrica registra cada execução em `.factory/runs/<id>/` no projeto.

- **Arquivos e hooks.** No destino, `.factory-install/` reúne `manifest.json`, originais em `backups/`, operações em `transactions/` e cópias e recibos em `monitor/`. Os hooks internos usam a área de transações na raiz do projeto. Para hooks externos já autorizados, ela fica no diretório pai da pasta de hooks. Mantenha esses dados fora do controle de versão. Se já estiverem rastreados, interrompa a entrega e reveja o índice sem apagar originais.
- **Atualização e retorno.** Confira os arquivos com `node install.mjs --dest ../fabrica-local --check`. Em caso de divergência, examine `drift` antes de prosseguir. Na reversão, confira `restored`, `removed` e `preserved`. Se interrompida, confira manifesto e backups antes de repetir `node install.mjs --dest ../fabrica-local --rollback`. Preserve edições posteriores. A reversão do registro é uma decisão separada.
- **Origem divergente.** Se a consulta individual do Monitor apontar para outra pasta, pare mesmo que a lista geral e o recibo pareçam corretos. Preserve o registro e as cópias. Confira novamente host, origem e revisão antes de autorizar uma mudança. Após perda de resposta, verifique o resultado antes de repetir. A chave global pode continuar ligada.
- **Qualidade do Ship.** Sem `--run` nem seleção personalizada, confira `.factory/runs/release-bootstrap/quality.json` e `.factory/runs/release-bootstrap/quality-context.json`. Só se ambos estiverem comprovadamente ausentes o Ship pode ler o par completo em `.omp/state/`. Um arquivo atual isolado ou inválido bloqueia o fluxo. Refaça o par da revisão correta. Em `plan`, forneça o par personalizado com `--report` e `--context`. Em `ship`, use `--quality-report` e `--quality-context`. Um contexto isolado como `.omp/approved.json` não seleciona o relatório padrão. Com `--run`, confira apenas a execução indicada.

Para o ensaio, registre em separado a conferência dos arquivos, a execução no host, a autorização no Android Emulator e a primeira leitura v1 em cada cliente. Uma lista vazia válida comprova a comunicação daquele cliente. Os [critérios de consolidação](../spec.md#consolidacao-014) continuam sujeitos às provas nativas, medições e testes técnicos dos percursos.

## Adendo SDD · Como conferir a retomada no Monitor 0.14.0

Na lista do projeto ou em **Todos os projetos**, procure a data e a hora da última conferência, mesmo sem abrir uma demanda. Após 15 segundos sem confirmação, a lista avisa que está desatualizada. Se houver leituras indisponíveis, confira a quantidade antes de interpretar a fila. Use **Atualizar lista** para conferir de novo.

Se uma atualização falhar temporariamente, mantenha o painel visível. Ele tenta consultar a demanda a cada 2 segundos. Aguarde uma nova confirmação antes de considerar os dados atuais.

Em **Tempo**, pare na geração 50 de uma demanda A com 101 gerações. Abra B e volte a A. Mesmo se a ponta chegar a 111 durante uma suspensão, após reconferir o acesso e a mesma edição, o painel deve voltar a 50 de 101. Use **Carregar mais** para continuar o histórico e **Voltar ao agora** para ver a ponta confirmada. Se perder o acesso, a demanda sai da lista e a posição é descartada.

## Monitor 0.14.0 · O que conferir na volta

Se você marcou a geração 101 como vista e a demanda chegou a 111, abra **Demandas** e volte. Em **O que mudou**, confira os fatos posteriores a 101. Se o minuto virar ao usar **Carregar mais**, a lista pode repetir a consulta. Confira se cada demanda aparece uma só vez.

Em **Tempo**, retome o exemplo de A após consultar B ou suspender o aplicativo. Enquanto o histórico é conferido, você pode trocar de aba. Mesmo se suspender de novo, a geração 111 não conta como vista. Confira **Reprodução · 50 de 101**. **Próximo** e **Reproduzir** param em 101. Use **Voltar ao agora** para acompanhar a geração atual.

Após uma falha temporária, mantenha o painel aberto e confira se a próxima mudança chega sem reabrir a demanda. Se o acesso for revogado, a leitura e a posição desaparecem.

## Abrir a Fábrica no Android

No projeto que deseja acompanhar, abra **Ações do projeto** no topo e toque em **Fábrica**. O painel deve aparecer no mesmo projeto, inclusive se uma conversa estiver aberta. Um novo toque revela a aba existente. Para voltar à conversa, toque no contador de abas e selecione a conversa. No computador, o botão e o comando **Abrir Fábrica** continuam abrindo a aba do projeto.

Se o menu fechar e a conversa continuar visível, confira se o host executa o Monitor 0.14.2 ou posterior. Em versões anteriores, o atalho pode atingir outro projeto da lista. Use o seletor de abas para escolher **Fábrica** no projeto correto, se a aba já estiver aberta.
