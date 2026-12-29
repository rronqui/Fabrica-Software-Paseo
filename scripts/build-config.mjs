import {createRequire,isBuiltin} from 'node:module';
import {join} from 'node:path';
import {readQualityFile} from '../tdd-orchestrator/lib/quality.mjs';

export async function editorFiles(root,version) {
  const plugin='plugins/fabrica-config';
  const {build}=createRequire(join(root,'plugins/fabrica-monitor/package.json'))('esbuild');
  const contents=[
    'export {projectCommand,grantProjectTarget,listProjectGrants,revokeProjectGrant} from "./core/project-service.mjs";',
    'export {catalogModelId} from "./core/routing-catalog.mjs";',
    'export {projectRoot} from "./core/project-store.mjs";',
    'export {catalogChoices,catalogProof} from "./core/project-catalog.mjs";',
    'export {id,externalModelId} from "./core/routing-schema.mjs";',
    'export {authorize} from "./core/project-access.mjs";',
    'export const version='+JSON.stringify(version)+';'
  ].join('\n');
  const defaults=readQualityFile(root,'config/routing.defaults.json').toString();
  const {outputFiles,metafile}=await build({
    absWorkingDir:root,stdin:{contents,resolveDir:root,sourcefile:'editor.mjs'},
    define:{__FABRICA_ROUTING_DEFAULTS__:JSON.stringify(defaults)},
    bundle:true,write:false,platform:'node',format:'esm',target:'node20',metafile:true,
  });
  if(outputFiles.length!==1 || Object.values(metafile.outputs).some(o=>o.imports.some(i=>!i.external||!isBuiltin(i.path))))
    throw Error('O editor exige dependências externas');
  const files=new Map([
    [plugin+'/server/engine.js',Buffer.from(outputFiles[0].contents)],
    [plugin+'/server/version.ts',Buffer.from('export default { name: "fabrica-config", version: '+JSON.stringify(version)+' } as const\n')],
  ]);
  for(const name of ['paseo-plugin.json','package.json']) {
    const path=plugin+'/'+name;
    const data=JSON.parse(readQualityFile(root,path));
    files.set(path,Buffer.from(JSON.stringify({...data,version},null,2)+'\n'));
  }
  return files;
}
