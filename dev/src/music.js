// BGM：その場で楽器の音を作って鳴らす（曲はすべてオリジナル）
//  楽器：FM のエレピ / 弦をはじく音（カープラス・ストロング）/ ベース / パッド / フルート風 / ブラス風 / ドラム
//  リバーブ（残響）をかけて、ピコピコした感じにならないようにする
//  lobby：ロビー（アコースティックでのんびり）  build：パーツ選び・設置（ローファイ）  race：レース（速いロック）

// ---- 和音 ----
const PC = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const KIND = { maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10], m: [0, 3, 7], maj: [0, 4, 7], m6: [0, 3, 7, 9], sus4: [0, 5, 7, 10], m7b5: [0, 3, 6, 10], add9: [0, 4, 7, 14] };
function chord(name) {
  const [r, k] = name.split(':');
  const pc = PC[r];
  // 和音は 55〜70 あたりに収める
  const notes = KIND[k || 'maj'].map((iv) => {
    let n = 48 + ((pc + iv) % 12);
    while (n < 55) n += 12;
    while (n > 70) n -= 12;
    return n;
  });
  notes.sort((a, b) => a - b);
  const bass = 40 + ((pc - 4 + 12) % 12); // E2〜D#3（スマホでも聞こえる高さ）
  return { notes, bass, fifth: bass + 7 };
}
// "0:74:4 4:76:2" → [{ s:0, n:74, l:4 }, ...]
const mel = (str) =>
  str
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((x) => {
      const [s, n, l] = x.split(':').map(Number);
      return { s, n, l };
    });

// ---- 曲 ----
const SONGS = {
  lobby: {
    bpm: 92,
    swing: 0.16,
    sections: {
      A: {
        chords: ['D:maj7', 'B:m7', 'G:maj7', 'A:7', 'D:maj7', 'B:m7', 'E:m7', 'A:sus4|A:7'],
        mel: ['0:78:3 3:76:1 4:74:4 8:69:2 10:71:2 12:74:4', '0:73:6 6:74:2 8:76:4 12:78:4', '0:79:4 4:78:2 6:76:2 8:74:8', '0:73:2 2:74:2 4:76:4 8:79:4 12:76:4', '0:78:3 3:81:1 4:78:4 8:76:2 10:74:2 12:71:4', '0:74:6 6:73:2 8:71:4 12:69:4', '0:67:2 2:69:2 4:71:4 8:74:4 12:73:4', '0:69:12'],
      },
      B: {
        chords: ['G:maj7', 'F#:m7', 'E:m7', 'A:7', 'G:maj7', 'F#:m7', 'E:m7|A:7', 'D:maj7'],
        mel: ['0:71:2 2:74:2 4:78:6 10:76:2 12:74:4', '0:73:4 4:69:4 8:73:2 10:76:6', '0:74:4 4:71:2 6:74:2 8:79:8', '0:78:2 2:76:2 4:73:4 8:69:8', '0:83:4 4:81:2 6:79:2 8:78:4 12:76:4', '0:73:6 6:76:2 8:81:8', '0:79:4 4:78:4 8:76:4 12:73:4', '0:74:12'],
      },
    },
    form: ['A', 'A', 'B', 'A'],
    style: 'acoustic',
  },
  build: {
    bpm: 80,
    swing: 0.2,
    sections: {
      A: {
        chords: ['F:maj7', 'E:m7|A:7', 'D:m7', 'C:m7|F:7', 'Bb:maj7', 'Bb:m6', 'A:m7|D:7', 'G:m7|C:7'],
        mel: ['4:76:4 8:77:2 10:79:6', '0:76:8 12:74:4', '0:77:4 4:76:2 6:74:2 8:72:8', '4:75:4 8:74:4 12:72:4', '0:74:12', '4:73:4 8:74:4 12:77:4', '0:79:8 8:78:4 12:74:4', '0:77:4 4:76:12'],
      },
      B: {
        chords: ['D:m7', 'G:7', 'C:maj7', 'A:m7', 'D:m7', 'G:7', 'E:m7|A:7', 'D:m7|G:7'],
        mel: ['0:74:4 4:77:4 8:81:8', '0:79:6 6:77:2 8:74:8', '0:76:4 4:79:4 8:83:4 12:79:4', '0:76:12', '0:77:2 2:79:2 4:81:4 8:84:8', '0:83:4 4:79:4 8:77:8', '0:79:4 4:76:4 8:73:8', '0:74:4 4:77:4 8:79:8'],
      },
    },
    form: ['A', 'B'],
    style: 'lofi',
  },
  race: {
    bpm: 150,
    swing: 0,
    sections: {
      A: {
        chords: ['E:m', 'C:maj', 'G:maj', 'D:maj', 'E:m', 'C:maj', 'G:maj', 'D:maj'],
        mel: ['0:71:2 2:74:2 4:76:3 7:74:1 8:71:2 10:67:2 12:69:4', '0:72:3 3:71:1 4:69:2 6:67:2 8:64:4 12:67:4', '0:67:2 2:71:2 4:74:2 6:79:2 8:78:4 12:74:4', '0:78:2 2:76:2 4:74:2 6:73:2 8:74:8', '0:83:2 2:81:2 4:79:3 7:78:1 8:76:4 12:74:4', '0:76:4 4:79:4 8:84:4 12:83:4', '0:79:2 2:78:2 4:79:2 6:81:2 8:83:4 12:81:4', '0:78:12'],
      },
      B: {
        chords: ['A:m', 'E:m', 'C:maj', 'B:7', 'A:m', 'E:m', 'C:maj', 'B:7'],
        mel: ['0:76:6 6:72:2 8:69:4 12:72:4', '0:71:6 6:67:2 8:64:8', '0:72:2 2:74:2 4:76:2 6:79:2 8:84:4 12:83:4', '0:81:4 4:78:4 8:75:4 12:71:4', '0:76:6 6:72:2 8:69:4 12:72:4', '0:71:6 6:74:2 8:79:8', '0:84:2 2:83:2 4:81:2 6:79:2 8:76:4 12:79:4', '0:83:2 2:81:2 4:78:2 6:75:2 8:71:8'],
      },
    },
    form: ['A', 'A', 'B', 'A'],
    style: 'rock',
  },
};
// 小節ごとに展開しておく
for (const s of Object.values(SONGS)) {
  s.bars = [];
  for (const sec of s.form) {
    const S = s.sections[sec];
    S.chords.forEach((c, i) => s.bars.push({ sec, first: i === 0, chords: c.split('|').map(chord), mel: mel(S.mel[i] || '') }));
  }
}

