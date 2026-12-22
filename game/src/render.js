// Bubble Lagoon — rendering: layered background, bubbles, aim guide,
// particles, HUD and overlays. Everything is drawn on one canvas; no
// images, no fonts from the network — the system font stack only.
import { CONFIG, cellCenter, rowLength, BOARD_LEFT } from './config.js';
import { POWERUPS } from './powerups.js';

const R = CONFIG.bubbleRadius;

/** Paint one bubble at (x, y): glossy sphere, colour, power-up markings. */
export function drawBubble(ctx, x, y, bubble, scale = 1) {
  const r = R * scale;
  const base = CONFIG.colors[bubble.color] || '#ffffff';
  const grad = ctx.createRadialGradient(
    x - r * 0.35,
    y - r * 0.4,
    r * 0.1,
    x,
    y,
    r,
  );
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.25, base);
  grad.addColorStop(1, shade(base, -0.45));
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.stroke();
  // Gloss highlight.
  ctx.beginPath();
  ctx.ellipse(x - r * 0.34, y - r * 0.42, r * 0.26, r * 0.16, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fill();

  if (bubble.kind === 'bomb') drawBombMark(ctx, x, y, r);
  else if (bubble.kind === 'rainbow') drawRainbowMark(ctx, x, y, r);
  else if (bubble.kind === 'freeze') drawFreezeMark(ctx, x, y, r);
  else if (bubble.kind === 'pierce') drawPierceMark(ctx, x, y, r);
}

function drawBombMark(ctx, x, y, r) {
  ctx.fillStyle = '#1c1f26';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.52, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd23c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.5);
  ctx.quadraticCurveTo(x + r * 0.3, y - r * 0.95, x + r * 0.55, y - r * 0.75);
  ctx.stroke();
  ctx.fillStyle = '#ffdf5e';
  ctx.beginPath();
  ctx.arc(x + r * 0.55, y - r * 0.75, r * 0.14, 0, Math.PI * 2);
  ctx.fill();
}

function drawRainbowMark(ctx, x, y, r) {
  const cols = ['#ff5a5f', '#ffc93c', '#3ddc84', '#4aa8ff', '#b678ff'];
  ctx.lineWidth = r * 0.22;
  cols.forEach((c, i) => {
    ctx.beginPath();
    ctx.strokeStyle = c;
    ctx.arc(x, y, r * (0.78 - i * 0.14), -Math.PI * 0.85, -Math.PI * 0.15);
    ctx.stroke();
  });
}

function drawFreezeMark(ctx, x, y, r) {
  ctx.strokeStyle = '#0b5f7a';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(a) * r * 0.55, y - Math.sin(a) * r * 0.55);
    ctx.lineTo(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55);
    ctx.stroke();
  }
  ctx.fillStyle = '#0b5f7a';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
}

function drawPierceMark(ctx, x, y, r) {
  ctx.strokeStyle = '#3a3f4a';
  ctx.fillStyle = '#3a3f4a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.4, y);
  ctx.lineTo(x + r * 0.35, y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + r * 0.55, y);
  ctx.lineTo(x + r * 0.1, y - r * 0.3);
  ctx.lineTo(x + r * 0.1, y + r * 0.3);
  ctx.closePath();
  ctx.fill();
}

/** Darken (negative) or lighten (positive) a #rrggbb colour. */
function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) =>
    Math.max(0, Math.min(255, Math.round(v + v * amount)));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `rgb(${r},${g},${b})`;
}

