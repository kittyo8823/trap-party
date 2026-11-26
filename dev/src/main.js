// 入口：タイトル（名前・キャラ・部屋をつくる／参加する）→ ゲーム
import { Input } from './input.js';
import { Game } from './game.js';
import { connect, HostRoom, GuestRoom } from './net.js';
import { normalizeCode, cleanName } from './room.js';
import { SPECIES } from './creatures.js';
import * as UI from './ui.js';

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
document.addEventListener('gesturestart', (e) => e.preventDefault());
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
    <h1>トラップパーティー</h1>
    <p class="sub">パーツを置いて、みんなでゴールをめざそう（2〜4人）</p>
    <label class="row">なまえ <input id="nm" maxlength="8" placeholder="8文字まで" value=""></label>
    <div class="spwrap"></div>
    <div class="acts">
      <button id="mk" class="big">部屋をつくる</button>
      <div class="join"><input id="cd" maxlength="6" placeholder="部屋コード" autocapitalize="characters"><button id="jn" class="big sub2">参加する</button></div>
    </div>
    <p class="msg"></p>`;
  t.append(card);
  const nm = card.querySelector('#nm');
  nm.value = me.name;
  card.querySelector('.spwrap').append(UI.speciesPicker(me.species, (id) => (me.species = id)));
  const cd = card.querySelector('#cd');
  const q = new URLSearchParams(location.search).get('room');
  if (q) cd.value = normalizeCode(q);
  const msgEl = card.querySelector('.msg');
  if (msg) msgEl.textContent = msg;
  const ready = () => {
    me.name = cleanName(nm.value) || 'ななし';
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
    busy(true, 'つないでいます…');
    try {
      const client = await connect();
      start(await HostRoom.create(client, me));
    } catch {
      busy(false, 'つながりませんでした。通信を確かめてもう一度');
    }
  };
  card.querySelector('#jn').onclick = async () => {
    ready();
    const code = normalizeCode(cd.value);
    if (code.length !== 6) return busy(false, '部屋コード（6文字）を入れてね');
    busy(true, 'さがしています…');
    let client;
    try {
      client = await connect();
      start(await GuestRoom.join(client, code, me));
    } catch (e) {
      if (client) client.end(true);
      busy(false, e.message === 'notfound' ? 'その部屋は見つかりません' : e.message === 'full' ? '満員です（4人まで）' : 'つながりませんでした。もう一度ためしてね');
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
    UI.toast('部屋が閉じられました', 3000);
    setTimeout(() => game.quit(), 1500);
  };
  addEventListener('pagehide', () => {
    if (room.isHost) room.close();
    else room.leave();
  });
  window.__game = game; // テスト用
  const loop = () => {
    UI.frame(game);
    requestAnimationFrame(loop);
  };
  loop();
}

title();
