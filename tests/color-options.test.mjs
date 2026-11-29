import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizePreferences,resolveForHost} from '../src/frontend/preferences.ts';
import {withColorSaturation,withColorBrightness,hostListLayout,LAYOUT_VARIANTS,PALETTE_PRESETS,PALETTES} from '../src/frontend/design.ts';
import {listBadgeValues} from '../src/frontend/presentation.ts';
import {diffAppearance} from '../src/frontend/changes.ts';

const info={source:'host',method:'key',uncertain:false,reason:'host-auth-type'};

test('color defaults use native theme rendering and clamp untrusted saturation',()=>{
 const defaults=normalizePreferences({});
 assert.equal(defaults.colorMode,'theme');assert.equal(defaults.colorSaturation,100);assert.equal(defaults.colorBrightness,100);
 for(const input of [undefined,null,NaN,Infinity,'50'])assert.equal(normalizePreferences({colorSaturation:input}).colorSaturation,100);
 assert.equal(normalizePreferences({colorMode:'invalid'}).colorMode,'theme');
 assert.equal(normalizePreferences({colorSaturation:-1}).colorSaturation,0);
 assert.equal(normalizePreferences({colorSaturation:200}).colorSaturation,100);
 assert.equal(normalizePreferences({colorSaturation:37.7}).colorSaturation,38);
 assert.equal(listBadgeValues(info,defaults,'')[0].tone,'default');
});

test('host composition inherits color mode and saturation independently without mutating defaults',()=>{
 const base=normalizePreferences({colorMode:'theme',colorSaturation:35});
 const mode=resolveForHost(base,{compositionOverride:JSON.stringify({colorMode:'custom'})});
 assert.equal(mode.colorMode,'custom');assert.equal(mode.colorSaturation,35);
 const saturation=resolveForHost(base,{compositionOverride:JSON.stringify({colorSaturation:0})});
 assert.equal(saturation.colorMode,'theme');assert.equal(saturation.colorSaturation,0);
 const invalid=resolveForHost(base,{compositionOverride:JSON.stringify({colorMode:'invalid',colorSaturation:'wrong'})});
 assert.equal(invalid.colorMode,'theme');assert.equal(invalid.colorSaturation,35);
 assert.equal(base.colorMode,'theme');assert.equal(base.colorSaturation,35);
 assert.equal(resolveForHost(base,{compositionOverride:JSON.stringify({colorSaturation:999})}).colorSaturation,100);
});