/** Layered lagoon background: gradient water, light rays, drifting bubbles. */
export function drawBackground(ctx, t, width, height) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#0b2a4a');
  grad.addColorStop(0.45, '#0e4a5e');
  grad.addColorStop(1, '#082a3a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Sun rays from the top.
  ctx.save();
  ctx.globalAlpha = 0.06;
  ctx.fillStyle = '#bfe9ff';
  for (let i = 0; i < 5; i++) {
    const x0 = 60 + i * 150 + Math.sin(t * 0.0002 + i) * 12;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0 + 90, 0);
    ctx.lineTo(x0 + 190, height);
    ctx.lineTo(x0 + 40, height);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Drifting decorative bubbles (deterministic, seeded by index).
  ctx.save();
  for (let i = 0; i < 14; i++) {
    const seed = i * 137.5;
    const x = (seed * 7.3) % width;
    const speed = 12 + (i % 4) * 6;
    const y = height - ((t * 0.001 * speed + seed) % (height + 80)) + 40;
    const r = 3 + (i % 5) * 2.5;
    ctx.globalAlpha = 0.12 + (i % 3) * 0.05;
    ctx.strokeStyle = '#cfeeff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Sandy floor glow at the bottom.
  const floor = ctx.createLinearGradient(0, height - 90, 0, height);
  floor.addColorStop(0, 'rgba(255,214,130,0)');
  floor.addColorStop(1, 'rgba(255,214,130,0.16)');
  ctx.fillStyle = floor;
  ctx.fillRect(0, height - 90, width, 90);
}

/** The dashed aim guide plus a ghost bubble at the predicted landing cell. */
export function drawAimGuide(ctx, aim, shooter, board) {
  if (!aim || !aim.points || aim.points.length < 2) return;
  ctx.save();
  ctx.setLineDash([7, 9]);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.moveTo(aim.points[0].x, aim.points[0].y);
  for (const p of aim.points.slice(1)) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.setLineDash([]);
  if (aim.landing) {
    const c = cellCenter(aim.landing.row, aim.landing.col);
    ctx.globalAlpha = 0.45;
    drawBubble(ctx, c.x, c.y, shooter.queue[0], 0.92);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(c.x, c.y, R + 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** The turret at the bottom: barrel ring, loaded bubble, next two in line. */
export function drawShooter(ctx, shooter) {
  const { x, y } = shooter;
  ctx.save();
  // Aim barrel.
  ctx.translate(x, y);
  ctx.rotate((shooter.angleDeg * Math.PI) / 180);
  ctx.fillStyle = '#12395e';
  ctx.strokeStyle = '#7fc4e8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-16, -R - 26, 32, 34, 8);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Turret base.
  const base = ctx.createRadialGradient(x - 8, y - 10, 6, x, y, 46);
  base.addColorStop(0, '#2a6ea6');
  base.addColorStop(1, '#0e2f4d');
  ctx.beginPath();
  ctx.arc(x, y, 44, 0, Math.PI * 2);
  ctx.fillStyle = base;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#7fc4e8';
  ctx.stroke();
  drawBubble(ctx, x, y, shooter.queue[0], 1.02);

  // Next two bubbles, queued to the right of the turret.
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.textAlign = 'left';
  ctx.fillText('接下来', x + 62, y - 24);
  shooter.queue.slice(1, 3).forEach((b, i) => {
    drawBubble(ctx, x + 78 + i * 52, y - 2, b, 0.72);
  });
}

/** Top HUD bar: score, level, combo, ceiling pressure, freeze state. */
export function drawHud(ctx, state) {
  const w = CONFIG.canvasWidth;
  ctx.save();
  ctx.fillStyle = 'rgba(4,24,40,0.72)';
  ctx.fillRect(0, 0, w, 64);
  ctx.fillStyle = '#9fd8f0';
  ctx.fillRect(0, 64, w, 2);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText(`分数 ${state.score}`, 16, 26);
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = '#cfeeff';
  ctx.fillText(`第 ${state.level} 关   剩余 ${state.remaining} 颗`, 16, 50);

  ctx.textAlign = 'center';
  if (state.combo >= 2) {
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23c';
    ctx.fillText(`连击 x${state.combo}`, w / 2, 30);
  }
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = state.freezeTurns > 0 ? '#7fe7ff' : '#ffb3b3';
  const pressure =
    state.freezeTurns > 0
      ? `❄ 冰冻中，还剩 ${state.freezeTurns} 发`
      : `天花板 ${state.shotsUntilDrop} 发后下压`;
  ctx.fillText(pressure, w / 2, 52);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText(`最高 ${state.best}`, w - 16, 26);
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = '#cfeeff';
  ctx.fillText(state.muted ? '🔇 已静音 (M)' : '🔊 音效开 (M)', w - 16, 50);
  ctx.restore();
}

/** Danger line the bubbles must never cross, plus the board itself. */
export function drawBoard(ctx, board, t) {
  ctx.save();
  // Danger line.
  ctx.setLineDash([10, 8]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,90,95,0.75)';
  ctx.beginPath();
  ctx.moveTo(20, CONFIG.dangerY);
  ctx.lineTo(CONFIG.canvasWidth - 20, CONFIG.dangerY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,179,179,0.9)';
  ctx.textAlign = 'left';
  ctx.fillText('⚠ 危险线', 24, CONFIG.dangerY - 8);
  ctx.restore();

  for (let row = 0; row < board.length; row++) {
    for (let col = 0; col < rowLength(row); col++) {
      const cell = board[row][col];
      if (!cell) continue;
      const c = cellCenter(row, col);
      const bob = cell.kind === 'freeze' ? Math.sin(t * 0.004 + row + col) * 1.5 : 0;
      drawBubble(ctx, c.x, c.y + bob, cell);
    }
  }
}

/** Particles (pop bursts, falling bubbles) and floating score text. */
export function drawEffects(ctx, particles, texts) {
  for (const p of particles) {
    const life = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = life;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * life + 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const t of texts) {
    const life = Math.max(0, t.life / t.maxLife);
    ctx.globalAlpha = life;
    ctx.font = `800 ${t.size}px system-ui, sans-serif`;
    ctx.fillStyle = t.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 3;
    ctx.strokeText(t.text, t.x, t.y);
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
}

/** Small power-up legend along the bottom edge during play. */
export function drawLegend(ctx) {
  const y = CONFIG.canvasHeight - 14;
  ctx.save();
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(207,238,255,0.85)';
  ctx.fillText(
    '💣 炸弹：炸一片但不吃连击   🌈 彩虹：变任意色   ❄ 冰冻：停压 2 发   ➶ 穿透：穿过一颗泡泡',
    CONFIG.canvasWidth / 2,
    y,
  );
  ctx.restore();
}

/** Full-screen overlay panel (title / level clear / game over). */
export function drawOverlay(ctx, title, lines, buttons, accent = '#ffd23c') {
  const w = CONFIG.canvasWidth;
  const h = CONFIG.canvasHeight;
  ctx.save();
  ctx.fillStyle = 'rgba(3,18,32,0.78)';
  ctx.fillRect(0, 0, w, h);
  const panel = { x: 70, y: 150, w: w - 140, h: h - 300 };
  ctx.fillStyle = 'rgba(10,44,72,0.96)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(panel.x, panel.y, panel.w, panel.h, 18);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.fillText(title, w / 2, panel.y + 74);
  ctx.fillStyle = '#eaf7ff';
  ctx.font = '600 17px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, w / 2, panel.y + 128 + i * 30);
  });

  buttons.forEach((b) => {
    ctx.fillStyle = b.primary ? '#ffd23c' : 'rgba(255,255,255,0.14)';
    ctx.strokeStyle = b.primary ? '#c89b00' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = b.primary ? '#1a2b00' : '#ffffff';
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  });
  ctx.restore();
}

/** Power-up legend block for the title screen. */
export function powerupLegendLines() {
  return Object.values(POWERUPS).map(
    (p) => `${p.name}：${p.tagline}。${p.risk}`,
  );
}
