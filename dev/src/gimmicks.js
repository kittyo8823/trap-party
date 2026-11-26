// ステージごとの大きな仕掛け（時間 t だけで位置が決まるので、全員の画面で同じ）
//  乗れるもの（上からだけ乗れる・一緒に運ばれる）：ferris 観覧車 / swing 振り子の丸太 / drift 動く島・トロッコ・エレベーター / crusher 落ちてくるプレス機（上面）
//  当たるとやられるもの：crusher（下りる時）/ roller 転がる大玉 / orbit 回る隕石 / fireball 溶岩から跳ねる火の玉 / piston 突き出す杭 / bigsaw 大きな丸ノコ
//  tide：水・溶岩の高さが上下する
import { TILE } from './physics.js';
import { hash, rrect, fillInk, poly } from './draw.js';

const cyc = (t, P, ph = 0) => (((t + ph) % P) + P) % P;
const T = TILE;

// ---- 位置の計算 ----
/** 乗れるものの一覧：{ key, x, y, w } （y は上面） */
export function platforms(gims, t) {
  const out = [];
  gims.forEach((g, gi) => {
    if (g.type === 'ferris') {
      for (let i = 0; i < g.n; i++) {
        const a = (cyc(t, g.period) / g.period) * Math.PI * 2 + (i * Math.PI * 2) / g.n;
        out.push({ key: `${gi}:${i}`, x: g.cx * T + Math.cos(a) * g.r * T - (g.w * T) / 2, y: g.cy * T + Math.sin(a) * g.r * T, w: g.w * T, a });
      }
    } else if (g.type === 'swing') {
      const a = Math.sin((cyc(t, g.period) / g.period) * Math.PI * 2) * g.amp;
      out.push({ key: `${gi}`, x: g.px * T + Math.sin(a) * g.len * T - (g.w * T) / 2, y: g.py * T + Math.cos(a) * g.len * T, w: g.w * T, a });
    } else if (g.type === 'drift') {
      const k = (1 - Math.cos((cyc(t, g.period, g.phase || 0) / g.period) * Math.PI * 2)) / 2;
      out.push({ key: `${gi}`, x: (g.x + g.dx * k) * T, y: (g.y + g.dy * k) * T, w: g.w * T });
    } else if (g.type === 'crusher') {
      const c = crusherY(g, t);
      out.push({ key: `${gi}`, x: g.x * T, y: c.y, w: g.w * T });
    }
  });
  return out;
}
export function platformByKey(gims, key, t) {
  return platforms(gims, t).find((p) => p.key === key) || null;
}
function crusherY(g, t) {
  const c = cyc(t, g.period, g.phase || 0);
  const top = g.top * T;
  const bot = g.bottom * T;
  if (c < 90) return { y: top, mode: 'wait' };
  if (c < 104) {
    const u = (c - 90) / 14;
    return { y: top + (bot - top) * u * u, mode: 'slam' };
  }
  if (c < 150) return { y: bot, mode: 'down' };
  return { y: bot - ((bot - top) * (c - 150)) / (g.period - 150), mode: 'rise' };
}

