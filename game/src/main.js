// Bubble Lagoon — game orchestration: state machine, input, scoring,
// ceiling pressure, win / lose. The pure rules live in board.js,
// physics.js and powerups.js; this file wires them to the canvas.
import { CONFIG, cellCenter, rowLength } from './config.js';
import {
  createLevel,
  clusterAt,
  floatingCells,
  cellsInRadius,
  removeCells,
  countBubbles,
  lowestBubbleBottom,
  pushCeilingRow,
} from './board.js';
import { createFlyingBubble, stepFlying, simulateAim } from './physics.js';
import {
  createShooter,
  currentBubble,
  takeBubble,
  aimAt,
  setAim,
} from './shooter.js';
import {
  POWERUPS,
  popScore,
  bombScore,
  DROP_SCORE,
  FREEZE_SCORE,
} from './powerups.js';
import { SoundFX } from './audio.js';
import * as render from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const sfx = new SoundFX();

const BEST_KEY = 'bubble-lagoon-best';
let best = 0;
try {
  best = Number(localStorage.getItem(BEST_KEY) || 0) || 0;
} catch {
  best = 0;
}

const game = {
  phase: 'title', // 'title' | 'playing' | 'levelclear' | 'gameover'
  level: 1,
  score: 0,
  combo: 0,
  board: createLevel(1),
  shooter: createShooter(),
  flying: null,
  particles: [],
  texts: [],
  shotsSinceDrop: 0,
  freezeTurns: 0,
  shotsPerDrop: 6,
  aim: null,
  pointer: null,
  overlayButtons: [],
  muted: false,
  startedAt: 0,
};

function saveBest() {
  if (game.score > best) {
    best = game.score;
    try {
      localStorage.setItem(BEST_KEY, String(best));
    } catch {
      // Storage unavailable (private mode, file://): best score is session-only.
    }
  }
}

function announce(msg) {
  statusEl.textContent = msg;
}

// ---------- particles & floating text ----------

function burst(x, y, color, n = 10) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 220;
    game.particles.push({
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - 60,
      life: 0.5 + Math.random() * 0.35,
      maxLife: 0.85,
      size: 3 + Math.random() * 5,
      color,
      gravity: 320,
    });
  }
}

function fallingBubble(x, y, color) {
  game.particles.push({
    x,
    y,
    vx: (Math.random() - 0.5) * 40,
    vy: 30,
    life: 1.1,
    maxLife: 1.1,
    size: CONFIG.bubbleRadius * 0.9,
    color,
    gravity: 500,
    bubble: true,
  });
}

function floatText(x, y, text, color = '#ffffff', size = 20) {
  game.texts.push({ x, y, text, color, size, life: 1, maxLife: 1 });
}

function addScore(points, x, y) {
  game.score += points;
  if (x !== undefined) floatText(x, y, `+${points}`, '#ffd23c', 20);
}

// ---------- level lifecycle ----------

function startLevel(level) {
  game.level = level;
  game.board = createLevel(level);
  game.shooter = createShooter();
  game.flying = null;
  game.particles = [];
  game.texts = [];
  game.combo = 0;
  game.shotsSinceDrop = 0;
  game.freezeTurns = 0;
  game.shotsPerDrop = Math.max(4, 7 - level);
  game.phase = 'playing';
  game.startedAt = performance.now();
  announce(`第 ${level} 关开始，消除所有泡泡过关。`);
}

function startGame() {
  game.score = 0;
  startLevel(1);
}

function levelClear() {
  const bonus = 300 + game.level * 100;
  game.score += bonus;
  saveBest();
  game.phase = 'levelclear';
  sfx.win();
  announce(`第 ${game.level} 关通过！奖励 ${bonus} 分。`);
}

function gameOver(reason) {
  saveBest();
  game.phase = 'gameover';
  sfx.lose();
  announce(`游戏结束：${reason}。得分 ${game.score}。`);
}

