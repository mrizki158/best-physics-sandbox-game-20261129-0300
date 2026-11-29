# Crumbleworks — 8 materials, 12 tools, 3 modes

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/mrizki158/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/mrizki158/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)

A complete 2D physics sandbox game that runs offline in a desktop browser
from static files — no network, no build step, no libraries. Open
`game/index.html` and play with keyboard and mouse.

**Build it, break it, beat it.** A verlet point-mass engine (own code, in
`game/src/physics.js`) simulates joints, beams, ropes, blocks, balls,
balloons, bombs and loose sand — every link with its own breaking strain,
so structures sag, snap and collapse the way they should.

## What is in the box

- **8 materials** — wood, steel, rope, stone, glass, rubber, balloon, bomb,
  sand. Each has its own density, breaking strain and bounce.
- **12 tools** — select, wood beam, steel beam, rope, stone block, glass
  pane, rubber ball, balloon, bomb, sand pour, grab, eraser. Drag to build
  beams between joints; every tool has a keyboard shortcut (1–0, G, E).
- **3 modes** — Free Build (unlimited parts), Bridge Load Test (span the
  gap, then hold a falling anvil for 10 seconds — score = weight × time),
  Demolition (5 bombs only; flatten the tower below the rubble line).
- **Demo structures** — a 5-storey tower, a steel truss bridge, a glass
  house and a stone pyramid, plus a quake button and a stress view: links
  close to snapping glow red before they break.
- **4 screenshots** in `screenshots/`, taken by playing the game in desktop
  Chrome: the cover, a tower mid-collapse, the anvil dropping on a bridge,
  and a free-build scene with a rope swing and a sand pile.

## Play

- Drag with a beam tool to lay beams (they snap to the 20px grid and to
  existing joints). Click to drop blocks, balls, balloons and bombs.
- Hold with Sand Pour to pour sand. Grab any part and pull — pull hard
  enough and you tear it off.
- `Space` pauses. `QUAKE!` shakes the world. `DROP ANVIL` starts the
  bridge load test. Switch modes from the top bar.

## Layout

- `game/index.html` — the page; `game/src/` — one file per job:
  `config.js` (tuning + materials + tools + modes), `rng.js` (seeded RNG),
  `physics.js` (verlet engine), `materials.js` (part + structure factories),
  `tools.js` (pointer tools + toolbar layout), `modes.js` (goals + scoring),
  `render.js` (canvas drawing + HUD), `shots.js` (deterministic screenshot
  scenes), `main.js` (loop + input + boot).
- `main.ts` — the entry program (Node 22): copies `game/` and
  `screenshots/` to `/output` and writes `/output/dossier.json` with
  `buildDossier` from `vendor/makefun-game.ts` (the kit's copy, unchanged).
- `screenshots/` — 3–4 real renders of the game, cover first by name.

## Run it

```sh
# Play locally (any static server):
python3 -m http.server 8080 --directory game
# then open http://localhost:8080 in desktop Chrome.

# Build the hand-in:
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Entry for the make.fun bounty
[Make the best physics sandbox game](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
(`best-physics-sandbox-game-20261129-0300`). MIT licensed.
