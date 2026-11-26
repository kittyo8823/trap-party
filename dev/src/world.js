// ステージ＋置いたパーツでできた「世界」：当たり判定・ワナ・アイテム・置ける場所の判定
// 動くワナは時間 rt だけで位置が決まる（全員の画面で同じになる）
import { TILE } from './physics.js';
import { platforms as gimPlatforms, dangers as gimDangers, tideLevel } from './gimmicks.js';
import { PART_BY_ID, partCells, DIRS, moverPos, pendulumPos, orbitPos, railPos, flameState, laserState, fenceOn, cloudOn, phaseOf } from './parts.js';

export const ZONE = 2; // スタートとゴールのまわり何マスに置けないか
const SHOT = { arrow: { period: 140, speed: 2.6, r: 2 }, ball: { period: 200, speed: 1.7, r: 3.6 } };

export class World {
  constructor(stage, parts = []) {
    this.stage = stage;
    this.rt = 0;
    this.mods = {};
    this.gims = stage.gims || [];
    this.reset();
    this.setParts(parts);
  }
  /** ラウンドごとに戻す状態 */
  reset() {
    this.coinTaken = new Set();
    this.crumbles = new Map(); // uid -> 崩れ始めた時間
    this.icicles = new Map(); // uid -> 落ち始める時間
    this.mines = new Map(); // uid -> 爆発した時間
  }

  setParts(parts) {
    this.placed = parts;
    this.parts = [...(this.stage.fixed || []), ...parts];
    this.cells = new Map(); // "x,y" -> { pl, def }
    for (const pl of this.parts) {
      const def = PART_BY_ID[pl.type];
      if (!def) continue;
      for (const [x, y] of partCells(pl)) this.cells.set(`${x},${y}`, { pl, def });
    }
    const of = (pred) => this.parts.filter((pl) => PART_BY_ID[pl.type] && pred(PART_BY_ID[pl.type]));
    this.shooters = of((d) => d.shooter).map((pl) => {
      const d = DIRS[pl.rot % 4];
      const kind = PART_BY_ID[pl.type].shooter;
      return { pl, d, kind, ...SHOT[kind], x0: pl.x * TILE + 8 + d[0] * 8, y0: pl.y * TILE + 8 + d[1] * 8, max: (this.reach(pl.x, pl.y, d, 40) - 0.5) * TILE, phase: phaseOf(pl) };
    });
    this.lasers = of((d) => d.kind === 'laser').map((pl) => {
      const d = DIRS[pl.rot % 4];
      const n = this.reach(pl.x, pl.y, d, 40);
      return { pl, d, x0: pl.x * TILE + 8 + d[0] * 8, y0: pl.y * TILE + 8 + d[1] * 8, len: (n - 0.5) * TILE };
    });
    this.flames = of((d) => d.kind === 'flame').map((pl) => {
      const d = DIRS[pl.rot % 4];
      return { pl, d, len: Math.min(3, this.reach(pl.x, pl.y, d, 3) - 1) * TILE + 6 };
    });
    this.fans = of((d) => d.kind === 'fan').map((pl) => {
      const d = DIRS[pl.rot % 4];
      const n = Math.min(6, this.reach(pl.x, pl.y, d, 6) - 1);
      const x0 = pl.x + (d[0] > 0 ? 1 : d[0] < 0 ? -n : 0);
      const y0 = pl.y + (d[1] > 0 ? 1 : d[1] < 0 ? -n : 0);
      return { pl, d, rect: { x: x0 * TILE, y: y0 * TILE, w: (d[0] ? n : 1) * TILE, h: (d[1] ? n : 1) * TILE } };
    });
    this.movers = of((d) => d.kind === 'mover');
    this.byKind = {};
    for (const pl of this.parts) {
      const def = PART_BY_ID[pl.type];
      const k = def && (def.kind || def.hazard || def.item);
      if (k) (this.byKind[k] = this.byKind[k] || []).push(pl);
    }
  }
  kind(k) {
    return this.byKind[k] || [];
  }
  /** (x,y) から向き d に何マス進むと壁にぶつかるか */
  reach(x, y, d, max) {
    let n = 1;
    while (n < max) {
      const tx = x + d[0] * n;
      const ty = y + d[1] * n;
      if (tx < 0 || ty < 0 || tx >= this.stage.cols || ty >= this.stage.rows) break;
      const t = this.terrain(tx, ty);
      if (t === '#' || t === 'I') break;
      const c = this.cells.get(`${tx},${ty}`);
      if (c && c.def.solid) break;
      n++;
    }
    return n;
  }

