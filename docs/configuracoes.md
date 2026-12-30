# Configurar a Fábrica por projeto

O editor requer Paseo 0.23.0 ou superior e um cadastro pessoal válido da Fábrica. O [instalador](installation.md#configurar-o-editor-no-paseo) prepara o plugin automaticamente. O host precisa identificar a conta e confirmar gestão do daemon e acesso ao workspace. Os valores pertencem ao perfil do sistema no host. Contas autorizadas no mesmo perfil compartilham o resultado.

No projeto desejado, abra **Configurar Fábrica neste projeto** pelo painel do workspace ou pela Central de Comandos. No Android confira a autorização local em Configurações → Plugins. O Monitor pode ficar desligado. Confira o projeto antes de editar. Comece com um perfil rápido ou com os campos individuais. Revise as diferenças e os efeitos sobre demandas abertas, depois confirme. Em conflito, releia as mudanças e confirme o novo rascunho.

## Usar vários provedores no mesmo projeto

Em **Modelos e dados → Provedores permitidos**, confira os provedores do Paseo. Toque em um provedor já cadastrado e disponível para voltar a incluí-lo no rascunho. Para um provedor novo, escolha também o modelo e o esforço e, quando solicitado, confirme a autorização. Só a combinação aprovada recebe a permissão. Os outros provedores permanecem disponíveis. A autorização é imediata e as escolhas de configuração entram no rascunho.

Para retirar um provedor, toque nele na lista. Mesmo sem oferta confirmada, é possível restringir o uso. Se houver uma escolha vinculada, ajuste-a primeiro. Se um perfil listar o provedor explicitamente, retire-o primeiro em **Atividades e risco → Avançado → perfil indicado → Provedores permitidos**. Mantenha pelo menos um provedor permitido.

Em **Atividades e risco**, abra uma atividade e toque em **Trocar provedor, modelo ou esforço**. A lista considera os provedores permitidos no rascunho para o projeto e o perfil. Selecione um deles para filtrar os modelos. Ao abrir um modelo, escolha entre os esforços que ele anuncia. Use **Adicionar provedor** para consultar os demais. Uma regra obrigatória da pasta continua valendo.

Você pode escolher um provedor para **Requisitos**, outro para **Validação** e um terceiro para **Teste RED**. Se necessário, use **Verificar e incluir no perfil**. Revise o conjunto antes de aplicar ao projeto. A estratégia equilibrada usa preferências e admite alternativas. A estratégia fixa exige o destino escolhido. A rota curta omite Requisitos.

## Consultar a oferta e fazer uma escolha

1. Em **Modelos e dados**, abra **Disponíveis para este projeto**. Confira o risco, a classe de dados e a rota da simulação. No modo avançado, varie esses parâmetros e observe quais atividades admitem cada destino. Um bloqueio pode vir da oferta, da classe, do custo ou de uma restrição do perfil.
2. Em **Atividades e risco**, escolha o risco e toque na atividade, por exemplo **Requisitos**. Selecione uma opção já cadastrada ou use **Trocar provedor, modelo ou esforço**. Escolha o provedor, o modelo e o esforço oferecidos pelo Paseo. Se faltar autorização, siga os passos abaixo.
3. Confira o efeito no rascunho. Na estratégia equilibrada, o motor considera primeiro a preferência da demanda, depois as da atividade, do projeto e do cadastro pessoal, seguidas do padrão. Escolher um ID específico no lugar de critérios gerais restringe a preferência. Para um lote, confira quais atividades admitem a escolha antes de substituir os campos.
4. Revise as alterações e confirme no projeto. A simulação mostra uma hipótese para o perfil e os dados indicados. As atividades elegíveis descrevem possibilidades estruturais. A demanda real pode impor outros limites e o despacho volta a consultar a oferta.

**Explorar Paseo** inclui modelos sem cadastro. A lista de modos pertence ao provedor. O editor só libera o modo padrão cujo ID consegue confirmar para o despacho com a CLI 0.23.0. Um esforço ausente ou uma lista vazia fica sem comprovação. Consulte a oferta sem inferir um valor pelo nome. O ID externo mantém barras, dois-pontos, letras maiúsculas e variantes como `modelo[1m]`. Use o ID exato.

| O que aparece | Como prosseguir |
| --- | --- |
| Consulta recente e coleta antiga | Confira os dois horários. Acima de 15 minutos ou sem horário válido, use **Atualizar** no provedor. Se o Paseo mantiver a mesma coleta antiga, aguarde dados atuais antes de fazer uma escolha nova. |
| Oferta parcial ou provedor indisponível | Consulte os provedores íntegros. Tente atualizar o provedor afetado depois de 10 segundos. Uma captura antiga pode ficar visível por até cinco minutos com aviso após falha transitória. |
| Somente cadastro | Confira a versão do editor, a conexão e as permissões. A lista pessoal sozinha não comprova disponibilidade. |
| A oferta mudou | Confira modelo, esforço e modo antes de revisar novamente. Para retirar uma preferência ou restringir acesso, o motor só exige consulta se a mudança também habilitar opções. |
| Conflito ou resposta perdida | Releia a política e verifique o resultado da operação antes de tentar de novo. Uma alteração concorrente exige nova revisão. |

## Cadastrar uma combinação no projeto

Se uma combinação já existe no cadastro pessoal e a política pessoal exclui o provedor, mudar apenas o perfil de risco não a libera. Escolha outra combinação. A autorização local é para combinações novas e não duplica um destino herdado.

O proprietário pode fazer a troca inteira pelo editor. Toque em **ⓘ** junto ao campo para saber o que muda. Toque de novo para recolher. **Essencial** mostra os ajustes mais usados. **Avançado** dá acesso aos demais controles.

1. Na atividade, depois de escolher a combinação, indique a **Qualidade declarada** e confira os dados que poderão ser enviados. Se necessário, abra **Serviço, validade e preço**. A validade sugerida é de 30 dias. Um teto de custo exige preço comparável.
2. Toque em **Revisar autorização** e confira o projeto e a combinação. **Confirmar autorização** autoriza imediatamente sua conta neste projeto e nas árvores vinculadas. Descartar o rascunho depois disso mantém a autorização.
3. Confira as mudanças propostas para o cadastro, o perfil de risco e a atividade. Toque em **Revisar alterações** e **Aplicar ao projeto**. O motor passa a ler a nova configuração. Use **Simular no motor** para conferir o resultado previsto.

Em **Modelos e dados → Avançado → Gerenciar autorizações**, revise e confirme uma revogação ou renove uma autorização vencida ou revogada. A revogação é imediata e pode interromper o uso de um modelo em demandas abertas. Substitua a escolha antes se quiser evitar essa interrupção.

Para cadastrar várias combinações já autorizadas, abra **Explorar Paseo** e **Ver detalhes**. Escolha o esforço e o modo confirmados e confira o serviço. Use **Adicionar combinação** para cada linha, até 50 por lote. **Preparar cadastro** consulta as reservas da sua conta. Autorize novas combinações uma de cada vez. A [reserva pela CLI](cli.md#reservar-destinos-no-projeto) continua disponível como alternativa.

Confira o ID reservado, o serviço e a qualidade atestada. Selecione pelo menos uma classe de dados permitida. Se houver preço atestado, declare o valor com a unidade e a moeda originais ou deixe o preço ausente. Um teto de custo exige preço comparável. Use **Cadastrar no rascunho**. Escolha separadamente os usos em cada perfil, revise o conjunto e confirme. O lote confirmado entra inteiro ou fica sem efeito.

O cadastro confirmado é compartilhado pelas contas com acesso ao projeto, inclusive nas árvores vinculadas. A autorização do proprietário pode incluir um provedor fora da lista pessoal apenas para a combinação aprovada. Os demais modelos desse provedor continuam sujeitos à política anterior. A lista fechada de destinos, as restrições do repositório e da demanda e os limites obrigatórios continuam valendo. Cadastrar não inicia nenhuma execução.

Para restaurar uma revisão, confira o rascunho histórico, retire referências a autorizações que perderam a validade e revise novamente. Antes de trocar para uma distribuição mais antiga, confira o [formato do projeto e das demandas](recovery.md#retornar-ao-formato-anterior-do-projeto).

## O que muda

Um projeto novo usa o padrão pessoal. Só as exceções confirmadas ficam em `~/.config/fabrica/projects/`. O cadastro `factory.json` e as restrições do repositório continuam intactos. Uma worktree verificada compartilha a política da árvore principal. Outro clone tem configuração independente. Preferências anteriores continuam por raiz exata até a escolha local. Para ignorar a preferência antiga, escolha usar o padrão. Restaurar o histórico passa por nova revisão.

Escolha entre destinos cadastrados. Nome local e preferências não criam modelos nem concedem acesso. Preço e classe vêm da origem. Ajuste o teto de custo para filtrar destinos. A estratégia fixa recusa planos com preferência própria. Os limites globais, do repositório e da demanda prevalecem. O motor usa imediatamente os valores confirmados na próxima leitura. As demandas abertas mantêm as escolhas da abertura. Revogar compatibilidade, mudar de ambiente ou reduzir limites pode vetar o próximo efeito. Reduzir autonomia tem efeito no próximo controle. Aumentá-la não amplia a autorização de demandas abertas. Rotas antigas sem suporte às exigências locais ficam bloqueadas para novos efeitos.

### Pastas vinculadas e alterações concorrentes

As worktrees verificadas compartilham os ajustes do projeto. A tela só detalha demandas da pasta aberta. Revise as demais pastas vinculadas antes de mudar uma autorização. A nova política pode bloquear o próximo controle nelas. Se uma demanda começar em outra worktree entre a revisão e a confirmação, a prévia perde a validade. O motor usa uma marca privada de abertura sem caminhos nem identificadores de demanda.

## CLI e recuperação

Use `fabrica config read ALVO` para obter a revisão e as exceções atuais. Passe a `fabrica config review ALVO ENTRADA.json` o objeto com `revision` e o conjunto completo de exceções em `patch`. Preserve ajustes que deseja manter. A simulação opcional aceita `simulation` com tamanho, rota, risco e classe de dados ou com o plano local. Confira a prévia. Para confirmar com `fabrica config apply ALVO ENTRADA.json`, acrescente ao pedido `previewId` e um `operationId` novo de 12 a 100 letras, números, hífens ou sublinhados. Em caso de resposta perdida consulte `config status` com o mesmo identificador. Confira a revisão antes de repetir.

Use `config history` para ver versões anteriores e `config review` com `restore` em vez de `patch` para carregar uma delas. Use `config rebind` para revisar a mudança de pasta e `config detach` para retirar as exceções e voltar à resolução original. Confira a prévia antes de enviar `confirm` verdadeiro, `previewId` e o identificador de operação. Para projeto removido confira `config diagnose ALVO` e use a chave opaca em `key` com `config detach`. Preserve arquivos de recuperação e resolva divergências antes de reverter a instalação.

Ao mover a mesma pasta, confira na prévia os ajustes mantidos. Se a pasta foi substituída, confira as restrições retiradas antes de aceitar o padrão. A cópia de recuperação permanece separada. Após perda da resposta, consulte `config status` com o identificador da operação no vínculo atual antes de tentar novamente.

Se uma recuperação interrompida indicar `retryOperationId` na prévia, confirme novamente com esse mesmo identificador e a mesma conta. Após retirar uma pasta ausente, informe `key` e `operationId` juntos na consulta de status pela CLI. A prévia por chave mostra as exceções que sairão de uso. Confira a pasta e preserve a cópia de recuperação.

Veja o [roteiro de validação](configuracoes-ensaio.md).
