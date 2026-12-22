// Bubble Lagoon — flight physics: the shot bubble, wall bounces, snapping.
// Pure logic (no DOM). The renderer reuses simulateAim() to draw the aim
// preview, so what the player sees is exactly what the shot will do.
import {
  CONFIG,
  WALL_LEFT,
  WALL_RIGHT,
  cellCenter,
  rowLength,
} from './config.js';

/** A bubble in flight. angleDeg is measured from straight up (0 = up). */
export function createFlyingBubble(x, y, angleDeg, bubble) {
  const angle = (angleDeg * Math.PI) / 180;
  return {
    x,
    y,
    vx: Math.sin(angle) * CONFIG.flySpeed,
    vy: -Math.cos(angle) * CONFIG.flySpeed,
    color: bubble.color,
    kind: bubble.kind,
    pierced: false, // a 'pierce' bubble passes through one bubble
    alive: true,
  };
}

/** Find the empty cell nearest a point, preferring cells adjacent to bubbles. */
function nearestEmptyCell(board, x, y) {
  let best = null;
  let bestDist = Infinity;
  // Search the board plus one fresh row below it; clamp columns to the row.
  for (let row = 0; row <= board.length; row++) {
    for (let col = 0; col < rowLength(row); col++) {
      if (row < board.length && board[row][col]) continue;
      const c = cellCenter(row, col);
      const d = (c.x - x) ** 2 + (c.y - y) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = { row, col };
      }
    }
  }
  return best;
}

/**
 * Step one flying bubble forward by dt seconds.
 * Returns { status: 'flying' } while airborne, or
 * { status: 'attached', row, col } once it sticks to the grid.
 * A 'pierce' bubble ignores the first bubble it touches and keeps flying.
 */
export function stepFlying(board, f, dt) {
  f.x += f.vx * dt;
  f.y += f.vy * dt;

  // Side walls: a clean elastic bounce.
  if (f.x < WALL_LEFT) {
    f.x = WALL_LEFT;
    f.vx = Math.abs(f.vx);
  } else if (f.x > WALL_RIGHT) {
    f.x = WALL_RIGHT;
    f.vx = -Math.abs(f.vx);
  }

  // Ceiling: stick to the top row.
  if (f.y - CONFIG.bubbleRadius <= CONFIG.boardTop - CONFIG.rowHeight) {
    const cell = nearestEmptyCell(board, f.x, f.y);
    return { status: 'attached', row: cell.row, col: cell.col };
  }

  // Collision with a board bubble: stick to the nearest empty cell.
  const r = CONFIG.bubbleRadius;
  for (let row = 0; row < board.length; row++) {
    for (let col = 0; col < rowLength(row); col++) {
      const cell = board[row][col];
      if (!cell) continue;
      const c = cellCenter(row, col);
      const dx = f.x - c.x;
      const dy = f.y - c.y;
      if (dx * dx + dy * dy < (r * 1.9) ** 2) {
        if (f.kind === 'pierce' && !f.pierced) {
          // Punch through this one bubble and keep flying.
          f.pierced = true;
          f.x += f.vx * dt * 2;
          f.y += f.vy * dt * 2;
          return { status: 'flying' };
        }
        const target = nearestEmptyCell(board, f.x, f.y);
        return { status: 'attached', row: target.row, col: target.col };
      }
    }
  }
  return { status: 'flying' };
}

/**
 * Dry-run the aim: simulate the shot without touching the real board and
 * return the polyline points plus the predicted landing cell. The renderer
 * draws this as the dashed aim guide, so preview and reality always agree.
 */
export function simulateAim(board, x, y, angleDeg, kind) {
  const ghost = createFlyingBubble(x, y, angleDeg, {
    color: 'blue',
    kind: kind || 'normal',
  });
  const points = [{ x: ghost.x, y: ghost.y }];
  const dt = 1 / 120;
  for (let i = 0; i < 600; i++) {
    const result = stepFlying(board, ghost, dt);
    points.push({ x: ghost.x, y: ghost.y });
    if (result.status === 'attached') {
      return { points, landing: { row: result.row, col: result.col } };
    }
  }
  return { points, landing: null };
}