  terrain(tx, ty) {
    return this.stage.grid[ty] ? this.stage.grid[ty][tx] : undefined;
  }
  part(tx, ty) {
    return this.cells.get(`${tx},${ty}`);
  }
  crumbleState(uid) {
    const s = this.crumbles.get(uid);
    if (s == null) return 0;
    const dt = this.rt - s;
    if (dt < 36) return 1;
    if (dt < 36 + 300) return 2;
    this.crumbles.delete(uid);
    return 0;
  }

  // ---- physics.js から呼ばれる ----
  solidAt(tx, ty) {
    if (tx < 0 || tx >= this.stage.cols) return 'wall';
    if (ty < 0 || ty >= this.stage.rows) return null;
    const t = this.terrain(tx, ty);
    if (t === '#') return 'ground';
    if (t === 'I') return 'ice';
    const c = this.part(tx, ty);
    if (c && c.def.solid) {
      if (c.def.kind === 'crumble' && this.crumbleState(c.pl.uid) === 2) return null;
      return c.def.ground || 'part';
    }
    return null;
  }
  platformAt(tx, ty) {
    if (ty < 0 || ty >= this.stage.rows || tx < 0 || tx >= this.stage.cols) return false;
    if (this.terrain(tx, ty) === '=') return true;
    const c = this.part(tx, ty);
    if (!c || !c.def.platform) return false;
    if (c.def.kind === 'cloud') return cloudOn(c.pl, this.rt);
    return true;
  }
  /** 動く足場（パーツの動く床＋ステージの仕掛け）の上面の一覧 */
  movingTops(t) {
    const out = this.movers.map((pl) => {
      const m = moverPos(pl, t);
      return { key: `p${pl.uid}`, x: m.x, y: m.y, w: m.w };
    });
    for (const p of gimPlatforms(this.gims, t)) out.push({ key: `g${p.key}`, x: p.x, y: p.y, w: p.w });
    return out;
  }
  topByKey(key, t) {
    return this.movingTops(t).find((m) => m.key === key) || null;
  }
  /** 動く床：落ちてきた足が床の上面を通るか（床が上がってくる時のために、1コマ前の高さも見る） */
  moverAt(b, d) {
    const feet = b.y + b.h;
    const prev = this.movingTops(this.rt - 1);
    for (const m of this.movingTops(this.rt)) {
      if (b.x + b.w <= m.x || b.x >= m.x + m.w) continue;
      const p = prev.find((q) => q.key === m.key);
      const top = Math.max(m.y, p ? p.y : m.y);
      if (feet <= top + 0.6 && feet + d >= m.y) return true;
    }
    return false;
  }
  /** 乗っている動く床（体を一緒に動かすため）。足を床の上面にそろえる */
  standingMover(b) {
    const feet = b.y + b.h;
    for (const m of this.movingTops(this.rt)) {
      if (b.x + b.w <= m.x || b.x >= m.x + m.w) continue;
      if (feet > m.y - 1.2 && feet < m.y + 3) {
        b.y = m.y - b.h;
        return m.key;
      }
    }
    return null;
  }

