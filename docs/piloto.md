# Piloto e decisão de adoção da Fábrica 0.1.0

[Início](../README.md) · [Execução do plano](execucao.md) · [Uso no Paseo](paseo.md)

Os comprovantes identificados abaixo por nome ficam em `.omp/state/execucao/` no ambiente original. A cópia de recuperação fica em `.omp/backups/`. Esses arquivos privados não acompanham o clone. Para uma primeira experiência em outra máquina, use o [exemplo de filtro](paseo.md#3-monte-um-exemplo-sem-dados-reais).

**Plano concluído em 13/12/2026.** O responsável pelo produto aprovou a adoção para demandas locais acompanhadas na Q5, opção A. Este registro atualiza a situação da F3 após o fechamento do pacote validado em G2. A versão distribuída e seu manifesto permanecem inalterados.

Em 13/12/2026 o responsável pelo produto aprovou o G2 integral nos ambientes declarados, opção A da Q4. A decisão está em `G2.json`. O UsefulSkills 0.5.0 na revisão 946bb59 continua disponível.

## T-023 · Integridade antes da instalação

O coordenador precisa conferir um pacote local contra um manifesto confiável antes de usá-lo. A demanda f3-integridade (`F3/demand.json`) percorreu a rota curta da distribuição instalada em uma pasta isolada. O backup do piloto (`piloto-integridade-01a26fac.zip`) contém o módulo Node `verify-artifact.mjs`, seu teste e o histórico da execução. O pacote aprovado permaneceu intacto.

A função compara o tamanho em bytes e o SHA-256. Quem a utiliza precisa conhecer a origem do manifesto. A comparação sozinha não autentica o autor. O teste `verify-artifact.test.mjs` falhou no código inicial e passou sem alterações após a implementação. Foram conferidos bytes binários, maiúsculas e minúsculas, tamanho divergente, alteração de um byte e entrada vazia.

Na utilização real (`F3/real-package.json`), a função aceitou os 406.796 bytes da distribuição aprovada em G2 e rejeitou uma cópia em memória com apenas um bit alterado, do mesmo tamanho. As duas revisões e a validação independente aprovaram a revisão `7c87622`. A síntese (`F3/summary.json`) preserva os resultados das tentativas anteriores.

### Medições até a promoção local

| Demanda | Duração | Instâncias | Reentradas | Resultados bloqueados ou com falha | Tokens observados de entrada / saída |
|---|---:|---:|---:|---:|---:|
| F1 · Catálogo local | 493,424 s | 8 | 3 | 2 | 169.705 / 2.175 |
| F3 · Integridade | 343,174 s | 7 | 2 | 2 | 170.941 / 4.200 |

As duas demandas usaram uma fatia local curta, dois eixos de revisão e validação independente. A duração inclui a coordenação. As instâncias são as que receberam atribuições no fluxo da Fábrica. Os tokens somam as leituras disponíveis por instância, sem somar cache novamente. O custo monetário é desconhecido. O trabalho externo de GitHub da F2 ficou fora da comparação. Ver medições e origens (`F3/metrics.json`).

Na F1, duas sessões não executaram comandos e um teste exigiu ajuste. No piloto, uma falha de preparação bloqueou duas leituras. A versão anterior estava guardada fora do alcance dos revisores. O coordenador conferiu o hash, disponibilizou a cópia e repetiu os dois eixos em sessões novas. Nenhuma alteração do produto foi necessária.

A retrospectiva (`F3/triagem.json`) recomenda conferir o acesso à base antes de distribuir a revisão. Na próxima demanda comparável, manter essa conferência se os dois leitores conseguirem comparar os arquivos sem reentrada por falta de base. Caso contrário, reavaliar o procedimento. Uma observação por demanda é insuficiente para atribuir a diferença de duração à ferramenta. Nenhuma otimização de código foi aplicada.

## T-024 · Retomada e retorno

Um leitor independente, sem a conversa original, localizou o alvo, conferiu `summary` e `status` e identificou a próxima etapa. Os dois pareceres válidos e os controles aplicáveis passaram. A síntese da retomada (`F3/handoff.json`) aponta para a mesma revisão e não há atribuições pendentes.

### Recuperação do piloto

O piloto foi arquivado em 13/12/2026. A Fábrica funciona sem restaurá-lo. Para consultar o resultado, abra a síntese da execução (`F3/summary.json`). Para repetir o teste ou consultar o histórico pela CLI, restaure o ZIP privado na pasta original. A CLI vincula a execução a esse caminho absoluto.

No PowerShell 7, execute o bloco a partir da raiz original. Ele interrompe a restauração se a pasta já existir ou se o ZIP tiver mudado.

```powershell
if ($PWD.Path -ne 'D:\Projects\Fabrica-Software-Paseo') { throw 'Abra a raiz original do projeto.' }
$zip = Join-Path $PWD '.omp/backups/piloto-integridade-01a26fac.zip'
$alvo = Join-Path $PWD '.omp/labs/piloto-integridade'
if (Test-Path -LiteralPath $alvo) { throw 'O diretório do piloto já existe.' }
if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne '33D2D9278040CB758D448C54D4E8013CF1F92DC1D34B59212260D9C32B044132') {
    throw 'O ZIP diverge do backup verificado.'
}
[IO.Compression.ZipFile]::ExtractToDirectory($zip, $alvo)
node --test .omp/labs/piloto-integridade/verify-artifact.test.mjs
node .omp/labs/f3-runtime/install/bin/factory.mjs summary .omp/labs/piloto-integridade f3-integridade
node .omp/labs/f3-runtime/install/bin/factory.mjs status .omp/labs/piloto-integridade f3-integridade
```

Na recuperação verificada, o teste passou e a síntese informou `delivery.status` igual a `APPROVED` para a revisão `7c87622` do G3.

Se a revisão estiver desatualizada, preserve as mudanças e repita os controles afetados antes de reutilizá-la. O piloto já consumiu a entrega. Não há motivo para reenviar as atribuições.

### Como voltar ao UsefulSkills 0.5.0

1. Suspenda novos envios e reconcilie atribuições abertas. Preserve o alvo inteiro, inclusive `.factory/runs`, e os registros da Fábrica. Mantenha o manifesto e os backups de `.factory-install` no destino até concluir a reversão.
2. Em cópia isolada, confira a instalação do UsefulSkills com seu `install.mjs --check`. Reverta a instalação da Fábrica pelo instalador da mesma versão com `--dest CAMINHO_DA_COPIA --rollback`. Confira os arquivos preservados e repita a verificação do UsefulSkills.
3. Recupere o código e os testes em uma árvore de trabalho separada. Guarde o histórico da Fábrica intacto ao lado dessa árvore. Rode o teste e compare o inventário obtido com `quality.mjs capture` do UsefulSkills com a revisão aprovada.
4. Para uma futura entrega Git, produza as evidências de qualidade e o contexto independente exigidos pelo fluxo anterior na árvore recuperada. A aprovação local da Fábrica não autoriza publicação.

O ensaio de retorno (`F3/return.json`) usou o projeto copiado e um perfil temporário em `.omp/labs/retorno-f3/`. O instalador removeu os 160 arquivos da instalação de teste e preservou o arquivo adicional. Os 137 arquivos do perfil antigo e os 50 da cópia do piloto, incluindo histórico, permaneceram idênticos. O teste passou (`F3/return-test.tap`) e a captura antiga dos dois arquivos (`F3/legacy-work.json`) reproduziu exatamente a revisão `7c87622`.

O Ship do UsefulSkills bloqueou o planejamento (`F3/legacy-local.log`) sem relatório próprio. O controle adicional com a entrega anterior da F2 também recusou o relatório de outra revisão. Incluir `.factory/runs` muda o inventário do fluxo antigo. A prova cobre a recuperação dos arquivos, teste e inventário, sem migração automática de aprovações, publicação ou mudança do perfil real.

## G3 · Decisão do responsável pelo produto

**Aprovado em 13/12/2026.** Na decisão Q5, opção A (`G3.json`), o responsável pelo produto adotou a Fábrica 0.1.0 para demandas locais acompanhadas nos ambientes validados em G2. O UsefulSkills 0.5.0 permanece disponível para retorno e para atividades fora desse escopo. O GitHub privado e o host Linux isolado permanecem referências de laboratório. A decisão não autoriza implantação em produção, distribuição pública ou substituição do perfil real.

As tarefas T-023 e T-024 encerram o plano. Na próxima demanda comparável, recomenda-se conferir se os revisores conseguem ler a versão inicial antes de distribuir a revisão. Nenhuma melhoria comportamental foi iniciada.
