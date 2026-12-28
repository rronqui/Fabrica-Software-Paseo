import { realpathSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import { projectRoot } from './project-store.mjs';

function check(ok) { if(!ok) throw Error('DENIED'); }

// A identidade vem do contexto autorizado pelo host, nunca do formulário.
export async function authorize(context,workspaceId) {
  const {account,paseo}=context;
  check(account?.service===false && typeof account.id==='string' && account.id.length>0 &&
    Array.isArray(account.permissions) && account.permissions.includes('daemon.manage') &&
    account.permissions.includes('workspace.read') && typeof paseo?.workspaces?.ref==='function');
  const api=paseo.workspaces;
  const current=await api.ref(workspaceId).refresh();
  check(current?.id===workspaceId && isAbsolute(current.workspaceDirectory));
  const root=realpathSync.native(current.workspaceDirectory);
  const primary=projectRoot(root);
  if(primary!==root) {
    let cursor;
    let allowed=false;
    const seen=new Set();
    do {
      const page=await api.list(cursor?{page:{cursor,limit:20}}:{});
      for(const entry of page.entries) {
        if(entry.workspaceDirectory!==primary) continue;
        const ws=await api.ref(entry.id).refresh();
        if(ws?.id===entry.id && ws.workspaceDirectory===primary) allowed=true;
      }
      if(!page.pageInfo.hasMore) break;
      cursor=page.pageInfo.nextCursor;
      check(cursor && !seen.has(cursor));
      seen.add(cursor);
    } while(!allowed);
    check(allowed);
  }
  return {root,actor:'paseo:'+account.id};
}
