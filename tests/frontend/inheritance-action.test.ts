import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, waitFor, within } from '@testing-library/react';
import { renderWithApp, type RenderedPluginApp } from '@termix-ssh/plugin-sdk/testing';
import type { HostEditorToolbarItemContribution, PluginHostRecord } from '@termix-ssh/plugin-sdk/frontend';
import manifest from '../../manifest.json';
import locales from '../../locales/en.json';
import * as plugin from '../../src/frontend';

const feedback=vi.hoisted(()=>({success:vi.fn(),error:vi.fn()}));
const identity=vi.hoisted(()=>({userId:'owner'}));
const changed=vi.hoisted(()=>vi.fn());
vi.mock('@termix-ssh/plugin-sdk/frontend',async original=>({
  ...await original<typeof import('@termix-ssh/plugin-sdk/frontend')>(),
  useCurrentUser:()=>identity,useToast:()=>feedback,notifyHostsChanged:changed,
  useSettings:()=>({values:{},loaded:true}),listCredentials:async()=>[],
}));
let app:RenderedPluginApp|undefined;
afterEach(async()=>{cleanup();await app?.deactivate();app=undefined;identity.userId='owner';vi.clearAllMocks();});
async function start(post=vi.fn().mockResolvedValue({data:{values:{}}}),settings:Record<string,unknown>={},get=vi.fn()){
  let item!:HostEditorToolbarItemContribution;
  let settingsChanged!:(change:{scope:'admin'|'user'|'host';hostId?:number})=>void;
  app=await renderWithApp({activate(sdk){
    const register=sdk.registerHostEditorToolbarItem.bind(sdk);
    vi.spyOn(sdk,'registerHostEditorToolbarItem').mockImplementation(value=>{item=value;return register(value);});
    const menu=vi.spyOn(sdk,'registerHostContextMenuItem');
    vi.spyOn(sdk.api,'post').mockImplementation(post);
    vi.spyOn(sdk.api,'get').mockImplementation(get);
    const watch=sdk.onSettingsChanged.bind(sdk);
    vi.spyOn(sdk,'onSettingsChanged').mockImplementation(listener=>{settingsChanged=listener;return watch(listener);});
    plugin.activate(sdk);
    expect(menu).not.toHaveBeenCalled();
  }},{manifest:manifest as never,locales});
  const overlay=app.renderSlot('shell.overlay');
  const host={id:'42',name:'server',authType:'key',enableSsh:true,
    pluginSettings:{'host-auth-badges':settings}} as PluginHostRecord;
  expect(item.when(host)).toBe(true);
  for(const extra of [{sharedCopy:true},{isShared:true},{quickConnectLogin:true},{id:'invalid'}])
    expect(item.when({...host,...extra} as never)).toBe(false);
  const toolbar=app.renderHostItems('toolbar',host as unknown as Record<string,unknown>);
  const button=await waitFor(()=>within(toolbar).getByRole('button',{name:locales.ui.inheritAction}));
  return {post,overlay,button,host,settingsChanged};
}
it('updates mounted host badges from saved inheritance even while Termix keeps the old host record',async()=>{
  let finish!:(value:unknown)=>void;
  const post=vi.fn(()=>new Promise(resolve=>{finish=resolve;}));
  const before={sourceOverride:JSON.stringify({labels:{host:'CUSTOM'}})};
  const {button,host}=await start(post,before);
  const row=app!.renderHostItems('badge',host as unknown as Record<string,unknown>);
  const other=app!.renderHostItems('badge',{...host,id:'43',pluginSettings:{'host-auth-badges':{
    sourceOverride:JSON.stringify({labels:{host:'OTHER'}}),
  }}});
  await waitFor(()=>expect(row.textContent).toContain('CUSTOM'));
  fireEvent.click(button);await waitFor(()=>expect(post).toHaveBeenCalledOnce());
  expect(row.textContent).toContain('CUSTOM');
  finish({data:{values:{sourceOverride:JSON.stringify({labels:{host:'FOLDER'}})}}});
  await waitFor(()=>expect(row.textContent).toContain('FOLDER'));
  expect(row.textContent).not.toContain('CUSTOM');
  expect(other.textContent).toContain('OTHER');
  expect(host.pluginSettings?.['host-auth-badges']).toEqual(before);
});
it('keeps inherited appearance until an authoritative settings read and ignores older reads',async()=>{
  const before={sourceOverride:JSON.stringify({labels:{host:'CUSTOM'}})};
  const post=vi.fn().mockResolvedValue({data:{values:{sourceOverride:JSON.stringify({labels:{host:'FOLDER'}})}}});
  const reads:Array<(value:unknown)=>void>=[];
  const get=vi.fn(()=>new Promise(resolve=>reads.push(resolve)));
  const {host,button,settingsChanged}=await start(post,before,get);
  const row=app!.renderHostItems('badge',host as unknown as Record<string,unknown>);
  fireEvent.click(button);await waitFor(()=>expect(row.textContent).toContain('FOLDER'));
  settingsChanged({scope:'user'});settingsChanged({scope:'host',hostId:42});
  expect(get).toHaveBeenCalledTimes(2);
  expect(get).toHaveBeenCalledWith('/plugin-api/host-auth-badges/hosts/42/appearance');
  expect(row.textContent).toContain('FOLDER');
  reads[1]!({data:{values:{sourceOverride:JSON.stringify({labels:{host:'LATEST'}})}}});
  await waitFor(()=>expect(row.textContent).toContain('LATEST'));
  reads[0]!({data:{values:{sourceOverride:JSON.stringify({labels:{host:'OLDER'}})}}});
  await Promise.resolve();await Promise.resolve();
  expect(row.textContent).toContain('LATEST');
  settingsChanged({scope:'host',hostId:42});
  expect(row.textContent).toContain('LATEST');
  reads[2]!({data:{values:before}});
  await waitFor(()=>expect(row.textContent).toContain('CUSTOM'));
});
it('resets all badge groups directly, blocks duplicate clicks and reports persistence after completion',async()=>{
  let resolveReset!:(value:unknown)=>void;
  const post=vi.fn(()=>new Promise(resolve=>{resolveReset=resolve;}));
  const {overlay,button}=await start(post);
  fireEvent.click(button);fireEvent.click(button);
  await waitFor(()=>expect(post).toHaveBeenCalledOnce());
  expect(post).toHaveBeenCalledWith('/plugin-api/host-auth-badges/hosts/42/inherit',{
    keys:['compositionOverride','sourceOverride','methodOverride'],
  });
  expect(within(overlay).queryByRole('dialog')).toBeNull();
  expect(feedback.success).not.toHaveBeenCalled();
  resolveReset({data:{values:{}}});
  await waitFor(()=>expect(feedback.success).toHaveBeenCalledWith(locales.ui.inheritSuccess));
  expect(changed).toHaveBeenCalledOnce();
});
it('refreshes possibly partial changes on error and allows retry',async()=>{
  const post=vi.fn().mockRejectedValueOnce(Error('failure')).mockResolvedValueOnce({data:{values:{}}});
  const {button}=await start(post);
  fireEvent.click(button);
  await waitFor(()=>expect(feedback.error).toHaveBeenCalledOnce());
  expect(changed).toHaveBeenCalledOnce();expect(feedback.success).not.toHaveBeenCalled();
  fireEvent.click(button);
  await waitFor(()=>expect(feedback.success).toHaveBeenCalledOnce());
  expect(post).toHaveBeenCalledTimes(2);
});
it('does not toast or refresh another session after disposal while the reset is pending',async()=>{
  let finish!:(value:unknown)=>void;
  const post=vi.fn(()=>new Promise(resolve=>{finish=resolve;}));
  const {button}=await start(post);
  fireEvent.click(button);await waitFor(()=>expect(post).toHaveBeenCalledOnce());
  cleanup();await app!.deactivate();app=undefined;
  finish({data:{values:{}}});await Promise.resolve();await Promise.resolve();
  expect(changed).not.toHaveBeenCalled();expect(feedback.success).not.toHaveBeenCalled();
});
