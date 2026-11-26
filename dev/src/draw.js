// 淡い手描き風の描画（輪郭線なし・くすんだ色・クレヨンの斜線のかげ）
// ゆらぎは座標から決まる乱数で作るので、毎フレーム同じ形になる（チラつかない）
import { TILE, COLS, ROWS, VIEW_W, VIEW_H, P } from './physics.js';

// 絵は画面の細かさに合わせて描く（ゲームの座標は 480×272）。背景と地形は作り置きする
let SCALE = 2;
export function setScale(s) {
  const k = Math.max(1, Math.min(4, Math.round(s * 2) / 2));
  if (k !== SCALE) {
    SCALE = k;
    bgKey = '';
    terrainKey = '';
  }
}

// 座標から決まる乱数
export function hash(a, b = 0, c = 0) {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const PAL = {
  sky0: '#d9e7ee',
  sky1: '#f3efe7',
  hill: 'rgba(176,200,186,0.5)',
  cloud: 'rgba(255,255,255,0.75)',
  ground: '#d6bf9f',
  groundShade: '#a68b6a',
  grass: '#b8cf9c',
  grassLine: 'rgba(120,150,100,0.5)',
  plank: '#dcc3a0',
  plankLine: 'rgba(150,120,90,0.45)',
  text: 'rgba(70,64,72,0.8)',
  // ワナは見落とさないように少しだけ濃く
  danger: '#8f96a3',
  dangerLight: '#b7bcc6',
  dangerRed: '#c97b74',
};

// ステージのテーマごとの色
export const THEMES = {
  meadow: { sky0: '#d9e7ee', sky1: '#f3efe7', hill: 'rgba(176,200,186,0.5)', ground: '#d6bf9f', shade: '#a68b6a', top: '#b8cf9c', topLine: 'rgba(120,150,100,0.5)' },
  beach: { sky0: '#d6e8f0', sky1: '#f6efe2', hill: 'rgba(160,196,206,0.5)', ground: '#e6d4b2', shade: '#b9a07a', top: '#efe2c4', topLine: 'rgba(170,150,110,0.4)' },
  snow: { sky0: '#dfe6ee', sky1: '#f2f2f2', hill: 'rgba(190,200,215,0.6)', ground: '#c9ced8', shade: '#9aa2b1', top: '#f4f6f8', topLine: 'rgba(160,170,185,0.5)' },
  cave: { sky0: '#cfc7c9', sky1: '#e6dfd8', hill: 'rgba(160,150,150,0.45)', ground: '#b8a79a', shade: '#857466', top: '#c9bcae', topLine: 'rgba(120,105,95,0.5)' },
  night: { sky0: '#b9bfd4', sky1: '#ddd9e3', hill: 'rgba(150,150,180,0.45)', ground: '#a9a3b8', shade: '#7c768e', top: '#c3c9d8', topLine: 'rgba(110,110,140,0.5)' },
  space: { sky0: '#c4c3d6', sky1: '#e4e0e8', hill: 'rgba(170,160,200,0.35)', ground: '#b4b2c4', shade: '#86839b', top: '#d1cfe0', topLine: 'rgba(120,115,150,0.5)' },
  lava: { sky0: '#e6d3c8', sky1: '#f2e6dc', hill: 'rgba(200,160,150,0.45)', ground: '#b9a093', shade: '#8a7064', top: '#d3b9a8', topLine: 'rgba(150,110,95,0.5)' },
  forest: { sky0: '#d7e3dc', sky1: '#eef0e6', hill: 'rgba(150,180,160,0.55)', ground: '#c7b394', shade: '#98845f', top: '#a9c39a', topLine: 'rgba(100,130,90,0.5)' },
  factory: { sky0: '#d8dadf', sky1: '#ecebe8', hill: 'rgba(170,175,185,0.5)', ground: '#b8bcc4', shade: '#8a8f99', top: '#cdd0d6', topLine: 'rgba(120,125,135,0.5)' },
  sky: { sky0: '#d4e4f2', sky1: '#f4f1ea', hill: 'rgba(200,215,230,0.6)', ground: '#dfd2c2', shade: '#b3a28e', top: '#e9e4dc', topLine: 'rgba(160,150,135,0.45)' },
};

// ---- 基本の形 ----
/** ゆらゆらした丸（手描きの丸） */
export function blob(g, cx, cy, rx, ry, seed = 0, n = 16, amp = 0.06) {
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const k = i % n;
    const a = (k / n) * Math.PI * 2;
    const j = 1 + (hash(seed, k) - 0.5) * amp * 2;
    const x = cx + Math.cos(a) * rx * j;
    const y = cy + Math.sin(a) * ry * j;
    if (i === 0) g.moveTo(x, y);
    else {
      const pa = ((k - 0.5) / n) * Math.PI * 2;
      const pj = 1 + (hash(seed, k + 99) - 0.5) * amp * 2;
      g.quadraticCurveTo(cx + Math.cos(pa) * rx * pj * 1.02, cy + Math.sin(pa) * ry * pj * 1.02, x, y);
    }
  }
  g.closePath();
}
/** ゆらゆらした多角形 */
export function poly(g, pts, seed = 0, amp = 0.8) {
  g.beginPath();
  pts.forEach(([x, y], i) => {
    const jx = x + (hash(seed, i, 1) - 0.5) * amp * 2;
    const jy = y + (hash(seed, i, 2) - 0.5) * amp * 2;
    if (i === 0) g.moveTo(jx, jy);
    else g.lineTo(jx, jy);
  });
  g.closePath();
}
/** 塗った形の中に、クレヨンの斜線のかげ */
export function hatch(g, x, y, w, h, color, step = 4, alpha = 0.22, seed = 0) {
  g.save();
  g.clip();
  g.strokeStyle = color;
  g.globalAlpha = alpha;
  g.lineWidth = 1;
  g.beginPath();
  for (let i = -h; i < w; i += step) {
    const j = (hash(seed, i) - 0.5) * 1.5;
    g.moveTo(x + i + j, y + h);
    g.lineTo(x + i + h + j, y);
  }
  g.stroke();
  g.restore();
}

