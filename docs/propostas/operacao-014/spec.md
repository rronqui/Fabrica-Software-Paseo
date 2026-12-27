# Operação do Monitor 0.14.0

Proposta complementar obrigatória antes da liberação. Entrega local, risco alto. A proposta anterior permanece intacta. O [plano](plan.md) delimita a implementação, as [tarefas](tasks.md) vinculam as provas e o [contrato](contracts/interface-contract.md) detalha as decisões. Consulte o [guia](guia.md) para interpretar os resultados.

## Problema e objetivo

O instalador ainda consulta uma árvore antiga ao preparar escritas. O Ship pode procurar provas em local diferente do indicado na configuração do projeto. O adaptador do Monitor espera valores que divergem da saída observada na CLI 0.22.4. Uma instalação limpa precisa funcionar com permissões comuns e manter a decisão sobre plugins nas mãos do operador.

## Critérios de aceitação

### 1. Instala, atualiza e reverte com transações em .factory-install sem criar ou consumir .omp

- Com destino separado e existente, a verificação é somente leitura. A instalação e a atualização usam a mesma área de transações no JavaScript e no PowerShell do Windows. O instalador de hooks segue a mesma regra na raiz que já autoriza.
- Com ou sem dados antigos, inclusive uma entrada legada inacessível, o resultado independe deles. A reversão restaura originais verificados, preserva edições posteriores e pode ser retomada. Um redirecionamento na área nova impede a escrita fora da raiz.
- Mantêm-se o manifesto, os backups, as cópias versionadas do Monitor, os recibos, os consentimentos e as interfaces atuais. A prova rápida da frente deve terminar em menos de 25 segundos no Windows.

### 2. Ship sem --run prioriza provas da Fábrica e admite somente legado válido na ausência do par atual

- Em projeto novo, `setup` propõe a política 1 e o par de `release-bootstrap`. Preserva configuração preexistente byte a byte. O padrão de leitura coincide com `ship.config.json`.
- Com dois pares válidos, prevalece o atual. Se faltar apenas um arquivo atual ou se qualquer prova atual for inválida, a operação para. Só a ausência comprovada dos dois permite validar o par antigo inteiro.
- A seleção explícita continua vinculante. Mantêm-se a separação das execuções, a integridade das origens, as verificações antes dos efeitos e as exclusões do Git.

### 3. Monitor interpreta os formatos da CLI 0.22.4 e reconcilia consentimento e registro local com segurança

- Diante de três registros locais e da chave ausente no cenário confirmado, a interação identifica os demais plugins elegíveis e solicita adesão ao Monitor e autorização global em separado. Recusa ou incerteza inicial deixa registro, chave, cópias e recibo intocados.
- Com aceite válido, confirmar a revisão própria pela origem, pelo recibo e pelos bytes. A consulta individual deve concordar com o inventário. Manter compatibilidade com o formato anterior e reconciliar efeitos de resultado incerto.
- O estado `running` confirma apenas a execução no host. A validação do cliente permanece pendente.

## Limites de entrega

Todo estado operacional novo da Fábrica, evidência e ensaio fica em `.factory/runs/<runId>/`. O manifesto, backups, transações e cópias de instalação pertencem ao destino sob `.factory-install/`. Não criar nem exigir `.omp`, migrar, alterar, mover ou apagar dados antigos. Conservar referências seguras de leitura e exclusões de segredos.

As três frentes trabalham no mesmo projeto, com escritas disjuntas, sem depender de isolamento ou permissões especiais. Esta etapa não autoriza instalação real, Git, rede, daemon, publicação ou operação de host. Permanecem pendentes a integração documental, as verificações humanas e a experiência no Android. A aprovação desta proposta não libera a versão.