// ---------- shooting & resolution ----------

function shoot() {
  if (game.phase !== 'playing' || game.flying) return false;
  const bubble = takeBubble(game.shooter);
  game.flying = createFlyingBubble(
    game.shooter.x,
    game.shooter.y,
    game.shooter.angleDeg,
    bubble,
  );
  sfx.shoot();
  return true;
}

function attachBubble(row, col, bubble) {
  while (game.board.length <= row) {
    const empty = [];
    for (let c = 0; c < rowLength(game.board.length); c++) empty.push(null);
    game.board.push(empty);
  }
  game.board[row][col] = { color: bubble.color, kind: bubble.kind };
}

function resolvePlacement(row, col, placed) {
  const center = cellCenter(row, col);
  sfx.stick();

  if (placed.kind === 'bomb') {
    const blast = cellsInRadius(game.board, row, col, 2);
    removeCells(game.board, blast);
    for (const c of blast) {
      const p = cellCenter(c.row, c.col);
      burst(p.x, p.y, '#ffb13c', 8);
    }
    addScore(bombScore(blast.length), center.x, center.y - 30);
    floatText(center.x, center.y - 56, '炸弹！不计连击', '#ffb13c', 15);
    sfx.bomb();
    game.combo = 0;
  } else if (placed.kind === 'freeze') {
    game.freezeTurns = 2;
    addScore(FREEZE_SCORE, center.x, center.y - 30);
    floatText(center.x, center.y - 56, '❄ 天花板冻结 2 发', '#7fe7ff', 15);
    sfx.freeze();
  } else {
    // Normal or rainbow: find the matching cluster (3+ pops).
    const cluster = clusterAt(game.board, row, col);
    if (cluster.length >= 3) {
      game.combo += 1;
      const points = popScore(cluster.length, game.combo);
      const burstColors = cluster.map((c) => {
        const cell = game.board[c.row][c.col];
        return cell ? CONFIG.colors[cell.color] : '#ffffff';
      });
      removeCells(game.board, cluster);
      cluster.forEach((c, i) => {
        const p = cellCenter(c.row, c.col);
        burst(p.x, p.y, burstColors[i], 9);
      });
      addScore(points, center.x, center.y - 30);
      if (game.combo >= 2) {
        floatText(center.x, center.y - 56, `连击 x${game.combo}!`, '#ffd23c', 22);
      }
      sfx.pop(game.combo);
    } else {
      game.combo = 0;
    }
  }

  // Bubbles that lost their ceiling connection fall and score.
  const floating = floatingCells(game.board);
  if (floating.length > 0) {
    for (const c of floating) {
      const p = cellCenter(c.row, c.col);
      const cell = game.board[c.row][c.col];
      fallingBubble(p.x, p.y, cell ? cell.color : 'blue');
    }
    removeCells(game.board, floating);
    addScore(floating.length * DROP_SCORE, center.x, center.y - 80);
    floatText(center.x, center.y - 104, `掉落 ${floating.length} 颗!`, '#3ddc84', 18);
    sfx.drop();
  }

  // The freeze shot itself does not consume a frozen turn: the 2 frozen
  // turns are the next two shots.
  endTurn(placed.kind === 'freeze');
}

function endTurn(justFroze = false) {
  // Win: the board is empty.
  if (countBubbles(game.board) === 0) {
    levelClear();
    return;
  }
  // Ceiling pressure: one new row every N shots, unless frozen.
  if (justFroze) {
    // This shot placed the freeze; the freeze counter starts now.
  } else if (game.freezeTurns > 0) {
    game.freezeTurns -= 1;
  } else {
    game.shotsSinceDrop += 1;
    if (game.shotsSinceDrop >= game.shotsPerDrop) {
      game.shotsSinceDrop = 0;
      pushCeilingRow(game.board);
      floatText(CONFIG.canvasWidth / 2, 150, '天花板下压！', '#ff8a8a', 22);
    }
  }
  // Lose: a bubble crossed the danger line.
  if (lowestBubbleBottom(game.board) >= CONFIG.dangerY) {
    gameOver('泡泡压过了危险线');
  }
}

