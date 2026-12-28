import { defineRpc } from '@getpaseo/plugin'
import { z } from 'zod'

const token = z.string().min(1).max(160)
const input = z.strictObject({
  workspaceId:token,
  revision:token.optional(), ifRevision:token.optional(), previewId:token.optional(),
  operationId:z.string().regex(/^[a-zA-Z0-9_-]{12,100}$/).optional(),
  simulation:z.union([z.strictObject({runId:token}),z.strictObject({
    slices:z.int().positive(),route:z.enum(['full','short']),risk:z.enum(['low','high']),
    dataClass:token.optional(),
  })]).optional(),
  restore:z.int().nonnegative().optional(), confirm:z.boolean().optional(),
  // A validação de campos e listas do patch pertence ao mesmo núcleo usado pela CLI.
  patch:z.record(z.string(),z.unknown()).optional(),
})
const output = z.discriminatedUnion('ok',[
  z.strictObject({ok:z.literal(true),data:z.record(z.string(),z.any())}),
  z.strictObject({ok:z.literal(false),error:token}),
])
function rpc(name:string) {
  return defineRpc({name:'config.'+name,input,output,permissions:['daemon.manage']})
}
export const configRead=rpc('read')
export const configOptions=rpc('options')
export const configHistory=rpc('history')
export const configPreview=rpc('preview')
export const configApply=rpc('apply')
export const configStatus=rpc('status')
export const configRebind=rpc('rebind')
export const configDetach=rpc('detach')
