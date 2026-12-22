// Bubble Lagoon — the shooter: aim angle, the bubble queue, power-up odds.
// The queue shows the loaded bubble plus the next two, so every shot is a
// small decision: shoot now, or waste a shot to cycle to something better.
import { CONFIG } from './config.js';
import { POWERUP_CHANCES } from './powerups.js';

export function createShooter(random = Math.random) {
  const shooter = {
    x: CONFIG.canvasWidth / 2,
    y: CONFIG.shooterY,
    angleDeg: 0, // 0 = straight up; positive = to the right
    queue: [],
    shotsFired: 0,
    random,
  };
  for (let i = 0; i < 3; i++) shooter.queue.push(drawBubble(shooter));
  return shooter;
}

/** Roll one bubble for the queue: mostly a colour, sometimes a power-up. */
export function drawBubble(shooter) {
  const roll = shooter.random();
  let acc = 0;
  for (const [kind, chance] of Object.entries(POWERUP_CHANCES)) {
    acc += chance;
    if (roll < acc) {
      return {
        color: randomColor(shooter.random),
        kind,
      };
    }
  }
  return { color: randomColor(shooter.random), kind: 'normal' };
}

function randomColor(random) {
  const palette = CONFIG.baseColors;
  return palette[Math.floor(random() * palette.length)];
}

/** The bubble loaded in the barrel right now. */
export function currentBubble(shooter) {
  return shooter.queue[0];
}

/** Fire: take the loaded bubble, refill the queue, count the shot. */
export function takeBubble(shooter) {
  const bubble = shooter.queue.shift();
  shooter.queue.push(drawBubble(shooter));
  shooter.shotsFired++;
  return bubble;
}

/** Clamp the aim angle to the legal cone and store it. */
export function setAim(shooter, angleDeg) {
  shooter.angleDeg = Math.max(
    -CONFIG.maxAimDeg,
    Math.min(CONFIG.maxAimDeg, angleDeg),
  );
  return shooter.angleDeg;
}

/** Aim from a pointer position: angle from the shooter to the pointer. */
export function aimAt(shooter, pointerX, pointerY) {
  const dx = pointerX - shooter.x;
  const dy = shooter.y - pointerY; // up is positive here
  if (dy <= 4) return shooter.angleDeg; // never aim down or flat
  const angleDeg = (Math.atan2(dx, dy) * 180) / Math.PI;
  return setAim(shooter, angleDeg);
}
