# Publishing Host Auth Badges to the Termix community registry

Repository: `https://github.com/Reydan46/termix-plugin-host-auth-badges`. Keep the stable `id: host-auth-badges`, and keep `author`, `repository` and `docs` in `manifest.json` pointing at it.

## 1. Branches

Set **Settings → Branches → Default branch = main** on GitHub (the manifest `docs` link points at `main`). `main` is the only branch that stays on GitHub. A release is cut from a temporary `dev-X.Y.Z` branch: the Release workflow merges it into `main` and deletes it.

## 2. Checks before a release

```bash
npm ci
npm test
npm run test:sdk           # official Termix Vitest runner, also run by CI
npm run typecheck
npm run validate
npm run pack
```

`package-lock.json` is committed and must be regenerated only by a real `npm install`. The manifest, `package.json`, the newest `CHANGELOG.md` section and the Git tag must all carry the same version.

Use the Node major from `.nvmrc` (24), as the shared CI does. The shared supply-chain action also lints the lockfile (npm registry, HTTPS and SHA-512 integrity) and runs OSV Scanner. Run `npm audit` locally as an additional check. A scoped `overrides` entry updates the SDK's Swagger dependency to patched glob/minimatch releases without changing the SDK version; keep the real lockfile in sync.

English and Russian translations must have matching, non-empty keys. `npm test` checks locale parity, manifest labels, metadata, stable icon IDs and workflow wiring; `test:sdk` additionally checks native rendering, settings editors and the backend routes. This project intentionally has no Prettier/format script: do not reformat `src/` or `tests/`, because source-matching tests depend on their formatting. `authz.json` requires host-edit access for inheritance reset and host-view access for reading saved appearance. Run the core authorization matrix as documented in the installed SDK guide before publishing. There are no sockets or database tables; no database migrations are required.

## 3. Test in installed Termix

Unit tests cannot validate all SDK semantics. Before a release, check in a real Termix:

- `SOURCE` and `METHOD` on password, key, both, agent, custom and unknown SSH hosts, and on RDP hosts with SSH off.
- Palette swatches against real host badges, and all Layouts in desktop and web.
- Different Source and Method layouts, icon-only badges and their tooltips, and matching sizes in settings preview and host rows. Termix's fixed icon/text gap can leave an icon-only framed badge slightly off-center; a Lucide icon cannot be embedded in the plain-text label.
- Host → Folder → User → Server inheritance, and that Save applies the changes.
- In a saved host's editor footer click Restore badge inheritance. All three badge groups must persist immediately in one action, without a selector or Save. Repeated clicks while pending must not duplicate requests. Save other pending edits before resetting and reopen the editor afterwards: the SDK cannot refresh the editor's local form. Check folder, parent folder, user and server fallbacks; check denial for another user and shared view/connect callers. Parent values and native override state must not be guessed from effective settings.
- Host Icons enabled, a shared host with two accounts, and the list scrolled far outside the viewport.
- `Monochrome` in the dark Termix theme, Catppuccin factory and Reset defaults, and `PASS` versus `KEY` in each colored palette.

## 4. Release

Push the first release as one commit to `main` and `dev-1.0.0` (later releases: a commit on top of `origin/main`, pushed only to `dev-X.Y.Z`). Repository **Settings → Actions → General → Workflow permissions** must be **Read and write**. Then start the **Release** workflow by hand from that branch: **dry-run** first, then **stable** (or **beta**). The workflow builds the `.tmxplug`, creates the GitHub release and a build attestation, and prints the SHA-256 in its run summary. No signing key is needed for a community submission. The workflow tags `vX.Y.Z`, squash-merges the branch into `main` and deletes `dev-X.Y.Z`. Do not create a tag by hand.

## 5. Submit to Termix-Registry

After a successful release, fork `https://github.com/Termix-SSH/Termix-Registry` and edit the existing `community/plugins/host-auth-badges.json`. Prepend the new entry to its `versions` array using the SHA-256 from the release run; retain every existing version, the repository, schema and maintainer fields. The new entry for this release is:

```json
{
  "version": "1.2.0",
  "sha256": "<SHA-256 from the release run>"
}
```

The registry checks the artifact and its build provenance, reviews the source, and then adds the reviewed artifact. See https://docs.termix.site/develop/community-registry/ .
