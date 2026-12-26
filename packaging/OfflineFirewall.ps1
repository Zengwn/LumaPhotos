# Run manually from an elevated Windows PowerShell console in the portable folder.
# Only this executable at this exact location is affected. No profiles are changed.
#Requires -RunAsAdministrator
[CmdletBinding(SupportsShouldProcess)]
param([ValidateSet("Block","Status","Remove")][string]$Action="Status")
$ErrorActionPreference="Stop"
$exe=(Get-Item -LiteralPath (Join-Path $PSScriptRoot "Luma.exe") -ErrorAction Stop).FullName
if($exe.StartsWith("\\")){throw "Use a local drive."}
$sha=[Security.Cryptography.SHA256]::Create()
try {
    $hash=[BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($exe.ToLowerInvariant()))).Replace("-","").Substring(0,16)
} finally { $sha.Dispose() }
foreach($direction in @("Inbound","Outbound")) {
    $name="LumaPhotos-Offline-$hash-$direction"
    $rule=Get-NetFirewallRule -Name $name -ErrorAction SilentlyContinue
    if($rule -and (($rule | Get-NetFirewallApplicationFilter).Program -ne $exe)) { throw "Program mismatch for $name." }
    if($Action -eq "Block" -and !$rule -and $PSCmdlet.ShouldProcess($exe,"Block $direction")) {
        $rule=New-NetFirewallRule -Name $name -DisplayName "Luma Photos Offline $direction $hash" -Program $exe -Direction $direction -Action Block -Profile Any -Enabled True
    }
    if($Action -eq "Remove" -and $rule -and $PSCmdlet.ShouldProcess($exe,"Remove $name")) {
        Remove-NetFirewallRule -Name $name
        $rule=$null
    }
    if($rule){$rule | Select-Object Name,Enabled,Direction,Action,Profile}
    else {Write-Output "$name absent"}
}
