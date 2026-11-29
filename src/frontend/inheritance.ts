/** Host-default keys are namespaced by the stable plugin id. */
export const HOST_GROUP_KEYS = ['compositionOverride', 'sourceOverride', 'methodOverride'] as const;
export type HostGroupKey = (typeof HOST_GROUP_KEYS)[number];
export const hostGroupFullKey = (key:HostGroupKey):string=>`host-auth-badges.${key}`;
export interface HostDefaultsReset {
  isAvailable:(fullKey:string)=>boolean;
  isOwn:(fullKey:string)=>boolean;
  reset:(fullKey:string)=>void;
}
export function canResetHostGroup(context:HostDefaultsReset|null,key:HostGroupKey):boolean {
  const fullKey=hostGroupFullKey(key);
  return !!context?.isAvailable(fullKey)&&context.isOwn(fullKey);
}
/** Invoke each native reset callback synchronously in one UI event. */
export function resetHostGroups(context:HostDefaultsReset|null,keys:readonly HostGroupKey[]):number {
  if(!context)return 0;
  let resetCount=0;
  for(const key of keys){
    const fullKey=hostGroupFullKey(key);
    if(context.isAvailable(fullKey)&&context.isOwn(fullKey)){
      context.reset(fullKey);
      resetCount++;
    }
  }
  return resetCount;
}
export const GROUP_LABEL_KEYS: Readonly<Record<HostGroupKey,string>> = {
  compositionOverride:'ui.inheritComposition',
  sourceOverride:'ui.inheritSource',
  methodOverride:'ui.inheritMethod',
};
/** Never assert that a non-empty effective value is a locally stored override.
 * An inherited folder field can also be non-empty in the custom editor.
 */
export function hostFieldPresence(values: Record<string,unknown>, key: HostGroupKey):'empty'|'effective' {
  const value=values[key];
  return value===null || value===undefined || value===''?'empty':'effective';
}
export function inheritanceSummary(values:Record<string,unknown>):{key:HostGroupKey;present:boolean}[] {
  return HOST_GROUP_KEYS.map(key=>({key,present:hostFieldPresence(values,key)==='effective'}));
}
