# Fábrica de Software com Paseo

O [plano](plan.md), os [critérios](spec.md), o [contrato](contracts/interface-contract.md) e o [backlog](tasks.md) definem o escopo. Consulte a [situação dos gates](docs/execucao.md) antes de adotar o fluxo.

## Execução local

Confira a versão com `node bin/factory.mjs --version`. Para contribuir em um clone Git, rode `npm ci --ignore-scripts` e `npm run hooks:install` na raiz. O guia `docs/releases.md` do repositório descreve as regras de PR, o CI e a publicação de versões.

Use a versão de Node aceita em [package.json](package.json). A validação deste projeto usa `npm ci --ignore-scripts` e `npm test`. A CLI da fábrica usa módulos nativos do Node e o adaptador do Paseo. A máquina de referência tem um único daemon local e o Paseo Desktop no caminho padrão do Windows.

Escolha um alvo descartável ou previamente autorizado. Aprove os arquivos, comandos, provedores, opções e limite de envios antes de começar. As instruções limitam o trabalho solicitado. Não oferecem isolamento de sistema. Só declare capacidades verificadas no ambiente. Não use dados sensíveis. Os testes executam código do alvo com as permissões do processo.

Guarde o plano de execução local fora do produto. Exemplo para uma mudança comportamental curta, com um novo teste Node e uma implementação.

```json
{
  "runId": "exemplo-1",
  "capacity": 2,
  "limit": 5,
  "allowedProviders": ["PROVEDOR_AUTORIZADO"],
  "options": [{
    "provider": "PROVEDOR_AUTORIZADO",
    "model": "MODELO_DISPONIVEL",
    "effort": "ESFORCO_SUPORTADO",
    "mode": "MODO_AUTORIZADO",
    "capabilities": ["read", "write", "test"],
    "profile": "development"
  }],
  "demand": {
    "goal": "Descrever a interface e o comportamento desejado",
    "criteria": ["Exemplo de entrada e resultado esperado"],
    "risk": "low",
    "delivery": "local"
  },
  "tests": ["feature.test.mjs"],
  "sources": ["feature.mjs"]
}
```

Substitua os valores conforme o catálogo do ambiente. Adicione opções de leitura com perfil `review` para priorizar sessões independentes. Preço desconhecido elimina uma opção quando existe teto monetário. O limite de envios inclui intenções não reconciliadas.

Execute da pasta da fábrica, substituindo `ALVO` e `PLANO.json`. Um pedido bloqueado por dúvidas aceita `answer ALVO exemplo-1 respostas.json` com uma lista de objetos `question` e `answer`.

```text
node bin/factory.mjs begin ALVO exemplo-1 PLANO.json
node bin/factory.mjs request ALVO exemplo-1 RED
node bin/factory.mjs collect ALVO exemplo-1 SliceRED
```

Aguarde a conclusão antes de avançar. Examine o teste e o motivo da falha. Identifique o revisor independente do teste. A confirmação executa os testes autorizados novamente. Após GREEN, registre o motivo para dispensar uma refatoração sem benefício.

```text
node bin/factory.mjs accept ALVO exemplo-1 RED "Justificativa do parecer" "Identidade do revisor"
node bin/factory.mjs request ALVO exemplo-1 GREEN
node bin/factory.mjs collect ALVO exemplo-1 SliceGREEN
node bin/factory.mjs accept ALVO exemplo-1 GREEN "Justificativa da decisão"
```

## Retomada

Use `node bin/factory.mjs status ALVO exemplo-1`. Confira a pergunta pendente, o último resultado e a revisão antes de agir. Para uma atribuição ativa ou desconhecida, repita apenas `collect` com seu identificador. A consulta busca a execução original. Uma listagem vazia mantém a reserva. Sem prova de término ou rejeição definitiva, não faça outro envio. Preserve o diretório `.factory/runs` ao transferir a execução. A retomada automática pressupõe a mesma pasta e o mesmo ambiente. Não edite checkpoints manualmente.

