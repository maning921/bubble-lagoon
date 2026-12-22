// Bubble Lagoon — the staggered board model.
// A board is an array of rows; each row is an array of cells, null when empty.
// A cell is { kind: 'normal', color: <index into COLORS> }
// or { kind: 'bomb' } / { kind: 'freeze' } for a power-up bubble.
import { GAME, COLORS, POWERUP } from './config.js';

export function cellCenter(row, col, dropPx) {
  const x = GAME.boardX + col * GAME.bubbleDiameter + (row % 2 === 1 ? GAME.bubbleRadius : 0);
  const y = GAME.boardY + row * GAME.rowHeight + dropPx;
  return { x, y };
}

export function createBoard(rows, rng = Math.random) {
  const board = [];
  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < GAME.cols; c++) {
      row.push({ kind: 'normal', color: Math.floor(rng() * COLORS.length) });
    }
    board.push(row);
  }
  return board;
}

export function randomTopRow(rng = Math.random) {
  const row = [];
  for (let c = 0; c < GAME.cols; c++) {
    row.push({ kind: 'normal', color: Math.floor(rng() * COLORS.length) });
  }
  return row;
}

// Neighbours of a staggered cell (offset coordinates, odd rows shifted right).
export function neighbours(row, col) {
  const odd = row % 2 === 1;
  const out = [
    [row - 1, col + (odd ? 0 : -1)],
    [row - 1, col + (odd ? 1 : 0)],
    [row, col - 1],
    [row, col + 1],
    [row + 1, col + (odd ? 0 : -1)],
    [row + 1, col + (odd ? 1 : 0)],
  ];
  return out.filter(([r, c]) => r >= 0 && c >= 0 && c < GAME.cols);
}

export function inBoard(board, row, col) {
  return row >= 0 && row < board.length && col >= 0 && col < GAME.cols;
}

export function getCell(board, row, col) {
  return inBoard(board, row, col) ? board[row][col] : null;
}

// Flood fill of same-colour normal bubbles connected to (row, col).
export function floodGroup(board, row, col) {
  const start = getCell(board, row, col);
  if (!start || start.kind !== 'normal') return [];
  const seen = new Set();
  const group = [];
  const stack = [[row, col]];
  seen.add(`${row},${col}`);
  while (stack.length > 0) {
    const [r, c] = stack.pop();
    group.push([r, c]);
    for (const [nr, nc] of neighbours(r, c)) {
      const key = `${nr},${nc}`;
      if (seen.has(key)) continue;
      const cell = getCell(board, nr, nc);
      if (cell && cell.kind === 'normal' && cell.color === start.color) {
        seen.add(key);
        stack.push([nr, nc]);
      }
    }
  }
  return group;
}

// Bubbles not connected to the ceiling (row 0) are floating and must fall.
export function floatingCells(board) {
  const anchored = new Set();
  const stack = [];
  for (let c = 0; c < GAME.cols; c++) {
    if (board[0] && board[0][c]) {
      anchored.add(`0,${c}`);
      stack.push([0, c]);
    }
  }
  while (stack.length > 0) {
    const [r, c] = stack.pop();
    for (const [nr, nc] of neighbours(r, c)) {
      const key = `${nr},${nc}`;
      if (anchored.has(key)) continue;
      if (getCell(board, nr, nc)) {
        anchored.add(key);
        stack.push([nr, nc]);
      }
    }
  }
  const floating = [];
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < GAME.cols; c++) {
      if (board[r][c] && !anchored.has(`${r},${c}`)) floating.push([r, c]);
    }
  }
  return floating;
}

export function removeCells(board, cells) {
  for (const [r, c] of cells) {
    if (inBoard(board, r, c)) board[r][c] = null;
  }
  // Drop empty rows at the bottom so the board stays compact.
  while (board.length > 0 && board[board.length - 1].every((cell) => cell === null)) {
    board.pop();
  }
}

export function boardIsEmpty(board) {
  return board.every((row) => row.every((cell) => cell === null));
}

export function colorsPresent(board) {
  const set = new Set();
  for (const row of board) {
    for (const cell of row) {
      if (cell && cell.kind === 'normal') set.add(cell.color);
    }
  }
  return [...set];
}

// The lowest occupied cell's bottom edge: past the danger line ends the game.
export function lowestBubbleBottom(board, dropPx) {
  let bottom = -Infinity;
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < GAME.cols; c++) {
      if (board[r][c]) {
        const { y } = cellCenter(r, c, dropPx);
        bottom = Math.max(bottom, y + GAME.bubbleRadius);
      }
    }
  }
  return bottom;
}

export { POWERUP };
