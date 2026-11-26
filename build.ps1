#requires -Version 5.1
$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$sourceRoot = Join-Path $repoRoot "upstream\void"
$materialThemeRoot = Join-Path $repoRoot "upstream\material-icon-theme"
$expectedNode = "v20.18.2"

function Invoke-Checked {
    param(
        [Parameter(Mandatory = $true)][string]$FilePath,
        [Parameter(Mandatory = $false)][string[]]$ArgumentList = @(),
        [Parameter(Mandatory = $false)][string]$WorkingDirectory = $repoRoot
    )

    Push-Location $WorkingDirectory
    try {
        & $FilePath @ArgumentList
        if ($LASTEXITCODE -ne 0) {
            throw "Command failed with exit code $LASTEXITCODE : $FilePath $($ArgumentList -join ' ')"
        }
    }
    finally {
        Pop-Location
    }
}

Write-Host "== V-Pen Windows x64 build ==" -ForegroundColor Cyan
Write-Warning "Evaluation build only: the pinned Electron 34 / Node.js 20 runtime is end-of-life. Do not deploy to production, defence, classified, or high-assurance environments until the runtime baseline is upgraded and independently validated."

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    throw "Git is required. Install Git for Windows and reopen PowerShell."
}

# Prefer the exact Node version already selected in PATH. If PATH still points
# at another Node installation, locate the requested version in NVM_HOME.
$nodeExe = $null
$nodeDirectory = $null
$activeNodeVersion = $null

$nodeCommand = Get-Command node -CommandType Application -ErrorAction SilentlyContinue |
    Select-Object -First 1

if ($nodeCommand) {
    $candidateNodeExe = $nodeCommand.Source
    $candidateVersion = (& $candidateNodeExe --version 2>$null).Trim()
    if ($candidateVersion -eq $expectedNode) {
        $nodeExe = $candidateNodeExe
        $nodeDirectory = Split-Path -Parent $nodeExe
        $activeNodeVersion = $candidateVersion
    }
    else {
        $activeNodeVersion = $candidateVersion
    }
}

if (-not $nodeExe -and $env:NVM_HOME) {
    $versionFolderNames = @($expectedNode, $expectedNode.Substring(1))
    foreach ($folderName in $versionFolderNames) {
        $candidateDirectory = Join-Path $env:NVM_HOME $folderName
        $candidatePath = Join-Path $candidateDirectory "node.exe"

        if (Test-Path -LiteralPath $candidatePath -PathType Leaf) {
            $candidateVersion = (& $candidatePath --version 2>$null).Trim()
            if ($candidateVersion -eq $expectedNode) {
                $nodeExe = $candidatePath
                $nodeDirectory = $candidateDirectory
                $activeNodeVersion = $candidateVersion
                break
            }
        }
    }
}

if (-not $nodeExe) {
    $nvmHint = if ($env:NVM_HOME) {
        "Checked NVM_HOME: $env:NVM_HOME"
    }
    else {
        "NVM_HOME is not set."
    }

    throw "V-Pen requires Node.js $expectedNode. The current PATH resolves to '$activeNodeVersion'. $nvmHint Install it with 'nvm install 20.18.2', then rerun this build. The build script can use the NVM installation directly even when the NVM symlink is not active."
}

$npmCmd = Join-Path $nodeDirectory "npm.cmd"
if (-not (Test-Path -LiteralPath $npmCmd -PathType Leaf)) {
    throw "The selected Node.js installation does not contain npm.cmd: $nodeDirectory. Reinstall Node.js $expectedNode with NVM."
}

# Put the selected runtime first so npm scripts and child processes also use it,
# even if an older standalone Node.js directory appears earlier in the user's PATH.
$env:Path = "$nodeDirectory;$env:Path"

$actualNode = (& $nodeExe --version).Trim()
if ($actualNode -ne $expectedNode) {
    throw "Expected Node.js $expectedNode, found $actualNode at $nodeExe."
}

Write-Host "Using Node.js $actualNode from $nodeDirectory" -ForegroundColor Green

