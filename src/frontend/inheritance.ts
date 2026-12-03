import type { PluginHostRecord } from '@termix-ssh/plugin-sdk/frontend';
export const HOST_GROUP_KEYS = ['compositionOverride', 'sourceOverride', 'methodOverride'] as const;
export type HostGroupKey=(typeof HOST_GROUP_KEYS)[number];
export function canInheritAppearance(host:PluginHostRecord){
  return Number.isSafeInteger(Number(host.id))&&Number(host.id)>0&&!host.sharedCopy&&!host.isShared&&!host.quickConnectLogin;
}
const appearanceKey=(values:Record<string,unknown>|undefined)=>JSON.stringify(HOST_GROUP_KEYS.map(key=>values?.[key]??null));
interface SavedAppearance {baseline:string;values:Record<string,unknown>;hostId:string;userId:string}
/** Bridge a confirmed server reset until the shell replaces its cached host record. */
export function createSavedAppearanceStore(){
  const saved=new Map<string,SavedAppearance>(),listeners=new Set<()=>void>();
  const key=(userId:string,hostId:string)=>JSON.stringify([userId,hostId]);
  const publish=()=>{for(const listener of listeners)listener();};
  return {
    subscribe(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};},
    get:(userId:string,hostId:string)=>saved.size?saved.get(key(userId,hostId)):undefined,
    entries:(userId:string,hostId?:string)=>[...saved.values()].filter(snapshot=>snapshot.userId===userId&&(hostId===undefined||snapshot.hostId===hostId)),
    set(userId:string,hostId:string,before:Record<string,unknown>|undefined,after:Record<string,unknown>,expected?:SavedAppearance){
      const id=key(userId,hostId);
      if(expected&&saved.get(id)!==expected)return;
      const values=Object.fromEntries(HOST_GROUP_KEYS.map(field=>[field,after[field]]));
      const baseline=expected?.baseline??appearanceKey(before);
      if(baseline===appearanceKey(values))saved.delete(id);
      else saved.set(id,{baseline,values,hostId,userId});
      publish();
    },
    resolve(snapshot:SavedAppearance|undefined,current:Record<string,unknown>|undefined){
      return snapshot&&appearanceKey(current)===snapshot.baseline?snapshot.values:current;
    },
    reconcile(userId:string,hostId:string,current:Record<string,unknown>|undefined,snapshot:SavedAppearance|undefined){
      if(!snapshot||!saved.size)return;
      const id=key(userId,hostId);
      if(saved.get(id)===snapshot&&appearanceKey(current)!==snapshot.baseline){saved.delete(id);publish();}
    },
    clear(hostId?:string){
      if(!saved.size)return;
      if(hostId===undefined)saved.clear();
      else for(const [id,snapshot] of saved)if(snapshot.hostId===hostId)saved.delete(id);
      publish();
    },
  };
}
