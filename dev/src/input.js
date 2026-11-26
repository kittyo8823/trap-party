// 操作：キーボード（PCでの確認用）と、スマホ横持ちの画面ボタン
export class Input {
  constructor(root) {
    this.keys = new Set();
    this.touch = { left: false, right: false, down: false, jump: false, punch: false, emote: false, next: false, dash: false };
    this.prevJump = false;
    this.prev = {};
    addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    if (root) this.bindTouch(root);
  }

  bindTouch(root) {
    // 左側：指を置いた場所からのずれで左右（下に引くとしゃがみ）。どこに指を置いてもOK
    const stick = root.querySelector('.stick');
    const knob = root.querySelector('.knob');
    let id = null;
    let ox = 0;
    let oy = 0;
    const set = (dx, dy) => {
      const dead = 12;
      this.touch.left = dx < -dead;
      this.touch.right = dx > dead;
      this.touch.down = dy > 26 && Math.abs(dy) > Math.abs(dx) * 0.8;
      const r = Math.min(40, Math.hypot(dx, dy));
      const a = Math.atan2(dy, dx);
      knob.style.transform = `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r}px)`;
    };
    stick.addEventListener('pointerdown', (e) => {
      id = e.pointerId;
      ox = e.clientX;
      oy = e.clientY;
      stick.setPointerCapture(id);
      const r = stick.getBoundingClientRect();
      knob.parentElement.style.left = `${e.clientX - r.left}px`;
      knob.parentElement.style.top = `${e.clientY - r.top}px`;
      knob.parentElement.classList.add('on');
      set(0, 0);
    });
    stick.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      // 指が大きく動いたら、中心もついてくる（ずっと端を押さえなくていい）
      let dx = e.clientX - ox;
      let dy = e.clientY - oy;
      const far = Math.hypot(dx, dy);
      if (far > 56) {
        ox += (dx / far) * (far - 56);
        oy += (dy / far) * (far - 56);
        dx = e.clientX - ox;
        dy = e.clientY - oy;
      }
      set(dx, dy);
    });
    const end = (e) => {
      if (e.pointerId !== id) return;
      id = null;
      this.touch.left = this.touch.right = this.touch.down = false;
      knob.style.transform = '';
      knob.parentElement.classList.remove('on');
    };
    stick.addEventListener('pointerup', end);
    stick.addEventListener('pointercancel', end);
    // 右半分：どこをタップしてもジャンプ（押している間は高く跳ぶ）
    const jz = root.querySelector('.jumpzone');
    if (jz) {
      const held = new Set();
      jz.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        held.add(e.pointerId);
        jz.setPointerCapture(e.pointerId);
        this.touch.jump = true;
        this.jumpTap = true;
        this.ripple(jz, e);
      });
      const up = (e) => {
        held.delete(e.pointerId);
        if (!held.size) this.touch.jump = false;
      };
      jz.addEventListener('pointerup', up);
      jz.addEventListener('pointercancel', up);
    }
    // 小さいボタン（パンチ・アピール）
    for (const b of root.querySelectorAll('[data-btn]')) {
      const k = b.dataset.btn;
      const on = (e) => {
        e.preventDefault();
        this.touch[k] = true;
        b.classList.add('on');
      };
      const off = () => {
        this.touch[k] = false;
        b.classList.remove('on');
      };
      b.addEventListener('pointerdown', (e) => {
        on(e);
        try {
          b.setPointerCapture(e.pointerId);
        } catch {
          /* 無視 */
        }
      });
      b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off);
    }
    // ダッシュボタン：押したまま指を上にはじくとジャンプ（ダッシュは続く）
    const dash = root.querySelector('[data-btn="dash"]');
    if (dash) {
      let sy = 0;
      let flicked = false;
      dash.addEventListener('pointerdown', (e) => {
        sy = e.clientY;
        flicked = false;
      });
      dash.addEventListener('pointermove', (e) => {
        if (!this.touch.dash) return;
        if (!flicked && e.clientY - sy < -26) {
          flicked = true;
          this.touch.jump = true;
          this.jumpTap = true;
          this.flickJump = true;
          dash.classList.add('fl');
        } else if (flicked && e.clientY - sy > -10) {
          // 指を戻したら次のジャンプができる
          flicked = false;
          if (this.flickJump) this.touch.jump = false;
          this.flickJump = false;
          dash.classList.remove('fl');
          sy = e.clientY;
        }
      });
      const end = () => {
        if (this.flickJump) this.touch.jump = false;
        this.flickJump = false;
        dash.classList.remove('fl');
      };
      dash.addEventListener('pointerup', end);
      dash.addEventListener('pointercancel', end);
    }
  }

  ripple(zone, e) {
    const r = zone.getBoundingClientRect();
    const d = document.createElement('i');
    d.className = 'ripple';
    d.style.left = `${e.clientX - r.left}px`;
    d.style.top = `${e.clientY - r.top}px`;
    zone.append(d);
    setTimeout(() => d.remove(), 400);
  }

  /** 今の入力。〜Pressed は押した瞬間だけ true */
  read() {
    const k = this.keys;
    const t = this.touch;
    const cur = {
      left: k.has('ArrowLeft') || k.has('KeyA') || t.left,
      right: k.has('ArrowRight') || k.has('KeyD') || t.right,
      down: k.has('ArrowDown') || k.has('KeyS') || t.down,
      jump: k.has('Space') || k.has('KeyZ') || k.has('ArrowUp') || k.has('KeyW') || t.jump,
      punch: k.has('KeyX') || t.punch,
      emote: k.has('KeyC') || t.emote,
      next: k.has('KeyN') || t.next,
      dash: k.has('ShiftLeft') || k.has('ShiftRight') || t.dash,
    };
    if (this.jumpTap) {
      cur.jump = true;
      this.jumpTap = false;
    }
    const out = { ...cur };
    for (const key of ['jump', 'punch', 'emote', 'next']) out[`${key}Pressed`] = cur[key] && !this.prev[key];
    out.next = out.nextPressed;
    this.prev = cur;
    return out;
  }
}
