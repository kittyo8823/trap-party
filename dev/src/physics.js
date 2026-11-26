// 動きの物理（1秒60コマで固定）。単位はドット。
export const TILE = 16;
export const COLS = 30;
export const ROWS = 17;
export const VIEW_W = COLS * TILE; // 480
export const VIEW_H = ROWS * TILE; // 272

// 手触りの数値（ここを変えると操作感が変わる）
export const P = {
  w: 10, // 当たり判定の幅
  h: 13, // 当たり判定の高さ
  crouchH: 8,
  runMax: 2.25,
  crouchMax: 0.9,
  accelGround: 0.32,
  accelAir: 0.2,
  frictionGround: 0.28,
  frictionAir: 0.04,
  gravity: 0.46,
  gravityHold: 0.3, // ジャンプボタンを押している間の上昇中（高く跳べる）
  fallMax: 6.5,
  jumpV: 6.6,
  wallSlideMax: 1.4,
  wallJumpVX: 2.7,
  wallJumpVY: 6.2,
  wallJumpLock: 7, // 壁キック直後、壁の方向に押しても少しだけ離れる
  coyote: 6, // 足場から離れても少しの間ジャンプできる
  buffer: 7, // 着地の少し前に押したジャンプも有効
  stompV: 4.5,
};

export function newBody(x, y) {
  return {
    x, // 左上
    y,
    vx: 0,
    vy: 0,
    w: P.w,
    h: P.h,
    face: 1,
    onGround: false,
    onWall: 0, // -1 左の壁, 1 右の壁
    coyote: 0,
    buffer: 0,
    lock: 0,
    lockDir: 0,
    crouch: false,
    jumpHeld: false,
    groundType: null, // 'ice' など
  };
}

/**
 * 1コマ進める
 * @param b 体
 * @param input { left, right, down, jump(押しっぱなし), jumpPressed(押した瞬間) }
 * @param world { solidAt(x,y)->種類|null, platformAt(x,y), mods: { speed:1, gravity:1 } }
 */
export function step(b, input, world) {
  const mod = world.mods || {};
  const g = mod.gravity || 1;
  const ice = b.groundType === 'ice';
  // しゃがみ（地上でだけ）。立ち上がれないときはしゃがんだまま
  const wantCrouch = input.down && b.onGround;
  if (wantCrouch && !b.crouch) {
    b.y += b.h - P.crouchH;
    b.h = P.crouchH;
    b.crouch = true;
  } else if (!wantCrouch && b.crouch) {
    const ny = b.y - (P.h - P.crouchH);
    if (!hitsSolid(world, b.x, ny, b.w, P.h)) {
      b.y = ny;
      b.h = P.h;
      b.crouch = false;
    }
  }

  // 横の動き
  let dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (b.lock > 0) {
    b.lock--;
    if (dir === -b.lockDir) dir = 0; // 壁キック直後は壁側に戻れない
  }
  const honey = b.groundType === 'honey' && b.onGround;
  const max = (b.crouch ? P.crouchMax : P.runMax) * (mod.speed || 1) * (honey ? 0.45 : 1) * (b.boostT > 0 ? 1.7 : 1);
  const accel = b.onGround ? (ice ? 0.06 : P.accelGround) : P.accelAir;
  const fric = b.onGround ? (ice ? 0.02 : P.frictionGround) : P.frictionAir;
  if (dir) {
    b.face = dir;
    const along = b.vx * dir; // 進みたい向きの速さ
    if (along < max) {
      // 逆向きに走っていたときは切り返しを速く
      const a = along < 0 ? accel * 1.6 : accel;
      b.vx = Math.min(along + a, max) * dir;
    } else if (b.onGround) {
      // バネなどで出た速すぎるスピードは地上で少しずつ落とす
      b.vx = Math.max(max, along - fric) * dir;
    }
  } else {
    const s = Math.sign(b.vx);
    b.vx -= s * Math.min(Math.abs(b.vx), fric);
  }

  // ジャンプ（コヨーテタイムと先行入力）
  if (input.jumpPressed) b.buffer = P.buffer;
  else if (b.buffer > 0) b.buffer--;
  if (b.onGround) b.coyote = P.coyote;
  else if (b.coyote > 0) b.coyote--;

  if (b.buffer > 0) {
    if (b.coyote > 0) {
      b.vy = -P.jumpV * (honey ? 0.72 : 1);
      b.coyote = 0;
      b.buffer = 0;
      b.jumped = true;
    } else if (b.onWall && !b.onGround) {
      // 壁キック（何回でも）
      b.vy = -P.wallJumpVY;
      b.vx = -b.onWall * P.wallJumpVX;
      b.face = -b.onWall;
      b.lock = P.wallJumpLock;
      b.lockDir = b.onWall;
      b.buffer = 0;
      b.wallJumped = true;
    }
  }

  // 重力（上昇中にジャンプを押し続けると高く、離すと低く）
  const rising = b.vy < 0;
  b.vy += (rising && input.jump ? P.gravityHold : P.gravity) * g;
  // 壁ずり（壁に向かって押していると落ちるのがゆっくり）
  b.onWall = 0;
  if (!b.onGround) {
    if (touchingWall(world, b, 1) && (dir === 1 || b.vy > 0)) b.onWall = 1;
    else if (touchingWall(world, b, -1) && (dir === -1 || b.vy > 0)) b.onWall = -1;
  }
  const fallMax = b.onWall && dir === b.onWall ? P.wallSlideMax : P.fallMax * (mod.fall || 1);
  if (b.vy > fallMax) b.vy = fallMax;

  moveX(b, world);
  moveY(b, world);
}

