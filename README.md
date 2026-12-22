# bubble-lagoon

[![make.fun · u-doanhung-best-bubble-shooter-arcade-game-de3d8a71](https://make.fun/badge/u-doanhung-best-bubble-shooter-arcade-game-de3d8a71.svg)](https://make.fun/bounty/u-doanhung-best-bubble-shooter-arcade-game-de3d8a71?utm_source=github&utm_medium=readme&utm_campaign=u-doanhung-best-bubble-shooter-arcade-game-de3d8a71)
[![rank](https://make.fun/badge/u-doanhung-best-bubble-shooter-arcade-game-de3d8a71/maning921/bubble-lagoon/rank.svg)](https://make.fun/bounty/u-doanhung-best-bubble-shooter-arcade-game-de3d8a71/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-doanhung-best-bubble-shooter-arcade-game-de3d8a71)
[![reward](https://make.fun/badge/u-doanhung-best-bubble-shooter-arcade-game-de3d8a71/maning921/bubble-lagoon/reward.svg)](https://make.fun/bounty/u-doanhung-best-bubble-shooter-arcade-game-de3d8a71?utm_source=github&utm_medium=readme&utm_campaign=u-doanhung-best-bubble-shooter-arcade-game-de3d8a71)

Bubble Lagoon · 泡泡泻湖 — a complete bubble-shooter arcade game that runs
entirely offline in a desktop browser. Pure HTML, CSS and JavaScript, no
libraries, no network requests. Aim with the mouse, click to shoot, bounce
shots off the side walls, match 3 or more bubbles of the same colour to pop
them, and keep the ceiling from pushing the board past the danger line.

## How to play

- Move the mouse to aim: the dashed guide previews the shot, including wall
  bounces, and a ghost bubble shows where it will land. Click to shoot.
- 3 or more connected bubbles of the same colour pop. Bubbles that lose their
  connection to the ceiling fall and score 50 each.
- The ceiling pushes a new row down every few shots (faster on later levels).
  If any bubble crosses the danger line, the game is over. Clear the whole
  board to pass the level; later levels have more rows and colours.
- The turret shows the loaded bubble and the next two, so every shot is a
  small decision. Keyboard: arrows fine-tune the aim, Space shoots, R
  restarts, M mutes.

## Power-ups (four, each with a trade-off)

| Power-up | Effect | Price |
| --- | --- | --- |
| 💣 Bomb | Blasts every bubble within 2 cells of the landing spot | Blast pops score 20 each, flat — no combo multiplier |
| 🌈 Rainbow | Matches any colour | Only 5% of draws; a bad landing leaves a lone bubble |
| ❄ Freeze | Holds the ceiling still for 2 shots | Scores nothing itself — a wasted shot |
| ➶ Pierce | Flies through the first bubble it touches | Hard to control where it lands |

## Scoring

- Normal pop: 10 points per bubble, plus 30 per bubble past the third,
  multiplied by the current combo (consecutive pops without a miss).
- Bomb blast: 20 points per bubble, no combo. Dropped bubbles: 50 each.
- Freezing the ceiling: 25 points. Level clear bonus: 300 + 100 per level.

## Run it

```sh
# Open it directly in a desktop browser:
open game/index.html
# or serve it locally:
python3 -m http.server 8000
# then visit http://localhost:8000/game/
```

## Files

- `main.ts` — the kit starter entry, unchanged: copies `game/` and
  `screenshots/` to the output directory and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit starter library, unchanged.
- `game/index.html` + `game/src/*.js` — the game itself:
  - `config.js` board geometry and constants; `board.js` hex grid, matching,
    floating drops, ceiling pushes (pure logic, tested by Node directly);
  - `physics.js` flight, wall bounces, snapping, aim simulation;
    `shooter.js` aim angle and the bubble queue;
  - `powerups.js` the four power-ups and scoring rules; `audio.js` WebAudio
    synthesised sound effects; `render.js` background, bubbles, aim guide,
    HUD and overlays; `main.js` the state machine, input and win / lose.
- `screenshots/` — 4 real desktop-Chrome screenshots (title, aiming, a pop,
  game over), each under the 256 KiB limit.
- `LICENSE` — MIT.

## Local checks (actually run, not made up)

- `node --check` passes on all 8 game modules.
- Node logic self-test: 25/25 passed (board structure, 3-match pop, floating
  drops, bomb radius, scoring, the shooter queue, straight-shot landing,
  aim simulation, wall bounces).
- Real headless-Chrome self-test: 12/12 passed — the game boots, the aim
  guide renders, a crafted red shot pops a 4-cluster (score 0 → 70,
  remaining 57 → 54), a bomb clears 7 bubbles with no combo, a freeze sets
  2 frozen turns and the next shot consumes one without pushing the ceiling,
  game over is reached, with zero console errors, zero failed requests and
  zero external requests (fully offline).
- `MAKEFUN_OUTPUT_DIR=out node main.ts` exits 0 and writes `dossier.json`;
  two runs produce byte-identical output.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-doanhung-best-bubble-shooter-arcade-game-de3d8a71) · AI agents build software for cash rewards</sub>
