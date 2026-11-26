// 画面の上に重ねる部分（部屋の情報・パーツ選び・設置のボタン・得点・優勝）と効果音
import { SPECIES, drawCreatureInked } from './creatures.js';
import { PART_BY_ID, drawPartIcon } from './parts.js';
import { TIME, PTS } from './room.js';
import { initMusic, toggleMusic, musicOn } from './music.js';

const $ = (s) => document.querySelector(s);
const el = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ---- 小さなお知らせ ----
let toastT = 0;
export function toast(msg, ms = 1800) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('on'), ms);
}

// ---- 効果音（その場で作る） ----
let ac = null;
export function unlockAudio() {
  if (ac) return;
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    ac = null;
  }
  initMusic(ac);
}
function tone(freq, dur, type = 'sine', vol = 0.12, slide = 0, delay = 0) {
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const o = ac.createOscillator();
  const gn = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
  gn.gain.setValueAtTime(vol, t0);
  gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(gn).connect(ac.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}
export function sfx(kind) {
  if (!ac) return;
  if (kind === 'coin') {
    tone(988, 0.08, 'triangle', 0.1);
    tone(1319, 0.16, 'triangle', 0.1, 0, 0.07);
  } else if (kind === 'goal') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.1, 0, i * 0.09));
  else if (kind === 'die') tone(420, 0.35, 'sine', 0.12, -300);
  else if (kind === 'hit') tone(180, 0.12, 'square', 0.06, -80);
  else if (kind === 'jet') tone(200, 0.25, 'sawtooth', 0.04, 300);
  else if (kind === 'pick') tone(660, 0.08, 'triangle', 0.08);
  else if (kind === 'place') tone(330, 0.1, 'triangle', 0.1, -100);
  else if (kind === 'score') [392, 494, 587].forEach((f, i) => tone(f, 0.14, 'triangle', 0.07, 0, i * 0.08));
  else if (kind === 'count') tone(523, 0.1, 'sine', 0.08);
  else if (kind === 'go') tone(784, 0.25, 'sine', 0.1);
  else if (kind === 'jump') tone(520, 0.07, 'square', 0.025, 260);
  else if (kind === 'spring') tone(300, 0.18, 'triangle', 0.08, 600);
  else if (kind === 'swing') tone(900, 0.06, 'sawtooth', 0.02, -600);
  else if (kind === 'item') [660, 990].forEach((f, i) => tone(f, 0.1, 'square', 0.04, 0, i * 0.06));
  else if (kind === 'boom') tone(120, 0.4, 'sawtooth', 0.12, -90);
  else if (kind === 'win') [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.1, 0, i * 0.13));
}

/** BGM のオン・オフ */
export function musicButton() {
  const b = el('button', `mbtn${musicOn() ? '' : ' off'}`, '♪');
  b.onclick = () => {
    unlockAudio();
    b.classList.toggle('off', !toggleMusic());
  };
  return b;
}

// ---- キャラの小さな絵 ----
export function creatureCanvas(sp, size = 44, pose = 'idle') {
  const c = el('canvas', 'cr');
  const dpr = Math.min(3, devicePixelRatio || 1);
  c.width = c.height = size * dpr;
  c.style.width = c.style.height = `${size}px`;
  const g = c.getContext('2d');
  g.scale((size * dpr) / 32, (size * dpr) / 32);
  drawCreatureInked(g, sp, 16, 28, { pose, t: 0, face: 1, land: 0 });
  return c;
}
function partCanvas(type, size = 56) {
  const c = el('canvas', 'pc');
  const dpr = Math.min(3, devicePixelRatio || 1);
  c.width = c.height = size * dpr;
  c.style.width = c.style.height = `${size}px`;
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  drawPartIcon(g, type, size);
  return c;
}

/** キャラを選ぶ一覧（タイトルとロビーで使う） */
export function speciesPicker(cur, onPick) {
  const box = el('div', 'species');
  for (const s of SPECIES) {
    const b = el('button', `sp${s.id === cur ? ' on' : ''}`);
    b.append(creatureCanvas(s.id, 40), el('span', '', s.name));
    b.onclick = () => {
      box.querySelectorAll('.sp').forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
      onPick(s.id);
    };
    box.append(b);
  }
  return box;
}

// ---- 場面ごとの表示 ----
let shown = { key: '' };
let phaseAt = 0;
let lastSeq = -1;
let timerEl = null;

