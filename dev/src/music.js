// BGM：その場で音を作って鳴らす（曲はオリジナル）。16分音符ごとに少し先まで予約する
// lobby：ロビー（のんびり）  build：パーツ選び・設置（落ち着いた）  race：レース（速い）

const TRACKS = {
  lobby: {
    bpm: 100,
    // 1小節ごとのコード（MIDI）とベースの音
    chords: [
      [53, 57, 60],
      [50, 53, 57],
      [46, 50, 53],
      [48, 52, 55],
    ],
    bass: [41, 38, 34, 36],
    lead: 'triangle',
    mel: [
      [72, 0, 0, 69, 0, 0, 67, 0, 69, 0, 72, 0, 74, 0, 0, 0],
      [72, 0, 69, 0, 65, 0, 0, 0, 67, 0, 69, 0, 0, 0, 0, 0],
      [70, 0, 0, 69, 0, 0, 65, 0, 67, 0, 69, 0, 70, 0, 0, 0],
      [72, 0, 0, 0, 67, 0, 0, 0, 69, 0, 67, 0, 64, 0, 0, 0],
      [72, 0, 74, 0, 72, 0, 69, 0, 0, 0, 67, 0, 69, 0, 0, 0],
      [65, 0, 0, 0, 0, 0, 67, 0, 69, 0, 0, 0, 0, 0, 0, 0],
      [70, 0, 69, 0, 67, 0, 65, 0, 62, 0, 0, 65, 0, 0, 0, 0],
      [67, 0, 0, 0, 0, 0, 0, 0, 64, 0, 65, 0, 67, 0, 0, 0],
    ],
    strum: [2, 6, 10, 14],
    bassSteps: [0, 8, 12],
    kick: [0, 8],
    snare: [],
    hat: [0, 2, 4, 6, 8, 10, 12, 14],
  },
  build: {
    bpm: 84,
    chords: [
      [60, 64, 67, 71],
      [57, 60, 64, 67],
      [62, 65, 69, 72],
      [55, 59, 62, 65],
    ],
    bass: [36, 33, 38, 31],
    lead: 'sine',
    mel: [
      [76, 0, 0, 0, 0, 0, 74, 0, 72, 0, 0, 0, 71, 0, 0, 0],
      [72, 0, 0, 0, 0, 0, 0, 0, 69, 0, 0, 0, 0, 0, 0, 0],
      [74, 0, 0, 0, 77, 0, 0, 0, 76, 0, 74, 0, 72, 0, 0, 0],
      [71, 0, 0, 0, 0, 0, 0, 0, 67, 0, 0, 0, 0, 0, 0, 0],
    ],
    arp: [0, 3, 6, 8, 11, 14],
    bassSteps: [0, 8],
    kick: [],
    snare: [],
    hat: [4, 12],
  },
  race: {
    bpm: 138,
    chords: [
      [57, 60, 64],
      [53, 57, 60],
      [48, 52, 55],
      [55, 59, 62],
    ],
    bass: [45, 41, 48, 43],
    lead: 'square',
    mel: [
      [76, 0, 76, 0, 72, 0, 76, 0, 0, 0, 79, 0, 0, 0, 0, 0],
      [77, 0, 76, 0, 72, 0, 69, 0, 0, 0, 72, 0, 74, 0, 0, 0],
      [76, 0, 76, 0, 79, 0, 76, 0, 72, 0, 0, 0, 74, 0, 76, 0],
      [74, 0, 71, 0, 67, 0, 0, 0, 71, 0, 74, 0, 79, 0, 0, 0],
      [81, 0, 0, 79, 0, 0, 76, 0, 0, 0, 72, 0, 74, 0, 76, 0],
      [77, 0, 0, 76, 0, 0, 72, 0, 0, 0, 69, 0, 72, 0, 0, 0],
      [76, 0, 79, 0, 84, 0, 0, 0, 83, 0, 79, 0, 76, 0, 0, 0],
      [74, 0, 0, 0, 71, 0, 0, 0, 74, 0, 76, 0, 79, 0, 0, 0],
    ],
    stab: [0, 3, 6, 10],
    bassSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    kick: [0, 6, 8],
    snare: [4, 12],
    hat: [0, 2, 4, 6, 8, 10, 12, 14],
  },
};

