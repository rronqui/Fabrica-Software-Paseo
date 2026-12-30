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
  const fill=(name,value)=>act(async()=>tree.root.findByProps({accessibilityLabel:name}).props.onChangeText(value));
  return {calls,tap,button,tick,fill,text:()=>tree.root.findAllByType('Text').map(row=>row.children.join('')).join(' ')};
}

test('Um segundo provedor amplia o rascunho e tarefas distintas mantêm modelos e esforços próprios',async t=>{
  const other={...model,provider:'q',id:'Outro',label:'Outro',ref:'q-model',efforts:['high','low']};
  const providers=[...source.providers,{...source.providers[0],id:'q',label:'Outro provedor',ref:'q-ref'},
    {...source.providers[0],id:'x',ref:'x-ref',label:'Restrito'}];
  const {id,...origin}=target;
  const selected={...origin,provider:'q',model:'Outro',effort:'high',service:'q'};
  const local={...selected,id:'local-q'};
  const p=await panel(t,{
    configRead:()=>({...saved,base:{...base,restrictions:{capacity:8,allowedProviders:['p']}},
      rootRestrictions:{allowedProviders:['p','q']}}),
    configCatalog:({op,model:ref,provider,providers:allowed,patch})=>({...source,op,providers,
      models:[model,other].filter(m=>provider?m.provider+'-ref'===provider:!allowed||allowed.includes(m.provider)),
      model:ref===other.ref?other:model,choices:op==='detail'&&ref===other.ref?
        (patch.localTargets?[{id:local.id,available:true,reasons:[],assignments:['validate']}]:[]):choices}),
    configLocalTargets:({op})=>({op,sessionId:'a',revision:'r',canGrant:true,
      rows:[{provider:'q',model:'Outro',effort:'high',mode:'test',reservations:[]}]}),
    configGrant:({op})=>({op,sessionId:'a',expiresAt:'2099-01-01T12:00:00.000Z',
      ...(op==='preview'?{target:selected,previewId:'confirmar',revision:'r'}:{target:local,revision:'r2'})}),
  });
  await p.tap('Atividades e risco');
  await p.tap('Baixo risco · Requisitos · Não informado');
  await p.tap('Trocar provedor, modelo ou esforço');
  assert.deepEqual(p.calls.at(-1).input.providers,['p']);
  assert.ok(!p.button('Escolher q · Outro'));
  await p.tap('Voltar aos cadastrados');
  await p.tap('Escolher d2');
  await p.tap('Seções');
  await p.tap('Modelos e dados');
  await p.tap('Provedores permitidos · p');
  assert.ok(p.button('Restrito').props.disabled);
  await p.tap('Outro provedor');
  assert.equal(p.calls.at(-1).input.provider,'q-ref');
  await p.tap('Escolher q · Outro');
  assert.ok(!p.button('medium'));
  await p.tap('high');
  await p.tap('Qualidade 2');
  await p.tap('Revisar autorização');
  await p.tap('Confirmar autorização');
  assert.ok(p.button('Provedores permitidos · p, q'));
  await p.tap('Seções');
  await p.tap('Atividades e risco');
  await p.tap('Baixo risco · Validação · Não informado');
  await p.tap('Trocar provedor, modelo ou esforço');
  assert.deepEqual(p.calls.at(-1).input.providers,['p','q']);
  await p.tap('Outro provedor');
  await p.tap('Escolher q · Outro');
  await p.tap('high');
  await p.tap('Voltar aos modelos');
  await p.tap('Nuvem');
  await p.tap('Escolher p · M/v:1');
  assert.ok(!p.button('high'));
  await p.tap('Voltar aos modelos');
  await p.tap('Outro provedor');
  await p.tap('Escolher q · Outro');
  assert.ok(!p.button('Escolher Outro · high · q'));
  await p.tap('high');
  await p.tap('Escolher Outro · high · q');
  await p.tap('Baixo risco · Teste RED · Não informado');
  const query=p.calls.at(-1).input;
  assert.deepEqual(query.patch.profiles.low.preferByAssignment,{requirements:'d2',validate:'local-q'});
  assert.equal(query.patch.localTargets[0].provider,'q');
  assert.ok(!p.calls.some(c=>c.name==='configApply'||c.input.op==='commit'));
});