# Keep native-addon builds reproducible with a known node-gyp version. The
# isolated npm lives in the repo's ignored .build-tools folder and never
# changes the user's NVM/global npm installation.
$requiredNpm = "11.21.2"
$npmBootstrapRoot = Join-Path $repoRoot ".build-tools\npm"
$npmPackageRoot = Join-Path $npmBootstrapRoot "node_modules\npm"
$localNpmCli = Join-Path $npmPackageRoot "bin\npm-cli.js"
$npmPackageJson = Join-Path $npmPackageRoot "package.json"
$nodeGypPackageJson = Join-Path $npmPackageRoot "node_modules\node-gyp\package.json"

$needsNpmBootstrap = $true
if ((Test-Path -LiteralPath $npmPackageJson -PathType Leaf) -and
    (Test-Path -LiteralPath $nodeGypPackageJson -PathType Leaf) -and
    (Test-Path -LiteralPath $localNpmCli -PathType Leaf)) {
    $installedNpm = Get-Content -LiteralPath $npmPackageJson -Raw | ConvertFrom-Json
    $installedNodeGyp = Get-Content -LiteralPath $nodeGypPackageJson -Raw | ConvertFrom-Json
    if ($installedNpm.version -eq $requiredNpm -and
        [Version]$installedNodeGyp.version -ge [Version]"12.1.0") {
        $needsNpmBootstrap = $false
    }
}

if ($needsNpmBootstrap) {
    Write-Host "Preparing isolated npm $requiredNpm..." -ForegroundColor Cyan
    New-Item -ItemType Directory -Path $npmBootstrapRoot -Force | Out-Null
    Invoke-Checked -FilePath $npmCmd -ArgumentList @(
        "install", "--prefix", $npmBootstrapRoot, "--no-save",
        "--no-package-lock", "--ignore-scripts", "--no-audit",
        "--no-fund", "npm@$requiredNpm"
    )
}

if (-not (Test-Path -LiteralPath $localNpmCli -PathType Leaf)) {
    throw "Could not prepare the isolated npm CLI at $localNpmCli."
}
$localNpmPackage = Get-Content -LiteralPath $npmPackageJson -Raw | ConvertFrom-Json
$localNodeGypPackage = Get-Content -LiteralPath $nodeGypPackageJson -Raw | ConvertFrom-Json
if ($localNpmPackage.version -ne $requiredNpm -or
    [Version]$localNodeGypPackage.version -lt [Version]"12.1.0") {
    throw "The isolated npm/node-gyp toolchain is not the expected version."
}
Write-Host "Using npm $($localNpmPackage.version) / node-gyp $($localNodeGypPackage.version)" -ForegroundColor Green

# Locate the Visual Studio 2022 Community instance even when it was installed
# without workloads. Requiring VC.CoreBuildTools here would incorrectly hide
# the installed VS instance and report that Visual Studio itself was missing.
$vswherePath = Join-Path ${env:ProgramFiles(x86)} "Microsoft Visual Studio\Installer\vswhere.exe"
if (-not (Test-Path -LiteralPath $vswherePath -PathType Leaf)) {
    throw "Visual Studio Installer's vswhere.exe was not found. Install Visual Studio 2022 Community."
}

$vs2022InstallPath = (& $vswherePath -latest -version "[17.0,18.0)" -products Microsoft.VisualStudio.Product.Community -property installationPath 2>$null |
    Select-Object -First 1)
if (-not $vs2022InstallPath) {
    throw "Visual Studio 2022 Community is not installed. Install it with: winget install --id Microsoft.VisualStudio.2022.Community --exact"
}

$requiredVs2022Components = @(
    "Microsoft.VisualStudio.Component.VC.CoreIde",
    "Microsoft.VisualStudio.Component.VC.Tools.x86.x64",
    "Microsoft.VisualStudio.Component.VC.Runtimes.x86.x64.Spectre",
    "Microsoft.VisualStudio.Component.VC.ATL.Spectre",
    "Microsoft.VisualStudio.Component.VC.ATLMFC.Spectre",
    "Microsoft.VisualStudio.Component.Node.Tools"
)

function Get-MissingVs2022Components {
    $missing = @()
    foreach ($componentId in $requiredVs2022Components) {
        $componentPath = (& $vswherePath -latest -version "[17.0,18.0)" -products Microsoft.VisualStudio.Product.Community -requires $componentId -property installationPath 2>$null |
            Select-Object -First 1)
        if (-not $componentPath -or $componentPath.Trim() -ne $vs2022InstallPath.Trim()) {
            $missing += $componentId
        }
    }
    return $missing
}

