import { createHash, randomUUID } from 'node:crypto'
import { readFileSync, realpathSync } from 'node:fs'
import { homedir, hostname } from 'node:os'
import { dirname, join } from 'node:path'
import type { PluginServerContribution } from '@getpaseo/plugin/server'
import binding from './server/binding'
import metadata from './server/version'
import { authorize, projectCommand, version } from './server/engine.js'
import * as contracts from './shared/contract'

const hash=(text:string|Buffer)=>createHash('sha256').update(text).digest('hex')
function verify() {
  if(!binding || !realpathSync.native(binding.cli) || metadata.version!==version || binding.version!==version ||
    binding.profile!==hash(realpathSync.native(homedir())) ||
    binding.service!==hash(readFileSync(join(dirname(binding.cli),'../core/project-service.mjs'))) ||
    JSON.parse(readFileSync(join(dirname(binding.cli),'../package.json'),'utf8')).version!==version)
    throw Error('INCOMPATIBLE')
}

type Pending = {root:string,actor:string,workspaceId:string,until:number,revision:string,patch:any,previewId:string}
const start:PluginServerContribution=server=>{
  verify()
  const pending=new Map<string,Pending>()
  for(const contract of Object.values(contracts)) {
    const action=contract.name.slice('config.'.length)
    server.handle(contract,async(input,ctx)=>{
      try {
        verify()
        const {workspaceId,...request}=input
        const {root,actor}=await authorize(ctx,workspaceId)
        const now=Date.now()
        for(const [key,p] of pending) if(p.until<=now) pending.delete(key)
        if(action==='apply') {
          const p=pending.get(request.previewId??'')
          if(!p || p.actor!==actor || p.root!==root || p.workspaceId!==workspaceId ||
            p.revision!==request.revision || request.patch || request.restore!==undefined)
            throw Error('CONFLICT')
          request.patch=p.patch
          request.previewId=p.previewId
        }
        const data=projectCommand(action,root,request,actor)
        data.sessionId=hash(JSON.stringify([actor,workspaceId,root,hostname()]))
        if(action==='preview') {
          if(pending.size>=128) pending.delete(pending.keys().next().value!)
          const token=randomUUID()
          pending.set(token,{actor,root,workspaceId,revision:data.revision,patch:data.patch,
            previewId:data.previewId,until:now+300000})
          data.previewId=token
        }
        return {ok:true as const,data:{...data,host:hostname()}}
      } catch(e) {
        const reason=e instanceof Error ? e.message : ''
        return {ok:false as const,error:/^[A-Z][A-Z0-9_]{2,80}$/.test(reason)?reason:'DENIED'}
      }
    })
  }
  return ()=>pending.clear()
}
export default start
