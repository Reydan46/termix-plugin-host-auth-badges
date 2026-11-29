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
async function start(post=vi.fn().mockResolvedValue({data:{values:{}}})){
  let item!:HostEditorToolbarItemContribution;
  app=await renderWithApp({activate(sdk){
    const register=sdk.registerHostEditorToolbarItem.bind(sdk);
    vi.spyOn(sdk,'registerHostEditorToolbarItem').mockImplementation(value=>{item=value;return register(value);});
    const menu=vi.spyOn(sdk,'registerHostContextMenuItem');
    vi.spyOn(sdk.api,'post').mockImplementation(post);
    plugin.activate(sdk);
    expect(menu).not.toHaveBeenCalled();
  }},{manifest:manifest as never,locales});
  const overlay=app.renderSlot('shell.overlay');
  const host={id:'42',name:'server'} as PluginHostRecord;
  expect(item.when(host)).toBe(true);
  for(const extra of [{sharedCopy:true},{isShared:true},{quickConnectLogin:true},{id:'invalid'}])
    expect(item.when({...host,...extra} as never)).toBe(false);
  const toolbar=app.renderHostItems('toolbar',host as unknown as Record<string,unknown>);
  const button=await waitFor(()=>within(toolbar).getByRole('button',{name:locales.ui.inheritAction}));
  return {post,overlay,button};
}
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