// ---- 背景 ----
let bgCache = null;
let bgKey = '';
export function drawBackground(g, theme) {
  const T = THEMES[theme] || THEMES.meadow;
  if (bgKey !== theme || !bgCache) {
    bgKey = theme;
    bgCache = document.createElement('canvas');
    bgCache.width = VIEW_W * SCALE;
    bgCache.height = VIEW_H * SCALE;
    const b = bgCache.getContext('2d');
    b.scale(SCALE, SCALE);
    const sky = b.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, T.sky0);
    sky.addColorStop(1, T.sky1);
    b.fillStyle = sky;
    b.fillRect(0, 0, VIEW_W, VIEW_H);
    // 紙のざらつき
    for (let i = 0; i < 2600; i++) {
      b.fillStyle = `rgba(120,100,80,${hash(i, 7) * 0.035})`;
      b.fillRect(hash(i, 1) * VIEW_W, hash(i, 2) * VIEW_H, 1, 1);
    }
    // 雲
    for (let k = 0; k < 4; k++) {
      const cx = 40 + k * 130 + hash(k, 3) * 40;
      const cy = 26 + hash(k, 4) * 40;
      b.fillStyle = 'rgba(255,255,255,0.7)';
      for (const [dx, dy, r] of [
        [0, 0, 16],
        [15, -7, 13],
        [30, 0, 14],
        [15, 5, 13],
      ]) {
        blob(b, cx + dx, cy + dy, r, r * 0.72, k * 10 + dx);
        b.fill();
      }
    }
    // 遠くの丘
    b.fillStyle = T.hill;
    b.beginPath();
    b.moveTo(0, VIEW_H);
    for (let x = 0; x <= VIEW_W; x += 8) b.lineTo(x, 170 - 26 * Math.sin(x / 80 + theme.length) - 10 * Math.sin(x / 31));
    b.lineTo(VIEW_W, VIEW_H);
    b.fill();
  }
  g.drawImage(bgCache, 0, 0, VIEW_W, VIEW_H);
}