/** 当たるとやられるもの：{ c: [x, y, r] } か { r: {x,y,w,h} } */
export function dangers(gims, t) {
  const out = [];
  for (const g of gims) {
    if (g.type === 'crusher') {
      const c = crusherY(g, t);
      if (c.mode === 'slam' || c.mode === 'down') out.push({ r: { x: g.x * T + 1, y: c.y + 5, w: g.w * T - 2, h: g.h * T - 5 }, what: 'crusher' });
    } else if (g.type === 'roller') {
      const p = rollerPos(g, t);
      if (p) out.push({ c: [p.x, p.y, g.r * T * 0.92], what: 'roller' });
    } else if (g.type === 'orbit') {
      for (const p of orbitRocks(g, t)) out.push({ c: [p.x, p.y, g.r * T * 0.9], what: 'rock' });
    } else if (g.type === 'fireball') {
      const p = fireballPos(g, t);
      if (p) out.push({ c: [p.x, p.y, 5.5], what: 'fire' });
    } else if (g.type === 'piston') {
      out.push({ r: pistonRect(g, t), what: 'piston' });
    } else if (g.type === 'bigsaw') {
      const p = bigsawPos(g, t);
      out.push({ c: [p.x, p.y, g.r * T * 0.92], what: 'saw' });
    }
  }
  return out;
}
export function rollerPos(g, t) {
  const c = cyc(t, g.period, g.phase || 0);
  const dist = Math.abs(g.x1 - g.x0) * T;
  const d = c * g.speed;
  if (d > dist + g.r * T * 2) return null;
  const s = Math.sign(g.x1 - g.x0);
  return { x: g.x0 * T + s * d, y: g.y * T - g.r * T, rot: (s * d) / (g.r * T) };
}
export function orbitRocks(g, t) {
  const out = [];
  for (let i = 0; i < g.n; i++) {
    const a = (cyc(t, g.period) / g.period) * Math.PI * 2 + (i * Math.PI * 2) / g.n;
    out.push({ x: g.cx * T + Math.cos(a) * g.R * T, y: g.cy * T + Math.sin(a) * g.R * T * 0.8, a });
  }
  return out;
}
export function fireballPos(g, t) {
  const c = cyc(t, g.period, g.phase || 0);
  const J = 80;
  if (c >= J) return null;
  const u = c / J;
  return { x: g.x * T + 8, y: g.base * T - g.height * T * 4 * u * (1 - u), up: u < 0.5 };
}
export function pistonRect(g, t) {
  const c = cyc(t, g.period, g.phase || 0);
  // 0〜60 しまっている / 60〜70 一気に出る / 70〜110 出たまま / 110〜170 戻る
  let k = 0;
  if (c >= 60 && c < 70) k = (c - 60) / 10;
  else if (c >= 70 && c < 110) k = 1;
  else if (c >= 110 && c < 170) k = 1 - (c - 110) / 60;
  const len = g.len * T * k;
  const d = g.dir; // -1 左へ / 1 右へ
  const x = d < 0 ? g.x * T - len : g.x * T;
  return { x, y: g.y * T + 3, w: Math.max(0.1, len), h: T - 6, k };
}
export function bigsawPos(g, t) {
  const k = (1 - Math.cos((cyc(t, g.period) / g.period) * Math.PI * 2)) / 2;
  return { x: (g.x0 + (g.x1 - g.x0) * k) * T, y: (g.y0 + (g.y1 - g.y0) * k) * T };
}
/** 水・溶岩の高さ（上面の y）。無ければ null */
export function tideLevel(gims, t) {
  for (const g of gims) {
    if (g.type !== 'tide') continue;
    const k = (1 - Math.cos((cyc(t, g.period) / g.period) * Math.PI * 2)) / 2;
    return { y: (g.low + (g.high - g.low) * k) * T, kind: g.kind };
  }
  return null;
}

