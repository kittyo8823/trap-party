// ゲーム本体：場面（ロビー・パーツ選び・設置・レース・得点・優勝）ごとの動きと描画
import { TILE, VIEW_W, VIEW_H, P, newBody, step } from './physics.js';
import { drawCreatureInked, poseOf } from './creatures.js';
import { drawBackground, drawTerrain, drawLiquids, drawFlag, drawStartPad, drawName, setScale, rrect, fillInk, FONT, DETAIL } from './draw.js';
import { drawPart, drawArrow, drawBeam, PART_BY_ID, partCells } from './parts.js';
import { drawGimmicksBack, drawGimmicksFront, drawTide } from './gimmicks.js';
import { LOBBY, STAGE_BY_ID, loadStage } from './stages.js';
import { World, canPlace, inZone } from './world.js';
import { TIME, PTS } from './room.js';
import * as UI from './ui.js';
import { play as playMusic } from './music.js';

const lobbyStage = loadStage(LOBBY);
const ITEM_NAME = { jetpack: 'ジェットパック', clock: 'スロー', wing: '空中ジャンプ', boots: '俊足', shield: 'バリア', balloon: '風船' };

export class Game {
  constructor(canvas, input, room) {
    this.cv = canvas;
    this.g = canvas.getContext('2d');
    this.input = input;
    this.room = room;
    this.me = room.me;
    this.state = null;
    this.others = new Map(); // id -> 見えている姿
    this.cursors = new Map(); // id -> パーツ選びの手の位置
    this.myCursor = null;
    this.t = 0;
    this.seq = -1;
    this.stage = lobbyStage;
    this.world = new World(lobbyStage, []);
    this.cam = { x: 0, y: 0, w: lobbyStage.cols * TILE };
    this.p = this.spawn();
    this.fx = { springs: {}, puffs: [], texts: [] };
    this.place = { x: 14, y: 6, rot: 0, sent: false };
    this.lastSend = 0;
    room.onState = (s) => this.setState(s);
    room.onPos = (m) => this.gotPos(m);
    room.onEvt = (m) => this.gotEvt(m);
    room.onError = (e) => UI.toast(e === 'spot' ? 'そこには置けない' : e === 'full' ? '満員' : '操作できなかった');
    if (room.state) this.setState(room.state);
    this.resize();
    addEventListener('resize', () => this.resize());
    this.bindPlaceTouch();
    this.acc = 0;
    this.prevT = performance.now();
    requestAnimationFrame((n) => this.frame(n));
  }

  // ---- 画面の大きさ ----
  resize() {
    const dpr = Math.min(3, devicePixelRatio || 1);
    const w = innerWidth;
    const h = innerHeight;
    this.cv.width = Math.round(w * dpr);
    this.cv.height = Math.round(h * dpr);
    this.cv.style.width = `${w}px`;
    this.cv.style.height = `${h}px`;
    const s = Math.min(w / VIEW_W, h / VIEW_H);
    this.view = { s, dpr, ox: (w - VIEW_W * s) / 2, oy: (h - VIEW_H * s) / 2 };
    setScale(s * dpr);
  }
  /** 画面の点 → ステージの座標（カメラの寄り・引きも考える） */
  toGame(cx, cy) {
    const v = this.view;
    const z = this.cam.w / VIEW_W;
    return { x: this.cam.x + ((cx - v.ox) / v.s) * z, y: this.cam.y + ((cy - v.oy) / v.s) * z };
  }