  // ---- ワナ ----
  /** 体がワナに当たっているか。当たっていれば { by: 置いた人のid or null, what } */
  hazard(b, rt) {
    if (b.y > this.stage.rows * TILE + 12) return { by: null, what: 'fall' };
    const x0 = Math.floor(b.x / TILE);
    const x1 = Math.floor((b.x + b.w) / TILE);
    const y0 = Math.floor(b.y / TILE);
    const y1 = Math.floor((b.y + b.h) / TILE);
    for (let ty = y0; ty <= y1; ty++)
      for (let tx = x0; tx <= x1; tx++) {
        const t = this.terrain(tx, ty);
        if (t === '^' && overlap(b, spikeRect(tx, ty, 0))) return { by: null, what: 'spikes' };
        if ((t === 'w' || t === 'L') && overlap(b, { x: tx * TILE, y: ty * TILE + 6, w: TILE, h: 10 })) return { by: null, what: t === 'L' ? 'lava' : 'water' };
        const c = this.part(tx, ty);
        if (!c) continue;
        const h = c.def.hazard;
        const by = c.pl.owner || null;
        if (h === 'spikes' && overlap(b, spikeRect(tx, ty, c.pl.rot % 4))) return { by, what: 'spikes' };
        if (h === 'jaws' && overlap(b, { x: tx * TILE + 2, y: ty * TILE + 8, w: 12, h: 8 })) return { by, what: 'jaws' };
        if (h === 'cactus' && overlap(b, { x: tx * TILE + 2, y: ty * TILE + 2, w: 12, h: 14 })) return { by, what: 'cactus' };
        if (h === 'lava' && overlap(b, { x: tx * TILE, y: ty * TILE + 8, w: TILE, h: 8 })) return { by, what: 'lava' };
        if (c.def.kind === 'fence' && fenceOn(c.pl, rt) && overlap(b, { x: tx * TILE + 5, y: ty * TILE + 5, w: 6, h: 6 })) return { by, what: 'fence' };
        if (c.def.kind === 'mine' && !this.mines.has(c.pl.uid) && overlap(b, { x: tx * TILE + 2, y: ty * TILE + 9, w: 12, h: 7 })) {
          this.mines.set(c.pl.uid, rt);
          return { by, what: 'mine', mine: c.pl.uid };
        }
      }
    for (const pl of this.kind('saw')) {
      const def = PART_BY_ID[pl.type];
      const s = def.r > 10 ? 16 : 8;
      if (circleRect(pl.x * TILE + s, pl.y * TILE + s, def.r, b)) return { by: pl.owner, what: 'saw' };
    }
    for (const pl of this.kind('ball')) if (circleRect(pl.x * TILE + 8, pl.y * TILE + 8, 6.5, b)) return { by: pl.owner, what: 'spikeball' };
    for (const pl of this.kind('pendulum')) {
      const p = pendulumPos(pl, rt);
      if (circleRect(p.x, p.y, 6.8, b)) return { by: pl.owner, what: 'pendulum' };
    }
    for (const pl of this.kind('orbit')) {
      const p = orbitPos(pl, rt);
      if (circleRect(p.x, p.y, 6, b)) return { by: pl.owner, what: 'saw' };
    }
    for (const pl of this.kind('rail')) {
      const p = railPos(pl, rt);
      if (circleRect(p.x, p.y, 6.2, b)) return { by: pl.owner, what: 'saw' };
    }
    for (const pl of this.kind('whirl')) if (circleRect(pl.x * TILE + 8, pl.y * TILE + 8, 4, b)) return { by: pl.owner, what: 'whirl' };
    for (const f of this.flames) {
      if (flameState(f.pl, rt) !== 2) continue;
      if (overlap(b, beamRect(f.pl.x * TILE + 8 + f.d[0] * 8, f.pl.y * TILE + 8 + f.d[1] * 8, f.d, f.len, 9))) return { by: f.pl.owner, what: 'flame' };
    }
    for (const l of this.lasers) {
      if (laserState(l.pl, rt) !== 2) continue;
      if (overlap(b, beamRect(l.x0, l.y0, l.d, l.len, 4))) return { by: l.pl.owner, what: 'laser' };
    }
    for (const pl of this.kind('icicle')) {
      const s = this.icicleState(pl, rt);
      if (s.fallY > 0 && !s.gone && overlap(b, { x: pl.x * TILE + 4, y: pl.y * TILE + s.fallY + 2, w: 8, h: 12 })) return { by: pl.owner, what: 'icicle' };
    }
    for (const a of this.arrows(rt)) if (circleRect(a.x, a.y, a.r, b)) return { by: a.owner, what: a.kind };
    // ステージの仕掛け
    for (const d of gimDangers(this.gims, rt)) {
      if (d.c && circleRect(d.c[0], d.c[1], d.c[2], b)) return { by: null, what: d.what };
      if (d.r && overlap(b, d.r)) return { by: null, what: d.what };
    }
    const tl = tideLevel(this.gims, rt);
    if (tl && b.y + b.h > tl.y + 5) return { by: null, what: tl.kind === 'L' ? 'lava' : 'water' };
    return null;
  }

