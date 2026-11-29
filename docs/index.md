# Architecture

Most code is in `src/frontend/`. `src/backend/index.ts` provides the authenticated inheritance reset and saved-appearance read routes, checking host edit or view access before using native settings.

- `classify.ts`: turns the host record Termix gives the plugin into SOURCE and METHOD. It handles SSH hosts, hosts whose SSH is off (RDP and similar, through `protocolAuth`), shared hosts and Quick Connect. It reads only the credential type, never secrets.
- `store.ts`: one shared, account-bound cache of credential types.
- `index.tsx`: registers the host badge and the settings editors.
- `inheritance.ts`, `index.tsx`: host editor footer action restores all three native appearance groups in one click. Requests are deduplicated per host/account; no parent values are inferred from editor values. Completion messages belong to the account that started the request.
- The confirmed reset response updates mounted badges while Termix still holds its old host record. This account/host snapshot is retired when core replaces that record. Later settings events read the three fields from the plugin backend instead of guessing from the browser cache; older reads cannot overwrite a newer reset or read. There is no extra persisted settings store.
- `preferences.ts`, `appearance.ts`, `design.ts`: settings, per-value icon/label/color and layouts/palettes, with Host, folder, user and server inheritance.
- `icons.ts`: the only catalog of the 104 icons.
- `designer.tsx`, `preview.tsx`, `view.tsx`, `presentation.ts`, `badgeSizing.ts`: editor and preview, with native host-row presentation data. Size and position settings are retained for compatibility but cannot affect the native row.
- Host rows use plain native data values; Termix requests only the rows it draws. The plugin does not inspect the shell DOM.

## Rules for credential ids

Credential ids only make sense in the backend that owns them. The host list and the credential list come from the same backend, so a host's own or inherited credential is looked up normally, including hosts that connect through the remote server. An id on a shared host or a read-only shared copy is never looked up. It shows `CRED` with an unknown method.

## Reference

- https://docs.termix.site/develop/frontend/
- https://docs.termix.site/develop/settings/
- https://docs.termix.site/guide/host-defaults/

Releasing: [publishing](publishing.md).