// ---------- input ----------

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * CONFIG.canvasWidth,
    y: ((event.clientY - rect.top) / rect.height) * CONFIG.canvasHeight,
  };
}

canvas.addEventListener('pointermove', (event) => {
  const p = canvasPos(event);
  game.pointer = p;
  if (game.phase === 'playing' && !game.flying) {
    aimAt(game.shooter, p.x, p.y);
  }
});

canvas.addEventListener('pointerdown', (event) => {
  sfx.ensure();
  const p = canvasPos(event);
  if (game.phase !== 'playing') {
    const hit = game.overlayButtons.find(
      (b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h,
    );
    if (hit) hit.onClick();
    return;
  }
  aimAt(game.shooter, p.x, p.y);
  shoot();
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft') {
    setAim(game.shooter, game.shooter.angleDeg - 3);
    event.preventDefault();
  } else if (event.key === 'ArrowRight') {
    setAim(game.shooter, game.shooter.angleDeg + 3);
    event.preventDefault();
  } else if (event.key === ' ' || event.key === 'ArrowUp') {
    sfx.ensure();
    if (game.phase === 'playing') shoot();
    else if (game.phase === 'title') startGame();
    else if (game.phase === 'levelclear') startLevel(game.level + 1);
    else if (game.phase === 'gameover') startGame();
    event.preventDefault();
  } else if (event.key === 'r' || event.key === 'R') {
    startGame();
  } else if (event.key === 'm' || event.key === 'M') {
    game.muted = sfx.toggleMute();
  }
});

// ---------- main loop ----------

let lastT = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  const t = now;

  // Flying bubble.
  if (game.flying && game.phase === 'playing') {
    const result = stepFlying(game.board, game.flying, dt);
    if (result.status === 'attached') {
      const bubble = {
        color: game.flying.color,
        kind: game.flying.kind,
      };
      attachBubble(result.row, result.col, bubble);
      game.flying = null;
      resolvePlacement(result.row, result.col, bubble);
    }
  }

  // Particles.
  for (const p of game.particles) {
    p.life -= dt;
    p.vy += (p.gravity || 0) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  for (const t of game.texts) {
    t.life -= dt;
    t.y -= 34 * dt;
  }
  game.texts = game.texts.filter((t) => t.life > 0);

  draw(t);
  requestAnimationFrame(frame);
}

