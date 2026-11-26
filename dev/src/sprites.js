// キャラのドット絵（すべてプログラムで描く自作のドット）
// 16×16 のマスに、体・目・耳などの部品を組み合わせて作る。ポーズごとに小さなキャンバスへ描いて使い回す。

export const SPECIES = [
  { id: 'cat', name: 'ネコ', body: '#f0a040', dark: '#b86a1c', belly: '#ffe2b0', ears: 'cat', tail: true },
  { id: 'dog', name: 'イヌ', body: '#c98b55', dark: '#8a5a30', belly: '#f3dcc0', ears: 'floppy', tail: true },
  { id: 'rabbit', name: 'ウサギ', body: '#f4f1ee', dark: '#c9c0bb', belly: '#ffd6e0', ears: 'long' },
  { id: 'frog', name: 'カエル', body: '#5cc25a', dark: '#2f8a3c', belly: '#d7f2a6', eyes: 'top' },
  { id: 'penguin', name: 'ペンギン', body: '#2b3350', dark: '#161b2e', belly: '#f4f4f4', beak: '#ff9c2a' },
  { id: 'octopus', name: 'タコ', body: '#e8505b', dark: '#a8323c', belly: '#ff9aa0', legs: 'tentacle' },
  { id: 'crab', name: 'カニ', body: '#e0442c', dark: '#9c2a18', belly: '#ffb08a', claws: true, eyes: 'stalk' },
  { id: 'shark', name: 'サメ', body: '#7a8ea6', dark: '#4c5d74', belly: '#e8eef4', fin: true, teeth: true },
  { id: 'alien', name: 'ウチュウジン', body: '#9be06a', dark: '#5a9c3a', belly: '#c9f5a8', eyes: 'alien', antenna: true },
  { id: 'bigfoot', name: 'ビッグフット', body: '#7a5236', dark: '#4e3220', belly: '#a8805f', fur: true },
  { id: 'mothman', name: 'モスマン', body: '#3e3a4a', dark: '#24212c', belly: '#5a5468', eyes: 'red', wings: true },
  { id: 'cyclops', name: 'ヒトツメ', body: '#a06ae0', dark: '#6a3ca8', belly: '#d2b6ff', eyes: 'one', horn: true },
];
export const BY_SPECIES = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

const OUT = '#1a1420'; // ふちどり

// ---- 1枚のドット絵を作る ----
function makeGrid() {
  return Array.from({ length: 20 }, () => new Array(20).fill(null));
}
function px(g, x, y, c) {
  if (x >= 0 && y >= 0 && x < 20 && y < 20) g[y][x] = c;
}
function rect(g, x, y, w, h, c) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(g, x + i, y + j, c);
}
function ellipse(g, cx, cy, rx, ry, c) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) px(g, x, y, c);
    }
}
// 塗った部分のまわりにふちどりを付ける
function outline(g) {
  const o = makeGrid();
  for (let y = 0; y < 20; y++)
    for (let x = 0; x < 20; x++) {
      if (g[y][x]) {
        o[y][x] = g[y][x];
        continue;
      }
      const n = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([dx, dy]) => g[y + dy] && g[y + dy][x + dx] && g[y + dy][x + dx] !== OUT);
      if (n) o[y][x] = OUT;
    }
  return o;
}

/**
 * ポーズ：idle0/idle1, run0..3, jump, fall, crouch, wall, dance0..3, dead, punch
 * 右向きで描く（左向きは描くときに反転）
 */