$missingVs2022Components = @(Get-MissingVs2022Components)
if ($missingVs2022Components.Count -gt 0) {
    Write-Host "Visual Studio 2022 is installed, but its C++/Node workloads are incomplete." -ForegroundColor Yellow
    Write-Host "Adding the upstream-required workloads and native libraries..." -ForegroundColor Cyan

    $setupExe = Join-Path ${env:ProgramFiles(x86)} "Microsoft Visual Studio\Installer\setup.exe"
    if (-not (Test-Path -LiteralPath $setupExe -PathType Leaf)) {
        throw "Visual Studio Installer setup.exe was not found at $setupExe."
    }

    $installerArguments = @(
        "modify",
        "--installPath",
        ('"{0}"' -f $vs2022InstallPath),
        "--add", "Microsoft.VisualStudio.Workload.NativeDesktop",
        "--add", "Microsoft.VisualStudio.Workload.Node"
    )
    foreach ($componentId in $missingVs2022Components) {
        $installerArguments += @("--add", $componentId)
    }
    # Start-Process -Wait below waits for setup.exe; Visual Studio Installer's setup.exe does not support a --wait switch.
    $installerArguments += @("--includeRecommended", "--passive", "--norestart")

    Write-Host "The Visual Studio Installer will request elevation and add these components:" -ForegroundColor Yellow
    $missingVs2022Components | ForEach-Object { Write-Host "  $_" }
    try {
        $installerProcess = Start-Process -FilePath $setupExe -ArgumentList $installerArguments -Verb RunAs -Wait -PassThru
    }
    catch {
        throw "Could not start Visual Studio Installer. Run PowerShell as Administrator and retry. Details: $($_.Exception.Message)"
    }

    if ($installerProcess.ExitCode -notin @(0, 3010)) {
        throw "Visual Studio Installer failed with exit code $($installerProcess.ExitCode)."
    }

    if ($installerProcess.ExitCode -eq 3010) {
        throw "Visual Studio components were installed, but Windows requires a restart. Restart Windows, then rerun .\build.ps1."
    }

    $missingVs2022Components = @(Get-MissingVs2022Components)
    if ($missingVs2022Components.Count -gt 0) {
        throw ("Visual Studio Installer completed, but these components are still missing: " + ($missingVs2022Components -join ", "))
    }
}

# Pin node-gyp itself to VS2022. node-gyp 12 reads this npm 11-compatible
# environment key and filters discovered Visual Studio installations by year.
# Leave VCINSTALLDIR unset so node-gyp can enumerate the full VS instance and
# retain its discovered Windows SDK/component metadata.
$env:npm_package_config_node_gyp_msvs_version = "2022"
Remove-Item Env:VCINSTALLDIR -ErrorAction SilentlyContinue
Remove-Item Env:VSINSTALLDIR -ErrorAction SilentlyContinue
Remove-Item Env:VSCMD_VER -ErrorAction SilentlyContinue
Remove-Item Env:GYP_MSVS_VERSION -ErrorAction SilentlyContinue

