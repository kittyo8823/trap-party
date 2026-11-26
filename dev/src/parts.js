// パーツ（足場・ワナ・アイテム・道具）。マス単位で置き、90度ずつ回せる。
// 見た目・名前はすべてオリジナル。
import { TILE } from './physics.js';
import { blob, poly, hatch, hash, drawSpikes, drawPlankCell, PAL } from './draw.js';

/** マスの並びを回す（0:そのまま 1:右に90度 …） */
export function rotCells(cells, rot) {
  let out = cells.map(([x, y]) => [x, y]);
  for (let i = 0; i < ((rot % 4) + 4) % 4; i++) out = out.map(([x, y]) => [-y, x]);
  // 左上が (0,0) より左上に行かないように寄せる
  const mx = Math.min(...out.map((c) => c[0]));
  const my = Math.min(...out.map((c) => c[1]));
  return out.map(([x, y]) => [x - mx, y - my]);
}

const WOOD = '#d9c3a3';
const WOOD_D = '#a8906f';
const STONE = '#c3bdb4';
const STONE_D = '#8f887e';

function block(g, x, y, w, h, fill, shade, seed) {
  g.fillStyle = 'rgba(90,80,70,0.1)';
  g.fillRect(x + 2, y + 2.5, w, h);
  g.fillStyle = fill;
  poly(
    g,
    [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ],
    seed,
    0.45
  );
  g.fill();
  poly(
    g,
    [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ],
    seed,
    0.45
  );
  hatch(g, x, y + h * 0.45, w, h * 0.55 + 1, shade, 3, 0.28, seed);
  g.fillStyle = 'rgba(255,255,255,0.25)';
  g.fillRect(x + 1, y + 1, w - 2, 1.2);
}

export const PARTS = [
  // ---- 足場 ----
  { id: 'box1', name: '木箱', cat: '足場', cells: [[0, 0]], solid: true, draw: (g, c, s) => cellsBlock(g, c, s, WOOD, WOOD_D) },
  { id: 'box2', name: 'ながい木箱', cat: '足場', cells: [[0, 0], [1, 0]], solid: true, draw: (g, c, s) => cellsBlock(g, c, s, WOOD, WOOD_D) },
  { id: 'box3', name: '石のブロック', cat: '足場', cells: [[0, 0], [1, 0], [2, 0]], solid: true, draw: (g, c, s) => cellsBlock(g, c, s, STONE, STONE_D) },
  { id: 'lblock', name: 'L字ブロック', cat: '足場', cells: [[0, 0], [0, 1], [1, 1]], solid: true, draw: (g, c, s) => cellsBlock(g, c, s, STONE, STONE_D) },
  { id: 'plank', name: 'すりぬけ板', cat: '足場', cells: [[0, 0], [1, 0], [2, 0]], platform: true, noRot: true, draw: (g, c) => c.forEach(([x, y]) => drawPlankCell(g, x * TILE, y * TILE, hash(x, y))) },
  { id: 'ice', name: 'こおり', cat: '足場', cells: [[0, 0], [1, 0]], solid: true, ground: 'ice', draw: (g, c, s) => cellsBlock(g, c, s, '#d4e6ee', '#9fbccb', true) },
  { id: 'honey', name: 'はちみつ', cat: '足場', cells: [[0, 0], [1, 0]], solid: true, ground: 'honey', draw: (g, c, s) => drawHoney(g, c, s) },
  { id: 'conveyor', name: 'ベルトコンベア', cat: '足場', cells: [[0, 0], [1, 0], [2, 0]], solid: true, ground: 'conveyor', flipOnly: true, draw: (g, c, s, t, rot) => drawConveyor(g, c, t, rot) },
  { id: 'spring', name: 'バネ', cat: '足場', cells: [[0, 0]], solid: true, spring: true, draw: (g, c, s, t, rot, st) => drawSpring(g, c, rot, st) },
  // ---- ワナ ----
  { id: 'spikes', name: 'トゲ', cat: 'ワナ', cells: [[0, 0]], hazard: 'spikes', draw: (g, c, s, t, rot) => c.forEach(([x, y]) => drawSpikes(g, x * TILE, y * TILE, rot, s)) },
  { id: 'saw', name: 'まわるノコギリ', cat: 'ワナ', cells: [[0, 0]], hazard: 'saw', noRot: true, draw: (g, c, s, t) => drawSaw(g, c[0], t) },
  { id: 'crossbow', name: '矢の発射台', cat: 'ワナ', cells: [[0, 0]], solid: true, shooter: 'arrow', draw: (g, c, s, t, rot) => drawShooter(g, c[0], rot) },
  // ---- アイテム ----
  { id: 'coin', name: 'コイン', cat: 'アイテム', cells: [[0, 0]], item: 'coin', noRot: true, draw: (g, c, s, t) => drawCoin(g, c[0], t) },
  { id: 'jetpack', name: 'ジェットパック', cat: 'アイテム', cells: [[0, 0]], item: 'jetpack', noRot: true, draw: (g, c, s, t) => drawJetpack(g, c[0], t) },
  // ---- 道具 ----
  { id: 'bomb', name: 'ばくだん', cat: '道具', cells: [[0, 0]], bomb: 2.5, noRot: true, draw: (g, c, s, t) => drawBomb(g, c[0], t) },
];
export const PART_BY_ID = Object.fromEntries(PARTS.map((p) => [p.id, p]));

