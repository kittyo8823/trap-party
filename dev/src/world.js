// ステージ＋置いたパーツでできた「世界」：当たり判定・ワナ・アイテム・置ける場所の判定
import { TILE, COLS, ROWS, VIEW_H } from './physics.js';
import { PART_BY_ID, partCells } from './parts.js';
import { hash } from './draw.js';

export const ZONE = 2; // スタートとゴールのまわり何マスに置けないか
const DIRS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

export class World {
  constructor(stage, parts = []) {
    this.stage = stage;
    this.setParts(parts);
    this.coinTaken = new Set(); // 取られたコインの uid
  }

  setParts(parts) {
    this.parts = parts;
    this.cells = new Map(); // "x,y" -> { pl, def }
    for (const pl of parts) {
      const def = PART_BY_ID[pl.type];
      if (!def) continue;
      for (const [x, y] of partCells(pl)) this.cells.set(`${x},${y}`, { pl, def });
    }
    this.shooters = parts
      .filter((pl) => PART_BY_ID[pl.type] && PART_BY_ID[pl.type].shooter)
      .map((pl) => {
        const d = DIRS[pl.rot % 4];
        // 矢がどこまで飛ぶか（壁に当たるまで）
        let n = 1;
        while (n < 40) {
          const tx = pl.x + d[0] * n;
          const ty = pl.y + d[1] * n;
          if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) break;
          if (this.terrain(tx, ty) === '#') break;
          const c = this.cells.get(`${tx},${ty}`);
          if (c && c.def.solid) break;
          n++;
        }
        return { pl, d, x0: pl.x * TILE + TILE / 2 + d[0] * 8, y0: pl.y * TILE + TILE / 2 + d[1] * 8, max: (n - 0.5) * TILE, phase: Math.floor(hash(pl.uid, 3) * 80) };
      });
  }

  terrain(tx, ty) {
    return this.stage.grid[ty] ? this.stage.grid[ty][tx] : undefined;
  }
  part(tx, ty) {
    return this.cells.get(`${tx},${ty}`);
  }

  // ---- physics.js から呼ばれる ----
  solidAt(tx, ty) {
    if (tx < 0 || tx >= COLS) return 'wall';
    if (ty < 0 || ty >= ROWS) return null;
    if (this.terrain(tx, ty) === '#') return 'ground';
    const c = this.part(tx, ty);
    if (c && c.def.solid) return c.def.ground || 'part';
    return null;
  }
  platformAt(tx, ty) {
    if (ty < 0 || ty >= ROWS || tx < 0 || tx >= COLS) return false;
    if (this.terrain(tx, ty) === '=') return true;
    const c = this.part(tx, ty);
    return !!(c && c.def.platform);
  }

  // ---- ワナ ----
  /** 体がワナに当たっているか。当たっていれば { by: 置いた人のid or null, what } */
  hazard(b, rt) {
    if (b.y > VIEW_H + 12) return { by: null, what: 'fall' };
    const x0 = Math.floor(b.x / TILE);
    const x1 = Math.floor((b.x + b.w) / TILE);
    const y0 = Math.floor(b.y / TILE);
    const y1 = Math.floor((b.y + b.h) / TILE);
    for (let ty = y0; ty <= y1; ty++)
      for (let tx = x0; tx <= x1; tx++) {
        if (this.terrain(tx, ty) === '^' && overlap(b, spikeRect(tx, ty, 0))) return { by: null, what: 'spikes' };
        const c = this.part(tx, ty);
        if (!c) continue;
        if (c.def.hazard === 'spikes' && overlap(b, spikeRect(tx, ty, c.pl.rot % 4))) return { by: c.pl.owner, what: 'spikes' };
      }
    // ノコギリ（丸い当たり判定）
    for (const pl of this.parts) {
      if (pl.type !== 'saw') continue;
      if (circleRect(pl.x * TILE + 8, pl.y * TILE + 8, 6.2, b)) return { by: pl.owner, what: 'saw' };
    }
    // 矢
    for (const a of this.arrows(rt)) if (circleRect(a.x, a.y, 2, b)) return { by: a.owner, what: 'arrow' };
    return null;
  }

  /** 今飛んでいる矢（決まった時間ごとに発射するので、全員の画面で同じ位置になる） */
  arrows(rt) {
    const out = [];
    const period = 140;
    const speed = 2.6;
    for (const s of this.shooters) {
      const k = Math.floor((rt - s.phase) / period);
      for (const kk of [k, k - 1]) {
        if (kk < 0) continue;
        const dt = rt - s.phase - kk * period;
        const dist = dt * speed;
        if (dist < 0 || dist > s.max) continue;
        out.push({ x: s.x0 + s.d[0] * dist, y: s.y0 + s.d[1] * dist, dx: s.d[0], dy: s.d[1], owner: s.pl.owner });
      }
    }
    return out;
  }

  /** バネ・ベルトコンベアなど、乗ったときの効果 */
  surfaces(b, fx) {
    // バネ：面に触れたらその向きに飛ばす
    for (const pl of this.parts) {
      if (pl.type !== 'spring') continue;
      const r = pl.rot % 4;
      const n = [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ][r];
      const cx = pl.x * TILE;
      const cy = pl.y * TILE;
      // 面のすぐ外側の細い帯
      const face = r === 0 ? { x: cx + 1, y: cy - 2, w: 14, h: 3 } : r === 1 ? { x: cx + TILE - 1, y: cy + 1, w: 3, h: 14 } : r === 2 ? { x: cx + 1, y: cy + TILE - 1, w: 14, h: 3 } : { x: cx - 2, y: cy + 1, w: 3, h: 14 };
      if (overlap(b, face) && (b.vx * n[0] + b.vy * n[1] <= 0.5 || b.onGround)) {
        const power = 9.4;
        if (n[1] !== 0) b.vy = n[1] * power;
        else {
          b.vx = n[0] * 6;
          b.vy = Math.min(b.vy, -3.5);
        }
        b.onGround = false;
        b.coyote = 0;
        fx.springs[pl.uid] = 12;
      }
    }
    // ベルトコンベア
    if (b.onGround) {
      const tx = Math.floor((b.x + b.w / 2) / TILE);
      const ty = Math.floor((b.y + b.h + 1) / TILE);
      const c = this.part(tx, ty);
      if (c && c.def.ground === 'conveyor') {
        const dir = c.pl.rot % 4 === 2 ? -1 : 1;
        b.convey = dir * 1.1;
      } else b.convey = 0;
    } else b.convey = 0;
  }

  /** アイテム：触れたものを返す */
  items(b) {
    const out = [];
    for (const pl of this.parts) {
      const def = PART_BY_ID[pl.type];
      if (!def.item) continue;
      if (def.item === 'coin' && this.coinTaken.has(pl.uid)) continue;
      if (circleRect(pl.x * TILE + 8, pl.y * TILE + 8, 6, b)) out.push({ pl, item: def.item });
    }
    return out;
  }

  atGoal(b) {
    const g = this.stage.goal;
    return overlap(b, { x: g.x * TILE + 2, y: (g.y - 1) * TILE, w: 12, h: 2 * TILE });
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
// トゲの当たる部分（とがっている側だけ、少し小さめ）
function spikeRect(tx, ty, rot) {
  const x = tx * TILE;
  const y = ty * TILE;
  return [
    { x: x + 2, y: y + 7, w: 12, h: 9 },
    { x: x, y: y + 2, w: 9, h: 12 },
    { x: x + 2, y: y, w: 12, h: 9 },
    { x: x + 7, y: y + 2, w: 9, h: 12 },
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
  for (const pl of parts) for (const [cx, cy] of partCells(pl)) taken.add(`${cx},${cy}`);
  for (const [cx, cy] of cells) {
    if (cx < 0 || cy < 0 || cx >= COLS || cy >= ROWS) return false;
    if (inZone(stage, cx, cy)) return false;
    if (def.bomb) continue; // ばくだんはどこでも（スタート・ゴールのまわり以外）
    const t = stage.grid[cy][cx];
    if (t === '#' || t === '=' || t === '^') return false;
    if (taken.has(`${cx},${cy}`)) return false;
  }
  return true;
}

/** ばくだん：まわりのパーツを消す */
export function explode(parts, x, y, r) {
  return parts.filter((pl) => !partCells(pl).some(([cx, cy]) => Math.hypot(cx - x, cy - y) <= r));
}
