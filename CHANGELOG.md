# Changelog

## 1.2.0

### Added

- Independent Source and Method layouts in user, folder and host settings, with separate native previews. Existing shared layouts remain the fallback; layout choices belong to their respective appearance groups.
- Restored the 104-icon picker, per-category colors, 18 palettes and icon-only badges using Termix 26.11.3 native data values (SDK 2.11).
- Three native styles: unframed text, outline and filled badges, previewed with the same native renderer as host rows.
- A Termix colors mode that restores standard native borders and backgrounds without discarding saved palette and per-category colors.
- Palette saturation (0-100%) and brightness (0-200%) controls, available at user, folder and host levels. These do not control fill opacity.

### Changed

- Updated the SDK's Swagger build dependency to patched glob/minimatch releases through a scoped override; the plugin SDK stays on 2.11.
- Matched release workflow options to the shared registry workflow and clarified how to add an update without removing earlier registry versions.
- Icon-only parts retain Outline or Filled using a zero-width space label to preserve text line height without adding label width; bare icons remain unframed. Termix still adds its icon/text gap.
- New and reset settings default to Outline, Termix colors and text-only Method. Explicit saved choices are preserved.
- Grouped color mode and palette controls; optional saturation and brightness are collapsed under Additional color correction with a dedicated reset. Termix colors hide unused palette controls and use neutral category editor icons.
- Requires Termix 26.11.3 or newer. Existing setting keys, icons and all 12 saved layout IDs remain compatible; older layouts render using the nearest native style.
- Filled is unavailable in Termix colors mode; saved filled layouts display as Outline until palette colors are selected again.
- Size and position controls remain hidden because Termix owns them. Palette colors are adjusted by Termix for the active theme; text, border and background cannot be colored independently.
- Host and folder inheritance actions now call Termix's native reset API for available local overrides; unavailable fields cannot be reset from the plugin.
- Shared non-SSH host authentication based only on owner metadata is marked uncertain unless Termix exposes the recipient's credential.

## 1.1.0

### Changed

- The plugin now runs on Termix 26.11.2 or newer (plugin API 2), where plugin interfaces run in sandboxed frames. Older Termix versions keep using 1.0.2.
- In the host list the badge is drawn by Termix from plain data, so it shows the short text of the SOURCE and METHOD parts as small labels with a tooltip. Icons, custom colors, layouts, palettes and sizes cannot reach the host list yet, so their settings and the preview are hidden. They are kept in the code and come back when Termix can draw them. Position and size are hidden too, because the shell decides them. Enabled, the Text toggle and the editable labels still apply.
- Hosts that are disabled or off screen no longer need special handling: the shell asks only for rows it draws.

### Fixed

- The unsaved-changes notice no longer says changes are applied to host badges before saving, and the reset-appearance dialog speaks of all overrides instead of "three".

## 1.0.2

### Fixed

- Fixed the SOURCE badge for hosts without SSH (RDP and others) and for shared hosts.

## 1.0.1

### Fixed

- Replaced long dashes in a source comment, documentation and the empty-value placeholder with plain hyphens, as the registry rules require.

## 1.0.0

### Added

- Compact SOURCE and METHOD authentication badges for SSH hosts in Termix.
- Twelve single-line layouts and eighteen palettes, with Catppuccin as the default.
- Custom icons, labels and colors for each authentication source and method, including per-item reset.
- A shared searchable gallery of 104 Lucide icons and accessible previews.
- User, folder and host settings with independent override groups and inheritance controls.
- Viewport-aware subscriptions and read-only SSH authentication metadata classification.
- English and Russian interface translations.
