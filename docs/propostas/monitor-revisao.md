# Monitor da Fábrica · ata da revisão conjunta

**27 de dezembro de 2026 · aprovação unânime na terceira e última rodada**

O objeto da decisão é o conjunto formado pelo [plano](monitor-fabrica.md), pelo [protótipo navegável](monitor-fabrica.html) e pela [matriz de aceite](monitor-aceite.md). O comitê considera o conjunto consistente e pronto para orientar a implementação em uma entrega única. Esta ata registra a decisão e fica fora dos arquivos submetidos a voto.

## Votos

| Participante | Rodada 1 | Rodada 2 | Rodada 3 | Fundamentação da decisão final |
|---|---|---|---|---|
| Claude Opus 5.5 | Não aprovo | Aprovo | **Aprovo** | Compatibilidade com os argumentos, a saída e a reversão do instalador. Consentimento global separado e conferência por cliente. |
| Gemini Neon | Não aprovo | Aprovo | **Aprovo** | Integração por interfaces oficiais, preservação da automação, controle de versões e cobertura das falhas de instalação. |
| Codex · moderador | Não aprovo | Aprovo | **Aprovo** | Instalação assistida coerente com a autonomia do motor, os limites de permissão e os 34 casos da matriz. |

O moderador consolidou os pareceres, corrigiu os três arquivos e submeteu o conjunto integral novamente aos mesmos revisores. Os dois conferiram os identificadores da versão em disco e emitiram pareceres separados no Paseo. Nenhum apontou bloqueio restante para a proposta. A segunda rodada aprovou o desenho inicial. Depois desse voto, o responsável pediu incluir a habilitação global assistida no instalador da Fábrica. O comitê usou a terceira e última rodada para avaliar a nova versão do plano e da matriz com o mesmo HTML. Os três aprovaram o conjunto final sem bloqueios. Uma alteração posterior de conteúdo não herda os votos desta revisão.

## Resolução dos pontos de revisão

| Questão levantada | Decisão aplicada na versão final | Evidência prevista no produto |
|---|---|---|
| Ordenação divergente entre as listas | Usar grupo, impacto, espera e alias nos dois contextos. | C25 |
| O relatório não contém pausas individuais por fatia | Separar pausas globais de tempos de dependência derivados de marcos. Os 15 minutos de D representam parte da espera durante a onda 2. | C10, C12, C29 |
| Acesso ao catálogo, legado e sessão do agente | Consultar pelo contexto do chamador, sem criar diretórios nem assumir os privilégios do servidor. Limitar leituras sem identidade de edição e resolver navegação por gesto. | C02, C03, C09, C15, C16 |
| Instalação e reversão do plugin | Manter o leitor dentro do pacote, respeitar a ativação global, verificar instalação limpa e liberar observadores no runtime gerido pelo Paseo. | C17, C18, C24 |
| Estado da conexão, reserva e atividade efetiva | O protótipo distingue última mudança e conferência. Uma simulação própria ilustra reserva, reconciliação, pausa da tela, queda de rede e retorno. | C05, C14, C22 |
| Fluxo, acessibilidade e encerramento | Alinhar ordem visual e de foco, adotar semântica de abas, ampliar alvos, separar cores de falha e bloqueio e explicitar revisões, validação, promoção e recibo no fechamento. | C04, C08, C19–C21 |

## Decisão sobre a instalação assistida

A terceira rodada confirma a adesão ao Monitor e, somente se necessário, a autorização separada para ligar o suporte a plugins no host. O assistente mostra os outros plugins que podem iniciar. Sem confirmação, preserva o estado global. Uma falha do Monitor não desliga os demais. A conferência do instalador distingue arquivos, host, plugin e verificação do cliente na primeira abertura.

Os revisores sugeriram, sem condicionar os votos, aproveitar a detecção de automação já conhecida na Fábrica, explicar os efeitos da execução de código local de terceiros, confirmar na prova inicial os formatos das respostas da CLI e documentar a retenção de cópias e o alcance de `--check`. Esses pontos ficam registrados para a implementação, sem alterar o conteúdo votado.

