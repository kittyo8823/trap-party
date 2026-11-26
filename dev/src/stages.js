// ステージ。大きさはステージごと（基本 48×27 マス）。カメラが寄ったり引いたりして見せる
//  文字：# 地面  I 氷  = すり抜け足場  ^ トゲ  w 水  L 溶岩
//  地図は「四角を塗る」命令で作る：[文字, x, y, 幅, 高さ]
//  start / goal：スタートとゴールのマス（立つ位置）
//  fixed：ステージに最初からある仕掛け（パーツと同じもの。爆弾でも壊れない）
//  mods：ステージ全体の決まり（重力など）

const W = 48;
const H = 27;

function make(w, h, ops) {
  const g = Array.from({ length: h }, () => Array(w).fill('.'));
  for (const [ch, x, y, ww = 1, hh = 1] of ops)
    for (let j = y; j < y + hh; j++) for (let i = x; i < x + ww; i++) if (j >= 0 && j < h && i >= 0 && i < w) g[j][i] = ch;
  return g;
}
// よく使う形
const floorSpikes = (x0, x1) => [
  ['^', x0, H - 2, x1 - x0 + 1, 1],
  ['#', 0, H - 1, W, 1],
];

export const LOBBY = {
  id: 'lobby',
  name: 'ロビー',
  theme: 'meadow',
  w: W,
  h: H,
  ops: [
    ['#', 0, 23, W, 4],
    ['#', 0, 19, 3, 4],
    ['#', 45, 19, 3, 4],
    ['=', 6, 19, 7, 1],
    ['=', 21, 19, 7, 1],
    ['=', 36, 19, 7, 1],
    ['=', 12, 15, 7, 1],
    ['=', 30, 15, 7, 1],
    ['=', 21, 11, 7, 1],
  ],
  start: [24, 22],
  // 入口：STAGES の番号と場所
  doors: [
    [0, 5, 22],
    [1, 12, 22],
    [2, 36, 22],
    [3, 43, 22],
    [4, 9, 18],
    [5, 24, 18],
    [6, 39, 18],
    [7, 15, 14],
    [8, 33, 14],
    [9, 24, 10],
  ],
};

