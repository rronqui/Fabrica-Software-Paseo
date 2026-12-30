import { createHash, createHmac, randomUUID } from 'node:crypto'
import type { PluginHandlerContext } from '@getpaseo/plugin/server'
import type { CatalogRequest, CatalogTarget, CatalogData, CatalogModel, CatalogProvider, GrantRequest, LocalRequest } from '../shared/contract'

type Providers=PluginHandlerContext['paseo']['providers']
type Entry=Awaited<ReturnType<Providers['snapshot']>>['entries'][number]
type Engine=typeof import('./engine.js')
type Scope={
  owner:string,sessionId:string,root:string,authority:string,actor:string,providers:Providers,
  check:()=>Promise<void>,deadline:number,
}
type Model=CatalogModel & {aliases:string[]}
type Provider=CatalogProvider & {models:Model[],captured:number}
type Snapshot={owner:string,generation:string,at:number,providers:Provider[],bytes:number}
type Prepare=Extract<LocalRequest,{op:'prepare'}>
type Choice={id:string,available:boolean,reasons:string[],assignments:string[],exclusions?:Record<string,string>}
const limit=8*1024*1024
const size=(v:unknown)=>Buffer.byteLength(JSON.stringify(v))
const fold=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
const compare=(a:string,b:string)=>a<b?-1:a>b?1:0
const digest=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
const clean=(text:unknown,fallback:string)=>typeof text==='string' && text.trim() &&
  !/[\p{Cc}\p{Cs}]|(?:^|\s)(?:[A-Z]:[\\/]|\\\\|\/|~\/)/iu.test(text) ? text : fallback
const date=(v:unknown)=>typeof v==='string' && /^\d{4}-\d\d-\d\dT/.test(v) &&
  Date.parse(v)<=Date.now()+60000 ? new Date(v).toISOString() : null
const stale=(value:string|null)=>!value||Date.now()-Date.parse(value)>900000
const old=(p:Provider)=>Date.now()-p.captured>=30000 || stale(p.fetchedAt)
const retained=(p:Provider)=>Date.now()-p.captured<300000
const changed=():never=>{throw Error('CATALOG_CHANGED')}
const unavailable=():never=>{throw Error('CATALOG_UNAVAILABLE')}
const tooLarge=():never=>{throw Error('CATALOG_TOO_LARGE')}

// O SDK não recebe AbortSignal. Um retorno tardio nunca executa a normalização nem grava no cache.
export async function bounded<T>(deadline:number,call:()=>Promise<T>):Promise<T> {
  const ms=deadline-Date.now()
  if(ms<=0) throw Error('CATALOG_TIMEOUT')
  let timer:ReturnType<typeof setTimeout>|undefined
  try {
    return await Promise.race([call(),new Promise<never>((_,reject)=>{
      timer=setTimeout(()=>reject(Error('CATALOG_TIMEOUT')),ms)
    })])
  } finally {clearTimeout(timer)}
}
async function request<T>(scope:Scope,call:()=>Promise<T>):Promise<T> {
  // Reservar o fim do orçamento para a última conferência de autorização.
  try {return await bounded(scope.deadline-1500,call)}
  catch(error) {
    if(error instanceof Error && /denied|unauthori|forbidden|permission|unauthenticated|access revoked/i.test(error.message))
      throw Error('DENIED')
    throw Error(error instanceof Error && error.message==='CATALOG_TIMEOUT'?'CATALOG_TIMEOUT':'CATALOG_UNAVAILABLE')
  }
}