/** 置いたパーツが占めるマス（盤面の座標） */
export function partCells(pl) {
  const def = PART_BY_ID[pl.type];
  return rotCells(def.cells, def.noRot ? 0 : pl.rot).map(([x, y]) => [pl.x + x, pl.y + y]);
}

/** パーツを描く（pl：{ type, x, y, rot, uid }、t：時間（コマ）） */
export function drawPart(g, pl, t = 0, st = null) {
  const def = PART_BY_ID[pl.type];
  if (!def) return;
  const cells = partCells(pl);
  def.draw(g, cells, (pl.uid || 0) * 7 + 1, t, pl.rot || 0, st);
}

/** パーツ選び・アイコン用：小さく描く */
export function drawPartIcon(g, type, size) {
  const def = PART_BY_ID[type];
  const cells = rotCells(def.cells, 0);
  const w = Math.max(...cells.map((c) => c[0])) + 1;
  const h = Math.max(...cells.map((c) => c[1])) + 1;
  const k = Math.min(size / (w * TILE + 6), size / (h * TILE + 6), 2.2);
  g.save();
  g.translate(size / 2 - (w * TILE * k) / 2, size / 2 - (h * TILE * k) / 2);
  g.scale(k, k);
  def.draw(g, cells, 3, 20, 0, null);
  g.restore();
}

