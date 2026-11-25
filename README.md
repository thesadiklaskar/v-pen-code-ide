# Voidpen

Voidpen is a lightly branded desktop-editor build based on the archived, open-source [Void](https://github.com/voideditor/void) source tree. The editor UI and workflow stay close to the upstream VS Code-style desktop experience.

The upstream source is pinned as a Git submodule at `upstream/void`. Clone this repository with submodules:

```bash
git clone --recurse-submodules https://github.com/WorkRCS/Voidpen.git
```

## Branding

Edit `brand.config.json` and replace the placeholder display name and identifier. Add the supplied artwork as:

- `assets/brand.ico` — Windows application and installer icon
- `assets/brand.png` — square PNG used for Windows tiles and installer artwork

The build script applies the branding to the upstream product metadata, Windows setup metadata, app version, and icon assets. Keep the upstream license and third-party notices intact.

## Windows installer

The Windows x64 user installer is built through **Actions → Windows installer → Run workflow**. The generated `.exe` is published as a downloadable workflow artifact.

For a local build, use Node.js `20.18.2`, the Windows C++ build prerequisites documented by upstream, then run:

```powershell
node scripts/apply-branding.mjs
./scripts/prepare-brand-assets.ps1
cd upstream/void
npm ci
npm run buildreact
npm run gulp -- vscode-win32-x64
npm run gulp -- vscode-win32-x64-user-setup
```

The installer is generated in `upstream/void/.build/win32-x64/user-setup/`.

## Source and attribution

Void is an archived upstream project and is a full desktop-app fork of VS Code, not a VS Code extension. Its source, license files, copyright headers, and third-party notices are retained in the `upstream/void` submodule. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
