// Bubble Lagoon — power-ups: four distinct mechanics, each with a price.
// Risk-reward is the point: every power-up is strong, and every one gives
// something up or asks for something in return.
//
//   bomb    — blasts a radius-2 area, but blast pops score flat, no combo.
//   rainbow — matches any colour, but it is rare and never chains a combo.
//   freeze  — holds the ceiling still for 2 shots, but scores nothing itself.
//   pierce  — flies through one bubble to reach a pocket, but the landing
//             cell is hard to control and it pops nothing on the way through.
export const POWERUP_CHANCES = {
  bomb: 0.07,
  freeze: 0.06,
  pierce: 0.06,
  rainbow: 0.05,
};

export const POWERUPS = {
  bomb: {
    kind: 'bomb',
    name: '炸弹泡',
    tagline: '炸开一片，得分不吃连击',
    detail: '落点周围 2 格内的泡泡全部炸掉，每颗 20 分，不计连击倍数。',
    risk: '清得快，但连击断了，大分拿不到。',
  },
  rainbow: {
    kind: 'rainbow',
    name: '彩虹泡',
    tagline: '变任意色，稀有',
    detail: '落下后按身边最多的颜色结算，凑够 3 颗同色就消。',
    risk: '只有 5% 出现，位置打偏就只剩一颗普通泡。',
  },
  freeze: {
    kind: 'freeze',
    name: '冰冻泡',
    tagline: '天花板停压 2 发',
    detail: '命中后下压暂停 2 发，给你时间收拾残局。',
    risk: '本身不消除、不计分，等于白打一发。',
  },
  pierce: {
    kind: 'pierce',
    name: '穿透泡',
    tagline: '穿过一颗泡泡继续飞',
    detail: '第一次碰到的泡泡直接穿过，第二次碰到才停下粘住。',
    risk: '落点难控，穿过去可能粘在更糟的位置。',
  },
};

/** Score for a normal colour pop: 10 per bubble, +30 per bubble past 3. */
export function popScore(count, combo) {
  const base = count * 10 + Math.max(0, count - 3) * 30;
  return base * combo;
}

/** Bomb blast pops score flat: 20 per bubble, no combo multiplier. */
export function bombScore(count) {
  return count * 20;
}

/** A bubble that lost its ceiling connection is worth 50 when it falls. */
export const DROP_SCORE = 50;

/** Freezing one ceiling push is worth a small breather bonus. */
export const FREEZE_SCORE = 25;
