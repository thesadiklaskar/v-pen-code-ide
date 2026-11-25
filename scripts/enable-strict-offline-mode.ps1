#requires -Version 5.1
#requires -RunAsAdministrator
$ErrorActionPreference = "Stop"

$ruleName = "Voidpen.StrictOffline.Outbound"
$ruleGroup = "Voidpen Strict Offline Mode"

if (-not (Get-Command New-NetFirewallRule -ErrorAction SilentlyContinue)) {
    throw "Windows Defender Firewall PowerShell cmdlets are unavailable. Install or enable the NetSecurity module."
}

$profiles = @(Get-NetFirewallProfile -Profile Domain,Private,Public)
$disabledProfiles = @($profiles | Where-Object { -not $_.Enabled })
if ($disabledProfiles.Count -gt 0) {
    $names = ($disabledProfiles | ForEach-Object { $_.Name }) -join ", "
    throw "Windows Firewall is disabled for these profiles: $names. Enable Windows Firewall first. This script will not change existing firewall profile settings."
}

$existingRule = Get-NetFirewallRule -Name $ruleName -ErrorAction SilentlyContinue
if (-not $existingRule) {
    New-NetFirewallRule -Name $ruleName -DisplayName "Voidpen Strict Offline Mode - Block All Outbound" -Group $ruleGroup -Description "Blocks outbound network traffic for all programs on this Windows computer. Remove with scripts\disable-strict-offline-mode.ps1." -Direction Outbound -Action Block -Enabled True -Profile Any -Protocol Any -RemoteAddress Any | Out-Null
}

$rule = Get-NetFirewallRule -Name $ruleName -ErrorAction Stop
if ($rule.Enabled -ne "True" -or $rule.Direction -ne "Outbound" -or $rule.Action -ne "Block") {
    throw "The Voidpen strict offline firewall rule was not enabled as expected."
}

Write-Host "STRICT OFFLINE MODE ENABLED." -ForegroundColor Green
Write-Host "All outbound network traffic from all programs on this Windows computer is blocked by this firewall rule."
Write-Host "This is machine-wide, not Voidpen-only. Internet access, updates, Git, browsers, email, cloud drives, and other network apps will stop working."
Write-Host "To reverse only the rule created by Voidpen, run scripts\disable-strict-offline-mode.ps1 as Administrator."
