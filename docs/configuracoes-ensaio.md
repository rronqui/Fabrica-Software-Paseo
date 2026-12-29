# Ensaio do editor da Fábrica

Use um perfil temporário do sistema, um daemon de laboratório em loopback e dois projetos fictícios A e B. Guarde a evidência em `.factory/runs/<id>/` no projeto coordenador. Não copie o cadastro pessoal. Extraia o primeiro exemplo JSON do [guia](propostas/guia-0.11.0.md) e use a conta e o catálogo de teste. Mantenha os dados sintéticos no laboratório.

## Instalação e acesso

- C38 a C40. Verifique o pacote em um destino vazio, repita, atualize e teste retorno com mudança de versão. Execute a variante interativa recusando o Monitor e depois a variante automatizada. Compare origem, inventário, perfil e estado anterior e posterior. Teste a chave global desligada apenas com consentimento específico no laboratório. Observe a recusa, o inventário alterado e o retorno de pendência. Confira as injeções de falha em `tests/v015-instalar.test.mjs`.
- C19. Com sessão de gestão, abra A pelo painel, confira a leitura, revise 3 → 2 vagas iniciais e confirme. Confira A pela CLI e no segundo cliente, B deve continuar com 3. Tente com conta de leitura e depois com autorização retirada entre revisão e confirmação. Exija recusa e arquivo inalterado. Uma conta sem identidade, de serviço ou sem vínculo ao workspace também deve ser recusada.
- C21. Em computador e emulador Android, abra e feche 20 vezes por entrada disponível, alternando A e B e incluindo projeto sem demandas. Conte aberturas, verifique título, ação única, ausência de telas duplicadas e atualização ao alternar conta. Recusar autorização local deve impedir o uso no dispositivo.

## Experiência e integridade

- C22 a C24. Exercite 320, 360, 412, 600 e 840 dp no Android e o painel estreito, 1.024 e 1.440 no computador. Use retrato, paisagem, janela dividida, fonte a 200%, temas claro e escuro, teclado e retorno. No NVDA e TalkBack verifique foco, leitura da origem, anúncio de erro, confirmação, descarte e restauração. Alvos mínimos de 48 dp. Contraste de texto normal 4,5 para 1 e controles 3 para 1.
- C28. Prepare 50 destinos distintos, 10 demandas abertas e rede local com ida e volta de até 50 ms. Use 30 repetições por dispositivo e modo disponível. Ordene tempos, use a posição 29 para o percentil 95. Separe partida fria. Meça da ação à primeira tela utilizável e confirmação até releitura em até 2 s, resposta visual ao toque em 100 ms e atualização do outro painel em até 4 s para consulta periódica ou 3 s para assinatura. Varie a fase do ciclo de consulta.
- C36. Simule conflito ao confirmar de dois dispositivos. Confira que só uma gravação passa, que o segundo precisa rever o rascunho e que a CLI lê o mesmo resultado. Teste desconexão após confirmar e reconsulta antes de repetir. Compare a primeira geração de demanda aberta simultaneamente e os controles de execução com os resultados de `tests/v015-motor*.test.mjs`.

## Catálogo do Paseo

1. Compare a oferta do workspace no editor, no SDK e na CLI. Varie a disponibilidade de dois provedores, mantenha uma coleta de 39 minutos e confira os horários após atualização dirigida. Simule perda de acesso durante uma consulta e entre páginas. O painel deve descartar os dados protegidos.
2. Use dois serviços para a mesma oferta. Compare escolha rápida e guiada, varie risco, dados e preço no rascunho e confira o lote. Reserve como operador proprietário, cadastre pela conta autorizada e tente repetir com outra conta. Revogue entre prévia e confirmação. Exija que a revisão inválida deixe o documento intacto.
3. Prepare 10 provedores com 200 modelos, três esforços e quatro modos cada, e 100 destinos. Verifique páginas de até 30 itens e 64 KiB. Sem eventos, confira 30 segundos após mudança, 60 na estabilidade e 120 após três leituras iguais. Teste 20 ciclos de abertura e fechamento, estouro de tamanho e resposta tardia.
4. Por cliente e cenário, descarte cinco aquecimentos e registre 50 medições, incluindo falhas. Separe tempo de provedor, RPC e exibição. Com SDK em até 500 ms e rede de até 100 ms de ida e volta, confira no p95 a primeira lista em até 2 s e a página em memória ou busca após digitação em até 750 ms. Exija aviso de espera em 1 s e controle de volta até 8 s. Repita com leitor de tela e texto ampliado.
5. Ensaie o [retorno ao formato anterior](recovery.md#retornar-ao-formato-anterior-do-projeto) com e sem demandas v4. Confira bloqueio, cópia íntegra, restauração e releitura por CLI e Monitor com versões compatíveis.

Registre versões, evidência de cada percurso e falhas sem tokens, caminhos privados ou conteúdo de demandas. Feche o emulador e pare somente o host descartável do ensaio.