export function hitsSolid(world, x, y, w, h) {
  const x0 = Math.floor(x / TILE);
  const x1 = Math.floor((x + w - 0.001) / TILE);
  const y0 = Math.floor(y / TILE);
  const y1 = Math.floor((y + h - 0.001) / TILE);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (world.solidAt(tx, ty)) return true;
  return world.solidRect ? world.solidRect(x, y, w, h) : false;
}

function touchingWall(world, b, side) {
  const x = side > 0 ? b.x + b.w : b.x - 1;
  return hitsSolid(world, x, b.y + 2, 1, b.h - 4);
}

function moveX(b, world) {
  let dx = b.vx;
  const stepN = Math.ceil(Math.abs(dx) / 4) || 1;
  for (let i = 0; i < stepN; i++) {
    const d = dx / stepN;
    if (!hitsSolid(world, b.x + d, b.y, b.w, b.h)) b.x += d;
    else {
      // 壁にぴったり寄せる
      const s = Math.sign(d);
      while (!hitsSolid(world, b.x + s * 0.25, b.y, b.w, b.h)) b.x += s * 0.25;
      b.vx = 0;
      break;
    }
  }
}

function moveY(b, world) {
  const dy = b.vy;
  const was = b.onGround;
  b.onGround = false;
  b.groundType = null;
  const stepN = Math.ceil(Math.abs(dy) / 4) || 1;
  for (let i = 0; i < stepN; i++) {
    const d = dy / stepN;
    const blocked = hitsSolid(world, b.x, b.y + d, b.w, b.h) || (d > 0 && onPlatform(world, b, d));
    if (!blocked) b.y += d;
    else {
      const s = Math.sign(d);
      for (let k = 0; k < 64 && !hitsSolid(world, b.x, b.y + s * 0.25, b.w, b.h) && !(s > 0 && onPlatform(world, b, 0.25)); k++) b.y += s * 0.25;
      if (d > 0) {
        b.onGround = true;
        b.groundType = groundKind(world, b);
      }
      b.vy = 0;
      break;
    }
  }
  if (!b.onGround && b.vy >= 0) {
    // 立っているかの確認（速度0でも足元に地面がある）
    if (hitsSolid(world, b.x, b.y + 0.5, b.w, b.h) || onPlatform(world, b, 0.5)) {
      b.onGround = true;
      b.groundType = groundKind(world, b);
    }
  }
  b.landed = !was && b.onGround;
}

// 下からすり抜けられる足場：落ちているときに、足が足場の上にあるときだけ乗れる
function onPlatform(world, b, d) {
  if (!world.platformAt) return false;
  if (world.moverAt && world.moverAt(b, d)) return true;
  const feet = b.y + b.h;
  const x0 = Math.floor(b.x / TILE);
  const x1 = Math.floor((b.x + b.w - 0.001) / TILE);
  const ty = Math.floor((feet + d) / TILE);
  if (feet > ty * TILE + 0.01) return false;
  for (let tx = x0; tx <= x1; tx++) if (world.platformAt(tx, ty)) return true;
  return false;
}

function groundKind(world, b) {
  const ty = Math.floor((b.y + b.h + 1) / TILE);
  const cx = Math.floor((b.x + b.w / 2) / TILE);
  return world.solidAt(cx, ty) || null;
}