// ---- それぞれの絵 ----
function cellsBlock(g, cells, seed, fill, shade, shine = false) {
  for (const [x, y] of cells) {
    block(g, x * TILE, y * TILE, TILE, TILE, fill, shade, seed + x * 3 + y);
    if (shine) {
      g.strokeStyle = 'rgba(255,255,255,0.7)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x * TILE + 3, y * TILE + 10);
      g.lineTo(x * TILE + 8, y * TILE + 4);
      g.stroke();
    } else {
      g.fillStyle = 'rgba(120,100,80,0.25)';
      g.fillRect(x * TILE + 3, y * TILE + 3, 1.5, 1.5);
      g.fillRect(x * TILE + TILE - 4.5, y * TILE + 3, 1.5, 1.5);
    }
  }
}
function drawHoney(g, cells, seed) {
  cellsBlock(g, cells, seed, '#e6c98c', '#b8995a');
  g.fillStyle = 'rgba(230,190,110,0.85)';
  for (const [x, y] of cells) {
    for (let k = 0; k < 2; k++) {
      const dx = x * TILE + 3 + k * 7 + hash(x, k) * 3;
      blob(g, dx, y * TILE + TILE + 1.5, 1.6, 2.5 + hash(y, k) * 2, seed + k, 8, 0.05);
      g.fill();
    }
  }
}
function drawConveyor(g, cells, t, rot) {
  const dir = rot === 2 ? -1 : 1;
  for (const [x, y] of cells) block(g, x * TILE, y * TILE + 3, TILE, TILE - 3, '#b9bcc2', '#868a92', x + y);
  const x0 = Math.min(...cells.map((c) => c[0])) * TILE;
  const y0 = cells[0][1] * TILE;
  const w = cells.length * TILE;
  g.fillStyle = '#8d9098';
  g.fillRect(x0, y0, w, 3.5);
  g.fillStyle = 'rgba(255,255,255,0.55)';
  const off = (((t * dir * 0.8) % 6) + 6) % 6;
  for (let i = -6; i < w + 6; i += 6) {
    const xx = x0 + i + off;
    if (xx > x0 && xx < x0 + w - 2) g.fillRect(xx, y0 + 1, 2, 1.2);
  }
  // 向きの矢印
  g.fillStyle = 'rgba(255,255,255,0.6)';
  const cx = x0 + w / 2;
  poly(
    g,
    [
      [cx - 3 * dir, y0 + 7],
      [cx + 3 * dir, y0 + 9.5],
      [cx - 3 * dir, y0 + 12],
    ],
    3,
    0.2
  );
  g.fill();
}
function drawSpring(g, cells, rot, st) {
  const [x, y] = cells[0];
  const squash = st && st.springT ? Math.max(0, 1 - st.springT / 10) : 0;
  g.save();
  g.translate(x * TILE + TILE / 2, y * TILE + TILE / 2);
  g.rotate((rot * Math.PI) / 2);
  block(g, -8, 3, 16, 5, STONE, STONE_D, 9);
  g.strokeStyle = '#a7a39b';
  g.lineWidth = 1.4;
  g.beginPath();
  const top = -6 + squash * 4;
  for (let i = 0; i < 4; i++) {
    const yy = 3 - ((3 - top) * (i + 0.5)) / 4;
    g.moveTo(-4, yy);
    g.lineTo(4, yy - 1);
  }
  g.stroke();
  g.fillStyle = '#d9a7a1';
  blob(g, 0, top - 1.2, 7, 2.2, 4, 12, 0.03);
  g.fill();
  g.restore();
}
function drawSaw(g, [x, y], t) {
  const cx = x * TILE + TILE / 2;
  const cy = y * TILE + TILE / 2;
  g.save();
  g.translate(cx, cy);
  g.rotate(t * 0.25);
  g.fillStyle = PAL.dangerLight;
  g.beginPath();
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const r = i % 2 ? 7.6 : 5.6;
    if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath();
  g.fill();
  g.fillStyle = PAL.danger;
  blob(g, 0, 0, 2.2, 2.2, 1, 8, 0.03);
  g.fill();
  g.restore();
}
function drawShooter(g, [x, y], rot) {
  block(g, x * TILE, y * TILE, TILE, TILE, '#c9b29a', '#987f66', x + y);
  g.save();
  g.translate(x * TILE + TILE / 2, y * TILE + TILE / 2);
  g.rotate((rot * Math.PI) / 2);
  // 右向きが基本（rot 0）
  g.fillStyle = PAL.danger;
  g.fillRect(1, -1.5, 7.5, 3);
  g.fillStyle = PAL.dangerRed;
  poly(
    g,
    [
      [6, -3.5],
      [9.5, 0],
      [6, 3.5],
    ],
    2,
    0.2
  );
  g.fill();
  g.restore();
}
export function drawArrow(g, x, y, dx, dy) {
  g.save();
  g.translate(x, y);
  g.rotate(Math.atan2(dy, dx));
  g.fillStyle = '#9c8f80';
  g.fillRect(-6, -0.6, 10, 1.2);
  g.fillStyle = PAL.dangerRed;
  poly(
    g,
    [
      [3, -2],
      [6.5, 0],
      [3, 2],
    ],
    5,
    0.15
  );
  g.fill();
  g.fillStyle = '#e8e2d6';
  g.fillRect(-7, -1.8, 2, 3.6);
  g.restore();
}
function drawCoin(g, [x, y], t) {
  const cx = x * TILE + TILE / 2;
  const cy = y * TILE + TILE / 2 + Math.sin(t * 0.08) * 1.2;
  const w = Math.abs(Math.cos(t * 0.06)) * 5 + 1;
  g.fillStyle = '#e8cf8a';
  blob(g, cx, cy, w, 5.5, 2, 12, 0.03);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.fillRect(cx - w * 0.3, cy - 3, Math.max(0.8, w * 0.3), 2.5);
}
function drawJetpack(g, [x, y], t) {
  const cx = x * TILE + TILE / 2;
  const cy = y * TILE + TILE / 2 + Math.sin(t * 0.07) * 1;
  g.fillStyle = '#b4bccb';
  blob(g, cx - 2.6, cy, 2.6, 5, 3, 10, 0.04);
  g.fill();
  blob(g, cx + 2.6, cy, 2.6, 5, 4, 10, 0.04);
  g.fill();
  g.fillStyle = '#e4a3a3';
  g.fillRect(cx - 4.5, cy - 1.5, 9, 2.4);
  g.fillStyle = 'rgba(240,200,140,0.8)';
  blob(g, cx - 2.6, cy + 6.5 + Math.sin(t * 0.5), 1.4, 2, 5, 8, 0.1);
  g.fill();
  blob(g, cx + 2.6, cy + 6.5 + Math.cos(t * 0.5), 1.4, 2, 6, 8, 0.1);
  g.fill();
}
function drawBomb(g, [x, y], t) {
  const cx = x * TILE + TILE / 2;
  const cy = y * TILE + TILE / 2 + 1;
  g.fillStyle = '#6f6a73';
  blob(g, cx, cy, 6, 6, 8, 14, 0.03);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.3)';
  blob(g, cx - 2, cy - 2.5, 1.6, 1.2, 2, 8, 0.05);
  g.fill();
  g.strokeStyle = '#a89e95';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(cx + 3, cy - 5);
  g.quadraticCurveTo(cx + 5, cy - 9, cx + 7, cy - 8);
  g.stroke();
  g.fillStyle = t % 10 < 5 ? '#efc07a' : '#e4a3a3';
  blob(g, cx + 7, cy - 8.5, 1.3, 1.3, 9, 8, 0.1);
  g.fill();
}