function blocked(target:Omit<CatalogTarget,'id'>,authority:string,providers:Provider[],expired=false) {
  if(target.adapter!=='paseo'||target.authority!==authority) return 'CATALOG_AUTHORITY'
  const p=providers.find(item=>item.id===target.provider)
  if(!p||p.status!=='ready') return p?.issue??'CATALOG_UNAVAILABLE'
  if(expired||old(p)) return 'CATALOG_STALE'
  const model=p.models.find(item=>item.id===target.model)
  if(!model) return 'CATALOG_MODEL'
  if(model.issue) return model.issue
  if(target.effort===null||!model.efforts.includes(target.effort)) return 'CATALOG_EFFORT'
  // O despacho da CLI 0.23.0 só consegue confirmar o ID do modo padrão.
  if(target.mode!==model.defaultMode) return 'CATALOG_MODE'
  return null
}

export function createCatalog(engine:Engine) {
  const cache=new Map<string,Snapshot>()
  const busy=new Set<string>()
  // Um timeout encerra a espera, mas o SDK não permite cancelar o transporte.
  // Cada vaga continua ocupada até a resposta efetiva, mesmo em outra leitura.
  const details=new Map<string,Set<string>>()
  function detail<T>(scope:Scope,id:string,call:()=>Promise<T>) {
    const key=scope.sessionId
    const pending=details.get(key)??new Set<string>()
    if(pending.has(id)) throw Error('CATALOG_TIMEOUT')
    if(pending.size>=2||Date.now()>=scope.deadline-1500) throw Error('CATALOG_BUSY')
    return request(scope,async()=>{
      pending.add(id)
      details.set(key,pending)
      try {return await call()}
      finally {
        pending.delete(id)
        if(!pending.size) details.delete(key)
      }
    })
  }
  const refreshTimes=new Map<string,number>()
  const key=randomUUID()
  function discard(owner?:string,except?:string) {
    if(!owner) {cache.clear();refreshTimes.clear();return}
    for(const [id,item] of cache) if(item.owner===owner&&id!==except) cache.delete(id)
  }
  function remember(scope:Scope,snap:Snapshot) {
    const now=Date.now()
    cache.delete(scope.sessionId)
    let bytes=snap.bytes
    for(const [id,item] of cache) {
      if(now-item.at>300000) cache.delete(id)
      else bytes+=item.bytes
    }
    while(cache.size && (cache.size>=8||bytes>limit)) {
      const [first,item]=cache.entries().next().value!
      cache.delete(first)
      bytes-=item.bytes
    }
    cache.set(scope.sessionId,snap)
  }

  async function normalize(scope:Scope,row:Entry,duplicate:boolean):Promise<Provider> {
    const id=row.provider
    const provider:Provider={id,captured:Date.now(),ref:'',label:clean(row.label,id),models:[],count:0,
      fetchedAt:date(row.fetchedAt),issue:null,status:'ready'}
    function invalid(code='CATALOG_INVALID') {
      provider.status='invalid'
      provider.issue=code
      return provider
    }
    if(duplicate) return invalid('CATALOG_DUPLICATE')
    if(row.enabled===false) provider.status='disabled'
    else if(row.enabled!==true) return invalid()
    else if(row.status==='loading') provider.status='discovering'
    else if(row.status==='unavailable'||row.status==='error') provider.status='unavailable'
    else if(row.status!=='ready'||row.error) return invalid()
    if(provider.status!=='ready') return provider
    let {models,modes}=row
    const defaultMode=row.defaultModeId??null
    const timestamps=[provider.fetchedAt]
    try {
      if(models===undefined) {
        const more=await detail(scope,id,()=>scope.providers.listModels(id,{cwd:scope.root}))
        await scope.check()
        if(!more||more.provider!==id||more.error) return invalid()
        models=more.models
        timestamps.push(date(more.fetchedAt))
      }
      if(modes===undefined&&typeof scope.providers.listModes==='function') {
        const more=await detail(scope,id,()=>scope.providers.listModes(id,{cwd:scope.root}))
        await scope.check()
        if(!more||more.provider!==id||more.error) return invalid()
        modes=more.modes
        timestamps.push(date(more.fetchedAt))
      }
    } catch(e) {
      if(e instanceof Error && ['CATALOG_TIMEOUT','CATALOG_BUSY','CATALOG_UNAVAILABLE'].includes(e.message)) return invalid(e.message)
      throw e
    }
    provider.fetchedAt=timestamps.includes(null)?null:timestamps.sort()[0]
    const modeIds=modes===undefined && defaultMode ? [defaultMode] :
      Array.isArray(modes)?modes.map(m=>m?.id):null
    if(!Array.isArray(models)||!modeIds||!modeIds.every(engine.id)||new Set(modeIds).size!==modeIds.length||
      (defaultMode!==null&&!modeIds.includes(defaultMode))) return invalid()
    const seen=new Map<string,Model>()
    for(const item of models) {
      if(!item||item.provider!==id||typeof item.id!=='string') {invalid();continue}
      const previous=seen.get(item.id)
      if(previous) {previous.issue='CATALOG_DUPLICATE';continue}
      const efforts=Array.isArray(item.thinkingOptions)?item.thinkingOptions.map(o=>o?.id):[]
      const malformed=!engine.externalModelId(item.id) ||
        (item.thinkingOptions!==undefined&&!Array.isArray(item.thinkingOptions)) ||
        !efforts.every(engine.id)||new Set(efforts).size!==efforts.length||
        (item.defaultThinkingOptionId!==undefined&&!efforts.includes(item.defaultThinkingOptionId))||
        (item.isSelectable!==undefined&&typeof item.isSelectable!=='boolean')
      if(malformed) invalid()
      const issue=malformed?'CATALOG_INVALID':item.isSelectable===false?'CATALOG_UNSELECTABLE':
        !efforts.length?'CATALOG_EFFORT':!defaultMode?'CATALOG_MODE':null
      const model:Model={id:item.id,ref:'',label:clean(item.label,item.id),provider:id,
        aliases:Array.isArray(item.aliases)?item.aliases.filter(engine.externalModelId):[],
        efforts:malformed?[]:efforts,modes:modeIds,defaultMode,issue}
      seen.set(model.id,model)
      provider.models.push(model)
    }
    provider.count=provider.models.length
    if(provider.issue) for(const model of provider.models) model.issue??=provider.issue
    return provider
  }

  async function collect(scope:Scope,required?:Set<string>,prior?:Snapshot):Promise<Snapshot> {
    const {sessionId,root}=scope
    if(busy.has(sessionId)) throw Error('BUSY')
    busy.add(sessionId)
    try {
      const raw=await request(scope,()=>scope.providers.snapshot({cwd:root}))
      await scope.check()
      if(!raw||!Array.isArray(raw.entries)||(raw.cwd!==undefined&&raw.cwd!==root)) return unavailable()
      const seen=new Map<string,Entry>()
      const duplicate=new Set<string>()
      for(const entry of raw.entries) {
        if(!engine.id(entry?.provider)) return unavailable()
        if(required&&!required.has(entry.provider)) continue
        if(seen.has(entry.provider)) duplicate.add(entry.provider)
        else seen.set(entry.provider,entry)
      }
      const providers:Provider[]=prior?prior.providers.filter(p=>retained(p)&&!required?.has(p.id)).map(p=>structuredClone(p)):[]
      let bytes=providers.reduce((total,p)=>total+size(p),0)
      // Duas filas compartilham o mesmo iterador e o prazo da operação.
      const entries=seen.values()
      let stopped=false
      async function consume() {
        try {
          while(!stopped) {
            const item=entries.next()
            if(item.done) return
            const entry=item.value
            const provider=await normalize(scope,entry,duplicate.has(entry.provider))
            bytes+=size(provider)+1+64*(1+provider.models.length)
            if(bytes>limit) return tooLarge()
            providers.push(provider)
          }
        } catch(error) {stopped=true;throw error}
      }
      const workers=!details.has(sessionId)&&seen.size>1?2:1
      const completed=await Promise.allSettled(Array.from({length:workers},consume))
      for(const result of completed) if(result.status==='rejected') throw result.reason
      providers.sort((a,b)=>compare(fold(a.label),fold(b.label))||compare(a.id,b.id))
      // Não renovar as referências em cada releitura idêntica. O relógio é exibido separadamente.
      const generation=createHmac('sha256',key).update(JSON.stringify(
        [sessionId,providers.map(({fetchedAt,captured,ref,models,...p})=>
          ({...p,models:models.map(({ref,...model})=>model)}))])).digest('hex')
      for(const p of providers) {
        p.ref=digest([generation,p.id])
        for(const m of p.models) m.ref=digest([p.ref,m.id])
      }
      return {owner:scope.owner,generation,at:Date.now(),providers,bytes}
    } finally {busy.delete(sessionId)}
  }
  async function current(scope:Scope,pinned:boolean,byGeneration=false) {
    // Uma atualização dirigida não prolonga a validade dos demais provedores.
    const saved=cache.get(scope.sessionId)
    const previous=saved&&(byGeneration||saved.providers.every(retained))?saved:undefined
    if(previous&&Date.now()-previous.at<(byGeneration?300000:30000)) {
      remember(scope,previous)
      return {snap:previous,expired:Date.now()-previous.at>=30000}
    }
    if(pinned) return changed()
    try {
      const snap=await collect(scope)
      remember(scope,snap)
      return {snap,expired:false}
    } catch(error) {
      if(previous&&Date.now()-previous.at<=300000&&error instanceof Error&&
        ['CATALOG_UNAVAILABLE','CATALOG_TIMEOUT'].includes(error.message)) return {snap:previous,expired:true}
      throw error
    }
  }
  function findModel(snap:Snapshot,ref:string) {
    for(const provider of snap.providers) {
      const model=provider.models.find(m=>m.ref===ref)
      if(model) return model
    }
    return changed()
  }
  function visible({aliases,...model}:Model) {return model}

  async function catalog(scope:Scope,input:CatalogRequest):Promise<CatalogData> {
    const {sessionId,root,actor}=scope
    const {snap,expired}=await current(scope,input.op==='refresh'||('cursor' in input && !!input.cursor),input.op==='refresh')
    if('generation' in input&&input.generation!==snap.generation) return changed()
    function summary(snapshot:Snapshot) {
      const providers=snapshot.providers.map(({models,captured,...p})=>({...p,
        issue:p.issue??(p.status==='ready'&&(Date.now()-captured>=30000||stale(p.fetchedAt))?'CATALOG_STALE':null)}))
      const state:CatalogData['state']=snapshot===snap&&expired?'stale':providers.some(p=>
        p.status==='invalid'||p.status==='discovering')?'partial':'ready'
      return {sessionId,generation:snapshot.generation,state,providers,
        consultedAt:new Date(snapshot.at).toISOString(),total:0,nextCursor:null}
    }
    if(input.op==='refresh') {
      const provider=snap.providers.find(p=>p.ref===input.provider)
      if(!provider||provider.status==='disabled') return changed()
      const now=Date.now(),identifier=digest([sessionId,provider.id])
      for(const [k,t] of refreshTimes) if(t<=now) refreshTimes.delete(k)
      if(refreshTimes.has(identifier)) throw Error('CATALOG_RATE_LIMIT')
      refreshTimes.set(identifier,now+10000)
      let acknowledged=false
      try {
        acknowledged=(await request(scope,()=>scope.providers.refresh({cwd:root,providers:[provider.id]}))).acknowledged===true
      } catch(error) {
        if(!(error instanceof Error)||error.message!=='CATALOG_UNAVAILABLE') throw error
      }
      await scope.check()
      // Outra tela pode ter atualizado um provedor diferente enquanto o SDK respondia.
      const latest=cache.get(sessionId)
      if(!latest||!latest.providers.some(p=>p.id===provider.id)) return changed()
      const next=await collect(scope,new Set([provider.id]),latest)
      remember(scope,next)
      // No SDK 0.23, acknowledged confirma o pedido. Só a coleta do provedor
      // informa sua idade. Não há prova de reafirmação com fetchedAt repetido.
      const after=next.providers.find(p=>p.id===provider.id)
      const refreshed=acknowledged && after?.status==='ready' && !!after.fetchedAt &&
        !stale(after.fetchedAt) && !!provider.fetchedAt && Date.parse(after.fetchedAt)>Date.parse(provider.fetchedAt)
      return {...summary(next),op:'refresh',refreshed}
    }
    const info=summary(snap)
    const search=fold('search' in input&&input.search||'')
    function paginate<T>(rows:T[],build:(items:T[])=>CatalogData) {
      const {cursor,...filters}=input as CatalogRequest & {cursor?:string}
      const sign=(offset:number)=>createHmac('sha256',key).update(JSON.stringify(
        [sessionId,snap.generation,filters,offset])).digest('hex')+'.'+offset
      const offset=cursor?Number(cursor.split('.')[1]):0
      if(cursor&&(!Number.isSafeInteger(offset)||offset>=rows.length||sign(offset)!==cursor)) return changed()
      const items=rows.slice(offset,offset+30)
      do {
        const data=build(items)
        data.total=rows.length
        data.nextCursor=offset+items.length<rows.length?sign(offset+items.length):null
        if(size({ok:true,data})<=65536) return data
        items.pop()
      } while(items.length)
      return tooLarge()
    }
    if(input.op==='browse') {
      const list=input.provider?snap.providers.filter(p=>p.ref===input.provider):snap.providers
      if(input.provider&&!list.length) return changed()
      // Filtro de apresentação antes da paginação. A autorização continua no motor.
      const providers=input.providers && new Set(input.providers)
      const rows=list.flatMap(p=>{
        if(providers && !providers.has(p.id)) return []
        if(input.view==='ready'&&p.status!=='ready'||input.status&&p.status!==input.status) return []
        return p.models.filter(m=>(!input.effort||m.efforts.includes(input.effort))&&
          (!input.mode||m.modes.includes(input.mode))&&(!search||[p.id,p.label,m.id,m.label,...m.aliases]
            .some(v=>fold(v).includes(search))))
      }).sort((a,b)=>Number(!!a.issue)-Number(!!b.issue)||compare(fold(a.label),fold(b.label))||
        compare(a.id,b.id)||compare(a.provider,b.provider))
      return paginate(rows,items=>({...info,op:'browse',models:items.map(visible)}))
    }
    const model=input.op==='detail'?findModel(snap,input.model):undefined
    const choices=engine.catalogChoices(root,input,actor)
    const matches=new Set<string>()
    if(search) {
      const base=engine.projectCommand('read',root,{},actor).base
      const aliases=new Map(Object.entries({...base?.aliases,...(input.patch.aliases??{})}))
      for(const alias of aliases.keys()) {
        if(!fold(alias).includes(search)) continue
        let name=alias
        for(let i=0;i<aliases.size&&aliases.has(name);i++) name=String(aliases.get(name))
        matches.add(name)
      }
    }
    const currentId=input.op==='choices'?input.current:undefined
    const rows=choices.flatMap(({id,target,reasons,assignments,exclusions})=>{
      if(model&&(target.model!==model.id||target.provider!==model.provider)) return []
      if(search&&!matches.has(id)&&![id,target.model,target.provider,target.service].some(v=>fold(v).includes(search))) return []
      const issue=incompatible(snap,target.provider,input.patch.localTargets)?'CATALOG_INVALID':blocked(target,scope.authority,snap.providers,expired)
      const choice:Choice={id,available:!issue&&assignments.length>0,reasons:issue?[issue,...reasons]:reasons,
        assignments:issue?[]:assignments,...(!issue&&exclusions?{exclusions}:{})}
      return [choice]
    }).sort((a,b)=>Number(b.id===currentId)-Number(a.id===currentId)||compare(a.id,b.id))
    return paginate(rows,choices=>model?{...info,op:'detail',model:visible(model),choices}:{...info,op:'choices',choices})
  }

  async function prepare(scope:Scope,input:Prepare) {
    const {root,actor,authority,sessionId}=scope
    const {revision}=input
    const {snap}=await current(scope,true,true)
    if(input.generation!==snap.generation||!snap.providers.every(retained)) return changed()
    const reservations:CatalogTarget[]=engine.projectCommand('prepare',root,{revision,authority},actor).reservations
    const seen=new Set<string>()
    const rows=input.rows.flatMap(row=>{
      const model=findModel(snap,row.model)
      if(model.issue||!model.efforts.includes(row.effort)||model.defaultMode!==row.mode||
        row.service!==undefined&&!engine.id(row.service)) return changed()
      const {provider}=model
      const key=JSON.stringify([provider,model.id,row.effort,row.mode,row.service])
      if(seen.has(key)) return []
      seen.add(key)
      return [{...row,model:model.id,provider,reservations:reservations.filter(t=>
        t.adapter==='paseo'&&t.authority===authority&&t.provider===provider&&t.model===model.id&&
        t.mode===row.mode&&t.effort===row.effort&&(!row.service||t.service===row.service))}]
    })
    return {op:'prepare' as const,sessionId,revision,rows}
  }

  async function grantTarget(scope:Scope,input:Extract<GrantRequest,{op:'preview'}>) {
    const {generation,model,effort,mode,service,qualityClass,allowedData}=input
    const {rows}=await prepare(scope,{...input,op:'prepare',generation,rows:[{model,effort,mode,service}]})
    return {adapter:'paseo' as const,authority:scope.authority,provider:rows[0].provider,model:rows[0].model,
      effort,mode,service,qualityClass,allowedData,...(input.cost&&{cost:input.cost})}
  }

  async function verifyGrant(scope:Scope,target:Omit<CatalogTarget,'id'>) {
    const snap=await collect(scope,new Set([target.provider]))
    if(blocked(target,scope.authority,snap.providers)) return changed()
  }
  function incompatible(snap:Snapshot,id:string,local:unknown) {
    return !(Array.isArray(local)&&local.length)&&snap.providers.find(p=>p.id===id)?.models.some(m=>!engine.catalogModelId(m.id))
  }

  async function forecast(scope:Scope) {
    const {snap,expired}=await current(scope,false)
    return (local:unknown)=>{
      let partial=expired
      const providers=Object.create(null)
      for(const p of snap.providers) {
        if(p.status!=='ready'||expired||old(p)||incompatible(snap,p.id,local)) {
          if(p.status!=='disabled') partial=true
          providers[p.id]={status:'unavailable'}
          continue
        }
        const models=Object.fromEntries(p.models.map(m=>[m.id,{status:m.issue?'unavailable':'ok',efforts:m.efforts}]))
        const defaultMode=p.models[0]?.defaultMode
        providers[p.id]={status:'ok',defaultMode,modeIds:defaultMode?[defaultMode]:[],models}
      }
      return {at:snap.at,authority:scope.authority,partial,providers}
    }
  }

  async function verify(scope:Scope,targets:ReturnType<Engine['catalogProof']>,local?:unknown) {
    if(!targets.length) return
    const snap=await collect(scope,new Set(targets.flat().map(t=>t.provider)))
    const available=(t:CatalogTarget)=>!incompatible(snap,t.provider,local)&&!blocked(t,scope.authority,snap.providers)
    const failure=targets.find(t=>!(Array.isArray(t)?t.some(available):available(t)))
    if(failure) {
      await scope.check()
      throw Object.assign(Error('CATALOG_CHANGED'),{invalidTarget:(Array.isArray(failure)?failure[0]:failure).id})
    }
  }
  return {catalog,prepare,verify,grantTarget,verifyGrant,discard,forecast}
}
