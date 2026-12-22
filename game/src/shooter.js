// Bubble Lagoon — the shooter: aim angle, the loaded bubble and the next one.
// The loaded bubble is usually a colour still on the board; sometimes it is a
// bomb or a freeze bubble, so the player weighs when to spend it.
import { GAME, COLORS, POWERUP } from './config.js';

function randomColour(present, rng) {
  const pool = present.length > 0 ? present : COLORS.map((_, i) => i);
  return pool[Math.floor(rng() * pool.length)];
}

function rollBubble(present, rng) {
  const roll = rng();
  if (roll < GAME.bombChance) return { kind: POWERUP.bomb };
  if (roll < GAME.bombChance + GAME.freezeChance) return { kind: POWERUP.freeze };
  return { kind: 'normal', color: randomColour(present, rng) };
}

export class Shooter {
  constructor() {
    this.x = GAME.shooterX;
    this.y = GAME.shooterY;
    this.angle = 0; // radians from straight up; negative aims left
    this.current = { kind: 'normal', color: 0 };
    this.next = { kind: 'normal', color: 1 };
    this.hasShot = false;
  }

  load(present, rng = Math.random) {
    this.current = this.next;
    this.next = rollBubble(present, rng);
  }

  reset(present, rng = Math.random) {
    this.current = rollBubble(present, rng);
    this.next = rollBubble(present, rng);
    this.angle = 0;
    this.hasShot = false;
  }

  // Point the barrel at a canvas position (clamped to the allowed cone).
  aimAt(px, py) {
    const dx = px - this.x;
    const dy = py - this.y;
    if (dy >= -8) return; // never aim down or flat
    let angle = Math.atan2(dx, -dy);
    const max = (GAME.maxAimDegrees * Math.PI) / 180;
    this.angle = Math.max(-max, Math.min(max, angle));
  }

  aimBy(deltaRad) {
    const max = (GAME.maxAimDegrees * Math.PI) / 180;
    this.angle = Math.max(-max, Math.min(max, this.angle + deltaRad));
  }

  // The flying bubble this shot becomes.
  fire() {
    const speed = GAME.projectileSpeed;
    const bubble = this.current;
    this.hasShot = true;
    return {
      x: this.x,
      y: this.y - GAME.bubbleRadius - 6,
      vx: Math.sin(this.angle) * speed,
      vy: -Math.cos(this.angle) * speed,
      bubble,
    };
  }
}
