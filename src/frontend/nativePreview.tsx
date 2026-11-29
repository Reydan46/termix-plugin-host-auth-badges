import { DataValues } from '@termix-ssh/plugin-sdk/ui';
import type { AuthInfo } from './classify';
import type { DisplayPreferences } from './preferences';
import { listBadgeValues, type Translator } from './presentation';

/** Use the shell renderer and the same plain data as host rows. */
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
  return <DataValues values={values}/>;
}
