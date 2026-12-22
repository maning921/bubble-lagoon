// Bubble Lagoon — the two power-up bubbles and what they do on impact.
// Bomb: clears every bubble whose centre is within two rings of the blast.
// Freeze: the ceiling holds still for the next few shots instead of pressing down.
import { GAME, POWERUP } from './config.js';
import { cellCenter, getCell } from './board.js';

// All occupied cells within two rings of (row, col), including the bomb cell.
export function bombBlastCells(board, row, col, dropPx) {
  const { x: bx, y: by } = cellCenter(row, col, dropPx);
  const reach = 2 * GAME.bubbleDiameter + 4;
  const cleared = [];
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < GAME.cols; c++) {
      if (!getCell(board, r, c)) continue;
      const { x, y } = cellCenter(r, c, dropPx);
      const dx = x - bx;
      const dy = y - by;
      if (dx * dx + dy * dy <= reach * reach) cleared.push([r, c]);
    }
  }
  return cleared;
}

// Resolve a stuck power-up bubble. Returns { kind, cells, freezeTurns }.
export function resolvePowerup(board, row, col, dropPx) {
  const cell = getCell(board, row, col);
  if (!cell) return { kind: 'normal', cells: [], freezeTurns: 0 };
  if (cell.kind === POWERUP.bomb) {
    return { kind: POWERUP.bomb, cells: bombBlastCells(board, row, col, dropPx), freezeTurns: 0 };
  }
  if (cell.kind === POWERUP.freeze) {
    return { kind: POWERUP.freeze, cells: [], freezeTurns: GAME.freezeTurns };
  }
  return { kind: 'normal', cells: [], freezeTurns: 0 };
}

export { POWERUP };
