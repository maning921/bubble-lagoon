# Bubble Lagoon

[![make.fun](https://make.fun/badge/u-doanhung-best-bubble-shooter-arcade-game-de3d8a71.svg)](https://make.fun/bounty/u-doanhung-best-bubble-shooter-arcade-game-de3d8a71)
[![rank](https://make.fun/badge/u-doanhung-best-bubble-shooter-arcade-game-de3d8a71/maning921/bubble-lagoon/rank.svg)](https://make.fun/bounty/u-doanhung-best-bubble-shooter-arcade-game-de3d8a71)
[![reward](https://make.fun/badge/u-doanhung-best-bubble-shooter-arcade-game-de3d8a71/maning921/bubble-lagoon/reward.svg)](https://make.fun/bounty/u-doanhung-best-bubble-shooter-arcade-game-de3d8a71)

**Bubble Lagoon** is an original offline bubble-shooter arcade game that runs
in a desktop browser with no network requests. Aim the shooter at the bottom
of a lagoon, bounce shots off the walls, stick bubbles to the ceiling board,
and pop the lagoon clean before it presses down past the danger line.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server) and press **START**.

- **Aim** — move the mouse. The dotted guide line shows the shot's path,
  including one wall bounce, and a ghost bubble marks the predicted landing cell.
- **Shoot** — click, tap, or press Space. Arrow keys nudge the aim.
- **Match** — a shot sticks to the ceiling or to another bubble. Three or more
  connected bubbles of the same colour pop.
- **Falling bubbles** — bubbles left floating with no path to the ceiling drop
  away for bonus points.
- **Ceiling pressure** — every shot pushes the ceiling down a little; a full
  row drops every 5 shots. Clear the whole board to level up: each new lagoon
  starts with more rows.
- **Lose** — any bubble crossing the red danger line ends the game. The
  game-over screen shows the score, bubbles popped and best combo, with a
  **PLAY AGAIN** button.
- **Sound** — every event is synthesised with WebAudio (shoot, bounce, stick,
  pop, fall, bomb, freeze, level clear, game over). Press **M** to mute.

## Power-ups

Power-up bubbles appear at random as the loaded bubble (about 12% bomb,
about 10% freeze). Spending one is a trade-off: it replaces a colour shot
that could have finished a match.

| Bubble | What it does |
| --- | --- |
| 💣 Bomb bubble | On impact it blasts every bubble within two rings, 10 points each. Best used on a packed cluster. |
| ❄️ Freeze bubble | On impact the ceiling holds still for the next 3 shots instead of pressing down. Best saved for when the board is low. |

## Scoring

| Event | Points |
| --- | --- |
| Pop a matched group | 10 per bubble, times a combo multiplier (x1.00, x1.25, x1.50 … for consecutive popping shots) |
| Floating bubbles that fall | 15 per bubble |
| Bomb blast | 10 per bubble cleared |
| Level clear bonus | 200 + 50 per level |

## Structure

```
game/
  index.html        the page (no external references)
  src/
    config.js       tuning constants and the lagoon palette
    board.js        staggered grid, flood fill, floating detection
    physics.js      flight, wall bounce, snap-to-grid, aim ray
    powerups.js     bomb blast radius and freeze rules
    shooter.js      aim angle, loaded bubble and next-bubble rolls
    audio.js        WebAudio-synthesised sound effects
    render.js       canvas drawing: lagoon, bubbles, HUD, screens
    main.js         state machine, input, shot cycle, scoring
```

## Entry

Built for the make.fun bounty
[Best Bubble-Shooter Arcade Game](https://make.fun/bounty/u-doanhung-best-bubble-shooter-arcade-game-de3d8a71).
`main.ts` copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.
