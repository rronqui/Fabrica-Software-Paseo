# Como manter a documentação atualizada

[Início](../README.md) · [Contribuição](../CONTRIBUTING.md) · [Política de qualidade](../tdd-orchestrator/references/quality-policy.md)

Em cada demanda, identifique o que o leitor precisará fazer ou entender de outra maneira. Atualize a fonte responsável pela informação e confira os caminhos que levam até ela. Uma refatoração que preserva o uso pode dispensar alterações nos guias. Registre o motivo e a prova.

## Onde atualizar

| O que mudou | Fonte de referência | O que conferir |
| --- | --- | --- |
| Capacidade ou limite do produto | [Catálogo](catalogo.md) e [especificação](../spec.md) | Comportamento implementado, permissões e exemplos. Avalie o destaque nos dois READMEs. |
| Comando, argumento ou saída | [CLI](cli.md) | Execute o exemplo e confira efeitos, erros e retomada. |
| Instalação, cadastro ou migração | [Instalação](installation.md) e [recuperação](recovery.md) | Requisitos, compatibilidade, passos de atualização e retorno. |
| Integração, estado ou contrato | [Arquitetura](arquitetura.md) e [contrato](../contracts/interface-contract.md) | Consumidores, formatos aceitos e limites de autorização. |
| Interface ou acompanhamento | [Paseo](paseo.md) e [métricas](metrics.md) | Compare imagens e instruções com uma execução usando dados fictícios. |
| Publicação e histórico | [Releases](https://github.com/rronqui/Fabrica-Software-Paseo/releases/latest) e [changelog](https://github.com/rronqui/Fabrica-Software-Paseo/blob/main/CHANGELOG.md) | Na publicação, confira a tag, o commit e o pacote pelo [fluxo de entrega](releases.md). |
| Planos futuros | [Roadmap](../ROADMAP.md) | Separe o que está planejado do que já pode ser usado. |

A versão da cópia em uso vem de [package.json](../package.json). Confira com `node bin/factory.mjs --version`. A última publicação pode diferir da branch principal. Use o link permanente do GitHub para a release mais recente. Reserve números de versão para requisitos, exemplos de formato, compatibilidade e histórico.

## Do pedido à entrega

1. **Planejamento.** Em `plan.documentation`, indique os guias possivelmente afetados, o que verificar e como reproduzir o uso. Inclua um critério verificável quando houver mudança para o leitor.
2. **Implementação.** Atualize os documentos junto com a mudança. No relatório de qualidade, classifique cada caminho em `changes` e informe o motivo. Para `functional`, associe funcionalidades, critérios, testes e documentos atualizados. Para `none`, explique o que permanece igual. Corrigir um defeito também exige conferir se a orientação anterior estava correta.
3. **Revisão.** O revisor de requisitos compara promessas, limites e resultados nos dois idiomas. O técnico confere exemplos, links, permissões e compatibilidade com a revisão proposta. Ambos registram evidências ou divergências.
4. **Validação.** Execute os testes pertinentes da [contribuição](../CONTRIBUTING.md). Confira manualmente destinos externos, renderização e equivalência de sentido. Registre o que foi executado e as limitações. Os testes locais funcionam sem consultar a rede.
5. **Entrega.** Resuma no PR os documentos afetados e a verificação, ou justifique por que o uso permanece igual. O Ship confere o relatório, a revisão independente e os controles da revisão atual. Divergências que impedem o uso correto precisam de correção antes da entrega. Registre recorrências relevantes na retrospectiva do produto.

## Como escrever as páginas de entrada

- Mantenha [português](../README.md) e [inglês](../README.en.md) equivalentes em finalidade, requisitos, comandos, resultados esperados, custos e decisões humanas. Traduza os textos e preserve identificadores reais.
- Comece pela utilidade e pela primeira experiência offline. Mostre um pedido concreto no Paseo. Deixe opções avançadas nos guias e preserve os atalhos publicados quando mover uma seção.
- Use o banner do projeto, títulos curtos, texto alternativo e exemplos legíveis em celular e computador, nos temas claro e escuro. Não dependa de imagens externas para comunicar a versão.
- Não exponha dados de sessões, perfis ou credenciais. Só anuncie capacidades entregues e resultados medidos, com as limitações da evidência.

## Verificação antes de concluir

Na raiz do projeto, execute `node --test tests/documentation.test.mjs tests/package.test.mjs tests/package-routing.test.mjs tests/v012-distribuicao.test.mjs`. O conjunto verifica a cópia instalada, a demonstração, links locais, comandos compartilhados e a presença da política. O CI também executa esses testes. A conferência do sentido dos textos continua sob revisão humana ou de agente independente.

Um registro útil no PR pode dizer “Atualizei a CLI e os exemplos nos dois idiomas. Executei o exemplo com perfil descartável e conferi a saída”. Para uma alteração interna, identifique a prova que confirma a ausência de impacto, como “A ordenação interna mudou. Os testes de contrato confirmam a mesma entrada e a mesma saída”.
