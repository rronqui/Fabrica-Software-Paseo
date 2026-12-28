import { useEffect, useRef, useState } from 'react'
import { useRpc } from '@getpaseo/plugin/client'
import { configCatalog, type CatalogData, type CatalogRequest } from '../shared/contract'
import type { Form } from './fields'

type Request = Exclude<CatalogRequest, {op: 'refresh'}>
type Page = { key: string, data: CatalogData }
type Direction = { generation: string, provider: string }
export function accessLost(reason: unknown) {
  return /^(DENIED|PERMISSION|FORBIDDEN|UNAUTHORIZED)|access revoked|daemon\.manage/i.test(
    reason instanceof Error ? reason.message : String(reason))
}
export function nextDelay(unchanged: number) {
  return unchanged >= 3 ? 120000 : unchanged ? 60000 : 30000
}
export function useCatalog(form: Form, query: Request, reset: () => void, paused: boolean) {
  const rpc = useRpc(configCatalog)
  const [page, show] = useState<Page>()
  const [busy, loading] = useState(false)
  const [error, fail] = useState<string>()
  const [notice, announce] = useState<string>()
  const [trigger, request] = useState<{direction?: Direction}>({})
  const key = JSON.stringify(query)
  const task = useRef({ rpc, form, query, reset })
  task.current = { rpc, form, query, reset }
  const last = useRef({ digest: '', unchanged: 0 })
  const pending = useRef<Promise<void> | undefined>(undefined)
  const manual = useRef(false)
  const refresh = (direction?: Direction) => {
    if (busy || manual.current) return
    manual.current = true
    request({direction})
  }
  const direction = useRef<Direction | undefined>(undefined)
  useEffect(() => { direction.current = trigger.direction }, [trigger])
  useEffect(() => {
    let active = true
    let timer: ReturnType<typeof setTimeout>
    const fetch = async () => {
      // Uma sequência nova invalida a resposta anterior e aguarda o fim da consulta.
      if (pending.current) await pending.current
      if (!active) return
      const { rpc, query, form, reset } = task.current
      const { sessionId } = form.saved
      const provider = direction.current
      direction.current = undefined
      loading(true)
      fail(undefined)
      try {
        if (provider) {
          const result = await rpc({ version: 1, op: 'refresh', workspaceId: form.workspaceId,
            revision: form.saved.revision, ...provider })
          if (!active) return
          if (!result.ok) throw Error(result.error)
          if (result.data.sessionId !== sessionId) return form.deny()
          announce(result.data.op === 'refresh' && result.data.refreshed
            ? 'O provedor atualizou a coleta.' : 'O Paseo manteve a última coleta.')
          if (query.op === 'detail' || query.op === 'browse' && query.provider !== undefined || query.cursor) {
            reset()
            return
          }
        }
        const result = await rpc(query)
        if (!active) return
        if (!result.ok) throw Error(result.error)
        const data = result.data
        if (data.sessionId !== sessionId) return form.deny()
        const digest = JSON.stringify([data.state, data.providers.map(p => [p.id,p.status,p.count,p.issue]),
          'choices' in data ? data.choices : data.op === 'browse' && data.models.map(m => [m.id,m.issue])])
        last.current = { digest, unchanged: last.current.digest === digest ? last.current.unchanged + 1 : 0 }
        show({key,data})
      } catch (e) {
        if (!active) return
        if (accessLost(e)) return form.deny()
        const code = e instanceof Error ? e.message : ''
        if (code === 'CATALOG_CHANGED' && (query.op === 'detail' || query.cursor ||
          query.op === 'browse' && query.provider)) {
          announce('A oferta mudou. Voltamos à primeira página.')
          reset()
          return
        }
        fail(/^(CATALOG_[A-Z_]+|CONFLICT|BUSY|PROJECT_[A-Z_]+|ROUTING_[A-Z_]+)$/.test(code) ? code : 'UNSUPPORTED')
        show(undefined)
        last.current = { digest: '', unchanged: 0 }
      } finally {
        if (active) {
          loading(false)
          manual.current = false
          if (!paused && query.op !== 'detail') timer = setTimeout(load, nextDelay(last.current.unchanged))
        }
      }
    }
    function load() { pending.current = fetch() }
    load()
    return () => { active = false; clearTimeout(timer) }
  }, [key,trigger,paused,form.saved.sessionId])
  return { data: page?.key === key ? page.data : undefined, busy, error, notice, refresh }
}
