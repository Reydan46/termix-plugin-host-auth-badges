import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { notifyHostsChanged, useCurrentUser, useToast, useTranslation } from '@termix-ssh/plugin-sdk/frontend';
import { HOST_GROUP_KEYS, type HostGroupKey, type InheritanceController } from './inheritance';

const labels:Record<HostGroupKey,string>={compositionOverride:'ui.inheritComposition',sourceOverride:'ui.inheritSource',methodOverride:'ui.inheritMethod'};
export function InheritanceDialogLayer({controller,reset}:{controller:InheritanceController;reset:(hostId:number,keys:HostGroupKey[])=>Promise<Record<string,unknown>>}){
  const host=useSyncExternalStore(controller.subscribe,controller.get,controller.get);
  const {t}=useTranslation(),toast=useToast(),user=useCurrentUser();
  const [selected,setSelected]=useState<HostGroupKey[]>([...HOST_GROUP_KEYS]);
  const [error,setError]=useState(false),[busy,setBusy]=useState(false);
  const generation=useRef(0),lastUser=useRef(user?.userId),dialog=useRef<HTMLDivElement>(null);
  const titleId=useId();
  useEffect(()=>{
    if(lastUser.current!==user?.userId){lastUser.current=user?.userId;controller.close();}
  },[user?.userId,controller]);
  useEffect(()=>{
    generation.current++;
    setError(false);setBusy(false);setSelected([...HOST_GROUP_KEYS]);
    return ()=>{generation.current++;};
  },[host]);
  useEffect(()=>{if(host)dialog.current?.querySelector<HTMLButtonElement>('button')?.focus();},[host]);
  if(!host)return null;
  const submit=async()=>{
    if(busy||!selected.length)return;
    setBusy(true);setError(false);
    const currentGeneration=generation.current;
    try{
      const id=Number(host.id);
      if(!Number.isSafeInteger(id)||id<=0)throw Error('Invalid host id');
      await reset(id,selected);
      if(generation.current!==currentGeneration)return;
      notifyHostsChanged();toast.success(t('ui.inheritSuccess'));controller.close();
    }catch{if(generation.current===currentGeneration){notifyHostsChanged();setError(true);setBusy(false);}}
  };
  return <div className="ha-dialog-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)controller.close();}}>
    <div className="ha-dialog ha-inherit-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} ref={dialog}
      onKeyDown={e=>{
        if(e.key==='Escape'&&!busy){e.preventDefault();controller.close();}
        if(e.key==='Tab'){
          const nodes=dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled)');
          if(!nodes?.length)return;const first=nodes[0]!,last=nodes[nodes.length-1]!;
          if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
          else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
        }
      }}>
      <strong id={titleId}>{t('ui.inheritTitle')}: {host.name}</strong>
      <p>{t('ui.inheritDescription')}</p>
      {HOST_GROUP_KEYS.map(key=><label className="ha-inherit-option" key={key}>
        <input type="checkbox" checked={selected.includes(key)} disabled={busy}
          onChange={e=>setSelected(previous=>e.target.checked?[...previous,key]:previous.filter(item=>item!==key))}/>
        <span><strong>{t(labels[key])}</strong></span>
      </label>)}
      {error&&<p role="alert">{t('ui.inheritError')}</p>}
      <div className="ha-inherit-actions">
        <button type="button" className="ha-small-button" disabled={busy} onClick={()=>controller.close()}>{t('ui.inheritCancel')}</button>
        <button type="button" className="ha-reset-button" disabled={busy||!selected.length} onClick={()=>void submit()}>{t('ui.inheritConfirm')}</button>
      </div>
    </div>
  </div>;
}
