import type { HostDefaultsContextValue, HostDefaultsTarget, getHostDefaultsLevel, ResolvedHostDefault } from '@termix-ssh/plugin-sdk/ui';
import { HOST_GROUP_KEYS, hostGroupFullKey, type HostGroupKey } from './inheritance.ts';

export interface ParentDefault {
  source?: ResolvedHostDefault['source'];
  available:boolean;
  value?:unknown;
}
export type ParentDefaults=Partial<Record<HostGroupKey,ParentDefault>>;
type HostDefaultsLevelData=Awaited<ReturnType<typeof getHostDefaultsLevel>>;

/** Read native parent fields without resetting the form to discover their values. */
export async function loadParentDefaults(context:Pick<HostDefaultsContextValue,'mode'|'source'|'isAvailable'>,
  readLevel:(target:HostDefaultsTarget)=>Promise<HostDefaultsLevelData>):Promise<ParentDefaults> {
  const requests=new Map<string,Promise<HostDefaultsLevelData>>();
  const entries=await Promise.all(HOST_GROUP_KEYS.map(async key=>{
    const fullKey=hostGroupFullKey(key),source=context.source(fullKey);
    const unavailable:ParentDefault={source,available:false};
    if(!context.isAvailable(fullKey)||!source)return [key,unavailable] as const;
    if(source.level==='builtin')return [key,{source,available:true,value:''}] as const;
    // Host editors may be editing another owner's host. This endpoint only
    // reads the signed-in user's defaults; the context does not expose owner id.
    if(source.level==='user'&&context.mode==='host')return [key,unavailable] as const;
    if(source.level==='folder'&&source.folderId===undefined)return [key,unavailable] as const;
    const target:HostDefaultsTarget={level:source.level,...(source.level==='folder'?{folderId:source.folderId}:{})};
    const requestKey=JSON.stringify(target);
    try {
      let request=requests.get(requestKey);
      if(!request){request=readLevel(target);requests.set(requestKey,request);}
      const data=await request;
      if(Object.hasOwn(data.values,fullKey))return [key,{source,available:true,value:data.values[fullKey]}] as const;
      const inherited=data.inherited[fullKey];
      return [key,inherited?{source:inherited.source,available:true,value:inherited.value}:unavailable] as const;
    } catch {return [key,unavailable] as const;}
  }));
  return Object.fromEntries(entries);
}
