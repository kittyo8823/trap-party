// 地形タイルのドット絵（プログラムで描く）
import { TILE } from './physics.js';

const cache = new Map();
function canvas(w, h, f) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'));
  return c;
}
// 地形のテーマ（ステージごとに色を変える）
export const THEMES = {
  meadow: { top: '#5ec74a', topDark: '#3a9a34', fill: '#a8703c', fillDark: '#7e5028', speck: '#c9925a', sky: ['#7fd3ff', '#c9efff'], far: '#a7dcc4' },
};

/** 1マスの地面。上が空いていれば草（またはテーマの表面）を描く */
export function groundTile(theme, openTop, seed) {
  const key = `g|${theme}|${openTop}|${seed % 4}`;
  if (cache.has(key)) return cache.get(key);
  const T = THEMES[theme] || THEMES.meadow;
  const c = canvas(TILE, TILE, (g) => {
    g.fillStyle = T.fill;
    g.fillRect(0, 0, TILE, TILE);
    g.fillStyle = T.fillDark;
    g.fillRect(0, TILE - 2, TILE, 2);
    g.fillStyle = T.speck;
    const r = [3, 11, 7, 13, 2, 9];
    for (let i = 0; i < 3; i++) g.fillRect(r[(i + seed) % 6], r[(i * 2 + seed + 1) % 6] + 2, 2, 1);
    if (openTop) {
      g.fillStyle = T.top;
      g.fillRect(0, 0, TILE, 4);
      g.fillStyle = T.topDark;
      g.fillRect(0, 4, TILE, 1);
      for (let x = 0; x < TILE; x += 3) g.fillRect(x + (seed % 2), 5, 1, 1 + ((x + seed) % 2));
    }
  });
  cache.set(key, c);
  return c;
}

export function plankTile() {
  if (cache.has('plank')) return cache.get('plank');
  const c = canvas(TILE, 6, (g) => {
    g.fillStyle = '#c48a4a';
    g.fillRect(0, 0, TILE, 5);
    g.fillStyle = '#8c5a2a';
    g.fillRect(0, 4, TILE, 2);
    g.fillRect(7, 0, 1, 4);
    g.fillStyle = '#e0aa66';
    g.fillRect(0, 0, TILE, 1);
  });
  cache.set('plank', c);
  return c;
}

export function spikeTile() {
  if (cache.has('spike')) return cache.get('spike');
  const c = canvas(TILE, TILE, (g) => {
    for (let i = 0; i < 4; i++) {
      for (let y = 0; y < 8; y++) {
        const w = Math.floor((y + 1) / 2);
        g.fillStyle = y < 2 ? '#ffffff' : '#c7ccd6';
        g.fillRect(i * 4 + 2 - w, TILE - 8 + y, w * 2, 1);
      }
    }
    g.fillStyle = '#6b7080';
    g.fillRect(0, TILE - 1, TILE, 1);
  });
  cache.set('spike', c);
  return c;
}

export function flagSprite(frame) {
  const key = `flag|${frame}`;
  if (cache.has(key)) return cache.get(key);
  const c = canvas(16, 32, (g) => {
    g.fillStyle = '#e8e2d0';
    g.fillRect(3, 2, 2, 30);
    g.fillStyle = '#1a1420';
    g.fillRect(2, 30, 4, 2);
    const wave = [0, 1, 0, -1][frame % 4];
    for (let y = 0; y < 9; y++) {
      g.fillStyle = y % 3 === 0 ? '#ffd23f' : '#ff4d6d';
      g.fillRect(5, 3 + y + (y > 4 ? wave : 0), 9 - Math.floor(y / 3), 1);
    }
  });
  cache.set(key, c);
  return c;
}
