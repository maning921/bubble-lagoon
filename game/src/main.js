// Bubble Lagoon — game orchestration: state machine, input, the shot cycle,
// ceiling pressure, scoring, level flow and the test hooks the browser checks use.
import { GAME, COLORS, popPoints } from './config.js';
import {
  createBoard, randomTopRow, cellCenter, floodGroup, floatingCells,
  removeCells, boardIsEmpty, colorsPresent, lowestBubbleBottom,
} from './board.js';
import { stepProjectile, aimRay } from './physics.js';
import { resolvePowerup } from './powerups.js';
import { Shooter } from './shooter.js';
import { SoundFX } from './audio.js';
import { Renderer, UI } from './render.js';

const BEST_KEY = 'bubble-lagoon-best';

function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY) || 0) || 0;
  } catch (e) {
    return 0;
  }
}

function saveBest(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch (e) {
    // Private mode or file://: best score simply does not persist.
  }
}

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.sound = new SoundFX();
    this.shooter = new Shooter();
    this.screen = 'title';
    this.best = loadBest();
    this.titleBoard = createBoard(4);
    this.board = [];
    this.dropPx = 0;
    this.shotsSinceDrop = 0;
    this.freezeTurns = 0;
    this.projectile = null;
    this.aimActive = false;
    this.aimRay = null;
    this.score = 0;
    this.level = 1;
    this.levelBonus = 0;
    this.combo = 0;
    this.stats = { popped: 0, maxCombo: 0, shots: 0 };
    this.levelClearAt = 0;
    this._last = 0;
    this._bindInput();
    requestAnimationFrame((t) => this._loop(t));
  }

  // ---------------------------------------------------------- flow

  startGame() {
    this.board = createBoard(GAME.startRows);
    this.dropPx = 0;
    this.shotsSinceDrop = 0;
    this.freezeTurns = 0;
    this.projectile = null;
    this.score = 0;
    this.level = 1;
    this.combo = 0;
    this.stats = { popped: 0, maxCombo: 0, shots: 0 };
    this.shooter.reset(colorsPresent(this.board));
    this.screen = 'playing';
  }

  startLevel(level) {
    const rows = Math.min(GAME.startRows + level - 1, 9);
    this.board = createBoard(rows);
    this.dropPx = 0;
    this.shotsSinceDrop = 0;
    this.shooter.reset(colorsPresent(this.board));
    this.screen = 'playing';
  }

  endGame() {
    this.screen = 'gameover';
    this.projectile = null;
    if (this.score > this.best) {
      this.best = this.score;
      saveBest(this.score);
    }
    this.sound.gameOverSound();
  }

  // ---------------------------------------------------------- input

  _canvasPos(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * GAME.width,
      y: ((event.clientY - rect.top) / rect.height) * GAME.height,
    };
  }

  _inRect(pos, rect) {
    return pos.x >= rect.x && pos.x <= rect.x + rect.w && pos.y >= rect.y && pos.y <= rect.y + rect.h;
  }

  _bindInput() {
    const canvas = this.canvas;
    canvas.addEventListener('pointermove', (event) => {
      if (this.screen !== 'playing') return;
      const pos = this._canvasPos(event);
      this.shooter.aimAt(pos.x, pos.y);
      this.aimActive = true;
    });
    canvas.addEventListener('pointerdown', (event) => {
      this.sound.unlock();
      const pos = this._canvasPos(event);
      if (this.screen === 'title') {
        if (this._inRect(pos, UI.startButton)) {
          this.sound.clickSound();
          this.startGame();
        }
        return;
      }
      if (this.screen === 'gameover') {
        if (this._inRect(pos, UI.restartButton)) {
          this.sound.clickSound();
          this.startGame();
        }
        return;
      }
      if (this.screen === 'playing') {
        this.shooter.aimAt(pos.x, pos.y);
        this.aimActive = true;
        this.shoot();
      }
    });
    window.addEventListener('keydown', (event) => {
      if (this.screen !== 'playing') {
        if (event.code === 'Enter' && (this.screen === 'title' || this.screen === 'gameover')) {
          this.sound.unlock();
          this.startGame();
        }
        return;
      }
      if (event.code === 'ArrowLeft') this.shooter.aimBy(-0.06);
      else if (event.code === 'ArrowRight') this.shooter.aimBy(0.06);
      else if (event.code === 'Space') {
        event.preventDefault();
        this.shoot();
      } else if (event.code === 'KeyM') {
        this.sound.enabled = !this.sound.enabled;
      }
    });
  }

  shoot() {
    if (this.screen !== 'playing' || this.projectile) return;
    this.projectile = this.shooter.fire();
    this.stats.shots++;
    this.sound.shootSound();
  }

  // ---------------------------------------------------------- the shot cycle

  _resolveStick(row, col) {
    const cell = this.projectile.bubble;
    if (row >= this.board.length) this.board.push(new Array(GAME.cols).fill(null));
    this.board[row][col] = { ...cell };
    this.projectile = null;
    this.sound.stickSound();

    const power = resolvePowerup(this.board, row, col, this.dropPx);
    if (power.kind === 'bomb') {
      this._clearCells(power.cells, 'bomb');
      this.sound.bombSound();
      this._afterShot();
      return;
    }
    if (power.kind === 'freeze') {
      this.freezeTurns = power.freezeTurns;
      this.sound.freezeSound();
      const { x, y } = cellCenter(row, col, this.dropPx);
      this.renderer.addFloater(x, y - 24, 'FROZEN!', '#7dd3fc');
      // The landing shot itself must not consume a frozen turn.
      this._afterShot(true);
      return;
    }

    const group = floodGroup(this.board, row, col);
    if (group.length >= 3) {
      this.combo += 1;
      this.stats.maxCombo = Math.max(this.stats.maxCombo, this.combo);
      const points = popPoints(group.length, this.combo);
      this.score += points;
      this.stats.popped += group.length;
      for (const [r, c] of group) {
        const { x, y } = cellCenter(r, c, this.dropPx);
        this.renderer.spawnPop(x, y, COLORS[this.board[r][c].color]);
      }
      const { x, y } = cellCenter(row, col, this.dropPx);
      this.renderer.addFloater(x, y - 24, `+${points}`, '#ffd93d');
      removeCells(this.board, group);
      this.sound.popSound(group.length);
      this._dropFloating();
    } else {
      this.combo = 0;
    }
    this._afterShot();
  }

  _clearCells(cells, cause) {
    let points = 0;
    for (const [r, c] of cells) {
      const cell = this.board[r] && this.board[r][c];
      if (!cell) continue;
      const { x, y } = cellCenter(r, c, this.dropPx);
      if (cell.kind === 'normal') this.renderer.spawnPop(x, y, COLORS[cell.color]);
      else this.renderer.spawnPop(x, y, { base: '#ffd93d', light: '#fff3a6' });
      points += GAME.popScore;
    }
    if (cells.length > 0) {
      this.score += points;
      this.stats.popped += cells.length;
      const { x, y } = cellCenter(cells[0][0], cells[0][1], this.dropPx);
      this.renderer.addFloater(x, y - 24, `+${points}`, '#ffd93d');
    }
    removeCells(this.board, cells);
    this._dropFloating();
  }

  _dropFloating() {
    const floating = floatingCells(this.board);
    if (floating.length === 0) return;
    const points = floating.length * GAME.fallScore;
    this.score += points;
    this.stats.popped += floating.length;
    for (const [r, c] of floating) {
      const { x, y } = cellCenter(r, c, this.dropPx);
      const cell = this.board[r][c];
      if (cell && cell.kind === 'normal') this.renderer.spawnFall(x, y, COLORS[cell.color]);
    }
    const [r0, c0] = floating[0];
    const { x, y } = cellCenter(r0, c0, this.dropPx);
    this.renderer.addFloater(x, y - 24, `+${points}`, '#80ed99');
    removeCells(this.board, floating);
    this.sound.fallSound(floating.length);
  }

  _afterShot(skipFreezeTick = false) {
    // Load the next bubble before the ceiling moves, so colours stay honest.
    this.shooter.load(colorsPresent(this.board));
    if (this.freezeTurns > 0 && !skipFreezeTick) {
      this.freezeTurns -= 1;
    } else if (!skipFreezeTick) {
      this.shotsSinceDrop += 1;
      if (this.shotsSinceDrop >= GAME.shotsPerDropRow) {
        this.shotsSinceDrop = 0;
        this._dropCeiling();
      }
    }
    if (this.screen !== 'playing') return;
    if (boardIsEmpty(this.board)) {
      this.levelBonus = 200 + 50 * this.level;
      this.score += this.levelBonus;
      this.screen = 'levelclear';
      this.levelClearAt = performance.now();
      this.sound.levelClearSound();
      return;
    }
    if (lowestBubbleBottom(this.board, this.dropPx) >= GAME.dangerY) this.endGame();
  }

  _dropCeiling() {
    this.dropPx += GAME.rowHeight;
    if (this.dropPx >= GAME.rowHeight) {
      this.dropPx -= GAME.rowHeight;
      this.board.unshift(randomTopRow());
    }
  }

  get shotsToDrop() {
    return GAME.shotsPerDropRow - this.shotsSinceDrop;
  }

  // ---------------------------------------------------------- loop

  _loop(t) {
    const dt = Math.min(0.05, (t - this._last) / 1000 || 0.016);
    this._last = t;
    this.renderer.update(dt);

    if (this.screen === 'levelclear' && t - this.levelClearAt > 1600) {
      this.level += 1;
      this.startLevel(this.level);
    }

    if (this.screen === 'playing' && this.projectile) {
      const event = stepProjectile(this.projectile, this.board, this.dropPx, dt);
      if (event.type === 'bounce') this.sound.bounceSound();
      else if (event.type === 'stick') this._resolveStick(event.row, event.col);
    }

    if (this.screen === 'playing' && !this.projectile) {
      this.aimRay = aimRay(this.board, { x: this.shooter.x, y: this.shooter.y }, this.shooter.angle, this.dropPx);
    } else {
      this.aimRay = null;
    }

    this.renderer.draw({
      screen: this.screen,
      board: this.board,
      titleBoard: this.titleBoard,
      dropPx: this.dropPx,
      shooter: this.shooter,
      projectile: this.projectile,
      aimActive: this.aimActive,
      aimRay: this.aimRay,
      score: this.score,
      level: this.level,
      levelBonus: this.levelBonus,
      combo: this.combo,
      freezeTurns: this.freezeTurns,
      shotsToDrop: this.shotsToDrop,
      stats: this.stats,
      best: this.best,
    });
    requestAnimationFrame((t2) => this._loop(t2));
  }

  // ---------------------------------------------------------- test hooks

  // The browser checks drive the real game through these; they never bypass
  // the flight, stick, match or ceiling rules.
  _debug() {
    const game = this;
    return {
      state() {
        let count = 0;
        for (const row of game.board) for (const cell of row) if (cell) count++;
        return {
          screen: game.screen,
          score: game.score,
          level: game.level,
          combo: game.combo,
          maxCombo: game.stats.maxCombo,
          popped: game.stats.popped,
          shots: game.stats.shots,
          freezeTurns: game.freezeTurns,
          shotsToDrop: game.shotsToDrop,
          boardRows: game.board.length,
          bubbleCount: count,
          flying: !!game.projectile,
          aimAngle: game.shooter.angle,
          current: game.shooter.current,
          next: game.shooter.next,
        };
      },
      start() {
        game.startGame();
      },
      setNext(bubble) {
        game.shooter.next = bubble;
        game.shooter.current = bubble;
      },
      aimAtCell(row, col) {
        const { x, y } = cellCenter(row, col, game.dropPx);
        game.shooter.aimAt(x, y);
        game.aimActive = true;
      },
      shoot() {
        game.shoot();
      },
      // Two red bubbles waiting low on the board; shoot a red at them to pop.
      rigPop() {
        game.board = createBoard(6).map((row) => row.map(() => null));
        game.board[4][5] = { kind: 'normal', color: 0 };
        game.board[4][6] = { kind: 'normal', color: 0 };
        // Filler bubbles far from the shot lane: the pop must not clear
        // the whole board (that would trigger the level-clear banner
        // instead of showing the pop itself).
        game.board[0][0] = { kind: 'normal', color: 1 };
        game.board[0][1] = { kind: 'normal', color: 2 };
        game.board[0][2] = { kind: 'normal', color: 3 };
        game.board[1][0] = { kind: 'normal', color: 4 };
        game.board[1][1] = { kind: 'normal', color: 5 };
        game.shooter.current = { kind: 'normal', color: 0 };
        game.shooter.next = { kind: 'normal', color: 0 };
        game.dropPx = 0;
      },
      // A packed cluster; a bomb shot into it clears a whole ring.
      rigBomb() {
        game.board = createBoard(6).map((row) => row.map(() => null));
        const palette = [1, 2, 3, 4, 5, 0, 1];
        for (let r = 3; r <= 5; r++) {
          for (let c = 4; c <= 7; c++) {
            game.board[r][c] = { kind: 'normal', color: palette[(r + c) % palette.length] };
          }
        }
        game.shooter.current = { kind: 'bomb' };
        game.shooter.next = { kind: 'bomb' };
        game.dropPx = 0;
      },
      // Fill the board down to the danger line, then run the real check.
      rigGameOver() {
        game.board = createBoard(16);
        game.dropPx = 0;
        if (lowestBubbleBottom(game.board, game.dropPx) >= GAME.dangerY) game.endGame();
      },
    };
  }
}

const canvas = document.getElementById('game');
const game = new Game(canvas);
window.__lagoon = game._debug();
