# Comitê de revisão do Monitor da Fábrica

**28 de dezembro de 2026 · V2 aprovada por unanimidade na segunda rodada**

O comitê avaliou o [plano](README.md), a [arquitetura](arquitetura.md), o [contrato do Progress](progress.md), os [casos de aceite](aceite.md) e o [protótipo](prototipo.html) para orientar a implementação. Base técnica de referência da Fábrica 0.15.0, revisão `c479b73`. O limite definido pelo gestor foi de três rodadas, com aprovação explícita dos três membros sobre os mesmos arquivos.

| Rodada | Claude Opus 5.5 | Gemini Neon | Codex, mediador e votante |
|---|---|---|---|
| 1 · V1 | Não aprovo | Não aprovo | Não aprovo |
| 2 · V2 | Aprovo | Aprovo | Aprovo |

A terceira rodada foi dispensada. Opus e Neon conferiram os cinco arquivos em disco e registraram “APROVO V2”. Como mediador, confirmei a mesma revisão e votei pela aprovação. Os três consideram o conjunto pronto para orientar M0–M6. A numeração V1 e V2 identifica as votações deste comitê sobre a segunda rodada de produto.

## Mediação

| Ponto levantado | Decisão e verificação |
|---|---|
| Opus e Neon questionaram como comprovar que o Monitor recebeu a atualização. | A lista de plugins comprova presença. Para confirmar a geração, um processo Node da Fábrica conseguiu consultar catálogo, quadro e histórico via cliente 0.22.4 no plugin local 0.14.2. M0 deve validar a exportação interna no pacote distribuído. C24, C26 e C27 exigem leitura autorizada, confirmação da edição e diagnóstico de falhas. |
| Neon questionou a origem das tarefas e o mediador pediu continuidade do backlog. | Separar cadastro técnico e plano de produção. Uma fatia nativa é uma unidade com suas tentativas. Pareceres, validação e entrega entram conforme a rota. C20 e C28 distinguem mudança autorizada de escopo, nova edição e critério parcial. |
| Neon apontou risco de publicar na pasta ou no item errado. | P01–P06 e G03–G07 passam a especificar a raiz do coordenador, reserva, identificação dos itens por demanda e reconciliação em caso de resposta perdida. |
| Neon questionou a cobertura no 24º projeto. | Preservar o limite de cada página. Processar as demais automaticamente, revalidar resumos e sinalizar cobertura parcial. C30 exige medição com o alerta fora da primeira página. |
| Opus apontou dados ambíguos e dificuldade de reunir dez participantes. | Fixar as arestas de Orla e os estados iniciais. Comparar alternativas no estudo formativo. Manter o aceite cronometrado com o gestor nas duas plataformas, sem exigir equipe de tamanho fixo. |
| O mediador reproduziu saída indevida do histórico e nomes repetidos dos controles. | A pausa permanece até retorno explícito. Os 48 atalhos de Demandas e Tarefas identificam seus projetos. O seletor inclui projeto e referência. Atlas distingue prazo acordado de previsão. |

O comitê manteve o quadro de etapas como opção de consulta. A entrada por Projetos dá acesso direto a demandas e tarefas. Mantivemos no plano a linha do tempo, a reprodução e a delegação com evidência disponível. O HTML tem um recorte dessas funções. O inventário do plugin precisa cobrir também os comportamentos ausentes da demonstração.

## Recomendações sem veto

- **Opus e Neon** recomendam fixar e empacotar a versão compatível do cliente Node, validar o diagnóstico diante de mudança de protocolo e testar a legibilidade dos marcadores do Progress.
- **Opus** sugere declarar a rota manual nos exemplos de tarefas decompostas, avaliar o reaproveitamento da paginação progressiva existente e adiar parte do histórico avançado. Como mediador, mantive o escopo votado. A ordem de implementação prioriza a operação.
- **Neon** sugere testar, em M3, se Voltar deve ir diretamente a Projetos depois de alternar entre as visões de Operação. O protótipo preserva cada troca na pilha.

## Limites da decisão

O protótipo da V2 foi exercitado em Chromium no Windows e WebView temporária no emulador Android API 35. Cada ambiente concluiu 1.107 ações, 3.231 verificações internas e 361 identificadores observados sem omissão no roteiro. O HTML testado foi conferido byte a byte. A validação com gestor, o instalador, a atualização em tempo real e os 38 casos da distribuição integrada ainda dependem da implementação. A aprovação do desenho não autoriza publicação.

## Identificação do pacote

As somas SHA-256 abaixo correspondem aos bytes locais na hora da votação. Esta ata fica fora do conjunto votado. Alterações posteriores não herdam os votos.

### V1

| Arquivo | SHA-256 |
|---|---|
| [aceite.md](aceite.md) | `065F2EB91FF2095B1532148BE3E1ED2EC9213971AC25BF630080EF951A3147D1` |
| [arquitetura.md](arquitetura.md) | `573ECAA12FA4DA926A5AB1D58B7A5C86D992D28D9F9A7F732D0C90DD57589ED2` |
| [progress.md](progress.md) | `356D9220245B933587C6A08D16DDD487A4874B0695E4CA5026DD408F1BA07391` |
| [prototipo.html](prototipo.html) | `F0A6588253FA0DB1F8FF6B41F04646684E6DE639E210CEF7C360277FD5F13C6F` |
| [README.md](README.md) | `1522B554FA29C978D843C4E72C6D26A0A9FD10FA636612006A10EE5A2A67F831` |

### V2

| Arquivo | SHA-256 |
|---|---|
| [aceite.md](aceite.md) | `EA6397173083A94470E4A5E8280084F21957E45085A4EBECCAAC54952CB098C8` |
| [arquitetura.md](arquitetura.md) | `EB3C9ACCB0899F13BFAA89572E500AA6BD60F0D80E348C5D33A8B2EFBCF4C255` |
| [progress.md](progress.md) | `AC6BE129AD77C3C73DD0C6974958840372F7B1D33F4C3EB6C9188F8B1DE9D4B1` |
| [prototipo.html](prototipo.html) | `6CDFCF00FB8FA46427D6AA1E1377F62D75BC7125B167DDB9832839B65575F05C` |
| [README.md](README.md) | `BDD2CEC77411B98F3C008681FAB28F2557E6483E72015857683CC043CB77F1C5` |
