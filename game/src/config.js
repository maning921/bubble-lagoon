// Bubble Lagoon — tuning constants and the original lagoon palette.
// All numbers are in canvas pixels; the playfield is 960 x 600.
export const GAME = {
  width: 960,
  height: 600,
  bubbleRadius: 17,
  bubbleDiameter: 34,
  cols: 12,
  startRows: 6,
  rowHeight: 30,
  boardX: 268,
  boardY: 66,
  wallLeft: 251,
  wallRight: 693,
  dangerY: 520,
  shooterX: 480,
  shooterY: 556,
  projectileSpeed: 780,
  // One ceiling push per shot: a full row drops after this many shots.
  shotsPerDropRow: 5,
  freezeTurns: 3,
  bombChance: 0.12,
  freezeChance: 0.1,
  popScore: 10,
  fallScore: 15,
  maxAimDegrees: 80,
};

export const CEILING_Y = GAME.boardY - GAME.bubbleRadius;

// Six bubble colours of the lagoon. Each carries the shades render.js needs.
export const COLORS = [
  { key: 'coral', name: 'Coral', base: '#ff6b6b', light: '#ffb3b3', dark: '#c0392b' },
  { key: 'sunny', name: 'Sunny', base: '#ffd93d', light: '#fff3a6', dark: '#d9a400' },
  { key: 'lagoon', name: 'Lagoon', base: '#2ec4b6', light: '#8de8de', dark: '#0f7a6e' },
  { key: 'sky', name: 'Sky', base: '#4cc9f0', light: '#a5e6fb', dark: '#1b7fb8' },
  { key: 'violet', name: 'Violet', base: '#9b5de5', light: '#cdb4f6', dark: '#6d28a8' },
  { key: 'lime', name: 'Lime', base: '#80ed99', light: '#c8f7c5', dark: '#3d9e57' },
];

// Power-up kinds. 'normal' bubbles carry a colour; power-ups carry a kind.
export const POWERUP = {
  bomb: 'bomb',
  freeze: 'freeze',
};

// Score shown per pop grows a little with the combo chain.
export function popPoints(count, combo) {
  const mult = 1 + 0.25 * Math.max(0, combo - 1);
  return Math.round(GAME.popScore * count * mult);
}
