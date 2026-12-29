import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const plugin=new URL('../plugins/fabrica-config/',import.meta.url);
const fromPlugin=createRequire(new URL('package.json',plugin));
const React=fromPlugin('react');
const { act }=React;
const target={id:'d1',adapter:'paseo',authority:'lab',provider:'p',model:'M/v:1',service:'a',
  effort:'medium',mode:'test',qualityClass:2,allowedData:['internal']};
const profile={strategy:'balanced',restrictions:{allowedTargets:['d1','d2']}};
const base={targets:[target,{...target,id:'d2',service:'b'}],profiles:{low:profile,high:profile},
  restrictions:{capacity:8},parallelism:{default:2,mode:'static'},sizing:{tiers:[{upTo:12,limit:40}]}};
const risk={eligibility:[{assignment:'GREEN',targets:['d1','d2']}],dataClass:'internal'};
const saved={base,config:base,revision:'r',host:'lab',project:'Projeto',patch:{},sessionId:'a',
  warnings:[],expansions:[],impacts:[],risks:{low:risk,high:risk}};
const source={generation:'g',sessionId:'a',state:'ready',consultedAt:new Date().toISOString(),
  providers:[{id:'p',ref:'p-ref',label:'Nuvem',status:'ready',count:1,
    fetchedAt:new Date(Date.now()-39*60000).toISOString(),issue:null}],total:2,nextCursor:null};
const choices=[{id:'d1',available:false,reasons:['QUALITY_OUTSIDE'],assignments:[]},
  {id:'d2',available:true,reasons:[],assignments:['GREEN'],exclusions:{draft:'SHORT_ROUTE'}}];
const model={ref:'m-ref',id:target.model,label:'Modelo',provider:'p',efforts:['medium'],modes:['test'],defaultMode:'test',issue:null};

async function panel(t,overrides={}) {
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  globalThis.IS_REACT_NATIVE_TEST_ENVIRONMENT=true;
  const calls=[], timers=new Map(), revisions=new Set();
  const handlers={configRead:()=>saved,configPreview:({patch})=>({...saved,patch,previewId:'preview'}),
    configCatalog:({op})=>({...source,op,models:[model],model,choices}),...overrides};
  const rpc=name=>async input=>{
    calls.push({name,input});
    const data=await handlers[name](input);
    return data.ok===false?data:{ok:true,data};
  };
  const native={View:'View',Pressable:'Pressable',Text:'Text',TextInput:'TextInput',ScrollView:'ScrollView',
    KeyboardAvoidingView:'KeyboardAvoidingView',AppState:{currentState:'active',addEventListener:()=>({remove(){}})},
    useWindowDimensions:()=>({width:360,height:720,fontScale:2})};
  const ui={Icon:'Icon',Modal:Object.assign(({children})=>children,{Content:({children})=>children})};
  const api={useWorkspaceLayout:()=>true,useRpc:rpc};
  const {outputFiles}=await fromPlugin('esbuild').build({entryPoints:[fileURLToPath(new URL('client/Editor.tsx',plugin))],
    bundle:true,write:false,format:'cjs',platform:'node',jsx:'automatic',
    external:['react','react-native','@getpaseo/plugin','*shared/contract']});
  const module={exports:{}};
  new Function('module','exports','require','setTimeout','clearTimeout','setInterval','clearInterval',outputFiles[0].text)(
    module,module.exports,key=>
    key==='react-native'?native:key.endsWith('shared/contract')?new Proxy({},{get:(_,name)=>name}):
      key==='@getpaseo/plugin/client'?api:key==='@getpaseo/plugin/client/ui'?ui:fromPlugin(key),
    (fn,ms)=>{timers.set(fn,ms);return fn;},fn=>timers.delete(fn),
    (fn,ms)=>{assert.equal(ms,2000);revisions.add(fn);return fn;},fn=>revisions.delete(fn));
  let tree;
  const props={workspaceId:'A',host:{id:'lab'},theme:{colors:{}},tab:{id:'tab'},layout:{compact:true},
    access:{allows:()=>true,subscribe:()=>()=>{}}};
  t.after(async()=>{
    await act(async()=>tree?.unmount());
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
    delete globalThis.IS_REACT_NATIVE_TEST_ENVIRONMENT;
    assert.equal(timers.size,0);
    assert.equal(revisions.size,0);
  });
  await act(async()=>{ tree=fromPlugin('react-test-renderer').create(React.createElement(module.exports.Editor,props)); });
  const button=name=>tree.root.findAllByType('Pressable').find(row=>row.props.accessibilityLabel===name);
  const tap=name=>act(async()=>{
    const control=button(name);
    assert.ok(control&&!control.props.disabled,name+' indisponível');
    await control.props.onPress();
  });
  const tick=ms=>act(async()=>{
    if(ms===2000) { for(const fn of revisions) await fn(); return; }
    const [fn]=[...timers].find(([,delay])=>delay===ms)??[];
    assert.ok(fn,'temporizador em '+ms+' ms');
    timers.delete(fn);
    await fn();
  });
  return {calls,tap,button,tick,text:()=>tree.root.findAllByType('Text').map(row=>row.children.join('')).join(' ')};
}

test('C03/C06/C10 · o seletor da atividade separa serviços e preserva o ID canônico',async t=>{
  const p=await panel(t);
  await p.tap('Atividades e risco');
  await p.tap('Baixo risco · Implementação GREEN · Não informado');
  const query=p.calls.find(c=>c.input.op==='choices');
  assert.ok(query,'o seletor deve consultar o motor para o rascunho');
  assert.deepEqual(query.input.assignments,['GREEN']);
  assert.equal(p.button('Escolher d1')?.props.disabled,true);
  await p.tap('Escolher d2');
  await p.tap('Revisar 1 alteração');
  assert.deepEqual(p.calls.at(-1).input.patch,{profiles:{low:{preferByAssignment:{GREEN:'d2'}}}});
});