function draw(sp, pose) {
  const g = makeGrid();
  // 体の大きさとずれ（ポーズで潰したり伸ばしたり）
  let cx = 10;
  let cy = 11;
  let rx = 5;
  let ry = 5;
  let legs = 'stand';
  if (pose === 'idle1') cy += 0.5;
  if (pose === 'jump') {
    ry = 5.6;
    rx = 4.5;
    cy -= 0.5;
    legs = 'tuck';
  }
  if (pose === 'fall') {
    legs = 'dangle';
  }
  if (pose === 'crouch') {
    ry = 3.6;
    rx = 5.8;
    cy = 13.4;
    legs = 'none';
  }
  if (pose.startsWith('run')) legs = pose;
  if (pose === 'wall') legs = 'wall';
  if (pose.startsWith('dance')) {
    const k = +pose.slice(5);
    cy += k % 2 ? 0.8 : -0.6;
    legs = k % 2 ? 'stand' : 'run1';
  }
  if (pose === 'dead') {
    ry = 4.6;
    legs = 'dangle';
  }

  // しっぽ・羽など体のうしろ
  if (sp.tail) rect(g, 3, Math.round(cy) - 1, 3, 2, sp.body);
  if (sp.wings) {
    const up = pose.startsWith('dance') || pose === 'jump' || pose === 'fall';
    ellipse(g, 4, cy - (up ? 3 : 1), 3, 3.2, sp.dark);
    ellipse(g, 16, cy - (up ? 3 : 1), 3, 3.2, sp.dark);
  }
  if (sp.fin) {
    rect(g, 9, Math.round(cy - ry) - 3, 2, 3, sp.dark);
    rect(g, 8, Math.round(cy - ry) - 1, 4, 1, sp.dark);
  }

  // 足（タコは足の代わりに触手）
  const footY = Math.round(cy + ry) - 1;
  const leg = (x, y, h) => rect(g, x, y, 2, h, sp.legs === 'tentacle' ? sp.body : sp.dark);
  if (sp.legs === 'tentacle') {
    const wig = legs.startsWith('run') ? +legs.slice(3) % 2 : 0;
    for (let i = 0; i < 4; i++) rect(g, 6 + i * 2 + ((i + wig) % 2), footY, 1, 3 - ((i + wig) % 2), sp.body);
  } else if (legs === 'stand') {
    leg(7, footY, 3);
    leg(11, footY, 3);
  } else if (legs.startsWith('run')) {
    const f = +legs.slice(3);
    const a = [0, 2, 0, -2][f];
    leg(8 + a, footY, 3);
    leg(11 - a, footY, f % 2 ? 2 : 3);
  } else if (legs === 'tuck') {
    leg(7, footY, 2);
    leg(11, footY - 1, 2);
  } else if (legs === 'dangle') {
    leg(7, footY, 3);
    leg(11, footY + 1, 3);
  } else if (legs === 'wall') {
    leg(12, footY - 1, 3);
    leg(9, footY, 3);
  }

  // 体
  ellipse(g, cx, cy, rx, ry, sp.body);
  ellipse(g, cx + 1, cy + 1.2, rx - 2.2, ry - 2.2, sp.belly);
  if (sp.fur) {
    for (let i = 0; i < 4; i++) px(g, 6 + i * 3, Math.round(cy - ry) + 1, sp.dark);
  }

  // 耳・角・アンテナ
  const top = Math.round(cy - ry);
  if (sp.ears === 'cat') {
    rect(g, 6, top - 2, 2, 2, sp.body);
    rect(g, 6, top - 3, 1, 1, sp.body);
    rect(g, 12, top - 2, 2, 2, sp.body);
    rect(g, 13, top - 3, 1, 1, sp.body);
  } else if (sp.ears === 'floppy') {
    rect(g, 4, top + 1, 2, 4, sp.dark);
    rect(g, 14, top + 1, 2, 4, sp.dark);
  } else if (sp.ears === 'long') {
    const bend = pose.startsWith('run') || pose === 'jump' ? 1 : 0;
    rect(g, 7 - bend, top - 5, 2, 5, sp.body);
    rect(g, 11 - bend, top - 5, 2, 5, sp.body);
    rect(g, 7 - bend + 1, top - 4, 1, 3, sp.belly);
    rect(g, 11 - bend + 1, top - 4, 1, 3, sp.belly);
  }
  if (sp.antenna) {
    rect(g, 9, top - 3, 1, 3, sp.dark);
    rect(g, 8, top - 4, 3, 1, '#ffef5a');
  }
  if (sp.horn) {
    rect(g, 9, top - 2, 2, 2, '#f4eedf');
    rect(g, 10, top - 3, 1, 1, '#f4eedf');
  }
  if (sp.claws) {
    const up = pose.startsWith('dance') ? -3 : 0;
    ellipse(g, 3.5, cy - 1 + up, 2.2, 2, sp.body);
    ellipse(g, 16.5, cy - 1 + up, 2.2, 2, sp.body);
    px(g, 3, Math.round(cy - 2 + up), null);
    px(g, 16, Math.round(cy - 2 + up), null);
  }

  // 目（右向き：目は右寄り）
  const dead = pose === 'dead';
  const ey = Math.round(cy - 1.5);
  const eye = (x, y) => {
    if (dead) {
      px(g, x, y, OUT);
      px(g, x + 1, y + 1, OUT);
      px(g, x + 1, y, OUT);
      px(g, x, y + 1, OUT);
      return;
    }
    rect(g, x, y, 2, 2, '#ffffff');
    px(g, x + 1, y + (pose === 'jump' ? 0 : 1), OUT);
  };
  if (sp.eyes === 'top') {
    ellipse(g, 9.5, top + 0.2, 1.6, 1.6, sp.body);
    ellipse(g, 13.5, top + 0.2, 1.6, 1.6, sp.body);
    eye(9, top - 1);
    eye(13, top - 1);
  } else if (sp.eyes === 'stalk') {
    rect(g, 9, top - 3, 1, 3, sp.dark);
    rect(g, 13, top - 3, 1, 3, sp.dark);
    eye(8, top - 5);
    eye(12, top - 5);
  } else if (sp.eyes === 'alien') {
    if (dead) {
      eye(9, ey);
      eye(13, ey);
    } else {
      rect(g, 8, ey - 1, 3, 3, OUT);
      rect(g, 12, ey - 1, 3, 3, OUT);
      px(g, 9, ey - 1, '#5b7a99');
      px(g, 13, ey - 1, '#5b7a99');
    }
  } else if (sp.eyes === 'one') {
    if (dead) eye(10, ey);
    else {
      rect(g, 10, ey - 1, 3, 3, '#ffffff');
      rect(g, 11, ey, 2, 2, OUT);
    }
  } else if (sp.eyes === 'red') {
    if (dead) {
      eye(9, ey);
      eye(13, ey);
    } else {
      rect(g, 9, ey, 2, 2, '#ff3b30');
      rect(g, 13, ey, 2, 2, '#ff3b30');
    }
  } else {
    eye(10, ey);
    eye(13, ey);
  }
  if (sp.beak) rect(g, 15, ey + 2, 2, 1, sp.beak);
  if (sp.teeth) {
    rect(g, 11, ey + 3, 4, 1, '#ffffff');
    px(g, 12, ey + 3, OUT);
  }
  // ほっぺ
  if (!dead && !sp.teeth && sp.eyes !== 'alien') px(g, 15, ey + 2, '#ff8fa3');

  return outline(g);
}

