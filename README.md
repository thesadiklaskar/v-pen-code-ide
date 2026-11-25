# Voidpen

Voidpen is a Windows-first desktop programming environment for software development, engineering, and scientific work. It retains a professional editor layout, keyboard workflow, terminal, debugger, language services, and extension host.

## Build a Windows installer

Requirements: Windows 10/11 x64, Git, Node.js 20.18.2, Python, and Visual Studio 2022 Community (recommended by the pinned upstream source).

Clone the repository with its pinned source tree:

```powershell
git clone --recurse-submodules https://github.com/WorkRCS/Voidpen.git
cd Voidpen
powershell -NoProfile -ExecutionPolicy Bypass -File .\build.ps1
```

The build script keeps an isolated npm 11.21.2 / node-gyp 12.4.0 toolchain under `.build-tools\npm`, without changing the npm installation managed by NVM. It explicitly selects the Visual Studio 2022 v143 toolset for native modules, matching the pinned upstream source. Native addon lifecycle scripts run sequentially during `npm ci` to avoid Windows MSBuild file-lock races when multiple addons share `node-addon-api` build outputs. Before Inno Setup runs, the build also invokes the upstream `vscode-win32-x64-inno-updater` task, which copies `inno_updater.exe` and `vcruntime140.dll` into the packaged `tools` directory.

The script detects Visual Studio 2022 Community even when it was installed without workloads. If components are missing, it launches Visual Studio Installer with elevation and adds **Desktop development with C++**, **Node.js development**, the v143 x64/x86 compiler, and the required Spectre-mitigated MSVC, ATL, and MFC libraries. Visual Studio 2026 can remain installed; it is not selected for this build.

The installer is copied to:

`dist\voidpen-Setup-0.0.1-x64.exe`

You can also build from **Actions → Windows installer → Run workflow**. The workflow uploads the setup executable as an artifact.

## Brand assets

The supplied `assets/brand.png` is used as the application artwork. `scripts/prepare-brand-assets.ps1` reads it without modifying the image and generates a multi-resolution Windows ICO plus installer artwork. The branding step changes application icon resources only; the upstream welcome art and other in-app imagery remain unchanged.

Change the display name, publisher, version, and optional internal extension registry in `brand.config.json`. The first release is `0.0.1` / `0001`.

## Privacy defaults

Product telemetry, crash reporting, product analytics, automatic update checks, and public extension marketplace access are disabled in the default build. Extensions remain supported and can be installed from approved local `.vsix` packages. A private, organisation-managed extension registry can be configured when required.

Installed extensions and configured remote AI providers can still make their own network requests. For sensitive work, use reviewed extensions and local model endpoints, and apply your organisation's outbound network allowlist or offline workstation policy. See [SECURITY.md](SECURITY.md) and [PRIVACY.md](PRIVACY.md).

## Source notices

Open-source licenses, copyright headers, and required third-party notices are retained. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
