// Bubble Lagoon — board model: the hex grid, matching and floating drops.
// Pure logic, no DOM. Every function here is covered by the Node logic
// test (tools/logic-test.mjs), so the match / drop / win rules are verified
// without a browser.
//
// A board is an array of rows; each row is an array of cells. A cell is null
// (empty) or { color, kind } where kind is 'normal' | 'bomb' | 'rainbow' |
// 'freeze' | 'pierce'. Power-up kinds keep the colour they were shot as for
// matching purposes, except 'rainbow', which matches any colour.
import { CONFIG, rowLength } from './config.js';

/** Build the starting board for a level: more rows and colours as levels rise. */
export function createLevel(level, random = Math.random) {
  const rows = Math.min(5 + level, 8);
  const paletteSize = Math.min(3 + level, CONFIG.baseColors.length);
  const palette = CONFIG.baseColors.slice(0, paletteSize);
  const board = [];
  for (let row = 0; row < rows; row++) {
    const cells = [];
    for (let col = 0; col < rowLength(row); col++) {
      cells.push({
        color: palette[Math.floor(random() * palette.length)],
        kind: 'normal',
      });
    }
    board.push(cells);
  }
  return board;
}

export function inBounds(board, row, col) {
  return (
    row >= 0 &&
    row < board.length &&
    col >= 0 &&
    col < rowLength(row)
  );
}

export function cellAt(board, row, col) {
  return inBounds(board, row, col) ? board[row][col] : null;
}

/** Hex neighbours of a cell in the offset (odd-row shifted) grid. */
export function neighborsOf(row, col) {
  const odd = row % 2 === 1;
  const deltas = odd
    ? [
        [-1, 0],
        [-1, 1],
        [0, -1],
        [0, 1],
        [1, 0],
        [1, 1],
      ]
    : [
        [-1, -1],
        [-1, 0],
        [0, -1],
        [0, 1],
        [1, -1],
        [1, 0],
      ];
  return deltas.map(([dr, dc]) => ({ row: row + dr, col: col + dc }));
}

/**
 * The connected cluster starting at (row, col), matching by colour.
 * A 'rainbow' bubble matches any colour, and a normal bubble next to a
 * rainbow joins the rainbow's cluster. Returns a list of {row, col}.
 */
export function clusterAt(board, row, col) {
  const start = cellAt(board, row, col);
  if (!start) return [];
  const startIsRainbow = start.kind === 'rainbow';
  const seen = new Set();
  const cluster = [];
  const queue = [{ row, col }];
  seen.add(`${row},${col}`);
  while (queue.length > 0) {
    const cur = queue.pop();
    cluster.push(cur);
    const curCell = cellAt(board, cur.row, cur.col);
    for (const n of neighborsOf(cur.row, cur.col)) {
      const key = `${n.row},${n.col}`;
      if (seen.has(key)) continue;
      const cell = cellAt(board, n.row, n.col);
      if (!cell) continue;
      const matches =
        startIsRainbow ||
        curCell.kind === 'rainbow' ||
        cell.kind === 'rainbow' ||
        cell.color === start.color;
      if (matches) {
        seen.add(key);
        queue.push(n);
      }
    }
  }
  return cluster;
}

/**
 * Cells no longer connected to the ceiling (row 0). They fall and score.
 * A rainbow counts as connected like any other bubble.
 */
export function floatingCells(board) {
  const connected = new Set();
  const queue = [];
  for (let col = 0; col < rowLength(0); col++) {
    if (board[0] && board[0][col]) {
      connected.add(`0,${col}`);
      queue.push({ row: 0, col });
    }
  }
  while (queue.length > 0) {
    const cur = queue.pop();
    for (const n of neighborsOf(cur.row, cur.col)) {
      const key = `${n.row},${n.col}`;
      if (connected.has(key)) continue;
      if (cellAt(board, n.row, n.col)) {
        connected.add(key);
        queue.push(n);
      }
    }
  }
  const floating = [];
  for (let row = 0; row < board.length; row++) {
    for (let col = 0; col < rowLength(row); col++) {
      if (board[row][col] && !connected.has(`${row},${col}`)) {
        floating.push({ row, col });
      }
    }
  }
  return floating;
}

/** All cells within hex distance `radius` of (row, col), including itself. */
export function cellsInRadius(board, row, col, radius) {
  const seen = new Set([`${row},${col}`]);
  let frontier = [{ row, col }];
  for (let step = 0; step < radius; step++) {
    const next = [];
    for (const cur of frontier) {
      for (const n of neighborsOf(cur.row, cur.col)) {
        const key = `${n.row},${n.col}`;
        if (!seen.has(key) && cellAt(board, n.row, n.col)) {
          seen.add(key);
          next.push(n);
        }
      }
    }
    frontier = next;
  }
  return [...seen].map((key) => {
    const [r, c] = key.split(',').map(Number);
    return { row: r, col: c };
  });
}

/** Remove the listed cells from the board (sets them to null). */
export function removeCells(board, cells) {
  for (const { row, col } of cells) {
    if (inBounds(board, row, col)) board[row][col] = null;
  }
}

/** How many bubbles are left on the board. */
export function countBubbles(board) {
  let n = 0;
  for (const row of board) for (const cell of row) if (cell) n++;
  return n;
}

/** Lowest bubble bottom edge in pixels; used for the danger-line check. */
export function lowestBubbleBottom(board) {
  let maxY = -Infinity;
  for (let row = 0; row < board.length; row++) {
    for (let col = 0; col < rowLength(row); col++) {
      if (board[row][col]) {
        const y = CONFIG.boardTop + row * CONFIG.rowHeight;
        if (y > maxY) maxY = y;
      }
    }
  }
  return maxY === -Infinity
    ? -Infinity
    : maxY + CONFIG.bubbleRadius;
}

/** Push a fresh random row onto the ceiling, shoving the board down. */
export function pushCeilingRow(board, random = Math.random) {
  const paletteSize = Math.min(5, CONFIG.baseColors.length);
  const palette = CONFIG.baseColors.slice(0, paletteSize);
  const newRow = [];
  for (let col = 0; col < rowLength(0); col++) {
    newRow.push({
      color: palette[Math.floor(random() * palette.length)],
      kind: 'normal',
    });
  }
  board.unshift(newRow);
  // Row parity flips after unshift, so normalise every row to its new
  // length: truncate over-long rows, pad short ones with empty cells.
  for (let row = 0; row < board.length; row++) {
    const want = rowLength(row);
    while (board[row].length > want) board[row].pop();
    while (board[row].length < want) board[row].push(null);
  }
  return board;
}
