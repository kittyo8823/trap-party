// キャラ（淡い手描き風・輪郭なし）。足元の中心 (x, y) を基準に、ゲームの座標（1マス16）で描く
import { blob, poly, hatch } from './draw.js';

export const SPECIES = [
  { id: 'cat', name: 'ネコ', body: '#e7bb8e', shade: '#b08a66', belly: '#f6e5cf', ears: 'cat', tail: true, stripe: 'rgba(190,140,100,0.55)' },
  { id: 'dog', name: 'イヌ', body: '#d2b294', shade: '#9a7c60', belly: '#f1e3d3', ears: 'floppy', earColor: '#a98a6e', tail: true },
  { id: 'rabbit', name: 'ウサギ', body: '#ece6e1', shade: '#b8ada6', belly: '#f6efec', ears: 'long', inner: '#e8c9c9' },
  { id: 'frog', name: 'カエル', body: '#b7d3a0', shade: '#86a774', belly: '#e4eecb', eyes: 'top' },
  { id: 'penguin', name: 'ペンギン', body: '#7b8499', shade: '#5c6478', belly: '#f4f1ea', beak: '#e8bb8a', wings: 'flipper' },
  { id: 'octopus', name: 'タコ', body: '#e4a1a1', shade: '#b37878', belly: '#f0c3c0', legs: 'tentacle', spots: true },
  { id: 'crab', name: 'カニ', body: '#de9a8a', shade: '#ad6d60', belly: '#f0c9bb', claws: true, eyes: 'stalk', wide: true },
  { id: 'shark', name: 'サメ', body: '#a4b2c2', shade: '#7a8798', belly: '#eef1f4', fin: true, teeth: true },
  { id: 'alien', name: 'ウチュウジン', body: '#bcd8a8', shade: '#86a774', belly: '#d7e8c8', eyes: 'alien', antenna: true },
  { id: 'bigfoot', name: 'ビッグフット', body: '#a48a74', shade: '#7a6250', belly: '#c4ad96', fur: true, tall: true },
  { id: 'mothman', name: 'モスマン', body: '#8d8796', shade: '#6a6474', belly: '#a9a3b2', eyes: 'red', wings: 'moth' },
  { id: 'cyclops', name: 'ヒトツメ', body: '#bba7d6', shade: '#8f7aae', belly: '#ddd2ee', eyes: 'one', horn: true },
];
export const BY_SPECIES = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

const EYE = '#4a4248';

/**
 * @param st { pose:'idle'|'run'|'jump'|'fall'|'wall'|'crouch'|'dance'|'dead'|'punch', t, face, vx, vy, land(着地からのコマ) }
 */
