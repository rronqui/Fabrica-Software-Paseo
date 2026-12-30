import type { PluginClientContribution, PluginClientContext, PluginWorkspaceLayout } from '@getpaseo/plugin/client'
import { Badge, Monitor, createSession } from './client/Monitor'

const icon = 'Factory'
function open(layout: PluginWorkspaceLayout) {
  layout.open({ panelId: 'fabrica' })
}

// O snapshot inicial e os avisos da lista pertencem a esta instalação do cliente.
function headers(client: PluginClientContext, session: ReturnType<typeof createSession>) {
  const buttons = new Map<string, ReturnType<PluginClientContext['addHeaderButton']>>()
  const workspaces = client.paseo.workspaces
  type List = Awaited<ReturnType<typeof workspaces.list>>
  let revision = 0
  let retry: ReturnType<typeof setTimeout> | undefined
  let delay = 2000
  let disposed = false
  let unsubscribe: (() => void) | undefined
  let owned: List['subscription']

  function reconcile(ids: Set<string>, interrupted = false) {
    clearTimeout(retry)
    if (!disposed) {
      if (interrupted) {
        // Uma assinatura interrompida pode não emitir outro snapshot.
        retry = setTimeout(() => { void refresh() }, delay)
        delay = Math.min(15000, delay * 2)
      } else delay = 2000
      session.reconcile(ids, interrupted)
    }
    for (const [id, button] of buttons) {
      if (!ids.has(id)) {
        button.remove()
        buttons.delete(id)
      }
    }
    // Cada chamada conserva seu próprio projeto mesmo quando o runtime
    // Android compartilha a variável de um laço entre os toques adiados.
    ids.forEach(workspaceId => {
      if (buttons.has(workspaceId)) return
      const registration = client.addHeaderButton({
        workspaceId, id: 'fabrica',
        button: { title: 'Fábrica', icon, behavior: { kind: 'action', onPress() {
          if (!disposed && buttons.get(workspaceId) === registration) open(client.workspaceLayout(workspaceId))
        } } },
      })
      buttons.set(workspaceId, registration)
    })
  }

  async function refresh(snapshot?: List) {
    clearTimeout(retry)
    const request = ++revision
    try {
      const ids = new Set<string>()
      const cursors = new Set<string>()
      let page = snapshot ?? await workspaces.list()
      while (!disposed && revision === request) {
        for (const entry of page.entries) ids.add(entry.id)
        if (!page.pageInfo.hasMore) return reconcile(ids)
        const cursor = page.pageInfo.nextCursor
        if (!cursor || cursors.has(cursor)) return reconcile(new Set(), true)
        cursors.add(cursor)
        page = await workspaces.list({ page: { limit: 20, cursor } })
      }
    } catch {
      if (!disposed && revision === request) reconcile(new Set(), true)
    }
  }

  async function watch() {
    const first = await workspaces.list({ subscribe: {} })
    if (disposed) return first.subscription.release()
    owned = first.subscription
    void refresh(first)
    unsubscribe = owned.subscribe({
      snapshot: page => { void refresh(page) },
      update: () => { void refresh() },
      error: () => { revision++; reconcile(new Set(), true) },
    })
  }
  void watch().catch(() => { if (!disposed) void refresh() })
  return () => {
    disposed = true
    unsubscribe?.()
    reconcile(new Set(), true)
    void owned?.release().catch(() => {})
  }
}

const start: PluginClientContribution = client => {
  const session = createSession(id => client.workspaceLayout(id))
  const remove = [
    client.addWorkspacePanel({
      id: 'fabrica', title: 'Fábrica', icon,
      Component: props => <Monitor {...props} session={session} />,
    }),
    client.addScreen({
      id: 'projetos', title: 'Todos os projetos',
      Component: props => <Monitor {...props} session={session} />,
    }),
    client.addWorkspaceRowBadgeItem({
      id: 'fabrica-status', title: 'Fábrica', icon,
      Component: props => <Badge {...props} session={session} />,
    }),
    client.addCommandCenterItem({
      id: 'abrir-fabrica', title: 'Abrir Fábrica', context: 'workspace', icon,
      onSelect: ({ workspaceLayout }) => open(workspaceLayout),
    }),
    headers(client, session),
  ]
  return () => {
    session.dispose()
    for (const cleanup of remove.reverse()) void cleanup()
  }
}

export default start
