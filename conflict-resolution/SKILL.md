---
name: conflict-resolution
description: Resolve conflitos de merge e rebase pela intenção de cada lado. Valida os hunks combinados, obtém revisão da revisão resolvida e preserva o estado retomável quando houver bloqueio.
---

# Resolução de conflitos Git

Confirme o repositório, a operação já iniciada e a autorização do chamador. Comece por `git status --short`, `git ls-files -u`, histórico e diffs. Se houver mudanças locais não relacionadas em risco, preserve-as e registre o bloqueio antes de editar. Mantenha a operação ativa para retomada e exclua abort, reset e stash automáticos do procedimento. Fetch, commit, push, publicação e merge remoto exigem a autorização aplicável do [contrato de execução](../contracts/interface-contract.md).

## Resolver e validar cada conflito

1. Leia a base e ambos os lados no índice, seus commits e, quando acessíveis no escopo, os requisitos, PRs ou issues correspondentes. Em rebase, identifique os lados pelo conteúdo e histórico, pois a interpretação de `ours` e `theirs` difere do merge. Registre o objetivo de cada lado por hunk.
2. Preserve os dois objetivos quando compatíveis. Se houver incompatibilidade e o requisito não resolver a precedência, mantenha o hunk aberto e encaminhe a decisão ao responsável. Falha de teste introduzida por conflito semântico volta ao dono da implementação com a regressão correspondente.
3. Inspecione o diff e faça stage somente dos caminhos resolvidos. Confira `git ls-files -u`, `git diff --cached --check`, `git diff --check`, `git diff --cached` e `git status --short`. Em cada ponto de resolução, rode as verificações que comprovem as intenções preservadas e os controles aplicáveis da [política de qualidade](../tdd-orchestrator/references/quality-policy.md). Registre comando, resultado e revisão. Bloqueie se houver conflito, falha, prova em falta ou conteúdo fora do escopo.

## Continuar a operação e revisar

- **Merge.** Fixe a revisão do conteúdo resolvido antes do commit, incluindo a identidade do índice e o inventário observado de arquivos preparados, não preparados e não rastreados. Solicite [revisão independente](../deep-review/SKILL.md) técnica e de requisitos dessa revisão. Depois de aprovada, revalide o índice e a operação ativa, execute `git commit` autorizado e confirme que a árvore do commit corresponde à aprovada. Guarde o SHA criado separadamente da revisão analisada.
- **Rebase.** Após validar cada resolução preparada, execute `git rebase --continue` autorizado. Reavalie a saída e o estado real do Git. Se o Git parar no commit seguinte por novo conflito, resolva e valide o novo hunk. Quando a operação terminar e não houver commits pendentes, confira a árvore terminal e obtenha revisão independente dessa revisão. Uma falha de continuação sem causa confirmada mantém o bloqueio.

Registre `reviewed_revision` para o parecer e `resolved_revision` para o conteúdo combinado. Ambos devem coincidir com o snapshot que o parecer cobre. Um check pendente, parecer antigo, ausência de independência ou P0/P1 aberto impede o fechamento. Preserve P2/P3 com sua disposição aplicável. `resultingGitOperation` identifica a finalização observada no Git, `git commit` para merge ou a última continuação do rebase. Push só pode ocorrer depois do fechamento e com autorização própria. Para PR cujo chamador exige integrar a base por merge, preserve a política da branch.

## Bloquear e retomar

Em `BLOCKED`, deixe a operação observável no Git. Registre fase, operação, revisão observada, caminhos e hunks, tentativa, comandos e resultados redigidos, verificações pendentes, causa, decisão necessária, responsável e próxima ação permitida. Uma verificação falha encaminha o diagnóstico ao dono da implementação. Preserve o histórico de `reviewed_revision`, `resolved_revision`, `resultingGitOperation` e `nextGitOperation`; use valor nulo para resultados ainda ausentes. Registre a operação seguinte como planejada até obter o resultado real.

Redija todos os campos antes de gravar ou transportar. Se a evidência ou decisão pendente estiver ausente, ou se a redação não puder ser verificada, conserve o bloqueio e registre a lacuna sem propagar o material sensível. Na retomada, releia o registro e o estado real do Git. Revalide o índice, os hunks, a operação e os resultados já observados, preserve as tentativas e incremente a retomada no estado do chamador. Se houver divergência, reconcilie antes de editar. Repita apenas as provas invalidadas. O núcleo governa a transição da [fatia TDD](../tdd-orchestrator/SKILL.md) quando aplicável.

[Origem e licença](SOURCE.md)
