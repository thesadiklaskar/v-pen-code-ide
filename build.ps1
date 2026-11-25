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
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw "Node.js $expectedNode is required."
}
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
    throw "npm is required and should be installed with Node.js."
}
$actualNode = (& node --version).Trim()
if ($actualNode -ne $expectedNode) {
    throw "Expected Node.js $expectedNode, found $actualNode. Use the exact version to keep builds reproducible."
}

Write-Host "Initializing the pinned source tree..."
Invoke-Checked -FilePath "git" -ArgumentList @("submodule", "update", "--init", "--recursive")

if (-not (Test-Path (Join-Path $sourceRoot "package.json"))) {
    throw "The source submodule is missing. Re-clone with: git clone --recurse-submodules https://github.com/WorkRCS/Voidpen.git"
}

Write-Host "Generating Windows icon and installer artwork..."
Invoke-Checked -FilePath "powershell.exe" -ArgumentList @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", (Join-Path $repoRoot "scripts\prepare-brand-assets.ps1"))

Write-Host "Applying Voidpen identity and privacy defaults..."
Invoke-Checked -FilePath "node" -ArgumentList @((Join-Path $repoRoot "scripts\apply-branding.mjs"))

Write-Host "Installing locked dependencies..."
Invoke-Checked -FilePath "npm" -ArgumentList @("ci", "--no-audit", "--no-fund") -WorkingDirectory $sourceRoot

Write-Host "Building embedded editor UI..."
Invoke-Checked -FilePath "npm" -ArgumentList @("run", "buildreact") -WorkingDirectory $sourceRoot

Write-Host "Compiling Windows x64 editor..."
Invoke-Checked -FilePath "npm" -ArgumentList @("run", "gulp", "--", "vscode-win32-x64") -WorkingDirectory $sourceRoot

Write-Host "Packaging Windows user installer..."
Invoke-Checked -FilePath "npm" -ArgumentList @("run", "gulp", "--", "vscode-win32-x64-user-setup") -WorkingDirectory $sourceRoot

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