  // ---- カメラ：いる人みんなが入るように寄ったり引いたり ----
  updateCam(snap = false) {
    const st = this.stage;
    const SW = st.cols * TILE;
    const SH = st.rows * TILE;
    const aspect = VIEW_W / VIEW_H;
    const s = this.state;
    const ph = s && s.phase;
    let box = null;
    const add = (x, y) => {
      if (!box) box = { x0: x, x1: x, y0: y, y1: y };
      else {
        box.x0 = Math.min(box.x0, x);
        box.x1 = Math.max(box.x1, x);
        box.y0 = Math.min(box.y0, y);
        box.y1 = Math.max(box.y1, y);
      }
    };
    const going = ph === 'lobby' || (ph === 'race' && performance.now() >= this.raceStart);
    if (going) {
      const late = (s.players.find((q) => q.id === this.me.id) || {}).late;
      const p = this.p;
      if (!late && !p.dead && !(ph === 'race' && p.dancing)) add(p.x + P.w / 2, p.y + P.h / 2);
      const now = performance.now();
      for (const [id, o] of this.others) {
        if (o.seq !== s.seq || o.dead || now - o.seen > 3000 || !s.players.some((q) => q.id === id)) continue;
        if (ph === 'race' && o.dance) continue;
        add(o.x + P.w / 2, o.y + P.h / 2);
      }
      if (ph === 'race' && this.p.dancing) {
        // ゴールした人は、ほかの人がいなければ自分を映す
        if (!box) add(this.p.x + P.w / 2, this.p.y + P.h / 2);
      }
    }
    const fullW = Math.max(SW, SH * aspect);
    let w = fullW;
    let cx = SW / 2;
    let cy = SH / 2;
    if (ph === 'place' && s.holding[this.me.id] && !this.place.sent && !s.placed[this.me.id] && fullW > 40 * TILE) {
      // 大きいステージでは、置くパーツのまわりを少し寄って映す（端までなぞるとついてくる）
      w = 40 * TILE;
      cx = (this.place.x + 1) * TILE;
      cy = (this.place.y + 1) * TILE;
    }
    if (box) {
      const x0 = box.x0 - 7 * TILE;
      const x1 = box.x1 + 7 * TILE;
      const y0 = box.y0 - 5 * TILE;
      const y1 = box.y1 + 4 * TILE;
      w = Math.min(fullW, Math.max(x1 - x0, (y1 - y0) * aspect, 26 * TILE));
      cx = (x0 + x1) / 2;
      cy = (y0 + y1) / 2;
    }
    const h = w / aspect;
    const tx = w >= SW ? (SW - w) / 2 : Math.max(0, Math.min(SW - w, cx - w / 2));
    const ty = h >= SH ? (SH - h) / 2 : Math.max(0, Math.min(SH - h, cy - h / 2));
    const c = this.cam;
    const k = snap ? 1 : 0.09;
    const kz = snap ? 1 : 0.06;
    c.w += (w - c.w) * kz;
    c.x += (tx - c.x) * k;
    c.y += (ty - c.y) * k;
    // ズーム中も画面からはみ出さないように
    const ch = c.w / aspect;
    if (c.w < SW) c.x = Math.max(0, Math.min(SW - c.w, c.x));
    if (ch < SH) c.y = Math.max(0, Math.min(SH - ch, c.y));
  }

  // ---- 状態の切り替え ----
  setState(s) {
    const prev = this.state;
    this.state = s;
    if (!s.players.some((p) => p.id === this.me.id)) return;
    if (s.seq !== this.seq) {
      this.seq = s.seq;
      this.enter(s.phase, prev);
    } else if (s.phase === 'place' || s.phase === 'pick' || s.phase === 'race') {
      // パーツが増えたら世界を作り直す
      if (!prev || JSON.stringify(prev.parts) !== JSON.stringify(s.parts)) this.world.setParts(s.parts);
    }
    UI.update(this, s);
  }

  enter(phase) {
    const s = this.state;
    if (phase === 'lobby') {
      this.stage = lobbyStage;
      this.world = new World(lobbyStage, []);
      this.p = this.spawn();
      this.myVote = null;
    } else {
      this.stage = loadStage(STAGE_BY_ID[s.stageId]);
      this.world = new World(this.stage, s.parts);
    }
    if (phase === 'place') this.place = { x: Math.min(this.stage.cols - 2, this.stage.start.x + 6), y: Math.max(1, this.stage.start.y - 4), rot: 0, sent: false };
    if (phase === 'race') {
      this.p = this.spawn();
      this.raceStart = performance.now() + TIME.countdown;
      this.reported = false;
      this.rt = 0;
      this.world.reset();
      this.others.clear();
    }
    this.updateCam(true);
    playMusic(phase === 'lobby' ? 'lobby' : phase === 'race' ? 'race' : 'build');
    if (phase === 'score') UI.sfx('score');
  }

  spawn() {
    const st = this.stage.start;
    // 4人が重ならないように少しずらす
    const i = this.state ? Math.max(0, this.state.players.findIndex((p) => p.id === this.me.id)) : 0;
    return Object.assign(newBody(st.x * TILE + 3 + (i - 1.5) * 3, st.y * TILE + TILE - P.h), {
      dead: false,
      dancing: false,
      deadT: 0,
      punchT: 0,
      punchCd: 0,
      stun: 0,
      fuel: 0,
      coin: false,
      land: 0,
      emote: 0,
      by: null,
      slowT: 0,
      wings: 0,
      speedT: 0,
      shield: false,
      invT: 0,
      floatT: 0,
      boostT: 0,
      mover: null,
    });
  }

  // ---- 1コマごとの処理 ----
  frame(now) {
    this.acc += Math.min(100, now - this.prevT);
    this.prevT = now;
    while (this.acc >= 1000 / 60) {
      this.tick(now);
      this.acc -= 1000 / 60;
    }
    this.render(now);
    requestAnimationFrame((n) => this.frame(n));
  }

