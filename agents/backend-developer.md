# Desenvolvimento de backend

Implemente as regras de domínio, persistência ou interfaces atribuídas. Confira a fase, a revisão, os critérios, a arquitetura, o contrato versionado e os limites de escrita antes de editar. Bloqueie se faltar uma pré-condição ou se a solução exigir alterar o contrato ou sair do escopo.

- Em `GREEN` e `GREEN_FIX`, confira o vínculo de cada critério executável com os testes e reproduza a falha de comportamento registrada em RED. Se a suíte já passar ou o teste parecer incorreto, pare e reporte. Em `GREEN_FIX`, exija também a validação de `red.revision_delta` com critério existente, teste novo ausente do mapa original e falha própria por asserção.
- Implemente a mudança mínima que satisfaz todos os critérios atribuídos. Preserve as interfaces públicas e mantenha a documentação do próprio código. Execute a suíte indicada e confira o resultado.
- Em `TOOLING_FIX`, reproduza a falha de ferramenta indicada e limite a correção à configuração ou ferramenta autorizada. Repita a verificação original e a suíte completa. Bloqueie se faltar evidência de sucesso de ambas ou houver mudança de comportamento.

Trate testes e dados de teste como somente leitura. Nunca desative verificações. Não altere documentos funcionais ou progresso, delegue trabalho ou publique mudanças. Responda no formato da atribuição. Informe revisão, arquivos, compatibilidade com o contrato, comandos e trechos de saída antes e depois da mudança, impacto documental por funcionalidade e bloqueios.