let ac = null;
let bus = null;
let noise = null;
let track = null;
let want = null;
let step = 0;
let nextT = 0;
let timer = null;
let on = true;
try {
  on = localStorage.getItem('tp-music') !== 'off';
} catch {
  /* 無視 */
}

const hz = (m) => 440 * 2 ** ((m - 69) / 12);

function voice(t, freq, dur, type, vol, attack = 0.005, cutoff = 0) {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = o.connect(g);
  if (cutoff) {
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    node = g.connect(f);
    f.connect(bus);
  } else g.connect(bus);
  void node;
  o.start(t);
  o.stop(t + dur + 0.05);
}
function hit(t, kind) {
  if (kind === 'kick') {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g).connect(bus);
    o.start(t);
    o.stop(t + 0.2);
    return;
  }
  const s = ac.createBufferSource();
  s.buffer = noise;
  const f = ac.createBiquadFilter();
  const g = ac.createGain();
  if (kind === 'hat') {
    f.type = 'highpass';
    f.frequency.value = 7000;
    g.gain.setValueAtTime(0.05, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
  } else {
    f.type = 'bandpass';
    f.frequency.value = 1800;
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  }
  s.connect(f).connect(g).connect(bus);
  s.start(t);
  s.stop(t + 0.15);
}

function tick() {
  if (!ac || !track) return;
  while (nextT < ac.currentTime + 0.15) {
    const T = TRACKS[track];
    const sec = 60 / T.bpm / 4;
    const bar = Math.floor(step / 16);
    const k = step % 16;
    const ch = T.chords[bar % T.chords.length];
    const t = nextT;
    // ドラム
    if (T.kick.includes(k)) hit(t, 'kick');
    if (T.snare.includes(k)) hit(t, 'snare');
    if (T.hat.includes(k)) hit(t, 'hat');
    // ベース
    if (T.bassSteps.includes(k)) {
      const b = T.bass[bar % T.bass.length] + (track === 'race' && k % 4 === 2 ? 12 : 0);
      voice(t, hz(b), sec * (track === 'race' ? 1.6 : 3.5), 'triangle', 0.22, 0.01);
    }
    // 伴奏
    if (T.strum && T.strum.includes(k)) ch.forEach((n, i) => voice(t + i * 0.012, hz(n + 12), sec * 2.2, 'triangle', 0.035, 0.004));
    if (T.arp && T.arp.includes(k)) voice(t, hz(ch[T.arp.indexOf(k) % ch.length] + 12), sec * 5, 'sine', 0.06, 0.004);
    if (T.stab && T.stab.includes(k)) ch.forEach((n) => voice(t, hz(n), sec * 1.4, 'sawtooth', 0.018, 0.004, 1600));
    // メロディ
    const m = T.mel[bar % T.mel.length][k];
    if (m) voice(t, hz(m), sec * (track === 'race' ? 1.8 : 3), T.lead, T.lead === 'square' ? 0.03 : 0.07, 0.006, T.lead === 'square' ? 2600 : 0);
    nextT += sec;
    step++;
    // 曲の切り替えは小節の頭で
    if (step % 16 === 0 && want !== track) {
      track = want;
      step = 0;
      if (!track) return;
    }
  }
}

/** 音を出せる状態にしたあと呼ぶ */
export function initMusic(context) {
  if (ac || !context) return;
  ac = context;
  bus = ac.createGain();
  bus.gain.value = on ? 0.5 : 0;
  const comp = ac.createDynamicsCompressor();
  bus.connect(comp).connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 0.3, ac.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  timer = setInterval(tick, 40);
  if (want) play(want);
}
export function play(name) {
  want = name;
  if (!ac) return;
  if (!track) {
    track = name;
    step = 0;
    nextT = ac.currentTime + 0.05;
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
  if (bus) bus.gain.setTargetAtTime(on ? 0.5 : 0, ac.currentTime, 0.1);
  return on;
}
export const _timer = () => timer;
