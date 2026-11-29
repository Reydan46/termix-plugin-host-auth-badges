import type { PluginHostRecord } from '@termix-ssh/plugin-sdk/frontend';
export const HOST_GROUP_KEYS = ['compositionOverride', 'sourceOverride', 'methodOverride'] as const;
export type HostGroupKey=(typeof HOST_GROUP_KEYS)[number];
export function canInheritAppearance(host:PluginHostRecord){
  return Number.isSafeInteger(Number(host.id))&&Number(host.id)>0&&!host.sharedCopy&&!host.isShared&&!host.quickConnectLogin;
}