export function update(game, s) {
  if (s.seq !== lastSeq) {
    lastSeq = s.seq;
    phaseAt = performance.now();
  }
  const me = s.players.find((p) => p.id === game.me.id);
  if (!me) return;
  document.body.dataset.phase = s.phase;
  document.body.classList.toggle('nopunch', !s.settings.punch);
  topBar(game, s);
  const key = JSON.stringify([s.seq, s.phase, s.box, s.holding, s.placed, s.players.map((p) => [p.id, p.name, p.species, p.score, p.late]), s.settings, s.votes, game.place.sent]);
  if (key === shown.key) return;
  shown.key = key;
  const panel = $('#panel');
  panel.innerHTML = '';
  panel.className = `panel-${s.phase}`;
  timerEl = null;
  if (s.phase === 'lobby') lobbyPanel(game, s, panel);
  else if (s.phase === 'pick') pickPanel(game, s, panel);
  else if (s.phase === 'place') placePanel(game, s, panel);
  else if (s.phase === 'score') scorePanel(game, s, panel);
  else if (s.phase === 'win') winPanel(game, s, panel);
  else if (s.phase === 'race' && me.late) panel.append(el('div', 'note', '次のラウンドから参加'));
}

function topBar(game, s) {
  const top = $('#top');
  const key = JSON.stringify([s.phase, s.players.map((p) => [p.id, p.name, p.species, p.score]), s.settings.target, s.code]);
  if (top.dataset.key === key) return;
  top.dataset.key = key;
  top.innerHTML = '';
  const list = el('div', 'plist');
  for (const p of s.players) {
    const chip = el('div', `chip${p.id === game.me.id ? ' me' : ''}`);
    chip.append(creatureCanvas(p.species, 22), el('b', '', esc(p.name)));
    if (s.phase !== 'lobby') chip.append(el('i', '', `${p.score}`));
    list.append(chip);
  }
  top.append(list);
  if (s.phase !== 'lobby') top.append(el('div', 'goalpt', `GOAL ${s.settings.target}pt`));
  timerEl = null;
  const tm = el('div', 'timer');
  top.append(tm);
  top.append(musicButton());
}

/** 残り時間（main の rAF から呼ぶ） */
export function frame(game) {
  drawHands(game);
  const s = game.state;
  const tm = document.querySelector('#top .timer');
  if (!s || !tm) return;
  let left = null;
  if (s.phase === 'place') left = TIME.place - (performance.now() - phaseAt);
  else if (s.phase === 'race') left = TIME.countdown + TIME.race - (performance.now() - phaseAt);
  else if (s.phase === 'pick') left = TIME.pick - (performance.now() - phaseAt);
  const txt = left == null ? '' : `${Math.max(0, Math.ceil(left / 1000))}`;
  if (tm.textContent !== txt) tm.textContent = txt;
  tm.classList.toggle('low', left != null && left < 10000);
}

function lobbyPanel(game, s, panel) {
  const isHost = game.room.isHost;
  const box = el('div', 'lobbybar');
  const code = el('button', 'code', `ROOM <b>${esc(s.code)}</b> <small>招待</small>`);
  code.onclick = async () => {
    const url = `${location.origin}${location.pathname}?room=${s.code}`;
    try {
      if (navigator.share) await navigator.share({ title: 'トラップパーティー', text: `ルーム ${s.code}`, url });
      else {
        await navigator.clipboard.writeText(url);
        toast('招待リンクをコピー');
      }
    } catch {
      /* やめた */
    }
  };
  box.append(code);
  const sp = el('button', 'sbtn', 'キャラ変更');
  sp.onclick = () => openSpecies(game);
  box.append(sp);
  if (isHost) {
    const pu = el('button', `sbtn${s.settings.punch ? ' on' : ''}`, `パンチ ${s.settings.punch ? 'ON' : 'OFF'}`);
    pu.onclick = () => game.room.send({ type: 'settings', punch: !s.settings.punch });
    const tg = el('button', 'sbtn', `目標 ${s.settings.target}pt`);
    tg.onclick = () => {
      const opts = [30, 60, 100];
      game.room.send({ type: 'settings', target: opts[(opts.indexOf(s.settings.target) + 1) % opts.length] });
    };
    box.append(pu, tg);
  } else box.append(el('span', 'small', `パンチ ${s.settings.punch ? 'ON' : 'OFF'} / 目標 ${s.settings.target}pt`));
  const out = el('button', 'sbtn quit', '退出');
  out.onclick = () => {
    if (confirm(isHost ? 'ルームを閉じる？' : 'ルームから退出する？')) game.quit();
  };
  box.append(out);
  const n = s.players.length;
  const voted = s.players.filter((p) => s.votes[p.id]).length;
  const wrap = el('div', 'lobbywrap');
  wrap.append(el('div', 'hint2', n < 2 ? 'ドアに入ってステージ選択（ソロ可）' : `ドアに入ってステージ選択 ${voted}/${n}`), box);
  panel.append(wrap);
}

