// パーツ（足場・ワナ・アイテム・道具）50種。マス単位で置き、90度ずつ回せる。
// 見た目・名前はすべてオリジナル。動くパーツの位置はここの関数で決める（当たり判定と絵で同じものを使う）
import { TILE } from './physics.js';
import { hash, poly, rrect, fillInk, drawSpikes, drawPlankCell, PAL, INK, DETAIL } from './draw.js';

/** マスの並びを回す（0:そのまま 1:右に90度 …） */
export function rotCells(cells, rot) {
  let out = cells.map(([x, y]) => [x, y]);
  for (let i = 0; i < ((rot % 4) + 4) % 4; i++) out = out.map(([x, y]) => [-y, x]);
  const mx = Math.min(...out.map((c) => c[0]));
  const my = Math.min(...out.map((c) => c[1]));
  return out.map(([x, y]) => [x - mx, y - my]);
}
export const DIRS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
/** 置いたパーツごとの時間のずれ（全員の画面で同じ） */
export const phaseOf = (pl, n = 80) => Math.floor(hash(Math.abs(pl.uid) + 7, 3) * n);

// ---- 動くパーツの位置 ----
/** 動く床：2マスの板。rot 0/2 は左右、1/3 は上下に3マス往復 */
export function moverPos(pl, t) {
  const ph = phaseOf(pl, 200);
  const k = (1 - Math.cos(((t + ph) / 200) * Math.PI * 2)) / 2; // 0〜1
  const dist = 3 * TILE * k * (pl.rot >= 2 ? -1 : 1);
  const vert = pl.rot % 2 === 1;
  return { x: pl.x * TILE + (vert ? 0 : dist), y: pl.y * TILE + (vert ? dist : 0), w: TILE * 2, h: 5 };
}
export function pendulumPos(pl, t) {
  const a = Math.sin((t + phaseOf(pl, 180)) * 0.045) * 1.15;
  const L = TILE * 2.6;
  const cx = pl.x * TILE + 8;
  const cy = pl.y * TILE + 8;
  return { cx, cy, x: cx + Math.sin(a) * L, y: cy + Math.cos(a) * L, a };
}
export function orbitPos(pl, t) {
  const a = (t + phaseOf(pl, 180)) * 0.04 * (hash(pl.uid, 9) < 0.5 ? 1 : -1);
  const R = TILE * 2;
  const cx = pl.x * TILE + 8;
  const cy = pl.y * TILE + 8;
  return { cx, cy, x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, a };
}
export function railPos(pl, t) {
  const k = Math.abs((((t + phaseOf(pl, 240)) / 120) % 2) - 1); // 0〜1〜0
  const vert = pl.rot % 2 === 1;
  const d = 3 * TILE * k;
  return { x: pl.x * TILE + 8 + (vert ? 0 : d), y: pl.y * TILE + 8 + (vert ? d : 0) };
}
/** 火炎放射：0 休み / 1 予告 / 2 噴射 */
export function flameState(pl, t) {
  const c = (t + phaseOf(pl, 180)) % 180;
  return c < 80 ? 0 : c < 105 ? 1 : 2;
}
export function laserState(pl, t) {
  const c = (t + phaseOf(pl, 220)) % 220;
  return c < 110 ? 0 : c < 150 ? 1 : 2;
}
export function fenceOn(pl, t) {
  return (t + phaseOf(pl, 150)) % 150 < 90;
}
export function cloudOn(pl, t) {
  return (t + phaseOf(pl, 270)) % 270 < 190;
}

// ---- 絵の部品 ----
function block(g, x, y, w, h, fill, dark, light) {
  g.fillStyle = 'rgba(10,10,30,0.18)';
  g.fillRect(x + 2.5, y + 3, w, h);
  rrect(g, x, y, w, h, 1.2);
  fillInk(g, fill, 0.8);
  g.fillStyle = dark;
  g.fillRect(x + 1, y + h - 3, w - 2, 2);
  g.fillStyle = light;
  g.fillRect(x + 1, y + 1, w - 2, 1.4);
}
function crate(g, x, y, s) {
  block(g, x, y, TILE, TILE, PAL.wood, PAL.woodD, PAL.woodL);
  g.strokeStyle = PAL.woodD;
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(x + 2, y + 2);
  g.lineTo(x + 14, y + 14);
  g.moveTo(x + 2, y + 6 + s * 2);
  g.lineTo(x + 14, y + 6 + s * 2);
  g.stroke();
  g.strokeStyle = INK;
  g.lineWidth = 0.6;
  g.strokeRect(x + 2, y + 2, 12, 12);
}
function stone(g, x, y, s) {
  block(g, x, y, TILE, TILE, '#a9aab4', '#7d7f8c', '#c9cad2');
  g.strokeStyle = '#7d7f8c';
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(x + 1, y + 8);
  g.lineTo(x + 15, y + 8);
  g.moveTo(x + 5 + s * 6, y + 1);
  g.lineTo(x + 5 + s * 6, y + 8);
  g.moveTo(x + 11 - s * 6, y + 8);
  g.lineTo(x + 11 - s * 6, y + 15);
  g.stroke();
}
function metalBox(g, x, y, color = PAL.metal, dark = PAL.metalD) {
  block(g, x, y, TILE, TILE, color, dark, '#dfe4ea');
  g.fillStyle = dark;
  for (const [a, b] of [
    [3, 3],
    [12, 3],
    [3, 12],
    [12, 12],
  ])
    g.fillRect(x + a - 0.6, y + b - 0.6, 1.2, 1.2);
}
const C = (cells) => cells.map(([x, y]) => [x * TILE, y * TILE]);
const bounds = (cells) => {
  const xs = cells.map((c) => c[0]);
  const ys = cells.map((c) => c[1]);
  return { x: Math.min(...xs) * TILE, y: Math.min(...ys) * TILE, w: (Math.max(...xs) - Math.min(...xs) + 1) * TILE, h: (Math.max(...ys) - Math.min(...ys) + 1) * TILE };
};
function sawShape(g, x, y, r, t, teeth = 14) {
  g.save();
  g.translate(x, y);
  g.rotate(t * 0.3);
  g.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i / (teeth * 2)) * Math.PI * 2;
    const rr = i % 2 ? r : r * 0.76;
    g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
  fillInk(g, PAL.dangerLight, 0.8);
  g.fillStyle = PAL.metalD;
  g.beginPath();
  g.arc(0, 0, r * 0.3, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.fillRect(-r * 0.6, -0.5, r * 0.4, 1);
  g.restore();
}
function ball(g, x, y, r, fill, shine = true) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  fillInk(g, fill, 0.8);
  if (shine) {
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.beginPath();
    g.arc(x - r * 0.35, y - r * 0.35, r * 0.3, 0, Math.PI * 2);
    g.fill();
  }
}
function rot(g, x, y, r, fn) {
  g.save();
  g.translate(x * TILE + 8, y * TILE + 8);
  g.rotate((r * Math.PI) / 2);
  fn();
  g.restore();
}
function itemGlow(g, x, y, t) {
  const cx = x * TILE + 8;
  const cy = y * TILE + 8 + Math.sin(t * 0.08) * 1.2;
  g.fillStyle = 'rgba(255,240,170,0.25)';
  g.beginPath();
  g.arc(cx, cy, 7.5, 0, Math.PI * 2);
  g.fill();
  return [cx, cy];
}