# Prove that the exact node-gyp bundled with the isolated npm selects this
# VS2022 instance before npm ci starts building native addons.
$nodeGypRoot = Join-Path $npmPackageRoot "node_modules\node-gyp"
$nodeGypFinder = Join-Path $nodeGypRoot "lib\find-visualstudio.js"
if (-not (Test-Path -LiteralPath $nodeGypFinder -PathType Leaf)) {
    throw "The selected npm installation is missing node-gyp's Visual Studio finder: $nodeGypFinder"
}
$nodeGypProbeScript = @'
const path = require('node:path');
const nodeGypRoot = process.argv[1];
const expectedPath = path.resolve(process.argv[2]);
// node-gyp emits informational log records to stderr by default. PowerShell
// runs this build with ErrorActionPreference=Stop, so silence only that probe
// logger before requiring node-gyp; keep our explicit result on stdout.
process.env.NODE_GYP_NULL_LOGGER = '1';
const createGyp = require(path.join(nodeGypRoot, 'lib', 'node-gyp.js'));
const gyp = createGyp();
gyp.parseArgv(['node', 'node-gyp.js', 'configure']);
const requestedVersion = gyp.opts['msvs-version'];
if (requestedVersion !== '2022' || gyp.todo.length !== 1 || gyp.todo[0].name !== 'configure') {
  throw new Error('node-gyp did not receive the pinned VS version and configure command; requested=' + requestedVersion);
}
const Finder = require(path.join(nodeGypRoot, 'lib', 'find-visualstudio.js'));
(async () => {
  const info = await new Finder({ major: 20 }, requestedVersion).findVisualStudio();
  if (!info || info.versionYear !== 2022 || info.toolset !== 'v143' ||
      path.resolve(info.path).toLowerCase() !== expectedPath.toLowerCase() ||
      !info.msBuild || !info.sdk) {
    throw new Error('node-gyp selected an unexpected or incomplete Visual Studio instance: ' + JSON.stringify(info));
  }
  console.log(JSON.stringify({
    path: info.path,
    version: info.version,
    versionYear: info.versionYear,
    toolset: info.toolset,
    msBuild: info.msBuild,
    sdk: info.sdk
  }));
})().catch(error => {
  console.log('NODE_GYP_PREFLIGHT_ERROR: ' + (error && error.stack || error));
  process.exit(1);
});
'@
$nodeGypProbeOutput = & $nodeExe -e $nodeGypProbeScript $nodeGypRoot $vs2022InstallPath 2>&1
$nodeGypProbeExitCode = $LASTEXITCODE
if ($nodeGypProbeExitCode -ne 0) {
    throw ("node-gyp could not confirm the pinned VS2022 toolchain before compilation: " + ($nodeGypProbeOutput -join " "))
}
$nodeGypProbeJson = $nodeGypProbeOutput |
    Where-Object { $_ -match '^\s*\{' } |
    Select-Object -Last 1
if (-not $nodeGypProbeJson) {
    throw ("node-gyp preflight did not return its selected Visual Studio details: " + ($nodeGypProbeOutput -join " "))
}
$nodeGypSelectedVs = $nodeGypProbeJson | ConvertFrom-Json
$selectedVsPath = [System.IO.Path]::GetFullPath($nodeGypSelectedVs.path).TrimEnd([char]92)
$expectedVsPath = [System.IO.Path]::GetFullPath($vs2022InstallPath).TrimEnd([char]92)
if ($nodeGypSelectedVs.versionYear -ne 2022 -or $nodeGypSelectedVs.toolset -ne "v143" -or
    $selectedVsPath -ine $expectedVsPath) {
    throw "node-gyp selected '$($nodeGypSelectedVs.version)' at '$($nodeGypSelectedVs.path)' instead of the required VS2022/v143 instance."
}
Write-Host "node-gyp confirmed Visual Studio 2022 / v143: $($nodeGypSelectedVs.path)" -ForegroundColor Green

# Verify the actual v143 toolset selected by MSBuild includes x64 Spectre
# libraries. This catches MSB8040 before npm ci compiles any native addon.
$defaultToolsetVersionFile = Join-Path $vs2022InstallPath "VC\Auxiliary\Build\Microsoft.VCToolsVersion.default.txt"
if (-not (Test-Path -LiteralPath $defaultToolsetVersionFile -PathType Leaf)) {
    throw "The VS2022 v143 default toolset version file is missing: $defaultToolsetVersionFile"
}
$defaultToolsetVersion = (Get-Content -LiteralPath $defaultToolsetVersionFile -Raw).Trim()
$defaultToolsetRoot = Join-Path (Join-Path $vs2022InstallPath "VC\Tools\MSVC") $defaultToolsetVersion
if (-not (Test-Path -LiteralPath $defaultToolsetRoot -PathType Container)) {
    throw "The selected VS2022 C++ toolset directory is missing: $defaultToolsetRoot"
}
$spectreLibraryDirectory = Join-Path $defaultToolsetRoot "lib\spectre\x64"
if (-not (Test-Path -LiteralPath $spectreLibraryDirectory -PathType Container)) {
    throw "The selected VS2022 toolset has no x64 Spectre-mitigated libraries: $spectreLibraryDirectory. Install 'MSVC v143 - VS 2022 C++ x64/x86 Spectre-mitigated libs' in Visual Studio Installer."
}
$spectreLibraryCount = @(Get-ChildItem -LiteralPath $spectreLibraryDirectory -Filter "*.lib" -File).Count
if ($spectreLibraryCount -eq 0) {
    throw "The selected VS2022 x64 Spectre library directory is empty: $spectreLibraryDirectory"
}
Write-Host "Verified $spectreLibraryCount VS2022 x64 Spectre libraries in toolset $defaultToolsetVersion." -ForegroundColor Green

