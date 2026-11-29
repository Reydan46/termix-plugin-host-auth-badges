import type { CSSProperties } from 'react';
import { PluginIcon } from '@termix-ssh/plugin-sdk/ui';
import type { AuthInfo } from './classify';
import type { DisplayPreferences } from './preferences';
import { listBadgeValues, type Translator } from './presentation';

/** Approximate the shell's fixed-size renderer using the exact data sent to host rows. */
export function NativeBadgePreview({info,preferences,t}:{
  info:AuthInfo;preferences:DisplayPreferences;t:Translator;
}){
  const tooltip=[
    `${t('tooltip.source')}: ${t(`source.${info.source}`)}`,
    `${t('tooltip.method')}: ${info.method==='custom'&&info.customType?info.customType:t(`method.full.${info.method}`)}`,
    ...(info.uncertain?[t('tooltip.uncertain')]:[]),
  ].join(' · ');
  const values=listBadgeValues(info,preferences,tooltip);
  if(!values.length)return null;
  return <span data-ha-native-preview="" style={{display:'inline-flex',alignItems:'center',gap:12}}>
    {values.map((value,index)=>{
      if(value.shape!=='badge'&&value.shape!=='text')return null;
      const color=value.color;
      const variant=value.shape==='badge'?(value.variant==='filled'&&!color?'outline':value.variant):undefined;
      const framed=value.shape==='badge'&&variant!=='icon';
      const filled=variant==='filled'&&!!color;
      const textColor=value.tone==='muted'?'var(--muted-foreground)':'var(--foreground)';
      const style:CSSProperties={
        display:'inline-flex',alignItems:'center',gap:4,whiteSpace:'nowrap',fontSize:10,
        fontWeight:value.shape==='badge'?600:400,lineHeight:'14px',
        color:color?(filled?'var(--background)':`color-mix(in oklab, ${color} 75%, var(--foreground))`):textColor,
        ...(variant==='icon'?{padding:'0 2px'}:{}),
        ...(framed?{
          padding:'2px 6px',border:'1px solid',
          borderColor:color?(filled?'transparent':`color-mix(in oklab, ${color} 45%, transparent)`):'var(--border)',
          background:color?(filled?`color-mix(in oklab, ${color} 85%, var(--foreground))`:`color-mix(in oklab, ${color} 12%, transparent)`):'transparent',
        }:{}),
      };
      return <span key={index} style={style} title={tooltip} aria-label={tooltip} data-ha-native-shape={value.shape} data-ha-native-variant={variant}>
        {value.icon&&<PluginIcon name={value.icon} aria-hidden style={{width:12,height:12,flexShrink:0}}/>}
        {variant!=='icon'&&(value.shape==='text'?value.text:value.label)}
      </span>;
    })}
  </span>;
}
