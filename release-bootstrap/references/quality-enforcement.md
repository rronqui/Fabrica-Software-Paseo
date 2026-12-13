# Integração de qualidade em CI e releases

Consulte a [política compartilhada](../../tdd-orchestrator/references/quality-policy.md)
e reutilize os jobs e comandos pertinentes do repositório. Confira os três pontos
de aplicação dos controles durante a preparação.

| Ponto de aplicação | Prova esperada |
|---|---|
| Hook local | Git executa o hook instalado com caso permitido e caso bloqueado em ambiente isolado. |
| CI | Workflow roda no evento e revisão esperados. O contexto `quality` falha quando um controle obrigatório falha ou é ignorado. |
| Servidor | Configuração efetiva lida de volta e regra observada no alvo autorizado, incluindo a associação com o contexto emitido. |

Os modelos incluem verificação de issue, varredura redigida de segredos, auditoria
de dependências e execução de testes. A auditoria do histórico ocorre antes da
publicação. O programa de testes e os controles adicionais vêm do projeto de
destino. Registre quando algum controle não se aplica. Se ferramenta ou prova
obrigatória estiver indisponível, deixe o gate correspondente pendente.

Para exigir revisão técnica ou documentação funcional no servidor, configure o
controle na fonte confiável do CI e valide sua execução. A revisão independente
continua vinculada à revisão exata do produto e ao contexto fornecido por fonte
aprovada. Preserve o relatório, o contexto esperado e as provas separadamente,
conforme a política compartilhada. A aprovação vem das provas e pareceres
independentes. Use o mesmo contexto verificado na entrega de uma demanda.

O instalador reutiliza a transação de arquivos do pacote. No Windows, a admissão
de binários Git com hardlinks preserva a versão e os metadados fixados na origem.
Se a admissão falhar, registre a incompatibilidade e preserve os hooks existentes.
Use o script de geração apenas na manutenção do pacote. Ele mantém o `pre-push`
instalado autocontido a partir do módulo canônico de confiança Git.

```text
node release-bootstrap/scripts/generate-git-trust.mjs --check
```
