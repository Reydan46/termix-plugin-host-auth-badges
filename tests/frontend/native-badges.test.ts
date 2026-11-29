import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, waitFor, fireEvent, within, render } from '@testing-library/react';
import { createElement } from 'react';
import { HostDefaultsContext, getHostDefaultsLevel } from '@termix-ssh/plugin-sdk/ui';
import { NativeBadgePreview } from '../../src/frontend/nativePreview';
import { normalizePreferences } from '../../src/frontend/preferences';
import { renderWithApp, type RenderedPluginApp } from '@termix-ssh/plugin-sdk/testing';
import manifest from '../../manifest.json';
import locales from '../../locales/en.json';
import * as plugin from '../../src/frontend';
import { CompositionHostOverride } from '../../src/frontend/designer';

// Isolate metadata loading; registrations, data validation and drawing use the SDK host.
vi.mock('@termix-ssh/plugin-sdk/frontend', async importOriginal=>{
  const actual=await importOriginal<typeof import('@termix-ssh/plugin-sdk/frontend')>();
  return {...actual,
    useCurrentUser:()=>null,
    useSshAuthTypes:()=>({types:[],loaded:true}),
    useSettings:()=>({values:{},loaded:true}),
  };
});
vi.mock('@termix-ssh/plugin-sdk/ui',async importOriginal=>({
  ...await importOriginal<typeof import('@termix-ssh/plugin-sdk/ui')>(),getHostDefaultsLevel:vi.fn(),
}));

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

describe('theme color editor',()=>{
  it('shows neutral category icons and no palette color swatches in Termix colors mode',async()=>{
    const runtime=await start();
    const element=runtime.renderSettingsComponent('auth-badge-designer',{
      values:{colorMode:'theme',sourceConfig:JSON.stringify({colors:{host:'#ff0000'}})},setValue:vi.fn(),running:true,
    });
    fireEvent.click(element.querySelector(`section[aria-label="${locales.ui.advancedTitle}"] .ha-disclosure-toggle`)!);
    for(const [kind,color] of [['source','var(--foreground)'],['method','var(--muted-foreground)']]){
      const editor=element.querySelector(`[data-ha-editor-kind="${kind}"]`)!;
      expect(editor.querySelectorAll('.ha-icon-button').length).toBeGreaterThan(0);
      for(const icon of editor.querySelectorAll<HTMLElement>('.ha-icon-button'))expect(icon.style.color).toBe(color);
      expect(editor.querySelector('input[type="color"]')).toBeNull();
    }
  });
});
async function start(){
  app=await renderWithApp(plugin,{manifest:manifest as never,locales});
  return app;
}

