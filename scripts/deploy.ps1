# Deploys Realm Rumble with gnokey, one package at a time, in dependency order.
# Put it next to dist\ (made by scripts/build.sh), or next to p\ and r\:
#
#   powershell -ExecutionPolicy Bypass -File deploy.ps1 -Key rumble
#
# gnokey asks for the key's password once per package. Nothing else is sent.
param(
  [string]$Key = "rumble",
  [string]$Address = "g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3",
  [string]$Remote = "https://rpc.gno.land:443",
  [string]$Chain = "gnoland-1",
  [switch]$WithTestBots = $true,
  [string[]]$Skip = @()  # e.g. -Skip trails,rumble for packages already sent
)
$ErrorActionPreference = "Continue"
# -File passes "a,b,c" as one string, so split it here.
$Skip = @($Skip | ForEach-Object { $_ -split "," } | ForEach-Object { $_.Trim() } | Where-Object { $_ })
# Packages live in dist\ next to this script, or next to the script itself.
$root = Join-Path $PSScriptRoot "dist"
if (-not (Test-Path $root)) { $root = $PSScriptRoot }
$pkgs = @(
  @{ path = "p/$Address/trails";       gas = 60000000 },
  @{ path = "r/$Address/rumble";       gas = 150000000 },
  @{ path = "r/$Address/bots/rookie";  gas = 40000000 },
  @{ path = "r/$Address/bots/hugger";  gas = 40000000 },
  @{ path = "r/$Address/bots/flood";   gas = 40000000 }
)
if ($WithTestBots) {
  foreach ($b in "crasher", "looper", "liar", "cheater") {
    $pkgs += @{ path = "r/$Address/bots/$b"; gas = 40000000 }
  }
}
# The testnet RPC comes and goes, so wait for it before every step.
$statusUrl = ($Remote -replace ":443$", "") + "/status"
function Wait-Rpc {
  $shown = $false
  while ($true) {
    try {
      $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 10 $statusUrl
      if ($r.StatusCode -eq 200 -and $r.Content -match '"catching_up":\s*false') { if ($shown) { Write-Host " up!"; [console]::beep(880, 400) }; return }
    } catch {}
    if (-not $shown) { Write-Host -NoNewline "Waiting for the gno.land server (checking every 15 seconds)"; $shown = $true }
    Write-Host -NoNewline "."
    Start-Sleep -Seconds 15
  }
}
function Get-Ugnot {
  for ($i = 0; $i -lt 5; $i++) {
    Wait-Rpc
    $out = gnokey query "bank/balances/$Address" -remote $Remote | Out-String
    if ($out -match '"(\d+)ugnot"') { return [int64]$Matches[1] }
    Start-Sleep -Seconds 10
  }
  return -1
}
$bal = Get-Ugnot
Write-Host "Balance before: $bal ugnot"
foreach ($p in $pkgs) {
  if ($Skip -contains ($p.path -split "/")[-1]) { Write-Host "Skipping gno.land/$($p.path)"; continue }
  $dir = Join-Path $root ($p.path -replace "/", "\")
  $fee = [int64]($p.gas / 500)  # twice the floor price of 1 ugnot per 1000 gas
  $sent = $false
  for ($try = 1; $try -le 5 -and -not $sent; $try++) {
    Wait-Rpc
    Write-Host ""
    Write-Host "=== Deploying gno.land/$($p.path) (try $try)"
    # Drop keys typed while waiting, so they don't end up in the password.
    try { $Host.UI.RawUI.FlushInputBuffer() } catch {}
    gnokey maketx addpkg -pkgpath "gno.land/$($p.path)" -pkgdir $dir `
      -gas-fee "$($fee)ugnot" -gas-wanted $p.gas -broadcast `
      -chainid $Chain -remote $Remote $Key
    if ($LASTEXITCODE -eq 0) { $sent = $true; break }
    # A slow server can time out waiting for the block even though the
    # transaction went in. If the fee left the wallet, it was sent.
    Write-Host "No confirmation from the server. Checking whether it was sent anyway..."
    Start-Sleep -Seconds 20
    $now = Get-Ugnot
    if ($bal -gt 0 -and $now -ge 0 -and $now -lt $bal) {
      Write-Host "It was sent: the balance went down by $($bal - $now) ugnot."
      $sent = $true
    } else {
      Write-Host "It was not sent. Trying again when the server answers."
    }
  }
  if (-not $sent) {
    Write-Host "Stopped after 5 tries. To resume later, add -Skip with the names already sent, e.g. -Skip trails"
    exit 1
  }
  Start-Sleep -Seconds 6
  $bal = Get-Ugnot
}
Write-Host ""
Write-Host "Balance after: $(Get-Ugnot) ugnot"
Write-Host "Done. Open https://gno.land/r/$Address/rumble (it shows Not Yet Enabled until gno.land reviews it)"
