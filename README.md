# Host Auth Badges

Defaults: **Outline**, **Termix colors**, and **Method: text only**. Saved choices are preserved.

Choose **Layout** separately for **Source** and **Method**. Each picker previews only its own part. Existing shared layouts remain the fallback when no separate layout is set. A layout is saved with that part's existing appearance settings: Termix inherits the whole Source or Method group. Reset appearance restores both to the shared Outline default.

Icon-only parts keep the selected Outline or Filled style; a zero-width space replaces hidden text to preserve line height without adding label width. The native icon/text gap remains. Bare icons remain unframed.

**English** · [Русский](README.ru.md)

Shows two short, configurable badges beside each host in the [Termix](https://github.com/Termix-SSH/Termix) host list. It works for SSH hosts and for hosts that use another protocol, such as RDP.

- **SOURCE**: where the login comes from. `CRED` (saved credential), `HOST` (set on the host), `EXT` (auth plugin), `?` (unknown).
- **METHOD**: how it logs in. `PASS`, `KEY`, `BOTH`, `AGENT`, `NONE`, `OTHER`, `?`.

The badges only summarize what Termix reports. They never test a login or read secrets. Capabilities: `ui:surface` for the interface, `network:serve` for the inheritance action, `hosts:read` to check host edit access and `credentials:use` so Termix exposes saved credential types (without secrets) for credential-backed badges. The action uses Termix's native settings API.

## Features

- Your own short text for every SOURCE and METHOD value, each with its own reset, and a switch for each part.
- Enabled per user, folder or host.
- English and Russian interface.

Requires Termix 26.11.3 or newer. The designer restores 104 icons, per-category colors and 18 palettes. Choose unframed text, outline or filled badges. All 12 saved layout IDs are preserved and mapped to the nearest native style. Termix controls size and position and adjusts colors for the theme. The preview uses the same native renderer as host rows; size and position controls remain hidden.

Choose **Termix colors** to keep standard borders and a transparent background, or **Palette** to use a palette and category overrides. Color mode and palette are grouped together; optional **Color saturation** and **Color brightness** are under **Additional color correction**, with a reset to the original colors. Saturation reduces colors to grayscale at 0%; brightness darkens or lightens colors (100% is unchanged). Neither controls opacity. Termix colors hide unused palette controls and show neutral category icons. Filled is disabled with Termix colors; a saved Filled style displays as Outline without losing the saved selection. Badge height and border/text/background colors cannot be controlled separately through the API.

## Install

In Termix open Plugins, find Host Auth Badges in the community registry and install it, then open its settings. The preview updates while editing; use the Termix **Save** button to apply changes to the host list.

## Settings

User settings: `enabled`, `position`, `textSize`, `iconSize`, `sourceConfig`, `methodConfig`, `layoutVariant`, `palettePreset`, `colorMode`, `colorSaturation`, `colorBrightness`.

Hosts and folders can override the look with three fields: `compositionOverride` (layout, palette, color mode, saturation, brightness, sizes, position, enabled), `sourceOverride` and `methodOverride`. The order is Host, folder, parent folders, user, server, plugin defaults. Changes on a host or folder reach the real host list after Save.

To remove a host's appearance overrides, use **Restore badge inheritance** in the host editor's bottom toolbar beside Cancel and Save. One click restores all three badge groups and saves the reset immediately; it does not save other pending host edits. Close and reopen the editor afterwards, before saving further changes: the current SDK cannot refresh its form, and saving the old form may restore its overrides. The button is available for saved hosts; the SDK does not expose whether their settings are overridden or inherited. Termix resolves parent values. Shared hosts, shared copies and Quick Connect do not offer this action.

Host-list badges update from the saved reset result immediately, even while Termix keeps an older host record in its browser cache. The open editor still needs to be reopened as described above.

## How a badge is decided

- Normal SSH hosts use the host's own login type, or the saved credential it points to, including one inherited from a folder or user default.
- If SSH is off, the login of the host's main protocol (RDP and similar) is used.
- On shared hosts the plugin uses exposed authentication metadata and the recipient's explicit credential when available. Unknown parts are shown as `?`. For shared RDP/VNC hosts, owner-derived methods carry an uncertainty notice because Termix does not expose the recipient's folder credential for these protocols.
- Credential names, passwords and keys are never kept, only the credential type.

## Limits

- The method of a credential that lives on another server (a shared copy on the desktop app) is not available, so it shows `?`.
- If SOURCE is hidden and METHOD shows only an icon, badges can look identical. The editor warns about it.

## Development

Node 22.12 or newer.

```bash
npm install
npm test
npm run test:sdk
npm run typecheck
npm run validate
npm run pack
```

Setting keys and icon IDs are stable. See [docs/setup.md](docs/setup.md) and [docs/publishing.md](docs/publishing.md).

[Architecture](docs/index.md) · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md)

MIT license.