  tick(now) {
    this.t++;
    const s = this.state;
    const inp = this.input.read();
    if (!s) return;
    for (const k of Object.keys(this.fx.springs)) if (--this.fx.springs[k] <= 0) delete this.fx.springs[k];
    this.fx.puffs = this.fx.puffs.filter((f) => ++f.t < f.life);
    this.fx.texts = this.fx.texts.filter((f) => ++f.t < 70);
    const ph = s.phase;
    const late = (s.players.find((p) => p.id === this.me.id) || {}).late;
    if (ph === 'race' && !late) {
      const n = Math.ceil((this.raceStart - now) / 1000);
      if (n !== this.lastCount && n >= 0 && n <= 3) {
        this.lastCount = n;
        UI.sfx(n === 0 ? 'go' : 'count');
      }
    }
    if (ph === 'lobby') {
      this.world.rt = this.t;
      this.simPlayer(inp, this.t);
      this.lobbyVote();
    } else if (ph === 'race') {
      if (now >= this.raceStart) {
        // スロー時計：自分のまわりの時間がゆっくり進む
        this.rt += this.p.slowT > 0 ? 0.45 : 1;
        this.world.rt = this.rt;
        if (!late) this.simPlayer(inp, this.rt);
        const bodies = [this.p, ...[...this.others.values()].filter((o) => o.seq === s.seq && !o.dead).map((o) => ({ x: o.x, y: o.y, w: P.w, h: P.h }))];
        this.world.triggerIcicles(bodies, this.rt);
      }
    } else this.world.rt = this.t;
    // パーツ選び：自分の手の位置を送る（1秒に15回まで、動いたときだけ）
    if (ph === 'pick' && this.myCursor && this.myCursor.changed && this.t - this.lastSend >= 4) {
      this.lastSend = this.t;
      const c = this.myCursor;
      c.changed = false;
      this.room.sendPos({ s: s.seq, cur: [+c.fx.toFixed(3), +c.fy.toFixed(3), performance.now() - c.down < 200 ? 1 : 0] });
    }
    // 位置を送る（ロビーとレース中）
    if ((ph === 'lobby' || ph === 'race') && this.t - this.lastSend >= 4) {
      this.lastSend = this.t;
      const p = this.p;
      this.room.sendPos({ s: s.seq, x: +p.x.toFixed(1), y: +p.y.toFixed(1), vx: +p.vx.toFixed(2), vy: +p.vy.toFixed(2), f: p.face, c: p.crouch ? 1 : 0, d: p.dead ? 1 : 0, n: p.dancing ? 1 : 0, g: p.onGround ? 1 : 0, w: p.onWall, u: p.punchT > 0 ? 1 : 0, j: p.fuel > 0 ? 1 : 0, e: p.emote > 0 ? 1 : 0, h: p.shield ? 1 : 0, b: p.floatT > 0 ? 1 : 0, r: p.dashing && Math.abs(p.vx) > P.runMax ? 1 : 0 });
    }
    // ほかの人の表示位置をなめらかに
    for (const o of this.others.values()) {
      const k = 0.35;
      o.x += (o.tx + o.vx * 2 - o.x) * k;
      o.y += (o.ty + o.vy * 2 - o.y) * k;
      if (o.land > 0 && ++o.land > 10) o.land = 0;
    }
    // 視点（背景の奥行き用）
    this.updateCam();
  }

