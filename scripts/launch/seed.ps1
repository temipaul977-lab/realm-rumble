# seed.ps1 - plays the 18 opening matches and starts the 3 stepped matches
# on gno.land mainnet, as three multi-message MsgCall transactions:
#   seed-a.tx.json: 6 Play calls
#   seed-b.tx.json: 6 Play calls (liar included), then Start for crasher, looper, cheater
#   seed-c.tx.json: 6 more Play calls between the cheaper bots (no flood), 1B gas
# seed-a and seed-b ask for 1.8B gas each, well under the 3B block limit.
# Rick types his password once per transaction, when gnokey asks for it.
# The account sequence is read live from the chain before each signature.
param(
    [string]$Key = "rumble",
    [string]$Address = "g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3",
    [string]$Remote = "https://rpc.gno.land:443",
    [string]$Chain = "gnoland-1",
    [uint64]$AccountNumber = 3265111,
    [string[]]$Only = @()  # e.g. -Only seed-b to resend just the second one
)
$ErrorActionPreference = "Continue"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$gnokey = Join-Path $env:USERPROFILE "go\bin\gnokey.exe"
if (-not (Test-Path $gnokey)) { $gnokey = "gnokey" }
$statusUrl = ($Remote -replace ':443$', '') + "/status"
$Only = @($Only | ForEach-Object { $_ -split "," } | ForEach-Object { $_.Trim() } | Where-Object { $_ })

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

function Send-Tx([string]$name, [string]$what) {
    $unsigned = Join-Path $here "$name.tx.json"
    $signed = Join-Path $here "$name.signed.json"
    if (-not (Test-Path $unsigned)) { Write-Host "$name.tx.json not found next to this script." -ForegroundColor Red; return $false }

    Wait-Rpc
    $acc = Get-Account
    if ($null -eq $acc) { Write-Host "Could not read the account from gno.land. Try again in a few minutes." -ForegroundColor Red; return $false }
    Write-Host "Account number $($acc.Number), sequence $($acc.Sequence), balance $($acc.Coins)"
    if ($acc.Number -ne $AccountNumber) {
        Write-Host "Account number is $($acc.Number), expected $AccountNumber. Stopping: nothing was sent." -ForegroundColor Red
        return $false
    }

    # Work on a copy so the .tx.json stays unsigned and the script can be run again.
    Copy-Item $unsigned $signed -Force
    Write-Host ""
    Write-Host "=== Signing $name ($what) with key '$Key'" -ForegroundColor Cyan
    try { $Host.UI.RawUI.FlushInputBuffer() } catch {}
    & $gnokey sign -tx-path $signed -chainid $Chain -account-number $acc.Number -account-sequence $acc.Sequence $Key
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Signing failed (nothing was sent). If it said 'invalid account password', check the keyboard layout and run this script again." -ForegroundColor Red
        Remove-Item $signed -ErrorAction SilentlyContinue
        return $false
    }

    Wait-Rpc
    Write-Host ""
    Write-Host "=== Broadcasting $name" -ForegroundColor Cyan
    & $gnokey broadcast -remote $Remote $signed
    $code = $LASTEXITCODE

    Write-Host ""
    Write-Host "Checking the account (20 s)..."
    Start-Sleep -Seconds 20
    $after = Get-Account
    Remove-Item $signed -ErrorAction SilentlyContinue
    if ($after) { Write-Host "Sequence now $($after.Sequence) (was $($acc.Sequence)), balance $($after.Coins)" }
    if ($after -and $after.Sequence -gt $acc.Sequence) {
        if ($code -eq 0) { Write-Host "$name landed." -ForegroundColor Green; return $true }
        # The sequence also goes up when a transaction is included but fails.
        Write-Host "$name was included, but broadcast reported an error, so its calls may have failed. Paste the output in the chat before going on." -ForegroundColor Yellow
        return $false
    }
    Write-Host "$name didn't land. Don't run this again yet: paste the output in the chat first." -ForegroundColor Yellow
    return $false
}

$steps = @(
    @{ name = "seed-a"; what = "6 matches" },
    @{ name = "seed-b"; what = "6 matches + 3 stepped matches" },
    @{ name = "seed-c"; what = "6 more matches" }
)
foreach ($s in $steps) {
    if ($Only.Count -gt 0 -and $Only -notcontains $s.name) { Write-Host "Skipping $($s.name)"; continue }
    if (-not (Send-Tx $s.name $s.what)) { Write-Host "Stopped before the next transaction."; exit 1 }
}
Write-Host ""
Write-Host "Done. Run claim.ps1 in about 10 minutes to settle the 3 stepped matches."
