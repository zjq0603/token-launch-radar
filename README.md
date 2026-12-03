# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/zjq0603/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/zjq0603/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar: it reads a sealed DefiLlama snapshot of every protocol at or above $5M TVL and ranks the protocols that record no token yet by the value their launch would carry — TVL × the peer multiple the market already pays their category × momentum × maturity — each with a concrete, costed farm plan. The program writes a ranked board (board.json) and a self-contained web dashboard (no network, no framework) with a sortable, filterable board, a detail view per protocol, the already-trading set shown apart for scale, and the full method with its peer table.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input /input/snapshot.json
```

Node 22.18 or later, standard library only. The run writes `board.json`, `data.js`, `dashboard/`, `screenshots/` and `dossier.json` into the output directory; open `out/dashboard/index.html` in a browser to read the radar.

---

<sub>Entered on [make.fun](https://make.fun/?ref=79mzjzak&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
