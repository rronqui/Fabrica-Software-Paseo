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
  z.strictObject({ok:z.literal(false),error:token,invalidTarget:token.optional()}),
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

const scope={version:z.literal(1),workspaceId:token,revision:token}
const context={
  patch:input.shape.patch.unwrap(),risk:z.enum(['low','high']),route:z.enum(['short','full']),
  dataClass:token.optional(),assignments:z.array(token).min(1).max(512).optional(),
  field:z.enum(['fixed','prefer','default','general','restriction']).optional(),
}
const page={cursor:token.optional(),search:z.string().max(100).optional()}
const status=z.enum(['ready','disabled','unavailable','discovering','invalid'])
const catalogInput=z.discriminatedUnion('op',[
  z.strictObject({...scope,op:z.literal('browse'),...page,provider:token.optional(),providers:z.array(token).max(512).optional(),
    view:z.enum(['ready','all']).optional(),effort:token.optional(),mode:token.optional(),status:status.optional()}),
  z.strictObject({...scope,op:z.literal('detail'),cursor:token.optional(),generation:token,model:token,...context}),
  z.strictObject({...scope,op:z.literal('choices'),...context,...page,current:token.optional()}),
  z.strictObject({...scope,op:z.literal('refresh'),generation:token,provider:token}),
])
const provider=z.strictObject({id:token,ref:token,label:z.string(),status,
  fetchedAt:z.string().nullable(),count:z.int().nonnegative(),issue:token.nullable()})
const model=z.strictObject({ref:token,id:z.string(),label:z.string(),provider:token,
  issue:token.nullable(),efforts:z.array(token),modes:z.array(token),defaultMode:token.nullable()})
const choices=z.array(z.strictObject({id:token,available:z.boolean(),reasons:z.array(token),
  assignments:z.array(token),exclusions:z.record(token,token).optional()})).max(30)
const source={sessionId:token,generation:token,state:z.enum(['ready','partial','stale']),
  consultedAt:z.string(),providers:z.array(provider),total:z.int().nonnegative(),nextCursor:token.nullable()}
const catalogData=z.discriminatedUnion('op',[
  z.strictObject({...source,op:z.literal('browse'),models:z.array(model).max(30)}),
  z.strictObject({...source,op:z.literal('detail'),model,choices}),
  z.strictObject({...source,op:z.literal('choices'),choices}),
  z.strictObject({...source,op:z.literal('refresh'),refreshed:z.boolean()}),
])
const failure=z.strictObject({ok:z.literal(false),error:token,invalidTarget:token.optional()})
export const configCatalog=defineRpc({name:'config.catalog',permissions:['daemon.manage'],input:catalogInput,
  output:z.discriminatedUnion('ok',[z.strictObject({ok:z.literal(true),data:catalogData}),failure])})

const combination={model:token,effort:token,mode:token,service:token.optional()}
const localInput=z.discriminatedUnion('op',[
  z.strictObject({...scope,op:z.literal('prepare'),generation:token,rows:z.array(z.strictObject(combination)).min(1).max(50)}),
  z.strictObject({...scope,op:z.literal('review'),patch:context.patch,simulation:input.shape.simulation}),
  z.strictObject({...scope,op:z.literal('commit'),previewId:token,operationId:input.shape.operationId.unwrap()}),
])
const reservation=z.strictObject({id:token,adapter:z.literal('paseo'),authority:token,provider:token,
  model:z.string(),effort:token.nullable(),mode:token,service:token,qualityClass:z.int().min(1).max(3),
  allowedData:z.array(token),cost:z.strictObject({amount:z.number().nonnegative(),unit:token,currency:z.string().regex(/^[A-Z]{3}$/)}).optional()})
const prepared=z.strictObject({op:z.literal('prepare'),sessionId:token,revision:token,canGrant:z.boolean(),
  rows:z.array(z.strictObject({...combination,model:z.string(),provider:token,reservations:z.array(reservation)})).max(50)})
// review e commit compartilham a resposta de preview/apply, inclusive impactos e recibo.
const reviewed=z.object({op:z.enum(['review','commit']),sessionId:token,revision:token,patch:context.patch}).catchall(z.unknown())
// O SDK 0.23.0 exige letras minúsculas nos nomes de RPC.
export const configLocalTargets=defineRpc({name:'config.local-targets',permissions:['daemon.manage'],input:localInput,
  output:z.discriminatedUnion('ok',[z.strictObject({ok:z.literal(true),data:z.union([prepared,reviewed])}),failure])})

const grantInput=z.discriminatedUnion('op',[
  z.strictObject({...scope,op:z.literal('preview'),generation:token,...combination,service:token,
    qualityClass:reservation.shape.qualityClass,allowedData:z.array(token).min(1).max(512),days:z.int().positive(),
    cost:reservation.shape.cost}),
  z.strictObject({...scope,op:z.literal('confirm'),previewId:token}),
])
const grantReceipt={sessionId:token,revision:token,expiresAt:token}
const grantData=z.discriminatedUnion('op',[
  z.strictObject({...grantReceipt,op:z.literal('preview'),previewId:token,target:reservation.omit({id:true})}),
  z.strictObject({...grantReceipt,op:z.literal('confirm'),target:reservation}),
])
export const configGrant=defineRpc({name:'config.grant',permissions:['daemon.manage'],input:grantInput,
  output:z.discriminatedUnion('ok',[z.strictObject({ok:z.literal(true),data:grantData}),failure])})

const grantsInput=z.discriminatedUnion('op',[
  z.strictObject({...scope,op:z.literal('list')}),
  z.strictObject({...scope,op:z.literal('preview'),id:token}),
  z.strictObject({...scope,op:z.literal('renew'),id:token,days:z.int().positive()}),
  z.strictObject({...scope,op:z.literal('revoke'),previewId:token}),
])
const grantsData=z.discriminatedUnion('op',[
  z.strictObject({op:z.literal('list'),sessionId:token,revision:token,rows:z.array(z.strictObject({
    target:reservation,expiresAt:token,active:z.boolean(),revokedAt:token.optional(),
  })).max(512)}),
  z.strictObject({...grantReceipt,op:z.literal('preview'),previewId:token,target:reservation}),
  z.strictObject({...grantReceipt,op:z.literal('renew'),previewId:token,target:reservation}),
  z.strictObject({op:z.literal('revoke'),sessionId:token,revision:token,id:token}),
])
export const configGrants=defineRpc({name:'config.grants',permissions:['daemon.manage'],input:grantsInput,
  output:z.discriminatedUnion('ok',[z.strictObject({ok:z.literal(true),data:grantsData}),failure])})
export type GrantsRequest=z.infer<typeof grantsInput>
export type GrantsData=z.infer<typeof grantsData>
export type GrantRequest=z.infer<typeof grantInput>
export type GrantData=z.infer<typeof grantData>
export type CatalogRequest=z.infer<typeof catalogInput>
export type CatalogData=z.infer<typeof catalogData>
export type CatalogModel=z.infer<typeof model>
export type CatalogProvider=z.infer<typeof provider>
export type CatalogTarget=z.infer<typeof reservation>
export type LocalRequest=z.infer<typeof localInput>
