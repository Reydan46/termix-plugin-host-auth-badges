import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizePreferences,resolveForHost,isMethodIconOnly} from '../src/frontend/preferences.ts';
import {classifyHost} from '../src/frontend/classify.ts';
import {canInheritAppearance,HOST_GROUP_KEYS} from '../src/frontend/inheritance.ts';

test('inheritance is available only for saved, owned hosts',()=>{
 assert.equal(canInheritAppearance({id:'42'}),true);
 for(const extra of [{id:'0'},{id:'invalid'},{isShared:true},{sharedCopy:true},{quickConnectLogin:{}}])
  assert.equal(canInheritAppearance({id:'42',...extra}),false);
 assert.deepEqual(HOST_GROUP_KEYS,['compositionOverride','sourceOverride','methodOverride']);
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