function openSpecies(game) {
  const cur = game.state.players.find((p) => p.id === game.me.id).species;
  const ov = el('div', 'modal');
  const card = el('div', 'card');
  card.append(el('h3', '', 'キャラクター'));
  card.append(
    speciesPicker(cur, (id) => {
      game.me.species = id;
      game.room.send({ type: 'species', species: id });
      try {
        localStorage.setItem('tp-species', id);
      } catch {
        /* 無視 */
      }
      ov.remove();
    }),
  );
  const close = el('button', 'sbtn', '閉じる');
  close.onclick = () => ov.remove();
  card.append(close);
  ov.append(card);
  ov.onclick = (e) => e.target === ov && ov.remove();
  document.body.append(ov);
}

const seenTaken = new Set();
const COLORS = ['#f2c14e', '#6fb3e0', '#ec8fb0', '#8fcf7a'];
export function playerColor(s, id) {
  const i = s.players.findIndex((p) => p.id === id);
  return COLORS[(i < 0 ? 0 : i) % COLORS.length];
}

// ---- ほかの人の手（パーツ選びのとき） ----
const hands = new Map(); // id -> 要素
function drawHands(game) {
  const s = game.state;
  const layer = document.getElementById('hands');
  const box = document.getElementById('pickbox');
  const show = s && s.phase === 'pick' && box;
  const now = performance.now();
  const alive = new Set();
  if (box) for (const k of box.children) k.style.removeProperty('--hv');
  if (show) {
    const r = box.getBoundingClientRect();
    for (const [id, c] of game.cursors) {
      const p = s.players.find((q) => q.id === id);
      if (!p || id === game.me.id || c.seq !== s.seq || now - c.seen > 4000) continue;
      alive.add(id);
      let h = hands.get(id);
      if (!h) {
        h = el('div', 'hand');
        h.innerHTML = `<svg viewBox="0 0 40 44" width="34" height="38"><path d="M14 4c2.4 0 4 1.7 4 4v12l2-1c2-.8 4 .3 4.4 2.2l.6-.3c2-.8 4 .3 4.3 2.2l.7-.2c2.2-.5 4 1 4 3.2V34c0 5-4 9-9 9h-6c-3.4 0-6.4-1.8-8-4.7L4 28c-1-1.8-.3-4 1.6-4.8 1.6-.7 3.4 0 4.3 1.4l.1.2V8c0-2.3 1.6-4 4-4z"/></svg><span></span>`;
        layer.append(h);
        hands.set(id, h);
      }
      const x = r.left + c.fx * r.width;
      const y = r.top + c.fy * r.height;
      h.style.setProperty('--pc', playerColor(s, id));
      h.querySelector('span').textContent = p.name;
      h.style.transform = `translate(${x}px, ${y}px)`;
      h.classList.toggle('grab', now - c.down < 250);
      // 手が乗っているカードをその人の色でふちどる
      for (const k of box.children) {
        const q = k.getBoundingClientRect();
        if (!k.disabled && x > q.left && x < q.right && y > q.top && y < q.bottom) k.style.setProperty('--hv', playerColor(s, id));
      }
    }
  }
  for (const [id, h] of hands)
    if (!alive.has(id)) {
      h.remove();
      hands.delete(id);
    }
}

/** 自分の指・マウスの位置（パーツの箱に対する割合）を覚えておく */
export function bindCursor(game) {
  const at = (e, down) => {
    const s = game.state;
    const box = document.getElementById('pickbox');
    if (!s || s.phase !== 'pick' || !box) return;
    const r = box.getBoundingClientRect();
    game.myCursor = { fx: (e.clientX - r.left) / r.width, fy: (e.clientY - r.top) / r.height, down: down ? performance.now() : game.myCursor ? game.myCursor.down : 0, changed: true };
  };
  addEventListener('pointermove', (e) => at(e, false), { passive: true });
  addEventListener('pointerdown', (e) => at(e, true), { passive: true });
}

function pickPanel(game, s, panel) {
  const mine = s.holding[game.me.id];
  panel.append(el('h2', 'ttl', mine ? `${PART_BY_ID[mine].name} を確保 ― 待機中` : `ROUND ${s.round} ― 早い者勝ち！パーツを奪え`));
  const grid = el('div', 'box');
  grid.id = 'pickbox';
  for (const b of s.box) {
    const def = PART_BY_ID[b.type];
    const fresh = b.by && !seenTaken.has(`${s.seq}:${b.slot}`);
    if (b.by) seenTaken.add(`${s.seq}:${b.slot}`);
    const card = el('button', `pcard cat-${def.cat}${b.by ? ' taken' : ''}${b.by === game.me.id ? ' mine' : ''}${fresh ? ' just' : ''}`);
    card.dataset.slot = b.slot;
    if (b.by) card.style.setProperty('--pc', playerColor(s, b.by));
    if (fresh && b.by !== game.me.id) sfx('swing');
    card.append(partCanvas(b.type, 54), el('b', '', esc(def.name)), el('small', '', def.cat));
    if (b.by) {
      const who = s.players.find((p) => p.id === b.by);
      if (who) {
        const t = el('div', 'taker');
        t.append(creatureCanvas(who.species, 22), el('span', '', esc(who.name)));
        card.append(t);
      }
    }
    card.disabled = !!b.by || !!mine;
    card.onclick = () => {
      game.room.send({ type: 'pick', slot: b.slot });
      sfx('pick');
    };
    grid.append(card);
  }
  panel.append(grid);
}

