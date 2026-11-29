import test from 'node:test';import assert from 'node:assert/strict';
import {normalizePreferences,resolveForHost} from '../src/frontend/preferences.ts';
import {badgeLabels,displayPart,listBadgeValues} from '../src/frontend/presentation.ts';
import {defaultsFor,readPart,serializePart} from '../src/frontend/appearance.ts';
import {HOST_LIST_STYLING,HOST_LIST_GEOMETRY,HOST_LIST_LAYOUTS,LAYOUT_VARIANTS,PALETTE_PRESETS,PALETTES,hostListLayout} from '../src/frontend/design.ts';
import {getIcon} from '../src/frontend/icons.ts';
const info={source:'credential',method:'key',uncertain:false,reason:'saved-credential'};
test('source and method render independently',()=>{
 const prefs=normalizePreferences({});
 const content=badgeLabels(info,prefs);
 assert.equal(content.source.text,'CRED');assert.equal(content.source.icon,'none');
 assert.equal(content.method.text,'KEY');assert.equal(content.method.icon,'none');
});
test('one changed label never clears the others',()=>{
 const p=normalizePreferences({sourceConfig:serializePart({...defaultsFor('source'),labels:{credential:'LOGIN'}},'source')});
 assert.equal(badgeLabels(info,p).source.text,'LOGIN');
 assert.equal(displayPart('source','host',p.sourceConfig).text,'HOST');
});
test('empty labels are permitted, and icons-only is readable',()=>{
 const part={...defaultsFor('method'),showIcon:true,showLabel:false};
 const display=displayPart('method','key',part);
 assert.equal(display.text,'');assert.equal(display.icon,'key-round');
 const hidden={...part,showIcon:false};assert.equal(displayPart('method','key',hidden),null);
});
test('non-SSH host suppresses badge; unknown categories still display',()=>{
 const p=normalizePreferences({});
 assert.equal(badgeLabels({...info,reason:'non-ssh-host'},p),null);
 assert.ok(badgeLabels({...info,source:'unknown',method:'unknown'},p));
});
test('host overrides apply composition + source + method without changing user defaults',()=>{
 const base=normalizePreferences({});
 const prefs=resolveForHost(base,{compositionOverride:JSON.stringify({layoutVariant:'joined',textSize:115}),sourceOverride:JSON.stringify({showIcon:true}),methodOverride:JSON.stringify({labels:{key:'SSH_KEY'}})});
 assert.equal(prefs.layoutVariant,'joined');assert.equal(prefs.textSize,115);
 assert.equal(prefs.sourceConfig.showIcon,true);assert.equal(prefs.methodConfig.labels.key,'SSH_KEY');
 assert.equal(base.sourceConfig.showIcon,false);
});
test('malformed or oversized JSON does not crash the app',()=>{
 const p=readPart('{broken','source');assert.deepEqual(p,defaultsFor('source'));
 const q=readPart('['.repeat(17000),'method');assert.deepEqual(q,defaultsFor('method'));
});

test('native host values restore styling while the shell owns size and position',()=>{
 assert.equal(HOST_LIST_STYLING,true);
 assert.equal(HOST_LIST_GEOMETRY,false);
 assert.deepEqual(HOST_LIST_LAYOUTS,['bare','outline','pill']);
 const prefs=normalizePreferences({});
 assert.deepEqual(listBadgeValues(info,prefs,'details'),[
  {shape:'badge',label:'CRED',variant:'outline',tone:'default',tooltip:'details'},
  {shape:'badge',label:'KEY',variant:'outline',tone:'muted',tooltip:'details'},
 ]);
 assert.deepEqual(listBadgeValues(info,{...prefs,position:'before',textSize:220,iconSize:260},'details'),listBadgeValues(info,prefs,'details'));
 assert.deepEqual(listBadgeValues(info,{...prefs,enabled:false},''),[]);
 assert.deepEqual(listBadgeValues({...info,reason:'non-ssh-host'},prefs,''),[]);
 assert.deepEqual(listBadgeValues(info,{...prefs,sourceConfig:{...prefs.sourceConfig,enabled:false},methodConfig:{...prefs.methodConfig,enabled:false}},''),[]);
});