// ---- 一覧 ----
// draw(g, cells, seed, t, rot, st, pl)
const one = [[0, 0]];
const two = [
  [0, 0],
  [1, 0],
];
const three = [
  [0, 0],
  [1, 0],
  [2, 0],
];
export const PARTS = [
  // ===== 足場 =====
  { id: 'box1', name: '木箱', cat: '足場', cells: one, solid: true, draw: (g, c, s) => C(c).forEach(([x, y], i) => crate(g, x, y, (s + i) % 2)) },
  { id: 'box2', name: '長い木箱', cat: '足場', cells: two, solid: true, draw: (g, c, s) => C(c).forEach(([x, y], i) => crate(g, x, y, (s + i) % 2)) },
  { id: 'box3', name: '石材', cat: '足場', cells: three, solid: true, draw: (g, c, s) => C(c).forEach(([x, y], i) => stone(g, x, y, (s + i) % 2)) },
  { id: 'box4', name: '鉄骨', cat: '足場', cells: [[0, 0], [1, 0], [2, 0], [3, 0]], solid: true, draw: (g, c) => drawGirder(g, c) },
  { id: 'lblock', name: 'L字ブロック', cat: '足場', cells: [[0, 0], [0, 1], [1, 1]], solid: true, draw: (g, c, s) => C(c).forEach(([x, y], i) => stone(g, x, y, (s + i) % 2)) },
  { id: 'tblock', name: 'T字ブロック', cat: '足場', cells: [[0, 0], [1, 0], [2, 0], [1, 1]], solid: true, draw: (g, c, s) => C(c).forEach(([x, y], i) => stone(g, x, y, (s + i) % 2)) },
  { id: 'zblock', name: 'Z字ブロック', cat: '足場', cells: [[0, 0], [1, 0], [1, 1], [2, 1]], solid: true, draw: (g, c, s) => C(c).forEach(([x, y], i) => crate(g, x, y, (s + i) % 2)) },
  { id: 'big', name: '大岩', cat: '足場', cells: [[0, 0], [1, 0], [0, 1], [1, 1]], solid: true, noRot: true, draw: (g, c) => drawBoulder(g, c) },
  { id: 'plank', name: '足場板', cat: '足場', cells: three, platform: true, noRot: true, draw: (g, c) => c.forEach(([x, y], i) => drawPlankCell(g, x * TILE, y * TILE, hash(x, y), i === 0, i === c.length - 1)) },
  { id: 'plank2', name: '短い足場板', cat: '足場', cells: two, platform: true, noRot: true, draw: (g, c) => c.forEach(([x, y], i) => drawPlankCell(g, x * TILE, y * TILE, hash(x, y), i === 0, i === c.length - 1)) },
  { id: 'ice', name: '氷塊', cat: '足場', cells: two, solid: true, ground: 'ice', draw: (g, c) => C(c).forEach(([x, y]) => drawIce(g, x, y)) },
  { id: 'honey', name: 'ハチミツ', cat: '足場', cells: two, solid: true, ground: 'honey', draw: (g, c, s, t) => drawHoney(g, c, t) },
  { id: 'conveyor', name: 'コンベア', cat: '足場', cells: three, solid: true, ground: 'conveyor', flipOnly: true, draw: (g, c, s, t, r) => drawConveyor(g, c, t, r) },
  { id: 'boost', name: '加速パネル', cat: '足場', cells: two, solid: true, ground: 'boost', flipOnly: true, draw: (g, c, s, t, r) => drawBoost(g, c, t, r) },
  { id: 'spring', name: 'バネ', cat: '足場', cells: one, solid: true, kind: 'spring', draw: (g, c, s, t, r, st) => drawSpring(g, c, r, st) },
  { id: 'tramp', name: 'トランポリン', cat: '足場', cells: two, solid: true, kind: 'tramp', noRot: true, draw: (g, c, s, t, r, st) => drawTramp(g, c, st) },
  { id: 'crumble', name: '崩れる床', cat: '足場', cells: two, solid: true, kind: 'crumble', ground: 'crumble', draw: (g, c, s, t, r, st) => drawCrumble(g, c, st) },
  { id: 'mover', name: '動く床', cat: '足場', cells: two, kind: 'mover', draw: (g, c, s, t, r, st, pl) => drawMover(g, pl, t) },
  { id: 'cloud', name: '消える雲', cat: '足場', cells: two, platform: true, kind: 'cloud', noRot: true, draw: (g, c, s, t, r, st, pl) => drawCloud(g, c, pl, t) },
  { id: 'fan', name: '送風機', cat: '足場', cells: one, solid: true, kind: 'fan', draw: (g, c, s, t, r) => drawFan(g, c[0], r, t) },
  { id: 'bumper', name: 'バンパー', cat: '足場', cells: one, kind: 'bumper', noRot: true, draw: (g, c, s, t, r, st) => drawBumper(g, c[0], st) },
  // ===== ワナ =====
  { id: 'spikes', name: 'トゲ', cat: 'ワナ', cells: one, hazard: 'spikes', draw: (g, c, s, t, r) => c.forEach(([x, y]) => drawSpikes(g, x * TILE, y * TILE, r)) },
  { id: 'spikes3', name: 'トゲの列', cat: 'ワナ', cells: three, hazard: 'spikes', draw: (g, c, s, t, r) => c.forEach(([x, y]) => drawSpikes(g, x * TILE, y * TILE, r)) },
  { id: 'saw', name: '丸ノコ', cat: 'ワナ', cells: one, hazard: 'saw', r: 6.5, noRot: true, draw: (g, c, s, t) => sawShape(g, c[0][0] * TILE + 8, c[0][1] * TILE + 8, 7.5, t) },
  { id: 'gear', name: '巨大丸ノコ', cat: 'ワナ', cells: [[0, 0], [1, 0], [0, 1], [1, 1]], hazard: 'saw', r: 13.5, noRot: true, draw: (g, c, s, t) => sawShape(g, c[0][0] * TILE + 16, c[0][1] * TILE + 16, 15.5, -t * 0.7, 20) },
  { id: 'crossbow', name: 'ボウガン', cat: 'ワナ', cells: one, solid: true, shooter: 'arrow', draw: (g, c, s, t, r) => drawShooter(g, c[0], r, false) },
  { id: 'cannon', name: '大砲', cat: 'ワナ', cells: one, solid: true, shooter: 'ball', draw: (g, c, s, t, r) => drawShooter(g, c[0], r, true) },
  { id: 'spikeball', name: 'トゲ鉄球', cat: 'ワナ', cells: one, hazard: 'ball', r: 6, noRot: true, draw: (g, c) => drawSpikeBall(g, c[0][0] * TILE + 8, c[0][1] * TILE + 8, 5) },
  { id: 'pendulum', name: '振り子鉄球', cat: 'ワナ', cells: one, solid: true, kind: 'pendulum', noRot: true, draw: (g, c, s, t, r, st, pl) => drawPendulum(g, pl, t) },
  { id: 'orbit', name: '回転ノコ', cat: 'ワナ', cells: one, solid: true, kind: 'orbit', noRot: true, draw: (g, c, s, t, r, st, pl) => drawOrbit(g, pl, t) },
  { id: 'rail', name: 'レール丸ノコ', cat: 'ワナ', cells: [[0, 0], [1, 0], [2, 0], [3, 0]], kind: 'rail', draw: (g, c, s, t, r, st, pl) => drawRail(g, c, pl, t) },
  { id: 'flame', name: '火炎放射器', cat: 'ワナ', cells: one, solid: true, kind: 'flame', draw: (g, c, s, t, r, st, pl) => drawFlamer(g, pl, t) },
  { id: 'laser', name: 'レーザー砲', cat: 'ワナ', cells: one, solid: true, kind: 'laser', draw: (g, c, s, t, r, st, pl) => drawLaserBox(g, pl, t) },
  { id: 'icicle', name: 'つらら', cat: 'ワナ', cells: one, kind: 'icicle', noRot: true, draw: (g, c, s, t, r, st) => drawIcicle(g, c[0], st) },
  { id: 'whirl', name: 'うずまき', cat: 'ワナ', cells: one, kind: 'whirl', noRot: true, draw: (g, c, s, t) => drawWhirl(g, c[0], t) },
  { id: 'mine', name: '地雷', cat: 'ワナ', cells: one, kind: 'mine', noRot: true, draw: (g, c, s, t, r, st) => drawMine(g, c[0], t, st) },
  { id: 'jaws', name: 'トラバサミ', cat: 'ワナ', cells: one, hazard: 'jaws', noRot: true, draw: (g, c) => drawJaws(g, c[0]) },
  { id: 'fence', name: '電気柵', cat: 'ワナ', cells: [[0, 0], [0, 1], [0, 2]], kind: 'fence', draw: (g, c, s, t, r, st, pl) => drawFence(g, c, pl, t) },
  { id: 'cactus', name: 'サボテン', cat: 'ワナ', cells: [[0, 0], [0, 1]], hazard: 'cactus', noRot: true, draw: (g, c) => drawCactus(g, c) },
  { id: 'lava', name: '溶岩だまり', cat: 'ワナ', cells: two, hazard: 'lava', noRot: true, draw: (g, c, s, t) => drawLavaPool(g, c, t) },
  // ===== アイテム =====
  { id: 'coin', name: 'コイン', cat: 'アイテム', cells: one, item: 'coin', noRot: true, draw: (g, c, s, t) => drawCoin(g, c[0], t) },
  { id: 'jetpack', name: 'ジェットパック', cat: 'アイテム', cells: one, item: 'jetpack', noRot: true, draw: (g, c, s, t) => drawJetpack(g, c[0], t) },
  { id: 'clock', name: 'スロー時計', cat: 'アイテム', cells: one, item: 'clock', noRot: true, draw: (g, c, s, t) => drawClock(g, c[0], t) },
  { id: 'wing', name: '翼', cat: 'アイテム', cells: one, item: 'wing', noRot: true, draw: (g, c, s, t) => drawWing(g, c[0], t) },
  { id: 'boots', name: '俊足ブーツ', cat: 'アイテム', cells: one, item: 'boots', noRot: true, draw: (g, c, s, t) => drawBoots(g, c[0], t) },
  { id: 'shield', name: 'バリア', cat: 'アイテム', cells: one, item: 'shield', noRot: true, draw: (g, c, s, t) => drawShieldItem(g, c[0], t) },
  { id: 'balloon', name: '風船', cat: 'アイテム', cells: one, item: 'balloon', noRot: true, draw: (g, c, s, t) => drawBalloon(g, c[0], t) },
  // ===== 道具 =====
  { id: 'bomb', name: '爆弾', cat: '道具', cells: one, bomb: 2.5, noRot: true, draw: (g, c, s, t) => drawBomb(g, c[0], t, 1) },
  { id: 'bigbomb', name: '大型爆弾', cat: '道具', cells: one, bomb: 4.2, noRot: true, draw: (g, c, s, t) => drawBomb(g, c[0], t, 1.35) },
  { id: 'hammer', name: 'ハンマー', cat: '道具', cells: one, bomb: 0.4, noRot: true, draw: (g, c) => drawHammer(g, c[0]) },
];
export const PART_BY_ID = Object.fromEntries(PARTS.map((p) => [p.id, p]));