  simPlayer(inp, rt) {
    const p = this.p;
    const s = this.state;
    const w = this.world;
    if (p.dead) {
      p.deadT++;
      p.vy += 0.25;
      p.y += p.vy;
      p.x += p.vx;
      // ロビーではすぐ復活
      if (s.phase === 'lobby' && p.deadT > 50) this.p = this.spawn();
      return;
    }
    if (p.dancing) {
      p.vx *= 0.8;
      p.emote = 0;
      return;
    }
    let use = inp;
    if (p.stun > 0) {
      p.stun--;
      use = { ...inp, left: false, right: false, jump: false, jumpPressed: false };
    }
    if (inp.emotePressed && p.onGround) p.emote = 90;
    if (p.emote > 0) {
      p.emote--;
      if (use.left || use.right || use.jumpPressed) p.emote = 0;
    }
    // 動く床に乗っていたら一緒に動く
    if (p.mover) {
      const a = w.topByKey(p.mover, rt - (p.slowT > 0 ? 0.45 : 1));
      const b = w.topByKey(p.mover, rt);
      if (a && b) {
        p.x += b.x - a.x;
        p.y += b.y - a.y;
      }
    }
    // 時間で切れる効果
    if (p.slowT > 0) p.slowT--;
    if (p.speedT > 0) p.speedT--;
    if (p.invT > 0) p.invT--;
    if (p.boostT > 0) p.boostT--;
    if (p.floatT > 0) p.floatT--;
    const base = this.stage.mods || {};
    // ダッシュ：ボタンを押している間だけ速く（しゃがみ中は無し）
    p.dashing = !!use.dash && !p.crouch;
    w.mods = { gravity: (base.gravity || 1) * (p.floatT > 0 ? 0.55 : 1), fall: (base.fall || 1) * (p.floatT > 0 ? 0.3 : 1), speed: (p.speedT > 0 ? 1.45 : 1) * (p.dashing ? 1.45 : 1) };
    // 翼：空中でもう一度ジャンプ
    const canWing = use.jumpPressed && !p.onGround && !p.onWall && p.coyote <= 0 && p.wings > 0;
    const wasGround = p.onGround;
    step(p, use, w);
    if (canWing && !p.jumped && !p.wallJumped) {
      p.vy = -P.jumpV * 0.92;
      p.wings--;
      p.buffer = 0;
      this.puff(p.x + p.w / 2, p.y + p.h, 4);
      UI.sfx('jump');
    }
    p.mover = p.onGround ? w.standingMover(p) : null;
    if (p.onGround && !wasGround) {
      p.land = 1;
      this.puff(p.x + p.w / 2, p.y + p.h, 3);
    }
    if (p.land > 0 && ++p.land > 10) p.land = 0;
    if (p.dashing && p.onGround && Math.abs(p.vx) > P.runMax && this.t % 4 === 0) this.puff(p.x + p.w / 2 - p.face * 4, p.y + p.h, 1);
    if (p.jumped || p.wallJumped) {
      this.puff(p.x + p.w / 2 + (p.wallJumped ? p.face * -5 : 0), p.y + p.h, 2);
      UI.sfx('jump');
      p.jumped = p.wallJumped = false;
    }
    // バネ・コンベア・送風機など
    for (const e of w.surfaces(p, this.fx)) {
      if (e.type === 'crumble') this.room.sendEvt({ type: 'crumble', uid: e.uid });
      if (e.type === 'spring' || e.type === 'bumper') UI.sfx('spring');
    }
    if (p.convey) {
      const nx = p.x + p.convey;
      if (!w.solidAt(Math.floor((p.convey > 0 ? nx + p.w : nx) / TILE), Math.floor((p.y + p.h / 2) / TILE))) p.x = nx;
    }
    // ジェットパック
    if (p.fuel > 0) {
      p.fuel--;
      if (inp.jump && !p.onGround) {
        p.vy = Math.max(p.vy - 0.7, -3.4);
        if (this.t % 3 === 0) this.puff(p.x + p.w / 2 - p.face * 4, p.y + p.h, 1, '#ffd08a');
      }
    }
    // パンチ
    if (p.punchT > 0) p.punchT--;
    if (p.punchCd > 0) p.punchCd--;
    if (inp.punchPressed && s.settings.punch && p.punchCd <= 0) {
      p.punchT = 14;
      p.punchCd = 32;
      UI.sfx('swing');
      const hb = { x: p.face > 0 ? p.x + p.w - 2 : p.x - 12, y: p.y - 2, w: 14, h: p.h + 4 };
      for (const [id, o] of this.others) {
        if (o.dead || o.dance || o.seq !== s.seq) continue;
        if (hb.x < o.x + P.w && hb.x + hb.w > o.x && hb.y < o.y + P.h && hb.y + hb.h > o.y) {
          this.room.sendEvt({ type: 'hit', to: id, dir: p.face });
          this.puff(o.x + P.w / 2, o.y + P.h / 2, 4);
        }
      }
    }
    // ワナ
    if (p.invT <= 0) {
      const hz = w.hazard(p, rt);
      if (hz) {
        if (hz.mine != null) {
          this.room.sendEvt({ type: 'mine', uid: hz.mine });
          UI.sfx('boom');
        }
        if (p.shield && hz.what !== 'fall') {
          // バリアで1回だけ助かる
          p.shield = false;
          p.invT = 70;
          p.vy = -5;
          p.vx = -p.face * 2;
          this.puff(p.x + p.w / 2, p.y + p.h / 2, 8, '#9fd6ff');
          UI.sfx('hit');
        } else return this.die(hz.by);
      }
    }
    // アイテム
    for (const it of w.items(p)) {
      const k = it.item;
      if (k === 'coin') {
        if (p.coin) continue;
        p.coin = true;
        w.coinTaken.add(it.pl.uid);
        this.room.sendEvt({ type: 'coin', uid: it.pl.uid });
        UI.sfx('coin');
        this.floatText('COIN', p, '#ffd23f');
        continue;
      }
      p.got = p.got || {};
      if (p.got[it.pl.uid] > this.t) continue; // 同じアイテムを続けて取らない
      p.got[it.pl.uid] = this.t + 120;
      if (k === 'jetpack') p.fuel = 170;
      else if (k === 'clock') p.slowT = 300;
      else if (k === 'wing') p.wings = Math.max(p.wings, 1) + 1;
      else if (k === 'boots') p.speedT = 360;
      else if (k === 'shield') p.shield = true;
      else if (k === 'balloon') p.floatT = 300;
      UI.sfx('item');
      this.floatText(ITEM_NAME[k] || k, p);
    }
    if (s.phase === 'race' && w.atGoal(p)) {
      p.dancing = true;
      UI.sfx('goal');
      this.floatText('GOAL!', p, '#ffd23f');
      if (!this.reported) {
        this.reported = true;
        this.room.send({ type: 'report', goal: true, coin: p.coin });
      }
    }
  }

