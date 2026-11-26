// 部屋の進行（ホストの端末だけが持つ）。画面・通信とは独立。
import { PARTS, PART_BY_ID } from './parts.js';
import { STAGE_BY_ID, STAGES, loadStage } from './stages.js';
import { canPlace, explode } from './world.js';

export const MAX_PLAYERS = 4;
export const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const PTS = { goal: 10, first: 4, solo: 6, trap: 3, coin: 4 };
export const TIME = { countdown: 3000, race: 90000, score: 6500, win: 9000, place: 45000, pick: 25000 };

export function randomCode(rnd = Math.random) {
  let s = '';
  for (let i = 0; i < 6; i++) s += CODE_CHARS[Math.floor(rnd() * CODE_CHARS.length)];
  return s;
}
export function normalizeCode(s) {
  return String(s || '')
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}
export function cleanName(s, max = 8) {
  return [...String(s || '').replace(/[\u0000-\u001f\u007f]/g, '').trim()].slice(0, max).join('');
}

export function newRoom(code, host) {
  return {
    v: 1,
    code,
    hostId: host.id,
    phase: 'lobby', // lobby | pick | place | race | score | win
    seq: 0, // 場面が変わるたびに増える
    players: [{ id: host.id, name: host.name, species: host.species, score: 0 }],
    settings: { punch: true, target: 60 },
    votes: {}, // pid -> stageId（ロビーで入口に入っている）
    stageId: null,
    round: 0,
    parts: [], // 置かれたパーツ { uid, type, x, y, rot, owner }
    uid: 1,
    box: [], // パーツ選び { slot, type, by }
    holding: {}, // pid -> type（選んだパーツ）
    placed: {}, // pid -> true（置き終わった）
    results: {}, // pid -> { goal, order, coin, died, by }
    last: null, // 直前のラウンドの得点 { pid: { goal, first, solo, trap, coin } , verdict }
    at: Date.now(), // 今の場面が始まった時刻
    winner: null,
  };
}

function setPhase(r, phase, now = Date.now()) {
  r.phase = phase;
  r.seq++;
  r.at = now;
}

export function addPlayer(r, id, name, species) {
  const p = r.players.find((x) => x.id === id);
  if (p) {
    p.name = name || p.name;
    p.species = species || p.species;
    return { ok: true };
  }
  if (r.players.length >= MAX_PLAYERS) return { ok: false, err: 'full' };
  // 途中から入った人は、次のラウンドから
  r.players.push({ id, name, species, score: 0, late: r.phase !== 'lobby' });
  return { ok: true };
}
export function removePlayer(r, id) {
  if (id === r.hostId) return;
  r.players = r.players.filter((p) => p.id !== id);
  delete r.votes[id];
  delete r.holding[id];
  delete r.placed[id];
  delete r.results[id];
}
export function setSpecies(r, id, species) {
  const p = r.players.find((x) => x.id === id);
  if (p && species) p.species = species;
}
const active = (r) => r.players.filter((p) => !p.late);

// ---- ロビー：みんなが入口に入ったらステージ決定 ----
export function vote(r, pid, stageId, rnd = Math.random) {
  if (r.phase !== 'lobby') return;
  if (stageId && STAGE_BY_ID[stageId]) r.votes[pid] = stageId;
  else delete r.votes[pid];
  const ps = r.players;
  if (ps.length && ps.every((p) => r.votes[p.id])) {
    // 多い票のステージ（同じならランダム）
    const cnt = {};
    for (const p of ps) cnt[r.votes[p.id]] = (cnt[r.votes[p.id]] || 0) + 1;
    const max = Math.max(...Object.values(cnt));
    const top = Object.keys(cnt).filter((k) => cnt[k] === max);
    startMatch(r, top[Math.floor(rnd() * top.length)], rnd);
  }
}

function startMatch(r, stageId, rnd) {
  r.stageId = stageId;
  r.round = 0;
  r.parts = [];
  r.uid = 1;
  r.winner = null;
  r.last = null;
  for (const p of r.players) {
    p.score = 0;
    p.late = false;
  }
  r.votes = {};
  nextRound(r, rnd);
}

// パーツの出やすさ（足場が多め）
const WEIGHT = { 足場: 5, ワナ: 4, アイテム: 1.4, 道具: 1 };
function randomPart(rnd) {
  const total = PARTS.reduce((a, p) => a + WEIGHT[p.cat], 0);
  let x = rnd() * total;
  for (const p of PARTS) {
    x -= WEIGHT[p.cat];
    if (x <= 0) return p.id;
  }
  return PARTS[0].id;
}

function nextRound(r, rnd = Math.random) {
  r.round++;
  for (const p of r.players) p.late = false;
  r.holding = {};
  r.placed = {};
  r.results = {};
  const n = active(r).length + 2;
  r.box = Array.from({ length: n }, (_, i) => ({ slot: i, type: randomPart(rnd), by: null }));
  setPhase(r, 'pick');
}

// ---- パーツ選び：早いもの勝ち ----
export function pick(r, pid, slot) {
  if (r.phase !== 'pick' || r.holding[pid]) return { ok: false };
  const b = r.box.find((x) => x.slot === slot);
  if (!b || b.by) return { ok: false, err: 'taken' };
  b.by = pid;
  r.holding[pid] = b.type;
  if (active(r).every((p) => r.holding[p.id])) setPhase(r, 'place');
  return { ok: true };
}