test('C09/C23 · exploração explica a idade do provedor e prepara sem gravar',async t=>{
  const p=await panel(t,{configLocalTargets:()=>({sessionId:'a',op:'prepare',revision:'r',
    rows:[{model:model.id,provider:'p',effort:'medium',mode:'test',reservations:[]}]})});
  await p.tap('Modelos e dados');
  await p.tap('Explorar Paseo');
  await p.tap('Provedores · 1 de 1');
  assert.match(p.text(),/39 min/);
  await p.tap('Ocultar provedores');
  await p.tap('Detalhes de M/v:1');
  await p.tap('Adicionar combinação');
  await p.tap('Preparar cadastro');
  assert.deepEqual(p.calls.at(-1).input.rows,[{model:'m-ref',effort:'medium',mode:'test'}]);
  assert.match(p.text(),/concessão/);
  assert.equal(p.calls.some(c=>c.input.op==='commit'||c.name==='configApply'),false);
});

test('C09/C18 · concessão explícita vira um único rascunho e commit só recebe o token',async t=>{
  const reservation={...target,id:'d3',service:'novo'};
  const patch={localTargets:[reservation]};
  const p=await panel(t,{configLocalTargets:({op})=>op==='prepare' ?
    {op,sessionId:'a',revision:'r',rows:[{model:model.id,provider:'p',effort:'medium',mode:'test',reservations:[reservation]}]} :
    {...saved,op,revision:op==='review'?'r':'r2',previewId:'p1',patch}});
  await p.tap('Modelos e dados');
  await p.tap('Explorar Paseo');
  await p.tap('Detalhes de M/v:1');
  await p.tap('Adicionar combinação');
  await p.tap('Adicionar combinação');
  await p.tap('Preparar cadastro');
  assert.equal(p.calls.at(-1).input.rows.length,1);
  assert.ok(p.button('Cadastrar no rascunho · 0').props.disabled);
  await p.tap('Incluir novo');
  await p.tap('Cadastrar no rascunho · 1');
  await p.tap('Revisar 1 alteração');
  assert.match(p.text(),/cadastro compartilhado/);
  await p.tap('Aplicar ao projeto Projeto');
  const requests=p.calls.filter(c=>c.name==='configLocalTargets').map(c=>c.input);
  assert.deepEqual(requests.map(r=>r.op),['prepare','review','commit']);
  assert.deepEqual(requests[1].patch,patch);
  assert.equal(requests[2].previewId,'p1');
  assert.ok(!('patch' in requests[2]));
});

test('C13 · lote aplica exclusivamente as atividades projetadas para o rascunho',async t=>{
  const p=await panel(t);
  await p.tap('Atividades e risco');
  await p.tap('Destino em lote · Não informado');
  await p.tap('Escolher d2');
  assert.match(p.text(),/Excluída · Fora da rota curta/);
  await p.tap('Usar nas atividades compatíveis');
  await p.tap('Revisar 1 alteração');
  assert.deepEqual(p.calls.at(-1).input.patch,{profiles:{low:{preferByAssignment:{GREEN:'d2'}}}});
});

test('C02/C26 · cursor sai da captura e perda de autorização limpa a tela',async t=>{
  const p=await panel(t,{configCatalog:({op,cursor})=>cursor ? {ok:false,error:'DENIED'} :
    {...source,op,choices,nextCursor:'opaco'}});
  await p.tap('Modelos e dados');
  await p.tap('Próxima página');
  assert.equal(p.calls.at(-1).input.cursor,'opaco');
  assert.match(p.text(),/Sem acesso/);
  assert.doesNotMatch(p.text(),/M\/v:1/);
});

test('C36 · acompanhamento da revisão não dispara coleta e a oferta estável reduz consultas',async t=>{
  const p=await panel(t,{configRead:input=>input.ifRevision?{sessionId:'a',unchanged:true}:saved});
  await p.tap('Modelos e dados');
  await p.tick(2000);
  const count=()=>p.calls.filter(c=>c.name==='configCatalog').length;
  assert.equal(count(),1);
  for(const delay of [30000,60000,60000,120000]) await p.tick(delay);
  assert.equal(count(),5);
});

test('C04 · mudar de modelo mantém filhos válidos e explica os que perderam validade',async t=>{
  const models=[model,{...model,ref:'segundo',id:'B',efforts:['low','medium'],modes:['test','outro']},
    {...model,ref:'terceiro',id:'C',efforts:['low','high']}];
  const p=await panel(t,{configCatalog:({op,model:ref})=>({...source,op,models,model:models.find(m=>m.ref===ref),choices})});
  await p.tap('Modelos e dados');
  await p.tap('Explorar Paseo');
  await p.tap('Detalhes de M/v:1');
  await p.tap('Voltar aos modelos');
  await p.tap('Detalhes de B');
  assert.ok(p.button('Esforço anunciado · medium'));
  assert.ok(p.button('Modo anunciado · test'));
  await p.tap('Voltar aos modelos');
  await p.tap('Detalhes de C');
  assert.match(p.text(),/esforço anterior/i);
  assert.ok(p.button('Modo anunciado · test'));
});

test('C23 · falha prolongada mostra cadastro e não libera escolha sem oferta',async t=>{
  const p=await panel(t,{configCatalog:()=>({ok:false,error:'CATALOG_UNAVAILABLE'})});
  await p.tap('Atividades e risco');
  await p.tap('Baixo risco · Implementação GREEN · Não informado');
  assert.match(p.text(),/Somente cadastro/);
  assert.match(p.text(),/M\/v:1/);
  assert.ok(!p.button('Escolher d2'));
});