// ---- 音の土台 ----
let ac = null;
let master = null;
let dry = null;
let wet = null;
let noiseBuf = null;
let song = null;
let want = null;
let bar = 0;
let step = 0;
let nextT = 0;
let on = true;
try {
  on = localStorage.getItem('tp-music') !== 'off';
} catch {
  /* 無視 */
}
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

function out(node, pan = 0, send = 0.2) {
  const p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
  if (p.pan) p.pan.value = pan;
  node.connect(p);
  p.connect(dry);
  if (send) {
    const s = ac.createGain();
    s.gain.value = send;
    p.connect(s);
    s.connect(wet);
  }
}
function env(g, t, a, peak, d, sus, end, rel) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.setTargetAtTime(peak * sus, t + a, d);
  g.gain.setTargetAtTime(0.0001, end, rel);
}

// エレピ（FM：サイン波をサイン波でゆらす）
function epiano(t, m, dur, vol, pan = 0) {
  const f = hz(m);
  const car = ac.createOscillator();
  const mod = ac.createOscillator();
  const mg = ac.createGain();
  const tine = ac.createOscillator();
  const tg = ac.createGain();
  const g = ac.createGain();
  car.frequency.value = f;
  mod.frequency.value = f;
  tine.frequency.value = f * 14;
  mg.gain.setValueAtTime(f * 2.2, t);
  mg.gain.setTargetAtTime(f * 0.25, t, 0.35);
  tg.gain.setValueAtTime(f * 0.5, t);
  tg.gain.setTargetAtTime(0, t, 0.04);
  mod.connect(mg).connect(car.frequency);
  tine.connect(tg).connect(car.frequency);
  car.connect(g);
  env(g, t, 0.006, vol, 0.6, 0.35, t + dur, 0.18);
  out(g, pan, 0.28);
  for (const o of [car, mod, tine]) {
    o.start(t);
    o.stop(t + dur + 1);
  }
}
// 弦をはじく音：ノイズを短い遅れで何度も重ねて、だんだん丸くなる音を作る（音ごとに作り置き）
const plucks = new Map();
function pluckBuf(m, bright) {
  const key = `${m}|${bright}`;
  if (plucks.has(key)) return plucks.get(key);
  const sr = ac.sampleRate;
  const len = Math.floor(sr * 1.8);
  const buf = ac.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  const N = Math.max(2, Math.round(sr / hz(m)));
  let prev = 0;
  for (let i = 0; i < N; i++) {
    // 最初のノイズを少し丸めて、やわらかい弦の音に
    const r = Math.random() * 2 - 1;
    prev = prev + (r - prev) * bright;
    d[i] = prev;
  }
  const damp = 0.4985;
  for (let i = N; i < len; i++) d[i] = (d[i - N] + d[i - N - 1 < 0 ? 0 : i - N - 1]) * damp;
  plucks.set(key, buf);
  return buf;
}
function pluck(t, m, dur, vol, pan = 0, bright = 0.5) {
  const s = ac.createBufferSource();
  s.buffer = pluckBuf(m, bright);
  const g = ac.createGain();
  const f = ac.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 3200;
  g.gain.setValueAtTime(vol, t);
  g.gain.setTargetAtTime(0.0001, t + dur, 0.08);
  s.connect(f).connect(g);
  out(g, pan, 0.18);
  s.start(t);
  s.stop(t + dur + 0.6);
}
function bass(t, m, dur, vol) {
  const f = hz(m);
  const o1 = ac.createOscillator();
  const o2 = ac.createOscillator();
  o1.type = 'triangle';
  o2.type = 'sine';
  o1.frequency.value = f;
  o2.frequency.value = f;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(1400, t);
  lp.frequency.setTargetAtTime(500, t, 0.08);
  const g = ac.createGain();
  o1.connect(lp);
  o2.connect(lp);
  lp.connect(g);
  env(g, t, 0.008, vol, 0.25, 0.55, t + dur, 0.06);
  out(g, 0, 0.03);
  for (const o of [o1, o2]) {
    o.start(t);
    o.stop(t + dur + 0.5);
  }
}
function pad(t, notes, dur, vol) {
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  const g = ac.createGain();
  lp.connect(g);
  env(g, t, 0.45, vol, 1, 1, t + dur, 0.4);
  out(g, 0, 0.45);
  for (const m of notes)
    for (const det of [-7, 7]) {
      const o = ac.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = hz(m);
      o.detune.value = det;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 2);
    }
}
// フルート風（息の音つき、少しビブラート）
function flute(t, m, dur, vol, pan = 0.1) {
  const f = hz(m);
  const o = ac.createOscillator();
  const o2 = ac.createOscillator();
  o2.type = 'triangle';
  o.frequency.value = f;
  o2.frequency.value = f * 2;
  const g2 = ac.createGain();
  g2.gain.value = 0.12;
  const lfo = ac.createOscillator();
  const lg = ac.createGain();
  lfo.frequency.value = 5.2;
  lg.gain.setValueAtTime(0, t);
  lg.gain.linearRampToValueAtTime(f * 0.006, t + 0.25);
  lfo.connect(lg).connect(o.frequency);
  const g = ac.createGain();
  o.connect(g);
  o2.connect(g2).connect(g);
  env(g, t, 0.05, vol, 0.4, 0.8, t + dur, 0.1);
  out(g, pan, 0.4);
  // 息
  const n = ac.createBufferSource();
  n.buffer = noiseBuf;
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = f * 2;
  bp.Q.value = 2;
  const ng = ac.createGain();
  ng.gain.setValueAtTime(vol * 0.5, t);
  ng.gain.setTargetAtTime(0.0001, t + 0.03, 0.04);
  n.connect(bp).connect(ng);
  out(ng, pan, 0.3);
  for (const x of [o, o2, lfo]) {
    x.start(t);
    x.stop(t + dur + 0.6);
  }
  n.start(t);
  n.stop(t + 0.2);
}
// ブラス風（のこぎり波を、音の出だしで明るくなるフィルターに通す）
function brass(t, m, dur, vol, pan = -0.1) {
  const f = hz(m);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 1.5;
  lp.frequency.setValueAtTime(500, t);
  lp.frequency.linearRampToValueAtTime(2600, t + 0.05);
  lp.frequency.setTargetAtTime(1300, t + 0.05, 0.15);
  const g = ac.createGain();
  lp.connect(g);
  env(g, t, 0.03, vol, 0.3, 0.7, t + dur, 0.07);
  out(g, pan, 0.22);
  for (const det of [-6, 5]) {
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    o.detune.value = det;
    o.connect(lp);
    o.start(t);
    o.stop(t + dur + 0.5);
  }
}
// ---- ドラム ----
function noiseHit(t, type, freq, q, vol, decay, pan = 0, send = 0.1) {
  const n = ac.createBufferSource();
  n.buffer = noiseBuf;
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.setTargetAtTime(0.0001, t + 0.002, decay);
  n.connect(f).connect(g);
  out(g, pan, send);
  n.start(t, Math.random() * 0.5);
  n.stop(t + decay * 6 + 0.05);
}
function drum(t, kind, v = 1) {
  if (kind === 'kick') {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.11);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.55 * v, t + 0.004);
    g.gain.setTargetAtTime(0.0001, t + 0.01, 0.07);
    o.connect(g);
    out(g, 0, 0.02);
    o.start(t);
    o.stop(t + 0.4);
    noiseHit(t, 'highpass', 3000, 0.7, 0.06 * v, 0.004, 0, 0);
  } else if (kind === 'snare') {
    noiseHit(t, 'bandpass', 1900, 0.7, 0.32 * v, 0.05, 0.05, 0.2);
    const o = ac.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(200, t);
    o.frequency.exponentialRampToValueAtTime(150, t + 0.05);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.2 * v, t);
    g.gain.setTargetAtTime(0.0001, t, 0.03);
    o.connect(g);
    out(g, 0.05, 0.1);
    o.start(t);
    o.stop(t + 0.2);
  } else if (kind === 'brush') noiseHit(t, 'bandpass', 3200, 0.5, 0.09 * v, 0.07, 0.1, 0.15);
  else if (kind === 'rim') {
    noiseHit(t, 'highpass', 2500, 1, 0.08 * v, 0.012, -0.1, 0.1);
    const o = ac.createOscillator();
    o.type = 'triangle';
    o.frequency.value = 820;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.1 * v, t);
    g.gain.setTargetAtTime(0.0001, t, 0.015);
    o.connect(g);
    out(g, -0.1, 0.1);
    o.start(t);
    o.stop(t + 0.1);
  } else if (kind === 'hat') noiseHit(t, 'highpass', 8000, 0.8, 0.07 * v, 0.014, 0.25, 0.03);
  else if (kind === 'ohat') noiseHit(t, 'highpass', 7500, 0.8, 0.06 * v, 0.09, 0.25, 0.08);
  else if (kind === 'shaker') noiseHit(t, 'bandpass', 6500, 1.2, 0.05 * v, 0.022, -0.3, 0.05);
  else if (kind === 'crash') noiseHit(t, 'highpass', 5000, 0.5, 0.12 * v, 0.45, -0.2, 0.3);
}

