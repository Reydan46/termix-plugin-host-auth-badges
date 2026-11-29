import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { renderWithApp, type RenderedPluginApp } from '@termix-ssh/plugin-sdk/testing';
import { createInheritanceController } from '../../src/frontend/inheritance';
import { InheritanceDialogLayer } from '../../src/frontend/inheritDialog';
import manifest from '../../manifest.json';
import locales from '../../locales/en.json';
import { notifyHostsChanged } from '@termix-ssh/plugin-sdk/frontend';
import type { HostContextMenuItemContribution, PluginHostRecord } from '@termix-ssh/plugin-sdk/frontend';
import * as plugin from '../../src/frontend';

vi.mock('@termix-ssh/plugin-sdk/frontend',async original=>({
  ...await original<typeof import('@termix-ssh/plugin-sdk/frontend')>(),
  useCurrentUser:()=>({userId:'owner'}),useToast:()=>({success:vi.fn()}),notifyHostsChanged:vi.fn(),
  useSettings:()=>({values:{},loaded:true}),listCredentials:async()=>[],
}));
let app:RenderedPluginApp|undefined;
afterEach(async()=>{cleanup();await app?.deactivate();app=undefined;vi.clearAllMocks();});
async function start(reset:ReturnType<typeof vi.fn>){
  const controller=createInheritanceController();
  app=await renderWithApp({activate(sdk){sdk.registerSettingsComponent('inherit-test',()=>createElement(InheritanceDialogLayer,{controller,reset}));}},
    {manifest:manifest as never,locales});
  const element=app.renderSettingsComponent('inherit-test',{values:{},setValue:vi.fn(),running:true});
  act(()=>controller.open({id:'42',name:'server',pluginSettings:{'host-auth-badges':{sourceOverride:'{}'}}} as never));
  await waitFor(()=>expect(within(element).getByRole('dialog')).toBeTruthy());
  return element;
}
it('applies only selected groups and does not write before confirmation',async()=>{
  const reset=vi.fn().mockResolvedValue({}),element=await start(reset);
  expect(reset).not.toHaveBeenCalled();
  const boxes=within(element).getAllByRole('checkbox');fireEvent.click(boxes[0]!);fireEvent.click(boxes[2]!);
  fireEvent.click(within(element).getByRole('button',{name:locales.ui.inheritConfirm}));
  await waitFor(()=>expect(reset).toHaveBeenCalledWith(42,['sourceOverride']));
});
it('allows retry after a reset error and refreshes possibly changed hosts',async()=>{
  const reset=vi.fn().mockRejectedValueOnce(Error('failed')).mockResolvedValueOnce({}),element=await start(reset);
  fireEvent.click(within(element).getByRole('button',{name:locales.ui.inheritConfirm}));
  await waitFor(()=>expect(within(element).getByRole('alert')).toBeTruthy());
  expect(notifyHostsChanged).toHaveBeenCalledOnce();
  fireEvent.click(within(element).getByRole('button',{name:locales.ui.inheritConfirm}));
  await waitFor(()=>expect(reset).toHaveBeenCalledTimes(2));
});
it('cancels without writing',async()=>{
  const reset=vi.fn(),element=await start(reset);
  fireEvent.click(within(element).getByRole('button',{name:locales.ui.inheritCancel}));
  await waitFor(()=>expect(within(element).queryByRole('dialog')).toBeNull());
  expect(reset).not.toHaveBeenCalled();
});
it('connects the registered host menu and background overlay to the plugin API',async()=>{
  let menu!:HostContextMenuItemContribution;
  const post=vi.fn().mockResolvedValue({data:{values:{}}});
  app=await renderWithApp({activate(sdk){
    const register=sdk.registerHostContextMenuItem.bind(sdk);
    vi.spyOn(sdk,'registerHostContextMenuItem').mockImplementation(item=>{menu=item;return register(item);});
    vi.spyOn(sdk.api,'post').mockImplementation(post);
    plugin.activate(sdk);
  }},{manifest:manifest as never,locales});
  const host={id:'42',name:'server'} as PluginHostRecord;
  expect(menu.when(host)).toBe(true);
  for(const extra of [{sharedCopy:true},{isShared:true},{quickConnectLogin:true},{id:'invalid'}])
    expect(menu.when({...host,...extra} as never)).toBe(false);
  const element=app.renderSlot('shell.overlay');
  act(()=>menu.run(host,app!.app.shell));
  await waitFor(()=>expect(within(element).getByRole('dialog')).toBeTruthy());
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(within(element).getByRole('button',{name:locales.ui.inheritConfirm}));
  await waitFor(()=>expect(post).toHaveBeenCalledWith('/plugin-api/host-auth-badges/hosts/42/inherit',{
    keys:['compositionOverride','sourceOverride','methodOverride'],
  }));
  await waitFor(()=>expect(within(element).queryByRole('dialog')).toBeNull());
});
