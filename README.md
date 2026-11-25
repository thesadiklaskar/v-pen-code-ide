# Voidpen

Voidpen is a Windows-first desktop programming environment for software development, engineering, and scientific work. It retains a professional editor layout, keyboard workflow, terminal, debugger, language services, and extension host.

## Build a Windows installer

Requirements: Windows 10/11 x64, Git, Node.js 20.18.2, npm, Python and the Visual Studio C++ Build Tools required by the build prerequisites.

Clone the repository with its pinned source tree:

```powershell
git clone --recurse-submodules https://github.com/WorkRCS/Voidpen.git
cd Voidpen
powershell -ExecutionPolicy Bypass -File .\build.ps1
```

The installer is copied to:

`dist\Voidpen-Setup-0.0.1-x64.exe`

You can also build from **Actions → Windows installer → Run workflow**. The workflow uploads the setup executable as an artifact.

## Brand assets

The supplied 512x512 app mark is in `assets/brand.png`. The Windows ICO and installer artwork are generated from it by `scripts/prepare-brand-assets.ps1` during the build.

Change the display name, publisher, version, and extension registry in `brand.config.json`. The first release is `0.0.1` / `0001`.

## Privacy defaults

The build disables product telemetry, crash reporting, experiment traffic, background update checks, and the upstream editor's metrics/update clients. Extension discovery uses Open VSX rather than the Microsoft extension marketplace. Extension browsing and installation still require network access; installed extensions and configured remote AI providers can make their own network requests.

For sensitive work, use only reviewed extensions and local model endpoints, and apply your organisation's outbound network allowlist or an offline/isolated workstation policy. See [SECURITY.md](SECURITY.md) and [PRIVACY.md](PRIVACY.md).

## Source notices

Open-source licenses, copyright headers, and required third-party notices are retained. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