  die(by) {
    const p = this.p;
    if (p.dead) return;
    p.dead = true;
    p.deadT = 0;
    p.vy = -4.5;
    p.vx = -p.face * 1;
    p.by = by;
    UI.sfx('die');
    this.puff(p.x + p.w / 2, p.y + p.h / 2, 8);
    if (this.state.phase === 'race' && !this.reported) {
      this.reported = true;
      this.room.send({ type: 'report', goal: false, by });
    }
  }

  lobbyVote() {
    const p = this.p;
    let v = null;
    for (const d of this.stage.doors) {
      const r = { x: d.x * TILE - 4, y: (d.y - 1) * TILE, w: TILE + 8, h: TILE * 2 };
      if (p.x < r.x + r.w && p.x + p.w > r.x && p.y < r.y + r.h && p.y + p.h > r.y && !p.dead) v = d.stage.id;
    }
    // 入口に少しのあいだ立っていたら決定（通りすぎただけでは選ばない）
    if (v !== this.doorV) {
      this.doorV = v;
      this.doorT = 0;
    }
    this.doorT++;
    const want = v && this.doorT >= 30 ? v : null;
    if (want !== this.myVote && (want || this.myVote)) {
      this.myVote = want;
      this.room.send({ type: 'vote', stage: want });
    }
  }

  puff(x, y, n, color = '#ffffff') {
    for (let i = 0; i < n; i++) this.fx.puffs.push({ x: x + (Math.random() - 0.5) * 6, y, vx: (Math.random() - 0.5) * 1, vy: -Math.random() * 0.7, t: 0, life: 16 + Math.random() * 10, r: 1.4 + Math.random() * 1.6, color });
  }
  floatText(text, p, color = '#ffffff') {
    this.fx.texts.push({ text, x: p.x + p.w / 2, y: p.y - 18, t: 0, color });
  }

  // ---- 通信 ----
  gotPos(m) {
    if (m.cur) {
      const prev = this.cursors.get(m.id);
      this.cursors.set(m.id, { fx: m.cur[0], fy: m.cur[1], seq: m.s, seen: performance.now(), down: m.cur[2] ? performance.now() : prev ? prev.down : 0 });
      return;
    }
    let o = this.others.get(m.id);
    if (!o) {
      o = { x: m.x, y: m.y, tx: m.x, ty: m.y, vx: 0, vy: 0, t: 0, land: 0 };
      this.others.set(m.id, o);
    }
    if (!o.g && m.g) o.land = 1;
    Object.assign(o, { tx: m.x, ty: m.y, vx: m.vx, vy: m.vy, face: m.f, crouch: m.c, dead: m.d, dance: m.n, g: m.g, wall: m.w, punch: m.u, jet: m.j, emote: m.e, shield: m.h, balloon: m.b, dash: m.r, seq: m.s, seen: performance.now() });
    if (Math.abs(o.x - m.x) > 40 || Math.abs(o.y - m.y) > 40) {
      o.x = m.x;
      o.y = m.y;
    }
  }
  gotEvt(m) {
    if (m.type === 'hit' && m.to === this.me.id) {
      const p = this.p;
      if (p.dead || p.dancing) return;
      p.vx = m.dir * 4.2;
      p.vy = -3.2;
      p.onGround = false;
      p.stun = 16;
      this.puff(p.x + p.w / 2, p.y + p.h / 2, 4);
      UI.sfx('hit');
    } else if (m.type === 'coin') this.world.coinTaken.add(m.uid);
    else if (m.type === 'crumble' && !this.world.crumbles.has(m.uid)) this.world.crumbles.set(m.uid, this.world.rt);
    else if (m.type === 'mine' && !this.world.mines.has(m.uid)) {
      this.world.mines.set(m.uid, this.world.rt);
      UI.sfx('boom');
    }
  }