  /** 今飛んでいる矢・砲弾（決まった時間ごとに発射するので、全員の画面で同じ位置になる） */
  arrows(rt) {
    const out = [];
    for (const s of this.shooters) {
      const k = Math.floor((rt - s.phase) / s.period);
      for (const kk of [k, k - 1, k - 2]) {
        if (kk < 0) continue;
        const dist = (rt - s.phase - kk * s.period) * s.speed;
        if (dist < 0 || dist > s.max) continue;
        out.push({ x: s.x0 + s.d[0] * dist, y: s.y0 + s.d[1] * dist, dx: s.d[0], dy: s.d[1], owner: s.pl.owner, kind: s.kind, r: s.r });
      }
    }
    return out;
  }
  /** レーザーの光線（絵用） */
  beams(rt) {
    return this.lasers.map((l) => ({ x0: l.x0, y0: l.y0, x1: l.x0 + l.d[0] * l.len, y1: l.y0 + l.d[1] * l.len, s: laserState(l.pl, rt) }));
  }

  // ---- つらら：下を通ると落ちる ----
  icicleState(pl, rt) {
    const s = this.icicles.get(pl.uid);
    if (s == null) return { fallY: 0 };
    const dt = rt - s;
    if (dt < 0) return { fallY: 0, shake: true };
    if (dt > 260) {
      this.icicles.delete(pl.uid);
      return { fallY: 0 };
    }
    const y = Math.min(0.2 * dt * dt, 20 * TILE);
    // 地面にぶつかったら消える
    const ty = Math.floor((pl.y * TILE + y + 15) / TILE);
    if (ty >= this.stage.rows || this.solidAt(pl.x, ty)) return { fallY: y, gone: true };
    return { fallY: y };
  }
  triggerIcicles(bodies, rt) {
    for (const pl of this.kind('icicle')) {
      if (this.icicles.has(pl.uid)) continue;
      for (const b of bodies) {
        const cx = b.x + b.w / 2;
        if (Math.abs(cx - (pl.x * TILE + 8)) > 11 || b.y < pl.y * TILE || b.y > (pl.y + 9) * TILE) continue;
        let clear = true;
        for (let ty = pl.y + 1; ty < Math.floor(b.y / TILE); ty++) if (this.solidAt(pl.x, ty)) clear = false;
        if (clear) {
          this.icicles.set(pl.uid, rt + 14);
          break;
        }
      }
    }
  }

