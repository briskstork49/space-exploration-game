[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/briskstork49/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/briskstork49/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

# 星渊远航 · Starlight Expedition

A complete, original space exploration game that plays offline in a desktop browser from static files. One 180-second expedition across a procedurally generated star system: fly a ship with real thrust-and-drift physics, scan unknown worlds, land to harvest ore and data, upgrade the ship, and unlock farther rings of the star chart before the fuel — or the clock — runs out.

## How to play

Serve `game/` with any static server and open `game/index.html` in desktop Chrome. No network requests, no build step.

| Key | Action |
| --- | --- |
| ↑ / W | Main thruster (burns fuel — drift is free) |
| ← → / A D | Turn the ship |
| E | Scan the nearest unscanned planet in range |
| L | Land on a scanned planet when close and slow, then harvest |
| 1 / 2 / 3 | Upgrade cargo hold / engine / scanner (costs ore and data) |
| P | Pause |
| M | Mute |

## The game

- **Nine worlds, nine kinds** — rocky, gas giant, ice, lava, relic, ocean, desert, crystal and anomaly worlds, each with its own resources, hazard and look.
- **Fuel is the route**: thrust burns fuel, and only gas giants and ice worlds can refuel you. Plan the route or drift.
- **Scan, then land**: scanning reveals a world's yield and danger; landing harvests it, but hazardous worlds keep some of the yield.
- **The star chart opens up**: the middle ring unlocks after 2 discoveries, the outer ring after 5 — going further pays.
- **Full loop**: title screen → play → pause → debrief with a score breakdown (ore, data, discoveries, upgrades, fuel left). Best score is kept in the browser.
- **Feel**: inertial drift, engine-flame and harvest particles, a scan sweep that answers, and fully synthesised WebAudio sound (thruster, scan, harvest, upgrade, warning) — no audio files.

## Screenshots

- `screenshots/1-start.jpg` — title screen over the live star system (the cover)
- `screenshots/2-play.jpg` — mid-expedition: scanning a relic world, HUD, log and star chart
- `screenshots/3-end.jpg` — the debrief with the score breakdown

All three are real renders of the game's own code, taken deterministically with `?shot=start|play|end&seed=1`.

## Layout

- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — the kit's library, unchanged
- `game/index.html` — the page; `game/src/` holds the game, one job per file: `config` (tuning), `random` (seeded RNG), `world` (system, rules, scoring), `ship` (thrust/drift physics), `render` (canvas, HUD, screens), `input` (keyboard/mouse), `audio` (synthesised SFX), `ui` (text helpers), `shots` (deterministic screenshot scenes), `main` (boot and loop)
- `screenshots/` — the three screenshots above
- `LICENSE` — MIT

## License

MIT — see `LICENSE`.