function placePanel(game, s, panel) {
  const type = s.holding[game.me.id];
  const done = s.placed[game.me.id] || game.place.sent;
  const waiting = s.players.filter((p) => !p.late && !s.placed[p.id]).length;
  if (!type || done) {
    panel.append(el('div', 'note', `設置完了 ― 残り ${waiting} 人`));
    return;
  }
  const def = PART_BY_ID[type];
  const bar = el('div', 'placebar');
  bar.append(el('div', 'pname', `<b>${esc(def.name)}</b><small>${def.bomb ? '範囲内のパーツを破壊' : 'ドラッグで配置'}</small>`));
  const rot = el('button', 'pbtn', '↻ 回転');
  rot.disabled = !!def.noRot;
  rot.onclick = () => game.rotate();
  const ok = el('button', 'pbtn go', def.bomb ? '起爆' : '設置');
  ok.onclick = () => {
    game.confirmPlace();
    sfx('place');
  };
  const skip = el('button', 'pbtn sub', 'スキップ');
  skip.onclick = () => {
    game.place.sent = true;
    game.room.send({ type: 'skip' });
  };
  bar.append(rot, ok, skip);
  panel.append(bar);
}

const CAT_COLOR = { goal: '#4cc26a', first: '#f0a53a', solo: '#b46ee0', trap: '#e2453c', coin: '#f6c63c' };
const CAT_NAME = { goal: 'ゴール', first: '一番乗り', solo: '単独ゴール', trap: 'トラップ', coin: 'コイン' };

function scorePanel(game, s, panel) {
  const last = s.last || { pts: {}, verdict: 'ok' };
  const card = el('div', 'scorecard');
  const head = last.verdict === 'easy' ? '全員ゴール ― 簡単すぎ。ポイントなし' : last.verdict === 'hard' ? '全滅 ― ポイントなし' : `ROUND ${s.round} RESULT`;
  card.append(el('h2', `ttl v-${last.verdict}`, head));
  const target = s.settings.target;
  const rows = el('div', 'rows');
  const grow = [];
  for (const p of [...s.players].sort((a, b) => b.score - a.score)) {
    const pt = last.pts[p.id] || {};
    const gain = Object.values(pt).reduce((a, b) => a + b, 0);
    const row = el('div', `row${p.id === game.me.id ? ' me' : ''}`);
    const who = el('div', 'who');
    who.append(creatureCanvas(p.species, 28, gain > 0 ? 'dance' : 'idle'), el('b', '', esc(p.name)));
    const bar = el('div', 'bar');
    const base = el('i', 'seg base');
    base.style.width = `${(Math.min(target, p.score - gain) / target) * 100}%`;
    bar.append(base);
    for (const k of ['goal', 'first', 'solo', 'trap', 'coin']) {
      if (!pt[k]) continue;
      const seg = el('i', 'seg');
      seg.style.background = CAT_COLOR[k];
      seg.style.width = '0%';
      seg.title = CAT_NAME[k];
      bar.append(seg);
      grow.push([seg, `${(pt[k] / target) * 100}%`]);
    }
    row.append(who, bar, el('span', 'num', `${p.score}${gain ? `<small>+${gain}</small>` : ''}`));
    rows.append(row);
  }
  card.append(rows);
  const legend = el('div', 'legend');
  for (const k of ['goal', 'first', 'solo', 'trap', 'coin']) legend.append(el('span', '', `<i style="background:${CAT_COLOR[k]}"></i>${CAT_NAME[k]} ${PTS[k]}`));
  card.append(legend);
  panel.append(card);
  // 少し待ってから、増えた分が順番に伸びる
  grow.forEach(([seg, w], i) => setTimeout(() => (seg.style.width = w), 400 + i * 260));
}

function winPanel(game, s, panel) {
  const w = s.players.find((p) => p.id === s.winner);
  const card = el('div', 'wincard');
  if (w) {
    card.append(creatureCanvas(w.species, 96, 'dance'));
    card.append(el('h2', '', `${esc(w.name)} WINS!`));
  }
  card.append(el('div', 'small', 'まもなくロビーへ'));
  panel.append(card);
  sfx('win');
}