function draw(t) {
  render.drawBackground(ctx, t, CONFIG.canvasWidth, CONFIG.canvasHeight);
  render.drawBoard(ctx, game.board, t);

  // Aim guide (only while a shot is ready).
  if (game.phase === 'playing' && !game.flying) {
    game.aim = simulateAim(
      game.board,
      game.shooter.x,
      game.shooter.y,
      game.shooter.angleDeg,
      currentBubble(game.shooter).kind,
    );
    render.drawAimGuide(ctx, game.aim, game.shooter, game.board);
  }

  if (game.flying) {
    render.drawBubble(ctx, game.flying.x, game.flying.y, game.flying);
  }
  // Falling bubbles are drawn as large particles.
  for (const p of game.particles) {
    if (p.bubble) {
      render.drawBubble(ctx, p.x, p.y, { color: p.color, kind: 'normal' }, 0.9);
    }
  }
  render.drawShooter(ctx, game.shooter);
  render.drawEffects(
    ctx,
    game.particles.filter((p) => !p.bubble),
    game.texts,
  );
  render.drawHud(ctx, {
    score: game.score,
    level: game.level,
    combo: game.combo,
    remaining: countBubbles(game.board),
    freezeTurns: game.freezeTurns,
    shotsUntilDrop: Math.max(
      0,
      game.shotsPerDrop - game.shotsSinceDrop,
    ),
    best,
    muted: game.muted,
  });
  if (game.phase === 'playing') render.drawLegend(ctx);

  game.overlayButtons = [];
  if (game.phase === 'title') {
    const w = CONFIG.canvasWidth;
    const buttons = [
      {
        x: w / 2 - 110,
        y: 640,
        w: 220,
        h: 56,
        label: '▶ 开始游戏',
        primary: true,
        onClick: startGame,
      },
    ];
    game.overlayButtons = buttons;
    render.drawOverlay(
      ctx,
      '泡泡泻湖',
      [
        '鼠标瞄准，点击发射。左右墙壁可以反弹。',
        '3 颗以上同色相连消除，悬空的泡泡会掉落加分。',
        '天花板每几发就下压一排，泡泡过线就输。',
        ...render.powerupLegendLines(),
        '空格发射，← → 微调，R 重开，M 静音。',
      ],
      buttons,
    );
  } else if (game.phase === 'levelclear') {
    const w = CONFIG.canvasWidth;
    const buttons = [
      {
        x: w / 2 - 110,
        y: 640,
        w: 220,
        h: 56,
        label: `下一关 ▶`,
        primary: true,
        onClick: () => startLevel(game.level + 1),
      },
    ];
    game.overlayButtons = buttons;
    render.drawOverlay(
      ctx,
      `第 ${game.level} 关通过！`,
      [`得分 ${game.score}，奖励已计入。`, '下一关泡泡更多，下压更快。'],
      buttons,
      '#3ddc84',
    );
  } else if (game.phase === 'gameover') {
    const w = CONFIG.canvasWidth;
    const buttons = [
      {
        x: w / 2 - 110,
        y: 640,
        w: 220,
        h: 56,
        label: '↻ 再来一局',
        primary: true,
        onClick: startGame,
      },
    ];
    game.overlayButtons = buttons;
    render.drawOverlay(
      ctx,
      '游戏结束',
      [`得分 ${game.score}`, `最高分 ${best}`, '按 R 或点按钮重开。'],
      buttons,
      '#ff5a5f',
    );
  }
}

// ---------- fit the canvas to the window ----------

function fitCanvas() {
  const scale = Math.min(
    window.innerWidth / CONFIG.canvasWidth,
    window.innerHeight / CONFIG.canvasHeight,
  );
  canvas.style.width = `${Math.floor(CONFIG.canvasWidth * scale)}px`;
  canvas.style.height = `${Math.floor(CONFIG.canvasHeight * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// ---------- test hooks (used by the local headless self-test only) ----------

window.__bubbleGame = {
  version: 'bubble-lagoon-1.0',
  get phase() {
    return game.phase;
  },
  get score() {
    return game.score;
  },
  get level() {
    return game.level;
  },
  get combo() {
    return game.combo;
  },
  get remaining() {
    return countBubbles(game.board);
  },
  get freezeTurns() {
    return game.freezeTurns;
  },
  get shotsSinceDrop() {
    return game.shotsSinceDrop;
  },
  get boardRows() {
    return game.board.length;
  },
  /** Colours of the top row (a ceiling push changes this) — test setup only. */
  get topRow() {
    return game.board[0].map((c) => (c ? c.color : null)).join(',');
  },
  start: startGame,
  startLevel,
  /** Aim at angleDeg (from vertical) and fire. Returns false if busy. */
  shoot(angleDeg) {
    setAim(game.shooter, angleDeg);
    return shoot();
  },
  /** Replace the board (rows of {color, kind} | null) — test setup only. */
  setBoard(rows) {
    game.board = rows;
  },
  /** Force the loaded bubble (test setup only). */
  setLoaded(bubble) {
    game.shooter.queue[0] = bubble;
  },
  gameOver,
};

requestAnimationFrame(frame);