// ---- 絵 ----
/** 背景よりは手前、パーツより奥に描くもの */
export function drawGimmicksBack(g, gims, t) {
  gims.forEach((gm) => {
    if (gm.type === 'ferris') {
      // 支柱と輪
      g.fillStyle = '#8b6a4c';
      poly(g, [
        [gm.cx * T - 3, gm.cy * T],
        [gm.cx * T + 3, gm.cy * T],
        [gm.cx * T + gm.r * T * 0.75, (gm.cy + gm.r + 12) * T],
        [gm.cx * T + gm.r * T * 0.75 - 6, (gm.cy + gm.r + 12) * T],
        [gm.cx * T, gm.cy * T + 12],
        [gm.cx * T - gm.r * T * 0.75 + 6, (gm.cy + gm.r + 12) * T],
        [gm.cx * T - gm.r * T * 0.75, (gm.cy + gm.r + 12) * T],
      ]);
      g.fill();
      g.strokeStyle = 'rgba(150,110,80,0.8)';
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(gm.cx * T, gm.cy * T, gm.r * T, 0, Math.PI * 2);
      g.stroke();
      g.lineWidth = 1.5;
      g.beginPath();
      const a0 = (cyc(t, gm.period) / gm.period) * Math.PI * 2;
      for (let i = 0; i < gm.n * 2; i++) {
        const a = a0 + (i * Math.PI) / gm.n;
        g.moveTo(gm.cx * T, gm.cy * T);
        g.lineTo(gm.cx * T + Math.cos(a) * gm.r * T, gm.cy * T + Math.sin(a) * gm.r * T);
      }
      g.stroke();
      g.fillStyle = '#d9a441';
      g.beginPath();
      g.arc(gm.cx * T, gm.cy * T, 6, 0, Math.PI * 2);
      g.fill();
    } else if (gm.type === 'swing') {
      const p = platforms([gm], t)[0];
      g.strokeStyle = '#6b5a45';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(gm.px * T, gm.py * T);
      g.lineTo(p.x + 6, p.y);
      g.moveTo(gm.px * T, gm.py * T);
      g.lineTo(p.x + p.w - 6, p.y);
      g.stroke();
    } else if (gm.type === 'drift' && gm.art === 'cart') {
      // レール
      const y = (gm.y + 1) * T - 3;
      g.fillStyle = '#5b4e44';
      g.fillRect(Math.min(gm.x, gm.x + gm.dx) * T - 8, y, (Math.abs(gm.dx) + gm.w) * T + 16, 2.5);
      for (let x = Math.min(gm.x, gm.x + gm.dx) * T - 8; x < (Math.max(gm.x, gm.x + gm.dx) + gm.w) * T + 8; x += 8) g.fillRect(x, y + 2, 4, 3);
    } else if (gm.type === 'drift' && gm.art === 'elevator') {
      g.fillStyle = 'rgba(70,75,85,0.6)';
      const x = gm.x * T + gm.w * T * 0.5 - 2;
      g.fillRect(x, Math.min(gm.y, gm.y + gm.dy) * T - 10, 4, Math.abs(gm.dy) * T + 30);
    } else if (gm.type === 'crusher') {
      // 支柱
      g.fillStyle = '#4c5260';
      const c = crusherY(gm, t);
      g.fillRect(gm.x * T + (gm.w * T) / 2 - 3, (gm.top - 3) * T, 6, c.y - (gm.top - 3) * T);
    } else if (gm.type === 'bigsaw') {
      g.fillStyle = '#3c414c';
      const x0 = Math.min(gm.x0, gm.x1) * T;
      const x1 = Math.max(gm.x0, gm.x1) * T;
      const y0 = Math.min(gm.y0, gm.y1) * T;
      const y1 = Math.max(gm.y0, gm.y1) * T;
      if (y0 === y1) g.fillRect(x0, y0 - 2, x1 - x0, 4);
      else g.fillRect(x0 - 2, y0, 4, y1 - y0);
    } else if (gm.type === 'roller' && gm.track) {
      g.fillStyle = '#5b4e44';
      const y = gm.y * T;
      g.fillRect(Math.min(gm.x0, gm.x1) * T, y, Math.abs(gm.x1 - gm.x0) * T, 2.5);
      for (let x = Math.min(gm.x0, gm.x1) * T; x < Math.max(gm.x0, gm.x1) * T; x += 10) g.fillRect(x, y + 2, 5, 3);
    } else if (gm.type === 'orbit') {
      g.strokeStyle = 'rgba(200,190,255,0.12)';
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(gm.cx * T, gm.cy * T, gm.R * T, gm.R * T * 0.8, 0, 0, Math.PI * 2);
      g.stroke();
    }
  });
}

