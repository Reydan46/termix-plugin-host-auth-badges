import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizePreferences,resolveForHost,isMethodIconOnly} from '../src/frontend/preferences.ts';
import {classifyHost} from '../src/frontend/classify.ts';
import {createInheritanceController,HOST_GROUP_KEYS} from '../src/frontend/inheritance.ts';

test('inheritance controller stores only host identity',()=>{
 const controller=createInheritanceController(),changes=[];
 const unsubscribe=controller.subscribe(()=>changes.push(controller.get()));
 controller.open({id:'42',name:'host',username:'private',pluginSettings:{'host-auth-badges':{
  sourceOverride:'source',methodOverride:'method',compositionOverride:'composition',unrelated:'ignored'},other:{secret:'ignored'}}});
 assert.deepEqual(controller.get(),{id:'42',name:'host'});
 assert.deepEqual(HOST_GROUP_KEYS,['compositionOverride','sourceOverride','methodOverride']);
 controller.close();unsubscribe();assert.equal(controller.get(),null);assert.equal(changes.length,2);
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
