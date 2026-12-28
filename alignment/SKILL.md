---
name: alignment
description: Alinhar objetivo, aceites, risco e modo de entrega antes de implementar ou retomar uma demanda de software.
---

# Alinhamento da demanda

Identifique o alvo original e reserve um ID portátil estável desde o início, inclusive para correção rápida ou release. Se houver demanda em curso, recupere o mesmo ID. Abra ou confira o [registro pelo motor](../docs/cli.md#registro-da-demanda) antes de encaminhar a implementação. A coordenação confirma o checkpoint e o workspace com `track ALVO ID check` e verifica a visibilidade no Monitor do projeto.

1. Registre o objetivo, ao menos um critério verificável, o escopo autorizado e as restrições de dados e permissões. Reaproveite o que a pessoa responsável já decidiu e verifique no projeto os fatos disponíveis.
2. Liste em `questions` somente as decisões materiais abertas que já podem ser respondidas. Apresente a pergunta e a opção recomendada quando houver. Registre cada resposta em `decisions`, com a pergunta original e a resposta recebida. Demanda completa segue diretamente para o fechamento.
3. Classifique uma mudança localizada, reversível e com verificação clara como `low` para usar a rota `short`. Classifique mudanças de risco relevante como `high` para usar a rota `full`, considerando dependências, migração e fronteiras de confiança. Registre no planejamento a razão da classificação. Escolha o modo de entrega separadamente, conforme a autorização da demanda.
4. Passe `goal`, `criteria`, `risk`, `delivery`, `questions` e `decisions` a `align` no [núcleo](../core/alignment.mjs). Ao retomar a mesma demanda, passe o último alinhamento íntegro como segundo argumento. O núcleo conserva respostas confirmadas, reaplica essas respostas às perguntas e mantém as pendências ainda abertas.
5. Registre o resultado no progresso oficial da execução. Com `BLOCKED`, preserve as pendências e aguarde as respostas antes de encaminhar a implementação. Com `READY`, encaminhe os critérios e decisões ao fluxo correspondente, com os controles de qualidade aplicáveis à rota e ao modo.

`align` calcula o alinhamento em memória. Em modo `local`, a entrega ocorre no diretório de trabalho autorizado, sem inicializar Git, abrir issue ou PR, publicar ou instalar ferramentas. Em modo `git`, o fluxo de entrega verifica o repositório e as permissões antes de qualquer efeito externo. [Contrato de execução](../contracts/interface-contract.md).

## Preparar o levantamento local

Antes de fechar o alinhamento, identifique a API, o símbolo ou o contrato no recorte de leitura permitido. Se houver dois cadastros plausíveis, peça um exemplo que os diferencie. A coordenação prepara as [entradas privadas da CLI](../docs/cli.md#v013-analise-local) a partir do pedido, sem exigir JSON do responsável.

- Use memória opcional só no levantamento inicial. Prepare a seleção de fontes na adesão ou revisão. Em cada sessão, confira por canal independente projeto físico, finalidade, digest do manifesto, alcance, reuso, vigência e revogações. Forneça a confirmação só ao processo autorizado. Sem essa prova ou sem índice íntegro, investigue diretamente as fontes permitidas.
- Confira origem, linhas, bytes e vigência antes de usar uma decisão. Leia conflitos e chaves suspensas mesmo com limite de um resultado. Separe hipóteses. Não repita uma pergunta já resolvida por decisão vigente. Preserve conflitos materiais até o responsável decidir, mesmo se o índice desaparecer.
- Com `impact map`, explique consumidores confirmados, lacunas e consequências de recusar uma ampliação. Agrupe as decisões materiais independentes. Registre a pergunta e a resposta em `demand.questions` e `demand.decisions` conforme o fluxo. Confira a autorização de escrita separadamente antes de ampliar o plano.
- Em `READY`, para vincular o mapa, use o plano aprovado sem `impact` em `proposedPlan`. Acrescente `result.impact` a uma cópia privada e confira a prévia. Preserve o original. Preparação e consulta não autorizam reconstrução, abertura ou envio.

Registre só conclusões autorizadas. Nunca encaminhe à execução, ao progresso ou a relatórios o manifesto, o índice, consultas ou trechos. Antes de responder ou retomar, confira a [distribuição compatível](../docs/recovery.md#escolher-a-distribuição-para-retomar). Com mapa congelado, uma decisão divergente exige plano sucessor.

[Origem e licença](SOURCE.md).

Em mudanças estruturais, use a [leitura independente](references/comprehension-review.md), o [domínio](references/domain-modeling.md) e a [rota de decisão](references/routing-and-persistence.md) conforme o risco. Ao manter este pacote, consulte [escrita para agentes](references/writing-for-agents.md).
