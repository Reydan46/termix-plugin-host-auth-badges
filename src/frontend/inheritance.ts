import type { PluginHostRecord } from '@termix-ssh/plugin-sdk/frontend';
export const HOST_GROUP_KEYS = ['compositionOverride', 'sourceOverride', 'methodOverride'] as const;
export type HostGroupKey=(typeof HOST_GROUP_KEYS)[number];
export function canInheritAppearance(host:PluginHostRecord){
  return Number.isSafeInteger(Number(host.id))&&Number(host.id)>0&&!host.sharedCopy&&!host.isShared&&!host.quickConnectLogin;
}
export interface InheritanceHost {id:string;name:string}
export function createInheritanceController(){
  let host:InheritanceHost|null=null;
  const listeners=new Set<()=>void>();
  const publish=()=>{for(const listener of listeners)listener();};
  return {
    get:()=>host,
    subscribe(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};},
    open(record:PluginHostRecord){
      host={id:String(record.id),name:record.name};publish();
    },
    close(){if(host){host=null;publish();}},
  };
}
export type InheritanceController=ReturnType<typeof createInheritanceController>;