// ---- 1小節の演奏（16分音符ごと） ----
function playStep(S, B, k, t, sec) {
  const half = B.chords.length > 1 && k >= 8 ? 1 : 0;
  const c = B.chords[half];
  const st = S.style;
  const len = (n) => sec * n;
  if (st === 'acoustic') {
    // ブラシのドラム
    if (k === 0 || k === 10) drum(t, 'kick', 0.6);
    if (k === 4 || k === 12) drum(t, 'brush');
    if (k % 2 === 0) drum(t, 'shaker', k % 4 === 0 ? 1 : 0.7);
    // ベース
    if (k === 0) bass(t, c.bass, len(6), 0.32);
    if (k === 6) bass(t, c.fifth, len(2), 0.22);
    if (k === 8) bass(t, c.bass, len(5), 0.28);
    if (k === 14) bass(t, c.fifth - 12 < 40 ? c.fifth : c.fifth - 12, len(2), 0.2);
    // ギターの指弾き（アルペジオ）
    const pat = { 0: 0, 3: 1, 6: 2, 8: 3, 10: 1, 12: 2, 14: 3 };
    if (k in pat) {
      const n = c.notes[pat[k] % c.notes.length];
      pluck(t, k === 0 ? n - 12 : n, len(6), 0.32, -0.3, 0.45);
    }
    // B の部分はエレピで和音を足す
    if (B.sec === 'B' && (k === 0 || k === 8)) c.notes.forEach((n, i) => epiano(t + i * 0.01, n + 12, len(7), 0.035, 0.3));
  } else if (st === 'lofi') {
    if (k === 0 || k === 7 || k === 10) drum(t, 'kick', 0.7);
    if (k === 4 || k === 12) drum(t, 'rim');
    if (k % 2 === 0) drum(t, 'hat', k % 4 === 2 ? 0.8 : 0.5);
    if (k === 0) bass(t, c.bass, len(7), 0.3);
    if (k === 10) bass(t, c.fifth, len(4), 0.22);
    if (k === 0 || k === 10) c.notes.forEach((n, i) => epiano(t + i * 0.012, n, len(k === 0 ? 8 : 5), 0.05, -0.15 + i * 0.1));
    if (k === 0 && B.first) pad(t, c.notes.map((n) => n + 12), sec * 16 * 2, 0.018);
  } else {
    // ロック
    const fill = bar % 4 === 3 && k >= 12;
    if (B.first && k === 0) drum(t, 'crash');
    if (k === 0 || k === 8 || k === 10 || (k === 6 && bar % 2)) drum(t, 'kick');
    if (fill) drum(t, 'snare', 0.55 + (k - 12) * 0.15);
    else if (k === 4 || k === 12) drum(t, 'snare');
    if (k % 2 === 0 && !fill) drum(t, k === 14 ? 'ohat' : 'hat');
    // ベース：8分で刻む、裏でオクターブ上
    if (k % 2 === 0) bass(t, c.bass + (k % 4 === 2 ? 12 : 0), len(1.8), 0.27);
    // ギター：低いパワーコードを短くミュート
    if (k % 2 === 0) {
      pluck(t, c.bass + 12, len(1.2), 0.2, -0.35, 0.8);
      pluck(t + 0.004, c.bass + 19, len(1.2), 0.14, -0.35, 0.8);
    }
    // 裏拍でエレピのカッティング
    if (k === 2 || k === 6 || k === 10 || k === 14) c.notes.forEach((n) => epiano(t, n + 12, len(1), 0.022, 0.35));
  }
  // メロディ
  for (const nt of B.mel) {
    if (nt.s !== k) continue;
    if (st === 'acoustic') flute(t, nt.n, len(nt.l) * 0.95, 0.09);
    else if (st === 'lofi') epiano(t, nt.n + 12, len(nt.l), 0.07, 0.15);
    else brass(t, nt.n, len(nt.l) * 0.9, 0.07);
  }
}

