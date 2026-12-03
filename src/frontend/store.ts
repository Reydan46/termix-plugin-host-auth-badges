import type { PluginCredentialSummary } from "@termix-ssh/plugin-sdk/frontend";
import { indexCredentials, type CredentialIndex } from "./classify.ts";

interface CredentialState {
  /** Account whose metadata was fetched; prevents cross-account flash on re-login. */
  readonly userId: string;
  readonly byId: CredentialIndex;
  readonly loaded: boolean;
  readonly error: boolean;
}
interface CredentialStore {
  get: () => CredentialState;
  subscribe: (listener: () => void) => () => void;
  refresh: () => Promise<void>;
  refreshIfMissing: (id: string) => void;
  /** Clears metadata when the current account changes or the overlay unmounts. */
  reset: (userId?: string) => void;
}

const MAX_MISSING_REFRESH_ATTEMPTS = 256;
function sameCredentials(a: CredentialIndex, b: CredentialIndex): boolean {
  if (a.size !== b.size) return false;
  for (const [id, entry] of a) {
    if (b.get(id)?.authType !== entry.authType) return false;
  }
  return true;
}

/** One request shared by the host list; stale results never survive an account change. */
export function createCredentialStore(fetchCredentials: () => Promise<PluginCredentialSummary[]>): CredentialStore {
  let state: CredentialState = { userId: '', byId: new Map(), loaded: false, error: false };
  const listeners = new Set<() => void>();
  const attemptedMissing = new Set<string>();
  let inFlight: Promise<void> | undefined;
  let revision = 0;
  const publish = (next: CredentialState) => {
    state = next;
    for (const listener of listeners) listener();
  };
  const refresh = (): Promise<void> => {
    if (inFlight) return inFlight;
    const started = revision;
    const userId = state.userId;
    const request = (async () => {
      try {
        const items = await fetchCredentials();
        if (revision !== started) return;
        const nextById = indexCredentials(items);
        if (state.userId === userId && state.loaded && !state.error && sameCredentials(state.byId, nextById)) return;
        attemptedMissing.clear();
        publish({ userId, byId: nextById, loaded: true, error: false });
      } catch {
        if (revision !== started) return;
        if (state.userId === userId && state.loaded && state.error && state.byId.size === 0) return;
        publish({ userId, byId: new Map(), loaded: true, error: true });
      }
    })();
    const tracked = request.finally(() => { if (inFlight === tracked) inFlight = undefined; });
    inFlight = tracked;
    return tracked;
  };
  return {
    get: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    reset(userId = '') {
      revision++;
      inFlight = undefined;
      attemptedMissing.clear();
      if (state.userId === userId && !state.loaded && !state.error && state.byId.size === 0) return;
      publish({ userId, byId: new Map(), loaded: false, error: false });
    },
    refresh,
    refreshIfMissing(id) {
      if (!id || !state.loaded || state.error || state.byId.has(id) || attemptedMissing.has(id)) return;
      if (attemptedMissing.size >= MAX_MISSING_REFRESH_ATTEMPTS) return;
      attemptedMissing.add(id);
      void refresh();
    },
  };
}
