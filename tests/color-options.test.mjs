import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizePreferences,resolveForHost} from '../src/frontend/preferences.ts';
import {withColorSaturation,PALETTE_PRESETS,PALETTES} from '../src/frontend/design.ts';
import {listBadgeValues} from '../src/frontend/presentation.ts';
import {diffAppearance} from '../src/frontend/changes.ts';

const info={source:'host',method:'key',uncertain:false,reason:'host-auth-type'};

test('color defaults preserve existing custom rendering and clamp untrusted saturation',()=>{
 const defaults=normalizePreferences({});
 assert.equal(defaults.colorMode,'custom');assert.equal(defaults.colorSaturation,100);
 for(const input of [undefined,null,NaN,Infinity,'50'])assert.equal(normalizePreferences({colorSaturation:input}).colorSaturation,100);
 assert.equal(normalizePreferences({colorMode:'invalid'}).colorMode,'custom');
 assert.equal(normalizePreferences({colorSaturation:-1}).colorSaturation,0);
 assert.equal(normalizePreferences({colorSaturation:200}).colorSaturation,100);
 assert.equal(normalizePreferences({colorSaturation:37.7}).colorSaturation,38);
 assert.equal(listBadgeValues(info,defaults,'')[0].color,PALETTES.catppuccin.source.host);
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
  const prefs=normalizePreferences({palettePreset,colorSaturation:0});
  for(const value of listBadgeValues(info,prefs,'')){
   assert.match(value.color,/^#([0-9a-f]{2})\1\1$/);
   assert.equal(Object.hasOwn(value,'tone'),false);
  }
 }
 const prefs=normalizePreferences({layoutVariant:'pill',sourceConfig:JSON.stringify({showIcon:true,colors:{host:'#ff0000'}}),colorSaturation:0});
 assert.equal(listBadgeValues(info,prefs,'')[0].color,'#363636');
 for(const layoutVariant of ['bare','outline','pill']){
  const values=listBadgeValues(info,{...prefs,colorMode:'theme',layoutVariant},'details');
  assert.equal(values.length,2);
  assert.equal(values[0].tone,'default');assert.equal(values[1].tone,'muted');
  for(const value of values){assert.equal(Object.hasOwn(value,'color'),false);assert.ok(value.icon);assert.equal(value.tooltip,'details');}
 }
 const iconOnly={...prefs,colorMode:'theme',sourceConfig:{...prefs.sourceConfig,showLabel:false}};
 const value=listBadgeValues(info,iconOnly,'details')[0];
 assert.equal(value.variant,'icon');assert.equal(value.label,'HOST');assert.equal(value.tone,'default');
});

test('unsaved appearance changes include color mode and saturation',()=>{
 const changes=diffAppearance(normalizePreferences({}),normalizePreferences({colorMode:'theme',colorSaturation:20}));
 assert.deepEqual(changes,[
  {path:'colorMode',before:'custom',after:'theme'},
  {path:'colorSaturation',before:'100',after:'20'},
 ]);
});