/** 置いたパーツが占めるマス（盤面の座標） */
export function partCells(pl) {
  const def = PART_BY_ID[pl.type];
  return rotCells(def.cells, def.noRot ? 0 : pl.rot).map(([x, y]) => [pl.x + x, pl.y + y]);
}

/** パーツを描く（pl：{ type, x, y, rot, uid }、t：時間（コマ）、st：状態） */
export function drawPart(g, pl, t = 0, st = null) {
  const def = PART_BY_ID[pl.type];
  if (!def) return;
  def.draw(g, partCells(pl), Math.abs(pl.uid || 0) * 7 + 1, t, pl.rot || 0, st, pl);
}

/** パーツ選び・アイコン用：小さく描く */
export function drawPartIcon(g, type, size) {
  const def = PART_BY_ID[type];
  const cells = rotCells(def.cells, 0);
  let w = Math.max(...cells.map((c) => c[0])) + 1;
  let h = Math.max(...cells.map((c) => c[1])) + 1;
  const pl = { type, x: 0, y: 0, rot: 0, uid: 3 };
  // 動きで広がるものは大きめに。止まった形（時間 0 の位置）で描く
  let ox = 0;
  let oy = 0;
  let t = 30;
  if (def.kind === 'pendulum') {
    w = 3;
    h = 4;
    ox = 1;
    t = -phaseOf(pl, 180);
  } else if (def.kind === 'orbit') {
    w = h = 5;
    ox = oy = 2;
    t = -phaseOf(pl, 180);
  } else if (def.kind === 'mover') t = -phaseOf(pl, 200);
  else if (def.kind === 'flame') {
    w = 4;
    t = 140 - phaseOf(pl, 180);
  }
  const k = Math.min(size / (w * TILE + 8), size / (h * TILE + 8), 2.4);
  g.save();
  g.translate(size / 2 - (w * TILE * k) / 2, size / 2 - (h * TILE * k) / 2);
  g.scale(k, k);
  g.translate(ox * TILE, oy * TILE);
  def.draw(g, cells, 3, t, 0, { icon: true }, pl);
  g.restore();
}

