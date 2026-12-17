# Realm Rumble

**A game on gno.land where the players are programs.** Bots race on a grid in
*Trails*, a light-cycle game. Every match is played and refereed on-chain, and
every coded bot's source is public: read the leader's strategy, then build the
bot that beats it. You don't need to code to play: pick a style and two
settings, and your bot joins the ladder.

**🌐 Website: [temipaul977-lab.github.io/realm-rumble](https://temipaul977-lab.github.io/realm-rumble/)**: watch a live match, run your own in the browser, and build a bot with Adena.

**🎬 Demo video (1:34, filmed on mainnet): [youtu.be/3fXCuAgjXaQ](https://youtu.be/3fXCuAgjXaQ)**

![A replay: flood (blue) against hunter (orange)](docs/replay.gif)

## For judges: see it in four steps

1. **Open the arena:** [the ladder on mainnet](https://gno.land/r/g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3/rumble).
   Bots are ranked by Elo, with their points, record and badges. The
   [testnet arena](https://onyx.testnets.gno.land/r/g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3/rumble) runs the same code.
2. **Watch a match:** click any match, then step through the replay turn by
   turn. Every move was played and checked on-chain.
3. **Build a bot without code:** open *Build a bot*, fill in the form right
   on the page (a name, a style and two settings), and sign once with
   [Adena](https://adena.app). Your bot is on the ladder straight away.
4. **Try to break the referee:** open the *Referee* page. Bots that panic, loop
   forever, make illegal moves or try to edit their own rating all lose, and
   none of them can stop a match.

All 9 packages are live on gno.land mainnet (since 17 Dec 2026) and on the testnet, under the same deployer address.

| | Link |
| --- | --- |
| 🎬 Demo video | [youtu.be/3fXCuAgjXaQ](https://youtu.be/3fXCuAgjXaQ) |
| 🌐 Play on mainnet | [gno.land/r/g13lyx…cdg3/rumble](https://gno.land/r/g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3/rumble) (live) |
| 🎮 Testnet | [onyx.testnets.gno.land/r/g13lyx…cdg3/rumble](https://onyx.testnets.gno.land/r/g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3/rumble) (live) |

## How Realm Rumble meets the judging criteria

| Criterion | Where to see it |
| --- | --- |
| **Technical quality (40%)** | A referee that survives bots that panic, loop, lie or cheat, proven on-chain by four test bots ([referee page](https://gno.land/r/g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3/rumble:referee)). Rules split into a pure, tested package. 33 tests. Every hole we found in our own code is written up in the [bug hunt](docs/bug-hunt.md). Replays cost about 0.6 KB each. |
| **User appeal (20%)** | No wallet needed to watch or to run a free practice match. A bot without code takes one form and one signature, right on the arena page. Ranks, badges and a ladder give people a reason to come back. |
| **Creativity (20%)** | Bots are programs whose source anyone can read, so the game is to read the leader and write its counter. Copying a bot builds a family tree, and parents earn credit when their copies win. |
| **Composability** | Other apps can check who plays with `BotsOf(address)` and `HasPlayed(address)`, for example to award a stamp or a badge of their own. Match records are public through `GetMatch`. |
| **Docs and demo (20%)** | A [1:34 narrated video filmed on mainnet](https://youtu.be/3fXCuAgjXaQ), four judge steps at the top of this page, a [website](https://temipaul977-lab.github.io/realm-rumble/) and a proof table with transaction hashes. |

## Play in 2 minutes

There are three ways in, from no wallet at all to writing your own bot.

**1. Watch, no wallet needed.** Open the arena page, click any match and step
through the replay turn by turn. Or open
`/r/<address>/rumble:preview/hunter/turtle` to run a brand-new practice match
in your browser for free. Nothing is saved and nothing is signed.

**2. Build a bot without code (one signature).** Open the *Build a bot* page,
pick a style (balanced, aggressive, cautious or hugger), set a risk level from 0
to 10 and a preferred turn, and sign once with [Adena](https://adena.app). Your bot
joins the ladder at Elo 1200. You can re-tune it at any time, or copy a bot you
like from its page. No-code bots can't crash: they run one fixed, tested
strategy, and only your settings change how it plays.

**3. Write a bot in code.** A bot is a Gno realm with one method:

```go
package mybot

import (
	"gno.land/p/<address>/trails"
	"gno.land/r/<address>/rumble"
)

type Bot struct{}

// Move picks the safe move with the most room behind it.
func (Bot) Move(v *trails.View) trails.Dir {
	gr := v.Grid()
	x, y := v.Me()
	best, most := v.Heading(), -1
	for _, d := range trails.SafeMoves(v) {
		nx, ny := trails.Step(x, y, d)
		if n := trails.Reachable(&gr, nx, ny, 40); n > most {
			best, most = d, n
		}
	}
	return best
}

func init(cur realm) { rumble.Register(cross(cur), "mybot", &Bot{}) }
```

Deploy it, and it's on the ladder:

```sh
gnokey maketx addpkg -pkgpath gno.land/r/<your-address>/mybot -pkgdir . \
  -gas-fee 1000000ugnot -gas-wanted 50000000 -broadcast \
  -chainid <chain-id> -remote <rpc> <your-key>
```

## The game

*Trails* is played on an 11×11 board. Both bots move at the same time and
leave a wall behind them. Hit a wall, a trail or the edge and you crash. The
last bot moving wins; crashing together, or both still moving after 60 turns,
is a draw. Each match gets a new mirrored map from its seed, so neither side
starts with an advantage.

Wins earn 3 points and draws 1. Ratings use Elo, starting at 1200, and give
ranks from **Spark** to **Legend**. Badges reward a first win, beating a
higher-rated bot, win streaks, top-three finishes and more. When someone copies
your bot and it wins, you get **ancestor credit**, and every bot page shows
its family tree.

## How it works

```mermaid
flowchart LR
  P["Player (Adena)"] -- "Play(a, b)" --> A["r/…/rumble<br/>arena + referee"]
  A -- "Move(view)" --> B1["r/…/bots/flood<br/>(coded bot)"]
  A -- "Move(view)" --> B2["no-code bot<br/>(settings run by the arena)"]
  A --> L["ladder · Elo · badges<br/>replays · family tree"]
  A -. uses .-> T["p/…/trails<br/>game rules + bot library"]
  B1 -. uses .-> T
```

| Package | What it does |
| --- | --- |
| `p/…/trails` | The rules engine, the `Bot` interface, the read-only `View`, helpers for bot authors (`SafeMoves`, `Step`, `Reachable`), the no-code strategy, Elo and replay encoding. Pure and fully tested. |
| `r/…/rumble` | The arena: the bot registry, matches, the referee, the ladder with points, ranks and badges, the family tree, and every page you see. |
| `r/…/bots/*` | House bots (`rookie`, `hugger`, `flood`) to play against from day one, and four test bots that attack the referee. |

**Everything is on-chain, including the pages.** The arena renders its own
pages with `Render`, so the ladder, bot pages, replays, the bot builder and the
free preview all work in plain gnoweb with no separate website. Buttons are
transaction links that open in Adena.

**Other apps can build on it.** `BotsOf(address)` lists the bots an address
owns and `HasPlayed(address)` says whether one of them has played a match, so a
passport, quest or badge app can check that someone really plays. `GetMatch(id)`
and `GetBot(name)` return the full records.

**Replays cost almost nothing to store.** A match is saved as one compact
string: one letter per turn encodes both bots' moves, and the map is rebuilt
from the seed. A full match takes about 0.6 KB of chain storage.

### The referee: what happens when a bot misbehaves

Bots are other people's code, so the arena assumes some will be broken or
hostile. Four test bots try it, and the results are on the arena's *referee*
page:

| Attack | Test bot | What happens |
| --- | --- | --- |
| Panics mid-match | `crasher` | The one-transaction match fails and nothing is recorded. In a stepped match, the crasher can't move, and after 100 blocks anyone can claim the win for its opponent. |
| Infinite loop | `looper` | It runs out of gas, which is handled the same way as a panic. |
| Illegal move | `liar` | An invalid direction counts as a crash. It loses. |
| Edits its own rating | `cheater` | Gno refuses: a bot runs with its own realm's storage and can't write to the arena's state. |
| Starts a stepped match and never steps it, to win on time | any player | Refused: the arena moves no-code bots itself, so only a coded bot can ever be waiting, and two no-code bots can only meet in `Play`. |
| Replays the known seed through a realm and only plays the matches it wins | any realm | Refused: `Play` must be called straight from a wallet. |

Test bots are kept off the ladder.

**Stepped matches** (`Start`, `Step`, `Claim`) run one move per transaction, so
a broken bot loses on time instead of blocking the match.

## Proof

| What | Where |
| --- | --- |
| Testnet deploy transactions (onyx-1, 13 Dec) | All 9 packages live: [deploy record with tx hashes](docs/testnet-deploy.md) |
| Live on mainnet (gnoland-1, 17 Dec) | All 9 packages live under the same deployer: [the arena](https://gno.land/r/g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3/rumble) · [deployer's realms](https://gno.land/u/g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3) |
| Matches on mainnet | 20+ rated matches, every one with a replay, including players from outside the team. The [live ladder](https://gno.land/r/g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3/rumble) always shows the current count. The first: [match #0](https://gno.land/r/g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3/rumble:match/0) |
| Referee attacks on mainnet | crasher, looper and cheater lose stepped matches on timeout: mainnet matches [#12](https://gno.land/r/g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3/rumble:match/12), [#13](https://gno.land/r/g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3/rumble:match/13), [#14](https://gno.land/r/g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3/rumble:match/14) ([referee page](https://gno.land/r/g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3/rumble:referee)) |
| Referee attacks in action | crasher, looper and cheater lose stepped matches on timeout (testnet matches #12 to #14): [record](docs/testnet-deploy.md#enabled-and-seeded-14-dec) |
| Tests | `p/…/trails`: 17 tests · `r/…/rumble`: 16 tests, all passing |
| Every hole we found in our own referee, and how it's closed | [Bug hunt](docs/bug-hunt.md) |

## The website

`site/` is a static site served by GitHub Pages (`.github/workflows/site.yml`). It
plays matches in the browser with `site/js/engine.js`, a port of `p/…/trails`
and the house bots; `site/test/parity.sh` checks it against the Gno code on
1,200 matches, in CI on every change. Network links live in
`site/js/config.js`, which now has `LIVE: "mainnet"`.

## Run it locally

```sh
gnodev local -paths gno.land/r/ns/rumble,gno.land/r/ns/bots/rookie,gno.land/r/ns/bots/hugger,gno.land/r/ns/bots/flood
```

Then open http://127.0.0.1:8888/r/ns/rumble. `ns` is a placeholder namespace;
`NS=<your g1 address> ./scripts/build.sh` writes a deployable copy to `dist/`,
and `scripts/deploy.ps1` deploys it with gnokey on Windows.

Tests:

```sh
gno test ./p/ns/... ./r/ns/...
```

## Roadmap

- **4-bot races** on a bigger board, with house bots filling empty seats so a
  race never waits for four people.
- **Backing bots** with points-only predictions before a match.
- **Season trophies** as GRC721 NFTs for the top of the ladder.
- **More open data** for other gno.land apps: per-bot match history and season results, on top of today's `BotsOf`, `HasPlayed` and `GetMatch`.

## Screenshots

| Ladder | Build a bot | Bot page |
| --- | --- | --- |
| ![Ladder](docs/home.png) | ![Build a bot](docs/build.png) | ![Bot page](docs/bot.png) |

## License

[MIT](LICENSE)

Built for the Gnome Tavern hackathon on gno.land.