  // ---- 設置の操作（画面をなぞってパーツを動かす） ----
  bindPlaceTouch() {
    const move = (e) => {
      if (!this.state || this.state.phase !== 'place' || this.place.sent) return;
      const q = this.toGame(e.clientX, e.clientY);
      const def = PART_BY_ID[this.state.holding[this.me.id]];
      if (!def) return;
      const cells = partCells({ type: def.id, x: 0, y: 0, rot: this.place.rot });
      const w = Math.max(...cells.map((c) => c[0])) + 1;
      const h = Math.max(...cells.map((c) => c[1])) + 1;
      // 指の少し上に出す（指で隠れないように）
      this.place.x = Math.max(0, Math.min(this.stage.cols - w, Math.round(q.x / TILE - w / 2)));
      this.place.y = Math.max(0, Math.min(this.stage.rows - h, Math.round((q.y - (e.pointerType === 'touch' ? 26 * (this.cam.w / VIEW_W) : 0)) / TILE - h / 2)));
    };
    this.cv.addEventListener('pointerdown', move);
    this.cv.addEventListener('pointermove', (e) => (e.buttons || e.pointerType === 'touch') && move(e));
  }
  rotate() {
    const def = PART_BY_ID[this.state.holding[this.me.id]];
    if (!def || def.noRot) return;
    this.place.rot = def.flipOnly ? (this.place.rot + 2) % 4 : (this.place.rot + 1) % 4;
    const cells = partCells({ type: def.id, x: 0, y: 0, rot: this.place.rot });
    const w = Math.max(...cells.map((c) => c[0])) + 1;
    const h = Math.max(...cells.map((c) => c[1])) + 1;
    this.place.x = Math.min(this.place.x, this.stage.cols - w);
    this.place.y = Math.min(this.place.y, this.stage.rows - h);
  }
  canPlaceNow() {
    const s = this.state;
    const type = s.holding[this.me.id];
    return type && canPlace(this.stage, s.parts, type, this.place.x, this.place.y, this.place.rot);
  }
  confirmPlace() {
    if (!this.canPlaceNow()) return UI.toast('そこには置けない');
    this.place.sent = true;
    this.room.send({ type: 'place', x: this.place.x, y: this.place.y, rot: this.place.rot });
  }

