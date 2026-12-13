# 🌙 Moonlit Tackle

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Ezreal23/moonlit-tackle/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Ezreal23/moonlit-tackle/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

A night-market fishing game. You fish from a lantern-lit dock beside a market
stall: cast into the moonlit lake, watch the shadows gather under your bobber,
hook the bite on the **!**, then fight the fish in without snapping the line —
or letting it slip the hook in the slack. Sell the catch, spend the coins at
the tackle stall, fill the fisher's log, and see what each day was worth.

Twelve species (plus the occasional old boot) live in the lake, from Pond
Minnows to the legendary Starlight Sturgeon and Golden Axolotl. Where you
cast, what bait you thread, how bright your lantern burns and whether it is
raining all change what rises to meet you.

## How to play

Open `game/index.html` in a browser (or run `node serve.ts` and visit
http://localhost:8080). No build step, no network, no assets — everything is
drawn with canvas paths.

| Input | Action |
|---|---|
| `←` `→` or mouse move | Aim the cast |
| Hold `SPACE` (or mouse), release | Charge the power meter, then cast |
| `SPACE` on the **!** | Hook the fish (too early scares it, too late loses it) |
| Hold `SPACE` | Reel in — ease off when the tension bar enters the red, or the line snaps; dawdle and the hook slips out in the slack |
| `S` | Night-market tackle stall (rod, line, bait, lantern) |
| `L` | Fisher's log & species collection |
| `B` | Switch bait |
| `R` | Restart the evening |
| `ESC` | Close shop / log |

A day is 12 casts. At day's end you get the reckoning — fish caught, what the
day was worth, coins in pocket — and tomorrow's weather (calm, windy or rain),
which drifts your casts and changes the bite. Add `?seed=N` to the URL for a
reproducible lake.

## Structure

Static files under `game/`, classic scripts (so `file://` works), one job per
file:

- `game/src/seeded-rng.js` — deterministic randomness (`?seed=N`)
- `game/src/fish-library.js` — the species table and the weighted bite draw
- `game/src/tackle-shop.js` — gear catalogue, prices, purchase rule
- `game/src/day-state.js` — coins, casts, catch log, collection, day worth
- `game/src/cast-and-reel.js` — pure rules: casting, hook window, tension/slack fight
- `game/src/render-lake.js` — every pixel: sky, dock, fisher, fish, HUD, panels
- `game/src/boot-game.js` — input, phases, screenshot scenes (`?shot=cover|fight|catch|shop`)

Tools:

- `node tools/verify-game.mjs` — headless logic tests (determinism, hook
  window, line-snap/slack rules, shop, accounting, a simulated full day)
- `node tools/capture-shots.mjs` — re-render `screenshots/` in headless Chrome
- `MAKEFUN_OUTPUT_DIR=out node main.ts` — copy `game/` + `screenshots/` to
  `out/` and write `out/dossier.json` for the make.fun hand-in

## License

MIT — see `LICENSE`.