## Evidência do moderador

- Base de produto consultada em Git, `bb3ff69` (Fábrica 0.13.0). Comparação com a [API de plugins do Paseo](https://paseo.sh/docs/reference/plugins.md) e as [permissões do host](https://paseo.sh/docs/server/access-and-permissions). A compatibilidade da versão efetivamente instalada permanece uma prova da implementação.
- Os 17 requisitos possuem casos associados. Foram conferidos os 34 identificadores de caso, referências cruzadas, tabelas, links locais e sintaxe do JavaScript.
- Para a terceira rodada, comparei o fluxo com `install.mjs` em `bb3ff69`, a [referência da CLI](https://paseo.sh/docs/reference/cli) e a ajuda local do Paseo 0.22.4. Consultei a chave global e o formato da listagem em modo de leitura. Não instalei plugins, alterei configurações ou executei o fluxo de ativação. C18 e C31–C34 definem as provas exigidas.
- O HTML permaneceu idêntico ao da segunda rodada. No Chrome local, a tela inicial coube em 320, 360, 390, 430, 699, 700, 768, 1024, 1099, 1100 e 1440 px. O roteiro de interação e simulação decorreu sem erro de JavaScript. Os controles visíveis da tela inicial atingiram 48 × 48 px ou mais nessas larguras.
- Conferi os percursos de pendência, impacto e retorno, projetos homônimos, histórico e balanço. Um ensaio adicional de toque emulado e teclado em cinco larguras passou após aguardar a devolução do foco do diálogo antes de enviar Home e End. Uma primeira tentativa enviou a tecla enquanto o diálogo ainda devolvia o foco.
- O detalhe do cenário independente usa seu próprio saldo. O indicador principal ilustra uma conexão estável. O modo de falha é exercitado dentro de **Simular acompanhamento**. Nenhuma interação acessou ou alterou uma execução real da Fábrica.

## Delimitação da aprovação

O parecer aprova o desenho e a demonstração. Os 34 casos de aceite do plugin ainda precisam ser executados. A prova inicial deverá validar as permissões e o SDK do host, as versões mínimas, o carregamento das dependências e a composição do pacote. A ativação deve usar interfaces oficiais. A validação da entrega inclui contraste nos temas reais, aparelhos iOS e Android, computador, desempenho, acessibilidade e ensaio com participantes. Não houve medição da redução de perguntas em produção.

## Identificação das versões

SHA-256 dos bytes locais, na mesma ordem apresentada aos revisores. Estes valores identificam o conteúdo conferido e não são assinaturas digitais.

| Arquivo | Rodada 1 | Rodada 2 aprovada |
|---|---|---|
| monitor-aceite.md | `893a37d5b1466a03d8a23d9118296e93fd1423ec93728bdaf976884b4ec6110e` | `17964e594944468293d2bb6af1ab2e78037609bbb2eb7ca60fff3b595ac21419` |
| monitor-fabrica.html | `97606ec26b1460b7abbdc3189fae04306bac1489428a541a8b5174014dc07b9a` | `5dce7ab27d89d18169467131c194702e32463a27f610ab0b904378a2de1b3c05` |
| monitor-fabrica.md | `8c1371a1d760b727e7c8a8591ab5e286bffed1ad58f2157f771ff09871506b58` | `d8b3738aaeb45aa1344105fd712d0ef64d92d291c51d16d35fea7328b8293a66` |

**Rodada 3 · revisão definitiva com instalação assistida**

| Arquivo | SHA-256 aprovado |
|---|---|
| monitor-aceite.md | `d943f9751d505b21ae74a8f218db8a2f97208d45773e0dba5eb28f36524e2b3d` |
| monitor-fabrica.html | `5dce7ab27d89d18169467131c194702e32463a27f610ab0b904378a2de1b3c05` |
| monitor-fabrica.md | `0ab90f06e77741a4ad4f8fdb46fa955207bcaed2e4f05ddf5ad56b29bb455542` |
