import type { DataValue } from '@termix-ssh/plugin-sdk/frontend';
import { SHORT_LABELS, effectiveColor, hostListLayout, withColorSaturation, withColorBrightness } from './design.ts';
import { iconFor,type PartAppearance,type PartKind } from './appearance.ts';
import type { IconName } from './icons.ts';
import { getIcon } from './icons.ts';
import type { AuthInfo,Source,Method } from './classify.ts';
import type { DisplayPreferences } from './preferences.ts';
export type Translator=(key:string)=>string;
export interface PartDisplay {value:string;icon:IconName;text:string;color:string;}
export function displayPart(kind:PartKind,value:Source|Method,config:PartAppearance):PartDisplay|null {
  if(!config.enabled)return null;
  const text=config.labels[value]??SHORT_LABELS[kind][value]??'?';
  const icon=config.showIcon?iconFor(config,kind,value):'none';
  if(icon==='none'&&(!config.showLabel||!text))return null;
  return {value,icon,text:config.showLabel?text:'',color:config.colors[value]??''};
}
export function badgeLabels(info:AuthInfo,prefs:DisplayPreferences){
  if(!prefs.enabled||info.reason==='non-ssh-host')return null;
  const source=displayPart('source',info.source,prefs.sourceConfig);
  const method=displayPart('method',info.method,prefs.methodConfig);
  if(!source&&!method)return null;
  return {source,method};
}

/** Plain data shared by the shell and the settings preview. */
export function listBadgeValues(info:AuthInfo,prefs:DisplayPreferences,tooltip:string):DataValue[]{
  const content=badgeLabels(info,prefs);
  if(!content)return [];
  const out:DataValue[]=[];
  for(const kind of ['source','method'] as const){
    const part=content[kind];
    if(!part)continue;
    const layout=hostListLayout(prefs[kind==='source'?'sourceConfig':'methodConfig'].layoutVariant??prefs.layoutVariant,prefs.colorMode);
    const icon=part.icon==='none'?undefined:getIcon(part.icon)?.lucide;
    const coloring=prefs.colorMode==='theme'
      ?{tone:kind==='source'?'default' as const:'muted' as const}
      :{color:withColorBrightness(withColorSaturation(effectiveColor(prefs.palettePreset,kind,part.value,part.color),prefs.colorSaturation),prefs.colorBrightness)};
    const common={...(icon?{icon}:{}),...coloring,tooltip};
    // The shell rejects an empty label but accepts a zero-width space, preserving the frame
    // when the user hides the text. Bare icons keep a meaningful hidden label.
    if(!part.text&&icon){
      out.push({shape:'badge',label:layout==='bare'?(SHORT_LABELS[kind][part.value]??'?'):'\u200b',
        variant:layout==='bare'?'icon':layout==='outline'?'outline':'filled',...common});
    }else if(part.text){
      out.push(layout==='bare'
        ?{shape:'text',text:part.text,...common}
        :{shape:'badge',label:part.text,variant:layout==='outline'?'outline':'filled',...common});
    }
  }
  return out;
}
