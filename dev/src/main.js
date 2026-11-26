// 入口：タイトル（名前・キャラ・部屋をつくる／参加する）→ ゲーム
import { Input } from './input.js';
import { Game } from './game.js';
import { connect, HostRoom, GuestRoom } from './net.js';
import { normalizeCode, cleanName } from './room.js';
import { SPECIES } from './creatures.js';
import * as UI from './ui.js';
import { play as playMusic } from './music.js';
import { PARTS } from './parts.js';
import { STAGE_BY_ID, loadStage } from './stages.js';
import { canPlace } from './world.js';

const $ = (s) => document.querySelector(s);
const store = {
  get(k, d) {
    try {
      return localStorage.getItem(k) || d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* 無視 */
    }
  },
};

// 横向きのチェック
const orient = () => document.body.classList.toggle('portrait', innerHeight > innerWidth * 1.05);
addEventListener('resize', orient);
orient();
// iOS で拡大されないように
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault());
// ダブルタップで拡大されないように（2回目のタップの既定の動きを止める。文字入力は除く）
let lastTouch = 0;
document.addEventListener(
  'touchend',
  (e) => {
    const now = Date.now();
    if (now - lastTouch < 350 && !(e.target instanceof HTMLInputElement)) {
      e.preventDefault();
      // 止めるとクリックも起きないので、ボタンなら自分で押す（すばやい2回押しも効くように）
      const b = e.target.closest && e.target.closest('button, .pcard');
      if (b && !b.disabled) b.click();
    }
    lastTouch = now;
  },
  { passive: false },
);
document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
// 2本指で広げる拡大も止める
document.addEventListener(
  'touchmove',
  (e) => {
    if (e.touches.length > 1 && e.scale !== undefined && e.scale !== 1) e.preventDefault();
  },
  { passive: false },
);
addEventListener('pointerdown', () => UI.unlockAudio(), { once: true });

const me = {
  id: store.get('tp-id', '') || Math.random().toString(36).slice(2, 10),
  name: store.get('tp-name', ''),
  species: store.get('tp-species', SPECIES[Math.floor(Math.random() * SPECIES.length)].id),
};
store.set('tp-id', me.id);

const input = new Input($('#touch'));
let game = null;

function title(msg) {
  document.body.dataset.phase = 'title';
  const t = $('#title');
  t.innerHTML = '';
  t.hidden = false;
  const card = document.createElement('div');
  card.className = 'tcard';
  card.innerHTML = `
    <h1><span>TRAP PARTY</span><small>トラップパーティー</small></h1>
    <p class="sub">罠を仕掛けて、ゴールを奪え ― 2〜4人オンライン</p>
    <label class="row">プレイヤー名 <input id="nm" maxlength="8" placeholder="8文字まで" value=""></label>
    <div class="spwrap"></div>
    <div class="acts">
      <button id="mk" class="big">ルーム作成</button>
      <div class="join"><input id="cd" maxlength="6" placeholder="ルームコード" autocapitalize="characters"><button id="jn" class="big sub2">参加</button></div>
    </div>
    <p class="msg"></p>`;
  t.append(card);
  card.append(UI.musicButton());
  playMusic('lobby');
  const nm = card.querySelector('#nm');
  nm.value = me.name;
  card.querySelector('.spwrap').append(UI.speciesPicker(me.species, (id) => (me.species = id)));
  const cd = card.querySelector('#cd');
  const q = new URLSearchParams(location.search).get('room');
  if (q) cd.value = normalizeCode(q);
  const msgEl = card.querySelector('.msg');
  if (msg) msgEl.textContent = msg;
  const ready = () => {
    me.name = cleanName(nm.value) || 'PLAYER';
    store.set('tp-name', me.name);
    store.set('tp-species', me.species);
    UI.unlockAudio();
  };
  const busy = (b, text = '') => {
    card.querySelectorAll('button').forEach((x) => (x.disabled = b));
    msgEl.textContent = text;
  };
  card.querySelector('#mk').onclick = async () => {
    ready();
    busy(true, '接続中…');
    try {
      const client = await connect();
      start(await HostRoom.create(client, me));
    } catch {
      busy(false, '接続できなかった。通信を確認してもう一度');
    }
  };
  card.querySelector('#jn').onclick = async () => {
    ready();
    const code = normalizeCode(cd.value);
    if (code.length !== 6) return busy(false, 'ルームコード（6文字）を入力');
    busy(true, '検索中…');
    let client;
    try {
      client = await connect();
      start(await GuestRoom.join(client, code, me));
    } catch (e) {
      if (client) client.end(true);
      busy(false, e.message === 'notfound' ? 'ルームが見つからない' : e.message === 'full' ? '満員（最大4人）' : '接続できなかった。もう一度');
    }
  };
}

function start(room) {
  $('#title').hidden = true;
  history.replaceState(null, '', `${location.pathname}?room=${room.code}${new URLSearchParams(location.search).get('broker') ? `&broker=${encodeURIComponent(new URLSearchParams(location.search).get('broker'))}` : ''}`);
  game = new Game($('#game'), input, room);
  game.quit = () => {
    if (room.isHost) room.close();
    else room.leave();
    location.href = location.pathname + location.search.replace(/[?&]room=[^&]*/, '').replace(/^&/, '?');
  };
  room.onClosed = () => {
    UI.toast('ルームが閉じられた', 3000);
    setTimeout(() => game.quit(), 1500);
  };
  addEventListener('pagehide', () => {
    if (room.isHost) room.close();
    else room.leave();
  });
  UI.bindCursor(game);
  window.__game = game; // テスト用
  const loop = () => {
    UI.frame(game);
    requestAnimationFrame(loop);
  };
  loop();
}

title();

// テスト用（?broker= のときだけ）：ステージとパーツを直接用意してレースにする
if (new URLSearchParams(location.search).has('broker')) {
  window.__testSetup = (r, id, i) => {
    const stage = loadStage(STAGE_BY_ID[id]);
    r.stageId = id;
    r.parts = [];
    const types = PARTS.filter((d) => !d.bomb).slice(i * 5, i * 5 + 5).map((d) => d.id);
    let n = 0;
    for (const type of types) {
      found: for (let k = 0; k < 400; k++) {
        const x = 4 + ((k * 7 + n * 5) % (stage.cols - 8));
        const y = 2 + ((k * 3 + n) % (stage.rows - 5));
        if (canPlace(stage, r.parts, type, x, y, k % 4)) {
          r.parts.push({ uid: r.uid++, type, x, y, rot: k % 4, owner: r.hostId });
          n++;
          break found;
        }
      }
    }
    r.results = {};
    r.phase = 'race';
    r.seq++;
    r.at = Date.now();
    return types.join(',');
  };
}
