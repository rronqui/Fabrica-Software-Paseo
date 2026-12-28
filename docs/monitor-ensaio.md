# Como ensaiar o Monitor da Fábrica

[Uso no Paseo](monitor.md) · [Instalação](installation.md) · [Recuperação](recovery.md) · [Métricas](metrics.md) · [Contrato v1](../contracts/interface-contract.md#monitor-014)

**Estado inicial de todas as observações — pendente.** Execute cada caso nas duas plataformas, computador Windows e Android Emulator oficial. iOS está fora do escopo. Registre as duas observações separadamente na mesma revisão. Não extrapole resultados do emulador para um telefone físico. O protótipo HTML orienta a comparação visual. O ensaio anterior com a extensão de exemplo adaptada no Paseo 0.22.4 e Android API 35 não comprova suporte do Monitor nem define versões mínimas.

## Preparação e referência independente

Use a distribuição completa da candidata fora da árvore de desenvolvimento, sem recorrer a fontes ou dependências externas ao pacote em uso. Confira inventário, versão da raiz, manifesto e leitor do plugin. Use projetos fictícios externos, permissões comuns e um host de teste autorizado. Reserve efeitos no Paseo para o ensaio autorizado. Não mude o host de trabalho. Para recusas, falhas e concorrência, simule a fronteira de comandos e registre a ordem de argumentos e efeitos sanitizados. Separe os registros do adaptador, do cliente nativo, das medições e dos testes técnicos.

| Base | Preparação reproduzível |
|---|---|
| P · projetos | Em um host, crie Atlas com duas demandas, Orla com uma e um workspace vazio. Repita nomes e IDs em raízes distintas. Inclua Núcleo com bloqueio, uma worktree suportada, acesso revogável e outro host homônimo. |
| G · fluxo | A libera B e C. D exige ambas. Defina três vagas e duas provas simultâneas. Separe cortes com reserva incerta, execução reconciliada e decisão pendente. Use demandas distintas para estados incompatíveis. |
| H · histórico | Prepare tentativas, falha, correção, decisão, revisão dupla e promoção com recibo. Guarde variantes com término adverso, janela parcial, versão antiga e falha de leitura. |
| M · estimativa | Use amostras locais conhecidas de quatro e cinco ciclos reais elegíveis, uma duplicata e um ensaio inelegível. Não faça novos envios para gerar a amostra. |
| U · uso nativo | Conecte os dois clientes ao host autorizado com projetos de teste. Anote hardware, CPU, memória, sistema, versões do pacote, CLI, host e clientes, imagem Android, API, configuração do emulador, dimensões úteis, volume, rede e RTT. |

Produza as gerações por transições válidas do motor com adaptador determinístico. Injete falhas de leitura só no adaptador ou em cópia descartável. Preserve os validadores. Fixe projeto, edição, geração e horário do corte. Antes de comparar cada captura, faça uma leitura independente do plano, cadeia, relatório ou recibo desse mesmo corte. Não use a própria tela para calcular o esperado.

### Ficha por caso e plataforma

Duplique a ficha abaixo para cada combinação. Quando o efeito for comum no host, associe a mesma prova de origem aos dois registros e confira separadamente o reflexo em cada cliente.

| Campo | Registro |
|---|---|
| Identificação | Caso, revisão e versão, classe, ambiente U, base e variante, método e corte. |
| Procedimento | Preparação, passos, sequência de decisões e estados antes e depois. |
| Comparação | Esperado e fonte independente, observado, contagens, tempos brutos e limites de cobertura. |
| Evidência | Referência à prova sanitizada. Use aliases e oculte perfis, caminhos privados, IDs de sessão, credenciais e respostas brutas. |
| Seguimento | Pendente até observar. Em falha, registre desvio, correção, revisão corrigida e repetição de cada caso afetado. Preserve a evidência inicial. |
| Decisão | Responsável pela execução e decisor independente, data e fundamento. Ausência de evidência mantém o caso pendente. |

## Percursos funcionais

**C01 · Entradas.** Em P, abra a aba, o cabeçalho e o comando **Fábrica** com uma, várias e zero ativas. Espere abertura direta, lista priorizada e histórico ou vazio, respectivamente. As entradas convergem sem duplicar assinatura nem escolher a mais recente entre várias.

**C02 · Catálogo.** Abra **Todos os projetos** em uma ação, busque um homônimo, entre no projeto externo e volte. Repita durante o replay. Confira nome e host, ausência de dados da origem no destino e retorno com busca, posição e corte válido. O selo começa ausente até confirmação, inclusive após trocar de host.

**C03 · Acesso.** Separe coordenador e alvo, duplique aliases, alterne hosts homônimos e simule vínculo ambíguo. Revogue o acesso de um assinante sem avançar a geração. A tela deve limpar nomes, contagens e histórico sem afetar o outro chamador autorizado. Só deduplique identidades comprovadas. Confira leitura sem gestão do daemon, privilégio extra ou criação de pasta.

**C04 · Processo.** Em G, percorra abertura, preparação, aceite RED, GREEN, integração, duas revisões, validação e promoção. Compare fases e dependências ao plano. B e C avançam juntas e D aguarda ambas. Na rota curta, fases omitidas não aparecem como pendentes. Confira que não há total especulativo de ondas.

**C05 · Capacidade.** Reserve a primeira vaga de G sem observação do agente, reconcilie e colete uma conclusão sem prova. Confira o saldo após cada passo. A reserva consome uma tentativa e ocupa uma vaga com zero agentes confirmados. A incerteza fica visível e a conclusão ainda não conta como integração.

**C06 · Decisões.** Pare por requisito, aceite independente e promoção. Confira papel, condição, efeito e alcance local ou global. Simule recusa sem geração nova. O painel conserva o último corte confirmado e não oferece aprovação.

**C07 · Correção.** Reabra B após revisão, invalide a prova dependente, corrija e repita. Confira queda na contagem de integradas, revalidação e vínculo à tentativa anterior. Conte cada descendente uma vez. Repita sem causa comprovada e espere causa desconhecida.

**C08 · Desfecho.** Em H, compare validação pronta, promoção interrompida, recibo válido, término adverso e revisão posterior do alvo. Somente o recibo comprova a entrega daquele corte. Preserve o histórico e confira que Ship e retrospectiva sem vínculo ficam sem confirmação.

**C09 · Sessão.** Use **Abrir agente** na atividade confirmada e volte com seleção e filtros. Repita com sessão encerrada, referência reutilizada e vínculo de outra demanda. Só a sessão exata autorizada pode abrir. Nos demais casos espere indisponibilidade, sem criar sessão nem enviar mensagem.

**C10 · Duração.** Em Gantt e lista, filtre duas frentes simultâneas de 10 min e uma pausa global de 3 min. Confira 10 min decorridos e 20 min de esforço com cobertura válida. Pareie pausas por identidade e tipo, separadas da dependência. Repita com lacuna, relógio regressivo e corte aberto. Não aceite duração negativa nem fim presumido.

**C11 · Replay.** Em H, avance e recue por geração, pause, acelere, atravesse uma página e avance o motor. Compare cada quadro e suas métricas com o corte antigo. Novidades não deslocam a leitura. **Voltar ao agora** recupera a ponta. Confira até 50 quadros por página e navegação local sem consulta por quadro. Uma cadeia interrompida não admite fatos inventados.

**C12 · Previsão.** Compare plano sem datas com correção e espera. Confira marcos das esperas globais e de dependência, abertas e fechadas, sem atraso presumido. Em M, quatro ciclos não bastam. Com cinco confira mediana, mínimo, máximo e tamanho da amostra. Exclua duplicatas e ensaios. Em replay, defasagem, perda de vínculo ou término, a previsão desaparece.

**C13 · Reconciliação.** Duplique, inverta e perca avisos. Mude a ponta durante a leitura e troque a edição mantendo ID e geração. Espere quadros inteiros, recuperação do aviso perdido e descarte de cursores, seleção e respostas antigas. Nenhuma regressão de geração na mesma edição.

**C14 · Retomada.** Suspenda o Android por 2 min enquanto muda a fase no computador. Inverta os papéis. Interrompa a rede. Em outra rodada, interrompa só a assinatura com consulta disponível e confira leituras a cada 2 s sem sobreposição enquanto a tela estiver visível. O indicador ao vivo cai na desconexão. Após 15 s sem confirmação, confira defasagem, relógio congelado e ausência de previsão. Retome com nova leitura e compare os dois clientes sem eventos ou agentes duplicados.

**C15 · Leitura limitada.** Abra legado, enum desconhecido, formato incompatível, pasta inacessível e checkpoint temporário. Confira cobertura explícita e ausência de migração. Sem edição comprovada, limite a vista ao resumo sem comparação ou vínculo ativo. Espere erro útil sem detalhes internos e limpeza em acesso negado.

**C16 · Privacidade.** Insira marcadores sintéticos privados e confira respostas, cache, erros e registros. Troque cursor, edição e workspace entre consultas. Espere recusa das referências incompatíveis e nenhum marcador exposto. A referência transitória de navegação só pode circular na resposta ao gesto autorizado e no respectivo cliente.

**C17 · Paridade.** Repita a sequência determinística com Monitor ligado, desligado e indisponível, com e sem Progress. Compare produto, decisões, saídas e códigos da CLI, sessões, saldo, recibos, Progress e F9. A leitura não altera o alvo nem inicia execução, recuperação ou publicação.

**C18 · Ciclo do plugin.** Em U, instale, atualize, recarregue, desative e reverta. Abra ambos os clientes e feche as últimas telas. Confira um registro por host com adesão, preferências preservadas, manifesto sem campo `permissions`, arquivos individuais, resolução limpa sem `node_modules` distribuído nem downloads. Force falha na troca e cliente incompatível. Espere restauração comprovada ou indisponibilidade explicada, sem serviço extra ou assinatura órfã. Complete os quatro casos de instalação ao fim do protocolo.

## Apresentação e medidas

**C19 · Larguras.** Meça 320, 360, 390, 430, 699, 700, 768, 1024, 1099, 1100 e 1440 unidades úteis. Inclua retrato, paisagem, tablet, janela dividida e teclado aberto. Redimensione ou gire com busca e detalhe ativos. Confira fluxo vertical abaixo de 700, detalhe sobreposto ou abaixo até 1099 e trilha ampla a partir de 1100. Exija foco, seleção e corte preservados, sem sobreposição, recorte ou rolagem horizontal obrigatória.

**C20 · Acesso às ações.** Repita catálogo, processo, abertura de sessão e replay com mouse, teclado e NVDA no Windows, toque e TalkBack no Android. Confira Tab entre grupos, setas entre abas, Enter ou Espaço, Esc ou Voltar, foco visível e retorno à origem. Verifique alvos de pelo menos 48 × 48 unidades, relações e barras em texto e operação sem depender de cor, arraste ou ponteiro.

**C21 · Legibilidade.** Alterne tema claro e escuro, nomes extensos, fonte a 200% e movimento reduzido. Meça contraste de texto comum ≥4,5 para 1 e de texto grande e elementos essenciais ≥3 para 1, incluindo foco, linhas e avisos. Confira ausência de piscadas e de anúncios repetidos do relógio.

**C22 · Localização no processo.** Em cada plataforma, partindo da abertura da demanda, conferir em até 10 s a fase, a onda, a situação de cada frente e a próxima ação. A partir de “Todos os projetos”, localizar em até 20 s o impedimento em outro projeto, o responsável e as dependências afetadas. Comparar os rótulos e a contagem com o corte de referência. Falha se reserva ou reconciliação contar como execução ou se o histórico parecer atual.

**C23 · Latência.** Com RTT estável ≤100 ms, use 30 fatias e 300 gerações válidas. Cronometre 30 aberturas até o primeiro quadro e 100 mudanças isoladas por modo, da confirmação da geração até a exibição. Apure p95 separadamente por série e classe, ordenando os tempos e tomando a posição de 95% arredondada para cima. Metas de até 2 s na abertura e por assinatura e até 4 s por consulta periódica. Suprima só o aviso do sistema de arquivos e exija recuperação em até 7 s. Reconecte e meça até 5 s a partir do aceite da sessão pelo host.

**C24 · Carga e limpeza.** Use 20 projetos e 500 eventos válidos paginados. Se precisar distribuir entre demandas, registre o maior caso individual. Meça 30 interações locais da seleção ou troca de vista já carregada até a exibição, com p95 ≤200 ms. Conte no máximo quatro leitores simultâneos. Avance na página sem nova varredura completa por quadro. Ao fechar a última tela, confira descarte de temporizadores e observadores em até 5 s.

## Atenção e retomada

**C25 · Fila.** Em P, prepare uma demanda com duas decisões, outra bloqueada, uma em espera normal e uma defasada. Em **Atenção**, espere duas demandas, com decisões antes do bloqueio, razões locais acessíveis e aviso de defasagem separado. Verifique busca por papel, contagem sem páginas não lidas e mesma ordem local e global por grupo, impacto, espera e alias. Não atribua decisão ao usuário sem vínculo.

**C26 · Impedimento.** Entre duas consultas, abra e resolva a mesma falha. Repita fatos, inverta avisos e avance o relógio. Em **O que mudou**, confira abertura e resolução uma vez cada e fila sem pendência antiga. Omita a prova da resolução em outra cópia e espere indicação de lacuna.

**C27 · Referência de leitura.** Alterne homônimos, histórico, suspensão e retorno. A primeira visita oferece histórico datado. Use **Marcar como visto** em um dispositivo e confira novidades intactas no outro. Catálogo e leitura antiga não consomem novidades. Troca de edição ou revogação elimina a referência.

**C28 · Impacto.** De D, abra os predecessores B e C com uma prova aprovada e outra falha. Conte D uma vez. Resolva só B e confira que D segue condicionada a C. Mude o corte entre gesto e abertura e exija nova condição ou vínculo expirado. Volte à seleção e ao foco anteriores.

**C29 · Balanço.** D já espera quando B e C são selecionadas às 14h09 e integradas às 14h24 na onda 2. Abra ambos os marcos e confira 15 min parciais de dependência com início recortado, separados da pausa humana. Sem marcos confiáveis, espere lacuna. Separe espera aberta do ranking das fechadas. Confira correção, repetição de causa desconhecida, decisão e recibo nos cortes certos. Repita com término adverso sem aviso de entrega. Não gere issue, mensagem ou retrospectiva.

**C30 · Mudanças.** Acionar “O que mudou” a partir de uma referência conhecida. Em até 15 s conferir a mudança, a pendência e a etapa que depende da correção. Distinguir a falha em aberto da resolvida, verificar o vínculo ao registro e retornar ao mesmo contexto. Comparar com os eventos da cadeia. Exigir que a navegação não altere o projeto nem envie pedidos a agentes.

Medir do gesto até a presença do último dado esperado no cliente. Registrar por plataforma a revisão, o corte, os passos, o tempo, o esperado, o observado e a repetição após qualquer ajuste. Série sem referência independente ou sem fim observável tem resultado inconclusivo. Usar a mediana apenas para resumir tempos, sem aceitar um percurso individual acima do limite.

## Instalação, decisão e primeira leitura

Use os comandos da [instalação](installation.md) na mesma revisão. Registre estado antes e depois, sequência de comandos sanitizada, decisões e relatório final. Os casos de ativação global e primeira consulta exigem evidência real em host autorizado e nos dois clientes. A automação não concede consentimento.

Antes de ativar o plugin, confira a operação dos arquivos com destino limpo e na atualização. Repita com dados legados intactos e sem `.omp`. Confira manifesto, backups e transações no destino. Localize as transações de hooks internos na raiz do projeto e as de hooks externos autorizados no pai da pasta de hooks. Em cópia de ensaio, interrompa a reversão e retome pela mesma origem. Compare as três listas finais com os originais e uma edição local preservada. Simule o [plano do Ship](cli.md) com o par atual, depois sem ambos e com o legado completo. Confira recusa de par parcial e contexto personalizado isolado. Com o adaptador de comandos do Ship, confira separadamente o bloqueio de estado operacional rastreado antes da preparação.

**C31 · Ativação global.** Comece com a chave desligada, dois outros plugins elegíveis conhecidos e um desativado individualmente. Confira host, versão e aviso de execução local. Após adesão individual com `instalar`, confira quantidade e nomes dos dois elegíveis antes de decidir `ligar plugins`. Verifique as duas confirmações antes do efeito, registro único, origem, versão e processo ativo pela CLI local. Repita com chave ligada e revisão saudável, mantendo-a ativa. Não deve haver escrita ou recarga redundante nem alteração de preferências alheias. Confira dois projetos nos dois clientes sem instalar por projeto.

No cenário da CLI 0.22.4, compare também a chave `pluginsEnabled` com `set: false` sem valor. Só a interprete como desligada com inventário íntegro de diretórios, ao menos um plugin habilitado e todos em estado `disabled`. Fora dessas condições, exija prova do estado antes de prosseguir.

**C32 · Recusa e automação.** Simule recusa de cada escolha, interrupção, ausência de terminal ou CLI, permissão insuficiente, host remoto ou ambíguo, chave sem padrão comprovado e Monitor desativado. Mude inventário e host após a decisão. Espere arquivos preservados, nenhuma alteração sem consentimento aplicável, nova decisão para nova lista e encerramento na troca de host. Reativação exige aceite próprio. Sem terminal, confirme término sem pergunta ou chamada ao Paseo, sem destino alternativo ou elevação de privilégios.

**C33 · Reconciliação.** Simule falha antes e depois da chave, resposta perdida no registro, erro de carga e atualização interrompida. Confronte recibo, bytes, inventário e consulta individual antes de repetir. Com origem individual alheia, atualização e reversão não podem tocar no registro mesmo com inventário próprio. Restaure só a cópia anterior íntegra comprovada ou registre pendência preservando cópias. Confira aviso da chave mantida, motor operacional, JSON e códigos de arquivos. `--check` não escreve nem chama o Paseo. Repita `--rollback` com e sem aceite do registro. Sem adesão, só os arquivos são revertidos.

**C34 · Primeira consulta.** Varie listagem sem versão, carregamento, falha de autoteste, processo sem cliente e contrato incompatível. Separe arquivos, host, chave global, revisão, preferência individual, execução e cliente. No Android, registre a decisão humana em **Configurações > Plugins > Permitir neste dispositivo**. Recusar mantém o painel local indisponível sem desfazer o host. Registre a primeira leitura v1 autorizada em cada cliente, com lista vazia válida e com demandas. Só uma resposta compatível comprova comunicação. Falha exige orientação de recuperação sem expor dados ou criar agentes.

## Fechamento

Reúna as fichas da mesma candidata, inclusive divergências, correções e novas medições. Exija revisão independente da experiência e dos contratos, instalação conferida e controles de qualidade da Fábrica. Os 34 casos nas duas classes permanecem pendentes até obter as respectivas evidências e a decisão responsável.

## Regressão 0.14.2 · Botão no topo

Em um host de teste com vários projetos, mantenha uma conversa em primeiro plano em um projeto que não seja o último da lista. Anote o projeto e o número de abas. No Android, abra **Ações do projeto → Fábrica**. Confirme que o título do projeto e a demanda do painel correspondem à origem. Volte à conversa e reabra o Monitor. O número de abas deve permanecer estável depois da primeira abertura. Repita em outro projeto com dados distintos. Confira também o botão em layout largo e o comando **Abrir Fábrica**. Não misture o código publicado com a cópia de teste.