Write-Host "Initializing the pinned source tree..."
Invoke-Checked -FilePath "git" -ArgumentList @("submodule", "update", "--init", "--recursive")
# Discard generated patches from previous runs; all product changes are reapplied idempotently below.
Invoke-Checked -FilePath "git" -ArgumentList @("-C", $sourceRoot, "reset", "--hard", "HEAD")
Invoke-Checked -FilePath "git" -ArgumentList @("-C", $materialThemeRoot, "reset", "--hard", "HEAD")

if (-not (Test-Path (Join-Path $sourceRoot "package.json"))) {
    throw "The source submodule is missing. Re-clone with: git clone --recurse-submodules https://github.com/WorkRCS/Voidpen.git"
}

Write-Host "Preparing the bundled Material Icon Theme..." -ForegroundColor Cyan
$materialPackageJson = Join-Path $materialThemeRoot "package.json"
$materialPackageLock = Join-Path $materialThemeRoot "package-lock.json"
$materialNodeModules = Join-Path $materialThemeRoot "node_modules"
$materialDistManifest = Join-Path $materialThemeRoot "dist\material-icons.json"
$materialDistExtension = Join-Path $materialThemeRoot "dist\extension\desktop\extension.cjs"
if (-not (Test-Path -LiteralPath $materialPackageJson -PathType Leaf) -or -not (Test-Path -LiteralPath $materialPackageLock -PathType Leaf)) {
    throw "The pinned Material Icon Theme source or lockfile is missing."
}
if (-not (Test-Path -LiteralPath (Join-Path $materialNodeModules ".bin\tsx.cmd") -PathType Leaf) -or -not (Test-Path -LiteralPath (Join-Path $materialNodeModules ".bin\esbuild.cmd") -PathType Leaf)) {
    $previousPuppeteerSkipDownload = $env:PUPPETEER_SKIP_DOWNLOAD
    $env:PUPPETEER_SKIP_DOWNLOAD = "true"
    try {
        Invoke-Checked -FilePath $nodeExe -ArgumentList @($localNpmCli, "ci", "--no-audit", "--no-fund") -WorkingDirectory $materialThemeRoot
    }
    finally {
        if ($null -eq $previousPuppeteerSkipDownload) {
            Remove-Item Env:PUPPETEER_SKIP_DOWNLOAD -ErrorAction SilentlyContinue
        }
        else {
            $env:PUPPETEER_SKIP_DOWNLOAD = $previousPuppeteerSkipDownload
        }
    }
}
Invoke-Checked -FilePath $nodeExe -ArgumentList @($localNpmCli, "run", "build") -WorkingDirectory $materialThemeRoot
if (-not (Test-Path -LiteralPath $materialDistManifest -PathType Leaf) -or -not (Test-Path -LiteralPath $materialDistExtension -PathType Leaf)) {
    throw "Material Icon Theme build did not generate its manifest and bundled extension entrypoint."
}
$materialIconCount = @(Get-ChildItem -LiteralPath (Join-Path $materialThemeRoot "icons") -Filter "*.svg" -File).Count
if ($materialIconCount -lt 800) {
    throw "The Material Icon Theme build produced only $materialIconCount SVG assets; at least 800 are expected."
}
Write-Host "Material Icon Theme built: $materialIconCount SVG assets." -ForegroundColor Green

Write-Host "Validating V-Pen PowerShell helper scripts..."
$scriptsDirectory = Join-Path $repoRoot "scripts"
$preflightScripts = @(
    (Join-Path $scriptsDirectory "enable-vpen-firewall.ps1"),
    (Join-Path $scriptsDirectory "disable-vpen-firewall.ps1"),
    (Join-Path $scriptsDirectory "prepare-brand-assets.ps1")
)
foreach ($scriptPath in $preflightScripts) {
    $parseTokens = $null
    $parseErrors = $null
    [System.Management.Automation.Language.Parser]::ParseFile($scriptPath, [ref]$parseTokens, [ref]$parseErrors) | Out-Null
    if ($parseErrors.Count -gt 0) {
        $details = ($parseErrors | ForEach-Object { $_.Message }) -join "; "
        throw "PowerShell syntax validation failed for '$scriptPath': $details"
    }
}