test('Orienta retirar o provedor no perfil explícito antes de retirá-lo do projeto',async t=>{
  const config={...base,targets:[target,{...target,id:'d2',provider:'q'}],
    restrictions:{capacity:8,allowedProviders:['p','q']}};
  const patch={profiles:{low:{restrictions:{allowedProviders:['p','q']}}}};
  const p=await panel(t,{configRead:()=>({...saved,base:config,config,patch})});
  await p.tap('Modelos e dados');
  await p.tap('Provedores permitidos · p, q');
  assert.equal(p.button('q').props.disabled,true);
  assert.match(p.text(),/Altere primeiro · Baixo risco · Provedores permitidos/);
  await p.tap('Cancelar');
  await p.tap('Seções');
  await p.tap('Atividades e risco');
  await p.tap('Avançado');
  await p.tap('Baixo risco · Provedores permitidos · p, q');
  await p.tap('q');
  await p.tap('Seções');
  await p.tap('Modelos e dados');
  await p.tap('Provedores permitidos · p, q');
  await p.tap('q');
  await p.tap('Revisar 2 alterações');
  const proposed=p.calls.at(-1).input.patch;
  assert.deepEqual(proposed.profiles.low.restrictions.allowedProviders,['p']);
  assert.deepEqual(proposed.restrictions.allowedProviders,['p']);
});

for(const offline of [false,true]) test('Retirar provedor ausente com catálogo '+(offline?'indisponível':'parcial'),async t=>{
  const config={...base,targets:[target,{...target,id:'d2',provider:'q'}],
    restrictions:{capacity:8,allowedProviders:['p','q']}};
  const p=await panel(t,{
    configRead:()=>({...saved,base:config,config}),
    configCatalog:({op})=>offline?{ok:false,error:'CATALOG_UNAVAILABLE'}:{...source,op,choices,models:[model]},
  });
  await p.tap('Modelos e dados');
  await p.tap('Provedores permitidos · p, q');
  await p.tap('q');
  assert.ok(p.button('Provedores permitidos · p'));
  await p.tap('Provedores permitidos · p');
  assert.ok(!p.button('q')||p.button('q').props.disabled);
  await p.tap('Cancelar');
  await p.tap('Revisar 1 alteração');
  assert.deepEqual(p.calls.at(-1).input.patch,{restrictions:{allowedProviders:['p']}});
  assert.ok(!p.calls.some(c=>c.name==='configGrant'));
});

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

for(const error of ['DENIED','PROJECT_OWNER_REQUIRED']) {
  test('Acesso na lista de autorizações · ' + error,async t=>{
    const p=await panel(t,{configGrants:()=>({ok:false,error})});
    await p.tap('Modelos e dados');
    await p.tap('Avançado');
    await p.tap('Gerenciar autorizações');
    if(error==='DENIED') {
      assert.match(p.text(),/Sem acesso/);
      assert.ok(!p.button('Gerenciar autorizações'));
    } else {
      assert.match(p.text(),/Somente o proprietário/);
      await p.tap('Cancelar');
      assert.ok(p.button('Gerenciar autorizações'));
    }
  });
}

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

