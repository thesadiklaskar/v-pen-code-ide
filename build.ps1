#requires -Version 5.1
$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$sourceRoot = Join-Path $repoRoot "upstream\void"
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

Write-Host "== Voidpen Windows x64 build ==" -ForegroundColor Cyan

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

    throw "Voidpen requires Node.js $expectedNode. The current PATH resolves to '$activeNodeVersion'. $nvmHint Install it with 'nvm install 20.18.2', then rerun this build. The build script can use the NVM installation directly even when the NVM symlink is not active."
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

# npm 10 bundled node-gyp 10.1 cannot identify Visual Studio 18 (2026).
# Bootstrap a pinned, isolated npm release which includes node-gyp 12.4+,
# without changing the user's NVM-managed/global npm installation.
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
    Write-Host "Preparing isolated npm $requiredNpm (Visual Studio 2026-compatible node-gyp)..." -ForegroundColor Cyan
    New-Item -ItemType Directory -Path $npmBootstrapRoot -Force | Out-Null
    Invoke-Checked -FilePath $npmCmd -ArgumentList @(
        "install",
        "--prefix", $npmBootstrapRoot,
        "--no-save",
        "--no-package-lock",
        "--ignore-scripts",
        "--no-audit",
        "--no-fund",
        "npm@$requiredNpm"
    )
}

if (-not (Test-Path -LiteralPath $localNpmCli -PathType Leaf)) {
    throw "Could not bootstrap the isolated npm CLI at $localNpmCli. Check internet access and rerun the build."
}

$localNpmPackage = Get-Content -LiteralPath $npmPackageJson -Raw | ConvertFrom-Json
$localNodeGypPackage = Get-Content -LiteralPath $nodeGypPackageJson -Raw | ConvertFrom-Json
if ($localNpmPackage.version -ne $requiredNpm) {
    throw "Expected isolated npm $requiredNpm, found $($localNpmPackage.version)."
}
if ([Version]$localNodeGypPackage.version -lt [Version]"12.1.0") {
    throw "npm $requiredNpm must bundle node-gyp 12.1.0 or newer for Visual Studio 2026; found $($localNodeGypPackage.version)."
}

Write-Host "Using isolated npm $($localNpmPackage.version) with node-gyp $($localNodeGypPackage.version)" -ForegroundColor Green

# The pinned upstream Void source officially targets Visual Studio 2022 on Windows.
# Its preinstall check only recognises VS 2022/2019/2017; force node-gyp to the
# recommended v143 toolset instead of auto-selecting VS 2026 v145.
$vswherePath = Join-Path ${env:ProgramFiles(x86)} "Microsoft Visual Studio\Installer\vswhere.exe"
if (-not (Test-Path -LiteralPath $vswherePath -PathType Leaf)) {
    throw "Visual Studio Installer's vswhere.exe was not found. Install Visual Studio 2022 Community."
}

$vs2022InstallPath = (& $vswherePath -latest -version "[17.0,18.0)" -products * -requires Microsoft.VisualStudio.Component.VC.CoreBuildTools -property installationPath 2>$null |
    Select-Object -First 1)
if (-not $vs2022InstallPath) {
    throw @"
This pinned Void source expects Visual Studio 2022 for Windows native modules.
Visual Studio 2026 Build Tools is not the supported toolchain for this source revision.

Install Visual Studio 2022 Community with:
  - Desktop development with C++
  - Node.js build tools
  - MSVC v143 x64/x86 Spectre-mitigated libraries
  - C++ ATL for latest v143 build tools with Spectre mitigations
  - C++ MFC for latest v143 build tools with Spectre mitigations

Then rerun .\build.ps1. Your existing Visual Studio 2026 installation can remain installed.
"@
}

$requiredVs2022Components = @(
    @{
        Id = "Microsoft.VisualStudio.Component.VC.Runtimes.x86.x64.Spectre"
        Name = "MSVC v143 x64/x86 Spectre-mitigated libraries"
    },
    @{
        Id = "Microsoft.VisualStudio.Component.VC.ATL.Spectre"
        Name = "C++ ATL for latest v143 build tools with Spectre mitigations"
    },
    @{
        Id = "Microsoft.VisualStudio.Component.VC.ATLMFC.Spectre"
        Name = "C++ MFC for latest v143 build tools with Spectre mitigations"
    }
)

$missingVs2022Components = @()
foreach ($component in $requiredVs2022Components) {
    $componentInstallPath = (& $vswherePath -latest -version "[17.0,18.0)" -products * -requires $component.Id -property installationPath 2>$null |
        Select-Object -First 1)
    if (-not $componentInstallPath -or $componentInstallPath -ne $vs2022InstallPath) {
        $missingVs2022Components += $component
    }
}

if ($missingVs2022Components.Count -gt 0) {
    $missingNames = ($missingVs2022Components | ForEach-Object { "  - $($_.Name) [$($_.Id)]" }) -join "`n"
    throw @"
Visual Studio 2022 was found at:
$vs2022InstallPath

Install these missing Individual Components:
$missingNames
"@
}

# node-gyp reads GYP_MSVS_VERSION when generating native addon projects.
$env:GYP_MSVS_VERSION = "2022"
$env:npm_config_msvs_version = "2022"
Write-Host "Using Visual Studio 2022 (v143) from $vs2022InstallPath" -ForegroundColor Green

Write-Host "Initializing the pinned source tree..."
Invoke-Checked -FilePath "git" -ArgumentList @("submodule", "update", "--init", "--recursive")

if (-not (Test-Path (Join-Path $sourceRoot "package.json"))) {
    throw "The source submodule is missing. Re-clone with: git clone --recurse-submodules https://github.com/WorkRCS/Voidpen.git"
}

Write-Host "Generating Windows icon and installer artwork..."
Invoke-Checked -FilePath "powershell.exe" -ArgumentList @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", (Join-Path $repoRoot "scripts\prepare-brand-assets.ps1"))

Write-Host "Applying Voidpen identity and privacy defaults..."
Invoke-Checked -FilePath $nodeExe -ArgumentList @((Join-Path $repoRoot "scripts\apply-branding.mjs"))

Write-Host "Installing locked dependencies..."
Invoke-Checked -FilePath $nodeExe -ArgumentList @($localNpmCli, "ci", "--no-audit", "--no-fund") -WorkingDirectory $sourceRoot

Write-Host "Building embedded editor UI..."
Invoke-Checked -FilePath $nodeExe -ArgumentList @($localNpmCli, "run", "buildreact") -WorkingDirectory $sourceRoot

Write-Host "Compiling Windows x64 editor..."
Invoke-Checked -FilePath $nodeExe -ArgumentList @($localNpmCli, "run", "gulp", "--", "vscode-win32-x64") -WorkingDirectory $sourceRoot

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
