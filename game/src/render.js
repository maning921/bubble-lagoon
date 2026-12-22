// Bubble Lagoon — all canvas drawing: lagoon backdrop, board, shooter,
// aim guide, particles, floating scores, HUD and the title / game-over screens.
import { GAME, COLORS, CEILING_Y } from './config.js';
import { cellCenter } from './board.js';

export const UI = {
  startButton: { x: 370, y: 428, w: 220, h: 56 },
  restartButton: { x: 370, y: 448, w: 220, h: 56 },
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bubbleGradient(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, color.light);
  g.addColorStop(0.45, color.base);
  g.addColorStop(1, color.dark);
  return g;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.floaters = [];
    this.rings = [];
    this.bgBubbles = [];
    for (let i = 0; i < 26; i++) {
      this.bgBubbles.push({
        x: Math.random() * GAME.width,
        y: Math.random() * GAME.height,
        r: 3 + Math.random() * 14,
        speed: 6 + Math.random() * 14,
        wobble: Math.random() * Math.PI * 2,
      });
    }
  }

  spawnPop(x, y, color) {
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 160;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        color: color.base,
        size: 2 + Math.random() * 4,
      });
    }
    this.rings.push({ x, y, r: 4, life: 0.3, maxLife: 0.3, color: color.light });
  }

  spawnFall(x, y, color) {
    for (let i = 0; i < 6; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 16,
        y: y + (Math.random() - 0.5) * 16,
        vx: (Math.random() - 0.5) * 60,
        vy: 40 + Math.random() * 60,
        life: 0.5,
        maxLife: 0.5,
        color: color.base,
        size: 2 + Math.random() * 3,
      });
    }
  }

  addFloater(x, y, text, color = '#ffffff') {
    this.floaters.push({ x, y, text, life: 1.0, maxLife: 1.0, color });
  }

  update(dt) {
    for (const b of this.bgBubbles) {
      b.y -= b.speed * dt;
      b.wobble += dt * 1.5;
      b.x += Math.sin(b.wobble) * 8 * dt;
      if (b.y < -20) {
        b.y = GAME.height + 20;
        b.x = Math.random() * GAME.width;
      }
    }
    this.particles = this.particles.filter((p) => (p.life -= dt) > 0);
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 220 * dt;
    }
    this.floaters = this.floaters.filter((f) => (f.life -= dt) > 0);
    for (const f of this.floaters) f.y -= 34 * dt;
    this.rings = this.rings.filter((r) => (r.life -= dt) > 0);
    for (const r of this.rings) r.r += 160 * dt;
  }

  draw(s) {
    const ctx = this.ctx;
    this._background(ctx);
    if (s.screen === 'title') {
      this._titleScreen(ctx, s);
      return;
    }
    this._ceiling(ctx, s);
    this._dangerLine(ctx);
    this._board(ctx, s);
    if (s.projectile) this._bubble(ctx, s.projectile.x, s.projectile.y, s.projectile.bubble);
    if (s.screen === 'playing' && !s.projectile && s.aimActive) this._aimGuide(ctx, s);
    this._shooter(ctx, s);
    this._particles(ctx);
    this._hud(ctx, s);
    if (s.screen === 'levelclear') this._levelClearBanner(ctx, s);
    if (s.screen === 'gameover') this._gameOverScreen(ctx, s);
  }

  _background(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, GAME.height);
    g.addColorStop(0, '#0b3d4a');
    g.addColorStop(0.55, '#0e5a63');
    g.addColorStop(1, '#0a2e3d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, GAME.width, GAME.height);

    // Sun rays through the water.
    ctx.save();
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = '#bfefff';
    for (let i = 0; i < 5; i++) {
      const x = 120 + i * 180;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 90, 0);
      ctx.lineTo(x + 30, GAME.height);
      ctx.lineTo(x - 60, GAME.height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Ambient drifting bubbles.
    for (const b of this.bgBubbles) {
      ctx.globalAlpha = 0.16;
      ctx.strokeStyle = '#cfeef5';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.35, b.r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Sandy lagoon floor.
    const sand = ctx.createLinearGradient(0, GAME.height - 26, 0, GAME.height);
    sand.addColorStop(0, '#c9a86a');
    sand.addColorStop(1, '#8a6d3b');
    ctx.fillStyle = sand;
    ctx.fillRect(0, GAME.height - 26, GAME.width, 26);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let i = 0; i < 40; i++) {
      const x = (i * 97) % GAME.width;
      ctx.beginPath();
      ctx.ellipse(x, GAME.height - 12 + ((i * 53) % 14), 8 + ((i * 31) % 10), 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Coral silhouettes at the sides.
    ctx.fillStyle = 'rgba(255,107,107,0.35)';
    this._coral(ctx, 30, GAME.height - 26, 1);
    this._coral(ctx, GAME.width - 30, GAME.height - 26, -1);
    ctx.fillStyle = 'rgba(46,196,182,0.4)';
    this._coral(ctx, 78, GAME.height - 26, 1);
    this._coral(ctx, GAME.width - 78, GAME.height - 26, -1);
  }

  _coral(ctx, x, baseY, dir) {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(dir, 1);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-14, -30, -6, -52);
    ctx.quadraticCurveTo(2, -30, 10, -44);
    ctx.quadraticCurveTo(16, -22, 8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _ceiling(ctx, s) {
    const y = CEILING_Y + s.dropPx - 12;
    ctx.fillStyle = '#123f4d';
    ctx.fillRect(GAME.wallLeft - 6, y, GAME.wallRight - GAME.wallLeft + 12, 12);
    ctx.fillStyle = '#2ec4b6';
    ctx.fillRect(GAME.wallLeft - 6, y + 9, GAME.wallRight - GAME.wallLeft + 12, 3);
    // Side walls.
    ctx.fillStyle = 'rgba(18,63,77,0.9)';
    ctx.fillRect(GAME.wallLeft - 6, CEILING_Y + s.dropPx, 6, GAME.dangerY - CEILING_Y);
    ctx.fillRect(GAME.wallRight, CEILING_Y + s.dropPx, 6, GAME.dangerY - CEILING_Y);
  }

  _dangerLine(ctx) {
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = 'rgba(255,107,107,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(GAME.wallLeft, GAME.dangerY);
    ctx.lineTo(GAME.wallRight, GAME.dangerY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,107,107,0.9)';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('DANGER LINE', GAME.wallLeft + 4, GAME.dangerY - 6);
    ctx.restore();
  }

  _board(ctx, s) {
    for (let r = 0; r < s.board.length; r++) {
      for (let c = 0; c < GAME.cols; c++) {
        const cell = s.board[r][c];
        if (!cell) continue;
        const { x, y } = cellCenter(r, c, s.dropPx);
        this._bubble(ctx, x, y, cell);
      }
    }
  }

  _bubble(ctx, x, y, cell) {
    const r = GAME.bubbleRadius;
    if (cell.kind === 'bomb') {
      ctx.fillStyle = bubbleGradient(ctx, x, y, r, { base: '#3a3f4b', light: '#8a93a6', dark: '#14161c' });
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd93d';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✹', x, y + 1);
      ctx.strokeStyle = '#ffd93d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + r * 0.5, y - r * 0.7);
      ctx.quadraticCurveTo(x + r * 0.9, y - r * 1.1, x + r * 0.7, y - r * 1.3);
      ctx.stroke();
      ctx.fillStyle = '#ff9f1c';
      ctx.beginPath();
      ctx.arc(x + r * 0.7, y - r * 1.3, 3, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (cell.kind === 'freeze') {
      ctx.fillStyle = bubbleGradient(ctx, x, y, r, { base: '#7dd3fc', light: '#e0f2fe', dark: '#0369a1' });
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(x - Math.cos(a) * r * 0.55, y - Math.sin(a) * r * 0.55);
        ctx.lineTo(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55);
        ctx.stroke();
      }
      this._specular(ctx, x, y, r);
      return;
    }
    const color = COLORS[cell.color];
    ctx.fillStyle = bubbleGradient(ctx, x, y, r, color);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    this._specular(ctx, x, y, r);
  }

  _specular(ctx, x, y, r) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.35, y - r * 0.42, r * 0.28, r * 0.16, -0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  _aimGuide(ctx, s) {
    const ray = s.aimRay;
    if (!ray || ray.points.length < 2) return;
    ctx.save();
    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ray.points[0].x, ray.points[0].y);
    for (let i = 1; i < ray.points.length; i++) ctx.lineTo(ray.points[i].x, ray.points[i].y);
    ctx.stroke();
    ctx.setLineDash([]);
    if (ray.landing) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ray.landing.x, ray.landing.y, GAME.bubbleRadius + 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.35;
      this._bubble(ctx, ray.landing.x, ray.landing.y, s.shooter.current);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  _shooter(ctx, s) {
    const sh = s.shooter;
    // Base.
    ctx.fillStyle = '#123f4d';
    ctx.beginPath();
    ctx.arc(sh.x, sh.y, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2ec4b6';
    ctx.beginPath();
    ctx.arc(sh.x, sh.y, 30, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#2ec4b6';
    ctx.stroke();
    // Barrel, rotated to the aim angle.
    ctx.save();
    ctx.translate(sh.x, sh.y);
    ctx.rotate(sh.angle);
    ctx.fillStyle = '#0f7a6e';
    roundRect(ctx, -9, -46, 18, 34, 6);
    ctx.fill();
    ctx.restore();
    // Loaded bubble.
    this._bubble(ctx, sh.x, sh.y, sh.current);
    // Next bubble preview.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('NEXT', sh.x + 44, sh.y - 4);
    this._bubble(ctx, sh.x + 102, sh.y - 4, sh.next);
  }

  _particles(ctx) {
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const r of this.rings) {
      ctx.globalAlpha = Math.max(0, r.life / r.maxLife);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const f of this.floaters) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = f.color;
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  _hud(ctx, s) {
    ctx.fillStyle = 'rgba(6,32,42,0.55)';
    ctx.fillRect(0, 0, GAME.width, 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`SCORE  ${s.score}`, 16, 21);
    ctx.fillText(`LEVEL  ${s.level}`, 190, 21);
    if (s.combo > 1) {
      ctx.fillStyle = '#ffd93d';
      ctx.fillText(`COMBO x${s.combo}`, 300, 21);
    }
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    const dropText = s.freezeTurns > 0
      ? `FROZEN  ${s.freezeTurns} shots`
      : `CEILING DROPS IN  ${s.shotsToDrop} shot${s.shotsToDrop === 1 ? '' : 's'}`;
    ctx.fillText(dropText, GAME.width - 16, 21);
    ctx.textAlign = 'left';
  }

  _titleScreen(ctx, s) {
    // A sample board behind the title so the first screenshot reads as a game.
    const demo = s.titleBoard;
    if (demo) {
      for (let r = 0; r < demo.length; r++) {
        for (let c = 0; c < GAME.cols; c++) {
          const cell = demo[r][c];
          if (!cell) continue;
          const { x, y } = cellCenter(r, c, 0);
          ctx.globalAlpha = 0.9;
          this._bubble(ctx, x, y + 96, cell);
        }
      }
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = 'rgba(6,32,42,0.45)';
    ctx.fillRect(0, 0, GAME.width, GAME.height);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('BUBBLE LAGOON', GAME.width / 2, 168);
    ctx.fillStyle = '#8de8de';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('Aim. Bounce. Pop the lagoon clean.', GAME.width / 2, 214);

    ctx.fillStyle = '#e8f6f8';
    ctx.font = '16px sans-serif';
    const lines = [
      'Move the mouse to aim — the dotted line shows one wall bounce.',
      'Click to shoot. Match 3 or more of a colour to pop them.',
      'Floating bubbles fall for bonus points. Clear the board to level up.',
      'Bomb bubbles blast a whole ring. Freeze bubbles hold the ceiling still.',
      'Do not let the bubbles cross the danger line.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, GAME.width / 2, 268 + i * 26));

    const b = UI.startButton;
    ctx.fillStyle = '#ffd93d';
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    ctx.fillStyle = '#3d2b00';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('START', GAME.width / 2, b.y + b.h / 2 + 1);

    ctx.fillStyle = '#ffffff';
    ctx.font = '15px sans-serif';
    ctx.fillText(`Best score: ${s.best}`, GAME.width / 2, b.y + b.h + 30);
    ctx.fillText('Arrow keys aim, Space shoots. M mutes the sound.', GAME.width / 2, b.y + b.h + 54);
  }

  _levelClearBanner(ctx, s) {
    ctx.fillStyle = 'rgba(6,32,42,0.55)';
    ctx.fillRect(0, 0, GAME.width, GAME.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd93d';
    ctx.font = 'bold 52px sans-serif';
    ctx.fillText('LEVEL CLEAR!', GAME.width / 2, 260);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(`Bonus +${s.levelBonus}  —  next lagoon, more bubbles`, GAME.width / 2, 320);
  }

  _gameOverScreen(ctx, s) {
    ctx.fillStyle = 'rgba(4,20,28,0.72)';
    ctx.fillRect(0, 0, GAME.width, GAME.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ff6b6b';
    ctx.font = 'bold 56px sans-serif';
    ctx.fillText('GAME OVER', GAME.width / 2, 168);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px sans-serif';
    ctx.fillText('The bubbles crossed the danger line.', GAME.width / 2, 214);

    const st = s.stats;
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(`SCORE   ${s.score}`, GAME.width / 2, 268);
    ctx.font = '19px sans-serif';
    ctx.fillStyle = '#e8f6f8';
    ctx.fillText(`Bubbles popped: ${st.popped}`, GAME.width / 2, 306);
    ctx.fillText(`Best combo: x${st.maxCombo}`, GAME.width / 2, 334);
    ctx.fillText(`Level reached: ${s.level}`, GAME.width / 2, 362);
    ctx.fillText(`Best score: ${s.best}`, GAME.width / 2, 390);

    const b = UI.restartButton;
    ctx.fillStyle = '#ffd93d';
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    ctx.fillStyle = '#3d2b00';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('PLAY AGAIN', GAME.width / 2, b.y + b.h / 2 + 1);
  }
}