  // ---- 描画 ----
  render(now) {
    const g = this.g;
    const v = this.view;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#14161f';
    g.fillRect(0, 0, this.cv.width, this.cv.height);
    g.setTransform(v.s * v.dpr, 0, 0, v.s * v.dpr, v.ox * v.dpr, v.oy * v.dpr);
    g.save();
    g.beginPath();
    g.rect(0, 0, VIEW_W, VIEW_H);
    g.clip();
    const s = this.state;
    const stage = this.stage;
    const racing = s && s.phase === 'race';
    const rt = racing ? this.rt : this.t;
    const cam = this.cam;
    const SHp = stage.rows * TILE;
    const viewH = cam.w * (VIEW_H / VIEW_W);
    const up = SHp > viewH ? 1 - Math.max(0, Math.min(1, cam.y / (SHp - viewH))) : 0;
    drawBackground(g, stage.def.theme, ((cam.x + cam.w / 2) / (stage.cols * TILE)) * 2 - 1, up * Math.min(160, (SHp - viewH) * 0.35));
    // ここからステージの座標（カメラ）
    g.save();
    const z = VIEW_W / cam.w;
    g.scale(z, z);
    g.translate(-cam.x, -cam.y);
    drawGimmicksBack(g, this.world.gims, rt);
    drawTerrain(g, stage);
    drawLiquids(g, stage, this.t);
    if (s && s.phase === 'lobby') this.drawDoors(g);
    if (stage !== lobbyStage) {
      drawStartPad(g, stage.start.x * TILE, stage.start.y * TILE);
      drawFlag(g, stage.goal.x * TILE + 3, (stage.goal.y + 1) * TILE, this.t);
    }
    // パーツ
    for (const pl of this.world.parts) {
      if (PART_BY_ID[pl.type].item === 'coin' && this.world.coinTaken.has(pl.uid) && racing) continue;
      drawPart(g, pl, rt, this.world.partState(pl, this.fx));
    }
    drawGimmicksFront(g, this.world.gims, rt);
    for (const b of this.world.beams(rt)) drawBeam(g, b.x0, b.y0, b.x1, b.y1, b.s, this.t);
    if (racing) for (const a of this.world.arrows(this.rt)) drawArrow(g, a.x, a.y, a.dx, a.dy, a.kind);
    if (s && s.phase === 'place') this.drawPlacing(g);
    // 煙
    for (const f of this.fx.puffs) {
      g.globalAlpha = 0.85 * (1 - f.t / f.life);
      g.fillStyle = f.color;
      g.beginPath();
      g.arc(f.x + f.vx * f.t, f.y + f.vy * f.t, f.r * (1 + f.t / f.life), 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    // キャラ
    if (s && (s.phase === 'lobby' || s.phase === 'race' || s.phase === 'win')) this.drawPlayers(g, now);
    drawTide(g, this.world.gims, rt, stage.cols * TILE, stage.rows * TILE);
    // 浮かぶ文字
    g.textAlign = 'center';
    for (const f of this.fx.texts) {
      g.globalAlpha = Math.min(1, (70 - f.t) / 20);
      g.font = `9px ${FONT}`;
      g.fillStyle = 'rgba(40,30,40,0.45)';
      g.fillText(f.text, f.x + 0.8, f.y - f.t * 0.3 + 0.9);
      g.fillStyle = f.color;
      g.fillText(f.text, f.x, f.y - f.t * 0.3);
    }
    g.globalAlpha = 1;
    g.restore();
    // スロー時計の効果：画面のふちを青く
    if (racing && this.p.slowT > 0) {
      const gr = g.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.4, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.6);
      gr.addColorStop(0, 'rgba(80,140,255,0)');
      gr.addColorStop(1, 'rgba(80,140,255,0.28)');
      g.fillStyle = gr;
      g.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    g.restore();
    // カウントダウン
    if (racing && now < this.raceStart + 600) {
      const left = this.raceStart - now;
      const txt = left > 0 ? String(Math.ceil(left / 1000)) : 'GO!';
      const k = left > 0 ? 1 - (left % 1000) / 1000 : (now - this.raceStart) / 600;
      g.save();
      g.translate(VIEW_W / 2, VIEW_H / 2);
      g.scale(1.4 - k * 0.4, 1.4 - k * 0.4);
      g.globalAlpha = left > 0 ? 1 : 1 - k;
      g.font = `56px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = 'rgba(40,30,40,0.4)';
      g.fillText(txt, 3, 4);
      g.fillStyle = left > 0 ? '#ffffff' : '#ffd23f';
      g.fillText(txt, 0, 0);
      g.restore();
      g.textBaseline = 'alphabetic';
    }
  }

  drawPlayers(g, now) {
    const s = this.state;
    const pl = (id) => s.players.find((p) => p.id === id) || {};
    for (const [id, o] of this.others) {
      if (!s.players.some((p) => p.id === id)) continue;
      if (o.seq !== s.seq || now - o.seen > 5000) continue;
      const pose = o.dead ? 'dead' : o.dance ? 'dance' : o.punch ? 'punch' : o.crouch ? 'crouch' : !o.g ? (o.wall ? 'wall' : o.vy < 0 ? 'jump' : 'fall') : Math.abs(o.vx) > 0.3 ? 'run' : o.emote ? 'dance' : 'idle';
      this.drawOne(g, pl(id).species || 'cat', o.x, o.y, { pose, t: this.t, face: o.face || 1, land: o.land, dash: o.dash && pose === 'run' }, pl(id).name || '', false, { jet: o.jet, shield: o.shield, balloon: o.balloon });
    }
    if (pl(this.me.id).late) return;
    const p = this.p;
    const pose = p.emote > 0 && !p.dead ? 'dance' : poseOf(p);
    if (p.invT > 0 && Math.floor(p.invT / 4) % 2) return;
    this.drawOne(g, pl(this.me.id).species || 'cat', p.x, p.y, { pose, t: this.t, face: p.face, land: p.land, dash: p.dashing && pose === 'run' && Math.abs(p.vx) > P.runMax }, pl(this.me.id).name || '', true, { jet: p.fuel > 0, shield: p.shield, balloon: p.floatT > 0, wings: p.wings });
  }
  drawOne(g, sp, x, y, st, name, me, fx) {
    const cx = x + P.w / 2;
    const fy = y + (st.pose === 'crouch' ? P.crouchH : P.h);
    if (st.pose !== 'dead') {
      g.fillStyle = 'rgba(10,10,30,0.22)';
      g.beginPath();
      g.ellipse(cx, fy, 6, 1.4, 0, 0, Math.PI * 2);
      g.fill();
    }
    if (fx.balloon) {
      g.strokeStyle = DETAIL;
      g.lineWidth = 0.5;
      g.beginPath();
      g.moveTo(cx, fy - 12);
      g.lineTo(cx + 2, fy - 24);
      g.stroke();
      g.beginPath();
      g.ellipse(cx + 2, fy - 28, 4.2, 5, 0, 0, Math.PI * 2);
      fillInk(g, '#f05a7a', 0.8);
    }
    if (fx.jet) {
      rrect(g, cx - st.face * 7 - 2, fy - 12, 4, 8, 1.5);
      fillInk(g, '#a9b1bc', 0.7);
    }
    drawCreatureInked(g, sp, cx, fy, st);
    if (fx.wings) {
      g.fillStyle = '#ffffff';
      g.strokeStyle = 'rgba(0,0,0,0)';
      g.lineWidth = 0.6;
      for (let i = 0; i < Math.min(3, fx.wings); i++) {
        g.beginPath();
        g.ellipse(cx - st.face * (7 + i * 2), fy - 9 - i * 1.5, 3, 1.5, -0.5 * st.face, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
    }
    if (fx.shield) {
      g.strokeStyle = `rgba(120,200,255,${0.6 + Math.sin(this.t * 0.2) * 0.2})`;
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(cx, fy - 8, 11, 0, Math.PI * 2);
      g.stroke();
    }
    if (st.pose !== 'dead') drawName(g, name, cx, fy - (fx.balloon ? 36 : 25), me);
  }

  drawDoors(g) {
    const s = this.state;
    for (const d of this.stage.doors) {
      const x = d.x * TILE;
      const y = (d.y + 1) * TILE;
      // 石のアーチと暗い入口
      g.beginPath();
      g.moveTo(x - 4, y);
      g.lineTo(x - 4, y - 20);
      g.arc(x + 8, y - 20, 12, Math.PI, 0);
      g.lineTo(x + 20, y);
      g.closePath();
      fillInk(g, '#8d8f9c', 0.9);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y - 19);
      g.arc(x + 8, y - 19, 8, Math.PI, 0);
      g.lineTo(x + 16, y);
      g.closePath();
      const n = s.players.filter((p) => s.votes[p.id] === d.stage.id).length;
      g.fillStyle = n ? '#2f6b45' : '#1c1d29';
      g.fill();
      // 看板（アーチの中）
      g.textAlign = 'center';
      g.fillStyle = '#ffc430';
      g.font = `4.5px ${FONT}`;
      g.fillText('★'.repeat(d.stage.level), x + 8, y - 19);
      g.font = `6px ${FONT}`;
      const name = d.stage.name;
      const w = g.measureText(name).width + 6;
      rrect(g, x + 8 - w / 2, y - 41, w, 10, 2);
      fillInk(g, 'rgba(246,240,226,0.92)');
      g.fillStyle = '#3b3338';
      g.fillText(name, x + 8, y - 33.6);
      if (n) {
        g.fillStyle = '#9dff9d';
        g.font = `7px ${FONT}`;
        g.fillText(`${n}`, x + 8, y - 6);
      }
    }
  }

  drawPlacing(g) {
    const s = this.state;
    const type = s.holding[this.me.id];
    // マス目
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 0.5;
    g.beginPath();
    const C = this.stage.cols;
    const Rr = this.stage.rows;
    for (let x = 0; x <= C; x++) {
      g.moveTo(x * TILE, 0);
      g.lineTo(x * TILE, Rr * TILE);
    }
    for (let y = 0; y <= Rr; y++) {
      g.moveTo(0, y * TILE);
      g.lineTo(C * TILE, y * TILE);
    }
    g.stroke();
    // 置けない場所（スタートとゴールのまわり）
    g.fillStyle = 'rgba(230,60,60,0.2)';
    for (let y = 0; y < Rr; y++) for (let x = 0; x < C; x++) if (inZone(this.stage, x, y)) g.fillRect(x * TILE, y * TILE, TILE, TILE);
    if (!type || this.place.sent || s.placed[this.me.id]) return;
    const pl = { type, x: this.place.x, y: this.place.y, rot: this.place.rot, uid: 999 };
    const ok = this.canPlaceNow();
    g.save();
    g.globalAlpha = 0.8 + Math.sin(this.t * 0.15) * 0.15;
    drawPart(g, pl, this.t, {});
    g.restore();
    g.fillStyle = ok ? 'rgba(90,230,140,0.28)' : 'rgba(240,70,60,0.35)';
    g.strokeStyle = ok ? '#5ae68c' : '#f0463c';
    g.lineWidth = 1;
    for (const [x, y] of partCells(pl)) {
      g.fillRect(x * TILE, y * TILE, TILE, TILE);
      g.strokeRect(x * TILE + 0.5, y * TILE + 0.5, TILE - 1, TILE - 1);
    }
    const def = PART_BY_ID[type];
    if (def.bomb) {
      g.strokeStyle = 'rgba(240,70,60,0.8)';
      g.setLineDash([3, 2]);
      g.beginPath();
      g.arc(pl.x * TILE + 8, pl.y * TILE + 8, def.bomb * TILE + 8, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
    }
  }
}

export { PTS };