export const STAGES = [
  {
    id: 'meadow',
    name: '草原の峠',
    level: 1,
    theme: 'meadow',
    ops: [
      ['#', 0, 20, 10, 7],
      ['#', 15, 21, 10, 6],
      ['#', 19, 18, 3, 3],
      ['#', 30, 19, 7, 8],
      ['#', 41, 18, 7, 9],
      ['^', 10, 25, 5, 1],
      ['^', 25, 25, 5, 1],
      ['^', 37, 25, 4, 1],
      ['#', 10, 26, 38, 1],
      ['=', 10, 15, 6, 1],
      ['=', 31, 13, 7, 1],
      ['#', 22, 11, 3, 2],
    ],
    start: [3, 19],
    goal: [45, 17],
  },
  {
    id: 'beach',
    name: '灯台の入り江',
    level: 2,
    theme: 'beach',
    ops: [
      ['#', 0, 21, 9, 6],
      ['w', 9, 23, 39, 3],
      ['#', 0, 26, W, 1],
      ['#', 13, 21, 5, 6],
      ['#', 24, 22, 4, 5],
      ['=', 18, 17, 4, 1],
      ['=', 26, 14, 4, 1],
      ['=', 33, 11, 4, 1],
      ['#', 38, 8, 10, 19],
    ],
    start: [3, 20],
    goal: [44, 7],
    fixed: [{ type: 'spring', x: 25, y: 21, rot: 0 }],
  },
  {
    id: 'glacier',
    name: '氷河の裂け目',
    level: 2,
    theme: 'snow',
    ops: [
      ['I', 0, 6, 10, 1],
      ['#', 0, 7, 10, 4],
      ['I', 14, 10, 8, 1],
      ['#', 14, 11, 8, 2],
      ['I', 26, 14, 8, 1],
      ['#', 26, 15, 8, 2],
      ['I', 6, 16, 7, 1],
      ['#', 6, 17, 7, 1],
      ['I', 37, 18, 11, 1],
      ['#', 37, 19, 11, 8],
      ['I', 20, 22, 10, 1],
      ['#', 20, 23, 10, 4],
      ...floorSpikes(0, 36),
    ],
    start: [2, 5],
    goal: [24, 21],
    fixed: [
      { type: 'icicle', x: 17, y: 3, rot: 0 },
      { type: 'icicle', x: 30, y: 7, rot: 0 },
      { type: 'icicle', x: 42, y: 10, rot: 0 },
    ],
  },
  {
    id: 'forest',
    name: '深い森',
    level: 2,
    theme: 'forest',
    ops: [
      ['#', 40, 20, 8, 7],
      ['#', 33, 15, 2, 12],
      ['#', 24, 18, 2, 9],
      ['#', 15, 14, 2, 13],
      ['=', 26, 12, 7, 1],
      ['=', 17, 10, 7, 1],
      ['#', 0, 19, 9, 8],
      ...floorSpikes(9, 39),
    ],
    start: [44, 19],
    goal: [3, 18],
    fixed: [
      { type: 'honey', x: 37, y: 19, rot: 0 },
      { type: 'mover', x: 9, y: 16, rot: 0 },
    ],
  },
  {
    id: 'night',
    name: '夜の塔',
    level: 3,
    theme: 'night',
    ops: [
      ['#', 18, 22, 12, 1],
      ['#', 18, 16, 1, 6],
      ['#', 29, 14, 1, 8],
      ['#', 8, 6, 1, 15],
      ['#', 39, 4, 1, 16],
      ['=', 10, 17, 5, 1],
      ['=', 31, 15, 6, 1],
      ['=', 20, 11, 6, 1],
      ['=', 12, 8, 5, 1],
      ['=', 30, 6, 5, 1],
      ['#', 0, 4, 7, 1],
      ...floorSpikes(0, 47),
    ],
    start: [23, 21],
    goal: [2, 3],
  },
  {
    id: 'islands',
    name: '浮遊島',
    level: 3,
    theme: 'sky',
    ops: [
      ['#', 0, 18, 8, 3],
      ['#', 13, 20, 5, 2],
      ['#', 22, 14, 5, 2],
      ['#', 30, 18, 4, 2],
      ['#', 36, 10, 5, 2],
      ['#', 26, 7, 4, 2],
      ['#', 41, 5, 7, 3],
    ],
    start: [3, 17],
    goal: [45, 4],
    fixed: [
      { type: 'fan', x: 20, y: 26, rot: 3 },
      { type: 'cloud', x: 31, y: 13, rot: 0 },
      { type: 'cloud', x: 15, y: 11, rot: 0 },
    ],
  },
  {
    id: 'mine',
    name: '地底の坑道',
    level: 3,
    theme: 'cave',
    ops: [
      ['#', 0, 0, W, 2],
      ['#', 0, 0, 2, H],
      ['#', 46, 0, 2, 16],
      ['#', 36, 4, 10, 2],
      ['#', 24, 9, 8, 1],
      ['#', 12, 13, 8, 1],
      ['#', 30, 17, 11, 1],
      ['#', 2, 21, 13, 6],
      ['#', 15, 14, 1, 7],
      ['#', 22, 21, 5, 1],
      ...floorSpikes(15, 47),
    ],
    start: [42, 3],
    goal: [5, 20],
    fixed: [
      { type: 'conveyor', x: 21, y: 9, rot: 2 },
      { type: 'crumble', x: 8, y: 16, rot: 0 },
      { type: 'crumble', x: 20, y: 17, rot: 0 },
    ],
  },
  {
    id: 'factory',
    name: '歯車工場',
    level: 4,
    theme: 'factory',
    ops: [
      ['#', 0, 21, 8, 6],
      ['#', 17, 16, 6, 2],
      ['#', 34, 11, 5, 2],
      ['#', 42, 7, 6, 20],
      ...floorSpikes(8, 41),
    ],
    start: [3, 20],
    goal: [45, 6],
    fixed: [
      { type: 'mover', x: 9, y: 19, rot: 0 },
      { type: 'rail', x: 17, y: 13, rot: 0 },
      { type: 'conveyor', x: 24, y: 20, rot: 0 },
      { type: 'mover', x: 30, y: 17, rot: 3 },
    ],
  },
  {
    id: 'fortress',
    name: '溶岩の砦',
    level: 4,
    theme: 'lava',
    ops: [
      ['#', 0, 20, 8, 7],
      ['L', 8, 23, 40, 3],
      ['#', 0, 26, W, 1],
      ['#', 11, 18, 4, 2],
      ['#', 20, 15, 4, 2],
      ['#', 25, 14, 4, 1],
      ['#', 30, 12, 5, 2],
      ['#', 36, 9, 3, 1],
      ['#', 37, 17, 5, 2],
      ['#', 40, 5, 8, 3],
    ],
    start: [3, 19],
    goal: [44, 4],
    fixed: [
      { type: 'flame', x: 15, y: 18, rot: 0 },
      { type: 'box2', x: 27, y: 18, rot: 0 },
    ],
  },
  {
    id: 'moon',
    name: '月面基地',
    level: 5,
    theme: 'space',
    mods: { gravity: 0.62, fall: 0.75 },
    ops: [
      ['#', 40, 21, 8, 6],
      ['#', 34, 18, 1, 7],
      ['#', 26, 17, 4, 1],
      ['#', 17, 13, 4, 1],
      ['#', 8, 16, 4, 1],
      ['#', 22, 8, 4, 2],
      ['#', 12, 6, 4, 1],
      ['#', 0, 4, 7, 2],
      ...floorSpikes(0, 39),
    ],
    start: [44, 20],
    goal: [2, 3],
    fixed: [
      { type: 'laser', x: 0, y: 11, rot: 0 },
      { type: 'bumper', x: 31, y: 14, rot: 0 },
    ],
  },
];
export const STAGE_BY_ID = Object.fromEntries(STAGES.map((s) => [s.id, s]));

export function loadStage(def) {
  const w = def.w || W;
  const h = def.h || H;
  const grid = make(w, h, def.ops);
  const [sx, sy] = def.start || [2, h - 5];
  const [gx, gy] = def.goal || [w - 3, h - 5];
  const doors = (def.doors || []).map(([i, x, y]) => ({ x, y, stage: STAGES[i] })).filter((d) => d.stage);
  const fixed = (def.fixed || []).map((f, i) => ({ ...f, uid: -(i + 1), owner: null, fixed: true }));
  return { def, grid, cols: w, rows: h, start: { x: sx, y: sy }, goal: { x: gx, y: gy }, doors, fixed, mods: def.mods || {} };
}
