# Development and testing

Node 22.12 or newer.

```bash
npm ci
npm test
npm run test:sdk
npm run typecheck
npm run validate
npm run pack
```

The tests cover settings, inheritance, host classification and the manifests. They do not run the real Termix UI.

## Check in Termix

Use a test Termix instance.

1. Hosts: SSH with password, key, both, agent and a saved credential; an RDP host with SSH off, with a direct login and with a credential. Check SOURCE and METHOD.
2. Inheritance: set a credential on a user default and on a folder and check hosts below. Check the plugin settings on server, user, folder and host levels.
3. Shared hosts: with two accounts check the recipient's own credential, a folder credential and hosts the owner shares nothing for.
4. Desktop app: check synced hosts and a read-only shared copy.
5. Switch accounts and check that no badge keeps the previous account's data.
6. On Termix 26.11.3+, choose different Source and Method layouts in user, folder and host settings. Save/reopen and check independent previews and host rows. Source/Method group inheritance resets must clear their entire native JSON field to restore the parent group, including layout; Reset appearance must return both to Outline. Check unframed, outline and filled styles, all palettes, custom icons/colors and icon-only parts in both themes, a disabled plugin and Save/Cancel. Preview and host rows use the same native renderer. Compare icon size and framed icon-only/text badge heights: the zero-width space keeps a text line box, while Termix's icon/text gap remains. Size and position belong to Termix. Check that old layouts use the closest native style.
7. Switch between Termix colors and Palette; confirm standard theme borders/backgrounds return, palette controls are hidden, category editor icons are neutral, Filled is disabled and keyboard/wheel layout navigation skips it. A saved Filled layout must display as Outline and return when Palette is selected. Open Additional color correction (collapsed initially), check saturation at 0%, 50% and 100%, and brightness at 0%, 100% and 200%. Reset color correction must restore both to 100% while preserving palette and category overrides. Save/reopen user, folder and host settings, and verify inheritance and preview in both themes.

## Resetting overrides

The host and folder editor calls Termix's public `HostDefaultsContext.reset(fullKey)` callback for each available field owned at the current level. Fields without a native reset action are disabled. The normal Termix Save action persists the changes.

Each appearance group shows its parent source and the result of inheriting that group when the native API makes the value available. Folder values require access to that folder; server defaults may require administrator permission. In a host editor, the SDK does not identify the host owner, so user-level parent values are marked unavailable rather than substituted with the signed-in user's preferences. Reading a preview does not change the form.

1. In a folder set a layout, palette, SOURCE and METHOD. Override all three groups in a child folder and a host, then Save.
2. Click **Inherit** for one available group and Save. Only that group should follow the nearest parent value.
3. Click **Reset all overrides**, confirm and Save. Every available, locally owned group should follow the nearest parent value.
