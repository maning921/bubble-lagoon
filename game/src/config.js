// Bubble Lagoon — shared constants and hex-grid geometry.
// Pure data and small helpers: no DOM, no audio, no canvas. The Node logic
// tests import this file directly, so the rules are verified without a browser.
export const CONFIG = {
  canvasWidth: 720,
  canvasHeight: 960,
  cols: 10, // bubbles in an even row; odd rows hold cols - 1
  bubbleRadius: 22,
  rowHeight: 38, // radius * sqrt(3), classic hex packing
  boardTop: 92,
  dangerY: 772, // a bubble crossing this line ends the game
  shooterY: 884,
  flySpeed: 820, // px per second
  shotsPerDrop: 7, // ceiling pushes a new row down every N shots
  maxAimDeg: 78, // aim is clamped to this many degrees off vertical
  // Bubble colours. Power-up kinds live in powerups.js.
  baseColors: ['red', 'yellow', 'green', 'blue', 'purple'],
  colors: {
    red: '#ff5a5f',
    yellow: '#ffc93c',
    green: '#3ddc84',
    blue: '#4aa8ff',
    purple: '#b678ff',
    bomb: '#3a3f4a',
    rainbow: '#ffffff',
    freeze: '#7fe7ff',
    pierce: '#e8ecf4',
  },
  colorNames: {
    red: '珊瑚红',
    yellow: '阳光黄',
    green: '叶绿',
    blue: '天空蓝',
    purple: '紫罗兰',
    bomb: '炸弹泡',
    rainbow: '彩虹泡',
    freeze: '冰冻泡',
    pierce: '穿透泡',
  },
};

// Left edge of the even rows; the board is centred on the canvas.
export const BOARD_LEFT =
  (CONFIG.canvasWidth - CONFIG.cols * CONFIG.bubbleRadius * 2) / 2;
// Playfield side walls the flying bubble bounces off.
export const WALL_LEFT = CONFIG.bubbleRadius + 6;
export const WALL_RIGHT = CONFIG.canvasWidth - CONFIG.bubbleRadius - 6;

/** Bubbles in a row: even rows are full width, odd rows are one short. */
export function rowLength(row) {
  return row % 2 === 0 ? CONFIG.cols : CONFIG.cols - 1;
}

/** Pixel centre of a board cell. */
export function cellCenter(row, col) {
  const r = CONFIG.bubbleRadius;
  const x =
    BOARD_LEFT + (row % 2 === 1 ? r : 0) + col * r * 2 + r;
  const y = CONFIG.boardTop + row * CONFIG.rowHeight;
  return { x, y };
}

/** Nearest board cell to a pixel point (may be occupied or out of bounds). */
export function nearestCell(x, y) {
  const row = Math.max(
    0,
    Math.round((y - CONFIG.boardTop) / CONFIG.rowHeight),
  );
  const r = CONFIG.bubbleRadius;
  const col = Math.round(
    (x - BOARD_LEFT - (row % 2 === 1 ? r : 0) - r) / (r * 2),
  );
  return { row, col };
}