const cache = new Map();
/** ポーズの絵（20×20のキャンバス） */
export function sprite(speciesId, pose, color = null) {
  const key = `${speciesId}|${pose}|${color || ''}`;
  let c = cache.get(key);
  if (c) return c;
  const sp = { ...(BY_SPECIES[speciesId] || SPECIES[0]) };
  const g = draw(sp, pose);
  c = document.createElement('canvas');
  c.width = 20;
  c.height = 20;
  const x = c.getContext('2d');
  for (let y = 0; y < 20; y++)
    for (let i = 0; i < 20; i++)
      if (g[y][i]) {
        x.fillStyle = g[y][i];
        x.fillRect(i, y, 1, 1);
      }
  cache.set(key, c);
  return c;
}

/** 体の状態からポーズを決める */
export function poseOf(p, t) {
  if (p.dead) return 'dead';
  if (p.dancing) return `dance${Math.floor(t / 10) % 4}`;
  if (p.crouch) return 'crouch';
  if (!p.onGround) {
    if (p.onWall) return 'wall';
    return p.vy < 0 ? 'jump' : 'fall';
  }
  if (Math.abs(p.vx) > 0.3) return `run${Math.floor(t / 5) % 4}`;
  return `idle${Math.floor(t / 30) % 2}`;
}
