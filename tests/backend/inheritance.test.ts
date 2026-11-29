import { describe, expect, it, vi } from 'vitest';
import { createMockCtx } from '@termix-ssh/plugin-sdk/testing';
import type { PluginRequestLike, PluginResponseLike } from '@termix-ssh/plugin-sdk/backend';
import { activate } from '../../src/backend';
import manifest from '../../manifest.json';

function setup(actor='owner'){
  let handler:((req:PluginRequestLike,res:PluginResponseLike)=>Promise<void>)|undefined;
  let readHandler:typeof handler;
  const mock=createMockCtx({manifest:manifest as never,capabilities:manifest.capabilities,actor,sandbox:true,
    hosts:[{id:42,userId:'owner',name:'host',ip:'127.0.0.1',port:22,username:'user',tags:null,folder:null,authType:'key'}],
    router:()=>({post:(path:string,run:typeof handler)=>{expect(path).toBe('/hosts/:hostId/inherit');handler=run;},
      get:(path:string,run:typeof handler)=>{expect(path).toBe('/hosts/:hostId/appearance');readHandler=run;}}),
  });
  const ctx=mock.ctx;
  activate(ctx);
  const write=vi.spyOn(ctx.settings,'setHost').mockResolvedValue();
  const read=vi.spyOn(ctx.settings,'getHost').mockResolvedValue('inherited');
  const call=async(keys:unknown=['sourceOverride'],id='42',reading=false)=>{
    let status=200;let body:unknown;
    const res={status(code:number){status=code;return res;},json(value:unknown){body=value;}};
    const path=`/hosts/${id}/${reading?'appearance':'inherit'}`;
    await (reading?readHandler:handler)!({method:reading?'GET':'POST',url:path,path,headers:{},params:{hostId:id},body:{keys}},res);
    return {status,body};
  };
  return {ctx,write,read,call,readCall:(id='42')=>call(undefined,id,true),setActor:mock.setActor};
}
describe('native inheritance route',()=>{
  it('reads authoritative badge fields with view access and never mutates settings',async()=>{
    const {ctx,read,write,readCall,setActor}=setup();
    const access=vi.spyOn(ctx.hosts,'checkAccess');
    expect((await readCall()).status).toBe(200);
    expect(access).toHaveBeenCalledWith(42,'view');expect(read).toHaveBeenCalledTimes(3);
    setActor(undefined);expect((await readCall()).status).toBe(401);
    setActor('other');access.mockResolvedValue({hasAccess:false,isOwner:false,isShared:false});
    expect((await readCall()).status).toBe(403);expect((await readCall('invalid')).status).toBe(400);
    expect(write).not.toHaveBeenCalled();
  });
  it('requires the request actor and host edit access before any write',async()=>{
    const {ctx,setActor,write,call}=setup();
    setActor(undefined);expect((await call()).status).toBe(401);
    // The SDK fixture grants manage access to every seeded host; model a denied caller explicitly.
    vi.spyOn(ctx.hosts,'checkAccess').mockResolvedValue({hasAccess:false,isOwner:false,isShared:false});
    setActor('other');expect((await call()).status).toBe(403);
    expect(ctx.hosts.checkAccess).toHaveBeenCalledWith(42,'edit');
    expect(write).not.toHaveBeenCalled();
  });
  it('refuses shared viewers and connect-only callers',async()=>{
    const {ctx,write,call}=setup('viewer');
    for(const permissionLevel of ['view','connect'] as const){
      vi.spyOn(ctx.hosts,'checkAccess').mockResolvedValue({hasAccess:false,isOwner:false,isShared:true,permissionLevel});
      expect((await call()).status).toBe(403);
    }
    expect(write).not.toHaveBeenCalled();
  });
  it('rejects invalid host ids, unknown fields, empty and duplicate groups without mutation',async()=>{
    const {write,call}=setup();
    for(const id of ['0','-1','1.5','1e2','x','9007199254740992'])expect((await call(['sourceOverride'],id)).status).toBe(400);
    for(const keys of [null,{},[],['core.auth'],['sourceOverride','sourceOverride'],['sourceOverride','methodOverride','compositionOverride','other']])
      expect((await call(keys)).status).toBe(400);
    expect(write).not.toHaveBeenCalled();
  });
  it('passes only selected native fields to setHost with inherit enabled',async()=>{
    const {write,read,call}=setup();
    const result=await call(['methodOverride','sourceOverride']);
    expect(result.status).toBe(200);
    expect(write.mock.calls).toEqual([
      [42,'methodOverride',undefined,{inherit:true}],
      [42,'sourceOverride',undefined,{inherit:true}],
    ]);
    expect(read.mock.calls.map(call=>call[1])).toEqual(['compositionOverride','sourceOverride','methodOverride']);
    expect(result.body).toEqual({values:{compositionOverride:'inherited',sourceOverride:'inherited',methodOverride:'inherited'}});
  });
  it('awaits each native reset before starting another one',async()=>{
    const {write,call}=setup();let resolve!:()=>void;
    write.mockImplementationOnce(()=>new Promise<void>(done=>{resolve=done;}));
    const pending=call(['sourceOverride','methodOverride']);
    await vi.waitFor(()=>expect(write).toHaveBeenCalledTimes(1));
    resolve();await pending;expect(write).toHaveBeenCalledTimes(2);
  });
  it('reports a failed or partial reset without exposing internal errors',async()=>{
    const {write,call}=setup();
    write.mockResolvedValueOnce().mockRejectedValueOnce(Error('sensitive internal detail'));
    expect(await call(['sourceOverride','methodOverride'])).toEqual({status:500,body:{error:'inherit_failed'}});
  });
  it('serializes overlapping requests for the same host and continues after failures',async()=>{
    const {write,call}=setup();let reject!:(error:Error)=>void;
    write.mockImplementationOnce(()=>new Promise<void>((_,fail)=>{reject=fail;}));
    const first=call(['sourceOverride']);
    await vi.waitFor(()=>expect(write).toHaveBeenCalledTimes(1));
    const second=call(['methodOverride']);
    await Promise.resolve();expect(write).toHaveBeenCalledTimes(1);
    reject(Error('failed'));expect((await first).status).toBe(500);
    expect((await second).status).toBe(200);
    expect(write.mock.calls.map(args=>args[1])).toEqual(['sourceOverride','methodOverride']);
  });
});
