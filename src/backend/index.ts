import type { PluginContext, PluginRequestLike, PluginResponseLike } from "@termix-ssh/plugin-sdk/backend";

const GROUP_KEYS=['compositionOverride','sourceOverride','methodOverride'] as const;
type Handler=(req:PluginRequestLike,res:PluginResponseLike)=>Promise<void>;
type Router={post:(path:string,handler:Handler)=>void;get:(path:string,handler:Handler)=>void};

export function activate(ctx: PluginContext): void {
  const router=ctx.http.router<Router>();
  const pending=new Map<number,Promise<void>>();
  /**
   * @openapi
   * /hosts/{hostId}/appearance:
   *   get:
   *     summary: Read saved badge appearance without the browser host cache
   *     parameters:
   *       - in: path
   *         name: hostId
   *         required: true
   *         schema: { type: integer, minimum: 1 }
   *     responses:
   *       '200': { description: Saved badge appearance values }
   *       '400': { description: Invalid host id }
   *       '401': { description: Authentication required }
   *       '403': { description: Host view access required }
   *       '500': { description: Appearance read failed }
   */
  router.get('/hosts/:hostId/appearance',async(req,res)=>{
    if(!ctx.currentActor()){res.status(401).json({error:'unauthorized'});return;}
    const rawId=(req.params as Record<string,unknown>|undefined)?.hostId;
    const hostId=typeof rawId==='string'&&/^[1-9]\d*$/.test(rawId)?Number(rawId):NaN;
    if(!Number.isSafeInteger(hostId)){res.status(400).json({error:'invalid_request'});return;}
    try {
      if(!(await ctx.hosts.checkAccess(hostId,'view')).hasAccess){res.status(403).json({error:'forbidden'});return;}
      await pending.get(hostId)?.catch(()=>{});
      const values:Record<string,unknown>={};
      for(const key of GROUP_KEYS)values[key]=await ctx.settings.getHost(hostId,key);
      res.json({values});
    } catch {res.status(500).json({error:'appearance_read_failed'});}
  });
  /**
   * @openapi
   * /hosts/{hostId}/inherit:
   *   post:
   *     summary: Restore native inheritance for selected badge appearance groups
   *     parameters:
   *       - in: path
   *         name: hostId
   *         required: true
   *         schema: { type: integer, minimum: 1 }
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [keys]
   *             properties:
   *               keys:
   *                 type: array
   *                 minItems: 1
   *                 maxItems: 3
   *                 uniqueItems: true
   *                 items:
   *                   type: string
   *                   enum: [compositionOverride, sourceOverride, methodOverride]
   *     responses:
   *       '200': { description: Inherited appearance values }
   *       '400': { description: Invalid host or group selection }
   *       '401': { description: Authentication required }
   *       '403': { description: Host edit access required }
   *       '500': { description: Reset failed; retry is safe }
   */
  router.post('/hosts/:hostId/inherit',async(req,res)=>{
    if(!ctx.currentActor()){res.status(401).json({error:'unauthorized'});return;}
    const rawId=(req.params as Record<string,unknown>|undefined)?.hostId;
    const hostId=typeof rawId==='string'&&/^[1-9]\d*$/.test(rawId)?Number(rawId):NaN;
    const body=req.body as {keys?:unknown}|undefined;
    const keys=body?.keys;
    if(!Number.isSafeInteger(hostId)||!Array.isArray(keys)||keys.length===0||keys.length>GROUP_KEYS.length||
      new Set(keys).size!==keys.length||keys.some(key=>!GROUP_KEYS.includes(key))){
      res.status(400).json({error:'invalid_request'});return;
    }
    try {
      const task=(pending.get(hostId)??Promise.resolve()).catch(()=>{}).then(async()=>{
        const access=await ctx.hosts.checkAccess(hostId,'edit');
        if(!access.hasAccess){res.status(403).json({error:'forbidden'});return;}
        // Each call removes the native override marker and awaits recomputation.
        // Serialize requests and keys: read/modify/write operations can lose markers.
        for(const key of keys)await ctx.settings.setHost(hostId,key,undefined,{inherit:true});
        const values:Record<string,unknown>={};
        for(const key of GROUP_KEYS)values[key]=await ctx.settings.getHost(hostId,key);
        res.json({values});
      });
      pending.set(hostId,task);
      try {await task;} finally {if(pending.get(hostId)===task)pending.delete(hostId);}
    } catch {
      res.status(500).json({error:'inherit_failed'});
    }
  });
}
