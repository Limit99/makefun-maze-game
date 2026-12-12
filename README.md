# The Inkbound Atlas — Maze of the Nine Compasses

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Limit99/makefun-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Limit99/makefun-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Built for the [Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200) bounty on [make.fun](https://make.fun).

You are a young cartographer trapped inside a living atlas. Each of its five
chapters is a maze drawn in ink on parchment — and the cartographer's map in
the right-hand panel **fills with ink as you explore**, so every corridor you
walk is drawn onto the page. Find the brass keys, dodge the ink Wardens who
patrol and give chase, gather ink gems, and escape each chapter through the
golden Compass Portal before the clock runs dry.

## How to play

Open `game/index.html` in a desktop browser — the game is fully offline,
plain static files, no libraries and no network requests.

| Input | Action |
| --- | --- |
| WASD / arrow keys | Walk the maze |
| Click a cell | Ink a dotted route and walk it (BFS pathfinding) |
| Shift | Sprint (drains stamina) |
| Space | Compass pulse — an arrow points to the nearest key or the portal (3 per chapter) |
| C | Leave a chalk cross at a crossroads (shows on your map) |
| P / Esc | Pause |
| M | Mute |
| R | Restart the chapter |

## The five chapters

1. **The First Page** — 15×11, one brass key, one sleepy Warden.
2. **Margins of Salt** — 19×13, tide-blue ink, Wardens in pairs.
3. **The Cartographer's Debt** — 23×15, two keys owed to the atlas.
4. **Rivers That Run Uphill** — 27×17, three Wardens on green banks.
5. **The Ninth Compass** — 31×21, crimson ink, every Warden the atlas can spare.

Every chapter is generated procedurally from a fixed seed (recursive
backtracker with loop removal, so there are always alternate routes), with
fog of war around the player, a remembered-map wash behind you, a countdown
clock, step counter, score (gems, keys, time and map-inked bonuses), three
hearts, and synthesised WebAudio sound — footsteps on paper, brass chimes,
the portal's rising hum — with no audio files at all.

## Source layout

One clear job per file under `game/src/`:

- `config.js` — canvas geometry, chapter definitions, palette
- `random.js` — seeded RNG (deterministic pages)
- `maze.js` — maze generation, BFS pathfinding, line of sight
- `state.js` — game state, chapter setup, fog of war, scoring rules
- `wardens.js` — Warden patrol / chase AI
- `audio.js` — WebAudio synthesis and ambience
- `input.js` — keyboard and mouse intent
- `render.js` — parchment page, ink walls, fog, entities, HUD
- `minimap.js` — the cartographer's map that fills as you go
- `screens.js` — title, chapter intros, pause, victory, defeat
- `shots.js` — deterministic `?shot=cover|start|deep|win` scenes
- `main.js` — game loop, rules wiring, `#debug-state` snapshot

`main.ts` hands the entry in: it copies `game/` and `screenshots/` to the
output directory and writes `dossier.json` with the vendored make.fun
library (`vendor/makefun-game.ts`).

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
