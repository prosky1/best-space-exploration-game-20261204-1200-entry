# Vela Drifter — Survey of the Hollow Reach

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/prosky1/best-space-exploration-game-20261204-1200-entry/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/prosky1/best-space-exploration-game-20261204-1200-entry/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original space exploration game for the make.fun "best space exploration game" bounty.

You are the survey ship **SV Vela Drifter**, sent to chart the Hollow Reach — twelve star
systems scattered across a wide, fuel-hungry void. Fly between systems, scan their worlds,
land on them and drive a rover across the surface for samples and relics, and catalogue
enough discoveries to earn **900 survey credits** before your fuel gauge runs dry.

## How to play

- **WASD / arrows** — thrust (space) / drive the rover (surface)
- **F** — scan the nearest planet (stay in range while the scan completes)
- **J** — chart a jump to another system (each jump burns fuel; farther costs more)
- **L** — land on a scanned planet
- **E** — collect a surface site / lift off from the lander
- **U** — shipyard beacon: buy upgrades (bigger tank, long-range scanner, ion thruster, hull plating)
- **Mouse** — click to launch, click a jump destination

Every world you catalogue pays survey credits; surface samples and relics pay more.
Fuel caches hide at some stars and in the regolith. Unstable ground damages the hull.
Surface windows are timed — when the clock runs out, you lift off whether you're done or not.

## Run it

Static files, no build step, no network: serve `game/` with any static HTTP server,
or run `node serve.ts` and open http://localhost:8080 in desktop Chrome.

## Hand in

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with the vendored `vendor/makefun-game.ts`. Locally:
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## License

MIT — see `LICENSE`.