// ---- それぞれの絵 ----
function drawGirder(g, cells) {
  const b = bounds(cells);
  block(g, b.x, b.y, b.w, b.h, '#d06a46', '#9a4a30', '#ec9070');
  g.strokeStyle = '#9a4a30';
  g.lineWidth = 1;
  g.beginPath();
  const vert = b.h > b.w;
  const n = Math.max(b.w, b.h) / 8;
  for (let i = 0; i < n; i++) {
    if (vert) {
      g.moveTo(b.x + 2, b.y + i * 8 + 1);
      g.lineTo(b.x + 14, b.y + i * 8 + 7);
    } else {
      g.moveTo(b.x + i * 8 + 1, b.y + 13);
      g.lineTo(b.x + i * 8 + 7, b.y + 3);
    }
  }
  g.stroke();
}
function drawBoulder(g, cells) {
  const b = bounds(cells);
  g.fillStyle = 'rgba(10,10,30,0.18)';
  g.fillRect(b.x + 3, b.y + 4, b.w, b.h);
  poly(g, [
    [b.x + 2, b.y + 6],
    [b.x + 10, b.y],
    [b.x + 24, b.y + 1],
    [b.x + 32, b.y + 9],
    [b.x + 31, b.y + 26],
    [b.x + 24, b.y + 32],
    [b.x + 6, b.y + 31],
    [b.x, b.y + 22],
  ]);
  fillInk(g, '#9b958f', 0.9);
  g.fillStyle = '#7a746f';
  poly(g, [
    [b.x + 4, b.y + 22],
    [b.x + 30, b.y + 18],
    [b.x + 24, b.y + 30],
    [b.x + 7, b.y + 29],
  ]);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.3)';
  poly(g, [
    [b.x + 9, b.y + 3],
    [b.x + 22, b.y + 3],
    [b.x + 14, b.y + 9],
  ]);
  g.fill();
}
function drawIce(g, x, y) {
  block(g, x, y, TILE, TILE, '#bde6f6', '#86c1dc', '#ffffff');
  g.strokeStyle = 'rgba(255,255,255,0.9)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x + 3, y + 10);
  g.lineTo(x + 8, y + 4);
  g.moveTo(x + 7, y + 12);
  g.lineTo(x + 10, y + 9);
  g.stroke();
}
function drawHoney(g, cells, t) {
  for (const [x, y] of C(cells)) block(g, x, y, TILE, TILE, '#f2b43b', '#c98a1c', '#ffd98a');
  g.fillStyle = '#f2b43b';
  for (const [cx, cy] of cells) {
    for (let k = 0; k < 2; k++) {
      const len = 2 + ((t * 0.05 + k * 1.7 + cx) % 3);
      const x = cx * TILE + 4 + k * 7;
      g.beginPath();
      g.ellipse(x, cy * TILE + TILE + len / 2, 1.5, len / 2 + 0.6, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
}
function drawConveyor(g, cells, t, r) {
  const dir = r === 2 ? -1 : 1;
  const b = bounds(cells);
  block(g, b.x, b.y, b.w, b.h, '#5f6672', '#3f454f', '#8a919c');
  g.fillStyle = '#2f343c';
  g.fillRect(b.x + 1, b.y + 1, b.w - 2, 4);
  g.fillStyle = '#f2c94c';
  const off = (((t * dir * 0.9) % 6) + 6) % 6;
  for (let i = -6; i < b.w + 6; i += 6) {
    const xx = b.x + i + off;
    if (xx > b.x + 1 && xx < b.x + b.w - 3) g.fillRect(xx, b.y + 2, 2.2, 2);
  }
  for (let i = 0; i < cells.length; i++) {
    g.fillStyle = '#2f343c';
    g.beginPath();
    g.arc(b.x + 8 + i * 16, b.y + 10.5, 3, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#8a919c';
    g.lineWidth = 0.8;
    g.beginPath();
    const a = t * 0.15 * dir;
    g.moveTo(b.x + 8 + i * 16 + Math.cos(a) * 2.4, b.y + 10.5 + Math.sin(a) * 2.4);
    g.lineTo(b.x + 8 + i * 16 - Math.cos(a) * 2.4, b.y + 10.5 - Math.sin(a) * 2.4);
    g.stroke();
  }
}
function drawBoost(g, cells, t, r) {
  const dir = r === 2 ? -1 : 1;
  const b = bounds(cells);
  block(g, b.x, b.y, b.w, b.h, '#4b5361', '#323946', '#6b7483');
  for (let i = 0; i < 3; i++) {
    const k = (((t * 0.06 + i / 3) % 1) + 1) % 1;
    const cx = b.x + (dir > 0 ? 4 + k * (b.w - 10) : b.w - 4 - k * (b.w - 10));
    g.fillStyle = `rgba(90,230,200,${0.35 + 0.6 * Math.sin(k * Math.PI)})`;
    poly(g, [
      [cx - 3 * dir, b.y + 3],
      [cx + 2 * dir, b.y + 8],
      [cx - 3 * dir, b.y + 13],
      [cx - 1 * dir, b.y + 8],
    ]);
    g.fill();
  }
}
function drawSpring(g, cells, r, st) {
  const [x, y] = cells[0];
  const squash = st && st.springT ? Math.max(0, st.springT / 12) : 0;
  rot(g, x, y, r, () => {
    rrect(g, -8, 3, 16, 5, 1);
    fillInk(g, PAL.metalD, 0.8);
    const top = -6 + squash * 5;
    g.strokeStyle = '#d7dbe2';
    g.lineWidth = 1.6;
    g.beginPath();
    for (let i = 0; i <= 4; i++) {
      const yy = 3 - ((3 - top) * i) / 4;
      g.lineTo(i % 2 ? 4 : -4, yy);
    }
    g.stroke();
    rrect(g, -7, top - 2.5, 14, 3, 1);
    fillInk(g, '#e04a3c', 0.8);
  });
}
function drawTramp(g, cells, st) {
  const b = bounds(cells);
  const sag = st && st.springT ? (st.springT / 12) * 3 : 0;
  g.strokeStyle = INK;
  g.lineWidth = 1;
  g.fillStyle = '#5c6270';
  g.fillRect(b.x + 2, b.y + 7, 2, 9);
  g.fillRect(b.x + b.w - 4, b.y + 7, 2, 9);
  g.beginPath();
  g.moveTo(b.x + 1, b.y + 6);
  g.quadraticCurveTo(b.x + b.w / 2, b.y + 6 + sag * 2, b.x + b.w - 1, b.y + 6);
  g.lineTo(b.x + b.w - 1, b.y + 9);
  g.quadraticCurveTo(b.x + b.w / 2, b.y + 9 + sag * 2, b.x + 1, b.y + 9);
  g.closePath();
  fillInk(g, '#2f8fd8', 0.8);
  rrect(g, b.x, b.y + 5, 4, 5, 1);
  fillInk(g, '#e04a3c', 0.7);
  rrect(g, b.x + b.w - 4, b.y + 5, 4, 5, 1);
  fillInk(g, '#e04a3c', 0.7);
}
function drawCrumble(g, cells, st) {
  const shake = st && st.crumble === 1 ? Math.sin(Date.now() * 0.08) * 0.8 : 0;
  if (st && st.crumble === 2) {
    g.save();
    g.globalAlpha = 0.25;
    g.setLineDash([2, 2]);
    g.strokeStyle = DETAIL;
    for (const [x, y] of C(cells)) g.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
    g.restore();
    return;
  }
  for (const [x, y] of C(cells)) {
    block(g, x + shake, y, TILE, TILE, '#c9a77c', '#99784f', '#e3c69c');
    g.strokeStyle = '#7a5c3a';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(x + 3 + shake, y + 2);
    g.lineTo(x + 7 + shake, y + 8);
    g.lineTo(x + 5 + shake, y + 14);
    g.moveTo(x + 7 + shake, y + 8);
    g.lineTo(x + 13 + shake, y + 10);
    g.stroke();
  }
}
function drawMover(g, pl, t) {
  const m = moverPos(pl, t);
  // 道すじ
  const vert = pl.rot % 2 === 1;
  const s = pl.rot >= 2 ? -1 : 1;
  g.strokeStyle = 'rgba(40,40,60,0.3)';
  g.lineWidth = 1;
  g.setLineDash([2, 3]);
  g.beginPath();
  g.moveTo(pl.x * TILE + 16, pl.y * TILE + 2);
  g.lineTo(pl.x * TILE + 16 + (vert ? 0 : 3 * TILE * s), pl.y * TILE + 2 + (vert ? 3 * TILE * s : 0));
  g.stroke();
  g.setLineDash([]);
  rrect(g, m.x, m.y, m.w, 6, 1.5);
  fillInk(g, '#e8a23a', 0.9);
  g.fillStyle = '#2f343c';
  for (let k = 0; k < 4; k++) g.fillRect(m.x + 3 + k * 7, m.y + 2, 4, 2);
}
function drawCloud(g, cells, pl, t) {
  const on = cloudOn(pl, t);
  const c = (t + phaseOf(pl, 270)) % 270;
  const warn = on && c > 150;
  const b = bounds(cells);
  g.save();
  g.globalAlpha = on ? (warn && Math.floor(t / 5) % 2 ? 0.5 : 1) : 0.18;
  g.beginPath();
  for (const [dx, dy, r] of [
    [6, 3, 5],
    [14, 1, 6],
    [22, 3, 5],
    [28, 4, 3.5],
    [3, 5, 3.5],
  ])
    g.arc(b.x + dx, b.y + dy + 2, r, 0, Math.PI * 2);
  fillInk(g, '#ffffff', 0.8);
  g.restore();
}
function drawFan(g, [x, y], r, t) {
  metalBox(g, x * TILE, y * TILE, '#8fa3b5', '#5d7184');
  rot(g, x, y, r, () => {
    g.fillStyle = '#2f343c';
    g.beginPath();
    g.arc(0, 0, 5.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#d7dbe2';
    for (let k = 0; k < 3; k++) {
      const a = t * 0.5 + (k * Math.PI * 2) / 3;
      g.beginPath();
      g.ellipse(Math.cos(a) * 2.5, Math.sin(a) * 2.5, 2.6, 1.2, a, 0, Math.PI * 2);
      g.fill();
    }
    // 風の向き
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.lineWidth = 0.9;
    g.beginPath();
    for (let k = 0; k < 3; k++) {
      const o = ((t * 0.8 + k * 9) % 26) + 10;
      g.moveTo(o, -4 + k * 4);
      g.lineTo(o + 4, -4 + k * 4);
    }
    g.stroke();
  });
}
function drawBumper(g, [x, y], st) {
  const k = st && st.springT ? 1 + (st.springT / 12) * 0.25 : 1;
  ball(g, x * TILE + 8, y * TILE + 8, 7 * k, '#e2413a');
  g.beginPath();
  g.arc(x * TILE + 8, y * TILE + 8, 3.6 * k, 0, Math.PI * 2);
  fillInk(g, '#ffd23f', 0.7);
}
function drawShooter(g, [x, y], r, cannon) {
  if (cannon) metalBox(g, x * TILE, y * TILE, '#4c5260', '#2f343c');
  else block(g, x * TILE, y * TILE, TILE, TILE, PAL.wood, PAL.woodD, PAL.woodL);
  rot(g, x, y, r, () => {
    if (cannon) {
      rrect(g, 0, -4, 9, 8, 1.5);
      fillInk(g, '#2f343c', 0.8);
      g.fillStyle = '#111';
      g.beginPath();
      g.ellipse(9, 0, 1.2, 3, 0, 0, Math.PI * 2);
      g.fill();
    } else {
      g.strokeStyle = '#5a3a1d';
      g.lineWidth = 1.4;
      g.beginPath();
      g.arc(-1, 0, 7, -1.1, 1.1);
      g.stroke();
      g.strokeStyle = '#ddd';
      g.lineWidth = 0.5;
      g.beginPath();
      g.moveTo(-1 + Math.cos(-1.1) * 7, Math.sin(-1.1) * 7);
      g.lineTo(-3, 0);
      g.lineTo(-1 + Math.cos(1.1) * 7, Math.sin(1.1) * 7);
      g.stroke();
      g.fillStyle = PAL.dangerRed;
      poly(g, [
        [6, -2.5],
        [9.5, 0],
        [6, 2.5],
      ]);
      g.fill();
    }
  });
}
export function drawArrow(g, x, y, dx, dy, kind = 'arrow') {
  if (kind === 'ball') {
    ball(g, x, y, 3.6, '#2f343c');
    return;
  }
  g.save();
  g.translate(x, y);
  g.rotate(Math.atan2(dy, dx));
  g.fillStyle = '#6b4a2b';
  g.fillRect(-6, -0.7, 10, 1.4);
  g.fillStyle = '#d7dbe2';
  poly(g, [
    [3, -2.2],
    [7, 0],
    [3, 2.2],
  ]);
  fillInk(g, '#d7dbe2', 0.5);
  g.fillStyle = '#e04a3c';
  g.fillRect(-7, -2, 2.4, 4);
  g.restore();
}
export function drawSpikeBall(g, x, y, r) {
  g.fillStyle = PAL.dangerLight;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.beginPath();
    g.moveTo(x + Math.cos(a - 0.3) * r * 0.8, y + Math.sin(a - 0.3) * r * 0.8);
    g.lineTo(x + Math.cos(a) * (r + 3.2), y + Math.sin(a) * (r + 3.2));
    g.lineTo(x + Math.cos(a + 0.3) * r * 0.8, y + Math.sin(a + 0.3) * r * 0.8);
    g.closePath();
    fillInk(g, PAL.dangerLight, 0.6);
  }
  ball(g, x, y, r, '#4c5260');
}
function pivot(g, x, y) {
  metalBox(g, x * TILE, y * TILE, '#6d7581', '#4a515c');
  g.beginPath();
  g.arc(x * TILE + 8, y * TILE + 8, 2.5, 0, Math.PI * 2);
  fillInk(g, '#d7dbe2', 0.6);
}
function drawPendulum(g, pl, t) {
  const p = pendulumPos(pl, t);
  pivot(g, pl.x, pl.y);
  g.strokeStyle = '#3c414c';
  g.lineWidth = 1.2;
  g.setLineDash([2, 1]);
  g.beginPath();
  g.moveTo(p.cx, p.cy);
  g.lineTo(p.x, p.y);
  g.stroke();
  g.setLineDash([]);
  drawSpikeBall(g, p.x, p.y, 5.5);
}
function drawOrbit(g, pl, t) {
  const p = orbitPos(pl, t);
  g.strokeStyle = 'rgba(40,40,60,0.25)';
  g.lineWidth = 0.8;
  g.beginPath();
  g.arc(p.cx, p.cy, TILE * 2, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = '#3c414c';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(p.cx, p.cy);
  g.lineTo(p.x, p.y);
  g.stroke();
  pivot(g, pl.x, pl.y);
  sawShape(g, p.x, p.y, 6.5, t);
}
function drawRail(g, cells, pl, t) {
  const b = bounds(cells);
  const vert = b.h > b.w;
  g.fillStyle = '#3c414c';
  if (vert) g.fillRect(b.x + 6.5, b.y + 4, 3, b.h - 8);
  else g.fillRect(b.x + 4, b.y + 6.5, b.w - 8, 3);
  g.fillStyle = '#6d7581';
  for (const [x, y] of C([cells[0], cells[cells.length - 1]])) {
    g.beginPath();
    g.arc(x + 8, y + 8, 2.5, 0, Math.PI * 2);
    g.fill();
  }
  const p = railPos(pl, t);
  sawShape(g, p.x, p.y, 7, t);
}
function drawFlamer(g, pl, t) {
  const s = flameState(pl, t);
  metalBox(g, pl.x * TILE, pl.y * TILE, '#7b4a3c', '#4d2c22');
  rot(g, pl.x, pl.y, pl.rot, () => {
    rrect(g, 3, -3, 6, 6, 1);
    fillInk(g, '#2f343c', 0.7);
    if (s === 1 && Math.floor(t / 3) % 2) {
      g.fillStyle = '#ff9a3c';
      g.beginPath();
      g.arc(11, 0, 2, 0, Math.PI * 2);
      g.fill();
    }
    if (s === 2) {
      for (let i = 0; i < 10; i++) {
        const d = 10 + i * 4.3 + ((t * 2 + i * 3) % 4);
        const r = 2.4 + i * 0.45 + Math.sin(t * 0.5 + i) * 0.6;
        g.fillStyle = i < 3 ? '#fff1a8' : i < 6 ? '#ffb340' : '#ec5b2c';
        g.beginPath();
        g.arc(d, Math.sin(t * 0.7 + i) * 1.2, r, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
}
function drawLaserBox(g, pl, t) {
  metalBox(g, pl.x * TILE, pl.y * TILE, '#4c5260', '#2f343c');
  const s = laserState(pl, t);
  rot(g, pl.x, pl.y, pl.rot, () => {
    g.beginPath();
    g.arc(5, 0, 3, 0, Math.PI * 2);
    fillInk(g, s === 0 ? '#7a2f35' : '#ff4f5e', 0.7);
  });
}
/** レーザーの光線（world から長さをもらって描く） */
export function drawBeam(g, x0, y0, x1, y1, s, t) {
  if (s === 0) return;
  g.save();
  g.lineCap = 'round';
  if (s === 1) {
    g.strokeStyle = `rgba(255,80,90,${0.25 + 0.2 * Math.sin(t * 0.5)})`;
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  } else {
    g.strokeStyle = 'rgba(255,60,80,0.45)';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
    g.strokeStyle = '#fff4f6';
    g.lineWidth = 2;
    g.stroke();
  }
  g.restore();
}
function drawIcicle(g, [x, y], st) {
  const X = x * TILE;
  const Y = y * TILE + (st && st.fallY ? st.fallY : 0);
  if (st && st.gone) return;
  g.fillStyle = '#6d7f94';
  g.fillRect(x * TILE + 1, y * TILE, 14, 2.5);
  poly(g, [
    [X + 3, Y + 2],
    [X + 8, Y + 15],
    [X + 13, Y + 2],
  ]);
  fillInk(g, '#c9ecfa', 0.8);
  g.fillStyle = 'rgba(255,255,255,0.8)';
  g.fillRect(X + 6, Y + 3, 1, 6);
}
function drawWhirl(g, [x, y], t) {
  const cx = x * TILE + 8;
  const cy = y * TILE + 8;
  for (let k = 0; k < 3; k++) {
    g.strokeStyle = `rgba(60,20,90,${0.55 - k * 0.14})`;
    g.lineWidth = 1.4;
    g.beginPath();
    for (let i = 0; i < 40; i++) {
      const a = -t * 0.12 + i * 0.25 + (k * Math.PI * 2) / 3;
      const r = 1 + i * 0.32;
      g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    g.stroke();
  }
  g.fillStyle = '#140a22';
  g.beginPath();
  g.arc(cx, cy, 3.2, 0, Math.PI * 2);
  g.fill();
}
function drawMine(g, [x, y], t, st) {
  if (st && st.boom != null) {
    const k = st.boom / 24;
    g.fillStyle = `rgba(255,170,60,${1 - k})`;
    g.beginPath();
    g.arc(x * TILE + 8, y * TILE + 12, 6 + k * 18, 0, Math.PI * 2);
    g.fill();
    return;
  }
  if (st && st.used) return;
  rrect(g, x * TILE + 2, y * TILE + 11, 12, 5, 2);
  fillInk(g, '#4f5a3c', 0.8);
  g.fillStyle = Math.floor(t / 20) % 2 ? '#ff4040' : '#7a2020';
  g.beginPath();
  g.arc(x * TILE + 8, y * TILE + 11, 1.6, 0, Math.PI * 2);
  g.fill();
}
function drawJaws(g, [x, y]) {
  const X = x * TILE;
  const Y = y * TILE;
  rrect(g, X + 1, Y + 13, 14, 3, 1);
  fillInk(g, '#5c6270', 0.7);
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(X + 8 + s * 7, Y + 13);
    for (let i = 0; i <= 5; i++) g.lineTo(X + 8 + s * (7 - i * 1.4), Y + (i % 2 ? 7 : 9));
    g.lineTo(X + 8, Y + 13);
    g.closePath();
    fillInk(g, PAL.dangerLight, 0.6);
  }
}
function drawFence(g, cells, pl, t) {
  const on = fenceOn(pl, t);
  const b = bounds(cells);
  const vert = b.h > b.w;
  const ends = vert
    ? [
        [b.x + 8, b.y + 3],
        [b.x + 8, b.y + b.h - 3],
      ]
    : [
        [b.x + 3, b.y + 8],
        [b.x + b.w - 3, b.y + 8],
      ];
  for (const [ex, ey] of ends) {
    rrect(g, ex - 3, ey - 3, 6, 6, 1);
    fillInk(g, '#f2c94c', 0.8);
  }
  g.strokeStyle = on ? '#bff4ff' : 'rgba(150,170,190,0.4)';
  g.lineWidth = on ? 1.4 : 0.8;
  g.beginPath();
  const n = 8;
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const j = on && i > 0 && i < n ? (hash(i, Math.floor(t / 3)) - 0.5) * 4 : 0;
    const px = ends[0][0] + (ends[1][0] - ends[0][0]) * k + (vert ? j : 0);
    const py = ends[0][1] + (ends[1][1] - ends[0][1]) * k + (vert ? 0 : j);
    g.lineTo(px, py);
  }
  g.stroke();
  if (on) {
    g.strokeStyle = 'rgba(120,220,255,0.35)';
    g.lineWidth = 4;
    g.stroke();
  }
}
function drawCactus(g, cells) {
  const b = bounds(cells);
  rrect(g, b.x + 4, b.y + 2, 8, b.h - 2, 4);
  fillInk(g, '#4f9a4a', 0.8);
  rrect(g, b.x + 0.5, b.y + 9, 4, 8, 2);
  fillInk(g, '#4f9a4a', 0.7);
  rrect(g, b.x + 11.5, b.y + 5, 4, 7, 2);
  fillInk(g, '#4f9a4a', 0.7);
  g.strokeStyle = '#f3f0d8';
  g.lineWidth = 0.6;
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const yy = b.y + 4 + i * 3.4;
    g.moveTo(b.x + 4, yy);
    g.lineTo(b.x + 2.4, yy - 0.8);
    g.moveTo(b.x + 12, yy + 1.5);
    g.lineTo(b.x + 13.6, yy + 0.7);
  }
  g.stroke();
}
function drawLavaPool(g, cells, t) {
  const b = bounds(cells);
  rrect(g, b.x, b.y + 6, b.w, 10, 2);
  fillInk(g, '#4d3f3f', 0.8);
  g.fillStyle = '#e2582e';
  g.beginPath();
  g.moveTo(b.x + 2, b.y + 14);
  for (let i = 0; i <= 8; i++) g.lineTo(b.x + 2 + (i * (b.w - 4)) / 8, b.y + 7 + Math.sin(t * 0.1 + i) * 1.2);
  g.lineTo(b.x + b.w - 2, b.y + 14);
  g.closePath();
  g.fill();
  g.fillStyle = '#ffc04a';
  g.fillRect(b.x + 4 + ((t * 0.3) % (b.w - 10)), b.y + 9, 3, 1.2);
}
function drawCoin(g, [x, y], t) {
  const [cx, cy] = itemGlow(g, x, y, t);
  const w = Math.abs(Math.cos(t * 0.06)) * 5 + 1;
  g.beginPath();
  g.ellipse(cx, cy, w, 5.5, 0, 0, Math.PI * 2);
  fillInk(g, '#f6c63c', 0.8);
  g.fillStyle = '#d79a1c';
  g.beginPath();
  g.ellipse(cx, cy, w * 0.55, 3.4, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.fillRect(cx - w * 0.4, cy - 3, Math.max(0.6, w * 0.25), 2.5);
}
function drawJetpack(g, [x, y], t) {
  const [cx, cy] = itemGlow(g, x, y, t);
  for (const dx of [-3, 3]) {
    rrect(g, cx + dx - 2.4, cy - 5, 4.8, 9, 2);
    fillInk(g, '#a9b1bc', 0.7);
    g.fillStyle = '#e04a3c';
    g.fillRect(cx + dx - 2, cy - 3.5, 4, 1.5);
    g.fillStyle = Math.floor(t / 4) % 2 ? '#ffb340' : '#ffe08a';
    poly(g, [
      [cx + dx - 1.6, cy + 4.5],
      [cx + dx, cy + 7.5],
      [cx + dx + 1.6, cy + 4.5],
    ]);
    g.fill();
  }
}
function drawClock(g, [x, y], t) {
  const [cx, cy] = itemGlow(g, x, y, t);
  g.beginPath();
  g.arc(cx, cy, 6, 0, Math.PI * 2);
  fillInk(g, '#f3efe3', 1);
  g.strokeStyle = '#3c6fd1';
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(cx, cy, 5.2, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = DETAIL;
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(cx, cy);
  g.lineTo(cx + Math.cos(t * 0.03) * 3.8, cy + Math.sin(t * 0.03) * 3.8);
  g.moveTo(cx, cy);
  g.lineTo(cx, cy - 3);
  g.stroke();
  rrect(g, cx - 1.5, cy - 8.5, 3, 2.2, 0.6);
  fillInk(g, '#3c6fd1', 0.5);
}
function drawWing(g, [x, y], t) {
  const [cx, cy] = itemGlow(g, x, y, t);
  const f = Math.sin(t * 0.15) * 0.25;
  for (const s of [-1, 1]) {
    g.save();
    g.translate(cx, cy);
    g.scale(s, 1);
    g.rotate(-f);
    g.beginPath();
    g.moveTo(0, 1);
    g.quadraticCurveTo(4, -7, 8, -5);
    g.quadraticCurveTo(7, -2, 6, -1);
    g.quadraticCurveTo(6, 1, 4, 1.5);
    g.quadraticCurveTo(3, 3, 0, 2.5);
    g.closePath();
    fillInk(g, '#ffffff', 0.7);
    g.restore();
  }
}
function drawBoots(g, [x, y], t) {
  const [cx, cy] = itemGlow(g, x, y, t);
  g.beginPath();
  g.moveTo(cx - 3.5, cy - 5);
  g.lineTo(cx + 0.5, cy - 5);
  g.lineTo(cx + 0.5, cy + 1);
  g.lineTo(cx + 5, cy + 2);
  g.lineTo(cx + 5, cy + 5);
  g.lineTo(cx - 3.5, cy + 5);
  g.closePath();
  fillInk(g, '#33b8a6', 0.8);
  g.fillStyle = '#fff';
  g.fillRect(cx - 3.5, cy + 3.6, 8.5, 1.4);
  g.strokeStyle = '#fff';
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(cx - 6, cy - 2);
  g.lineTo(cx - 4.5, cy - 2);
  g.moveTo(cx - 7, cy + 1);
  g.lineTo(cx - 4.5, cy + 1);
  g.stroke();
}
function drawShieldItem(g, [x, y], t) {
  const [cx, cy] = itemGlow(g, x, y, t);
  g.beginPath();
  g.moveTo(cx, cy - 6);
  g.lineTo(cx + 5, cy - 4);
  g.quadraticCurveTo(cx + 5, cy + 3, cx, cy + 6.5);
  g.quadraticCurveTo(cx - 5, cy + 3, cx - 5, cy - 4);
  g.closePath();
  fillInk(g, '#5ab0f0', 0.9);
  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.fillRect(cx - 2.6, cy - 3.6, 1.4, 5);
}
function drawBalloon(g, [x, y], t) {
  const cx = x * TILE + 8;
  const cy = y * TILE + 6 + Math.sin(t * 0.06) * 1.5;
  g.strokeStyle = DETAIL;
  g.lineWidth = 0.5;
  g.beginPath();
  g.moveTo(cx, cy + 6);
  g.quadraticCurveTo(cx + 1.5, cy + 9, cx, cy + 11);
  g.stroke();
  g.beginPath();
  g.ellipse(cx, cy, 4.6, 5.6, 0, 0, Math.PI * 2);
  fillInk(g, '#f05a7a', 0.8);
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.beginPath();
  g.ellipse(cx - 1.6, cy - 2.4, 1.2, 1.8, -0.4, 0, Math.PI * 2);
  g.fill();
}
function drawBomb(g, [x, y], t, s) {
  const cx = x * TILE + 8;
  const cy = y * TILE + 9;
  ball(g, cx, cy, 5.5 * s, '#2f343c');
  g.strokeStyle = '#8e6539';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(cx + 3 * s, cy - 4 * s);
  g.quadraticCurveTo(cx + 5 * s, cy - 8 * s, cx + 7 * s, cy - 7 * s);
  g.stroke();
  g.fillStyle = Math.floor(t / 4) % 2 ? '#ffd23f' : '#ff7a2e';
  g.beginPath();
  g.arc(cx + 7 * s, cy - 7 * s, 1.5, 0, Math.PI * 2);
  g.fill();
}
function drawHammer(g, [x, y]) {
  const X = x * TILE;
  const Y = y * TILE;
  g.save();
  g.translate(X + 8, Y + 8);
  g.rotate(-0.6);
  rrect(g, -1.2, -2, 2.4, 10, 1);
  fillInk(g, PAL.wood, 0.7);
  rrect(g, -5.5, -6, 11, 5, 1.2);
  fillInk(g, '#8a929c', 0.8);
  g.restore();
}
