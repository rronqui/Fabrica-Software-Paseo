# Feedback de review

- 2026-12-13 [P1] Acesso à base: confira se o leitor consegue comparar o original no diretório permitido, se o plano indica o caminho e se a cópia corresponde ao hash do checkpoint antes de gastar um envio de revisão. (arquivo: docs/paseo.md)
- 2026-12-13 [P1] Prefixos compartilhados: valide a grafia de diretórios ainda ausentes tanto no início quanto na retomada antes de reservar um envio. (arquivo: core/store.mjs)
- 2026-12-13 [P1] Identificação de fatias: confira a raiz e as escritas da tarefa contra o escopo antes de exigir cópias de um plano genérico com metadados semelhantes. (arquivo: core/store.mjs)
- 2026-12-14 [P1] Entrega do resumo: aguarde a escrita da linha final antes de encerrar com erro. Confira o resultado com um consumidor assíncrono. (arquivo: ship/bin/ship.mjs)
- 2026-12-14 [P1] Retorno do pacote: comprove a reinstalação da versão aprovada no mesmo destino. Desfazer uma instalação iniciada em diretório vazio pode remover a CLI. (arquivo: README.md)
- 2026-12-14 [P1] Alvo da implantação: preserve a versão resolvida após o pull e rejeite mudanças nas fontes durante build ou start, mesmo que o serviço responda com a nova versão. (arquivo: ship/bin/ship.mjs)
