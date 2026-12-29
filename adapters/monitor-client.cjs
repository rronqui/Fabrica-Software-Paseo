// Na árvore de desenvolvimento, resolver o SDK do próprio Monitor.
// O build da distribuição substitui este ponto de entrada pelo cliente empacotado.
const { createRequire } = require('node:module');
const path = require('node:path');
const local = createRequire(path.resolve(__dirname, '../plugins/fabrica-monitor/package.json'));
module.exports = {
  DaemonClient: local('@getpaseo/client/internal/daemon-client').DaemonClient,
  ...local('./shared/contract.ts'),
};
