// キャラ（淡い手描き風・輪郭なし）。足元の中心 (x, y) を基準に、ゲームの座標（1マス16）で描く
import { blob, poly, hatch } from './draw.js';

export const SPECIES = [
  { id: 'cat', name: 'ネコ', body: '#f0a35a', shade: '#c77a35', belly: '#fde2bf', ears: 'cat', tail: true, stripe: '#c77a35' },
  { id: 'dog', name: 'イヌ', body: '#d9b48c', shade: '#a98159', belly: '#f6e6d2', ears: 'floppy', earColor: '#8a6544', tail: true },
  { id: 'rabbit', name: 'ウサギ', body: '#f3eeea', shade: '#c4b6ad', belly: '#ffffff', ears: 'long', inner: '#f2a7b3' },
  { id: 'frog', name: 'カエル', body: '#7cc35b', shade: '#4f9439', belly: '#d9f0b4', eyes: 'top' },
  { id: 'penguin', name: 'ペンギン', body: '#3e4a66', shade: '#28314a', belly: '#f7f5ee', beak: '#f4a93c', wings: 'flipper' },
  { id: 'octopus', name: 'タコ', body: '#ec6f6f', shade: '#bd4a4f', belly: '#f7a7a0', legs: 'tentacle', spots: true },
  { id: 'crab', name: 'カニ', body: '#e65c46', shade: '#b23d2e', belly: '#f7a28c', claws: true, eyes: 'stalk', wide: true },
  { id: 'shark', name: 'サメ', body: '#7f97b0', shade: '#56708b', belly: '#f1f4f7', fin: true, teeth: true },
  { id: 'alien', name: 'ウチュウジン', body: '#9ee07a', shade: '#62a947', belly: '#cdf2b5', eyes: 'alien', antenna: true },
  { id: 'bigfoot', name: 'ビッグフット', body: '#8d6a4d', shade: '#5f4530', belly: '#b99878', fur: true, tall: true },
  { id: 'mothman', name: 'モスマン', body: '#5e5a6e', shade: '#3d3a4a', belly: '#8b8699', eyes: 'red', wings: 'moth' },
  { id: 'cyclops', name: 'ヒトツメ', body: '#a68ae0', shade: '#7559b8', belly: '#d9ccf5', eyes: 'one', horn: true },
  { id: 'fox', name: 'キツネ', body: '#ea7a34', shade: '#b8541c', belly: '#fff4e6', ears: 'cat', tail: 'bushy', muzzle: true },
  { id: 'bear', name: 'クマ', body: '#8a5a3c', shade: '#5f3c26', belly: '#c79a74', ears: 'round', wide: true },
  { id: 'jelly', name: 'クラゲ', body: '#9fd3f0', shade: '#6aa9d0', belly: '#e1f4ff', legs: 'tentacle', dome: true, alpha: 0.88 },
  { id: 'turtle', name: 'カメ', body: '#8fcf7a', shade: '#5b9a4a', belly: '#f0e6b8', shell: '#a87a45' },
  { id: 'puffer', name: 'フグ', body: '#f2d36a', shade: '#c9a43a', belly: '#fff6d6', puff: true, wide: true },
  { id: 'kappa', name: 'カッパ', body: '#5fb28e', shade: '#3d8466', belly: '#e9e2a6', dish: true, beak: '#f0c048', shell: '#6f8a4a' },
  { id: 'chupa', name: 'チュパカブラ', body: '#7d8a7a', shade: '#55604f', belly: '#a9b3a3', eyes: 'red', backSpikes: true, teeth: true },
  { id: 'tsuchi', name: 'ツチノコ', body: '#b49a62', shade: '#836c3e', belly: '#eadcb2', stripe: '#6e5932', wide: true, tongue: true },
];
export const BY_SPECIES = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

