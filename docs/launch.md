# Launch day

> **Testnet note (14 Dec):** onyx-1 refuses `maketx run` from ordinary
> accounts. What worked there: the same calls (12 `Play`, then 3 `Start`)
> built as one unsigned multi-message `MsgCall` transaction, signed once with
> `gnokey sign` and sent with `gnokey broadcast`; then, after 100 blocks, one
> transaction with `Claim(12)`, `Claim(13)`, `Claim(14)`. Use that route on
> mainnet too unless `maketx run` is allowed there. The `.gno` scripts below
> document what each transaction does.

What to run once gno.land enables the packages, so the arena isn't empty when
judges arrive. Every step is one `gnokey` command and one password. Run them
from the `deploy` folder, where `launch\` sits next to `p\` and `r\`.

On **testnet** use `-chainid onyx-1 -remote https://rpc.onyx.testnets.gno.land:443`.
On **mainnet** use `-chainid gnoland-1 -remote https://rpc.gno.land:443`.

## 1. Check the arena is enabled

Open `https://onyx.testnets.gno.land/r/g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3/rumble`.
If it shows the ladder, go on. If it says "Not Yet Enabled", wait.

## 2. Opening matches (two transactions)

```powershell
gnokey maketx run -gas-fee 3000000ugnot -gas-wanted 2900000000 -broadcast -chainid onyx-1 -remote https://rpc.onyx.testnets.gno.land:443 rumble launch\seed1.gno
gnokey maketx run -gas-fee 3000000ugnot -gas-wanted 2900000000 -broadcast -chainid onyx-1 -remote https://rpc.onyx.testnets.gno.land:443 rumble launch\seed2.gno
```

Twelve matches between the house bots, plus `liar` losing on an illegal move.
Each prints "matches played so far". Cost: up to 3 GNOT each, usually under 1.

## 3. Referee demo (one transaction now, one ten minutes later)

```powershell
gnokey maketx run -gas-fee 1000000ugnot -gas-wanted 100000000 -broadcast -chainid onyx-1 -remote https://rpc.onyx.testnets.gno.land:443 rumble launch\referee.gno
```

This opens stepped matches for `crasher`, `looper` and `cheater`. None of them
can ever make a move. After 100 blocks (about 10 minutes):

```powershell
gnokey maketx run -gas-fee 1000000ugnot -gas-wanted 200000000 -broadcast -chainid onyx-1 -remote https://rpc.onyx.testnets.gno.land:443 rumble launch\claim.gno
```

It prints three "wins (… timed out)" lines and "claimed: 3". If it prints
"claimed: 0", the 100 blocks haven't passed yet: wait and run it again.

The referee page then lists all three under "Matches settled by timeout".

## 4. Build a no-code bot in Adena

Open the arena's *Build a bot* page, pick a style, and sign with Adena. This
puts a player's bot on the ladder next to the house bots and checks the
wallet flow end to end.