describe('native host badge data',()=>{
  it.each([
    ['auth-badge-designer','sourceConfig','methodConfig'],
    ['auth-badge-composition-override','sourceOverride','methodOverride'],
  ])('edits independent layouts in %s without changing the other part',async(component,sourceKey,methodKey)=>{
    const runtime=await start();
    const setValue=vi.fn();
    const values={colorMode:'custom',compositionOverride:JSON.stringify({colorMode:'custom'}),
      [sourceKey]:JSON.stringify({layoutVariant:'bare',labels:{host:'LOCAL'}}),
      [methodKey]:JSON.stringify({layoutVariant:'pill',showIcon:true,showLabel:false})};
    const element=runtime.renderSettingsComponent(component,{values,setValue,running:true});
    const source=element.querySelector('[data-ha-layout-kind="source"]')!;
    const method=element.querySelector('[data-ha-layout-kind="method"]')!;
    expect(source.querySelector('[data-ha-picker-item="bare"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(method.querySelector('[data-ha-picker-item="pill"]')?.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(source.querySelector('[data-ha-picker-item="outline"]')!);
    fireEvent.click(method.querySelector('[data-ha-picker-item="bare"]')!);
    expect(setValue.mock.calls.map(([key,value])=>[key,JSON.parse(value).layoutVariant])).toEqual([[sourceKey,'outline'],[methodKey,'bare']]);
    expect(JSON.parse(setValue.mock.calls[0]![1]).labels.host).toBe('LOCAL');
    expect(JSON.parse(setValue.mock.calls[1]![1]).showLabel).toBe(false);
    setValue.mockClear();
    if(component==='auth-badge-composition-override'){
      fireEvent.click(element.querySelectorAll('.ha-inherit-single')[1]!);
      expect(element.querySelectorAll('.ha-inherit-single')[1]?.hasAttribute('disabled')).toBe(true);
      expect(setValue).not.toHaveBeenCalled();
    }
  });

  it('uses the native defaults context for single and reset-all actions, and disables reset without it',async()=>{
    const reset=vi.fn();
    const value={mode:'host' as const,isOwn:()=>true,source:()=>undefined,
      isAvailable:()=>true,reset};
    app=await renderWithApp({activate(sdk){
      plugin.activate(sdk);
      sdk.registerSettingsComponent('native-reset-test',props=>
        createElement(HostDefaultsContext.Provider,{value},createElement(CompositionHostOverride,props)));
    }},{manifest:manifest as never,locales});
    const runtime=app;
    const noContext=runtime.renderSettingsComponent('auth-badge-composition-override',{
      values:{},setValue:vi.fn(),running:true,
    });
    expect(noContext.querySelectorAll('.ha-inherit-single:disabled')).toHaveLength(3);
    expect(noContext.querySelector('.ha-inherit-all')?.hasAttribute('disabled')).toBe(true);

    const setValue=vi.fn();
    const mounted=runtime.renderSettingsComponent('native-reset-test',{values:{},setValue,running:true});
    fireEvent.click(mounted.querySelectorAll('.ha-inherit-single')[1]!);
    expect(reset.mock.calls).toEqual([['host-auth-badges.sourceOverride']]);
    fireEvent.click(mounted.querySelector('.ha-inherit-all')!);
    fireEvent.click(mounted.querySelector('.ha-inherit-confirm')!);
    expect(reset.mock.calls.slice(1)).toEqual([
      ['host-auth-badges.compositionOverride'],
      ['host-auth-badges.sourceOverride'],
      ['host-auth-badges.methodOverride'],
    ]);
    expect(setValue).not.toHaveBeenCalled();
  });

  it('shows actual folder parent values before inheriting without changing the form',async()=>{
    const reset=vi.fn(),setValue=vi.fn();
    vi.mocked(getHostDefaultsLevel).mockResolvedValue({values:{
      'host-auth-badges.sourceOverride':JSON.stringify({layoutVariant:'bare',showIcon:true,showLabel:false}),
      'host-auth-badges.methodOverride':JSON.stringify({layoutVariant:'outline'}),
      'host-auth-badges.compositionOverride':JSON.stringify({colorMode:'custom',palettePreset:'forest'}),
    },inherited:{}});
    const value={mode:'host' as const,isOwn:()=>true,isAvailable:()=>true,
      source:()=>({level:'folder' as const,folderId:7,folderName:'Parent'}),reset};
    app=await renderWithApp({activate(sdk){
      plugin.activate(sdk);
      sdk.registerSettingsComponent('parent-preview-test',props=>
        createElement(HostDefaultsContext.Provider,{value},createElement(CompositionHostOverride,props)));
    }},{manifest:manifest as never,locales});
    const mounted=app.renderSettingsComponent('parent-preview-test',{
      values:{sourceOverride:JSON.stringify({layoutVariant:'outline'})},setValue,running:true,
    });
    const source=mounted.querySelector('[data-ha-parent-key="sourceOverride"]')!;
    await waitFor(()=>expect(source.textContent).toContain(locales.ui.layout.bare));
    expect(source.textContent).toContain('Parent');
    expect(source.textContent).toContain(locales.ui.icon);
    expect(getHostDefaultsLevel).toHaveBeenCalledWith({level:'folder',folderId:7});
    expect(reset).not.toHaveBeenCalled();expect(setValue).not.toHaveBeenCalled();
  });

  it('draws different Source and Method styles in host rows and settings preview',async()=>{
    const runtime=await start();
    const sourceConfig=JSON.stringify({layoutVariant:'bare'}),methodConfig=JSON.stringify({layoutVariant:'pill',showIcon:true,showLabel:false});
    const row=runtime.renderHostItems('badge',host({compositionOverride:JSON.stringify({colorMode:'custom'}),sourceOverride:sourceConfig,methodOverride:methodConfig}));
    await waitFor(()=>expect(row.textContent).toContain('HOST'));
    expect(row.querySelectorAll('[data-data-badge]')).toHaveLength(1);
    expect(row.querySelector('[data-data-badge]')?.textContent).toBe('\u200b');
    expect(row.querySelector('[data-data-badge]')?.parentElement?.style.backgroundColor).toContain('85%');
    const element=runtime.renderSettingsComponent('auth-badge-designer',{values:{colorMode:'custom',sourceConfig,methodConfig},setValue:vi.fn(),running:true});
    const source=element.querySelector('[data-ha-layout-kind="source"] [data-ha-picker-item="bare"]')!;
    const method=element.querySelector('[data-ha-layout-kind="method"] [data-ha-picker-item="pill"]')!;
    expect(source.textContent).toContain('CRED');expect(source.querySelector('[data-data-badge]')).toBeNull();
    expect(method.querySelector('[data-data-badge]')?.textContent).toBe('\u200b');
    expect(method.querySelector('[data-data-badge]')?.parentElement?.style.backgroundColor).toContain('85%');
    expect(method.querySelectorAll('svg')).toHaveLength(1);
  });

  it('passes custom icons and colors to the real filled badge renderer',async()=>{
    const runtime=await start();
    const element=runtime.renderHostItems('badge',host({
      compositionOverride:JSON.stringify({layoutVariant:'pill',colorMode:'custom'}),
      sourceOverride:JSON.stringify({showIcon:true,icons:{host:'shield-check'},labels:{host:'LOCAL'},colors:{host:'#123456'}}),
      methodOverride:JSON.stringify({showIcon:true,colors:{key:'#abcdef'}}),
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

  it.each(['bare','outline','pill'])('keeps icon-only parts visible with the selected %s style through the shell parser',async(layoutVariant)=>{
    const runtime=await start();
    const element=runtime.renderHostItems('badge',host({
      compositionOverride:JSON.stringify({layoutVariant,colorMode:'custom'}),
      sourceOverride:JSON.stringify({enabled:false}),
      methodOverride:JSON.stringify({showIcon:true,showLabel:false,labels:{key:''}}),
    }));
    await waitFor(()=>expect(element.querySelectorAll('[data-data-badge]')).toHaveLength(1));
    const label=element.querySelector('[data-data-badge]');
    expect(label?.textContent).toBe(layoutVariant==='bare'?'KEY':'\u200b');
    expect(label?.classList.contains('sr-only')).toBe(layoutVariant==='bare');
    expect(label?.parentElement?.classList.contains('border')).toBe(layoutVariant!=='bare');
    if(layoutVariant==='pill')expect(label?.parentElement?.style.backgroundColor).toContain('85%');
    expect(label?.parentElement?.title).toContain('SSH key');
    expect(element.querySelector('svg.lucide-key-round')).not.toBeNull();
    const preview=render(createElement(NativeBadgePreview,{
      info:{source:'host',method:'key',uncertain:false,reason:'host-auth-type'},t:key=>key,
      preferences:normalizePreferences({layoutVariant,colorMode:'custom',sourceConfig:JSON.stringify({enabled:false}),methodConfig:JSON.stringify({showIcon:true,showLabel:false})}),
    })).container;
    const previewLabel=preview.querySelector('[data-data-badge]');
    expect(previewLabel?.parentElement?.className).toBe(label?.parentElement?.className);
    expect(preview.querySelector('svg')?.getAttribute('class')).toBe(element.querySelector('svg')?.getAttribute('class'));
    expect(preview.querySelector('svg')?.getAttribute('style')).toBe(element.querySelector('svg')?.getAttribute('style'));
  });

  it('draws bare layouts as text and suppresses disabled hosts',async()=>{
    const runtime=await start();
    const text=runtime.renderHostItems('badge',host({compositionOverride:JSON.stringify({layoutVariant:'bare'}),methodOverride:JSON.stringify({showIcon:true})}));
    await waitFor(()=>expect(text.textContent).toContain('KEY'));
    expect(text.querySelector('[data-data-badge]')).toBeNull();
    expect(text.querySelector('svg.lucide-key-round')).not.toBeNull();
    const disabled=runtime.renderHostItems('badge',host({compositionOverride:JSON.stringify({enabled:false})}));
    expect(disabled.querySelector('[data-data-view]')).toBeNull();
  });

  it('exposes only supported layouts, icons and palettes while hiding size and position',async()=>{
    const runtime=await start();
    const element=runtime.renderSettingsComponent('auth-badge-designer',{values:{colorMode:'custom'},setValue:vi.fn(),running:true});
    expect(element.querySelectorAll('.ha-layout-choice')).toHaveLength(6);
    expect(element.querySelectorAll('.ha-palette-choice')).toHaveLength(18);
    expect(element.querySelector('.ha-positions')).toBeNull();
    expect(element.querySelector('.ha-size-grid')).toBeNull();
    expect(element.textContent).toContain(locales.ui.nativeLimits);
  });

  it('uses standard theme borders and tones without custom fill even for the Filled layout',async()=>{
    const runtime=await start();
    const element=runtime.renderHostItems('badge',host({compositionOverride:JSON.stringify({layoutVariant:'pill',colorMode:'theme'})}));
    await waitFor(()=>expect(element.querySelectorAll('[data-data-badge]')).toHaveLength(2));
    const parts=Array.from(element.querySelectorAll('[data-data-badge]')).map(label=>label.parentElement!);
    expect(parts[0]?.classList.contains('text-foreground')).toBe(true);
    expect(parts[1]?.classList.contains('text-muted-foreground')).toBe(true);
    for(const part of parts){
      expect(part.classList.contains('border-border')).toBe(true);
      expect(part.style.backgroundColor).toBe('');
      expect(part.style.borderColor).toBe('');
      expect(part.style.color).toBe('');
    }
    expect(element.querySelector('svg.lucide-key-round')).toBeNull();
  });

  it('passes zero-saturation custom colors through the SDK renderer as opaque gray',async()=>{
    const runtime=await start();
    const element=runtime.renderHostItems('badge',host({
      compositionOverride:JSON.stringify({layoutVariant:'outline',colorMode:'custom',colorSaturation:0}),
      sourceOverride:JSON.stringify({colors:{host:'#ff0000'}}),
    }));
    await waitFor(()=>expect(element.querySelectorAll('[data-data-badge]')).toHaveLength(2));
    expect(element.querySelector('[data-data-badge]')?.parentElement?.style.borderColor).toContain('rgb(54, 54, 54)');
  });

  it('lets user settings change mode, saturation and reset their defaults',async()=>{
    const runtime=await start();
    const setValue=vi.fn();
    const element=runtime.renderSettingsComponent('auth-badge-designer',{values:{colorMode:'custom',colorSaturation:70},setValue,running:true});
    const controls=within(element);
    fireEvent.click(controls.getByRole('button',{name:locales.ui.colorModes.theme}));
    expect(setValue).toHaveBeenCalledWith('colorMode','theme');
    expect(controls.queryByRole('slider',{name:locales.ui.colorSaturation})).toBeNull();
    fireEvent.click(element.querySelector(`section[aria-label="${locales.ui.colorAdjustments}"] .ha-disclosure-toggle`)!);
    const slider=controls.getByRole('slider',{name:locales.ui.colorSaturation});
    fireEvent.change(slider,{target:{value:'25'}});
    expect(setValue).toHaveBeenCalledWith('colorSaturation',25);
    fireEvent.change(controls.getByRole('slider',{name:locales.ui.colorBrightness}),{target:{value:'150'}});
    expect(setValue).toHaveBeenCalledWith('colorBrightness',150);
    setValue.mockClear();
    fireEvent.click(controls.getByRole('button',{name:locales.ui.resetColorAdjustments}));
    expect(setValue.mock.calls).toEqual([['colorSaturation',100],['colorBrightness',100]]);
    fireEvent.click(controls.getByRole('button',{name:locales.ui.resetAppearance}));
    expect(setValue).toHaveBeenCalledWith('colorMode','theme');
    expect(setValue).toHaveBeenCalledWith('colorSaturation',100);
    expect(setValue).toHaveBeenCalledWith('colorBrightness',100);
  });

  it('theme settings retain icon and label editing and preview standard native colors',async()=>{
    const runtime=await start();
    const element=runtime.renderSettingsComponent('auth-badge-designer',{values:{colorMode:'theme',layoutVariant:'pill'},setValue:vi.fn(),running:true});
    expect(within(element).queryByRole('slider',{name:locales.ui.colorSaturation})).toBeNull();
    expect(within(element).queryByRole('slider',{name:locales.ui.colorBrightness})).toBeNull();
    expect(element.querySelector('.ha-palette-choice')).toBeNull();
    const advanced=element.querySelector(`section[aria-label="${locales.ui.advancedTitle}"] .ha-disclosure-toggle`)!;
    fireEvent.click(advanced);
    expect(element.querySelector('.ha-color')).toBeNull();
    expect(element.querySelector('.ha-icon-button')?.hasAttribute('disabled')).toBe(false);
    expect(element.querySelector('.ha-label-input')?.hasAttribute('disabled')).toBe(false);
    const preview=element.querySelector(`section[aria-label="${locales.ui.preview}"] .ha-disclosure-toggle`)!;
    fireEvent.click(preview);
    const part=element.querySelector<HTMLElement>('[data-host-auth-preview-panel] [data-data-badge]')?.parentElement!;
    expect(part).not.toBeNull();
    expect(part.classList.contains('border-border')).toBe(true);
    expect(part.classList.contains('text-foreground')).toBe(true);
    expect(part.style.background).toBe('');
    expect(element.innerHTML).not.toContain('undefined 75%');
  });

  it('disables Filled in theme mode and skips it in keyboard and wheel navigation',async()=>{
    const runtime=await start();
    const setValue=vi.fn();
    const values={colorMode:'theme',layoutVariant:'pill'};
    const element=runtime.renderSettingsComponent('auth-badge-designer',{values,setValue,running:true});
    const pill=element.querySelector<HTMLButtonElement>('[data-ha-picker-item="pill"]')!;
    const outline=element.querySelector<HTMLButtonElement>('[data-ha-picker-item="outline"]')!;
    const rail=element.querySelector('.ha-layout-choices')!;
    expect(pill.disabled).toBe(true);
    expect(pill.title).toBe(locales.ui.filledUnavailable);
    expect(pill.getAttribute('aria-pressed')).toBe('false');
    expect(outline.getAttribute('aria-pressed')).toBe('true');
    expect(setValue).not.toHaveBeenCalled();
    fireEvent.keyDown(rail,{key:'ArrowRight'});
    fireEvent.keyDown(rail,{key:'ArrowLeft'});
    expect(setValue.mock.calls.map(([key,value])=>[key,JSON.parse(value).layoutVariant])).toEqual([['sourceConfig','bare'],['sourceConfig','bare']]);
    setValue.mockClear();
    for(let i=0;i<4;i++)fireEvent.wheel(rail,{deltaY:120});
    expect(setValue.mock.calls.map(([key,value])=>[key,JSON.parse(value).layoutVariant])).toEqual([['sourceConfig','bare'],['sourceConfig','outline'],['sourceConfig','bare'],['sourceConfig','outline']]);
    expect(values.layoutVariant).toBe('pill');
    const restored=runtime.renderSettingsComponent('auth-badge-designer',{values:{...values,colorMode:'custom'},setValue:vi.fn(),running:true});
    const restoredPill=restored.querySelector<HTMLButtonElement>('[data-ha-picker-item="pill"]')!;
    expect(restoredPill.disabled).toBe(false);
    expect(restoredPill.getAttribute('aria-pressed')).toBe('true');
  });

  it('passes adjusted brightness to the actual SDK renderer',async()=>{
    const runtime=await start();
    const element=runtime.renderHostItems('badge',host({
      compositionOverride:JSON.stringify({layoutVariant:'outline',colorMode:'custom',colorBrightness:50}),
      sourceOverride:JSON.stringify({colors:{host:'#204060'}}),
    }));
    await waitFor(()=>expect(element.querySelectorAll('[data-data-badge]')).toHaveLength(2));
    expect(element.querySelector('[data-data-badge]')?.parentElement?.style.borderColor).toContain('rgb(16, 32, 48)');
  });
});
