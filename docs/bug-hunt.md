# Bug hunt: how we attacked our own arena

Realm Rumble runs other people's code inside every match, so we spent as
much time attacking the referee as building the game. This page lists every
hole we found, how we found it, what we changed, and the test that keeps it
closed. It ends with the limits we know about and haven't closed, and with
what we ran into on gno.land itself.

All tests: `gno test ./p/ns/... ./r/ns/...` (trails: 17, rumble: 16).

## Holes we found and closed

### 1. Win on time against a bot that can't crash

**Severity: high.** Anyone could beat any no-code bot, the ladder leader
included.

**How it worked:** start a stepped match (`Start`) in which the no-code bot
had to move first, never call `Step`, wait 100 blocks, then `Claim` a timeout
win. A no-code bot has no code of its own to run, so it could never step
itself out of the trap.

**How we found it:** the pre-submission review on 14 Dec, which reproduced it
in a test before fixing it.

**Fix (commit `d0e24d9`):** the arena now makes every no-code bot's move
itself, in the same transaction that makes the coded bot's move. The bot
waiting to move is always a coded bot, which really can crash. Two no-code
bots can't start a stepped match at all; they meet in `Play`.

**Test:** `TestNoTimeoutForNoCodeBots`.

### 2. Play only the matches you win

**Severity: medium.** A realm could call `Play` for you, compute the map from
the seed inside the same transaction, simulate the match, and abort when its
bot would lose. Only wins would ever land on the ladder.

**Fix (commit `d0e24d9`):** `Play` must be called straight from a wallet
(`cur.Previous().IsUser()`).

**Test:** `TestPlayRecordsMatch`, which calls it from `gno.land/r/eve/picker`
and expects a refusal.

### 3. Start a stepped match in someone else's name

**Severity: medium.** `Start` used to check the transaction signer
(`OriginCaller`). A realm the owner called for any reason could start a
stepped match as them. That is the same hole another hackathon entry,
Who Goes There, is built around.

**Fix (commit `74e4d24`):** `Start` checks the direct caller,
`cur.Previous().Address()`. A coded bot's owner comes from its address
namespace (`gno.land/r/<address>/...`), so the path itself is the proof.

**Tests:** `TestSteppedMatchTimeout`, `TestRegisterOwnerFromAddressNamespace`.

### 4. Copy a test bot onto the ladder

**Severity: low.** `CopyBot` accepted a test bot (crasher, looper, liar,
cheater) as a parent. That put a misbehaving bot's settings, and its family
tree credit, on the ladder.

**Fix (commit `d0e24d9`):** `CopyBot` refuses test bots as parents.

**Test:** `TestCopyBotAndAncestorCredit`.

## Attacks the referee was built for

These are live on the arena's *referee* page, played on-chain by four test
bots.

| Attack | Test bot | Result | Proof |
| --- | --- | --- | --- |
| Panic mid-match | `crasher` | One-transaction match fails, nothing recorded. Loses stepped matches on time. | Testnet match #12 · mainnet: `MAINNET_CRASHER_MATCH` |
| Infinite loop | `looper` | Runs out of gas, same as a panic | Testnet match #13 · mainnet: `MAINNET_LOOPER_MATCH` |
| Illegal move | `liar` | Counted as a crash. It loses. | Testnet opening transaction · mainnet: `MAINNET_LIAR_MATCH` |
| Write the arena's state | `cheater` | Gno refuses: a bot runs as its own realm | Testnet match #14 · mainnet: `MAINNET_CHEATER_MATCH` |

## Limits we know about

- **Seeds are public.** A match's map comes from the block height, the match
  number and the two bot names. A player can't know for sure which block their
  transaction lands in, and every map is mirrored so neither side starts ahead,
  but someone could still predict likely maps a block or two ahead. A
  commit-reveal seed would close this, but it would make every match take two
  transactions.
- **Bots under a registered name.** For a bot realm under a registered name
  rather than an address, the owner is taken from the deploy transaction's
  signer. Only the name's owner can deploy there, so this holds, but it is
  the one place we read `OriginCaller`.
- **`BotsOf` and `HasPlayed` read the whole bot list.** That's fine for
  hundreds of bots. At thousands, a per-owner index would be cheaper.
- **Gas is paid by whoever runs the match.** A slow coded bot makes its own
  matches expensive for everyone who plays it. The referee caps the damage
  with the transaction's gas limit, but it doesn't charge the slow bot.

## What we ran into on gno.land

- **onyx-1 refuses `maketx run` from ordinary accounts.** Our launch scripts
  were `.gno` run scripts. We switched to one unsigned multi-message `MsgCall`
  transaction, signed once with `gnokey sign` and sent with `gnokey
  broadcast`. The route is documented in [launch.md](launch.md).
- **A panic that crosses realms can't be recovered.** That's by design, so the
  referee doesn't try to catch it. It measures progress instead, which is why
  stepped matches and the 100-block deadline exist.
