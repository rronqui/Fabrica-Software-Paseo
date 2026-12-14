#!/usr/bin/env node
import {readFileSync,realpathSync} from 'node:fs';
import {Paseo} from '../adapters/paseo.mjs';
import {openRun,inventory} from '../core/store.mjs';
import {importProgress} from '../core/legacy.mjs';
import {prepare} from '../core/planning.mjs';
import {triage} from '../core/retro.mjs';
import {begin,answer,requestChange,acceptChange} from '../core/slice.mjs';
import {reconcile} from '../core/dispatch.mjs';
import {integrate,requestReview,requestValidation,promote,status} from '../core/wave.mjs';
import {balance,summary} from '../core/summary.mjs';

const [command,directory,runId,arg,...extra]=process.argv.slice(2);
const json=file=>JSON.parse(readFileSync(file,'utf8'));

async function main() {
  if (command==='balance') {
    try {
      if (!directory || runId !== undefined || /^[\\/]{2}/.test(directory)) throw Error();
      return balance(json(directory));
    } catch {
      throw Error('Não foi possível gerar o balanço.');
    }
  }
  if (!directory || !runId) throw Error('Uso: factory <ação> <pasta> <runId> [argumentos]');
  const root=realpathSync(directory),run=openRun(root,runId),adapter=new Paseo();
  if (command==='import') return importProgress(run,root,runId,json(arg));
  if (command==='begin') {
    const plan=json(arg);
    if (plan.runId!==runId) throw Error('Run id mismatch');
    return begin(run,root,plan).value.alignment;
  }
  const {value}=run.read();
  if (value?.root!==root || value.runId!==runId) throw Error('Unknown run or root changed');
  if (value.kind==='legacy-handoff') {
    if (!['status','summary'].includes(command)) throw Error('Imported history requires reconciliation');
    return {...value,current:{status:value.revision===inventory(root).digest?'HANDOFF':'STALE'}};
  }
  switch (command) {
    case 'answer': return answer(run,json(arg));
    case 'prepare': return prepare(run,adapter,arg);
    case 'request': return requestChange(run,adapter,arg,extra[0]);
    case 'collect': return reconcile(run,adapter,arg);
    case 'accept': return acceptChange(run,arg,{reason:extra[0],reviewer:extra[1] ?? null});
    case 'integrate': return integrate(run);
    case 'review':
      if (extra[0]==='--retry') return requestReview(run,adapter,arg,undefined,extra[1] ?? '');
      return arg && arg!=='both' ? requestReview(run,adapter,arg,extra[0]) :
      Promise.all(['technical','requirements'].map(axis=>requestReview(run,adapter,axis,extra[0])));
    case 'validate': return requestValidation(run,adapter,arg);
    case 'promote': return promote(run);
    case 'retro': return triage(run,json(arg));
    case 'summary': return {...summary(value),current:status(run)};
    case 'status': return {...value,current:status(run)};
    default: throw Error('Unknown action');
  }
}
try {
  if (command==='--version' && process.argv.length===3)
    console.log(json(new URL('../package.json',import.meta.url)).version);
  else console.log(JSON.stringify(await main(),null,2));
}
catch(error) { console.error(error.message); process.exitCode=1; }
