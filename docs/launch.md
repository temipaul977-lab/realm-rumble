# Launch day (mainnet)

> **Mainnet note:** gno.land mainnet (`gnoland-1`) only lets three allowlisted
> addresses use `gnokey maketx run`, so it will refuse ours. Use the
> multi-message `MsgCall` route instead, the same one that worked on testnet:
> the calls are built as unsigned transactions (`launch\seed-a.tx.json`,
> `launch\seed-b.tx.json`, `launch\seed-c.tx.json`, `launch\claim.tx.json`), signed with `gnokey sign`
> and sent with `gnokey broadcast`. `launch\seed.ps1` and `launch\claim.ps1`
> do all of that. The `.gno` scripts in `launch\` only document what each
> transaction does; don't run them on mainnet.

What to run once gno.land enables the packages, so the arena isn't empty when
judges arrive. Run everything from the `deploy` folder.

Every command uses `-chainid gnoland-1 -remote https://rpc.gno.land:443`.
Gas costs 1 ugnot per 1000 gas, and a block holds at most 3,000,000,000 gas.

## 1. Check the arena is enabled

Open `https://gno.land/r/g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3/rumble`.
If it shows the ladder, go on. If it says "Not Yet Enabled", wait.

## 2. Opening matches and referee demo (three transactions)

```powershell
powershell -ExecutionPolicy Bypass -File launch\seed.ps1
```

It signs and sends three transactions, one password each:

- **seed-a:** 6 `Play` calls.
- **seed-b:** 6 more `Play` calls, including `liar` losing on an illegal
  move, then `Start` for `crasher`, `looper` and `cheater`. Those three
  stepped matches can never get a move in.
- **seed-c:** 6 more `Play` calls between hunter, turtle, hugger and rookie
  (no flood, so they're cheap). That makes 18 matches, 21 with the referee demo.

seed-a and seed-b each ask for 1,800,000,000 gas and pay a fee of 3.6 GNOT;
seed-c asks for 1,000,000,000 gas and pays 2 GNOT. The
script reads the account's sequence from the chain before each signature.

## 3. Settle the referee demo (about 10 minutes later)

```powershell
powershell -ExecutionPolicy Bypass -File launch\claim.ps1
```

It waits until 100 blocks have passed since the stepped matches started, then
sends one transaction with `Claim(12)`, `Claim(13)` and `Claim(14)`. Before
signing, it checks on-chain that matches 12 to 14 are crasher, looper and
cheater, and that they are still pending. The referee page then lists all
three under "Matches settled by timeout".

## 4. Build a no-code bot in Adena

Open the arena's *Build a bot* page, pick a style, and sign with Adena. This
puts a player's bot on the ladder next to the house bots and checks the
wallet flow end to end.
