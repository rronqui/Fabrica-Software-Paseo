# Retomar e recuperar

[Início](../README.md) · [Instalação](installation.md) · [Governança](governance.md)

Na raiz da Fábrica, substitua `ALVO` pela pasta original do projeto e `ID` pelo identificador usado em `begin`. Se o comando `fabrica` estiver configurado, ele pode substituir `node bin/factory.mjs`.

```sh
node bin/factory.mjs summary ALVO ID
node bin/factory.mjs status ALVO ID
```

Leia `handoff.nextAction` e confira `current.status`. Uma aprovação antiga pode ter perdido a validade.

| Estado | Próxima ação |
| --- | --- |
| `PENDING` | Confira `handoff.jobs`. Para uma atribuição pendente, use `node bin/factory.mjs collect ALVO ID ATRIBUICAO` com o ID registrado antes de considerar outro envio. |
| `BLOCKED` | Leia o motivo ou as perguntas abertas. Resolva o bloqueio com o responsável. |
| `STALE` | Compare os arquivos atuais com a revisão avaliada e renove as provas afetadas. |
| `APPROVED` | Confira a revisão e o modo de entrega. A promoção registra a aprovação dos arquivos que já estão no alvo. |

O painel Progress acompanha o trabalho. Os registros oficiais ficam em `ALVO/.factory/runs/ID/`. Preserve a pasta, mantenha-a fora do Git e proteja o acesso ao histórico e às cópias do código. Uma sessão ausente na listagem do Paseo, por si só, não justifica reenviar a tarefa.

<details>
<summary><strong>Recuperar uma base ausente ou divergente</strong></summary>

O `begin` registra o inventário e preserva os originais do escopo antes da primeira escrita. Se a cópia falhar após o primeiro checkpoint, consulte o mesmo ID. Outro `begin` com esse ID será recusado. A retomada aceita cópias íntegras de execuções anteriores que correspondam a `baseline.files`.

Se faltar um original ou o hash divergir, preserve as evidências e reconcilie as atribuições. Com autorização, restaure no caminho canônico apenas bytes de origem comprovada com o SHA-256 inicial. Se os originais forem irrecuperáveis, abandone a tentativa e abra outra demanda sobre a base reconciliada. [Contrato de preservação da base](../contracts/interface-contract.md#10-f5--base-preservada-da-fatia).

</details>

## Implantação e recuperação

**Atualizar a distribuição.** A CLI dispensa endpoint e banco. Antes de atualizar, preserve o pacote aprovado, o hash de referência e o registro `.factory-install`. Confira as alterações locais. Desde a versão 0.8.0, o [instalador](../install.mjs) trata arquivos retirados da distribuição. Se o conteúdo ainda corresponder ao instalado, ele restaura o original salvo ou remove o arquivo que a instalação criou. Se o conteúdo tiver sido modificado localmente, ele preserva o arquivo.

**Desfazer a instalação.** Para arquivos que ainda correspondem à instalação, o [comando de reversão](installation.md#desfazer) com `--rollback` restaura os originais ou remove os arquivos criados pelo instalador. Se o destino estava vazio, a CLI pode ser removida. Confira os caminhos em `preserved` mesmo com `ok: true`. Eles indicam divergências locais que o comando manteve. Para selecionar uma versão anterior, reinstale o pacote correspondente.

**Voltar à versão aprovada.**

1. Suspenda a adoção e a promoção. Preserve as evidências e proteja as alterações locais.
2. Confira o hash de referência do pacote anterior e extraia-o à parte. Use o instalador desse pacote. Se ele não aceitar o manifesto atual, prepare um destino novo e isolado. Isso pode ocorrer ao voltar da 0.7.0 para a 0.6.0.
3. Na raiz do pacote extraído, substitua `DESTINO` pela pasta existente escolhida e execute os comandos abaixo. Se faltar prova, houver divergência ou a versão estiver incorreta, interrompa a recuperação. Confirme a compatibilidade das demandas em aberto antes de retomar.

```sh
node install.mjs --dest DESTINO
node install.mjs --dest DESTINO --check
node DESTINO/bin/factory.mjs --version
```

**Dados persistentes.** Antes de uma implantação incompatível, o responsável pelos dados deve registrar backup verificável, prova de restauração, limite de reversibilidade e decisão de prosseguir. Bloqueie a implantação se faltar qualquer evidência ou autorização aplicável. Um snapshot isolado é insuficiente. Reverter o pacote ou confirmar o serviço anterior não desfaz migrações.

**Serviço.** Somente com autorização específica, siga o [guia do Ship](../ship/SKILL.md#como-ler-o-resultado). Confira o código de saída e o resumo final `DEPLOY `. Restrinja o acesso aos demais logs. Com saída 0, acompanhe a candidata `CONFIRMED`. Em `UNVERIFIED`, a saúde permanece desconhecida e requer conferência manual se houver serviço.

Com saída 1, interrompa a promoção. Corrija a pré-condição em `BLOCKED`. Em `FAILED`, verifique manualmente o estado se não houve tentativa de parada. Mesmo uma parada parcial exige aguardar o único retorno. Se confirmado pela sondagem anterior, mantenha a versão anterior e investigue antes de repetir. Em `PENDING`, a versão ativa é incerta. Abra incidente e evite nova reversão automática.
