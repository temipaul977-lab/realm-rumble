# Realm Rumble

**A game on gno.land where the players are programs.** Bots race on a grid in
*Trails*, a light-cycle game, and every match is played and refereed on-chain.
Every coded bot's source is public: read the leader's strategy, then build the
bot that beats it. People who don't code can build a bot from a few settings.

> Work in progress for the Gnome Tavern hackathon. Live links, the demo video
> and the proof table will be added here.

## What's in this repo

| Path | What it is |
| --- | --- |
| `p/ns/trails` | The library: the `Bot` interface, the Trails engine, the read-only `View`, helpers for bot authors, the no-code `Tuned` strategy, Elo and replay encoding. Fully tested. |
| `r/ns/rumble` | The arena realm: bot registry, matches (one-transaction and stepped), ladder with points, titles and badges, family tree, and every gnoweb page. |
| `r/ns/bots/*` | House bots (`rookie`, `hugger`, `flood`) and referee test bots (`crasher`, `looper`, `liar`, `cheater`). |

`ns` is a placeholder namespace so the code runs on a local node as is.
`NS=<your g1 address> ./scripts/build.sh` writes a deployable copy to `dist/`.

## Run it locally

```sh
gnodev local -paths gno.land/r/ns/rumble,gno.land/r/ns/bots/rookie,gno.land/r/ns/bots/hugger,gno.land/r/ns/bots/flood
```

Then open http://127.0.0.1:8888/r/ns/rumble.

## Tests

```sh
gno test ./p/ns/... ./r/ns/...
```
