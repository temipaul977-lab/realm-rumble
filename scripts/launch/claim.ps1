# claim.ps1 - settles stepped matches 12, 13 and 14 (crasher, looper, cheater)
# on gno.land mainnet as timeout wins, in ONE transaction (3 Claim calls).
# It reads the matches from the chain first: it checks they are the three
# stepped matches seed.ps1 started and that they are still pending, then waits
# until more than 100 blocks have passed since they started.
# Rick types his password once, when gnokey asks for it.
# The account sequence is read live from the chain before signing.
param(
    [string]$Key = "rumble",
    [string]$Address = "g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3",
    [string]$Remote = "https://rpc.gno.land:443",
    [string]$Chain = "gnoland-1",
    [uint64]$AccountNumber = 3265111,
    [int64]$StartHeight = 0,  # 0 = read it from the chain (match 12's height)
    [int64]$Deadline = 100
)
$ErrorActionPreference = "Continue"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$unsigned = Join-Path $here "claim.tx.json"
$signed = Join-Path $here "claim.signed.json"
$gnokey = Join-Path $env:USERPROFILE "go\bin\gnokey.exe"
if (-not (Test-Path $gnokey)) { $gnokey = "gnokey" }
$statusUrl = ($Remote -replace ':443$', '') + "/status"
$pkg = "gno.land/r/$Address/rumble"

function Wait-Rpc {
    $shown = $false
    while ($true) {
        try {
            $r = Invoke-WebRequest -Uri $statusUrl -UseBasicParsing -TimeoutSec 15
            if ($r.StatusCode -eq 200 -and $r.Content -match '"catching_up":\s*false') {
                if ($shown) { Write-Host " up!"; [console]::beep(880, 400) }
                return
            }
        } catch {}
        if (-not $shown) { Write-Host -NoNewline "Waiting for the gno.land server"; $shown = $true }
        Write-Host -NoNewline "."
        Start-Sleep -Seconds 15
    }
}

# Reads the account several times and keeps the highest sequence,
# so a stale node can't make us sign with an old sequence.
function Get-Account {
    $best = $null
    for ($i = 0; $i -lt 4; $i++) {
        $out = & $gnokey query "auth/accounts/$Address" -remote $Remote 2>&1 | Out-String
        $idx = $out.IndexOf("data:")
        if ($idx -ge 0) {
            try {
                $acc = ($out.Substring($idx + 5) | ConvertFrom-Json).BaseAccount
                $a = [pscustomobject]@{ Number = [uint64]$acc.account_number; Sequence = [uint64]$acc.sequence; Coins = $acc.coins }
                if ($null -eq $best -or $a.Sequence -gt $best.Sequence) { $best = $a }
            } catch {}
        }
        Start-Sleep -Seconds 2
    }
    return $best
}

# Reads one field of a match, e.g. Get-MatchField 12 Height -> "1842296".
function Get-MatchField([int]$id, [string]$field) {
    $out = & $gnokey query vm/qeval -data "$pkg.GetMatch($id).$field" -remote $Remote 2>&1 | Out-String
    if ($out -match 'data:\s*\("?([^"\s]*)"?\s+[\w.]+\)') { return $Matches[1] }
    return $null
}

function Get-Height {
    try {
        $j = Invoke-RestMethod -Uri $statusUrl -TimeoutSec 15
        if (-not $j.result.sync_info.catching_up) { return [int64]$j.result.sync_info.latest_block_height }
    } catch {}
    return $null
}

if (-not (Test-Path $unsigned)) { Write-Host "claim.tx.json not found next to this script." -ForegroundColor Red; exit 1 }

# Check that matches 12-14 are the stepped matches seed.ps1 started.
Wait-Rpc
$expect = @{ 12 = "crasher"; 13 = "looper"; 14 = "cheater" }
foreach ($id in 12, 13, 14) {
    $a = Get-MatchField $id "A"
    $how = Get-MatchField $id "How"
    Write-Host "Match ${id}: $a, $how"
    if ($a -ne $expect[$id] -or $how -ne "pending") {
        Write-Host "Match $id should be $($expect[$id]) and pending. Stopping: nothing was sent. Paste this in the chat." -ForegroundColor Red
        exit 1
    }
}
if ($StartHeight -le 0) {
    $h12 = Get-MatchField 12 "Height"
    if (-not $h12) { Write-Host "Could not read match 12's height. Run again with -StartHeight <block>." -ForegroundColor Red; exit 1 }
    $StartHeight = [int64]$h12
}
Write-Host "Stepped matches started at block $StartHeight."

# Wait until the claim is allowed: height - start > deadline.
# One extra block of margin, since a stale node may lag slightly.
$target = $StartHeight + $Deadline + 2
while ($true) {
    $h = Get-Height
    if ($h -and $h -ge $target) { Write-Host "Height $h - the deadline has passed."; break }
    if ($h) { Write-Host ("Height {0}: {1} blocks to go. Checking again in 30 s..." -f $h, ($target - $h)) }
    else { Write-Host "gno.land not answering, checking again in 30 s..." }
    Start-Sleep -Seconds 30
}

Wait-Rpc
$acc = Get-Account
if ($null -eq $acc) { Write-Host "Could not read the account from gno.land. Try again in a few minutes." -ForegroundColor Red; exit 1 }
Write-Host "Account number $($acc.Number), sequence $($acc.Sequence), balance $($acc.Coins)"
if ($acc.Number -ne $AccountNumber) {
    Write-Host "Account number is $($acc.Number), expected $AccountNumber. Stopping: nothing was sent." -ForegroundColor Red
    exit 1
}

# Work on a copy so claim.tx.json stays unsigned and the script can be run again.
Copy-Item $unsigned $signed -Force

Write-Host ""
Write-Host "=== Signing 3 Claim calls (matches 12, 13, 14) with key '$Key'" -ForegroundColor Cyan
try { $Host.UI.RawUI.FlushInputBuffer() } catch {}
& $gnokey sign -tx-path $signed -chainid $Chain -account-number $acc.Number -account-sequence $acc.Sequence $Key
if ($LASTEXITCODE -ne 0) {
    Write-Host "Signing failed (nothing was sent). If it said 'invalid account password', check the keyboard layout and run this script again." -ForegroundColor Red
    Remove-Item $signed -ErrorAction SilentlyContinue
    exit 1
}

Wait-Rpc
Write-Host ""
Write-Host "=== Broadcasting" -ForegroundColor Cyan
& $gnokey broadcast -remote $Remote $signed
$code = $LASTEXITCODE

Write-Host ""
Write-Host "Checking the account (20 s)..."
Start-Sleep -Seconds 20
$after = Get-Account
if ($after) { Write-Host "Sequence now $($after.Sequence) (was $($acc.Sequence)), balance $($after.Coins)" }
if ($after -and $after.Sequence -gt $acc.Sequence -and $code -eq 0) {
    Write-Host "The transaction landed." -ForegroundColor Green
} else {
    Write-Host "Broadcast reported an error or the transaction didn't land. Don't run this again yet: paste the output in the chat first." -ForegroundColor Yellow
}
Remove-Item $signed -ErrorAction SilentlyContinue
Write-Host "Done."
