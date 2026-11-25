#requires -Version 5.1
#requires -RunAsAdministrator
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [ValidateNotNullOrEmpty()]
    [string]$InstallPath,

    [Parameter(Mandatory = $false)]
    [string[]]$AdditionalExecutablePath = @()
)

$ErrorActionPreference = "Stop"
$ruleGroup = "V-Pen Application Firewall"
$rulePrefix = "VPen.AppEgress."

if (-not (Get-Command New-NetFirewallRule -ErrorAction SilentlyContinue)) {
    throw "Windows Defender Firewall PowerShell cmdlets are unavailable. Enable the NetSecurity module."
}

$profiles = @(Get-NetFirewallProfile -Profile Domain,Private,Public)
$disabledProfiles = @($profiles | Where-Object { -not $_.Enabled })
if ($disabledProfiles.Count -gt 0) {
    $names = ($disabledProfiles | ForEach-Object { $_.Name }) -join ", "
    throw "Windows Firewall is disabled for these profiles: $names. Enable the firewall first. No profile settings were changed."
}

$profilesBlockingLocalRules = @($profiles | Where-Object { $_.AllowLocalFirewallRules -eq $false })
if ($profilesBlockingLocalRules.Count -gt 0) {
    $names = ($profilesBlockingLocalRules | ForEach-Object { $_.Name }) -join ", "
    throw "Group Policy disables local firewall rules for these profiles: $names. Deploy the V-Pen application rules through centrally managed firewall policy instead."
}

$target = Get-Item -LiteralPath $InstallPath -ErrorAction Stop
if ($target.PSIsContainer) {
    $installRoot = $target.FullName
    $mainExecutable = Join-Path $installRoot "V-Pen.exe"
    if (-not (Test-Path -LiteralPath $mainExecutable -PathType Leaf)) {
        $candidate = Get-ChildItem -LiteralPath $installRoot -Filter "V-Pen.exe" -File -Recurse |
            Select-Object -First 1
        if (-not $candidate) {
            throw "V-Pen.exe was not found under '$installRoot'. Pass the installation folder or the full path to V-Pen.exe."
        }
        $mainExecutable = $candidate.FullName
    }
}
else {
    if ($target.Extension -ne ".exe") {
        throw "InstallPath must be the V-Pen installation directory or the full path to V-Pen.exe."
    }
    $mainExecutable = $target.FullName
    $installRoot = Split-Path -Parent $mainExecutable
}

# Include executables shipped inside the application directory so bundled helpers
# receive the same egress policy. External runtimes are opt-in below.
$programPaths = @($mainExecutable)
$programPaths += @(Get-ChildItem -LiteralPath $installRoot -Filter "*.exe" -File -Recurse |
    ForEach-Object { $_.FullName })

foreach ($additionalPath in $AdditionalExecutablePath) {
    $additional = Get-Item -LiteralPath $additionalPath -ErrorAction Stop
    if ($additional.PSIsContainer -or $additional.Extension -ne ".exe") {
        throw "AdditionalExecutablePath entries must be full paths to executable files: '$additionalPath'."
    }
    $programPaths += $additional.FullName
}

$programPaths = @($programPaths | Sort-Object -Unique)

# Block all non-loopback IPv4 and IPv6 destinations. Loopback remains available
# for local inference endpoints such as 127.0.0.1 and ::1.
$remoteAddressRanges = @(
    "0.0.0.0-126.255.255.255",
    "128.0.0.0-255.255.255.255",
    "::2-ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff"
)

$createdRules = @()
foreach ($programPath in $programPaths) {
    $resolvedProgram = (Resolve-Path -LiteralPath $programPath -ErrorAction Stop).Path
    # Hash the normalized executable path, not the binary contents, so reinstalling or
    # updating V-Pen replaces the existing rule instead of creating stale duplicates.
    $pathHash = [System.Security.Cryptography.SHA256]::Create()
    try {
        $pathBytes = [System.Text.Encoding]::UTF8.GetBytes($resolvedProgram.ToLowerInvariant())
        $hash = ([System.BitConverter]::ToString($pathHash.ComputeHash($pathBytes))).Replace("-", "").Substring(0, 16).ToLowerInvariant()
    }
    finally {
        $pathHash.Dispose()
    }
    $ruleName = $rulePrefix + $hash

    $existing = Get-NetFirewallRule -Name $ruleName -ErrorAction SilentlyContinue
    if ($existing) {
        $existing | Remove-NetFirewallRule
    }

    $ruleParameters = @{
        Name = $ruleName
        DisplayName = ("V-Pen outbound isolation - " + [System.IO.Path]::GetFileName($resolvedProgram))
        Group = $ruleGroup
        Description = "Blocks non-loopback outbound network traffic for this V-Pen executable only. Loopback model endpoints remain available."
        Program = $resolvedProgram
        Direction = "Outbound"
        Action = "Block"
        Enabled = "True"
        Profile = "Any"
        Protocol = "Any"
        RemoteAddress = $remoteAddressRanges
        EdgeTraversalPolicy = "Block"
    }
    New-NetFirewallRule @ruleParameters | Out-Null

    $rule = Get-NetFirewallRule -Name $ruleName -ErrorAction Stop
    if ($rule.Enabled -ne "True" -or $rule.Direction -ne "Outbound" -or $rule.Action -ne "Block") {
        throw "Failed to verify the V-Pen firewall rule for '$resolvedProgram'."
    }
    $createdRules += $resolvedProgram
}

Write-Host "V-Pen application firewall enabled." -ForegroundColor Green
Write-Host "Blocked non-loopback outbound traffic for $($createdRules.Count) executable(s) in the selected installation."
Write-Host "Loopback AI endpoints remain reachable. Cloud AI, Open VSX, and other internet services used by these executables will be blocked."
Write-Host "This is application-path filtering, not a complete process sandbox. External MCP runtimes, language servers, scripts, and child tools outside the installation directory need separate OS policy."
Write-Host "To remove only these rules, run scripts\disable-vpen-firewall.ps1 as Administrator."
