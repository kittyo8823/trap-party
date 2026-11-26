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

// 基本は足場なし：スタートとゴールの台と、仕掛けだけ。下は奈落（落ちたらアウト）
export const STAGES = [
  {
    // 横長。谷のまん中に大きな観覧車
    id: 'meadow',
    name: '草原の峠',
    level: 1,
    theme: 'meadow',
    w: 64,
    h: 24,
    ops: [['#', 0, 15, 6, 3], ['#', 58, 15, 6, 3]],
    start: [2, 14],
    goal: [61, 14],
    gims: [{ type: 'ferris', cx: 32, cy: 11, r: 7, n: 5, w: 3, period: 820 }],
  },
  {
    // 横長。潮が満ち引きする入り江。満ち潮で岩が沈む
    id: 'beach',
    name: '灯台の入り江',
    level: 2,
    theme: 'beach',
    w: 60,
    h: 26,
    ops: [['#', 0, 18, 6, 8], ['#', 54, 8, 6, 18], ['#', 27, 18, 3, 8], ['#', 0, 25, 60, 1]],
    start: [2, 17],
    goal: [57, 7],
    gims: [{ type: 'tide', kind: 'w', low: 23, high: 16.5, period: 1100 }],
  },
  {
    // 縦長。上から下へ。氷の棚を大きな雪玉が転がる
    id: 'glacier',
    name: '氷河の裂け目',
    level: 2,
    theme: 'snow',
    w: 32,
    h: 46,
    ops: [['I', 0, 6, 6, 1], ['#', 0, 7, 6, 2], ['I', 5, 22, 21, 1], ['#', 5, 23, 21, 1], ['I', 26, 40, 6, 1], ['#', 26, 41, 6, 2]],
    start: [2, 5],
    goal: [29, 39],
    gims: [{ type: 'roller', art: 'snow', r: 2, x0: 1, x1: 31, y: 22, speed: 2, period: 430 }],
    fixed: [{ type: 'icicle', x: 15, y: 9, rot: 0 }],
  },
  {
    // 横長。枝からぶら下がった丸太がゆれる
    id: 'forest',
    name: '深い森',
    level: 2,
    theme: 'forest',
    w: 64,
    h: 28,
    ops: [['#', 58, 17, 6, 3], ['#', 0, 12, 6, 3], ['#', 22, 3, 20, 1], ['#', 31, 0, 2, 3]],
    start: [61, 16],
    goal: [2, 11],
    gims: [{ type: 'swing', px: 32, py: 4, len: 13, w: 4, amp: 1.0, period: 330 }],
  },
  {
    // 縦長。下から上へ。プレス機の上に乗って登る（下にいるとつぶされる）
    id: 'night',
    name: '夜の塔',
    level: 3,
    theme: 'night',
    w: 30,
    h: 50,
    ops: [['#', 11, 45, 8, 2], ['#', 11, 4, 8, 1]],
    start: [14, 44],
    goal: [14, 3],
    gims: [
      { type: 'crusher', x: 3, w: 3, h: 2, top: 30, bottom: 42, period: 280 },
      { type: 'crusher', x: 24, w: 3, h: 2, top: 18, bottom: 32, period: 280, phase: 140 },
      { type: 'crusher', x: 13.5, w: 3, h: 2, top: 7, bottom: 20, period: 300, phase: 70 },
    ],
  },
  {
    // 縦長。動く浮き島を乗りついで上へ
    id: 'islands',
    name: '浮遊島',
    level: 3,
    theme: 'sky',
    w: 36,
    h: 46,
    ops: [['#', 0, 40, 6, 2], ['#', 30, 6, 6, 2]],
    start: [2, 39],
    goal: [33, 5],
    gims: [
      { type: 'drift', art: 'island', x: 8, y: 37, w: 6, dx: 0, dy: -9, period: 540 },
      { type: 'drift', art: 'island', x: 14, y: 24, w: 6, dx: 11, dy: 0, period: 620, phase: 200 },
      { type: 'drift', art: 'island', x: 20, y: 17, w: 5, dx: 0, dy: -7, period: 500, phase: 120 },
    ],
  },
  {
    // とても横長。トロッコが長いレールを往復。大岩も転がってくる
    id: 'mine',
    name: '地底の坑道',
    level: 3,
    theme: 'cave',
    w: 72,
    h: 26,
    ops: [['#', 0, 0, 72, 2], ['#', 66, 8, 6, 2], ['#', 0, 20, 6, 2]],
    start: [69, 7],
    goal: [2, 19],
    gims: [
      { type: 'drift', art: 'cart', x: 58, y: 12, w: 4, dx: -50, dy: 0, period: 940 },
      { type: 'roller', art: 'rock', r: 1.6, x0: 72, x1: 0, y: 19, speed: 2.4, period: 520, track: true },
    ],
  },
  {
    // 縦長。エレベーターで上へ。大丸ノコと杭
    id: 'factory',
    name: '歯車工場',
    level: 4,
    theme: 'factory',
    w: 32,
    h: 44,
    ops: [['#', 0, 38, 6, 2], ['#', 26, 5, 6, 2]],
    start: [2, 37],
    goal: [29, 4],
    gims: [
      { type: 'drift', art: 'elevator', x: 14, y: 36, w: 3, dx: 0, dy: -24, period: 660 },
      { type: 'bigsaw', x0: 2, y0: 22, x1: 30, y1: 22, r: 1.8, period: 440 },
      { type: 'piston', x: 32, y: 13, len: 9, dir: -1, period: 200 },
      { type: 'piston', x: 0, y: 29, len: 9, dir: 1, period: 200, phase: 100 },
    ],
  },
  {
    // 横長。下は溶岩（満ち引き）。火の玉が跳ねる
    id: 'fortress',
    name: '溶岩の砦',
    level: 4,
    theme: 'lava',
    w: 64,
    h: 26,
    ops: [['#', 0, 16, 6, 10], ['#', 58, 7, 6, 19], ['#', 0, 25, 64, 1]],
    start: [2, 15],
    goal: [61, 6],
    gims: [
      { type: 'tide', kind: 'L', low: 23, high: 18, period: 900 },
      { type: 'fireball', x: 16, base: 26, height: 14, period: 170 },
      { type: 'fireball', x: 31, base: 26, height: 17, period: 170, phase: 60 },
      { type: 'fireball', x: 46, base: 26, height: 15, period: 170, phase: 115 },
    ],
  },
  {
    // 縦にも横にも広い。重力が弱い。まん中の岩のまわりを隕石が回る
    id: 'moon',
    name: '月面基地',
    level: 5,
    theme: 'space',
    w: 56,
    h: 40,
    mods: { gravity: 0.62, fall: 0.75 },
    ops: [['#', 50, 33, 6, 2], ['#', 0, 5, 6, 2], ['#', 26, 20, 4, 1]],
    start: [53, 32],
    goal: [2, 4],
    gims: [
      { type: 'orbit', cx: 28, cy: 20.5, R: 9, n: 4, r: 1.4, period: 720 },
      { type: 'drift', art: 'rock', x: 40, y: 27, w: 4, dx: 0, dy: -7, period: 560 },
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
