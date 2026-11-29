import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultsFor,readPart,resolvePart,serializePart} from '../src/frontend/appearance.ts';
import {LAYOUT_VARIANTS,hostListLayout} from '../src/frontend/design.ts';
import {normalizePreferences,resolveForHost} from '../src/frontend/preferences.ts';
import {listBadgeValues} from '../src/frontend/presentation.ts';
import {diffAppearance} from '../src/frontend/changes.ts';

const info={source:'host',method:'key',uncertain:false,reason:'host-auth-type'};

test('part layouts parse and serialize all current and legacy IDs without adding defaults',()=>{
 for(const kind of ['source','method']){
  assert.equal(Object.hasOwn(defaultsFor(kind),'layoutVariant'),false);
  assert.equal(Object.hasOwn(readPart({},kind),'layoutVariant'),false);
  assert.equal(Object.hasOwn(JSON.parse(serializePart({},kind)),'layoutVariant'),false);
  for(const layoutVariant of LAYOUT_VARIANTS){
   const config=readPart({layoutVariant},kind);
   assert.equal(config.layoutVariant,layoutVariant);
   assert.equal(readPart(serializePart(config,kind),kind).layoutVariant,layoutVariant);
  }
  const fallback={...defaultsFor(kind),layoutVariant:'pill'};
  for(const layoutVariant of [undefined,null,'unknown',42,{},['bare']]){
   assert.equal(readPart({layoutVariant},kind,fallback).layoutVariant,'pill');
   assert.equal(Object.hasOwn(readPart({layoutVariant},kind),'layoutVariant'),false);
  }
  assert.equal(resolvePart(kind,JSON.stringify({layoutVariant:'joined'}),JSON.stringify({showIcon:true})).layoutVariant,'joined');
 }
});

test('source and method render independent layouts while absent values retain the shared layout',()=>{
 const prefs=normalizePreferences({colorMode:'custom',layoutVariant:'pill',sourceConfig:JSON.stringify({layoutVariant:'bare'}),methodConfig:JSON.stringify({layoutVariant:'outline'})});
 const values=listBadgeValues(info,prefs,'details');
 assert.equal(values[0].shape,'text');assert.equal(values[1].variant,'outline');
 assert.equal(values[0].text,'HOST');assert.equal(values[1].label,'KEY');
 assert.equal(listBadgeValues(info,{...prefs,sourceConfig:defaultsFor('source')},'')[0].variant,'filled');
 assert.equal(listBadgeValues(info,{...prefs,methodConfig:defaultsFor('method')},'')[1].variant,'filled');
 for(const layoutVariant of LAYOUT_VARIANTS){
  const source={...prefs.sourceConfig,layoutVariant};
  const value=listBadgeValues(info,{...prefs,sourceConfig:source},'')[0];
  const expected=hostListLayout(layoutVariant,'custom');
  assert.equal(value.shape,expected==='bare'?'text':'badge');
  if(value.shape==='badge')assert.equal(value.variant,expected==='outline'?'outline':'filled');
  assert.equal(source.layoutVariant,layoutVariant);
 }
});

test('icon-only parts preserve independent frames and theme mode maps filled to outline',()=>{
 const prefs=normalizePreferences({colorMode:'custom',sourceConfig:JSON.stringify({layoutVariant:'bare',showIcon:true,showLabel:false}),methodConfig:JSON.stringify({layoutVariant:'pill',showIcon:true,showLabel:false})});
 const values=listBadgeValues(info,prefs,'details');
 assert.equal(values[0].variant,'icon');assert.equal(values[0].label,'HOST');
 assert.equal(values[1].variant,'filled');assert.equal(values[1].label,'\u200b');
 assert.ok(values.every(value=>value.icon&&value.tooltip==='details'));
 const theme=listBadgeValues(info,{...prefs,colorMode:'theme'},'details');
 assert.equal(theme[0].variant,'icon');assert.equal(theme[1].variant,'outline');
 assert.equal(prefs.methodConfig.layoutVariant,'pill');
});

test('part layouts inherit through server, user, parent folder, folder and host overrides',()=>{
 const server=normalizePreferences({layoutVariant:'joined',sourceConfig:JSON.stringify({layoutVariant:'pill'}),methodConfig:JSON.stringify({layoutVariant:'outline'})});
 const user=resolveForHost(server,{methodOverride:JSON.stringify({layoutVariant:'bare'})});
 const parentFolder=resolveForHost(user,{sourceOverride:JSON.stringify({labels:{host:'PARENT'}})});
 const folder=resolveForHost(parentFolder,{sourceOverride:JSON.stringify({layoutVariant:'outline'})});
 const host=resolveForHost(folder,{methodOverride:JSON.stringify({layoutVariant:'pill'})});
 assert.equal(server.sourceConfig.layoutVariant,'pill');assert.equal(server.methodConfig.layoutVariant,'outline');
 assert.equal(user.sourceConfig.layoutVariant,'pill');assert.equal(user.methodConfig.layoutVariant,'bare');
 assert.equal(parentFolder.sourceConfig.layoutVariant,'pill');assert.equal(parentFolder.sourceConfig.labels.host,'PARENT');
 assert.equal(folder.sourceConfig.layoutVariant,'outline');assert.equal(folder.methodConfig.layoutVariant,'bare');
 assert.equal(host.sourceConfig.layoutVariant,'outline');assert.equal(host.methodConfig.layoutVariant,'pill');
 assert.equal(host.sourceConfig.labels.host,'PARENT');assert.equal(host.layoutVariant,'joined');
 const changedShared=resolveForHost(host,{compositionOverride:JSON.stringify({layoutVariant:'bare'})});
 assert.equal(changedShared.sourceConfig.layoutVariant,'outline');assert.equal(changedShared.methodConfig.layoutVariant,'pill');
 assert.strictEqual(resolveForHost(host,{}),host);
 assert.equal(resolveForHost(host,{sourceOverride:JSON.stringify({layoutVariant:'invalid'})}).sourceConfig.layoutVariant,'outline');
});

test('part layout changes are reported independently in unsaved appearance differences',()=>{
 const saved=normalizePreferences({});
 const draft=normalizePreferences({sourceConfig:JSON.stringify({layoutVariant:'bare'}),methodConfig:JSON.stringify({layoutVariant:'pill'})});
 assert.deepEqual(diffAppearance(saved,draft),[
  {path:'sourceConfig.layoutVariant',before:'-',after:'bare'},
  {path:'methodConfig.layoutVariant',before:'-',after:'pill'},
 ]);
 assert.deepEqual(diffAppearance(draft,draft),[]);
});