// ---- 地形（# のつながった形をまとめて描く） ----
let terrainCache = null;
let terrainKey = '';
export function drawTerrain(g, stage) {
  const key = stage.def.id + '|' + stage.grid.map((r) => r.join('')).join('');
  if (key !== terrainKey) {
    terrainKey = key;
    terrainCache = document.createElement('canvas');
    terrainCache.width = VIEW_W * SCALE;
    terrainCache.height = VIEW_H * SCALE;
    const t = terrainCache.getContext('2d');
    t.scale(SCALE, SCALE);
    const T = THEMES[stage.def.theme] || THEMES.meadow;
    const solid = (x, y) => y >= 0 && y < ROWS && x >= 0 && x < COLS && stage.grid[y][x] === '#';
    // 1) 土の部分：各マスを少しはみ出して塗る（つながって1つのかたまりに見える）
    t.fillStyle = 'rgba(110,95,80,0.08)';
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (solid(x, y)) t.fillRect(x * TILE + 3, y * TILE + 4, TILE, TILE);
    t.fillStyle = T.ground;
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) {
        if (!solid(x, y)) continue;
        const l = solid(x - 1, y) ? 0 : (hash(x, y, 1) - 0.5) * 1.6;
        const r = solid(x + 1, y) ? 0 : (hash(x, y, 2) - 0.5) * 1.6;
        t.fillRect(x * TILE + l - 0.5, y * TILE - 0.5, TILE - l + r + 1, TILE + 1);
      }
    // 2) 斜線のかげ（土の中だけ）
    t.save();
    t.beginPath();
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (solid(x, y) && solid(x, y - 1)) t.rect(x * TILE, y * TILE, TILE, TILE);
    t.clip();
    t.strokeStyle = T.shade;
    t.globalAlpha = 0.2;
    t.lineWidth = 0.8;
    t.beginPath();
    for (let i = -VIEW_H; i < VIEW_W; i += 5) {
      t.moveTo(i, VIEW_H);
      t.lineTo(i + VIEW_H, 0);
    }
    t.stroke();
    t.restore();
    // 3) 上の面（草・砂・雪など）
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) {
        if (!solid(x, y) || solid(x, y - 1)) continue;
        const x0 = x * TILE - (solid(x - 1, y) ? 0 : 1.5);
        const x1 = (x + 1) * TILE + (solid(x + 1, y) ? 0 : 1.5);
        t.fillStyle = T.top;
        t.beginPath();
        t.moveTo(x0, y * TILE + 4.5);
        t.lineTo(x0, y * TILE - 0.5 + (hash(x, y, 3) - 0.5));
        t.lineTo(x1, y * TILE - 0.5 + (hash(x + 1, y, 3) - 0.5));
        t.lineTo(x1, y * TILE + 4.5);
        t.closePath();
        t.fill();
        t.strokeStyle = T.topLine;
        t.lineWidth = 0.8;
        t.beginPath();
        for (let k = 2; k < TILE; k += 4) {
          t.moveTo(x * TILE + k, y * TILE + 4);
          t.lineTo(x * TILE + k + 1, y * TILE + 1.5 + hash(x, k) * 1.5);
        }
        t.stroke();
      }
    // 4) すり抜け足場（木の板）
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) if (stage.grid[y][x] === '=') drawPlankCell(t, x * TILE, y * TILE, hash(x, y));
    // 5) 地形のトゲ
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (stage.grid[y][x] === '^') drawSpikes(t, x * TILE, y * TILE, 0, x * 31 + y);
  }
  g.drawImage(terrainCache, 0, 0, VIEW_W, VIEW_H);
}

export function drawPlankCell(g, x, y, s = 0) {
  g.fillStyle = PAL.plank;
  poly(
    g,
    [
      [x - 0.5, y],
      [x + TILE + 0.5, y],
      [x + TILE + 0.5, y + 5],
      [x - 0.5, y + 5],
    ],
    s * 100,
    0.4
  );
  g.fill();
  g.strokeStyle = PAL.plankLine;
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(x + 7 + s * 3, y + 1);
  g.lineTo(x + 7 + s * 3, y + 4);
  g.stroke();
}

/** トゲ（rot: 0上向き 1右 2下 3左） */
export function drawSpikes(g, x, y, rot = 0, seed = 0) {
  g.save();
  g.translate(x + TILE / 2, y + TILE / 2);
  g.rotate((rot * Math.PI) / 2);
  g.fillStyle = PAL.dangerLight;
  for (let i = 0; i < 3; i++) {
    poly(
      g,
      [
        [-8 + i * 5.33, 8],
        [-8 + i * 5.33 + 2.66, -1],
        [-8 + (i + 1) * 5.33, 8],
      ],
      seed + i,
      0.3
    );
    g.fill();
  }
  // 先のほうを濃く（危ないところがすぐ分かるように）
  g.fillStyle = PAL.danger;
  for (let i = 0; i < 3; i++) {
    poly(
      g,
      [
        [-8 + i * 5.33 + 1.4, 3],
        [-8 + i * 5.33 + 2.66, -1],
        [-8 + i * 5.33 + 3.9, 3],
      ],
      seed + i + 9,
      0.2
    );
    g.fill();
  }
  g.restore();
}

export function drawFlag(g, x, y, t) {
  // x,y：旗のマス（下端）。棒と旗
  g.fillStyle = '#a89e95';
  g.fillRect(x + 4, y - 30, 1.6, 30);
  const w = Math.sin(t / 10) * 1.2;
  g.fillStyle = '#e4a3a3';
  g.beginPath();
  g.moveTo(x + 5.5, y - 30);
  g.quadraticCurveTo(x + 12, y - 30 + w, x + 18, y - 28 + w);
  g.lineTo(x + 14, y - 25);
  g.lineTo(x + 18, y - 21 - w);
  g.quadraticCurveTo(x + 12, y - 22 - w, x + 5.5, y - 20);
  g.closePath();
  g.fill();
}
export function drawStartPad(g, x, y) {
  g.fillStyle = 'rgba(255,255,255,0.45)';
  blob(g, x + 8, y + 15, 14, 2.4, 3);
  g.fill();
}

// ---- 名前 ----
export function drawName(g, text, x, y, me = false) {
  g.font = `${me ? 'bold ' : ''}7px "Zen Maru Gothic", "Hiragino Maru Gothic ProN", sans-serif`;
  g.textAlign = 'center';
  g.fillStyle = 'rgba(255,255,255,0.55)';
  const w = g.measureText(text).width;
  g.fillRect(x - w / 2 - 2, y - 7, w + 4, 9);
  g.fillStyle = me ? 'rgba(90,70,60,0.95)' : PAL.text;
  g.fillText(text, x, y);
}