  /** バネ・コンベア・送風機・バンパー・うずまきなど、触れたときの効果。崩れる床を踏んだら返す */
  surfaces(b, fx) {
    const out = [];
    // バネ：面に触れたらその向きに飛ばす
    for (const pl of this.kind('spring')) {
      const r = pl.rot % 4;
      const n = [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ][r];
      const cx = pl.x * TILE;
      const cy = pl.y * TILE;
      const face = r === 0 ? { x: cx + 1, y: cy - 2, w: 14, h: 3 } : r === 1 ? { x: cx + TILE - 1, y: cy + 1, w: 3, h: 14 } : r === 2 ? { x: cx + 1, y: cy + TILE - 1, w: 14, h: 3 } : { x: cx - 2, y: cy + 1, w: 3, h: 14 };
      if (overlap(b, face) && (b.vx * n[0] + b.vy * n[1] <= 0.5 || b.onGround)) {
        if (n[1] !== 0) b.vy = n[1] * 9.4;
        else {
          b.vx = n[0] * 6;
          b.vy = Math.min(b.vy, -3.5);
        }
        b.onGround = false;
        b.coyote = 0;
        fx.springs[pl.uid] = 12;
        out.push({ type: 'spring' });
      }
    }
    for (const pl of this.kind('tramp')) {
      const top = { x: pl.x * TILE + 1, y: pl.y * TILE - 2, w: 30, h: 3 };
      if (overlap(b, top) && b.vy >= -0.5) {
        b.vy = -11;
        b.onGround = false;
        b.coyote = 0;
        fx.springs[pl.uid] = 12;
        out.push({ type: 'spring' });
      }
    }
    // バンパー：はじき返す
    for (const pl of this.kind('bumper')) {
      const cx = pl.x * TILE + 8;
      const cy = pl.y * TILE + 8;
      if (!circleRect(cx, cy, 8, b)) continue;
      const dx = b.x + b.w / 2 - cx;
      const dy = b.y + b.h / 2 - cy;
      const l = Math.hypot(dx, dy) || 1;
      b.vx = (dx / l) * 5;
      b.vy = Math.min((dy / l) * 5.5, -2.5);
      b.onGround = false;
      b.lock = 10;
      b.lockDir = -Math.sign(dx);
      fx.springs[pl.uid] = 12;
      out.push({ type: 'bumper' });
    }
    // 送風機
    for (const f of this.fans) {
      const c = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
      const r = f.rect;
      if (c.x < r.x || c.x > r.x + r.w || c.y < r.y || c.y > r.y + r.h) continue;
      if (f.d[1] < 0) {
        b.vy = Math.max(b.vy - 0.95, -4.4);
        b.onGround = false;
      } else if (f.d[1] > 0) b.vy = Math.min(b.vy + 0.35, 6);
      else b.vx = Math.max(-4.2, Math.min(4.2, b.vx + f.d[0] * 0.5));
    }
    // うずまき：吸い込む
    for (const pl of this.kind('whirl')) {
      const cx = pl.x * TILE + 8;
      const cy = pl.y * TILE + 8;
      const dx = cx - (b.x + b.w / 2);
      const dy = cy - (b.y + b.h / 2);
      const d = Math.hypot(dx, dy);
      const R = TILE * 3.6;
      if (d > R || d < 1) continue;
      const k = 0.26 * (1 - d / R) + 0.05;
      b.vx += (dx / d) * k;
      b.vy += (dy / d) * k;
    }
    // 足もと：コンベア・加速パネル・崩れる床
    b.convey = 0;
    if (b.onGround) {
      for (const fx2 of [b.x + 1, b.x + b.w / 2, b.x + b.w - 1]) {
        const tx = Math.floor(fx2 / TILE);
        const ty = Math.floor((b.y + b.h + 1) / TILE);
        const c = this.part(tx, ty);
        if (!c) continue;
        if (c.def.ground === 'conveyor' && !b.convey) b.convey = (c.pl.rot % 4 === 2 ? -1 : 1) * 1.1;
        if (c.def.ground === 'boost') {
          const dir = c.pl.rot % 4 === 2 ? -1 : 1;
          b.vx = Math.max(-5, Math.min(5, b.vx + dir * 0.5));
          b.boostT = 50;
        }
        if (c.def.kind === 'crumble' && !this.crumbles.has(c.pl.uid)) {
          this.crumbles.set(c.pl.uid, this.rt);
          out.push({ type: 'crumble', uid: c.pl.uid });
        }
      }
    }
    return out;
  }