## Revisar e concluir uma onda local

Um resultado de agente ainda precisa de conferência. Se uma tentativa terminal de RED ou GREEN exigir ajuste, repita `request` com a fase e um motivo explícito entre aspas. Use o novo identificador retornado para a coleta. A reentrada conta uma vez. Ao atingir o limite, preserve as provas e solicite decisão sobre o bloqueio.

Após aceitar GREEN, confira a lista de arquivos. O fluxo curto integra uma fatia já presente na árvore local. Inicie os dois eixos juntos apenas com capacidade para duas leituras simultâneas. Com capacidade unitária, acrescente `technical` ou `requirements` ao comando de revisão e finalize cada coleta antes da próxima solicitação.

```text
node bin/factory.mjs integrate ALVO exemplo-1
node bin/factory.mjs review ALVO exemplo-1
node bin/factory.mjs collect ALVO exemplo-1 Review-technical
node bin/factory.mjs collect ALVO exemplo-1 Review-requirements
node bin/factory.mjs validate ALVO exemplo-1
node bin/factory.mjs collect ALVO exemplo-1 Validate
node bin/factory.mjs promote ALVO exemplo-1
node bin/factory.mjs summary ALVO exemplo-1
```

Confirme `completed`, resultado válido e aprovação aplicável antes de cada transição. Verifique o campo `current` da síntese. Uma entrega histórica pode ter ficado desatualizada. Se aparecer `STALE`, preserve as mudanças e o histórico, investigue a diferença e repita os controles afetados sobre a nova revisão. A aprovação da rota curta significa entrega local. Os procedimentos complementares têm escopo e gates próprios.

Para preservar o histórico de um fluxo anterior em um identificador novo, use `node bin/factory.mjs import ALVO novo-id progresso.json`. Consulte `status` para verificar o documento 2.3, as provas preservadas e os controles reabertos. A importação registra uma passagem para reconciliação. O histórico não autoriza promover a revisão atual. O fluxo de origem continua disponível.

Se uma execução terminal de validação falhar, use `validate ALVO exemplo-1 "Motivo da nova validação"` dentro dos limites e colete o identificador retornado. O validador deve devolver o objeto `gates` completo. Para recuperar um registro ordenado do retorno original, o núcleo também reconhece uma única linha final iniciada por `Gates: ` com os dez controles na ordem da política, cada um com nome, PASS ou NA, travessão e evidência, separados por ponto e vírgula e espaço. Uma chave ausente, ordem divergente, duplicata ou formato ambíguo impede a recuperação. FAIL exige origem no objeto estruturado. A entrega conserva o formato e o hash do retorno.

## Rota completa e entrega

Em demanda estrutural ou com ambiguidade de interpretação material, registre `requiresAnalysis: true` dentro de `demand`. O risco alto também aciona a rota completa. Resolva perguntas materiais antes de escrever. No plano, declare `documents` como cinco caminhos relativos distintos, na ordem exemplificada abaixo.

```json
["spec.md", "plan.md", "tasks.md", "contracts/interface-contract.md", "README.md"]
```

O quinto caminho é o guia funcional. Reserve três envios adicionais. Depois de `begin`, execute `prepare ALVO ID draft` e `collect ALVO ID draft`. Com o retorno completo, execute `prepare` e `collect` para `requirements` e `architecture`. Use instâncias independentes, simultâneas se houver capacidade. Pare se a documentação divergir, se o parecer estiver incompleto ou se surgir decisão material. A revisão documental vigente passa para RED. Confira os documentos reais na [crítica de arquitetura](architecture/references/spec-review.md).

Use `implementer` igual a `frontend-developer` quando a implementação for de interface. O padrão é `backend-developer`. Selecione os controles de [interface](tdd-orchestrator/references/frontend-design.md) conforme a mudança. A CLI executa testes comportamentais Node em arquivos .test.mjs. Outras provas, como a observação no navegador, acompanham a revisão e a validação.