test('saturation reduces chroma toward luminance gray without opacity or changing full saturation',()=>{
 assert.equal(withColorSaturation('#ff0000',100),'#ff0000');
 assert.equal(withColorSaturation('#ff0000',0),'#363636');
 assert.equal(withColorSaturation('#00ff00',0),'#b6b6b6');
 assert.equal(withColorSaturation('#0000ff',0),'#121212');
 assert.equal(withColorSaturation('#808080',30),'#808080');
 const softened=withColorSaturation('#ff0000',50);
 assert.match(softened,/^#[0-9a-f]{6}$/);
 const rgb=[1,3,5].map(index=>parseInt(softened.slice(index,index+2),16));
 assert.ok(rgb[0]<255&&rgb[1]>0&&rgb[2]>0);
 assert.equal(rgb[1],rgb[2]);
});

test('all palette and custom accents obey saturation while theme mode uses native tones',()=>{
 for(const palettePreset of PALETTE_PRESETS){
  const prefs=normalizePreferences({colorMode:'custom',palettePreset,colorSaturation:0});
  for(const value of listBadgeValues(info,prefs,'')){
   assert.match(value.color,/^#([0-9a-f]{2})\1\1$/);
   assert.equal(Object.hasOwn(value,'tone'),false);
  }
 }
 const prefs=normalizePreferences({colorMode:'custom',methodConfig:JSON.stringify({showIcon:true}),layoutVariant:'pill',sourceConfig:JSON.stringify({showIcon:true,colors:{host:'#ff0000'}}),colorSaturation:0});
 assert.equal(listBadgeValues(info,prefs,'')[0].color,'#363636');
 for(const layoutVariant of ['bare','outline','pill']){
  const values=listBadgeValues(info,{...prefs,colorMode:'theme',layoutVariant},'details');
  assert.equal(values.length,2);
  assert.equal(values[0].tone,'default');assert.equal(values[1].tone,'muted');
  for(const value of values){assert.equal(Object.hasOwn(value,'color'),false);assert.ok(value.icon);assert.equal(value.tooltip,'details');}
 }
 const iconOnly={...prefs,layoutVariant:'bare',colorMode:'theme',sourceConfig:{...prefs.sourceConfig,showLabel:false}};
 const value=listBadgeValues(info,iconOnly,'details')[0];
 assert.equal(value.variant,'icon');assert.equal(value.label,'HOST');assert.equal(value.tone,'default');
});

test('unsaved appearance changes include color mode and saturation',()=>{
 const changes=diffAppearance(normalizePreferences({colorMode:'custom'}),normalizePreferences({colorMode:'theme',colorSaturation:20,colorBrightness:150}));
 assert.deepEqual(changes,[
  {path:'colorMode',before:'custom',after:'theme'},
  {path:'colorSaturation',before:'100',after:'20'},
  {path:'colorBrightness',before:'100',after:'150'},
 ]);
});

test('theme mode maps saved filled layouts to outline without changing saved layout IDs',()=>{
 for(const layoutVariant of LAYOUT_VARIANTS){
  const original=normalizePreferences({colorMode:'custom',layoutVariant});
  const theme={...original,colorMode:'theme'};
  assert.equal(hostListLayout(layoutVariant,'theme'),layoutVariant==='bare'?'bare':'outline');
  for(const value of listBadgeValues(info,theme,'')){
   assert.equal(value.shape,layoutVariant==='bare'?'text':'badge');
   if(value.shape==='badge')assert.equal(value.variant,'outline');
  }
  assert.equal(theme.layoutVariant,layoutVariant);
  assert.deepEqual(listBadgeValues(info,{...theme,colorMode:'custom'},''),listBadgeValues(info,original,''));
 }
});

test('brightness defaults, clamps and inherits independently from saturation',()=>{
 for(const colorBrightness of [undefined,null,NaN,Infinity,'50'])assert.equal(normalizePreferences({colorBrightness}).colorBrightness,100);
 assert.equal(normalizePreferences({colorBrightness:-1}).colorBrightness,0);
 assert.equal(normalizePreferences({colorBrightness:300}).colorBrightness,200);
 assert.equal(normalizePreferences({colorBrightness:123.7}).colorBrightness,124);
 const base=normalizePreferences({colorBrightness:140,colorSaturation:25});
 assert.equal(resolveForHost(base,{compositionOverride:JSON.stringify({colorMode:'theme'})}).colorBrightness,140);
 const local=resolveForHost(base,{compositionOverride:JSON.stringify({colorBrightness:0})});
 assert.equal(local.colorBrightness,0);assert.equal(local.colorSaturation,25);
 assert.equal(resolveForHost(base,{compositionOverride:JSON.stringify({colorBrightness:'invalid'})}).colorBrightness,140);
 assert.equal(resolveForHost(base,{compositionOverride:JSON.stringify({colorBrightness:900})}).colorBrightness,200);
 assert.equal(base.colorBrightness,140);
});

test('brightness interpolates opaque colors toward black or white with identity at 100%',()=>{
 assert.equal(withColorBrightness('#123456',100),'#123456');
 assert.equal(withColorBrightness('#123456',0),'#000000');
 assert.equal(withColorBrightness('#123456',200),'#ffffff');
 assert.equal(withColorBrightness('#204060',50),'#102030');
 assert.equal(withColorBrightness('#204060',150),'#90a0b0');
 assert.equal(withColorBrightness('#123456',NaN),'#123456');
});

test('brightness follows saturation for every palette and custom accent, including monochrome',()=>{
 for(const palettePreset of PALETTE_PRESETS){
  const prefs=normalizePreferences({colorMode:'custom',palettePreset,colorSaturation:50,colorBrightness:150,sourceConfig:JSON.stringify({colors:{host:'#ff0000'}})});
  const palette=palettePreset==='monochrome'?PALETTES.monochrome.source.host:'#ff0000';
  const values=listBadgeValues(info,prefs,'');
  assert.equal(values[0].color,withColorBrightness(withColorSaturation(palette,50),150));
  assert.equal(values[1].color,withColorBrightness(withColorSaturation(PALETTES[palettePreset].method.key,50),150));
  for(const value of values)assert.match(value.color,/^#[0-9a-f]{6}$/);
  assert.ok(listBadgeValues(info,{...prefs,colorBrightness:0},'').every(value=>value.color==='#000000'));
  assert.ok(listBadgeValues(info,{...prefs,colorBrightness:200},'').every(value=>value.color==='#ffffff'));
 }
});