const EYE = '#231e26';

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

  // ---- うしろの部品 ----
  if (sp.tail === 'bushy') {
    const wag = Math.sin(t * (pose === 'dance' ? 0.4 : 0.15)) * 0.25;
    g.save();
    g.translate(-W * 0.8, cy + 2);
    g.rotate(-0.6 + wag);
    g.fillStyle = sp.body;
    blob(g, -4, 0, 5, 2.6, seed + 40, 12, 0.02);
    g.fill();
    g.fillStyle = sp.belly;
    blob(g, -7.6, 0, 1.8, 1.6, seed + 41, 8, 0.02);
    g.fill();
    g.restore();
  } else if (sp.tail) {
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
  if (sp.shell) {
    g.fillStyle = sp.shell;
    blob(g, -W * 0.45, cy - 0.5, W * 0.85, H * 0.95, seed + 70, 14, 0.02);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.25)';
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(-W * 1.1, cy);
    g.lineTo(-W * 0.2, cy - 1);
    g.moveTo(-W * 0.65, cy - H * 0.8);
    g.lineTo(-W * 0.6, cy + H * 0.8);
    g.stroke();
  }
  if (sp.alpha) g.globalAlpha = sp.alpha;
  g.fillStyle = sp.body;
  blob(g, 0, sp.dome ? cy - 1 : cy, W, sp.dome ? H * 0.9 : H, seed, 18, 0.02);
  g.fill();
  g.globalAlpha = 1;
  if (sp.puff && pose !== 'dead') {
    g.fillStyle = sp.shade;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r1 = 1;
      g.beginPath();
      g.moveTo(Math.cos(a - 0.12) * W * r1, cy + Math.sin(a - 0.12) * H * r1);
      g.lineTo(Math.cos(a) * (W + 2), cy + Math.sin(a) * (H + 2));
      g.lineTo(Math.cos(a + 0.12) * W * r1, cy + Math.sin(a + 0.12) * H * r1);
      g.fill();
    }
  }
  if (sp.backSpikes) {
    g.fillStyle = sp.shade;
    for (let i = 0; i < 4; i++) {
      const a = -Math.PI * 0.55 - i * 0.28;
      const bx = Math.cos(a) * W;
      const by = cy + Math.sin(a) * H;
      poly(g, [
        [bx - 1.2, by + 0.8],
        [bx + Math.cos(a) * 3, by + Math.sin(a) * 3],
        [bx + 1.2, by + 0.6],
      ]);
      g.fill();
    }
  }
  // かげ（左下を平らに塗る）
  g.save();
  blob(g, 0, cy, W, H, seed, 18, 0.02);
  g.clip();
  g.fillStyle = sp.shade;
  g.beginPath();
  g.ellipse(-W * 0.55, cy + H * 0.55, W * 1.1, H * 0.95, 0.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = sp.body;
  g.beginPath();
  g.ellipse(W * 0.12, cy - H * 0.12, W * 0.92, H * 0.9, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.28)';
  g.beginPath();
  g.ellipse(W * 0.2, cy - H * 0.62, W * 0.45, H * 0.18, -0.2, 0, Math.PI * 2);
  g.fill();
  g.restore();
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
  if (sp.ears === 'round') {
    for (const ex of [-W * 0.55, W * 0.5]) {
      g.fillStyle = sp.body;
      blob(g, ex, top + 1, 2.2, 2.1, seed + ex, 10, 0.02);
      g.fill();
      g.fillStyle = sp.shade;
      blob(g, ex, top + 1.2, 1.1, 1.1, seed + ex + 1, 8, 0.02);
      g.fill();
    }
  }
  if (sp.dish) {
    g.fillStyle = '#e8f4f0';
    g.beginPath();
    g.ellipse(0, top + 0.6, W * 0.55, 1.4, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#3e6b5b';
    g.lineWidth = 0.6;
    g.stroke();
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
  void hatch;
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
    if (blink) {
      g.fillStyle = EYE;
      g.fillRect(x0 - r * 1.3, y0, r * 2.6, 0.6);
    } else {
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(x0, y0, r * 1.35, r * 1.6, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = EYE;
      g.lineWidth = 0.45;
      g.stroke();
      g.fillStyle = EYE;
      g.beginPath();
      g.ellipse(x0 + r * 0.35, y0 + 0.1, r * 0.72, r * 0.95, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.fillRect(x0 + r * 0.25, y0 - r * 0.55, r * 0.4, r * 0.4);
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
  if (sp.muzzle) {
    g.fillStyle = sp.belly;
    blob(g, W * 0.72, ey + 2.2, 2.6, 1.8, seed + 90, 10, 0.02);
    g.fill();
    g.fillStyle = EYE;
    g.beginPath();
    g.arc(W + 1.2, ey + 1.6, 0.8, 0, Math.PI * 2);
    g.fill();
  }
  if (sp.tongue && !dead) {
    g.strokeStyle = '#d8464a';
    g.lineWidth = 0.6;
    g.beginPath();
    const fl = Math.sin(t * 0.3) > 0.3 ? 3 : 0.5;
    g.moveTo(W - 0.5, ey + 2.6);
    g.lineTo(W + fl, ey + 2.6);
    g.lineTo(W + fl + 0.8, ey + 2);
    g.moveTo(W + fl, ey + 2.6);
    g.lineTo(W + fl + 0.8, ey + 3.2);
    g.stroke();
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

// ---- 細い輪郭つきで描く（いったん別の画用紙に描いて、まわりを濃い色でふちどる） ----
let paper = null;
let ink = null;
const BOX = 56; // ゲーム座標で何ドット四方の画用紙か
export function drawCreatureInked(g, speciesId, x, y, st, inkColor = '#231e26') {
  const m = g.getTransform();
  const k = Math.max(1, Math.min(8, Math.hypot(m.a, m.b)));
  const px = Math.ceil(BOX * k);
  if (!paper) {
    paper = document.createElement('canvas');
    ink = document.createElement('canvas');
  }
  if (paper.width !== px) {
    paper.width = paper.height = px;
    ink.width = ink.height = px;
  }
  const a = paper.getContext('2d');
  a.setTransform(1, 0, 0, 1, 0, 0);
  a.clearRect(0, 0, px, px);
  a.setTransform(k, 0, 0, k, 0, 0);
  drawCreature(a, speciesId, BOX / 2, BOX * 0.72, st);
  const b = ink.getContext('2d');
  b.setTransform(1, 0, 0, 1, 0, 0);
  b.globalCompositeOperation = 'source-over';
  b.clearRect(0, 0, px, px);
  b.drawImage(paper, 0, 0);
  b.globalCompositeOperation = 'source-in';
  b.fillStyle = inkColor;
  b.fillRect(0, 0, px, px);
  const ox = x - BOX / 2;
  const oy = y - BOX * 0.72;
  const d = 0.75;
  for (const [dx, dy] of [
    [d, 0],
    [-d, 0],
    [0, d],
    [0, -d],
    [d * 0.7, d * 0.7],
    [-d * 0.7, d * 0.7],
    [d * 0.7, -d * 0.7],
    [-d * 0.7, -d * 0.7],
  ])
    g.drawImage(ink, ox + dx, oy + dy, BOX, BOX);
  g.drawImage(paper, ox, oy, BOX, BOX);
}