function tick() {
  if (!ac || !song) return;
  while (nextT < ac.currentTime + 0.2) {
    const S = SONGS[song];
    const sec = 60 / S.bpm / 4;
    const B = S.bars[bar % S.bars.length];
    const swing = step % 2 === 1 ? sec * S.swing : 0;
    playStep(S, B, step, nextT + swing, sec);
    nextT += sec;
    step++;
    if (step === 16) {
      step = 0;
      bar++;
      // 曲の切り替えは小節の頭で
      if (want !== song) {
        song = want;
        bar = 0;
        if (!song) return;
      }
    }
  }
}

function impulse(sec) {
  const sr = ac.sampleRate;
  const buf = ac.createBuffer(2, Math.floor(sr * sec), sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2.6;
  }
  return buf;
}

/** 音を出せる状態にしたあと呼ぶ */
export function initMusic(context) {
  if (ac || !context) return;
  ac = context;
  master = ac.createGain();
  master.gain.value = on ? 0.6 : 0;
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 3;
  master.connect(comp).connect(ac.destination);
  dry = ac.createGain();
  dry.connect(master);
  const conv = ac.createConvolver();
  conv.buffer = impulse(2.2);
  wet = ac.createGain();
  wet.gain.value = 0.8;
  wet.connect(conv).connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  setInterval(tick, 50);
  if (want) play(want);
}
export function play(name) {
  want = name;
  if (!ac) return;
  if (!song) {
    song = name;
    bar = 0;
    step = 0;
    nextT = ac.currentTime + 0.08;
  }
}
export function musicOn() {
  return on;
}
export function toggleMusic() {
  on = !on;
  try {
    localStorage.setItem('tp-music', on ? 'on' : 'off');
  } catch {
    /* 無視 */
  }
  if (master) master.gain.setTargetAtTime(on ? 0.6 : 0, ac.currentTime, 0.1);
  return on;
}
