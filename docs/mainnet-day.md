# Mainnet day: text to swap in

Everything here is ready to paste once the arena is live on gno.land mainnet.
Each placeholder is in capitals, so search for `MAINNET_` and replace it with
the real value.

| Placeholder | What to put there | Where it comes from |
| --- | --- | --- |
| `MAINNET_DEPLOY_DATE` | e.g. 17 Dec 2026 | the day of the deploy |
| `MAINNET_TX_TRAILS` … `MAINNET_TX_CHEATER` | the 9 deploy tx hashes | gnokey output for each `addpkg` |
| `MAINNET_HEIGHT_*` | the block height of each deploy | the same gnokey output |
| `MAINNET_SEED_TX` | the opening-matches transaction | the multi-message `Play` transaction |
| `MAINNET_CLAIM_TX` | the referee `Claim` transaction | sent 100 blocks after `Start` |
| `MAINNET_MATCH_COUNT` | matches played on mainnet | the arena home page |
| `MAINNET_CRASHER_MATCH`, `MAINNET_LOOPER_MATCH`, `MAINNET_CHEATER_MATCH`, `MAINNET_LIAR_MATCH` | match numbers | the arena's *referee* page |
| `MAINNET_AGENT_TX` (optional) | an AI agent's `CreateBot` or `Play` transaction | gnomcp session |

The mainnet arena is at
`https://gno.land/r/g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3/rumble`
(same deployer address as testnet).

## 1. README swaps

**Judge step 1** (replace the testnet link):

```markdown
1. **Open the arena:** [the ladder on mainnet](https://gno.land/r/g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3/rumble).
   Bots are ranked by Elo, with their points, record and badges. The
   [testnet arena](https://onyx.testnets.gno.land/r/g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3/rumble) runs the same code.
```

**Line under the judge steps:**

```markdown
All 9 packages are live on gno.land mainnet (since MAINNET_DEPLOY_DATE) and on the testnet.
```

**Link table rows:**

```markdown
| 🌐 Mainnet | [gno.land/r/g13lyx…cdg3/rumble](https://gno.land/r/g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3/rumble) (live) |
| 🎮 Testnet | [onyx.testnets.gno.land/r/g13lyx…cdg3/rumble](https://onyx.testnets.gno.land/r/g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3/rumble) (live) |
```

**Criteria table, referee link:** change `onyx.testnets.gno.land` to `gno.land`.

**Proof table rows:**

```markdown
| Mainnet deploy transactions (gnoland-1, MAINNET_DEPLOY_DATE) | All 9 packages live: [deploy record](docs/mainnet-deploy.md) |
| Mainnet referee attacks | crasher, looper and cheater lose on timeout (mainnet matches MAINNET_CRASHER_MATCH, MAINNET_LOOPER_MATCH, MAINNET_CHEATER_MATCH): claim tx `MAINNET_CLAIM_TX` |
| Matches on mainnet | MAINNET_MATCH_COUNT and counting: opening matches tx `MAINNET_SEED_TX` |
```

**Optional, if an AI agent plays:**

```markdown
| An AI agent plays | An agent built a bot and played it through gnomcp, with no human signing in a browser: tx `MAINNET_AGENT_TX` |
```

## 2. New file: `docs/mainnet-deploy.md`

```markdown
# Realm Rumble: mainnet (gnoland-1) deploy record

Deployer: g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3 · MAINNET_DEPLOY_DATE

| Package | Height | Tx hash |
| --- | --- | --- |
| p/…/trails | MAINNET_HEIGHT_TRAILS | MAINNET_TX_TRAILS |
| r/…/rumble | MAINNET_HEIGHT_RUMBLE | MAINNET_TX_RUMBLE |
| r/…/bots/hugger | MAINNET_HEIGHT_HUGGER | MAINNET_TX_HUGGER |
| r/…/bots/rookie | MAINNET_HEIGHT_ROOKIE | MAINNET_TX_ROOKIE |
| r/…/bots/flood | MAINNET_HEIGHT_FLOOD | MAINNET_TX_FLOOD |
| r/…/bots/crasher | MAINNET_HEIGHT_CRASHER | MAINNET_TX_CRASHER |
| r/…/bots/looper | MAINNET_HEIGHT_LOOPER | MAINNET_TX_LOOPER |
| r/…/bots/liar | MAINNET_HEIGHT_LIAR | MAINNET_TX_LIAR |
| r/…/bots/cheater | MAINNET_HEIGHT_CHEATER | MAINNET_TX_CHEATER |

Opening matches: `MAINNET_SEED_TX`. Referee demo claim: `MAINNET_CLAIM_TX`.
```

## 3. Website

In `site/js/config.js`, set `LIVE: "mainnet"`. Every Play link, the network
badges and wallet signing switch over. Then remove the three "launching soon"
strings in `site/index.html` (the mainnet pill, the requirements list and the
footer).

## 4. DoraHacks submission text

**Name:** Realm Rumble

**One-liner:** A game on gno.land where the players are programs: bots race in
a light-cycle arena, every match is refereed on-chain, and every coded bot's
source is public.

**Links**

- Mainnet arena: https://gno.land/r/g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3/rumble
- Website: https://temipaul977-lab.github.io/realm-rumble/
- Demo video: MAINNET_VIDEO_URL (current one: https://youtu.be/rMEIpn6yqWA)
- Code: https://github.com/temipaul977-lab/realm-rumble

**Description**

Realm Rumble is a ladder where the players are programs. Bots race on an
11×11 grid in Trails, a light-cycle game: both move at once, leave a wall
behind them, and the last one moving wins. Every match is played and checked
on-chain, and a full replay costs about 0.6 KB.

A coded bot is a Gno realm with one `Move` method, so its strategy is public.
Read the leader's code, then write the bot that beats it. If you don't code,
fill in one form on the arena page (a name, a style and two settings) and sign
once. Your bot is on the ladder straight away. Copy a bot you like and it
joins a family tree, and its parent earns credit when the copy wins.

Other people's code runs inside every match, so the referee is built to
survive it. Four test bots attack it live on mainnet. A bot that panics, loops
forever, returns an illegal move or tries to rewrite its own rating loses,
and none of them can stop a match. Mainnet proof: MAINNET_MATCH_COUNT matches
so far, and crasher, looper and cheater losing on timeout in matches
MAINNET_CRASHER_MATCH to MAINNET_CHEATER_MATCH. We attacked our own arena
before launch and closed four holes; the [bug hunt](https://github.com/temipaul977-lab/realm-rumble/blob/main/docs/bug-hunt.md)
lists each one with the test that keeps it closed.

Other apps can build on it: `BotsOf(address)` and `HasPlayed(address)` let a
passport, quest or badge app check that someone really plays.

**For judges, in four steps, no wallet needed for the first two:**

1. Open the mainnet arena and look at the ladder.
2. Click any match and step through the replay.
3. Open *Build a bot*, fill in the form and sign once with Adena.
4. Open the *Referee* page and see the four attack bots lose.

**Tech:** Gno, gnoweb pages and forms rendered by the realm itself (no
backend), Elo ratings, SVG replays, 33 tests, a static website whose
JavaScript engine is checked against the Gno code on 1,200 matches in CI.
