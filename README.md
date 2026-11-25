# Voidpen

Voidpen is a Windows-first desktop programming environment for software development, engineering, and scientific work. It retains a professional editor layout, keyboard workflow, terminal, debugger, language services, and extension host.

## Build a Windows installer

Requirements: Windows 10/11 x64, Git, Node.js 20.18.2, Python, and Visual Studio C++ Build Tools with the x64 compiler and a Windows SDK.

Clone the repository with its pinned source tree:

```powershell
git clone --recurse-submodules https://github.com/WorkRCS/Voidpen.git
cd Voidpen
powershell -NoProfile -ExecutionPolicy Bypass -File .\build.ps1
```

The build script bootstraps an isolated npm 11.21.2 toolchain under `.build-tools\npm`; it does not replace the npm installation managed by NVM. This npm release includes node-gyp 12.4.0, which recognises Visual Studio 2026 (18.x). Node.js remains pinned to 20.18.2.

For Visual Studio 2026, install the matching MSVC x64/x86 Spectre-mitigated libraries, ATL Spectre libraries, and MFC Spectre libraries for MSVC v14.50. The build script checks all three components before starting dependency installation.

The installer is copied to:

`dist\voidpen-Setup-0.0.1-x64.exe`

You can also build from **Actions → Windows installer → Run workflow**. The workflow uploads the setup executable as an artifact.

## Brand assets

Windows branding assets are generated locally by `scripts/prepare-brand-assets.ps1` from vector drawing primitives. The script creates the 512x512 PNG, multi-resolution ICO, and installer artwork before the branding step; no pre-existing PNG decoder is required.

Change the display name, publisher, version, and optional internal extension registry in `brand.config.json`. The first release is `0.0.1` / `0001`.

## Privacy defaults

Product telemetry, crash reporting, product analytics, automatic update checks, and public extension marketplace access are disabled in the default build. Extensions remain supported and can be installed from approved local `.vsix` packages. A private, organisation-managed extension registry can be configured when required.

Installed extensions and configured remote AI providers can still make their own network requests. For sensitive work, use reviewed extensions and local model endpoints, and apply your organisation's outbound network allowlist or offline workstation policy. See [SECURITY.md](SECURITY.md) and [PRIVACY.md](PRIVACY.md).

## Source notices

Open-source licenses, copyright headers, and required third-party notices are retained. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
