import type { PluginHandlerContext } from '@getpaseo/plugin/server'
export function authorize(ctx:PluginHandlerContext, id:string):Promise<{root:string, actor:string}>
export function projectCommand(action:string,root:string,input:unknown,actor:string): Record<string,any>
export const version:string
