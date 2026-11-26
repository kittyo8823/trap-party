// 描画の土台：フラットなベクター調（くっきりした形・細い輪郭・空気遠近法で奥行き）
// 乱れは座標から決まる乱数で作るので、毎フレーム同じ形になる（チラつかない）
import { TILE, VIEW_W, VIEW_H } from './physics.js';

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
export const getScale = () => SCALE;

// 座標から決まる乱数
export function hash(a, b = 0, c = 0) {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// 輪郭は使わない（INK は透明）。細かい線が必要なところは DETAIL
export const INK = 'rgba(0,0,0,0)';
export const DETAIL = '#4a4450';
export const PAL = {
  text: '#ffffff',
  danger: '#5d6270',
  dangerLight: '#c9ced8',
  dangerRed: '#d8463c',
  metal: '#a9b1bc',
  metalD: '#6d7581',
  wood: '#c99a62',
  woodD: '#8e6539',
  woodL: '#e2b97f',
};

// 色を混ぜる（空気遠近法：遠いものほど空の色に近づける）
function hex(c) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mix(a, b, k) {
  const A = hex(a);
  const B = hex(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`;
}

// ステージのテーマ：空・背景の層・地形の素材
export const THEMES = {
  meadow: { sky: ['#6cc6e6', '#d9f4f1'], haze: '#d9f4f1', far: '#6d93b5', mid: '#5f8f7e', band: '#3f7457', near: '#5f9a4c', prop: 'windmill', sun: 'sun', clouds: 1, t: { cap: 'grass', capC: '#79b84f', capD: '#4f8a35', body: '#9d7650', bodyD: '#6f5036', bodyL: '#bb946a', pat: 'soil' } },
  beach: { sky: ['#4fb6e3', '#f4e8cc'], haze: '#f0ead6', far: '#7aa3bd', mid: '#3a9fb8', band: '#3c7f6c', near: '#d8bf86', prop: 'lighthouse', sun: 'sun', sea: '#46a9c2', clouds: 1, t: { cap: 'sand', capC: '#f0dba2', capD: '#cfae6b', body: '#d29a5c', bodyD: '#a06c3a', bodyL: '#e7b97f', pat: 'strata' } },
  snow: { sky: ['#86b6dc', '#eef4f8'], haze: '#eef4f8', far: '#9fb3cf', mid: '#8199b5', band: '#4f6c80', near: '#d7e3ee', prop: 'pines-snow', sun: 'pale', clouds: 1, t: { cap: 'snow', capC: '#ffffff', capD: '#c8d8ea', body: '#7f93ad', bodyD: '#596a83', bodyL: '#a3b4c9', pat: 'rock', ice: true } },
  cave: { sky: ['#231f29', '#3f3640'], haze: '#3f3640', far: '#2e2933', mid: '#3a3238', band: '#2a2329', near: '#4a3e3f', prop: 'crystals', sun: null, clouds: 0, dark: true, t: { cap: 'none', capC: '#9a8a7a', capD: '#6c5e52', body: '#86786a', bodyD: '#5a4f45', bodyL: '#a3937f', pat: 'brick' } },
  night: { sky: ['#17203f', '#4a5784'], haze: '#4a5784', far: '#2f3b66', mid: '#25315a', band: '#1b2546', near: '#2c3658', prop: 'tower', sun: 'moon', clouds: 1, dark: true, t: { cap: 'stone', capC: '#8e93a8', capD: '#5f647a', body: '#757a92', bodyD: '#4e5269', bodyL: '#9297ad', pat: 'brick' } },
  space: { sky: ['#0b0d22', '#2d2554'], haze: '#2d2554', far: '#3b3468', mid: '#2a2550', band: '#1c1a3a', near: '#433d6b', prop: 'planet', sun: 'stars', clouds: 0, dark: true, t: { cap: 'dust', capC: '#cbc6d6', capD: '#9893ab', body: '#8f8aa3', bodyD: '#66617c', bodyL: '#aaa5bd', pat: 'crater' } },
  lava: { sky: ['#3d1c22', '#d4704a'], haze: '#c96a48', far: '#6b3330', mid: '#4f2626', band: '#381b1d', near: '#5a2e28', prop: 'volcano', sun: 'ember', clouds: 0, dark: true, t: { cap: 'basalt', capC: '#4d3f3f', capD: '#2f2526', body: '#5c4a47', bodyD: '#3b2e2c', bodyL: '#76605b', pat: 'brick' } },
  forest: { sky: ['#7fc9b8', '#e7f2d2'], haze: '#e1efd2', far: '#6f9e93', mid: '#3f7d62', band: '#2c5c46', near: '#3d6e45', prop: 'bigtrees', sun: 'sun', clouds: 1, t: { cap: 'moss', capC: '#69a447', capD: '#457a30', body: '#6c4f3a', bodyD: '#4a3426', bodyL: '#8b6a4f', pat: 'soil' } },
  factory: { sky: ['#8ea6b8', '#e2e1da'], haze: '#dcdcd4', far: '#8696a4', mid: '#6d7c89', band: '#4f5b66', near: '#6b6f73', prop: 'chimneys', sun: 'pale', clouds: 1, t: { cap: 'metal', capC: '#b8c0ca', capD: '#7f8893', body: '#8a929c', bodyD: '#5e6670', bodyL: '#a7afb9', pat: 'plate' } },
  sky: { sky: ['#4fa9ea', '#dff3ff'], haze: '#dff3ff', far: '#a9cfe9', mid: '#86b7d8', band: '#6f9fc0', near: '#ffffff', prop: 'islands', sun: 'sun', clouds: 2, t: { cap: 'grass', capC: '#86c25a', capD: '#5a9440', body: '#a39684', bodyD: '#776b5c', bodyL: '#c0b4a2', pat: 'rock', float: true } },
};

// ---- 基本の形 ----
/** 丸（少しだけゆらぎ） */
export function blob(g, cx, cy, rx, ry, seed = 0, n = 16, amp = 0.02) {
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
      g.quadraticCurveTo(cx + Math.cos(pa) * rx * 1.02 * j, cy + Math.sin(pa) * ry * 1.02 * j, x, y);
    }
  }
  g.closePath();
}
/** 多角形 */
export function poly(g, pts, seed = 0, amp = 0) {
  g.beginPath();
  pts.forEach(([x, y], i) => {
    const jx = x + (amp ? (hash(seed, i, 1) - 0.5) * amp * 2 : 0);
    const jy = y + (amp ? (hash(seed, i, 2) - 0.5) * amp * 2 : 0);
    if (i === 0) g.moveTo(jx, jy);
    else g.lineTo(jx, jy);
  });
  g.closePath();
}
/** 角の丸い四角 */
export function rrect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}
/** 塗り＋細い輪郭 */
export function fillInk(g, fill) {
  g.fillStyle = fill;
  g.fill();
}
/** 互換用：影の斜線（今はうすい塗りで代用） */
export function hatch(g, x, y, w, h, color, step = 4, alpha = 0.22) {
  g.save();
  g.clip();
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
  g.restore();
}

// ---- 背景（奥行きのある層。手前の層ほど大きく動く） ----
const PAD = 28; // 横にずらせる幅
let bgLayers = null;
let bgKey = '';
function layerCanvas() {
  const c = document.createElement('canvas');
  c.width = (VIEW_W + PAD * 2) * SCALE;
  c.height = VIEW_H * SCALE;
  const b = c.getContext('2d');
  b.scale(SCALE, SCALE);
  b.translate(PAD, 0);
  return [c, b];
}
// 山なみ（とがった or なだらか）
function ridge(b, base, amp, seed, sharp, color, step = 6) {
  b.fillStyle = color;
  b.beginPath();
  b.moveTo(-PAD, VIEW_H);
  for (let x = -PAD; x <= VIEW_W + PAD; x += step) {
    let y = base;
    if (sharp) {
      // 三角の峰を重ねる
      let m = 0;
      for (let k = 0; k < 7; k++) {
        const px = -PAD + hash(seed, k) * (VIEW_W + PAD * 2);
        const h = amp * (0.45 + hash(seed, k, 1) * 0.55);
        const w = 70 + hash(seed, k, 2) * 90;
        m = Math.max(m, h * (1 - Math.abs(x - px) / w));
      }
      y = base - m + Math.sin(x * 0.13 + seed) * 1.5;
    } else y = base - amp * (0.5 + 0.5 * Math.sin(x / 60 + seed)) - amp * 0.35 * Math.sin(x / 23 + seed * 2);
    b.lineTo(x, y);
  }
  b.lineTo(VIEW_W + PAD, VIEW_H);
  b.closePath();
  b.fill();
}
// とがった針葉樹の列
function pineRow(b, base, h, seed, color, gap = 9, snow = false) {
  b.fillStyle = color;
  for (let x = -PAD; x < VIEW_W + PAD; x += gap * (0.7 + hash(seed, x) * 0.6)) {
    const th = h * (0.6 + hash(seed, x, 1) * 0.6);
    const w = th * 0.32;
    const y = base + hash(seed, x, 2) * 4;
    b.beginPath();
    b.moveTo(x, y - th);
    b.lineTo(x + w, y);
    b.lineTo(x - w, y);
    b.closePath();
    b.fill();
    if (snow) {
      b.fillStyle = 'rgba(255,255,255,0.75)';
      b.beginPath();
      b.moveTo(x, y - th);
      b.lineTo(x + w * 0.35, y - th * 0.62);
      b.lineTo(x - w * 0.35, y - th * 0.62);
      b.closePath();
      b.fill();
      b.fillStyle = color;
    }
  }
  b.fillRect(-PAD, base + 2, VIEW_W + PAD * 2, VIEW_H);
}
// 丸い木の列
function roundTrees(b, base, r, seed, color) {
  b.fillStyle = color;
  for (let x = -PAD; x < VIEW_W + PAD; x += r * (1.1 + hash(seed, x) * 0.8)) {
    const rr = r * (0.7 + hash(seed, x, 1) * 0.6);
    b.beginPath();
    b.arc(x, base - rr * 0.6, rr, 0, Math.PI * 2);
    b.fill();
  }
  b.fillRect(-PAD, base - 2, VIEW_W + PAD * 2, VIEW_H);
}
function cloud(b, x, y, s, color) {
  // ひとつの形として1回で塗る（重なりで濃くならない）
  b.fillStyle = color;
  b.beginPath();
  for (const [dx, dy, r] of [
    [0, 0, 9],
    [10, -5, 11],
    [22, -2, 9],
    [31, 2, 7],
    [-9, 3, 6],
  ]) {
    b.moveTo(x + dx * s + r * s, y + dy * s);
    b.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
  }
  b.rect(x - 9 * s, y + 2 * s, 40 * s, 7 * s);
  b.fill('nonzero');
}

function buildBackground(theme) {
  const T = THEMES[theme] || THEMES.meadow;
  const H = T.haze;
  const layers = [];
  // 0) 空（動かない）
  {
    const [c, b] = layerCanvas();
    const sky = b.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, T.sky[0]);
    sky.addColorStop(1, T.sky[1]);
    b.fillStyle = sky;
    b.fillRect(-PAD, 0, VIEW_W + PAD * 2, VIEW_H);
    if (T.sun === 'stars' || T.dark) {
      for (let i = 0; i < (T.sun === 'stars' ? 220 : 90); i++) {
        const a = hash(i, 9) * (T.sun === 'stars' ? 0.9 : 0.55);
        b.fillStyle = `rgba(255,255,240,${a})`;
        const s = hash(i, 8) < 0.1 ? 1.4 : 0.8;
        b.fillRect(-PAD + hash(i, 1) * (VIEW_W + PAD * 2), hash(i, 2) * VIEW_H * 0.7, s, s);
      }
    }
    if (T.sun === 'sun') {
      const sg = b.createRadialGradient(380, 46, 4, 380, 46, 70);
      sg.addColorStop(0, 'rgba(255,253,230,0.95)');
      sg.addColorStop(0.2, 'rgba(255,250,215,0.55)');
      sg.addColorStop(1, 'rgba(255,250,215,0)');
      b.fillStyle = sg;
      b.fillRect(300, -30, 160, 160);
    } else if (T.sun === 'moon') {
      b.fillStyle = 'rgba(240,236,210,0.12)';
      b.beginPath();
      b.arc(370, 52, 34, 0, Math.PI * 2);
      b.fill();
      b.fillStyle = '#efe9cf';
      b.beginPath();
      b.arc(370, 52, 17, 0, Math.PI * 2);
      b.fill();
      b.fillStyle = 'rgba(180,170,140,0.35)';
      for (const [dx, dy, r] of [
        [-5, -4, 3.5],
        [6, 4, 2.5],
        [-2, 8, 2],
      ]) {
        b.beginPath();
        b.arc(370 + dx, 52 + dy, r, 0, Math.PI * 2);
        b.fill();
      }
    } else if (T.sun === 'ember') {
      for (let i = 0; i < 70; i++) {
        b.fillStyle = `rgba(255,${150 + hash(i, 3) * 80},80,${hash(i, 4) * 0.7})`;
        b.fillRect(-PAD + hash(i, 5) * (VIEW_W + PAD * 2), hash(i, 6) * VIEW_H, 1.2, 1.2);
      }
    }
    if (T.prop === 'planet') {
      b.fillStyle = '#d98f6f';
      b.beginPath();
      b.arc(110, 70, 34, 0, Math.PI * 2);
      b.fill();
      b.fillStyle = 'rgba(120,60,60,0.35)';
      b.beginPath();
      b.arc(122, 80, 34, 0, Math.PI * 2);
      b.fill();
      b.strokeStyle = 'rgba(240,210,180,0.7)';
      b.lineWidth = 2.5;
      b.beginPath();
      b.ellipse(110, 70, 58, 12, -0.25, 0, Math.PI * 2);
      b.stroke();
    }
    layers.push({ c, d: 0 });
  }
  // 1) 遠い層
  {
    const [c, b] = layerCanvas();
    const far = mix(T.far, H, 0.45);
    if (T.clouds) for (let k = 0; k < 4; k++) cloud(b, 20 + k * 130 + hash(k, 3) * 50, 40 + hash(k, 4) * 40, 0.9 + hash(k, 5) * 0.4, T.dark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.6)');
    if (theme === 'cave') {
      // 天井からの鍾乳石
      b.fillStyle = far;
      b.fillRect(-PAD, 0, VIEW_W + PAD * 2, 18);
      for (let x = -PAD; x < VIEW_W + PAD; x += 14) {
        const h = 20 + hash(x, 3) * 50;
        poly(b, [
          [x, 16],
          [x + 7, 16 + h],
          [x + 14, 16],
        ]);
        b.fill();
      }
    }
    if (T.prop === 'islands') {
      b.fillStyle = far;
      for (const [x, y, w] of [
        [60, 110, 50],
        [250, 80, 70],
        [410, 130, 40],
      ]) {
        b.beginPath();
        b.ellipse(x, y, w, 7, 0, 0, Math.PI * 2);
        b.fill();
        poly(b, [
          [x - w * 0.8, y],
          [x, y + w * 0.9],
          [x + w * 0.8, y],
        ]);
        b.fill();
      }
    } else if (theme !== 'cave') ridge(b, 190, 110, theme.length, theme !== 'beach' && theme !== 'forest', far, 4);
    if (theme === 'snow') {
      // 遠い雪山の白い頂（上ほど白く）
      b.save();
      b.globalCompositeOperation = 'source-atop';
      const sg = b.createLinearGradient(0, 70, 0, 150);
      sg.addColorStop(0, 'rgba(255,255,255,0.85)');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      b.fillStyle = sg;
      b.fillRect(-PAD, 0, VIEW_W + PAD * 2, 150);
      b.restore();
    }
    layers.push({ c, d: 0.15 });
  }
  // 2) 中くらいの層
  {
    const [c, b] = layerCanvas();
    const mid = mix(T.mid, H, 0.28);
    if (T.sea) {
      b.fillStyle = mix(T.sea, H, 0.15);
      b.fillRect(-PAD, 176, VIEW_W + PAD * 2, VIEW_H);
      b.fillStyle = 'rgba(255,255,255,0.35)';
      for (let i = 0; i < 40; i++) b.fillRect(-PAD + hash(i, 7) * (VIEW_W + PAD * 2), 180 + hash(i, 8) * 80, 6 + hash(i, 9) * 10, 0.8);
    } else if (T.prop === 'islands') {
      b.fillStyle = mid;
      for (let k = 0; k < 5; k++) cloud(b, -10 + k * 110, 205 + hash(k, 1) * 15, 2.2, mix('#ffffff', H, 0.2));
    } else if (theme === 'cave') {
      b.fillStyle = mid;
      for (let x = -PAD; x < VIEW_W + PAD; x += 30) b.fillRect(x + hash(x, 2) * 10, 60 + hash(x, 3) * 60, 10 + hash(x, 4) * 8, VIEW_H);
    } else ridge(b, 205, 60, theme.length + 3, theme === 'snow' || theme === 'lava' || theme === 'space', mid, 5);
    // テーマの目印
    const P = mix(T.band, H, 0.35);
    b.fillStyle = P;
    if (T.prop === 'windmill') {
      const x = 330;
      const y = 150;
      poly(b, [
        [x - 7, y + 40],
        [x - 4, y],
        [x + 4, y],
        [x + 7, y + 40],
      ]);
      b.fill();
      b.strokeStyle = P;
      b.lineWidth = 3;
      b.beginPath();
      for (let k = 0; k < 4; k++) {
        const a = k * (Math.PI / 2) + 0.4;
        b.moveTo(x, y);
        b.lineTo(x + Math.cos(a) * 24, y + Math.sin(a) * 24);
      }
      b.stroke();
    } else if (T.prop === 'lighthouse') {
      const x = 400;
      poly(b, [
        [x - 8, 180],
        [x - 5, 120],
        [x + 5, 120],
        [x + 8, 180],
      ]);
      b.fill();
      b.fillRect(x - 7, 112, 14, 8);
      b.fillStyle = 'rgba(255,250,200,0.35)';
      poly(b, [
        [x, 116],
        [x - 90, 100],
        [x - 90, 132],
      ]);
      b.fill();
    } else if (T.prop === 'tower') {
      const x = 90;
      b.fillRect(x - 10, 110, 20, 120);
      b.fillRect(x - 14, 104, 28, 10);
      for (let k = 0; k < 4; k++) b.fillRect(x - 14 + k * 8, 98, 4, 6);
      b.fillStyle = 'rgba(255,220,140,0.55)';
      b.fillRect(x - 3, 130, 4, 6);
      b.fillRect(x + 2, 160, 4, 6);
    } else if (T.prop === 'volcano') {
      poly(b, [
        [180, 230],
        [250, 120],
        [280, 120],
        [360, 230],
      ]);
      b.fill();
      b.fillStyle = 'rgba(255,140,70,0.55)';
      poly(b, [
        [250, 120],
        [265, 160],
        [280, 120],
      ]);
      b.fill();
    } else if (T.prop === 'chimneys') {
      for (const [x, h] of [
        [70, 90],
        [100, 70],
        [360, 110],
      ]) {
        b.fillRect(x, 200 - h, 12, h + 40);
        b.fillStyle = 'rgba(255,255,255,0.35)';
        for (let k = 0; k < 4; k++) {
          b.beginPath();
          b.arc(x + 6 + k * 6, 200 - h - 8 - k * 9, 5 + k * 2, 0, Math.PI * 2);
          b.fill();
        }
        b.fillStyle = P;
      }
    } else if (T.prop === 'crystals') {
      for (let k = 0; k < 7; k++) {
        const x = 30 + k * 70 + hash(k, 2) * 30;
        const h = 20 + hash(k, 3) * 30;
        b.fillStyle = `rgba(${130 + k * 10},${180},${220},0.35)`;
        poly(b, [
          [x - 5, 240],
          [x, 240 - h],
          [x + 5, 240],
        ]);
        b.fill();
      }
    }
    layers.push({ c, d: 0.35 });
  }
  // 3) 手前の木や丘（かすみ少なめ）
  {
    const [c, b] = layerCanvas();
    const band = mix(T.band, H, 0.12);
    if (theme === 'meadow' || theme === 'snow') pineRow(b, 236, 34, 5, band, 8, theme === 'snow');
    else if (theme === 'forest') {
      pineRow(b, 230, 60, 6, mix(T.band, H, 0.3), 12);
      roundTrees(b, 250, 18, 8, band);
    } else if (theme === 'beach') {
      // ヤシの木
      for (const x of [40, 70, 440]) {
        b.strokeStyle = band;
        b.lineWidth = 3;
        b.beginPath();
        b.moveTo(x, 260);
        b.quadraticCurveTo(x + 8, 220, x + 4, 190);
        b.stroke();
        b.fillStyle = band;
        for (let k = 0; k < 5; k++) {
          const a = -Math.PI / 2 + (k - 2) * 0.6;
          b.beginPath();
          b.ellipse(x + 4 + Math.cos(a) * 10, 190 + Math.sin(a) * 6 + 4, 12, 3, a, 0, Math.PI * 2);
          b.fill();
        }
      }
    } else if (theme === 'night') pineRow(b, 246, 30, 9, band, 9);
    else if (theme === 'factory') {
      b.fillStyle = band;
      for (let x = -PAD; x < VIEW_W + PAD; x += 40) b.fillRect(x, 220 - hash(x, 1) * 30, 32, 80);
      b.fillStyle = mix('#ffd77a', T.band, 0.4);
      for (let x = -PAD; x < VIEW_W + PAD; x += 40) for (let k = 0; k < 3; k++) b.fillRect(x + 6 + k * 9, 230 - hash(x, 1) * 20, 4, 4);
    } else if (theme === 'lava') ridge(b, 250, 26, 11, true, band, 4);
    else if (theme === 'space') ridge(b, 250, 20, 12, false, band, 4);
    else if (theme === 'cave') ridge(b, 255, 22, 13, true, band, 4);
    layers.push({ c, d: 0.6 });
  }
  return layers;
}

/** 背景。camX：見ている人の位置（0〜480）。手前の層ほどずれて奥行きが出る */
export function drawBackground(g, theme, kx = 0, dropY = 0) {
  if (bgKey !== theme || !bgLayers) {
    bgKey = theme;
    bgLayers = buildBackground(theme);
  }
  const k = Math.max(-1, Math.min(1, kx));
  // dropY：高い所にいるほど遠くの景色が下に下がる（縦の奥行き）
  for (const L of bgLayers) g.drawImage(L.c, -PAD - k * PAD * L.d, dropY * (L.d ? 0.4 + L.d : 0), VIEW_W + PAD * 2, VIEW_H);
}

// ---- 地形 ----
// 文字：# 地面  I 氷  = すり抜け  ^ トゲ  w 水  L 溶岩
let terrainCache = null;
let terrainKey = '';
export function drawTerrain(g, stage) {
  const Wpx = stage.cols * TILE;
  const Hpx = stage.rows * TILE;
  // カメラが寄っても粗くならないように細かめに作る（ただし大きすぎない）
  const ts = Math.max(1, Math.min(4, SCALE * 1.9, Math.sqrt(10e6 / (Wpx * Hpx))));
  const key = stage.def.id + '|' + ts + '|' + stage.grid.map((r) => r.join('')).join('');
  if (key !== terrainKey) {
    terrainKey = key;
    terrainCache = document.createElement('canvas');
    terrainCache.width = Math.round(Wpx * ts);
    terrainCache.height = Math.round(Hpx * ts);
    const t = terrainCache.getContext('2d');
    t.scale(ts, ts);
    paintTerrain(t, stage);
  }
  g.drawImage(terrainCache, 0, 0, Wpx, Hpx);
}

function paintTerrain(t, stage) {
  const COLS = stage.cols;
  const ROWS = stage.rows;
  const T = (THEMES[stage.def.theme] || THEMES.meadow).t;
  const at = (x, y) => (y >= 0 && y < ROWS && x >= 0 && x < COLS ? stage.grid[y][x] : y >= ROWS ? '#' : '.');
  const solid = (x, y) => {
    const c = at(x, y);
    return c === '#' || c === 'I';
  };
  // 上が空いているところからの深さ（深いほど暗く）
  const depth = (x, y) => {
    let d = 0;
    while (d < 6 && solid(x, y - d - 1)) d++;
    return d;
  };
  // 1) 背景に落ちる影
  t.fillStyle = 'rgba(10,10,30,0.18)';
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (solid(x, y)) t.fillRect(x * TILE + 4, y * TILE + 5, TILE, TILE);
  // 2) 本体
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      if (!solid(x, y)) continue;
      const X = x * TILE;
      const Y = y * TILE;
      if (at(x, y) === 'I') {
        iceCell(t, X, Y, x, y);
        continue;
      }
      const d = depth(x, y);
      t.fillStyle = mix(T.body, T.bodyD, Math.min(1, d / 5) * 0.75);
      t.fillRect(X, Y, TILE, TILE);
      pattern(t, T, X, Y, x, y, d);
    }
  // 3) 輪郭（空いている側にだけ線）
  t.strokeStyle = INK;
  t.lineWidth = 1;
  t.lineCap = 'square';
  t.beginPath();
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      if (!solid(x, y)) continue;
      const X = x * TILE;
      const Y = y * TILE;
      if (!solid(x, y - 1)) {
        t.moveTo(X, Y + 0.5);
        t.lineTo(X + TILE, Y + 0.5);
      }
      if (!solid(x, y + 1)) {
        t.moveTo(X, Y + TILE - 0.5);
        t.lineTo(X + TILE, Y + TILE - 0.5);
      }
      if (!solid(x - 1, y)) {
        t.moveTo(X + 0.5, Y);
        t.lineTo(X + 0.5, Y + TILE);
      }
      if (!solid(x + 1, y)) {
        t.moveTo(X + TILE - 0.5, Y);
        t.lineTo(X + TILE - 0.5, Y + TILE);
      }
    }
  t.stroke();
  // 4) 上の面（草・砂・雪・石のふち）
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      if (at(x, y) !== '#' || solid(x, y - 1)) continue;
      cap(t, T, x, y, solid(x - 1, y) && !solid(x - 1, y - 1), solid(x + 1, y) && !solid(x + 1, y - 1));
    }
  // 5) 浮き島の下のとがり
  if (T.float)
    for (let x = 0; x < COLS; x++)
      for (let y = 0; y < ROWS - 1; y++) {
        if (!solid(x, y) || solid(x, y + 1) || at(x, y + 1) === '^') continue;
        const h = 5 + hash(x, y, 4) * 9;
        t.fillStyle = T.bodyD;
        poly(t, [
          [x * TILE, (y + 1) * TILE - 1],
          [x * TILE + 8 + (hash(x, y) - 0.5) * 6, (y + 1) * TILE + h],
          [(x + 1) * TILE, (y + 1) * TILE - 1],
        ]);
        fillInk(t, T.bodyD, 0.8);
      }
  // 6) すり抜け足場とトゲ
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      const c = at(x, y);
      if (c === '=') drawPlankCell(t, x * TILE, y * TILE, hash(x, y), at(x - 1, y) !== '=', at(x + 1, y) !== '=');
      if (c === '^') drawSpikes(t, x * TILE, y * TILE, 0, x * 31 + y);
    }
}

function pattern(t, T, X, Y, x, y, d) {
  const lite = mix(T.bodyL, T.bodyD, Math.min(1, d / 5) * 0.6);
  const dark = mix(T.bodyD, '#000000', 0.15);
  if (T.pat === 'brick') {
    // 石を積んだ形：段ごとに目地をずらす
    t.strokeStyle = dark;
    t.globalAlpha = 0.55;
    t.lineWidth = 0.8;
    t.beginPath();
    t.moveTo(X, Y + 8);
    t.lineTo(X + TILE, Y + 8);
    const o = y % 2 ? 8 : 0;
    t.moveTo(X + ((4 + o) % 16), Y);
    t.lineTo(X + ((4 + o) % 16), Y + 8);
    t.moveTo(X + ((12 + o) % 16), Y + 8);
    t.lineTo(X + ((12 + o) % 16), Y + 16);
    t.stroke();
    t.globalAlpha = 1;
    t.fillStyle = lite;
    t.globalAlpha = 0.5;
    t.fillRect(X + 1, Y + 1, TILE - 2, 1);
    t.fillRect(X + 1, Y + 9, TILE - 2, 1);
    t.globalAlpha = 1;
    if (hash(x, y, 7) < 0.12) {
      // ひび
      t.strokeStyle = dark;
      t.lineWidth = 0.7;
      t.beginPath();
      t.moveTo(X + 3, Y + 2);
      t.lineTo(X + 7, Y + 6);
      t.lineTo(X + 6, Y + 10);
      t.lineTo(X + 10, Y + 13);
      t.stroke();
    }
  } else if (T.pat === 'plate') {
    t.strokeStyle = dark;
    t.lineWidth = 0.8;
    t.strokeRect(X + 0.5, Y + 0.5, TILE - 1, TILE - 1);
    t.fillStyle = lite;
    t.fillRect(X + 1, Y + 1, TILE - 2, 1.2);
    t.fillStyle = dark;
    for (const [a, b] of [
      [3, 3],
      [12, 3],
      [3, 12],
      [12, 12],
    ])
      t.fillRect(X + a, Y + b, 1.2, 1.2);
  } else if (T.pat === 'strata') {
    t.fillStyle = lite;
    t.globalAlpha = 0.6;
    t.fillRect(X, Y + 5 + ((y * 3) % 4), TILE, 1.5);
    t.fillStyle = dark;
    t.globalAlpha = 0.35;
    t.fillRect(X, Y + 12, TILE, 1);
    t.globalAlpha = 1;
  } else {
    // 土・岩：埋まった小石
    for (let k = 0; k < 2; k++) {
      if (hash(x, y, k + 10) < 0.45) continue;
      const px = X + 3 + hash(x, y, k + 20) * 10;
      const py = Y + 3 + hash(x, y, k + 30) * 10;
      const r = 1.2 + hash(x, y, k) * 1.6;
      t.fillStyle = T.pat === 'soil' ? lite : dark;
      t.beginPath();
      t.ellipse(px, py, r * 1.3, r, 0, 0, Math.PI * 2);
      t.fill();
      if (T.pat === 'crater') {
        t.fillStyle = lite;
        t.beginPath();
        t.ellipse(px + 0.5, py + 0.4, r * 0.9, r * 0.6, 0, 0, Math.PI * 2);
        t.fill();
      }
    }
  }
}

function cap(t, T, x, y, joinL, joinR) {
  const X = x * TILE;
  const Y = y * TILE;
  const x0 = X - (joinL ? 0 : 1.5);
  const x1 = X + TILE + (joinR ? 0 : 1.5);
  if (T.cap === 'none') return;
  if (T.cap === 'stone' || T.cap === 'basalt' || T.cap === 'metal') {
    // ふちの石（濃いめの帯）
    t.fillStyle = T.capD;
    t.fillRect(x0, Y - 1, x1 - x0, 6);
    t.fillStyle = T.capC;
    t.fillRect(x0, Y - 1, x1 - x0, 4);
    if (T.cap === 'metal') {
      t.fillStyle = '#e0b43a';
      for (let k = 0; k < TILE; k += 6) t.fillRect(X + k, Y + 3, 3, 2);
    }
    t.strokeStyle = INK;
    t.lineWidth = 0.9;
    t.beginPath();
    t.moveTo(x0, Y - 1);
    t.lineTo(x1, Y - 1);
    if (!joinL) {
      t.moveTo(x0, Y - 1);
      t.lineTo(x0, Y + 5);
    }
    if (!joinR) {
      t.moveTo(x1, Y - 1);
      t.lineTo(x1, Y + 5);
    }
    t.moveTo(x0, Y + 5);
    t.lineTo(x1, Y + 5);
    t.stroke();
    return;
  }
  // 草・砂・雪・コケ：上にかぶさる層（ふちが少し垂れる）
  const th = T.cap === 'snow' ? 5 : T.cap === 'dust' ? 3 : 4.5;
  t.beginPath();
  t.moveTo(x0, Y - 1.2);
  t.lineTo(x1, Y - 1.2);
  const n = 4;
  for (let k = n; k >= 0; k--) {
    const px = x0 + ((x1 - x0) * k) / n;
    const drip = T.cap === 'grass' || T.cap === 'moss' ? (k % 2 ? 2.2 : 0) * hash(x, k) : T.cap === 'snow' ? hash(x, k, 3) * 2.5 : 0;
    t.lineTo(px, Y + th + drip);
  }
  t.closePath();
  t.fillStyle = T.capC;
  t.fill();
  t.strokeStyle = INK;
  t.lineWidth = 0.9;
  t.stroke();
  // 上面の明るい線と、下のかげ
  t.fillStyle = 'rgba(255,255,255,0.35)';
  t.fillRect(x0 + 0.5, Y - 0.6, x1 - x0 - 1, 1);
  if (T.cap === 'grass' || T.cap === 'moss') {
    t.strokeStyle = T.capD;
    t.lineWidth = 0.8;
    t.beginPath();
    for (let k = 1; k < TILE; k += 3) {
      if (hash(x, k, 5) < 0.4) continue;
      t.moveTo(X + k, Y - 1);
      t.lineTo(X + k + 0.6, Y - 3 - hash(x, k) * 1.6);
    }
    t.stroke();
  }
}

function iceCell(t, X, Y, x, y) {
  t.fillStyle = '#bfe3f2';
  t.fillRect(X, Y, TILE, TILE);
  t.fillStyle = '#9ccbe2';
  t.fillRect(X, Y + 10, TILE, 6);
  t.strokeStyle = 'rgba(255,255,255,0.85)';
  t.lineWidth = 1;
  t.beginPath();
  t.moveTo(X + 3, Y + 9);
  t.lineTo(X + 8, Y + 4);
  if (hash(x, y) < 0.5) {
    t.moveTo(X + 9, Y + 12);
    t.lineTo(X + 12, Y + 9);
  }
  t.stroke();
}

/** 水・溶岩（揺れるので毎フレーム描く） */
export function drawLiquids(g, stage, time) {
  const COLS = stage.cols;
  const ROWS = stage.rows;
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      const c = stage.grid[y][x];
      if (c !== 'w' && c !== 'L') continue;
      const top = !stage.grid[y - 1] || (stage.grid[y - 1][x] !== c);
      const X = x * TILE;
      const Y = y * TILE;
      const lava = c === 'L';
      g.fillStyle = lava ? '#e2582e' : 'rgba(52,140,190,0.82)';
      if (top) {
        g.beginPath();
        g.moveTo(X, Y + TILE);
        for (let k = 0; k <= 4; k++) g.lineTo(X + k * 4, Y + 4 + Math.sin(time * 0.08 + x * 1.7 + k) * 1.3);
        g.lineTo(X + TILE, Y + TILE);
        g.closePath();
        g.fill();
        g.fillStyle = lava ? '#ffb347' : 'rgba(220,245,255,0.8)';
        g.fillRect(X, Y + 4 + Math.sin(time * 0.08 + x * 1.7) * 1.3, TILE, 1.2);
        if (lava && hash(x, Math.floor(time / 40)) < 0.15) {
          g.fillStyle = '#ffd27a';
          g.beginPath();
          g.arc(X + 8, Y + 2 - (time % 40) * 0.2, 1.4, 0, Math.PI * 2);
          g.fill();
        }
      } else g.fillRect(X, Y, TILE, TILE);
    }
}

export function drawPlankCell(g, x, y, s = 0, endL = true, endR = true) {
  g.fillStyle = PAL.wood;
  g.fillRect(x, y, TILE, 5);
  g.fillStyle = PAL.woodL;
  g.fillRect(x, y, TILE, 1.4);
  g.strokeStyle = INK;
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(x, y + 0.4);
  g.lineTo(x + TILE, y + 0.4);
  g.moveTo(x, y + 5);
  g.lineTo(x + TILE, y + 5);
  if (endL) {
    g.moveTo(x + 0.4, y);
    g.lineTo(x + 0.4, y + 5);
  }
  if (endR) {
    g.moveTo(x + TILE - 0.4, y);
    g.lineTo(x + TILE - 0.4, y + 5);
  }
  g.stroke();
  g.strokeStyle = PAL.woodD;
  g.beginPath();
  g.moveTo(x + 6 + s * 4, y + 1.5);
  g.lineTo(x + 6 + s * 4, y + 4);
  g.stroke();
  // 支え
  g.fillStyle = PAL.woodD;
  g.fillRect(x + 7, y + 5, 2, 2);
}

/** トゲ（rot: 0上向き 1右 2下 3左） */
export function drawSpikes(g, x, y, rot = 0) {
  g.save();
  g.translate(x + TILE / 2, y + TILE / 2);
  g.rotate((rot * Math.PI) / 2);
  g.fillStyle = PAL.metalD;
  g.fillRect(-8, 5, 16, 3);
  for (let i = 0; i < 3; i++) {
    const a = -8 + i * 5.33;
    g.beginPath();
    g.moveTo(a, 6);
    g.lineTo(a + 2.66, -4);
    g.lineTo(a + 5.33, 6);
    g.closePath();
    fillInk(g, PAL.dangerLight, 0.7);
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.beginPath();
    g.moveTo(a + 2.66, -3);
    g.lineTo(a + 1.6, 4);
    g.lineTo(a + 2.6, 4);
    g.closePath();
    g.fill();
  }
  g.strokeStyle = INK;
  g.lineWidth = 0.7;
  g.strokeRect(-8, 5.5, 16, 2.5);
  g.restore();
}

export function drawFlag(g, x, y, t) {
  // x,y：旗のマス（下端）。棒と旗
  g.fillStyle = '#5a4d48';
  g.fillRect(x + 3.5, y - 32, 2, 32);
  g.fillStyle = '#e8d48a';
  g.beginPath();
  g.arc(x + 4.5, y - 32.5, 1.8, 0, Math.PI * 2);
  g.fill();
  const w = Math.sin(t / 9) * 1.4;
  g.beginPath();
  g.moveTo(x + 5.5, y - 31);
  g.quadraticCurveTo(x + 12, y - 31 + w, x + 19, y - 29 + w);
  g.lineTo(x + 15, y - 25);
  g.lineTo(x + 19, y - 21 - w);
  g.quadraticCurveTo(x + 12, y - 22 - w, x + 5.5, y - 20);
  g.closePath();
  fillInk(g, '#e0473d', 0.8);
  // 足元の台
  g.fillStyle = '#6b5f5a';
  rrect(g, x - 1, y - 3, 11, 3, 1);
  fillInk(g, '#8a7c74', 0.7);
}
export function drawStartPad(g, x, y) {
  rrect(g, x - 4, y + 13, 24, 3, 1.2);
  fillInk(g, '#6fc1d9', 0.7);
  g.fillStyle = 'rgba(111,193,217,0.18)';
  g.fillRect(x - 3, y - 6, 22, 19);
}

// ---- 名前 ----
export const FONT = '"Yusei Magic", "Hiragino Maru Gothic ProN", sans-serif';
export function drawName(g, text, x, y, me = false) {
  g.font = `7px ${FONT}`;
  g.textAlign = 'center';
  const w = g.measureText(text).width;
  g.fillStyle = me ? 'rgba(242,193,78,0.95)' : 'rgba(246,240,226,0.88)';
  poly(g, [
    [x - w / 2 - 3.5, y - 7.2],
    [x + w / 2 + 3, y - 7.6],
    [x + w / 2 + 3.6, y + 1.8],
    [x - w / 2 - 3, y + 2.2],
  ]);
  g.fill();
  g.fillStyle = '#3b3338';
  g.fillText(text, x, y);
}
