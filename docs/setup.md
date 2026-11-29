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

The inheritance action requires `ui:surface`, `network:serve` and `hosts:read`. Its backend checks the acting user's host edit access and resets only the three native badge appearance fields. It never changes authentication settings.

After resetting, the host row must immediately use the saved server response even if the shell still supplies the old host record. Check another host and another account stay unchanged. Then change host, folder, user and server appearance settings: authoritative new values must replace the reset result, including an intentional edit back to the original appearance. The saved-appearance read route requires host view access and returns only the three plugin fields.

## Check in Termix

Use a test Termix instance.

1. Hosts: SSH with password, key, both, agent and a saved credential; an RDP host with SSH off, with a direct login and with a credential. Check SOURCE and METHOD.
2. Inheritance: set a credential on a user default and on a folder and check hosts below. Check the plugin settings on server, user, folder and host levels.
3. Shared hosts: with two accounts check the recipient's own credential, a folder credential and hosts the owner shares nothing for.
4. Desktop app: check synced hosts and a read-only shared copy.
5. Switch accounts and check that no badge keeps the previous account's data.
   Start a reset and switch accounts before it completes; no completion message may reach the other account.
   In a saved host's editor, click Restore badge inheritance in the footer beside Cancel/Save. There is no group selector or confirmation dialog; all three badge groups reset and persist immediately. Repeated clicks during a pending reset must not send another request. Save other pending host edits beforehand. After resetting, close and reopen the editor before saving again: the SDK cannot update its old form or invoke its Save action. The button is available even when settings are inherited: the SDK exposes neither native override markers nor the editor's dirty state. Check that new/shared/Quick Connect hosts have no button. Verify Host → Folder → parent folders → User → Server fallback and denial for other users and shared view/connect callers. No parent-value preview is shown.
6. On Termix 26.11.3+, choose different Source and Method layouts in user, folder and host settings. Save/reopen and check independent previews and host rows. Reset appearance must return both to Outline. Check unframed, outline and filled styles, all palettes, custom icons/colors and icon-only parts in both themes, a disabled plugin and Save/Cancel. Preview and host rows use the same native renderer. Compare icon size and framed icon-only/text badge heights: the zero-width space keeps a text line box, while Termix's icon/text gap remains. Size and position belong to Termix. Check that old layouts use the closest native style.
7. Switch between Termix colors and Palette; confirm standard theme borders/backgrounds return, palette controls are hidden, category editor icons are neutral, Filled is disabled and keyboard/wheel layout navigation skips it. A saved Filled layout must display as Outline and return when Palette is selected. Open Additional color correction (collapsed initially), check saturation at 0%, 50% and 100%, and brightness at 0%, 100% and 200%. Reset color correction must restore both to 100% while preserving palette and category overrides. Save/reopen user, folder and host settings, and verify inheritance and preview in both themes.
