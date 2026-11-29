import test from 'node:test';
import assert from 'node:assert/strict';
import {loadParentDefaults} from '../src/frontend/parentDefaults.ts';
import {HOST_GROUP_KEYS,hostGroupFullKey} from '../src/frontend/inheritance.ts';

const context=(source,mode='host')=>({mode,isAvailable:()=>true,source:()=>source});
test('parent fields share a single read of their native folder level',async()=>{
 const source={level:'folder',folderId:7,folderName:'Parent'};
 const calls=[];
 const values=Object.fromEntries(HOST_GROUP_KEYS.map(key=>[hostGroupFullKey(key),JSON.stringify({layoutVariant:'bare'})]));
 const result=await loadParentDefaults(context(source),async target=>{calls.push(target);return {values,inherited:{}};});
 assert.deepEqual(calls,[{level:'folder',folderId:7}]);
 for(const key of HOST_GROUP_KEYS){assert.equal(result[key].available,true);assert.equal(result[key].value,values[hostGroupFullKey(key)]);}
});
test('host parent previews never substitute the signed-in user for the host owner',async()=>{
 let calls=0;
 const result=await loadParentDefaults(context({level:'user'}),async()=>{calls++;throw Error('must not read');});
 assert.equal(calls,0);
 for(const key of HOST_GROUP_KEYS)assert.deepEqual(result[key],{source:{level:'user'},available:false});
});
test('defaults editor can read its user level and built-in fields require no request',async()=>{
 let calls=0;
 const result=await loadParentDefaults(context({level:'user'},'defaults'),async()=>{calls++;return {values:{[hostGroupFullKey('sourceOverride')]:'{}'},inherited:{}};});
 assert.equal(calls,1);assert.equal(result.sourceOverride.available,true);assert.equal(result.methodOverride.available,false);
 const builtin=await loadParentDefaults(context({level:'builtin'}),async()=>{throw Error('must not read');});
 for(const key of HOST_GROUP_KEYS)assert.equal(builtin[key].value,'');
});
test('permission errors and missing source metadata do not produce invented parent values',async()=>{
 for(const source of [{level:'folder',folderId:9},{level:'admin'},undefined,{level:'folder'}]){
  const result=await loadParentDefaults(context(source),async()=>{throw Error('403');});
  for(const key of HOST_GROUP_KEYS)assert.equal(result[key].available,false);
 }
});
test('a parent field removed since resolution uses its new inherited value',async()=>{
 const source={level:'folder',folderId:7};
 const inherited=Object.fromEntries(HOST_GROUP_KEYS.map(key=>[hostGroupFullKey(key),{source:{level:'admin'},value:'{"layoutVariant":"outline"}'}]));
 const result=await loadParentDefaults(context(source),async()=>({values:{},inherited}));
 assert.equal(result.sourceOverride.source.level,'admin');assert.equal(result.sourceOverride.value,'{"layoutVariant":"outline"}');
});
