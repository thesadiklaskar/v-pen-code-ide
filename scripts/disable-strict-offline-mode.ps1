#requires -Version 5.1
#requires -RunAsAdministrator
$ErrorActionPreference = "Stop"

$ruleName = "Voidpen.StrictOffline.Outbound"

if (-not (Get-Command Remove-NetFirewallRule -ErrorAction SilentlyContinue)) {
    throw "Windows Defender Firewall PowerShell cmdlets are unavailable. Install or enable the NetSecurity module."
}

$existingRule = Get-NetFirewallRule -Name $ruleName -ErrorAction SilentlyContinue
if ($existingRule) {
    $existingRule | Remove-NetFirewallRule
    Write-Host "Voidpen strict offline rule removed. Outbound traffic is now governed by the remaining Windows Firewall rules and profile policy." -ForegroundColor Green
}
else {
    Write-Host "No Voidpen strict offline rule was found; no firewall settings were changed." -ForegroundColor Yellow
}