test('native icon-only badges preserve the selected frame even for a blank custom label',()=>{
 const prefs=normalizePreferences({sourceConfig:serializePart({...defaultsFor('source'),showIcon:true,showLabel:false},'source'),methodConfig:serializePart({...defaultsFor('method'),showIcon:true,labels:{key:''}},'method')});
 for(const layoutVariant of ['bare','outline','pill']){
 const values=listBadgeValues(info,{...prefs,layoutVariant,colorMode:'custom'},'details');
 assert.equal(values.length,2);
 for(const [index,label] of ['CRED','KEY'].entries()){
  assert.equal(values[index].shape,'badge');assert.equal(values[index].variant,layoutVariant==='bare'?'icon':layoutVariant==='outline'?'outline':'filled');
  assert.equal(values[index].label,layoutVariant==='bare'?label:'\u200b');assert.ok(values[index].icon);assert.equal(values[index].tooltip,'details');
 }
 }
 const hidden={...prefs,sourceConfig:{...prefs.sourceConfig,showIcon:false},methodConfig:{...prefs.methodConfig,showIcon:false}};
 assert.deepEqual(listBadgeValues(info,hidden,''),[]);
});

test('every palette and per-category icon and color override reaches native values',()=>{
 for(const palettePreset of PALETTE_PRESETS){
  const prefs=normalizePreferences({colorMode:'custom',palettePreset});
  const values=listBadgeValues(info,prefs,'');
  assert.equal(values[0].color,PALETTES[palettePreset].source.credential);
  assert.equal(values[1].color,PALETTES[palettePreset].method.key);
 }
 const prefs=normalizePreferences({});
 const effective=resolveForHost(prefs,{compositionOverride:JSON.stringify({colorMode:'custom',palettePreset:'forest',layoutVariant:'pill'}),sourceOverride:JSON.stringify({showIcon:true,icons:{credential:'shield-check'},labels:{credential:'LOGIN'},colors:{credential:'#123456'}}),methodOverride:JSON.stringify({showIcon:false,colors:{key:'#abcdef'}})});
 const values=listBadgeValues(info,effective,'details');
 assert.equal(values[0].label,'LOGIN');assert.equal(values[0].icon,getIcon('shield-check').lucide);assert.equal(values[0].color,'#123456');
 assert.equal(values[1].icon,undefined);assert.equal(values[1].color,'#abcdef');
 assert.ok(values.every(value=>value.shape==='badge'&&value.variant==='filled'));
 const mono=listBadgeValues(info,{...effective,palettePreset:'monochrome'},'');
 assert.equal(mono[0].color,PALETTES.monochrome.source.credential);
 assert.equal(mono[1].color,PALETTES.monochrome.method.key);
 assert.equal(prefs.sourceConfig.labels.credential,undefined);
});

test('all persisted legacy layout IDs map to supported native shapes without changing saved values',()=>{
 for(const layoutVariant of LAYOUT_VARIANTS){
  const prefs=normalizePreferences({colorMode:'custom',layoutVariant});
  const value=listBadgeValues(info,prefs,'')[0];
  const mapped=hostListLayout(layoutVariant);
  assert.ok(HOST_LIST_LAYOUTS.includes(mapped));
  assert.equal(value.shape,mapped==='bare'?'text':'badge');
  if(value.shape==='badge')assert.equal(value.variant,mapped==='outline'?'outline':'filled');
  assert.equal(prefs.layoutVariant,layoutVariant);
 }
 for(const legacy of ['joined','joined-flat','separate','unified'])assert.equal(hostListLayout(legacy),'outline');
});