/** パーツより手前に描くもの（動く足場・危ないもの） */
export function drawGimmicksFront(g, gims, t) {
  for (const p of platforms(gims, t)) {
    const gm = gims[+p.key.split(':')[0]];
    drawPlatform(g, gm, p, t);
  }
  for (const gm of gims) {
    if (gm.type === 'crusher') {
      const c = crusherY(gm, t);
      const x = gm.x * T;
      const w = gm.w * T;
      const h = gm.h * T;
      g.fillStyle = 'rgba(10,10,30,0.2)';
      g.fillRect(x + 3, c.y + 4, w, h);
      rrect(g, x, c.y, w, h, 2);
      fillInk(g, '#6d7480');
      g.fillStyle = '#8c939e';
      g.fillRect(x + 2, c.y + 2, w - 4, 3);
      // 下のギザギザ（危ない面）
      g.fillStyle = c.mode === 'slam' || c.mode === 'down' ? '#e2786b' : '#4c5260';
      for (let k = 0; k < w; k += 6) {
        g.beginPath();
        g.moveTo(x + k, c.y + h);
        g.lineTo(x + k + 3, c.y + h + 4);
        g.lineTo(x + k + 6, c.y + h);
        g.fill();
      }
      g.fillStyle = '#f2c14e';
      for (let k = 4; k < w - 4; k += 10) {
        g.beginPath();
        g.moveTo(x + k, c.y + h - 4);
        g.lineTo(x + k + 4, c.y + 8);
        g.lineTo(x + k + 8, c.y + 8);
        g.lineTo(x + k + 4, c.y + h - 4);
        g.fill();
      }
    } else if (gm.type === 'roller') {
      const p = rollerPos(gm, t);
      if (!p) continue;
      const r = gm.r * T;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.fillStyle = gm.art === 'snow' ? '#f4f8fb' : '#8b7f74';
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = gm.art === 'snow' ? '#cfdde9' : '#6b6159';
      for (let k = 0; k < 5; k++) {
        g.beginPath();
        g.arc(Math.cos(k * 1.3) * r * 0.55, Math.sin(k * 1.3) * r * 0.55, r * 0.18, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
      g.fillStyle = 'rgba(255,255,255,0.3)';
      g.beginPath();
      g.arc(p.x - r * 0.35, p.y - r * 0.35, r * 0.3, 0, Math.PI * 2);
      g.fill();
    } else if (gm.type === 'orbit') {
      for (const p of orbitRocks(gm, t)) {
        const r = gm.r * T;
        g.fillStyle = '#8a7f9c';
        poly(
          g,
          Array.from({ length: 9 }, (_, i) => {
            const a = (i / 9) * Math.PI * 2 + p.a;
            const rr = r * (0.82 + hash(i, 5) * 0.25);
            return [p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr];
          }),
        );
        g.fill();
        g.fillStyle = '#6a6080';
        g.beginPath();
        g.arc(p.x + r * 0.25, p.y + r * 0.2, r * 0.25, 0, Math.PI * 2);
        g.fill();
      }
    } else if (gm.type === 'fireball') {
      const p = fireballPos(gm, t);
      if (!p) continue;
      for (let k = 3; k >= 0; k--) {
        g.fillStyle = ['#fff1a8', '#ffc04a', '#ff7a2e', 'rgba(226,88,46,0.5)'][k];
        g.beginPath();
        g.arc(p.x, p.y + (p.up ? k * 3 : -k * 3), 6 - k * 0.8 + (k === 3 ? 2 : 0), 0, Math.PI * 2);
        g.fill();
      }
    } else if (gm.type === 'piston') {
      const r = pistonRect(gm, t);
      g.fillStyle = '#5c6270';
      g.fillRect(r.x, r.y + 3, r.w, r.h - 6);
      const hx = gm.dir < 0 ? r.x : r.x + r.w - 6;
      rrect(g, hx, r.y - 1, 6, r.h + 2, 1);
      fillInk(g, r.k > 0.5 ? '#e2786b' : '#8c939e');
      // 根元の箱
      rrect(g, gm.dir < 0 ? gm.x * T : gm.x * T - 8, gm.y * T, 8, T, 1);
      fillInk(g, '#4c5260');
    } else if (gm.type === 'bigsaw') {
      const p = bigsawPos(gm, t);
      const r = gm.r * T;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(t * 0.25);
      g.beginPath();
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        const rr = i % 2 ? r : r * 0.82;
        g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      g.closePath();
      g.fillStyle = '#c9ced8';
      g.fill();
      g.fillStyle = '#6d7581';
      g.beginPath();
      g.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }
}

function drawPlatform(g, gm, p, t) {
  const x = p.x;
  const y = p.y;
  const w = p.w;
  if (gm.type === 'ferris') {
    // ゴンドラ（上が足場）
    g.fillStyle = '#c9553f';
    rrect(g, x + 3, y + 3, w - 6, 9, 3);
    g.fill();
    g.fillStyle = '#f2e2c0';
    g.fillRect(x + 6, y + 5, w - 12, 4);
    g.fillStyle = '#8b6a4c';
    g.fillRect(x, y, w, 3.5);
  } else if (gm.type === 'swing') {
    // 丸太
    rrect(g, x, y, w, 7, 3.5);
    fillInk(g, '#9b7350');
    g.fillStyle = '#c39a6e';
    g.beginPath();
    g.ellipse(x + 3.5, y + 3.5, 2.6, 3.2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#7a5838';
    g.fillRect(x + 8, y + 2, w - 16, 1);
  } else if (gm.type === 'drift' && gm.art === 'island') {
    g.fillStyle = 'rgba(10,10,30,0.15)';
    g.fillRect(x + 4, y + 5, w, 10);
    g.fillStyle = '#a39684';
    poly(g, [
      [x, y + 2],
      [x + w, y + 2],
      [x + w - 6, y + 14],
      [x + w * 0.55, y + 26 + Math.sin(t * 0.05) * 1],
      [x + w * 0.3, y + 16],
      [x + 5, y + 12],
    ]);
    g.fill();
    g.fillStyle = '#86c25a';
    rrect(g, x - 1, y - 1, w + 2, 5, 2);
    g.fill();
  } else if (gm.type === 'drift' && gm.art === 'cart') {
    rrect(g, x + 2, y, w - 4, 12, 2);
    fillInk(g, '#7a6a5c');
    g.fillStyle = '#5b4e44';
    g.fillRect(x + 4, y + 3, w - 8, 2);
    for (const wx of [x + 8, x + w - 8]) {
      g.fillStyle = '#3c414c';
      g.beginPath();
      g.arc(wx, y + 13, 3, 0, Math.PI * 2);
      g.fill();
    }
  } else if (gm.type === 'drift' && gm.art === 'elevator') {
    rrect(g, x, y, w, 6, 1);
    fillInk(g, '#e8a23a');
    g.fillStyle = '#2f343c';
    for (let k = 0; k < w - 4; k += 7) g.fillRect(x + 3 + k, y + 2, 4, 2);
  } else if (gm.type === 'drift') {
    // 月の浮き岩など
    g.fillStyle = '#9c98a8';
    poly(g, [
      [x, y + 1],
      [x + w, y + 1],
      [x + w - 4, y + 10],
      [x + 6, y + 12],
    ]);
    g.fill();
    g.fillStyle = '#cbc6d6';
    g.fillRect(x, y, w, 3);
  }
  // crusher の上面は drawGimmicksFront の本体で描く
}

/** 水・溶岩の満ち引き（いちばん手前） */
export function drawTide(g, gims, t, W, H) {
  const tl = tideLevel(gims, t);
  if (!tl) return;
  const lava = tl.kind === 'L';
  g.fillStyle = lava ? 'rgba(226,88,46,0.92)' : 'rgba(52,140,190,0.6)';
  g.beginPath();
  g.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) g.lineTo(x, tl.y + Math.sin(t * 0.07 + x * 0.05) * 1.6);
  g.lineTo(W, H);
  g.closePath();
  g.fill();
  g.fillStyle = lava ? '#ffc04a' : 'rgba(230,248,255,0.85)';
  for (let x = 0; x < W; x += 8) g.fillRect(x, tl.y + Math.sin(t * 0.07 + x * 0.05) * 1.6 - 0.6, 6, 1.4);
}
