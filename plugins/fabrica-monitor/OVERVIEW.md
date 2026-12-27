# Monitor da Fábrica

Painel de leitura opcional do Paseo. Use **Fábrica** no projeto para acompanhar uma demanda ou **Todos os projetos** para buscar decisões e bloqueios do host selecionado. **Processo**, **Agentes** e **Tempo** mostram o mesmo corte. A observação não despacha trabalho nem chama modelos.

Use a [distribuição completa conferida](../../docs/installation.md) e execute `node install.mjs --dest "../fabrica-local"` na raiz da distribuição com o destino já criado fora dela. O instalador registra uma cópia verificada por host mediante adesão. A chave global pode iniciar outros plugins e exige decisão separada quando desligada. Não copie o plugin em cada projeto.

No computador Windows e no Android Emulator oficial, use o host autorizado. No Android, confira **Configurações > Plugins > Permitir neste dispositivo**. Só a primeira consulta v1 válida, mesmo vazia, confirma cada cliente. O aceite nativo está pendente.

Consulte o [guia de uso](../../docs/monitor.md), a [recuperação](../../docs/recovery.md) e o [protocolo de aceite](../../docs/monitor-ensaio.md).