  /** アイテム：触れたものを返す */
  items(b) {
    const out = [];
    for (const pl of this.parts) {
      const def = PART_BY_ID[pl.type];
      if (!def.item) continue;
      if (this.coinTaken.has(pl.uid)) continue;
      if (circleRect(pl.x * TILE + 8, pl.y * TILE + 8, 6.5, b)) out.push({ pl, item: def.item });
    }
    return out;
  }

  atGoal(b) {
    const g = this.stage.goal;
    return overlap(b, { x: g.x * TILE + 1, y: (g.y - 1) * TILE, w: 14, h: 2 * TILE });
  }

  /** パーツの絵に渡す状態 */
  partState(pl, fx) {
    const def = PART_BY_ID[pl.type];
    const st = { springT: fx && fx.springs[pl.uid] };
    if (def.kind === 'crumble') st.crumble = this.crumbleState(pl.uid);
    if (def.kind === 'icicle') Object.assign(st, this.icicleState(pl, this.rt));
    if (def.kind === 'mine' && this.mines.has(pl.uid)) {
      const dt = this.rt - this.mines.get(pl.uid);
      if (dt < 24) st.boom = dt;
      else st.used = true;
    }
    return st;
  }
}

function overlap(a, r) {
  return a.x < r.x + r.w && a.x + a.w > r.x && a.y < r.y + r.h && a.y + a.h > r.y;
}
function circleRect(cx, cy, r, b) {
  const nx = Math.max(b.x, Math.min(cx, b.x + b.w));
  const ny = Math.max(b.y, Math.min(cy, b.y + b.h));
  return (nx - cx) ** 2 + (ny - cy) ** 2 < r * r;
}
function beamRect(x0, y0, d, len, th) {
  const x1 = x0 + d[0] * len;
  const y1 = y0 + d[1] * len;
  return { x: Math.min(x0, x1) - (d[0] ? 0 : th / 2), y: Math.min(y0, y1) - (d[1] ? 0 : th / 2), w: Math.abs(x1 - x0) + (d[0] ? 0 : th), h: Math.abs(y1 - y0) + (d[1] ? 0 : th) };
}
// トゲの当たる部分（とがっている側だけ、少し小さめ）
function spikeRect(tx, ty, rot) {
  const x = tx * TILE;
  const y = ty * TILE;
  return [
    { x: x + 2, y: y + 6, w: 12, h: 10 },
    { x: x, y: y + 2, w: 10, h: 12 },
    { x: x + 2, y: y, w: 12, h: 10 },
    { x: x + 6, y: y + 2, w: 10, h: 12 },
  ][rot];
}

// ---- 置ける場所の判定（ホストも参加者も同じ判定を使う） ----
export function inZone(stage, x, y) {
  const near = (p) => Math.abs(x - p.x) <= ZONE && y - p.y <= ZONE && p.y - y <= ZONE + 1;
  return near(stage.start) || near(stage.goal);
}

export function canPlace(stage, parts, type, x, y, rot) {
  const def = PART_BY_ID[type];
  if (!def) return false;
  const cells = partCells({ type, x, y, rot });
  const taken = new Set();
  for (const pl of [...(stage.fixed || []), ...parts]) for (const [cx, cy] of partCells(pl)) taken.add(`${cx},${cy}`);
  for (const [cx, cy] of cells) {
    if (cx < 0 || cy < 0 || cx >= stage.cols || cy >= stage.rows) return false;
    if (inZone(stage, cx, cy)) return false;
    if (def.bomb) continue; // 爆弾はどこでも（スタート・ゴールのまわり以外）
    const t = stage.grid[cy][cx];
    if (t !== '.') return false;
    if (taken.has(`${cx},${cy}`)) return false;
  }
  return true;
}

/** 爆弾：まわりのパーツを消す（ステージに最初からあるものは消えない） */
export function explode(parts, x, y, r) {
  return parts.filter((pl) => pl.fixed || !partCells(pl).some(([cx, cy]) => Math.hypot(cx - x, cy - y) <= r));
}
