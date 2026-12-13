# Deploys Realm Rumble with gnokey, one package at a time, in dependency order.
# Put it next to dist\ (made by scripts/build.sh), or next to p\ and r\:
#
#   powershell -ExecutionPolicy Bypass -File deploy.ps1 -Key rumble
#
# gnokey asks for the key's password once per package. Nothing else is sent.
param(
  [string]$Key = "rumble",
  [string]$Address = "g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3",
  [string]$Remote = "https://rpc.onyx.testnets.gno.land:443",
  [string]$Chain = "onyx-1",
  [switch]$WithTestBots = $true,
  [string[]]$Skip = @()  # e.g. -Skip trails,rumble for packages already sent
)
$ErrorActionPreference = "Stop"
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
Write-Host "Balance before:"
gnokey query "bank/balances/$Address" -remote $Remote
foreach ($p in $pkgs) {
  if ($Skip -contains ($p.path -split "/")[-1]) { Write-Host "Skipping gno.land/$($p.path)"; continue }
  $dir = Join-Path $root ($p.path -replace "/", "\")
  $fee = [int64]($p.gas / 500)  # twice the floor price of 1 ugnot per 1000 gas
  Write-Host ""
  Write-Host "=== Deploying gno.land/$($p.path)"
  gnokey maketx addpkg -pkgpath "gno.land/$($p.path)" -pkgdir $dir `
    -gas-fee "$($fee)ugnot" -gas-wanted $p.gas -broadcast `
    -chainid $Chain -remote $Remote $Key
  if ($LASTEXITCODE -ne 0) { Write-Host "Stopped: that package failed. Nothing after it was sent."; exit 1 }
  Start-Sleep -Seconds 6
}
Write-Host ""
Write-Host "Balance after:"
gnokey query "bank/balances/$Address" -remote $Remote
Write-Host "Done. Open https://onyx.testnets.gno.land/r/$Address/rumble"
