import { createHash, randomUUID } from 'node:crypto'
import { readFileSync, realpathSync, statSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { homedir, hostname } from 'node:os'
import { dirname, join } from 'node:path'
import type { PluginHandlerContext, PluginServerContribution } from '@getpaseo/plugin/server'
import binding from './server/binding'
import metadata from './server/version'
import * as engine from './server/engine.js'
import { bounded, createCatalog } from './server/catalog'
import * as contracts from './shared/contract'
const {authorize,projectCommand,version}=engine

const hash=(text:string|Buffer)=>createHash('sha256').update(text).digest('hex')
function verify() {
  if(!binding || !realpathSync.native(binding.cli) || metadata.version!==version || binding.version!==version ||
    binding.profile!==hash(realpathSync.native(homedir())) ||
    binding.service!==hash(readFileSync(join(dirname(binding.cli),'../core/project-service.mjs'))) ||
    JSON.parse(readFileSync(join(dirname(binding.cli),'../package.json'),'utf8')).version!==version)
    throw Error('INCOMPATIBLE')
}

type Pending={sessionId:string,local:boolean,until:number,revision:string,patch:Record<string,unknown>,previewId:string,proof:string}
type Grant={expiresAt:string,target:Omit<contracts.CatalogTarget,'id'>}
type GrantTicket={sessionId:string,until:number,revision:string,action:Grant|{id:string}}

function expiration(days:number) {
  const expiry=new Date(Date.now()+days*86400000)
  if(!Number.isFinite(expiry.getTime())) throw Error('PROJECT_GRANT_INVALID')
  return expiry.toISOString()
}

async function canGrant(ctx:PluginHandlerContext,deadline:number,explainRole=false) {
  // Mesmo papel de classifyHumanAccountRole do protocolo 0.23. O host só expõe o SDK ao plugin.
  function owner(account:Pick<PluginHandlerContext['account'],'id'|'service'|'permissions'>) {
    return account.service===false && Array.isArray(account.permissions) &&
      account.permissions.includes('daemon.manage') && account.permissions.includes('workspace.read') &&
      (account.id==='owner'||account.permissions.includes('access.manage'))
  }
  if(!owner(ctx.account)) {
    if(explainRole && ctx.account.service===false && ctx.account.permissions?.includes('daemon.manage') &&
      ctx.account.permissions.includes('workspace.read')) throw Error('PROJECT_OWNER_REQUIRED')
    return false
  }
  try {
    const {currentAccount}=await bounded(deadline,()=>ctx.paseo.access.status())
    return currentAccount.id===ctx.account.id && owner(currentAccount)
  } catch {return false}
}

function identity(path:string) {
  const {dev,ino}=statSync(path,{bigint:true})
  return [path,String(dev),String(ino)]
}
const conflict=():never=>{throw Error('CONFLICT')}
const denied=():never=>{throw Error('DENIED')}

const start:PluginServerContribution=server=>{
  verify()
  const pending=new Map<string,Pending>()
  const grants=new Map<string,GrantTicket>()
  const offers=createCatalog(engine)
  const {configCatalog,configLocalTargets,configGrant,configGrants,...legacy}=contracts
  let active=true

  async function connect(ctx:PluginHandlerContext,workspaceId:string,live:boolean,owner:string) {
    verify()
    const deadline=Date.now()+8000
    const access=()=>bounded(deadline,()=>authorize(ctx,workspaceId)).catch(denied)
    const {actor,root}=await access()
    async function host() {
      if(!live&&server.host?.id) return server.host.id
      const self=(await bounded(deadline,()=>ctx.paseo.hosts.list()).catch(denied)).self
      if(!engine.id(self?.serverId)||server.host?.id&&self.serverId!==server.host.id) return denied()
      return self.serverId
    }
    const authority=await host()
    if(live) {
      const next=await access()
      if(next.actor!==actor||next.root!==root) return denied()
    }
    function session() {
      const primary=engine.projectRoot(root)
      return hash(JSON.stringify([actor,workspaceId,authority,ctx.origin?.sessionId,[...ctx.account.permissions].sort(),
        identity(root),primary!==root?identity(primary):null]))
    }
    const sessionId=session()
    offers.discard(owner,sessionId)
    async function check() {
      if(!active||await host()!==authority) return denied()
      const next=await access()
      if(!active||next.actor!==actor||next.root!==root||session()!==sessionId) return denied()
    }
    return {owner,sessionId,root,actor,authority,check,deadline,providers:ctx.paseo.providers}
  }
  type Scope=Awaited<ReturnType<typeof connect>>
  async function respond<T>(ctx:PluginHandlerContext,workspaceId:string,live:boolean,handler:(scope:Scope)=>Promise<T>) {
    const owner=hash(JSON.stringify([workspaceId,ctx.account?.id,ctx.origin?.sessionId]))
    try {
      const scope=await connect(ctx,workspaceId,live,owner)
      const data=await handler(scope)
      return {ok:true as const,data}
    } catch(e) {
      const reason=e instanceof Error ? e.message : ''
      const error=/^[A-Z][A-Z0-9_]{2,80}$/.test(reason)?reason:'DENIED'
      if(error==='DENIED'||error==='PROJECT_BINDING_CHANGED') offers.discard(owner)
      const target=error==='CATALOG_CHANGED' && e instanceof Error && 'invalidTarget' in e ? e.invalidTarget : null
      return {ok:false as const,error,...(engine.id(target)&&{invalidTarget:target})}
    }
  }
  function revision(scope:Scope,expected:string) {
    if(projectCommand('watch',scope.root,{},scope.actor).revision!==expected) return conflict()
  }
  server.handle(configCatalog,(input,ctx)=>respond(ctx,input.workspaceId,true,async scope=>{
    revision(scope,input.revision)
    const data=await offers.catalog(scope,input)
    await scope.check()
    revision(scope,input.revision)
    if(Buffer.byteLength(JSON.stringify({ok:true,data}))>65536) throw Error('CATALOG_TOO_LARGE')
    return data
  }))

  async function edit(scope:Scope,action:string,request:Record<string,any>,local:boolean) {
    const {sessionId,root,actor}=scope
    const command=(name:string,input:Record<string,unknown>)=>projectCommand(name,root,input,actor)
    const result=(data:Record<string,any>):Record<string,any>&{sessionId:string}=>({...data,sessionId,host:hostname()})
    for(const [key,p] of pending) if(p.until<=Date.now()) pending.delete(key)
    if(action!=='preview'&&action!=='apply') return result(command(action,request))
    const ticket=action==='apply'?pending.get(request.previewId):undefined
    if(action==='apply') {
      if(!ticket||ticket.sessionId!==sessionId||ticket.local!==local||ticket.revision!==request.revision||
        request.patch||request.restore!==undefined) return conflict()
      request={operationId:request.operationId,revision:ticket.revision,patch:ticket.patch,previewId:ticket.previewId}
      // Mesmo após perda de resposta, o núcleo exige prova de intenção e autor para reutilizar o recibo.
      if(command('status',{operationId:request.operationId}).applied) return result(command('apply',request))
    }
    const proposal=command('preview',request)
    if(ticket&&ticket.previewId!==proposal.previewId) return conflict()
    const saved=command('read',{})
    if(saved.revision!==proposal.revision) return conflict()
    const before=saved.patch.localTargets??[],after=proposal.patch.localTargets??[]
    if(!local&&!isDeepStrictEqual(before,after)) throw Error('PROJECT_LOCAL_REVIEW_REQUIRED')
    const targets=engine.catalogProof(saved,proposal)
    const proof=hash(JSON.stringify(targets))
    if(ticket&&ticket.proof!==proof) return conflict()
    if(request.simulation&&!ticket) {
      const capture=await offers.forecast(scope)
      const runtime=capture(after)
      const projected=projectCommand('preview',root,request,actor,runtime)
      const prior=projectCommand('read',root,{simulation:request.simulation},actor,capture(before))
      await scope.check()
      if(projected.revision!==saved.revision||prior.revision!==saved.revision) return conflict()
      // A simulação não emite autorização de escrita.
      const {previewId,...response}=projected
      const simulation={...projected.simulation,at:runtime.at,partial:runtime.partial,
        previous:prior.simulation.eligibility??[],previousError:prior.simulation.error??null}
      return result({...response,simulation})
    }
    await offers.verify(scope,targets,after)
    await scope.check()
    if(ticket) {
      if(ticket.until<=Date.now()) return conflict()
      // A seção crítica do núcleo reconstrói a prévia e confere seu digest antes da escrita.
      return result(command('apply',request))
    }
    if(pending.size>=128) pending.delete(pending.keys().next().value!)
    const token=randomUUID()
    pending.set(token,{sessionId,local,proof,revision:proposal.revision,patch:proposal.patch,
      previewId:proposal.previewId,until:Date.now()+300000})
    return result({...proposal,previewId:token})
  }
  server.handle(configLocalTargets,(input,ctx)=>respond(ctx,input.workspaceId,true,async scope=>{
    if(input.op==='prepare') {
      const data=await offers.prepare(scope,input)
      const allowed=await canGrant(ctx,scope.deadline-1500)
      await scope.check()
      revision(scope,input.revision)
      return {...data,canGrant:allowed}
    }
    const {op,version,workspaceId,...request}=input
    const data=await edit(scope,op==='review'?'preview':'apply',request,true)
    return {op,...data,revision:data.revision,patch:data.patch}
  }))
  function rememberGrant(sessionId:string,revision:string,action:GrantTicket['action']) {
    for(const [key,value] of grants) if(value.until<=Date.now()) grants.delete(key)
    if(grants.size>=128) grants.delete(grants.keys().next().value!)
    const previewId=randomUUID()
    grants.set(previewId,{sessionId,revision,action,until:Date.now()+300000})
    return previewId
  }
  function consumeGrant(sessionId:string,revision:string,previewId:string) {
    const ticket=grants.get(previewId)
    if(!ticket||ticket.sessionId!==sessionId||ticket.revision!==revision||ticket.until<=Date.now()) return conflict()
    // Retirar ao ler para impedir confirmações concorrentes durante a consulta da oferta.
    grants.delete(previewId)
    return ticket
  }
  async function verifyGrant(ctx:PluginHandlerContext,scope:Scope,target:Grant['target']) {
    await offers.verifyGrant(scope,target)
    if(!await canGrant(ctx,scope.deadline)) return denied()
    await scope.check()
  }
  async function previewGrant(ctx:PluginHandlerContext,scope:Scope,revision:string,target:Grant['target'],days:number) {
    const expiresAt=expiration(days)
    await verifyGrant(ctx,scope,target)
    engine.grantProjectTarget(scope.root,{actor:scope.actor,revision,target,expiresAt,dryRun:true})
    const previewId=rememberGrant(scope.sessionId,revision,{target,expiresAt})
    return {sessionId:scope.sessionId,revision,expiresAt,previewId}
  }
  server.handle(configGrant,(input,ctx)=>respond<contracts.GrantData>(ctx,input.workspaceId,true,async scope=>{
    const {sessionId,actor,root,deadline}=scope
    const {revision:expected,op}=input
    if(!await canGrant(ctx,deadline)) return denied()
    revision(scope,expected)
    if(op==='confirm') {
      const {action,until}=consumeGrant(sessionId,expected,input.previewId)
      if(!('target' in action)) return conflict()
      await verifyGrant(ctx,scope,action.target)
      if(until<=Date.now()) return conflict()
      const result=engine.grantProjectTarget(root,{actor,revision:expected,...action})
      return {op,sessionId,expiresAt:action.expiresAt,...result}
    }
    const target=await offers.grantTarget(scope,input)
    return {op,target,...await previewGrant(ctx,scope,expected,target,input.days)}
  }))
  server.handle(configGrants,(input,ctx)=>respond<contracts.GrantsData>(ctx,input.workspaceId,true,async scope=>{
    const {sessionId,actor,root,deadline,authority}=scope
    const {revision,op}=input
    if(!await canGrant(ctx,deadline,op==='list')) return denied()
    await scope.check()
    // Consultar e retirar autorizações independe da disponibilidade do provedor.
    const rows=engine.listProjectGrants(root,{actor,revision}).grants.filter(row=>row.target.authority===authority)
    if(op==='list') return {op,sessionId,revision,rows}
    if(op==='revoke') {
      const {action}=consumeGrant(sessionId,revision,input.previewId)
      if(!('id' in action)||!rows.some(r=>r.active&&r.target.id===action.id)) return conflict()
      const result=engine.revokeProjectGrant(root,{actor,revision,id:action.id})
      return {op,sessionId,id:action.id,revision:result.revision}
    }
    const row=rows.find(r=>r.target.id===input.id)
    if(!row||row.active!==(op==='preview')) throw Error('PROJECT_GRANT_REQUIRED')
    if(op==='renew') {
      const {id,...target}=row.target
      return {op,target:row.target,...await previewGrant(ctx,scope,revision,target,input.days)}
    }
    const previewId=rememberGrant(sessionId,revision,{id:row.target.id})
    return {op,sessionId,revision,previewId,target:row.target,expiresAt:row.expiresAt}
  }))
  for(const contract of Object.values(legacy)) {
    const action=contract.name.slice('config.'.length)
    server.handle(contract,({workspaceId,...request},ctx)=>
      respond(ctx,workspaceId,action==='preview'||action==='apply',scope=>edit(scope,action,request,false)))
  }
  return ()=>{active=false;pending.clear();grants.clear();offers.discard()}
}
export default start
