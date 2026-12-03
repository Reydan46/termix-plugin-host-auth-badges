import { useEffect, useSyncExternalStore } from "react";
import {
  listCredentials, notifyHostsChanged, useCurrentUser, useSettings, useSshAuthTypes, useToast, useTranslation,
  type DataResult, type PluginHostRecord, type SettingsComponentProps, type TermixApp, type ToastApi,
} from "@termix-ssh/plugin-sdk/frontend";
import { classifyHost, type CredentialIndex } from "./classify";
import { createCredentialStore } from "./store";
import { createPreferenceStore, normalizePreferences, resolveForHost } from "./preferences";
import { listBadgeValues } from "./presentation";
import { BadgeDesigner, CompositionHostOverride } from "./designer";
import { canInheritAppearance, createSavedAppearanceStore, HOST_GROUP_KEYS } from "./inheritance";
import "./badge.css";

const CREDENTIAL_REFRESH_MS = 120_000;
const EMPTY_CREDENTIALS: CredentialIndex = new Map();
export function activate(app: TermixApp): void {
  let inheritanceSession:{userId:string;toast:ToastApi}|null=null;
  const inheritancePending=new Set<string>();
  const appearanceReads=new Map<string,symbol>();
  const savedAppearance=createSavedAppearanceStore();
  app.onDispose(()=>{inheritanceSession=null;savedAppearance.clear();});
  app.onSettingsChanged(change=>{
    const session=inheritanceSession;
    if(!session?.userId)return;
    const hostId=change.scope==='host'&&change.hostId!==undefined?String(change.hostId):undefined;
    for(const snapshot of savedAppearance.entries(session.userId,hostId)){
      const token=Symbol();appearanceReads.set(snapshot.hostId,token);
      void app.api.get<{values:Record<string,unknown>}>(`/hosts/${snapshot.hostId}/appearance`).then(result=>{
        if(inheritanceSession===session&&appearanceReads.get(snapshot.hostId)===token)
          savedAppearance.set(session.userId,snapshot.hostId,undefined,result.data.values,snapshot);
      }).catch(()=>{}).finally(()=>{
        if(appearanceReads.get(snapshot.hostId)===token)appearanceReads.delete(snapshot.hostId);
      }); // Keep confirmed values if the shell and the read are both unavailable.
    }
  });
  const credentials = createCredentialStore(listCredentials);
  const preferences = createPreferenceStore();
  function MetadataSync() {
    const { values, loaded } = useSettings("user");
    const currentUser = useCurrentUser();
    const toast=useToast();
    const userId = currentUser?.userId ?? "";
    const key = loaded ? JSON.stringify(values) : "";
    useEffect(()=>{
      const session={userId,toast};
      inheritanceSession=session;
      return ()=>{if(inheritanceSession===session)inheritanceSession=null;};
    },[userId,toast]);
    useEffect(() => { preferences.setSaved(normalizePreferences(loaded ? values : {})); }, [loaded, key, userId]);
    useEffect(() => {
      preferences.clearDraft(); // Never carry unsaved appearance to a different account.
      savedAppearance.clear();
      credentials.reset(userId); // Identity-tag the credential snapshot before a fetch.
      if (!userId) return () => credentials.reset();
      const refresh = () => { void credentials.refresh(); };
      const whenVisible = () => { if (document.visibilityState === "visible") refresh(); };
      refresh();
      const timer = setInterval(refresh, CREDENTIAL_REFRESH_MS);
      window.addEventListener("focus", refresh);
      document.addEventListener("visibilitychange", whenVisible);
      return () => {
        clearInterval(timer);
        window.removeEventListener("focus", refresh);
        document.removeEventListener("visibilitychange", whenVisible);
        credentials.reset();
      };
    }, [userId]);
    return null;
  }
  // The native settings form only exposes setValue(), so it owns Save/Cancel.
  // A temporary in-memory draft updates currently mounted HostBadge instances.
  function LiveBadgeDesigner(props: SettingsComponentProps) {
    const previewState = useSyncExternalStore(preferences.subscribe, preferences.getSnapshot, preferences.getSnapshot);
    // This frame has its own stores: the saved values come from the settings it reads.
    const { values, loaded } = useSettings("user");
    const key = loaded ? JSON.stringify(values) : "";
    useEffect(() => { preferences.setSaved(normalizePreferences(loaded ? values : {})); }, [loaded, key]);
    useEffect(() => () => preferences.clearDraft(), []);
    return <BadgeDesigner {...props} onLiveChange={preferences.setDraft} liveDirty={previewState.dirty} savedPreferences={previewState.saved} currentPreferences={previewState.preferences}/>;
  }
  /** Runs once per visible row in the background frame; the shell draws the result. */
  function useAuthBadges(host: PluginHostRecord): DataResult {
    const { t } = useTranslation();
    const currentUserId = useCurrentUser()?.userId ?? "";
    const { types: registeredProviders, loaded: providersLoaded } = useSshAuthTypes();
    const userPrefs = useSyncExternalStore(preferences.subscribe, preferences.get, preferences.get);
    const snapshot=useSyncExternalStore(savedAppearance.subscribe,
      ()=>savedAppearance.get(currentUserId,String(host.id)),()=>undefined);
    const hostSettings=host.pluginSettings?.["host-auth-badges"];
    useEffect(()=>savedAppearance.reconcile(currentUserId,String(host.id),hostSettings,snapshot),[currentUserId,host.id,hostSettings,snapshot]);
    const effective = resolveForHost(userPrefs, savedAppearance.resolve(snapshot,hostSettings));
    const creds = useSyncExternalStore(credentials.subscribe, credentials.get, credentials.get);
    const visibleCredentials = effective.enabled && creds.userId === currentUserId ? creds.byId : EMPTY_CREDENTIALS;
    const info = effective.enabled ? classifyHost(host, visibleCredentials, providersLoaded ? registeredProviders : undefined) : null;
    const missingCredentialId = info?.missingCredentialId;
    useEffect(() => {
      if (missingCredentialId && creds.loaded && !creds.error && creds.userId === currentUserId) {
        credentials.refreshIfMissing(missingCredentialId);
      }
    }, [missingCredentialId, creds.loaded, creds.error, creds.userId, currentUserId]);
    if (!info) return null;
    const method = info.method === "custom" && info.customType ? info.customType : t(`method.full.${info.method}`);
    const tooltip = [
      `${t("tooltip.source")}: ${t(`source.${info.source}`)}`,
      `${t("tooltip.method")}: ${method}`,
      ...(info.uncertain ? [t("tooltip.uncertain")] : []),
    ].join(" · ");
    const parts = listBadgeValues(info, effective, tooltip);
    return parts.length ? parts : null;
  }
  app.registerSettingsComponent("auth-badge-designer", LiveBadgeDesigner);
  app.registerSettingsComponent("auth-badge-composition-override", CompositionHostOverride);
  const inheritAction='host-auth-badges.inherit-appearance';
  app.registerAction(inheritAction,async(host:PluginHostRecord)=>{
    const session=inheritanceSession;
    if(!session?.userId||!canInheritAppearance(host))return;
    const requestKey=`${session.userId}:${host.id}`;
    if(inheritancePending.has(requestKey))return;
    inheritancePending.add(requestKey);
    try {
      const result=await app.api.post<{values:Record<string,unknown>}>(`/hosts/${Number(host.id)}/inherit`,{keys:[...HOST_GROUP_KEYS]});
      if(inheritanceSession!==session)return;
      savedAppearance.set(session.userId,String(host.id),host.pluginSettings?.['host-auth-badges'],result.data.values);
      notifyHostsChanged();
      session.toast.success(app.t('ui.inheritSuccess'));
    } catch {
      if(inheritanceSession===session){notifyHostsChanged();session.toast.error(app.t('ui.inheritError'));}
    } finally {inheritancePending.delete(requestKey);}
  },{private:true});
  app.registerHostEditorToolbarItem({
    id:'inherit-appearance',when:canInheritAppearance,
    useValue:()=>{
      const {t}=useTranslation();
      return {shape:'badge',label:t('ui.inheritAction'),icon:'RotateCcw',variant:'outline',actionId:inheritAction};
    },
  });
  app.registerSlotContribution("shell.overlay", {
    actionId: "host-auth-badges.metadata-sync", titleKey: "plugin.name",
    kind: "component", component: MetadataSync,
  });
  app.registerHostBadge({ id: "auth-summary", when: () => true, useValue: useAuthBadges, order: 80 });
}
