#requires -Version 5.1
#requires -RunAsAdministrator
$ErrorActionPreference = "Stop"

$ruleGroup = "V-Pen Application Firewall"
$rulePrefix = "VPen.AppEgress."

if (-not (Get-Command Get-NetFirewallRule -ErrorAction SilentlyContinue) -or
    -not (Get-Command Remove-NetFirewallRule -ErrorAction SilentlyContinue)) {
    throw "Windows Defender Firewall PowerShell cmdlets are unavailable. Enable the NetSecurity module."
}

$rules = @(Get-NetFirewallRule -ErrorAction Stop |
    Where-Object { $_.Group -eq $ruleGroup -and $_.Name -like ($rulePrefix + "*") })

if ($rules.Count -gt 0) {
    $rules | Remove-NetFirewallRule
    Write-Host "Removed $($rules.Count) V-Pen application firewall rule(s)." -ForegroundColor Green
}
else {
    Write-Host "No V-Pen application firewall rules were found; no settings were changed." -ForegroundColor Yellow
}
