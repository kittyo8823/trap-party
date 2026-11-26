// ゲーム本体：場面（ロビー・パーツ選び・設置・レース・得点・優勝）ごとの動きと描画
import { TILE, COLS, ROWS, VIEW_W, VIEW_H, P, newBody, step } from './physics.js';
import { drawCreature, poseOf, BY_SPECIES } from './creatures.js';
import { drawBackground, drawTerrain, drawFlag, drawStartPad, drawName, setScale, blob, hash } from './draw.js';
import { drawPart, drawArrow, PART_BY_ID, partCells } from './parts.js';
import { LOBBY, STAGE_BY_ID, loadStage } from './stages.js';
import { World, canPlace, inZone } from './world.js';
import { TIME, PTS } from './room.js';
import * as UI from './ui.js';

const lobbyStage = loadStage(LOBBY);

export class Game {
  constructor(canvas, input, room) {
    this.cv = canvas;
    this.g = canvas.getContext('2d');
    this.input = input;
    this.room = room;
    this.me = room.me;
    this.state = null;
    this.others = new Map(); // id -> 見えている姿
    this.t = 0;
    this.seq = -1;
    this.stage = lobbyStage;
    this.world = new World(lobbyStage, []);
    this.p = this.spawn();
    this.fx = { springs: {}, puffs: [] };
    this.place = { x: 14, y: 6, rot: 0, sent: false };
    this.lastSend = 0;
    room.onState = (s) => this.setState(s);
    room.onPos = (m) => this.gotPos(m);
    room.onEvt = (m) => this.gotEvt(m);
    room.onError = (e) => UI.toast(e === 'spot' ? 'そこには置けません' : e === 'full' ? '満員です' : '操作できませんでした');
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
  toGame(cx, cy) {
    const v = this.view;
    return { x: (cx - v.ox) / v.s, y: (cy - v.oy) / v.s };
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
    if (phase === 'place') this.place = { x: this.stage.start.x + 6, y: Math.max(1, this.stage.start.y - 4), rot: 0, sent: false };
    if (phase === 'race') {
      this.p = this.spawn();
      this.raceStart = performance.now() + TIME.countdown;
      this.reported = false;
      this.rt = 0;
      this.world.coinTaken = new Set();
      this.others.clear();
    }
    if (phase === 'score') UI.sfx('score');
  }

  spawn() {
    const st = this.stage.start;
    // 4人が重ならないように少しずらす
    const i = this.state ? Math.max(0, this.state.players.findIndex((p) => p.id === this.me.id)) : 0;
    return Object.assign(newBody(st.x * TILE + 3 + (i - 1.5) * 3, st.y * TILE + TILE - P.h), { dead: false, dancing: false, deadT: 0, punchT: 0, punchCd: 0, stun: 0, fuel: 0, coin: false, land: 0, emote: 0, by: null });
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
    const ph = s.phase;
    const late = (s.players.find((p) => p.id === this.me.id) || {}).late;
    if (ph === 'race' && !late) {
      const n = Math.ceil((this.raceStart - now) / 1000);
      if (n !== this.lastCount && n >= 0 && n <= 3) {
        this.lastCount = n;
        UI.sfx(n === 0 ? 'go' : 'count');
      }
    }
    if (late) {
      /* 次のラウンドから */
    } else if (ph === 'lobby') {
      this.simPlayer(inp, 0);
      this.lobbyVote();
    } else if (ph === 'race') {
      if (now >= this.raceStart) {
        this.rt++;
        this.simPlayer(inp, this.rt);
      }
    }
    // 位置を送る（ロビーとレース中）
    if ((ph === 'lobby' || ph === 'race') && this.t - this.lastSend >= 4) {
      this.lastSend = this.t;
      const p = this.p;
      this.room.sendPos({ s: s.seq, x: +p.x.toFixed(1), y: +p.y.toFixed(1), vx: +p.vx.toFixed(2), vy: +p.vy.toFixed(2), f: p.face, c: p.crouch ? 1 : 0, d: p.dead ? 1 : 0, n: p.dancing ? 1 : 0, g: p.onGround ? 1 : 0, w: p.onWall, u: p.punchT > 0 ? 1 : 0, j: p.fuel > 0 ? 1 : 0, e: p.emote > 0 ? 1 : 0 });
    }
    // ほかの人の表示位置をなめらかに
    for (const o of this.others.values()) {
      const k = 0.35;
      o.x += (o.tx + o.vx * 2 - o.x) * k;
      o.y += (o.ty + o.vy * 2 - o.y) * k;
      if (o.land > 0) o.land++;
    }
  }

  simPlayer(inp, rt) {
    const p = this.p;
    const s = this.state;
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
    const wasGround = p.onGround;
    step(p, use, this.world);
    if (p.onGround && !wasGround) {
      p.land = 1;
      this.puff(p.x + p.w / 2, p.y + p.h, 3);
    }
    if (p.land > 0 && ++p.land > 10) p.land = 0;
    if (p.jumped || p.wallJumped) {
      this.puff(p.x + p.w / 2, p.y + p.h, 2);
      p.jumped = p.wallJumped = false;
    }
    // ベルトコンベア・バネ
    this.world.surfaces(p, this.fx);
    if (p.convey) {
      const nx = p.x + p.convey;
      if (!this.world.solidAt(Math.floor((p.convey > 0 ? nx + p.w : nx) / TILE), Math.floor((p.y + p.h / 2) / TILE))) p.x = nx;
    }
    // ジェットパック
    if (p.fuel > 0) {
      p.fuel--;
      if (inp.jump && !p.onGround) {
        p.vy = Math.max(p.vy - 0.7, -3.4);
        if (this.t % 3 === 0) this.puff(p.x + p.w / 2 - p.face * 4, p.y + p.h, 1);
      }
    }
    // パンチ
    if (p.punchT > 0) p.punchT--;
    if (p.punchCd > 0) p.punchCd--;
    if (inp.punchPressed && s.settings.punch && p.punchCd <= 0) {
      p.punchT = 14;
      p.punchCd = 32;
      const hb = { x: p.face > 0 ? p.x + p.w - 2 : p.x - 12, y: p.y - 2, w: 14, h: p.h + 4 };
      for (const [id, o] of this.others) {
        if (o.dead || o.dance || o.seq !== s.seq) continue;
        if (hb.x < o.x + P.w && hb.x + hb.w > o.x && hb.y < o.y + P.h && hb.y + hb.h > o.y) {
          this.room.sendEvt({ type: 'hit', to: id, dir: p.face });
          this.puff(o.x + P.w / 2, o.y + P.h / 2, 4);
        }
      }
    }
    // ワナ・アイテム・ゴール
    const hz = this.world.hazard(p, rt);
    if (hz) return this.die(hz.by);
    for (const it of this.world.items(p)) {
      if (it.item === 'coin' && !p.coin) {
        p.coin = true;
        this.world.coinTaken.add(it.pl.uid);
        this.room.sendEvt({ type: 'coin', uid: it.pl.uid });
        UI.sfx('coin');
      } else if (it.item === 'jetpack' && p.fuel < 60) {
        p.fuel = 170;
        UI.sfx('jet');
      }
    }
    if (s.phase === 'race' && this.world.atGoal(p)) {
      p.dancing = true;
      UI.sfx('goal');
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
    this.puff(p.x + p.w / 2, p.y + p.h / 2, 6);
    if (this.state.phase === 'race' && !this.reported) {
      this.reported = true;
      this.room.send({ type: 'report', goal: false, by });
    }
  }

  lobbyVote() {
    const p = this.p;
    let v = null;
    for (const d of this.stage.doors) {
      const r = { x: d.x * TILE - 6, y: (d.y - 1) * TILE, w: TILE + 12, h: TILE * 2 };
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

  puff(x, y, n) {
    for (let i = 0; i < n; i++) this.fx.puffs.push({ x: x + (Math.random() - 0.5) * 6, y, vx: (Math.random() - 0.5) * 0.8, vy: -Math.random() * 0.6, t: 0, life: 18 + Math.random() * 10, r: 1.5 + Math.random() * 1.5 });
  }

  // ---- 通信 ----
  gotPos(m) {
    let o = this.others.get(m.id);
    if (!o) {
      o = { x: m.x, y: m.y, tx: m.x, ty: m.y, vx: 0, vy: 0, t: 0, land: 0 };
      this.others.set(m.id, o);
    }
    if (!o.g && m.g) o.land = 1;
    Object.assign(o, { tx: m.x, ty: m.y, vx: m.vx, vy: m.vy, face: m.f, crouch: m.c, dead: m.d, dance: m.n, g: m.g, wall: m.w, punch: m.u, jet: m.j, emote: m.e, seq: m.s, seen: performance.now() });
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
  }

  // ---- 設置の操作（画面をなぞってパーツを動かす） ----
  bindPlaceTouch() {
    const move = (e) => {
      if (!this.state || this.state.phase !== 'place' || this.place.sent) return;
      const q = this.toGame(e.clientX, e.clientY);
      // 指の少し上に出す（指で隠れないように）
      const def = PART_BY_ID[this.state.holding[this.me.id]];
      if (!def) return;
      const cells = partCells({ type: def.id, x: 0, y: 0, rot: this.place.rot });
      const w = Math.max(...cells.map((c) => c[0])) + 1;
      const h = Math.max(...cells.map((c) => c[1])) + 1;
      this.place.x = Math.max(0, Math.min(COLS - w, Math.round(q.x / TILE - w / 2)));
      this.place.y = Math.max(0, Math.min(ROWS - h, Math.round((q.y - (e.pointerType === 'touch' ? 26 : 0)) / TILE - h / 2)));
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
    this.place.x = Math.min(this.place.x, COLS - w);
    this.place.y = Math.min(this.place.y, ROWS - h);
  }
  canPlaceNow() {
    const s = this.state;
    const type = s.holding[this.me.id];
    return type && canPlace(this.stage, s.parts, type, this.place.x, this.place.y, this.place.rot);
  }
  confirmPlace() {
    if (!this.canPlaceNow()) return UI.toast('そこには置けません');
    this.place.sent = true;
    this.room.send({ type: 'place', x: this.place.x, y: this.place.y, rot: this.place.rot });
  }

  // ---- 描画 ----
  render(now) {
    const g = this.g;
    const v = this.view;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#e9e5dc';
    g.fillRect(0, 0, this.cv.width, this.cv.height);
    g.setTransform(v.s * v.dpr, 0, 0, v.s * v.dpr, v.ox * v.dpr, v.oy * v.dpr);
    g.save();
    g.beginPath();
    g.rect(0, 0, VIEW_W, VIEW_H);
    g.clip();
    const s = this.state;
    const stage = this.stage;
    drawBackground(g, stage.def.theme);
    drawTerrain(g, stage);
    if (s && s.phase === 'lobby') this.drawDoors(g);
    if (stage !== lobbyStage) {
      drawStartPad(g, stage.start.x * TILE, stage.start.y * TILE);
      drawFlag(g, stage.goal.x * TILE, (stage.goal.y + 1) * TILE, this.t);
    }
    // パーツ
    const rt = s && s.phase === 'race' ? this.rt : this.t;
    for (const pl of this.world.parts) {
      if (PART_BY_ID[pl.type].item === 'coin' && this.world.coinTaken.has(pl.uid) && s.phase === 'race') continue;
      drawPart(g, pl, rt, { springT: this.fx.springs[pl.uid] });
    }
    if (s && s.phase === 'race') for (const a of this.world.arrows(this.rt)) drawArrow(g, a.x, a.y, a.dx, a.dy);
    if (s && s.phase === 'place') this.drawPlacing(g);
    // 煙
    for (const f of this.fx.puffs) {
      g.fillStyle = `rgba(255,255,255,${0.7 * (1 - f.t / f.life)})`;
      blob(g, f.x + f.vx * f.t, f.y + f.vy * f.t, f.r * (1 + f.t / f.life), f.r * (1 + f.t / f.life), f.t, 8, 0.1);
      g.fill();
    }
    // キャラ
    if (s && (s.phase === 'lobby' || s.phase === 'race' || s.phase === 'win')) this.drawPlayers(g, now);
    g.restore();
    // カウントダウン
    if (s && s.phase === 'race' && now < this.raceStart) {
      const n = Math.ceil((this.raceStart - now) / 1000);
      g.font = 'bold 54px "Zen Maru Gothic", sans-serif';
      g.textAlign = 'center';
      g.fillStyle = 'rgba(255,255,255,0.75)';
      g.fillText(String(n), VIEW_W / 2 + 2, VIEW_H / 2 + 18);
      g.fillStyle = 'rgba(90,80,90,0.85)';
      g.fillText(String(n), VIEW_W / 2, VIEW_H / 2 + 16);
    }
  }

  drawPlayers(g, now) {
    const s = this.state;
    const nameOf = (id) => (s.players.find((p) => p.id === id) || {}).name || '';
    const spOf = (id) => (s.players.find((p) => p.id === id) || {}).species || 'cat';
    for (const [id, o] of this.others) {
      if (!s.players.some((p) => p.id === id)) continue;
      if (o.seq !== s.seq || now - o.seen > 5000) continue;
      const pose = o.dead ? 'dead' : o.dance ? 'dance' : o.punch ? 'punch' : o.crouch ? 'crouch' : !o.g ? (o.wall ? 'wall' : o.vy < 0 ? 'jump' : 'fall') : Math.abs(o.vx) > 0.3 ? 'run' : o.emote ? 'dance' : 'idle';
      this.drawOne(g, spOf(id), o.x, o.y, { pose, t: this.t, face: o.face || 1, land: o.land }, nameOf(id), false, o.jet);
    }
    if ((s.players.find((q) => q.id === this.me.id) || {}).late) return;
    const p = this.p;
    const pose = p.emote > 0 && !p.dead ? 'dance' : poseOf(p);
    this.drawOne(g, spOf(this.me.id), p.x, p.y, { pose, t: this.t, face: p.face, land: p.land }, nameOf(this.me.id), true, p.fuel > 0);
  }
  drawOne(g, sp, x, y, st, name, me, jet) {
    const cx = x + P.w / 2;
    const fy = y + (st.pose === 'crouch' ? P.crouchH : P.h);
    if (jet) {
      g.fillStyle = '#b4bccb';
      blob(g, cx - st.face * 6, fy - 9, 2.4, 4, 3, 8, 0.05);
      g.fill();
    }
    drawCreature(g, sp, cx, fy, st);
    if (st.pose !== 'dead') drawName(g, name, cx, fy - 24, me);
  }

  drawDoors(g) {
    const s = this.state;
    for (const d of this.stage.doors) {
      const x = d.x * TILE;
      const y = (d.y + 1) * TILE;
      g.fillStyle = 'rgba(160,140,120,0.35)';
      blob(g, x + 8, y - 15, 11, 17, d.x, 14, 0.04);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.55)';
      blob(g, x + 8, y - 14, 8, 14, d.x + 1, 14, 0.04);
      g.fill();
      g.font = '7px "Zen Maru Gothic", sans-serif';
      g.textAlign = 'center';
      g.fillStyle = 'rgba(70,64,72,0.85)';
      g.fillText(d.stage.name, x + 8, y - 36);
      g.fillStyle = 'rgba(200,150,120,0.9)';
      g.fillText('★'.repeat(d.stage.level) + '☆'.repeat(Math.max(0, 5 - d.stage.level)), x + 8, y - 44);
      // 入っている人の数
      const n = s.players.filter((p) => s.votes[p.id] === d.stage.id).length;
      if (n) {
        g.fillStyle = 'rgba(120,160,120,0.9)';
        g.fillText(`${n}人`, x + 8, y - 18);
      }
    }
  }

  drawPlacing(g) {
    const s = this.state;
    const type = s.holding[this.me.id];
    // マス目
    g.strokeStyle = 'rgba(90,90,100,0.12)';
    g.lineWidth = 0.5;
    g.beginPath();
    for (let x = 0; x <= COLS; x++) {
      g.moveTo(x * TILE, 0);
      g.lineTo(x * TILE, VIEW_H);
    }
    for (let y = 0; y <= ROWS; y++) {
      g.moveTo(0, y * TILE);
      g.lineTo(VIEW_W, y * TILE);
    }
    g.stroke();
    // 置けない場所（スタートとゴールのまわり）
    g.fillStyle = 'rgba(201,123,116,0.14)';
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (inZone(this.stage, x, y)) g.fillRect(x * TILE, y * TILE, TILE, TILE);
    if (!type || this.place.sent || s.placed[this.me.id]) return;
    const pl = { type, x: this.place.x, y: this.place.y, rot: this.place.rot, uid: 999 };
    const ok = this.canPlaceNow();
    g.save();
    g.globalAlpha = 0.75 + Math.sin(this.t * 0.15) * 0.15;
    drawPart(g, pl, this.t);
    g.restore();
    g.fillStyle = ok ? 'rgba(140,190,140,0.22)' : 'rgba(210,110,100,0.3)';
    for (const [x, y] of partCells(pl)) g.fillRect(x * TILE, y * TILE, TILE, TILE);
    if (PART_BY_ID[type].bomb) {
      g.strokeStyle = 'rgba(210,110,100,0.6)';
      g.lineWidth = 1;
      g.beginPath();
      g.arc(pl.x * TILE + 8, pl.y * TILE + 8, PART_BY_ID[type].bomb * TILE + 8, 0, Math.PI * 2);
      g.stroke();
    }
  }
}

export { PTS };