test('Proprietário autoriza pela atividade com modo padrão e conserva o restante do rascunho',async t=>{
  const offer={...model,id:'Novo',label:'Novo',efforts:['low','high'],modes:['outro','test']};
  const {id,...origin}=target;
  const cost={amount:0.01,unit:'token',currency:'USD'};
  const selected={...origin,model:offer.id,effort:'high',cost};
  const local={...selected,id:'local-teste'};
  const p=await panel(t,{
    configCatalog:({op})=>({...source,op,models:[offer],model:offer,choices:[],total:op==='detail'?0:1}),
    configLocalTargets:({op,patch})=>op==='prepare' ? {op,sessionId:'a',revision:'r',canGrant:true,
      rows:[{model:offer.id,provider:'p',mode:'test',effort:'high',reservations:[]}]} :
      {...saved,op,patch,revision:'r2',previewId:'revisao'},
    configGrant:({op})=>({op,sessionId:'a',expiresAt:'2099-01-01T12:00:00.000Z',
      ...(op==='preview'?{revision:'r',target:selected,previewId:'permissao'}:{revision:'r2',target:local})}),
  });
  await p.tap('Aumentar Vagas iniciais');
  await p.tap('Atividades e risco');
  await p.tap('Baixo risco · Implementação GREEN · Não informado');
  await p.tap('Trocar provedor, modelo ou esforço');
  await p.tap('Nuvem');
  assert.equal(p.calls.at(-1).input.provider,'p-ref');
  await p.tap('Escolher p · Novo');
  await p.tap('high');
  assert.ok(p.button('Revisar autorização').props.disabled);
  await p.tap('Ajuda sobre Qualidade declarada');
  assert.match(p.text(),/classe 3 é a mais alta/);
  await p.tap('Qualidade 2');
  await p.tap('Serviço, validade e preço');
  await p.fill('Preço por unidade','0,01');
  assert.ok(p.button('Revisar autorização').props.disabled);
  await p.fill('Moeda','usd');
  await p.fill('Unidade de cobrança','token');
  await p.fill('Validade em dias','7');
  await p.tap('Revisar autorização');
  assert.deepEqual(p.calls.at(-1).input,{op:'preview',version:1,workspaceId:'A',revision:'r',generation:'g',
    model:'m-ref',effort:'high',mode:'test',service:'a',allowedData:['internal'],qualityClass:2,days:7,cost});
  assert.match(p.text(),/Autorizar em Projeto/);
  await p.tap('Confirmar autorização');
  assert.deepEqual(p.calls.filter(c=>c.name==='configGrant').at(-1).input,
    {op:'confirm',version:1,workspaceId:'A',revision:'r',previewId:'permissao'});
  await p.tap('Revisar 4 alterações');
  assert.equal(p.calls.at(-1).input.revision,'r2');
  assert.deepEqual(p.calls.at(-1).input.patch,{parallelism:{default:3},localTargets:[local],
    profiles:{low:{preferByAssignment:{GREEN:local.id},restrictions:{allowedTargets:['d1','d2',local.id]}}}});
  assert.ok(!p.calls.some(c=>c.input.op==='commit'||c.name==='configApply'));
});

test('Conta sem autorização recebe orientação na atividade e não pode emitir concessão',async t=>{
  const p=await panel(t,{
    configCatalog:({op})=>({...source,op,models:[model],model,choices:[],total:op==='detail'?0:1}),
    configLocalTargets:({op})=>({op,sessionId:'a',revision:'r',canGrant:false,
      rows:[{model:model.id,provider:'p',mode:'test',effort:'medium',reservations:[]}]}),
  });
  await p.tap('Atividades e risco');
  await p.tap('Baixo risco · Implementação GREEN · Não informado');
  await p.tap('Trocar provedor, modelo ou esforço');
  await p.tap('Escolher p · M/v:1');
  assert.match(p.text(),/Peça ao proprietário/);
  assert.ok(!p.button('Revisar autorização'));
  assert.ok(!p.calls.some(c=>c.name==='configGrant'));
});

