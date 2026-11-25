# V-Pen

V-Pen is a desktop development environment for software engineering, research, and general programming. It includes the editor, integrated terminal, debugger, language services, extension host, and agentic AI coding workflows.

## Build a Windows installer

Requirements: Windows 10/11 x64, Git, Node.js 20.18.2, Python, and Visual Studio 2022 Community.

Clone this repository and its pinned source tree:

```powershell
git clone --recurse-submodules https://github.com/WorkRCS/Voidpen.git
cd Voidpen
powershell -NoProfile -ExecutionPolicy Bypass -File .\build.ps1
```

The build script keeps an isolated npm 11.21.2 / node-gyp 12.4.0 toolchain under `.build-tools\npm`, without changing the npm installation managed by NVM. It selects the Visual Studio 2022 v143 toolset for native modules. Native addon lifecycle scripts run sequentially during `npm ci` to avoid Windows MSBuild file-lock races. The build prepares the Inno Setup updater files before packaging. It also resets generated changes inside the pinned source submodule before applying the V-Pen branding/privacy patch, so repeated builds do not accumulate old patches.

The script detects Visual Studio 2022 Community even when installed without workloads. If components are missing, it launches Visual Studio Installer with elevation and adds **Desktop development with C++**, **Node.js development**, the v143 x64/x86 compiler, and the required Spectre-mitigated MSVC, ATL, and MFC libraries. Visual Studio 2026 can remain installed; it is not selected for this build.

The installer is copied to:

`dist\v-pen-Setup-0.0.1-x64.exe`

You can also build from **Actions → Windows installer → Run workflow**. The workflow uploads the setup executable as an artifact.

## Brand and Welcome page

The application identity is configured in `brand.config.json`. The supplied `assets/brand.png` is used for the app icon, product mark, and the Welcome page. The Welcome page shows the V-Pen name and **Code. Build. Innovate.** while leaving the editor layout and generic language/file icons unchanged.

Change the display name, publisher, version, bundle identifier, and extension registry in `brand.config.json`. The first release is `0.0.1` / `0001`.

## Extensions

The default extension gallery is [Open VSX](https://open-vsx.org/), the compatible registry intended for VS Code-derived editors. Search and install extensions in the Extensions view; local `.vsix` packages are also supported. Microsoft’s Visual Studio Marketplace is not configured because Microsoft restricts its use to its own Visual Studio product family. Some extensions published only to the Microsoft Marketplace will therefore not appear in Open VSX.

## Privacy and network behavior

V-Pen product telemetry, crash/error reporting, background product analytics, and automatic product updates are disabled. Extension background auto-update/checks default off. The agentic AI provider setup, cloud/local model choices, MCP support, tools, and multi-file editing remain available.

Network behavior is explicit:
- Extension search/install contacts Open VSX to retrieve extension metadata and packages.
- A selected cloud AI provider receives the prompt and the code/context the user chooses to send to it. Use a local model for code that must stay on the device.
- Extensions and configured MCP tools run with the user's permissions and may access files or make network requests.
- Building the project downloads source/dependencies from GitHub and package registries.

For a machine that must not send any outbound traffic, run `scripts\enable-strict-offline-mode.ps1` as Administrator. This adds a machine-wide Windows Firewall outbound block; it also disables Marketplace access, cloud AI, Git, browsers, and all other network apps. Remove only that rule with `scripts\disable-strict-offline-mode.ps1`. This is an OS-wide control, not an application toggle.

See [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md). V-Pen has not been independently security-audited or certified for military, classified, or safety-critical use.

## Forking and legal notices

The source is pinned as a submodule and can be cloned, modified, and rebuilt under its applicable open-source licenses. Product branding can be changed through `brand.config.json` and the brand asset. Required upstream copyright headers, license texts, attribution, and third-party notices are retained; branding changes do not transfer ownership of the underlying editor code. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
