// 試作：ひとりで走り回って手触りを確かめる画面
import { TILE, COLS, ROWS, VIEW_W, VIEW_H, newBody, step, P } from './physics.js';
import { sprite, poseOf, SPECIES } from './sprites.js';
import { groundTile, plankTile, spikeTile, flagSprite, THEMES } from './tiles.js';
import { STAGES, loadStage } from './stages.js';
import { Input } from './input.js';

const cv = document.getElementById('game');
cv.width = VIEW_W;
cv.height = VIEW_H;
const g = cv.getContext('2d');
g.imageSmoothingEnabled = false;
const input = new Input(document.getElementById('touch'));

let stage = loadStage(STAGES[0]);
let species = 0;
const player = { ...newBody(0, 0), dead: false, dancing: false, t: 0 };
function respawn() {
  Object.assign(player, newBody(stage.start.x * TILE + 3, stage.start.y * TILE + (TILE - P.h)), { dead: false, dancing: false, deadT: 0 });
}
respawn();

const world = {
  solidAt(tx, ty) {
    if (tx < 0 || tx >= COLS) return 'wall';
    if (ty < 0) return null;
    if (ty >= ROWS) return null;
    return stage.grid[ty][tx] === '#' ? 'ground' : null;
  },
  platformAt(tx, ty) {
    return ty >= 0 && ty < ROWS && tx >= 0 && tx < COLS && stage.grid[ty][tx] === '=';
  },
  mods: {},
};

// トゲ・落下・ゴール
function hazards(p) {
  if (p.y > VIEW_H + 20) return die(p);
  const x0 = Math.floor((p.x + 2) / TILE);
  const x1 = Math.floor((p.x + p.w - 2) / TILE);
  const y0 = Math.floor((p.y + 2) / TILE);
  const y1 = Math.floor((p.y + p.h - 1) / TILE);
  for (let ty = y0; ty <= y1; ty++)
    for (let tx = x0; tx <= x1; tx++) {
      if (ty < 0 || ty >= ROWS || tx < 0 || tx >= COLS) continue;
      // トゲは下半分にだけ当たる
      if (stage.grid[ty][tx] === '^' && p.y + p.h > ty * TILE + 8) return die(p);
    }
  const gx = stage.goal.x * TILE + 4;
  const gy = (stage.goal.y - 1) * TILE;
  if (p.x + p.w > gx && p.x < gx + 8 && p.y + p.h > gy && p.y < gy + 32) {
    p.dancing = true;
    p.vx = 0;
  }
}
function die(p) {
  if (p.dead) return;
  p.dead = true;
  p.deadT = 0;
  p.vy = -4;
}

let t = 0;
let acc = 0;
let last = performance.now();
function frame(now) {
  acc += Math.min(100, now - last);
  last = now;
  while (acc >= 1000 / 60) {
    tick();
    acc -= 1000 / 60;
  }
  render();
  requestAnimationFrame(frame);
}
function tick() {
  t++;
  const inp = input.read();
  if (inp.next) species = (species + 1) % SPECIES.length;
  if (player.dead) {
    player.deadT++;
    player.vy += 0.3;
    player.y += player.vy;
    if (player.deadT > 50) respawn();
  } else if (player.dancing) {
    player.vy = 0;
    if (inp.jumpPressed) respawn();
  } else {
    step(player, inp, world);
    hazards(player);
  }
}

function render() {
  const T = THEMES[stage.def.theme] || THEMES.meadow;
  const sky = g.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, T.sky[0]);
  sky.addColorStop(1, T.sky[1]);
  g.fillStyle = sky;
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  // 遠くの丘
  g.fillStyle = T.far;
  for (let x = 0; x < VIEW_W; x += 2) {
    const h = 40 + Math.sin(x / 47) * 14 + Math.sin(x / 19) * 5;
    g.fillRect(x, VIEW_H - 60 - h, 2, h + 60);
  }
  // 地形
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      const c = stage.grid[y][x];
      if (c === '#') g.drawImage(groundTile(stage.def.theme, y === 0 || stage.grid[y - 1][x] !== '#', x * 7 + y * 3), x * TILE, y * TILE);
      else if (c === '=') g.drawImage(plankTile(), x * TILE, y * TILE);
      else if (c === '^') g.drawImage(spikeTile(), x * TILE, y * TILE);
    }
  // スタート台とゴールの旗
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.fillRect(stage.start.x * TILE - 8, stage.start.y * TILE + 12, 32, 4);
  g.drawImage(flagSprite(Math.floor(t / 8)), stage.goal.x * TILE, (stage.goal.y - 1) * TILE);

  // キャラ
  const sp = SPECIES[species].id;
  const img = sprite(sp, poseOf(player, t));
  const dx = Math.round(player.x + player.w / 2 - 10);
  const dy = Math.round(player.y + player.h - 18);
  g.save();
  if (player.face < 0) {
    g.translate(dx + 20, dy);
    g.scale(-1, 1);
    g.drawImage(img, 0, 0);
  } else g.drawImage(img, dx, dy);
  g.restore();
  // 名前
  g.font = '8px sans-serif';
  g.textAlign = 'center';
  g.fillStyle = '#1a1420';
  g.fillText('あなた', player.x + player.w / 2 + 1, dy - 2 + 1);
  g.fillStyle = '#fff';
  g.fillText('あなた', player.x + player.w / 2, dy - 2);

  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.fillRect(4, 4, 150, 12);
  g.fillStyle = '#fff';
  g.textAlign = 'left';
  g.fillText(`${SPECIES[species].name}（右上のボタンで変える）`, 8, 13);
}
requestAnimationFrame(frame);

// 縦向きのときの案内
function orient() {
  document.body.classList.toggle('portrait', innerHeight > innerWidth);
}
addEventListener('resize', orient);
orient();