test('Gerenciar autorizações exige prévia, alerta sobre uso e permite renovar sem alterar o cadastro',async t=>{
  const local={...target,id:'local-aprovado'};
  const patch={localTargets:[local],profiles:{low:{preferByAssignment:{GREEN:local.id}}}};
  let active=true;
  const revision=()=>active?'r':'r2';
  const p=await panel(t,{
    configRead:()=>({...saved,patch,revision:revision(),config:{...base,targets:active?[...base.targets,local]:base.targets}}),
    configGrants:({op})=>{
      const info={op,sessionId:'a',revision:revision()};
      const grant={target:local,expiresAt:'2099-01-01T00:00:00.000Z'};
      if(op==='list') return {...info,rows:[{...grant,active,...(!active&&{revokedAt:'2026-01-01T00:00:00.000Z'})}]};
      if(op==='revoke') {
        active=false;
        return {...info,revision:revision(),id:local.id};
      }
      return {...info,...grant,previewId:op+'-ticket'};
    },
    configGrant:({op})=>{
      active=true;
      return {op,sessionId:'a',revision:revision(),target:local,expiresAt:'2099-01-01T00:00:00.000Z'};
    },
  });
  await p.tap('Modelos e dados');
  assert.ok(!p.button('Gerenciar autorizações'));
  await p.tap('Avançado');
  assert.ok(!p.calls.some(c=>c.name==='configGrants'));
  await p.tap('Gerenciar autorizações');
  await p.tap('Revisar revogação');
  assert.match(p.text(),/pode bloquear atividades/);
  assert.equal(active,true);
  await p.tap('Confirmar revogação');
  assert.deepEqual(p.calls.find(c=>c.input.op==='revoke').input,
    {op:'revoke',previewId:'preview-ticket',revision:'r',version:1,workspaceId:'A'});
  assert.match(p.text(),/Destino suspenso/);
  await p.tap('Gerenciar autorizações');
  await p.tap('Revisar renovação');
  assert.deepEqual(p.calls.at(-1).input,{op:'renew',id:local.id,days:30,revision:'r2',version:1,workspaceId:'A'});
  await p.tap('Confirmar renovação');
  assert.equal(p.calls.find(c=>c.name==='configGrant').input.previewId,'renew-ticket');
  assert.ok(active);
  assert.doesNotMatch(p.text(),/Destino suspenso/);
  assert.ok(!p.button('Revisar 1 alteração'));
});

test('Rascunho em edição permite consultar sem revogar',async t=>{
  const p=await panel(t,{configGrants:({op})=>({op,sessionId:'a',revision:'r',
    rows:[{target,expiresAt:'2099-01-01T00:00:00.000Z',active:true}]})});
  await p.tap('Aumentar Vagas iniciais');
  await p.tap('Modelos e dados');
  await p.tap('Avançado');
  await p.tap('Gerenciar autorizações');
  assert.ok(p.button('Revisar revogação').props.disabled);
  assert.match(p.text(),/Aplique ou descarte o rascunho/);
});

test('Um provedor herdado excluído pelo cadastro pessoal não oferece inclusão sem efeito', async t => {
  const p = await panel(t, {
    configRead: () => ({ ...saved, base: { ...base, restrictions: { capacity: 8, allowedProviders: ['outro'] } } }),
    configCatalog: ({ op }) => ({ ...source, op, choices: [{ ...choices[0], reasons: ['PROJECT_RESTRICTION_DENIED'] }] }),
  });
  await p.tap('Atividades e risco');
  await p.tap('Baixo risco · Implementação GREEN · Não informado');
  assert.match(p.text(), /O cadastro pessoal não permite este provedor/);
  assert.ok(!p.button('Verificar e incluir no perfil'));
});

test('Inclusão na lista do perfil exige revalidação do motor para a mesma atividade',async t=>{
  const patch={profiles:{low:{restrictions:{allowedTargets:['d1']}}}};
  let allowed=false;
  const p=await panel(t,{
    configRead:()=>({...saved,patch}),
    configCatalog:({op,current})=>({...source,op,choices:[current && allowed ? choices[1] :
      {...choices[0],id:'d2',reasons:[current?'QUALITY_OUTSIDE':'PROJECT_RESTRICTION_DENIED']}]}),
  });
  await p.tap('Atividades e risco');
  await p.tap('Baixo risco · Implementação GREEN · Não informado');
  await p.tap('Verificar e incluir no perfil');
  assert.match(p.text(),/Não foi possível incluir. Qualidade fora dos limites/);
  assert.ok(!p.button('Revisar 2 alterações'));
  allowed=true;
  await p.tap('Verificar e incluir no perfil');
  const proposed=p.calls.at(-1).input;
  assert.deepEqual(proposed.assignments,['GREEN']);
  await p.tap('Revisar 2 alterações');
  assert.deepEqual(proposed.patch,{profiles:{low:{preferByAssignment:{GREEN:'d2'},restrictions:{allowedTargets:['d1','d2']}}}});
  assert.deepEqual(p.calls.at(-1).input.patch,proposed.patch);
});
