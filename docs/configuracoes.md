# Configurar a Fábrica por projeto

O editor requer Paseo 0.23.0 ou superior e um cadastro pessoal válido da Fábrica. O [instalador](installation.md#configurar-o-editor-no-paseo) prepara o plugin automaticamente. O host precisa identificar a conta e confirmar gestão do daemon e acesso ao workspace. Os valores pertencem ao perfil do sistema no host. Contas autorizadas no mesmo perfil compartilham o resultado.

No projeto desejado, abra **Configurar projeto** pelo painel do workspace ou pelo comando da Fábrica. No Android confira a autorização local em Configurações → Plugins. O Monitor pode ficar desligado. Confira o projeto antes de editar. Comece com um perfil rápido ou com os campos individuais. Revise as diferenças e os efeitos sobre demandas abertas, depois confirme. Em conflito, releia as mudanças e confirme o novo rascunho.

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