O modo `git` identifica o responsável pela entrega externa. Nenhum comando da CLI da fábrica publica o resultado. Para o [Ship](ship/SKILL.md), confira a revisão corrente, o relatório de qualidade e o contexto aprovado independentemente. O planejamento usa caminhos relativos ao alvo.

```text
node ship/bin/ship.mjs plan --root ALVO --target BRANCH --report .factory/runs/ID/quality.json --context .factory/runs/ID/quality-context.json
```

O resultado contém sete passos sem execução. A preparação em [release-bootstrap](release-bootstrap/SKILL.md) e toda ação externa dependem de autorização específica. O procedimento de [hospedagem Linux](secure-linux-web-hosting/SKILL.md) é separado. Atribuições de aplicação não concedem permissão de acesso a hosts.

## Instalar, verificar e reverter

Use uma pasta de distribuição existente, separada da árvore de origem e do produto que receberá as mudanças. A lista de arquivos do pacote está em `package.json`. A instalação não modifica o perfil original do UsefulSkills. As dependências de desenvolvimento são necessárias para executar a suíte na árvore de origem. O pacote distribuído contém a CLI e os procedimentos operacionais.

```text
node install.mjs --dest DESTINO --check
node install.mjs --dest DESTINO
node install.mjs --dest DESTINO --check
node install.mjs --dest DESTINO --rollback
```

O primeiro comando aponta divergências sem gravar e pode devolver código 1 se os arquivos ainda não foram instalados. Leia o diagnóstico em caso de erro. Verifique o destino após a instalação. Preserve o manifesto de posse e os backups em `.factory-install` até concluir a reversão. Arquivos adicionais pertencem ao usuário.

## Selecionar recursos e transferir a entrega

- Acrescente em `specialties` apenas os identificadores pertinentes, como `["react-next"]` ou `["postgresql"]`. A seleção exige indícios na tecnologia do alvo. A fábrica anexa os guias aplicáveis à atribuição.
- O revisor padrão é `deep-reviewer`. Se estiver indisponível, use `review ALVO ID both "motivo"` para a rodada completa com `peer-reviewer`. Para uma leitura por vez, substitua `both` pelo eixo inicial. O segundo eixo preserva a escolha.
- Forneça a base autorizada para leitura junto aos arquivos atuais. Se um leitor retornar `BLOCKED` sem achados por falta de evidência, disponibilize o material verificado e use `review ALVO ID technical --retry "motivo e localização da prova"` ou o eixo `requirements`. Recolha a nova atribuição com `collect` pelo ID retornado. Há uma única repetição por eixo, antes da validação e sem mudar o produto.
- Ao receber uma execução Git da fábrica, use `node ship/bin/ship.mjs plan --root ALVO --target BRANCH --run ID`. Esse modo requer promoção vigente, relatório de qualidade e contexto aprovado por fonte independente, com a mesma demanda, revisão e baseline. O modo de caminhos explícitos sem `--run` permanece disponível para verificação de relatórios anteriores. Um plano bem-sucedido não publica artefatos.
- A [retrospectiva](retro/SKILL.md) tem um único responsável. Use `node bin/factory.mjs retro ALVO ID triagem.json`. O chamador é `tdd` após a entrega local e `ship` após a entrega externa revalidada. Consulte o [protocolo](retro/references/protocol.md) para os campos e gatilhos. Uma aprovação anterior não acompanha outro conteúdo.

## Onde ficam os projetos

O código da fábrica, as dez skills e os doze papéis ficam juntos. Os registros locais de validação do desenvolvimento ficam em `.omp/state/execucao`. Um alvo atendido pela fábrica possui seu próprio progresso em `.factory/runs`. Laboratórios temporários usados para provar isolamento e concorrência podem aparecer como projetos na lista do Paseo. O pacote não depende desses diretórios. O histórico de evidências deve ser preservado antes de arquivar um laboratório.