Write-Host "Generating Windows icon and installer artwork..."
Invoke-Checked -FilePath "powershell.exe" -ArgumentList @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", (Join-Path $repoRoot "scripts\prepare-brand-assets.ps1"))

Write-Host "Validating branding patch script syntax..."
$brandingScript = Join-Path (Join-Path $repoRoot "scripts") "apply-branding.mjs"
Invoke-Checked -FilePath $nodeExe -ArgumentList @("--check", $brandingScript)

Write-Host "Applying V-Pen identity and privacy defaults..."
Invoke-Checked -FilePath $nodeExe -ArgumentList @($brandingScript)

Write-Host "Verifying V-Pen privacy and brand invariants..."
$privacyVerifier = Join-Path (Join-Path $repoRoot "scripts") "verify-privacy-defaults.mjs"
Invoke-Checked -FilePath $nodeExe -ArgumentList @("--check", $privacyVerifier)
Invoke-Checked -FilePath $nodeExe -ArgumentList @($privacyVerifier)

# Preflight the bundled extension's production dependency tree before the
# expensive editor compile. This is the same npm-list check VS Code's extension
# packaging pipeline performs; a missing runtime package must fail here.
Write-Host "Checking bundled Material Icon Theme runtime dependencies..." -ForegroundColor Cyan
$materialExtensionTarget = Join-Path $sourceRoot "extensions\material-icon-theme"
Invoke-Checked -FilePath $nodeExe -ArgumentList @(
    $localNpmCli, "list", "--production", "--parseable", "--depth=99999", "--loglevel=error"
) -WorkingDirectory $materialExtensionTarget

Write-Host "Installing locked dependencies..."
# Several native addons compile the shared @vscode/node-addon-api project. Serialize lifecycle scripts to avoid concurrent MSBuild .tlog file locks on Windows.
Invoke-Checked -FilePath $nodeExe -ArgumentList @($localNpmCli, "ci", "--no-audit", "--no-fund", "--foreground-scripts") -WorkingDirectory $sourceRoot

# Preflight the complete Windows packaging toolchain BEFORE the multi-minute
# editor compile. The upstream gulp tasks resolve ISCC.exe and copy updater
# binaries only at the end of the build unless we validate them here.
Write-Host "Preflighting Windows compile and installer prerequisites..." -ForegroundColor Cyan
$gulpCli = Join-Path $sourceRoot "node_modules\gulp\bin\gulp.js"
if (-not (Test-Path -LiteralPath $gulpCli -PathType Leaf)) {
    throw "The installed Gulp CLI is missing: $gulpCli"
}

Push-Location $sourceRoot
try {
    $gulpTasks = @(& $nodeExe $gulpCli "--tasks-simple" 2>&1)
    $gulpTaskExitCode = $LASTEXITCODE
    if ($gulpTaskExitCode -ne 0) {
        throw ("Could not enumerate upstream Gulp tasks before compilation: " + ($gulpTasks -join " "))
    }
    $requiredGulpTasks = @(
        "vscode-win32-x64",
        "vscode-win32-x64-inno-updater",
        "vscode-win32-x64-user-setup"
    )
    foreach ($requiredTask in $requiredGulpTasks) {
        if ($gulpTasks -notcontains $requiredTask) {
            throw "The upstream build does not expose required task '$requiredTask'. Refusing to start the long compile."
        }
    }
    Write-Host "Required Gulp tasks are registered." -ForegroundColor Green

    $innoCompilerOutput = & $nodeExe -e "const path = require('node:path'); const entry = require.resolve('innosetup'); process.stdout.write(path.join(path.dirname(path.dirname(entry)), 'bin', 'ISCC.exe'))" 2>$null
    $innoResolveExitCode = $LASTEXITCODE
    $innoCompiler = [string]($innoCompilerOutput | Select-Object -First 1)
    $innoCompiler = $innoCompiler.Trim()
    if ($innoResolveExitCode -ne 0 -or -not $innoCompiler) {
        throw "The installed innosetup npm package cannot resolve its ISCC.exe compiler. Refusing to compile before the installer toolchain is ready."
    }
}
finally {
    Pop-Location
}
if (-not (Test-Path -LiteralPath $innoCompiler -PathType Leaf)) {
    throw "The Inno Setup compiler required by the final installer task is missing: $innoCompiler"
}
$innoCompilerInfo = Get-Item -LiteralPath $innoCompiler
if ($innoCompilerInfo.Length -lt 256KB) {
    throw "The Inno Setup compiler looks incomplete or corrupt: $innoCompiler"
}

