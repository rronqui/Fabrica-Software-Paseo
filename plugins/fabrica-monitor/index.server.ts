import { randomBytes } from 'node:crypto'
import { watch } from 'node:fs'
import type { PluginServerContribution } from '@getpaseo/plugin/server'
import metadata from './server/version'
import * as reader from './server/reader.js'
import { createMonitorService } from './server/service'
import {
  CatalogReplySchema, monitorCatalog, monitorRead, monitorDetail, monitorEvents,
  monitorReplay, monitorNavigate, monitorWatch, monitorPortfolio, monitorResolve, monitorPortfolioWatch,
} from './shared/contract'

const start: PluginServerContribution = server => {
  if (metadata.name !== 'fabrica-monitor' || !metadata.version || reader.version !== metadata.version ||
      reader.selfCheck() !== true) {
    throw new Error('INCOMPATIBLE')
  }
  CatalogReplySchema.parse({
    version: 1, ok: true,
    data: { rows: [], cursor: null, partial: false, unavailable: 0, checkedAt: new Date().toISOString() },
  })

  const service = createMonitorService({
    reader,
    now: Date.now,
    token: () => randomBytes(32).toString('base64url'),
    watch(directory, notify, runs) {
      const watcher = watch(directory, { persistent: false }, (_, file) => {
        if (runs || !file || /^[1-9]\d*$/.test(file)) notify()
      })
      // A reconciliação pela ponta continua mesmo se o SO perder o observador.
      watcher.on('error', () => { watcher.close(); notify() })
      return () => watcher.close()
    },
    schedule(ms, task) {
      const timer = setTimeout(task, ms)
      return () => clearTimeout(timer)
    },
  })

  try {
    server.handle(monitorCatalog, service.catalog)
    server.handle(monitorRead, service.read)
    server.handle(monitorDetail, service.detail)
    server.handle(monitorEvents, service.events)
    server.handle(monitorReplay, service.replay)
    server.handle(monitorNavigate, service.navigate)
    server.handle(monitorWatch, service.subscribe)
    server.handle(monitorPortfolio, service.portfolio)
    server.handle(monitorResolve, service.resolve)
    server.handle(monitorPortfolioWatch, service.subscribePortfolio)
    return service.dispose
  } catch {
    service.dispose()
    throw new Error('INCOMPATIBLE')
  }
}

export default start
