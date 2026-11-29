import { useTranslation } from '@termix-ssh/plugin-sdk/frontend';
import { NativeBadgePreview } from './nativePreview';
import type { DisplayPreferences } from './preferences';
import type { AuthInfo } from './classify';
import type { PartKind } from './appearance';

const PREVIEW_HOSTS: readonly {name:string; info:AuthInfo}[] = [
  {name:'server-01',info:{source:'credential',method:'key',uncertain:false,reason:'preview'}},
  {name:'server-02',info:{source:'credential',method:'password',uncertain:false,reason:'preview'}},
  {name:'workstation-01',info:{source:'host',method:'key',uncertain:false,reason:'preview'}},
  {name:'nas-01',info:{source:'host',method:'password',uncertain:false,reason:'preview'}},
  {name:'database-01',info:{source:'credential',method:'both',uncertain:false,reason:'preview'}},
  {name:'gateway-01',info:{source:'host',method:'agent',uncertain:false,reason:'preview'}},
  {name:'service-01',info:{source:'plugin',method:'custom',uncertain:false,reason:'preview'}},
  {name:'test-server',info:{source:'host',method:'none',uncertain:false,reason:'preview'}},
  {name:'unknown-host',info:{source:'unknown',method:'unknown',uncertain:true,reason:'preview'}},
];

/** Renders synthetic examples from the same plain data used by host rows. */
export function BadgePreview({preferences}: {preferences: DisplayPreferences}) {
  const {t}=useTranslation();
  // Preview intentionally ignores Enabled; the shell owns the actual row renderer.
  const demoPrefs = { ...preferences, enabled: true };
  return <div className="ha-preview" data-host-auth-preview-panel="">
    <div className="ha-preview-grid">{PREVIEW_HOSTS.map(sample=><div className="ha-preview-case" key={sample.name}>
      <span className="ha-preview-name">{sample.name}</span>
      <NativeBadgePreview info={sample.info} preferences={demoPrefs} t={t}/>
    </div>)}</div>
  </div>;
}

export function LayoutSample({prefs,style,kind}:{prefs:DisplayPreferences;style:DisplayPreferences['layoutVariant'];kind:PartKind}){
  const {t}=useTranslation();
  const example=PREVIEW_HOSTS[0]!;
  const configKey=kind==='source'?'sourceConfig':'methodConfig';
  const otherKey=kind==='source'?'methodConfig':'sourceConfig';
  const preferences={...prefs,enabled:true,[configKey]:{...prefs[configKey],layoutVariant:style},[otherKey]:{...prefs[otherKey],enabled:false}};
  return <span className="ha-layout-sample"><NativeBadgePreview info={example.info} preferences={preferences} t={t}/></span>;
}
