# Fábrica 0.11.0 · Revisão 3

**Decisão de arquitetura consolidada em 22 de dezembro de 2026.** Base do estudo em 0.10.0, revisão `7cf8f08`. Codex, Claude Opus 5.5 e Gemini Neon aprovaram por unanimidade o desenho corrigido na terceira rodada. O voto autoriza a passagem à especificação. A implementação, a homologação e a publicação permanecem fora desta entrega.

> A Fábrica deverá funcionar sem depender de isolamento ou de permissões especiais de leitura, escrita e execução.

A decisão segue a [diretriz permanente](../../AGENTS.md). O núcleo lê uma política pessoal, organiza fatias independentes, ajusta vagas e comprova a integração. O operador continua responsável pelo objetivo, critérios, risco, dados e escopo autorizado. Modelos, esforços, faixas e decisões recorrentes deixam de depender de instruções complementares.

## O que mudou desde a revisão 2

| Decisão do comitê | Motivo e consequência |
|---|---|
| Derivar o orçamento das fatias do plano | Eliminar a contagem manual evita divergência entre tarefas declaradas e trabalho executável. As novas faixas cobrem inclusive a rota completa. Não ampliar limites existentes. |
| Manter o diretório comum como padrão e exigir escolha explícita de worktrees | Uma heurística não garante que arquivos ignorados, dependências e serviços estejam disponíveis em outra árvore. Sem Git, a operação continua possível. |
| No diretório comum, preparar propostas em paralelo e aplicar uma por vez | Descontar a união das escritas permitiria atribuir a B uma alteração feita por A. Um integrador verifica o conteúdo e executa as provas por fatia. Evitam-se uma cópia executável obrigatória e respostas com arquivos inteiros. |
| Em Git, usar uma candidata e uma árvore por fatia ativa | Os autores editam e testam em paralelo. A candidata reproduz os resultados já aceitos. Só o conteúdo integrado, revisado e validado pode chegar à pasta original. |
| Usar um diário de aplicação nos dois modos | A criação de um arquivo pode coincidir com uma edição do usuário. Diante de dúvida, conservar base, versão atual e proposta. Recuperar apenas passos comprovados. |
| Ajustar automaticamente a capacidade inicial a partir de ondas reais | Comparar capacidades iniciais nunca exercitadas impediria o aprendizado. A ocupação bem-sucedida já observada fornece a amostra, sem experimentos aleatórios. |
| Preservar a escolha declarada de modelos | O histórico não muda destinos. Qualidade e esforço são distintos. Um perfil obrigatório não admite redução de esforço. |
| Migrar por guia | Evitar um conversor de scripts pessoais. Não criar exceções por ID, estimativas de custo, novos serviços, estruturas de isolamento ou configuração paralela. |

## Arquitetura escolhida

```mermaid
flowchart TD
  P[Política pessoal e plano] --> R[Resolver política e orçamento]
  H[Histórico local elegível] --> R
  R --> A[Selecionar fatias e vagas]
  A --> S[Propostas no diretório comum]
  A --> W[Worktrees explícitos]
  S --> I[Integrador e diário]
  W --> I
  I --> T[Provas individuais e conjuntas]
  T -->|Restam fatias| A
  T -->|Grafo concluído| V[Revisões e validação]
  V --> E[Entrega local verificada]
  E --> H
```

Cada execução escolhe exatamente um dos dois caminhos. O agendador pode aumentar ou reduzir vagas dentro do teto durante a execução. O histórico ajusta apenas o ponto de partida de uma nova execução. Uma revisão nunca aprova o próprio autor.

## Condições para avançar

1. O contrato deve definir a identidade de cada instância de RED e GREEN, preservar a base sem depender do nome `slice` e distinguir a pasta do projeto, a candidata e cada workspace.
2. O diretório comum expõe trabalho intermediário. Propostas, cópias, hashes e recuperação reduzem risco. Não há garantia de atomicidade entre arquivos nem contenção de processos externos. Uma incerteza impede promoção.
3. No piloto, medir reentradas, falhas de integração, tempo total, custo de preparação e uso de reservas. A margem das faixas é uma proposta operacional. Ganhos de eficiência ainda precisam de medição.
4. A liberação exige provas em Windows e Linux, com e sem Git, incluindo interrupções, conflitos, recuperação, compatibilidade e um piloto autorizado do adaptador real.

## Fontes e documentos

- [Especificação e critérios](../../spec.md#v011-spec) · [Contrato normativo](../../contracts/interface-contract.md#v011-contract)
- [Plano técnico e riscos](../../plan.md#v011-plan) · [Trabalho futuro e evidências](../../tasks.md#v011-tasks)
- [Guia de migração e exemplos para revisão](guia-0.11.0.md)

A seção 19 do contrato é a referência de interface da proposta. As definições operacionais detalhadas ali completam o consenso e não foram objeto de uma quarta votação. Os guias e as interfaces publicadas na 0.10.0 permanecem vigentes até uma implementação validada.

**Evidência anterior.** Os ensaios em repositórios descartáveis mostraram que árvores vinculadas podem receber mudanças independentes, que arquivos novos precisam entrar no inventário e que uma prova conjunta pode detectar falha invisível nos testes individuais. Também houve um ensaio de entrega de cinco arquivos com preservação de HEAD, branch e índice. As seleções anteriores de 551 e 177 testes se sobrepõem e exercitaram a versão antiga. Nenhum desses resultados comprova o futuro motor.