$prebuildRequiredFiles = @(
    @{ Path = (Join-Path $sourceRoot "build\win32\code.iss"); Label = "Inno Setup script" },
    @{ Path = (Join-Path $sourceRoot "build\win32\inno_updater.exe"); Label = "Inno updater executable" },
    @{ Path = (Join-Path $sourceRoot "build\win32\vcruntime140.dll"); Label = "Inno updater Visual C++ runtime" },
    @{ Path = (Join-Path $sourceRoot "build\azure-pipelines\common\sign-win32.js"); Label = "Windows signing helper" },
    @{ Path = (Join-Path $sourceRoot "resources\win32\code.ico"); Label = "V-Pen Windows application icon" },
    @{ Path = (Join-Path $sourceRoot "resources\win32\inno-brand.bmp"); Label = "V-Pen Inno Setup artwork" },
    @{ Path = (Join-Path $sourceRoot "LICENSE.rtf"); Label = "Installer license document" }
)
$prebuildRequiredFiles += @(
    @{ Path = (Join-Path $sourceRoot "build\azure-pipelines\common\sign.js"); Label = "Windows signing helper dependency" }
)
foreach ($requiredFile in $prebuildRequiredFiles) {
    if (-not (Test-Path -LiteralPath $requiredFile.Path -PathType Leaf)) {
        throw "Missing $($requiredFile.Label): $($requiredFile.Path). Refusing to start the long compile."
    }
    if ((Get-Item -LiteralPath $requiredFile.Path).Length -lt 16) {
        throw "$($requiredFile.Label) is unexpectedly small or empty: $($requiredFile.Path)"
    }
}

# Parse the actual .iss script so newly added language resources are
# automatically included in preflight instead of maintaining a second list.
$innoScriptPath = Join-Path $sourceRoot "build\win32\code.iss"
$innoScriptText = Get-Content -LiteralPath $innoScriptPath -Raw
$installerLanguages = @(
    [regex]::Matches($innoScriptText, 'messages\.([a-z0-9-]+)\.isl') |
        ForEach-Object { $_.Groups[1].Value } |
        Sort-Object -Unique
)
if ($installerLanguages.Count -eq 0) {
    throw "No Inno Setup language resources were discovered in $innoScriptPath."
}
foreach ($language in $installerLanguages) {
    $languageFile = Join-Path $sourceRoot "build\win32\i18n\messages.$language.isl"
    if (-not (Test-Path -LiteralPath $languageFile -PathType Leaf) -or (Get-Item -LiteralPath $languageFile).Length -lt 16) {
        throw "The Inno Setup script requires a missing or empty language resource: $languageFile. Refusing to start the long compile."
    }
}

if ($innoScriptText -notmatch '(?m)^WizardSmallImageFile=.*inno-brand\.bmp' -or
    $innoScriptText -notmatch '(?m)^SetupIconFile=.*code\.ico') {
    throw "The branded Inno Setup script does not reference the prepared V-Pen installer artwork and application icon."
}

$installerBmpPath = Join-Path $sourceRoot "resources\win32\inno-brand.bmp"
$installerBmp = [System.IO.File]::ReadAllBytes($installerBmpPath)
if ($installerBmp.Length -lt 54 -or
    [System.Text.Encoding]::ASCII.GetString($installerBmp, 0, 2) -ne "BM" -or
    [System.BitConverter]::ToInt32($installerBmp, 18) -ne 55 -or
    [System.BitConverter]::ToInt32($installerBmp, 22) -ne 55) {
    throw "The V-Pen Inno Setup artwork must be a valid 55x55 BMP: $installerBmpPath"
}
$applicationIcoPath = Join-Path $sourceRoot "resources\win32\code.ico"
$applicationIco = [System.IO.File]::ReadAllBytes($applicationIcoPath)
if ($applicationIco.Length -lt 22 -or
    [System.BitConverter]::ToUInt16($applicationIco, 0) -ne 0 -or
    [System.BitConverter]::ToUInt16($applicationIco, 2) -ne 1 -or
    [System.BitConverter]::ToUInt16($applicationIco, 4) -lt 1) {
    throw "The V-Pen application icon is not a valid ICO file: $applicationIcoPath"
}

