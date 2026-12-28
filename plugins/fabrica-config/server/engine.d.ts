import type { PluginHandlerContext } from '@getpaseo/plugin/server'
import type { CatalogTarget } from '../shared/contract'
export function authorize(ctx:PluginHandlerContext, id:string):Promise<{root:string, actor:string}>
export function projectCommand(action:string,root:string,input:unknown,actor:string): Record<string,any>
export const version:string
export function projectRoot(path:string):string
export function id(value:unknown):value is string
export function externalModelId(value:unknown):value is string
export function catalogChoices(root:string,input:unknown,actor:string):{
  id:string,assignments:string[],reasons:string[],target:CatalogTarget
}[]
export function catalogProof(saved:Record<string,any>,proposal:Record<string,any>):(CatalogTarget|CatalogTarget[])[]