// ---- 設置 ----
export function place(r, pid, x, y, rot) {
  if (r.phase !== 'place' || r.placed[pid]) return { ok: false };
  const type = r.holding[pid];
  if (!type) return { ok: false };
  const stage = loadStage(STAGE_BY_ID[r.stageId]);
  if (!canPlace(stage, r.parts, type, x, y, rot)) return { ok: false, err: 'spot' };
  const def = PART_BY_ID[type];
  if (def.bomb) r.parts = explode(r.parts, x, y, def.bomb);
  else r.parts.push({ uid: r.uid++, type, x, y, rot: def.noRot ? 0 : ((rot % 4) + 4) % 4, owner: pid });
  r.placed[pid] = true;
  maybeRace(r);
  return { ok: true };
}
/** 置かずにパス（時間切れ・置ける場所がないとき） */
export function skipPlace(r, pid) {
  if (r.phase !== 'place') return;
  r.placed[pid] = true;
  maybeRace(r);
}
function maybeRace(r) {
  if (active(r).every((p) => r.placed[p.id])) setPhase(r, 'race');
}

// ---- レースの結果（各自が自分の結果を送る） ----
export function report(r, pid, res) {
  if (r.phase !== 'race' || r.results[pid]) return;
  if (!active(r).some((p) => p.id === pid)) return;
  const order = Object.values(r.results).filter((x) => x.goal).length;
  r.results[pid] = { goal: !!res.goal, order: res.goal ? order : -1, coin: !!res.coin && !!res.goal, died: !res.goal, by: res.by || null };
  if (active(r).every((p) => r.results[p.id])) finishRace(r);
}

function finishRace(r, now = Date.now()) {
  const ps = active(r);
  const goals = ps.filter((p) => r.results[p.id] && r.results[p.id].goal);
  const pts = {};
  for (const p of r.players) pts[p.id] = { goal: 0, first: 0, solo: 0, trap: 0, coin: 0 };
  let verdict = 'ok';
  if (ps.length >= 2 && goals.length === ps.length) verdict = 'easy';
  else if (goals.length === 0) verdict = 'hard';
  if (verdict === 'ok') {
    for (const p of goals) {
      const res = r.results[p.id];
      pts[p.id].goal = PTS.goal;
      if (res.order === 0 && goals.length > 1) pts[p.id].first = PTS.first;
      if (goals.length === 1 && ps.length >= 2) pts[p.id].solo = PTS.solo;
      if (res.coin) pts[p.id].coin = PTS.coin;
    }
    // ワナで他の人をやっつけたら（自分のワナで自分がやられたのは数えない）
    for (const p of ps) {
      const res = r.results[p.id];
      if (res && res.died && res.by && res.by !== p.id && pts[res.by]) pts[res.by].trap += PTS.trap;
    }
  }
  for (const p of r.players) {
    const s = pts[p.id];
    p.score += s.goal + s.first + s.solo + s.trap + s.coin;
  }
  r.last = { pts, verdict };
  setPhase(r, 'score', now);
}

/** 時間で進む処理（ホストが定期的に呼ぶ） */
export function tick(r, now = Date.now(), rnd = Math.random) {
  const dt = now - r.at;
  if (r.phase === 'pick' && dt > TIME.pick) {
    // 選ばなかった人には、残りから自動で
    for (const p of active(r)) {
      if (r.holding[p.id]) continue;
      const b = r.box.find((x) => !x.by);
      if (b) pick(r, p.id, b.slot);
      else r.holding[p.id] = 'box1';
    }
    if (r.phase === 'pick') setPhase(r, 'place', now);
    return true;
  }
  if (r.phase === 'place' && dt > TIME.place) {
    for (const p of active(r)) if (!r.placed[p.id]) r.placed[p.id] = true;
    maybeRace(r);
    return true;
  }
  if (r.phase === 'race' && dt > TIME.countdown + TIME.race) {
    for (const p of active(r)) if (!r.results[p.id]) r.results[p.id] = { goal: false, order: -1, died: true, by: null };
    finishRace(r, now);
    return true;
  }
  if (r.phase === 'score' && dt > TIME.score) {
    const best = [...r.players].sort((a, b) => b.score - a.score)[0];
    if (best && best.score >= r.settings.target) {
      r.winner = best.id;
      setPhase(r, 'win', now);
    } else nextRound(r, rnd);
    return true;
  }
  if (r.phase === 'win' && dt > TIME.win) {
    r.votes = {};
    r.parts = [];
    setPhase(r, 'lobby', now);
    return true;
  }
  return false;
}

export function setSettings(r, patch) {
  if (r.phase !== 'lobby') return;
  if (typeof patch.punch === 'boolean') r.settings.punch = patch.punch;
  if ([30, 60, 100].includes(patch.target)) r.settings.target = patch.target;
}

/** 全員に配る状態（ホストだけが持つものは無いので、そのまま） */
export const publicState = (r) => r;
export { STAGES };

/** 人が抜けたあと、待っていた条件がそろったか確かめる */
export function recheck(r) {
  const ps = active(r);
  if (!ps.length) return;
  if (r.phase === 'lobby' && ps.every((p) => r.votes[p.id])) vote(r, ps[0].id, r.votes[ps[0].id]);
  else if (r.phase === 'pick' && ps.every((p) => r.holding[p.id])) setPhase(r, 'place');
  else if (r.phase === 'place') maybeRace(r);
  else if (r.phase === 'race' && ps.every((p) => r.results[p.id])) finishRace(r);
}