export function drawCreature(g, speciesId, x, y, st) {
  const sp = BY_SPECIES[speciesId] || SPECIES[0];
  const t = st.t || 0;
  const pose = st.pose || 'idle';
  const seed = speciesId.length * 13;
  // 体の伸び縮み（ジャンプで縦に、着地・しゃがみで横に）
  let sx = 1;
  let sy = 1;
  let bob = 0;
  let tilt = 0;
  if (pose === 'jump') {
    sx = 0.88;
    sy = 1.12;
  } else if (pose === 'fall') {
    sx = 0.94;
    sy = 1.05;
  } else if (pose === 'crouch') {
    sx = 1.18;
    sy = 0.66;
  } else if (pose === 'run') {
    bob = Math.abs(Math.sin(t * 0.35)) * 1.2;
    tilt = 0.08;
  } else if (pose === 'idle') {
    sy = 1 + Math.sin(t * 0.06) * 0.025;
  } else if (pose === 'dance') {
    const k = Math.floor(t / 12) % 4;
    bob = [0, 2.5, 0, 2.5][k];
    tilt = [0.18, 0, -0.18, 0][k];
    sy = k % 2 ? 0.92 : 1.06;
    sx = k % 2 ? 1.08 : 0.95;
  } else if (pose === 'wall') {
    sx = 0.9;
  } else if (pose === 'punch') {
    tilt = 0.18;
  }
  if (st.land > 0 && st.land < 8 && pose !== 'crouch') {
    const k = (8 - st.land) / 8;
    sx *= 1 + 0.16 * k;
    sy *= 1 - 0.16 * k;
  }
  const H = (sp.tall ? 8.2 : 7.4) * sy;
  const W = (sp.wide ? 8.3 : 7.2) * sx;
  g.save();
  g.translate(x, y - bob);
  if (st.face < 0) g.scale(-1, 1);
  if (pose === 'dead') g.rotate(((t % 40) / 40) * Math.PI * 2);
  g.rotate(tilt);

  const cy = -H - 2.2; // 体の中心
  // 影
  g.save();
  g.scale(1, 1);
  g.fillStyle = 'rgba(80,70,70,0.12)';
  if (pose !== 'dead') {
    blob(g, 0, bob, W * 0.9, 1.4, 5, 10, 0.02);
    g.fill();
  }
  g.restore();

  // ---- うしろの部品 ----
  if (sp.tail) {
    g.strokeStyle = sp.body;
    g.lineWidth = 2;
    g.lineCap = 'round';
    g.beginPath();
    const wag = Math.sin(t * (pose === 'dance' ? 0.4 : 0.15)) * 2;
    g.moveTo(-W * 0.8, cy + 2);
    g.quadraticCurveTo(-W - 3, cy - 1, -W - 2 + wag, cy - 5);
    g.stroke();
  }
  if (sp.wings === 'moth') {
    const flap = pose === 'jump' || pose === 'fall' || pose === 'dance' ? Math.sin(t * 0.6) * 3 : 0;
    g.fillStyle = sp.shade;
    blob(g, -W * 0.7, cy - 2 - flap, 5, 6.5, seed + 1);
    g.fill();
    g.fillStyle = sp.body;
    blob(g, W * 0.55, cy - 2 - flap, 4.4, 6, seed + 2);
    g.fill();
  }
  if (sp.fin) {
    g.fillStyle = sp.shade;
    poly(
      g,
      [
        [-2.5, cy - H + 1],
        [0.5, cy - H - 5],
        [2.5, cy - H + 1.5],
      ],
      seed,
      0.3
    );
    g.fill();
  }

  // ---- 足 ----
  const footY = 0;
  const legTop = cy + H * 0.6;
  g.lineCap = 'round';
  if (sp.legs === 'tentacle') {
    g.strokeStyle = sp.body;
    g.lineWidth = 1.8;
    for (let i = 0; i < 5; i++) {
      const lx = -W * 0.6 + i * (W * 0.3);
      const sw = pose === 'run' ? Math.sin(t * 0.4 + i) * 2 : Math.sin(t * 0.08 + i) * 0.8;
      g.beginPath();
      g.moveTo(lx, legTop - 1);
      g.quadraticCurveTo(lx + sw, (legTop + footY) / 2, lx + sw * 1.4 + (i - 2) * 0.6, footY - 0.5);
      g.stroke();
    }
  } else if (pose !== 'crouch') {
    g.strokeStyle = sp.shade;
    g.lineWidth = 2;
    let a1 = 0;
    let a2 = 0;
    if (pose === 'run') {
      a1 = Math.sin(t * 0.35) * 0.9;
      a2 = -a1;
    } else if (pose === 'jump') {
      a1 = -0.5;
      a2 = 0.3;
    } else if (pose === 'fall' || pose === 'dead') {
      a1 = 0.4;
      a2 = -0.3;
    } else if (pose === 'dance') {
      a1 = Math.sin(t * 0.26) * 0.6;
      a2 = -a1;
    } else if (pose === 'wall') {
      a1 = 0.7;
      a2 = 0.5;
    }
    const len = Math.max(1.5, -legTop - 0.5);
    for (const [lx, a] of [
      [-W * 0.35, a1],
      [W * 0.35, a2],
    ]) {
      g.beginPath();
      g.moveTo(lx, legTop);
      g.lineTo(lx + Math.sin(a) * len, legTop + Math.cos(a) * len);
      g.stroke();
    }
  }

  // ---- 体 ----
  g.fillStyle = sp.body;
  blob(g, 0, cy, W, H, seed, 18, 0.04);
  g.fill();
  // かげ（左下に斜線）
  blob(g, 0, cy, W, H, seed, 18, 0.04);
  hatch(g, -W, cy - H, W * 0.9, H * 2, sp.shade, 2.4, 0.3, seed);
  // おなか
  g.fillStyle = sp.belly;
  blob(g, W * 0.18, cy + H * 0.22, W * 0.58, H * 0.56, seed + 3, 14, 0.05);
  g.fill();
  if (sp.stripe) {
    g.strokeStyle = sp.stripe;
    g.lineWidth = 1;
    g.beginPath();
    for (const k of [-0.35, 0, 0.35]) {
      g.moveTo(W * k, cy - H + 0.5);
      g.lineTo(W * k + 0.4, cy - H + 3);
    }
    g.stroke();
  }
  if (sp.spots) {
    g.fillStyle = sp.belly;
    for (const [dx, dy] of [
      [-0.45, -0.55],
      [-0.1, -0.75],
      [0.3, -0.6],
    ]) {
      blob(g, W * dx, cy + H * dy, 1, 0.8, seed + dx * 10, 8, 0.05);
      g.fill();
    }
  }
  if (sp.fur) {
    g.strokeStyle = sp.shade;
    g.lineWidth = 0.8;
    g.beginPath();
    for (let i = -3; i <= 3; i++) {
      g.moveTo(i * 1.8, cy - H + 1);
      g.lineTo(i * 1.8 + 0.6, cy - H - 0.6);
    }
    g.stroke();
  }

  // ---- 耳・角など ----
  const top = cy - H;
  if (sp.ears === 'cat') {
    g.fillStyle = sp.body;
    for (const ex of [-W * 0.45, W * 0.45]) {
      poly(
        g,
        [
          [ex - 2.4, top + 2.5],
          [ex + (ex > 0 ? 0.8 : -0.8), top - 3.2],
          [ex + 2.4, top + 2.5],
        ],
        seed + ex,
        0.25
      );
      g.fill();
    }
  } else if (sp.ears === 'floppy') {
    g.fillStyle = sp.earColor;
    for (const ex of [-W * 0.75, W * 0.6]) {
      blob(g, ex, top + 4, 1.8, 3.6, seed + ex, 10, 0.06);
      g.fill();
    }
  } else if (sp.ears === 'long') {
    const lean = pose === 'run' || pose === 'jump' ? -0.35 : pose === 'fall' ? 0.25 : 0;
    for (const ex of [-W * 0.3, W * 0.3]) {
      g.save();
      g.translate(ex, top + 1);
      g.rotate(lean + (ex > 0 ? 0.08 : -0.08));
      g.fillStyle = sp.body;
      blob(g, 0, -4.5, 1.8, 5, seed + ex, 12, 0.05);
      g.fill();
      g.fillStyle = sp.inner;
      blob(g, 0.2, -4.3, 0.8, 3.6, seed + ex + 1, 10, 0.05);
      g.fill();
      g.restore();
    }
  }
  if (sp.antenna) {
    g.strokeStyle = sp.shade;
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(0, top + 0.5);
    g.quadraticCurveTo(1, top - 3, 1.5 + Math.sin(t * 0.1) * 0.6, top - 5);
    g.stroke();
    g.fillStyle = '#efe2a6';
    blob(g, 1.5 + Math.sin(t * 0.1) * 0.6, top - 5.5, 1.4, 1.4, seed, 8, 0.04);
    g.fill();
  }
  if (sp.horn) {
    g.fillStyle = '#efe8da';
    poly(
      g,
      [
        [-1.4, top + 1.2],
        [0.3, top - 3],
        [1.4, top + 1.2],
      ],
      seed,
      0.2
    );
    g.fill();
  }
  if (sp.claws) {
    const up = pose === 'dance' ? -4 + Math.sin(t * 0.3) * 1.5 : pose === 'punch' ? -1 : 0;
    const reach = pose === 'punch' ? 4 : 0;
    g.fillStyle = sp.body;
    for (const [ex, s] of [
      [-W - 1.5, 1],
      [W + 1.5 + reach, 1],
    ]) {
      blob(g, ex, cy + 0.5 + up, 2.4 * s, 2.1, seed + ex, 10, 0.05);
      g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(W + 1.2 + reach, cy - 1 + up, 2, 0.8);
  }
  if (sp.wings === 'flipper') {
    const up = pose === 'dance' ? -4 + Math.sin(t * 0.4) * 2 : pose === 'jump' ? -2 : 0;
    g.fillStyle = sp.shade;
    blob(g, -W - 0.4, cy + 1 + up, 1.6, 3.6, seed + 7, 10, 0.05);
    g.fill();
  }

  // ---- 顔 ----
  const ex = W * 0.25;
  const ey = cy - H * 0.22;
  const dead = pose === 'dead';
  const blink = !dead && (t + 40) % 260 < 7;
  const eye = (x0, y0, r = 0.95) => {
    if (dead) {
      g.strokeStyle = EYE;
      g.lineWidth = 0.7;
      g.beginPath();
      g.moveTo(x0 - r, y0 - r);
      g.lineTo(x0 + r, y0 + r);
      g.moveTo(x0 + r, y0 - r);
      g.lineTo(x0 - r, y0 + r);
      g.stroke();
      return;
    }
    g.fillStyle = EYE;
    if (blink) g.fillRect(x0 - r, y0, r * 2, 0.5);
    else {
      blob(g, x0, y0, r * 0.9, r * 1.2, x0 * 10, 8, 0.04);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.75)';
      g.fillRect(x0 - r * 0.4, y0 - r * 0.6, r * 0.5, r * 0.5);
    }
  };
  if (sp.eyes === 'top') {
    g.fillStyle = sp.body;
    for (const dx of [ex - 1.5, ex + 3.2]) {
      blob(g, dx, top + 0.8, 2.1, 2, seed + dx, 10, 0.05);
      g.fill();
    }
    eye(ex - 1.3, top + 0.6);
    eye(ex + 3.4, top + 0.6);
  } else if (sp.eyes === 'stalk') {
    g.strokeStyle = sp.shade;
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(ex - 1, top + 1);
    g.lineTo(ex - 1.2, top - 3);
    g.moveTo(ex + 2.6, top + 1);
    g.lineTo(ex + 2.8, top - 3);
    g.stroke();
    eye(ex - 1.2, top - 3.6);
    eye(ex + 2.8, top - 3.6);
  } else if (sp.eyes === 'alien') {
    for (const dx of [ex - 1.4, ex + 2.8]) {
      if (dead) eye(dx, ey);
      else {
        g.fillStyle = '#4a4650';
        blob(g, dx, ey, 1.5, 2.1, dx * 7, 10, 0.04);
        g.fill();
        g.fillStyle = 'rgba(200,220,235,0.9)';
        g.fillRect(dx - 0.3, ey - 1.2, 0.8, 0.8);
      }
    }
  } else if (sp.eyes === 'one') {
    if (dead) eye(ex + 0.8, ey, 1.4);
    else {
      g.fillStyle = '#f4f1ea';
      blob(g, ex + 0.8, ey, 2.2, 2.2, seed, 10, 0.04);
      g.fill();
      eye(ex + 1.3, ey + 0.2, 1.1);
    }
  } else if (sp.eyes === 'red') {
    for (const dx of [ex - 1, ex + 2.6]) {
      if (dead) eye(dx, ey);
      else {
        g.fillStyle = '#c97b74';
        blob(g, dx, ey, 1.1, 1.1, dx * 3, 8, 0.04);
        g.fill();
      }
    }
  } else {
    eye(ex - 0.8, ey);
    eye(ex + 2.8, ey);
  }
  if (sp.beak) {
    g.fillStyle = sp.beak;
    poly(
      g,
      [
        [ex + 1, ey + 1.6],
        [W + 1.6, ey + 2.3],
        [ex + 1, ey + 3],
      ],
      seed,
      0.2
    );
    g.fill();
  } else if (sp.teeth) {
    g.fillStyle = '#f7f5f0';
    g.fillRect(ex - 0.5, ey + 2.4, 4.2, 1);
  } else if (!dead && sp.eyes !== 'alien') {
    g.strokeStyle = 'rgba(110,80,70,0.5)';
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(ex + 0.4, ey + 2.4);
    g.quadraticCurveTo(ex + 1, ey + (pose === 'dance' ? 3.6 : 3), ex + 1.6, ey + 2.4);
    g.stroke();
  }

  // パンチの手
  if (pose === 'punch') {
    g.fillStyle = sp.body;
    blob(g, W + 4, cy + 1, 2.2, 2, seed + 50, 10, 0.05);
    g.fill();
    g.strokeStyle = 'rgba(120,110,110,0.45)';
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(W + 7.5, cy - 1);
    g.lineTo(W + 9.5, cy - 2);
    g.moveTo(W + 7.8, cy + 1);
    g.lineTo(W + 10, cy + 1);
    g.moveTo(W + 7.5, cy + 3);
    g.lineTo(W + 9.5, cy + 4);
    g.stroke();
  }
  g.restore();
}

/** 体の状態からポーズを決める */
export function poseOf(p) {
  if (p.dead) return 'dead';
  if (p.dancing) return 'dance';
  if (p.punchT > 0) return 'punch';
  if (p.crouch) return 'crouch';
  if (!p.onGround) {
    if (p.onWall) return 'wall';
    return p.vy < 0 ? 'jump' : 'fall';
  }
  if (Math.abs(p.vx) > 0.3) return 'run';
  return 'idle';
}
