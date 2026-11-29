import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizePreferences,resolveForHost,isMethodIconOnly} from '../src/frontend/preferences.ts';
import {classifyHost} from '../src/frontend/classify.ts';
import {canInheritAppearance,createSavedAppearanceStore,HOST_GROUP_KEYS} from '../src/frontend/inheritance.ts';

test('inheritance is available only for saved, owned hosts',()=>{
 assert.equal(canInheritAppearance({id:'42'}),true);
 for(const extra of [{id:'0'},{id:'invalid'},{isShared:true},{sharedCopy:true},{quickConnectLogin:{}}])
  assert.equal(canInheritAppearance({id:'42',...extra}),false);
 assert.deepEqual(HOST_GROUP_KEYS,['compositionOverride','sourceOverride','methodOverride']);
});

test('confirmed inheritance updates only its account and host and ignores unrelated response fields',()=>{
 const store=createSavedAppearanceStore(),before={sourceOverride:'old'},after={sourceOverride:'parent',unrelated:'ignored'};
 store.set('alice','42',before,after);
 const snapshot=store.get('alice','42');
 assert.equal(store.resolve(snapshot,before).sourceOverride,'parent');
 assert.deepEqual(Object.keys(snapshot.values),HOST_GROUP_KEYS);
 assert.equal(store.get('bob','42'),undefined);assert.equal(store.get('alice','43'),undefined);
 assert.deepEqual(before,{sourceOverride:'old'});
});

test('fresh core host values take over and retire the saved reset snapshot',()=>{
 const store=createSavedAppearanceStore(),before={sourceOverride:'old'},after={sourceOverride:'parent'};
 store.set('alice','42',before,after);const snapshot=store.get('alice','42');
 assert.strictEqual(store.resolve(snapshot,before),snapshot.values);
 const fresh={sourceOverride:'new folder default'};
 assert.strictEqual(store.resolve(snapshot,fresh),fresh);
 store.reconcile('alice','42',fresh,snapshot);
 assert.equal(store.get('alice','42'),undefined);
});

test('an old row effect cannot retire a newer reset and unchanged hosts retain stable snapshots',()=>{
 const store=createSavedAppearanceStore();
 store.set('alice','42',{sourceOverride:'old'},{sourceOverride:'first'});
 const old=store.get('alice','42');
 store.set('alice','43',{}, {methodOverride:'other'});const other=store.get('alice','43');
 store.set('alice','42',{sourceOverride:'old'},{sourceOverride:'second'});
 store.reconcile('alice','42',{sourceOverride:'first'},old);
 assert.equal(store.get('alice','42').values.sourceOverride,'second');
 assert.strictEqual(store.get('alice','43'),other);
 store.clear('42');assert.equal(store.get('alice','42'),undefined);assert.strictEqual(store.get('alice','43'),other);
 store.clear();assert.equal(store.get('alice','43'),undefined);
});

test('a reset with no visual changes needs no snapshot',()=>{
 const store=createSavedAppearanceStore();
 store.set('alice','42',undefined,{});assert.equal(store.get('alice','42'),undefined);
 store.set('alice','42',{sourceOverride:'same'},{sourceOverride:'same'});assert.equal(store.get('alice','42'),undefined);
});

test('without host override fields the plugin-side effective values fall back to user preferences',()=>{
 const prefs=normalizePreferences({layoutVariant:'flow',palettePreset:'dracula'});
 const cleared={};
 const effective=resolveForHost(prefs,cleared);
 assert.equal(effective.layoutVariant,'flow');
 assert.equal(effective.palettePreset,'dracula');
 assert.strictEqual(effective,prefs);
});
test('source/method truth is determined by current host, not cached auth from a sibling',()=>{
 const creds=new Map([['1',{authType:'password'}],['2',{authType:'key'}]]);
 const host={id:'A',connectionType:'ssh',authType:'credential',credentialId:'1'};
 assert.equal(classifyHost(host,creds).method,'password');
 host.credentialId='2';
 assert.equal(classifyHost(host,creds).method,'key');
 host.authType='agent';
 assert.equal(classifyHost(host,creds).method,'agent');
 host.authType='none';
 assert.equal(classifyHost(host,creds).method,'none');
});
test('method-icon-only configuration is detected, not overwritten',()=>{
 const prefs=normalizePreferences({sourceConfig:JSON.stringify({showLabel:false}),methodConfig:JSON.stringify({showIcon:true,showLabel:false})});
 assert.equal(isMethodIconOnly(prefs),true);
 assert.equal(prefs.sourceConfig.showLabel,false);
 assert.equal(normalizePreferences({}).sourceConfig.showLabel,true);
 assert.equal(isMethodIconOnly(normalizePreferences({})),false);
});
