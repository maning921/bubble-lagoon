// Bubble Lagoon — flight, wall bounce, sticking and the aim guide.
// The projectile moves in small substeps so fast shots cannot tunnel through
// a bubble or the ceiling.
import { GAME, CEILING_Y } from './config.js';
import { cellCenter, getCell, neighbours } from './board.js';

const SUBSTEP = 4;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

// Advance one projectile by dt seconds. Returns an event:
// { type: 'flying' } | { type: 'bounce' } |
// { type: 'stick', row, col, reason: 'ceiling' | 'bubble' }
export function stepProjectile(proj, board, dropPx, dt) {
  const speed = GAME.projectileSpeed;
  let remaining = speed * dt;
  while (remaining > 0) {
    const step = Math.min(SUBSTEP, remaining);
    remaining -= step;
    proj.x += proj.vx * (step / speed);
    proj.y += proj.vy * (step / speed);

    // Wall bounce.
    if (proj.x - GAME.bubbleRadius <= GAME.wallLeft) {
      proj.x = GAME.wallLeft + GAME.bubbleRadius;
      proj.vx = Math.abs(proj.vx);
      return { type: 'bounce' };
    }
    if (proj.x + GAME.bubbleRadius >= GAME.wallRight) {
      proj.x = GAME.wallRight - GAME.bubbleRadius;
      proj.vx = -Math.abs(proj.vx);
      return { type: 'bounce' };
    }
    // Ceiling.
    if (proj.y - GAME.bubbleRadius <= CEILING_Y + dropPx) {
      const snap = findSnapCell(board, proj.x, proj.y, dropPx);
      return { type: 'stick', row: snap.row, col: snap.col, reason: 'ceiling' };
    }
    // Bubble contact.
    const hit = nearestBubble(board, proj.x, proj.y, dropPx);
    if (hit) {
      const snap = findSnapCell(board, proj.x, proj.y, dropPx);
      return { type: 'stick', row: snap.row, col: snap.col, reason: 'bubble' };
    }
  }
  return { type: 'flying' };
}

function nearestBubble(board, x, y, dropPx) {
  const r2 = (2 * GAME.bubbleRadius - 1) * (2 * GAME.bubbleRadius - 1);
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < GAME.cols; c++) {
      if (!board[r][c]) continue;
      const { x: cx, y: cy } = cellCenter(r, c, dropPx);
      if (dist2(x, y, cx, cy) < r2) return { row: r, col: c };
    }
  }
  return null;
}

// The empty cell nearest (x, y) that touches the ceiling or another bubble.
export function findSnapCell(board, x, y, dropPx) {
  let best = null;
  let bestD = Infinity;
  const maxRow = board.length; // one fresh row below the board is allowed
  for (let r = 0; r <= maxRow; r++) {
    for (let c = 0; c < GAME.cols; c++) {
      if (r < board.length && board[r][c]) continue;
      if (r > 0) {
        const touches = neighbours(r, c).some(([nr, nc]) => getCell(board, nr, nc));
        if (!touches) continue;
      }
      const { x: cx, y: cy } = cellCenter(r, c, dropPx);
      const d = dist2(x, y, cx, cy);
      if (d < bestD) {
        bestD = d;
        best = { row: r, col: c };
      }
    }
  }
  // Fallback: the top row cell straight above the shot.
  if (!best) {
    const col = Math.max(0, Math.min(GAME.cols - 1, Math.round((x - GAME.boardX) / GAME.bubbleDiameter)));
    best = { row: 0, col };
  }
  return best;
}

// Aim guide: points from the shooter along the aim angle, with at most one
// wall bounce, ending at the predicted landing point. Returns
// { points: [{x,y}...], landing: {x,y} | null, hitRow, hitCol }.
export function aimRay(board, origin, angleRad, dropPx) {
  const dir = { x: Math.sin(angleRad), y: -Math.cos(angleRad) };
  const points = [{ x: origin.x, y: origin.y }];
  let x = origin.x;
  let y = origin.y;
  let vx = dir.x;
  let vy = dir.y;
  let bounced = false;
  let landing = null;
  let hitRow = -1;
  let hitCol = -1;
  for (let i = 0; i < 400; i++) {
    x += vx * SUBSTEP;
    y += vy * SUBSTEP;
    if (x - GAME.bubbleRadius <= GAME.wallLeft || x + GAME.bubbleRadius >= GAME.wallRight) {
      if (bounced) break;
      bounced = true;
      vx = -vx;
      x = Math.max(GAME.wallLeft + GAME.bubbleRadius, Math.min(GAME.wallRight - GAME.bubbleRadius, x));
      points.push({ x, y });
      continue;
    }
    if (y - GAME.bubbleRadius <= CEILING_Y + dropPx) {
      const snap = findSnapCell(board, x, y, dropPx);
      const c = cellCenter(snap.row, snap.col, dropPx);
      landing = { x: c.x, y: c.y };
      hitRow = snap.row;
      hitCol = snap.col;
      break;
    }
    const hit = nearestBubble(board, x, y, dropPx);
    if (hit) {
      const snap = findSnapCell(board, x, y, dropPx);
      const c = cellCenter(snap.row, snap.col, dropPx);
      landing = { x: c.x, y: c.y };
      hitRow = snap.row;
      hitCol = snap.col;
      break;
    }
  }
  points.push({ x, y });
  return { points, landing, hitRow, hitCol };
}
