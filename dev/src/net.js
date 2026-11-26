// 通信：公開の MQTT 中継サーバー経由
//  state：部屋の状態（ホストが配る・保存される）
//  act  ：参加者 → ホストへの操作
//  pos  ：各自の位置（1秒に15回くらい、全員へ）
//  evt  ：パンチ・コインなどの出来事（全員へ）
/* global mqtt */
import * as R from './room.js';

const DEFAULT_BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const PREFIX = 'trapparty/v1/';

export function brokers() {
  const q = new URLSearchParams(location.search).get('broker');
  return q ? [q] : DEFAULT_BROKERS;
}

export async function connect(urls = brokers()) {
  let lastErr;
  for (const url of urls) {
    try {
      return await new Promise((resolve, reject) => {
        const c = mqtt.connect(url, { reconnectPeriod: 2000, connectTimeout: 7000, clean: true, keepalive: 30 });
        const t = setTimeout(() => {
          c.end(true);
          reject(new Error('timeout'));
        }, 8000);
        c.once('connect', () => {
          clearTimeout(t);
          resolve(c);
        });
        c.once('error', (e) => {
          clearTimeout(t);
          c.end(true);
          reject(e);
        });
      });
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('connect failed');
}

const topics = (code) => ({
  state: `${PREFIX}${code}/state`,
  act: `${PREFIX}${code}/act`,
  pos: `${PREFIX}${code}/pos`,
  evt: `${PREFIX}${code}/evt`,
  err: (pid) => `${PREFIX}${code}/err/${pid}`,
});
const parse = (b) => {
  try {
    return JSON.parse(b.toString());
  } catch {
    return null;
  }
};
function waitRetained(client, topic, ms) {
  return new Promise((resolve) => {
    const on = (t, p) => {
      if (t !== topic) return;
      done(p.length ? parse(p) : null);
    };
    const done = (v) => {
      clearTimeout(timer);
      client.removeListener('message', on);
      client.unsubscribe(topic);
      resolve(v);
    };
    const timer = setTimeout(() => done(null), ms);
    client.on('message', on);
    client.subscribe(topic, { qos: 1 });
  });
}

class Room {
  constructor(client, code, me) {
    this.client = client;
    this.code = code;
    this.me = me;
    this.t = topics(code);
    this.state = null;
    this.onState = () => {};
    this.onPos = () => {};
    this.onEvt = () => {};
    this.onClosed = () => {};
    client.on('message', (topic, payload) => {
      if (this.closed) return;
      if (topic === this.t.pos) {
        const m = parse(payload);
        if (m && m.id !== me.id) {
          if (this.seen) this.seen[m.id] = Date.now();
          this.onPos(m);
        }
      } else if (topic === this.t.evt) {
        const m = parse(payload);
        if (m) this.onEvt(m);
      } else this.message(topic, payload);
    });
    client.subscribe([this.t.pos, this.t.evt], { qos: 0 });
  }
  message() {}
  sendPos(m) {
    this.client.publish(this.t.pos, JSON.stringify({ ...m, id: this.me.id }), { qos: 0 });
  }
  sendEvt(m) {
    const msg = { ...m, from: this.me.id };
    this.client.publish(this.t.evt, JSON.stringify(msg), { qos: 1 });
  }
}

export class HostRoom extends Room {
  constructor(client, room, me) {
    super(client, room.code, me);
    this.room = room;
    this.isHost = true;
    this.seen = {};
    client.subscribe(this.t.act, { qos: 1 });
    client.on('connect', () => this.publish());
    this.timer = setInterval(() => {
      let ch = R.tick(this.room);
      // 25秒なにも届かない人は抜けたことにする
      const now = Date.now();
      for (const p of [...this.room.players]) {
        if (p.id === me.id) continue;
        if (!this.seen[p.id]) this.seen[p.id] = now;
        if (now - this.seen[p.id] > 25000) {
          R.removePlayer(this.room, p.id);
          delete this.seen[p.id];
          R.recheck(this.room);
          ch = true;
        }
      }
      if (ch) this.publish();
    }, 250);
    this.keep = setInterval(() => this.publish(), 8000);
    this.publish();
  }
  static async create(client, me) {
    let code;
    for (let i = 0; i < 5; i++) {
      code = R.randomCode();
      if (!(await waitRetained(client, topics(code).state, 1000))) break;
    }
    return new HostRoom(client, R.newRoom(code, me), me);
  }
  message(topic, payload) {
    if (topic !== this.t.act) return;
    const a = parse(payload);
    if (a && typeof a.id === 'string') {
      this.seen[a.id] = Date.now();
      this.act(a);
    }
  }
  /** 操作を受け付ける（ホスト自身の操作もここを通す） */
  act(a) {
    const r = this.room;
    if (a.type === 'join') {
      const res = R.addPlayer(r, a.id, R.cleanName(a.name), a.species);
      if (!res.ok) this.client.publish(this.t.err(a.id), JSON.stringify({ error: res.err }), { qos: 1 });
    } else if (a.type === 'leave') R.removePlayer(r, a.id);
    else if (a.type === 'species') R.setSpecies(r, a.id, a.species);
    else if (a.type === 'vote') R.vote(r, a.id, a.stage);
    else if (a.type === 'pick') R.pick(r, a.id, a.slot);
    else if (a.type === 'place') {
      const res = R.place(r, a.id, a.x, a.y, a.rot);
      if (!res.ok) this.client.publish(this.t.err(a.id), JSON.stringify({ error: res.err || 'place' }), { qos: 1 });
    } else if (a.type === 'skip') R.skipPlace(r, a.id);
    else if (a.type === 'report') R.report(r, a.id, a);
    else if (a.type === 'settings' && a.id === r.hostId) R.setSettings(r, a);
    else return;
    this.publish();
  }
  send(a) {
    this.act({ ...a, id: this.me.id });
  }
  publish() {
    if (this.closed) return;
    const s = JSON.parse(JSON.stringify(this.room));
    this.client.publish(this.t.state, JSON.stringify(s), { qos: 1, retain: true });
    this.state = s;
    this.onState(s);
  }
  close() {
    this.closed = true;
    clearInterval(this.timer);
    clearInterval(this.keep);
    this.client.publish(this.t.state, '', { qos: 1, retain: true });
    setTimeout(() => this.client.end(), 300);
  }
}

export class GuestRoom extends Room {
  constructor(client, code, me) {
    super(client, code, me);
    this.isHost = false;
  }
  static async join(client, code, me) {
    const st = await waitRetained(client, topics(code).state, 6000);
    if (!st) throw new Error('notfound');
    const room = new GuestRoom(client, code, me);
    client.subscribe([room.t.state, room.t.err(me.id)], { qos: 1 });
    room.send({ type: 'join', name: me.name, species: me.species });
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('timeout')), 8000);
      room.onError = (e) => {
        if (e === 'full') {
          clearTimeout(t);
          reject(new Error('full'));
        }
      };
      room.onState = (s) => {
        if (s.players.some((p) => p.id === me.id)) {
          clearTimeout(t);
          resolve();
        }
      };
    });
    room.ping = setInterval(() => room.send({ type: 'ping' }), 10000);
    return room;
  }
  message(topic, payload) {
    if (topic === this.t.state) {
      if (!payload.length) return this.onClosed();
      const s = parse(payload);
      if (s) {
        this.state = s;
        this.onState(s);
      }
    } else if (topic === this.t.err(this.me.id)) {
      const m = parse(payload);
      if (m && this.onError) this.onError(m.error);
    }
  }
  send(a) {
    this.client.publish(this.t.act, JSON.stringify({ ...a, id: this.me.id }), { qos: 1 });
  }
  leave(silent) {
    this.closed = true;
    clearInterval(this.ping);
    if (!silent) this.send({ type: 'leave' });
    setTimeout(() => this.client.end(), 300);
  }
}