# Some upstream distributions provide per-language license documents. If that
# folder exists, validate every locale referenced by LocalizedLanguageFile().
$localizedLicenseDirectory = Join-Path $sourceRoot "licenses"
if (Test-Path -LiteralPath $localizedLicenseDirectory -PathType Container) {
    $localizedLicenseIds = @(
        [regex]::Matches($innoScriptText, 'LocalizedLanguageFile\("([^"]+)"\)') |
            ForEach-Object { $_.Groups[1].Value } |
            Sort-Object -Unique
    )
    foreach ($licenseLanguage in $localizedLicenseIds) {
        $localizedLicense = Join-Path $localizedLicenseDirectory "LICENSE-$licenseLanguage.rtf"
        if (-not (Test-Path -LiteralPath $localizedLicense -PathType Leaf)) {
            throw "The Inno Setup script references a missing localized license: $localizedLicense"
        }
    }
}
Write-Host "Inno Setup compiler, updater files, signing helper, V-Pen assets, license, and $($installerLanguages.Count) language resources are valid." -ForegroundColor Green

# Verify the final installer destination is writable now, rather than discovering
# a permissions/path issue only after the compile and installer stages finish.
$distDirectory = Join-Path $repoRoot "dist"
New-Item -ItemType Directory -Path $distDirectory -Force | Out-Null
$writeProbe = Join-Path $distDirectory (".vpen-build-write-check-" + [Guid]::NewGuid().ToString("N") + ".tmp")
try {
    [System.IO.File]::WriteAllText($writeProbe, "V-Pen build output preflight")
}
catch {
    throw "The final output directory is not writable: $distDirectory. Details: $($_.Exception.Message)"
}
finally {
    if (Test-Path -LiteralPath $writeProbe -PathType Leaf) {
        Remove-Item -LiteralPath $writeProbe -Force
    }
}
Write-Host "Final dist output directory is writable." -ForegroundColor Green

Write-Host "Building embedded editor UI..."
Invoke-Checked -FilePath $nodeExe -ArgumentList @($localNpmCli, "run", "buildreact") -WorkingDirectory $sourceRoot

Write-Host "Compiling Windows x64 editor..."
Invoke-Checked -FilePath $nodeExe -ArgumentList @($localNpmCli, "run", "gulp", "--", "vscode-win32-x64") -WorkingDirectory $sourceRoot

# The upstream Inno Setup script requires these files under the packaged app\tools directory.
# The editor compile task does not copy them; the dedicated updater task must run separately.
Write-Host "Preparing Windows installer updater files..."
Invoke-Checked -FilePath $nodeExe -ArgumentList @($localNpmCli, "run", "gulp", "--", "vscode-win32-x64-inno-updater") -WorkingDirectory $sourceRoot

$windowsToolsDirectory = Join-Path (Split-Path -Parent $sourceRoot) "VSCode-win32-x64\tools"
foreach ($requiredTool in @("inno_updater.exe", "vcruntime140.dll")) {
    $toolPath = Join-Path $windowsToolsDirectory $requiredTool
    if (-not (Test-Path -LiteralPath $toolPath -PathType Leaf)) {
        throw "The Windows installer is missing required tool '$toolPath'. The upstream inno-updater task did not produce it."
    }
}

Write-Host "Packaging Windows user installer..."
Invoke-Checked -FilePath $nodeExe -ArgumentList @($localNpmCli, "run", "gulp", "--", "vscode-win32-x64-user-setup") -WorkingDirectory $sourceRoot

$installerDirectory = Join-Path $sourceRoot ".build\win32-x64\user-setup"
$installer = Get-ChildItem -Path $installerDirectory -Filter "*.exe" -File |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1

if (-not $installer) {
    throw "Build completed but no setup executable was found in $installerDirectory."
}

$brand = Get-Content (Join-Path $repoRoot "brand.config.json") -Raw | ConvertFrom-Json
$distDirectory = Join-Path $repoRoot "dist"
New-Item -ItemType Directory -Path $distDirectory -Force | Out-Null
$destination = Join-Path $distDirectory "$($brand.slug)-Setup-$($brand.version)-x64.exe"
Copy-Item -LiteralPath $installer.FullName -Destination $destination -Force

Write-Host ""
Write-Host "Build complete:" -ForegroundColor Green
Write-Host $destination -ForegroundColor Green
