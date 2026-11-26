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
    // 谷のまん中に大きな観覧車。ゴンドラに乗って渡る
    id: 'meadow',
    name: '草原の峠',
    level: 1,
    theme: 'meadow',
    ops: [['#', 0, 18, 8, 9], ['#', 40, 18, 8, 9], ['#', 12, 21, 2, 6], ...floorSpikes(8, 39)],
    start: [3, 17],
    goal: [44, 17],
    gims: [{ type: 'ferris', cx: 24, cy: 12, r: 6.5, n: 4, w: 3, period: 720 }],
  },
  {
    // 潮が満ち引きする入り江。満ち潮で岩が沈む
    id: 'beach',
    name: '灯台の入り江',
    level: 2,
    theme: 'beach',
    ops: [['#', 0, 20, 7, 7], ['#', 41, 9, 7, 18], ['#', 15, 19, 3, 8], ['#', 27, 16, 3, 11], ['#', 0, 26, W, 1]],
    start: [3, 19],
    goal: [44, 8],
    gims: [{ type: 'tide', kind: 'w', low: 24, high: 17.5, period: 1100 }],
  },
  {
    // 氷の棚を大きな雪玉が転がってくる
    id: 'glacier',
    name: '氷河の裂け目',
    level: 2,
    theme: 'snow',
    ops: [['I', 0, 8, 8, 1], ['#', 0, 9, 8, 4], ['I', 11, 15, 25, 1], ['#', 11, 16, 25, 2], ['I', 39, 21, 9, 1], ['#', 39, 22, 9, 5], ...floorSpikes(0, 38)],
    start: [2, 7],
    goal: [43, 20],
    gims: [{ type: 'roller', art: 'snow', r: 2, x0: 8, x1: 40, y: 15, speed: 2.1, period: 430 }],
    fixed: [{ type: 'icicle', x: 24, y: 4, rot: 0 }],
  },
  {
    // 大きな枝からぶら下がった丸太がゆれる。乗って向こうへ
    id: 'forest',
    name: '深い森',
    level: 2,
    theme: 'forest',
    ops: [['#', 40, 19, 8, 8], ['#', 0, 12, 7, 15], ['#', 30, 14, 2, 13], ['#', 17, 4, 18, 1], ['#', 25, 0, 2, 4], ...floorSpikes(7, 39)],
    start: [44, 18],
    goal: [3, 11],
    gims: [{ type: 'swing', px: 26, py: 5, len: 11, w: 4, amp: 0.95, period: 300 }],
  },
  {
    // 落ちてくるプレス機の上に乗って塔を登る（下にいるとつぶされる）
    id: 'night',
    name: '夜の塔',
    level: 3,
    theme: 'night',
    ops: [['#', 16, 23, 16, 1], ['#', 15, 18, 1, 6], ['#', 32, 18, 1, 6], ['#', 5, 8, 2, 19], ['#', 41, 8, 2, 19], ['#', 20, 3, 8, 1], ...floorSpikes(0, 47)],
    start: [24, 22],
    goal: [24, 2],
    gims: [
      { type: 'crusher', x: 9, w: 3, h: 2, top: 8, bottom: 20, period: 260 },
      { type: 'crusher', x: 36, w: 3, h: 2, top: 8, bottom: 20, period: 260, phase: 130 },
      { type: 'crusher', x: 22.5, w: 3, h: 2, top: 6, bottom: 14, period: 300, phase: 60 },
    ],
  },
  {
    // ゆっくり動く浮き島を乗りつぐ。下は空
    id: 'islands',
    name: '浮遊島',
    level: 3,
    theme: 'sky',
    ops: [['#', 0, 17, 7, 3], ['#', 41, 6, 7, 3], ['#', 20, 21, 4, 2]],
    start: [3, 16],
    goal: [44, 5],
    gims: [
      { type: 'drift', art: 'island', x: 10, y: 17, w: 6, dx: 0, dy: -7, period: 520 },
      { type: 'drift', art: 'island', x: 22, y: 11, w: 6, dx: 10, dy: 0, period: 640, phase: 200 },
    ],
  },
  {
    // トロッコが坑道を往復。下のトンネルには大岩が転がってくる
    id: 'mine',
    name: '地底の坑道',
    level: 3,
    theme: 'cave',
    ops: [['#', 0, 0, W, 2], ['#', 0, 0, 2, H], ['#', 46, 0, 2, H], ['#', 38, 6, 8, 2], ['#', 2, 22, 10, 5], ['#', 12, 22, 10, 1], ['#', 27, 22, 19, 1], ['^', 22, 25, 5, 1], ['#', 12, 26, 34, 1]],
    start: [42, 5],
    goal: [5, 21],
    gims: [
      { type: 'drift', art: 'cart', x: 34, y: 13, w: 4, dx: -24, dy: 0, period: 760 },
      { type: 'roller', art: 'rock', r: 1.6, x0: 46, x1: 2, y: 22, speed: 2.3, period: 380 },
    ],
  },
  {
    // 大きな丸ノコが行き来し、壁から杭が突き出す。エレベーターで上へ
    id: 'factory',
    name: '歯車工場',
    level: 4,
    theme: 'factory',
    ops: [['#', 0, 19, 7, 8], ['#', 42, 7, 6, 20], ['#', 18, 17, 5, 1], ...floorSpikes(7, 41)],
    start: [3, 18],
    goal: [45, 6],
    gims: [
      { type: 'drift', art: 'elevator', x: 34, y: 22, w: 3, dx: 0, dy: -14, period: 520 },
      { type: 'bigsaw', x0: 9, y0: 12, x1: 38, y1: 12, r: 1.8, period: 420 },
      { type: 'piston', x: 42, y: 12, len: 6, dir: -1, period: 200 },
      { type: 'piston', x: 42, y: 16, len: 6, dir: -1, period: 200, phase: 100 },
    ],
  },
  {
    // 溶岩が満ちたり引いたり。火の玉が跳ねる
    id: 'fortress',
    name: '溶岩の砦',
    level: 4,
    theme: 'lava',
    ops: [['#', 0, 18, 7, 9], ['#', 41, 6, 7, 21], ['#', 16, 16, 3, 11], ['#', 28, 12, 3, 15], ['#', 0, 26, W, 1]],
    start: [3, 17],
    goal: [44, 5],
    gims: [
      { type: 'tide', kind: 'L', low: 24, high: 19, period: 900 },
      { type: 'fireball', x: 11, base: 26, height: 13, period: 170 },
      { type: 'fireball', x: 23, base: 26, height: 16, period: 170, phase: 60 },
      { type: 'fireball', x: 35, base: 26, height: 14, period: 170, phase: 115 },
    ],
  },
  {
    // 重力が弱い。まん中の岩のまわりを隕石が回る
    id: 'moon',
    name: '月面基地',
    level: 5,
    theme: 'space',
    mods: { gravity: 0.62, fall: 0.75 },
    ops: [['#', 40, 21, 8, 6], ['#', 0, 4, 7, 2], ['#', 22, 13, 4, 1], ...floorSpikes(0, 39)],
    start: [44, 20],
    goal: [2, 3],
    gims: [
      { type: 'orbit', cx: 24, cy: 13.5, R: 7, n: 3, r: 1.4, period: 620 },
      { type: 'drift', art: 'rock', x: 11, y: 17, w: 4, dx: 0, dy: -7, period: 540 },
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
  return { def, grid, cols: w, rows: h, start: { x: sx, y: sy }, goal: { x: gx, y: gy }, doors, fixed, mods: def.mods || {}, gims: def.gims || [] };
}
