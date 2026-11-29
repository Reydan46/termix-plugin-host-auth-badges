import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, waitFor } from '@testing-library/react';
import { renderWithApp, type RenderedPluginApp } from '@termix-ssh/plugin-sdk/testing';
import manifest from '../../manifest.json';
import locales from '../../locales/en.json';
import * as plugin from '../../src/frontend';

// Isolate metadata loading; registrations, data validation and drawing use the SDK host.
vi.mock('@termix-ssh/plugin-sdk/frontend', async importOriginal=>{
  const actual=await importOriginal<typeof import('@termix-ssh/plugin-sdk/frontend')>();
  return {...actual,
    useCurrentUser:()=>null,
    useSshAuthTypes:()=>({types:[],loaded:true}),
    useSettings:()=>({values:{},loaded:true}),
  };
});

let app:RenderedPluginApp|undefined;
afterEach(async()=>{
  cleanup();
  await app?.deactivate();
  app=undefined;
});
const host=(settings:Record<string,unknown>)=>({
  id:42,name:'test-host',authType:'key',enableSsh:true,
  pluginSettings:{'host-auth-badges':settings},
});
async function start(){
  app=await renderWithApp(plugin,{manifest:manifest as never,locales});
  return app;
}

describe('native host badge data',()=>{
  it('passes custom icons and colors to the real filled badge renderer',async()=>{
    const runtime=await start();
    const element=runtime.renderHostItems('badge',host({
      compositionOverride:JSON.stringify({layoutVariant:'pill'}),
      sourceOverride:JSON.stringify({showIcon:true,icons:{host:'shield-check'},labels:{host:'LOCAL'},colors:{host:'#123456'}}),
      methodOverride:JSON.stringify({colors:{key:'#abcdef'}}),
    }));
    await waitFor(()=>expect(element.querySelectorAll('[data-data-badge]')).toHaveLength(2));
    const labels=element.querySelectorAll('[data-data-badge]');
    expect(labels[0]?.textContent).toBe('LOCAL');
    expect(labels[1]?.textContent).toBe('KEY');
    expect(element.querySelector('svg.lucide-shield-check')).not.toBeNull();
    expect(element.querySelector('svg.lucide-key-round')).not.toBeNull();
    expect(labels[0]?.parentElement?.style.backgroundColor).toContain('#123456');
    expect(labels[1]?.parentElement?.style.backgroundColor).toContain('#abcdef');
  });

  it('keeps blank-label icon-only parts visible and accessible through the shell parser',async()=>{
    const runtime=await start();
    const element=runtime.renderHostItems('badge',host({
      sourceOverride:JSON.stringify({enabled:false}),
      methodOverride:JSON.stringify({showIcon:true,showLabel:false,labels:{key:''}}),
    }));
    await waitFor(()=>expect(element.querySelectorAll('[data-data-badge]')).toHaveLength(1));
    const label=element.querySelector('[data-data-badge]');
    expect(label?.textContent).toBe('KEY');
    expect(label?.classList.contains('sr-only')).toBe(true);
    expect(label?.parentElement?.title).toContain('SSH key');
    expect(element.querySelector('svg.lucide-key-round')).not.toBeNull();
  });

  it('draws bare layouts as text and suppresses disabled hosts',async()=>{
    const runtime=await start();
    const text=runtime.renderHostItems('badge',host({}));
    await waitFor(()=>expect(text.textContent).toContain('KEY'));
    expect(text.querySelector('[data-data-badge]')).toBeNull();
    expect(text.querySelector('svg.lucide-key-round')).not.toBeNull();
    const disabled=runtime.renderHostItems('badge',host({compositionOverride:JSON.stringify({enabled:false})}));
    expect(disabled.querySelector('[data-data-view]')).toBeNull();
  });

  it('exposes only supported layouts, icons and palettes while hiding size and position',async()=>{
    const runtime=await start();
    const element=runtime.renderSettingsComponent('auth-badge-designer',{values:{},setValue:vi.fn(),running:true});
    expect(element.querySelectorAll('.ha-layout-choice')).toHaveLength(3);
    expect(element.querySelectorAll('.ha-palette-choice')).toHaveLength(18);
    expect(element.querySelector('.ha-positions')).toBeNull();
    expect(element.querySelector('.ha-size-grid')).toBeNull();
    expect(element.textContent).toContain(locales.ui.nativeLimits);
  });
});
