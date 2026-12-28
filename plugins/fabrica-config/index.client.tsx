import type { PluginClientContribution, PluginClientContext, PluginWorkspaceLayout } from '@getpaseo/plugin/client'
import { Editor } from './client/Editor'

const icon = 'Settings2'
function open(layout: PluginWorkspaceLayout) {
  layout.open({ panelId: 'projeto' })
}

// O snapshot inicial e os avisos da lista pertencem a esta instalação do cliente.
function headers(client: PluginClientContext, refreshAccess: (ids: Set<string>) => void) {
  const buttons = new Map<string, ReturnType<PluginClientContext['addHeaderButton']>>()
  const workspaces = client.paseo.workspaces
  type List = Awaited<ReturnType<typeof workspaces.list>>
  let revision = 0
  let disposed = false
  let unsubscribe: (() => void) | undefined
  let owned: List['subscription']

  function reconcile(ids: Set<string>) {
    refreshAccess(ids)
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
        workspaceId, id: 'projeto',
        button: { title: 'Configurar Fábrica neste projeto', icon, behavior: { kind: 'action', onPress() {
          if (!disposed && buttons.get(workspaceId) === registration) open(client.workspaceLayout(workspaceId))
        } } },
      })
      buttons.set(workspaceId, registration)
    })
  }

  async function refresh(snapshot?: List) {
    const request = ++revision
    try {
      const ids = new Set<string>()
      const cursors = new Set<string>()
      let page = snapshot ?? await workspaces.list()
      while (!disposed && revision === request) {
        for (const entry of page.entries) ids.add(entry.id)
        if (!page.pageInfo.hasMore) return reconcile(ids)
        const cursor = page.pageInfo.nextCursor
        if (!cursor || cursors.has(cursor)) return reconcile(new Set())
        cursors.add(cursor)
        page = await workspaces.list({ page: { limit: 20, cursor } })
      }
    } catch {
      if (!disposed && revision === request) reconcile(new Set())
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
      error: () => { revision++; reconcile(new Set()) },
    })
  }
  void watch().catch(() => { if (!disposed) void refresh() })
  return () => {
    disposed = true
    unsubscribe?.()
    reconcile(new Set())
    void owned?.release().catch(() => {})
  }
}


const start: PluginClientContribution = client => {
  let visible: Set<string> | undefined
  const listeners = new Set<() => void>()
  const access = {
    allows: (id: string) => visible?.has(id) ?? true,
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn) } },
  }
  const remove = [
    client.addWorkspacePanel({
      id: 'projeto', title: 'Configurar Fábrica', icon,
      Component: props => <Editor {...props} access={access} />,
    }),
    client.addCommandCenterItem({
      id: 'configurar', title: 'Configurar Fábrica neste projeto', icon, context: 'workspace',
      onSelect: ({ workspace, workspaceLayout }) => { if (access.allows(workspace.id)) open(workspaceLayout) },
    }),
    headers(client, ids => {
      visible = ids
      listeners.forEach(notify => notify())
    }),
  ]
  return () => { for (const cleanup of remove.reverse()) void cleanup() }
}

export default start
