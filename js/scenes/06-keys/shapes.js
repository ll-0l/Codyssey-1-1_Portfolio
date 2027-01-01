/* 떨어지는 글자. 좌표는 휴대폰 화면의 가로를 100으로 본 값, 아래가 +y, 시계 방향이 + */
(() => {
  'use strict';
  const six = Site.six;   // 뒤에 부르는 파일의 것은 쓸 때 찾는다
  const { View } = Site.six;

  const G = 330, SIZE = 24, R = SIZE / 2, THICK = 11.04;
  const TOGGLE = { x: 50, y: 189, w: 68, h: 28 };
  const CARDS = [
    { x: 26, y: 72, w: 42, h: 18, a: .23, y1: 82 },
    { x: 74, y: 128, w: 42, h: 18, a: -.23, y1: 135 }
  ];
  /* 바닥에 열리는 구멍: 가운데 높이(아래 끝에서), 다 열렸을 때의 반지름 */
  const HOLE = { up: 9.4, rx: 46.5, ry: 8 };
  /* 넘쳐서 앞으로 떨어질 때 1초에 떠오르는 높이와 커지는 정도 */
  const RISE = 30, GROW = .6;
  /* 글자가 움직이는 빠르기. 길은 그대로 두고 시간만 당긴다 */
  const PACE = 2.1, ROLL = 1.65, FALL = .75;   /* ROLL은 ㅇ이 스위치에 앉을 때까지, FALL은 그 가운데 굴러 내려오는 동안의 배수. 눈으로 따라갈 수 있게 천천히 */
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
  const pop = t => { t = Math.max(0, Math.min(1, t)) - 1; return t * t * (2.7 * t + 1.7) + 1; };

  /* 카드가 지금 놓인 자리. live 0은 선으로 그린 비탈, 1은 반듯하게 놓인 진짜 카드 */
  function pose(i, live) {
    const c = CARDS[i], u = (live - .10 - i * .16) / .5, k = ease(u), p = pop(u);
    return { k, x: mix(c.x, 50, k), y: mix(c.y, c.y1, k), w: mix(c.w, 86, k), h: mix(c.h, 41, k), a: c.a * (1 - p) };
  }
  /* 카드 윗변의 두 끝 */
  function edge(p) {
    const c = Math.cos(p.a), s = Math.sin(p.a), hx = p.w / 2 - 3, hy = -p.h / 2;
    return [p.x - hx * c - hy * s, p.y - hx * s + hy * c, p.x + hx * c - hy * s, p.y + hx * s + hy * c];
  }

  /* ㅇ: 비탈을 굴러 내려가 빈 스위치에 앉는다 */
  class Ball {
    constructor(top) { this.ch = 'ㅇ'; this.x = 24; this.y = top - 5; this.vx = 0; this.vy = 60; this.rot = -.6; this.z = 0; this.mode = 'roll'; this.t = 0; this.on = 0; this.goal = 0; }
    step(dt, live) {
      this.t += dt;
      if (this.mode === 'roll') this.roll(dt, live);
      else if (this.mode === 'seat') this.seat();
      else { const left = this.goal - this.on, go = Math.sign(left) * dt / .34; this.slide(Math.abs(go) >= Math.abs(left) ? this.goal : this.on + go); }
    }
    roll(dt, live) {
      this.vy += G * dt; this.x += this.vx * dt; this.y += this.vy * dt;
      CARDS.forEach((card, i) => {
        const [x1, y1, x2, y2] = edge(pose(i, live)), dx = x2 - x1, dy = y2 - y1, u = Math.max(0, Math.min(1, ((this.x - x1) * dx + (this.y - y1) * dy) / (dx * dx + dy * dy)));
        const nx = this.x - (x1 + dx * u), ny = this.y - (y1 + dy * u), d = Math.hypot(nx, ny);
        if (d >= R || !d) return;
        this.held = true;                   // 카드에 닿아 구르는 중. 소리(click.js)가 본다
        const ux = nx / d, uy = ny / d, vn = this.vx * ux + this.vy * uy;
        this.x += ux * (R - d); this.y += uy * (R - d);
        if (vn < 0) { const hard = vn < -40, e = hard ? 1.32 : 1; this.vx -= e * vn * ux; this.vy -= e * vn * uy; if (hard) { card.hit = Math.min(1, -vn / 220); this.knock = -vn; } }
      });
      if (this.x < R + 2) { this.x = R + 2; this.vx = Math.abs(this.vx) * .3; }
      if (this.x > 98 - R) { this.x = 98 - R; this.vx = -Math.abs(this.vx) * .3; }
      this.rot += this.vx * dt / R;
      if (this.y > TOGGLE.y - R) { this.mode = 'seat'; this.t = 0; this.fx = this.x; this.fy = this.y; }
    }
    /* 스위치 왼쪽 자리에 맞춰 앉은 다음 오른쪽으로 민다 */
    seat() {
      const a = Math.min(1, this.t / .15), x0 = this.x; this.x = mix(this.fx, this.left(), a); this.y = mix(this.fy, TOGGLE.y, a); this.z = 3 * a; this.rot += (this.x - x0) / R;
      if (this.t > .34) { this.mode = 'knob'; this.goal = 1; }
    }
    left() { return TOGGLE.x - TOGGLE.w / 2 + TOGGLE.h / 2; }
    slide(v) { const x0 = this.x; this.on = v; this.x = this.left() + (TOGGLE.w - TOGGLE.h - 2.5) * ease(v); this.rot += (this.x - x0) / R; if (v === 1) this.done = true; }
  }

  /* ㅁ과 ㅅ: 비탈을 구르다가 바닥에 쌓인다. 물리는 pile.js */
  class Lump {
    constructor(ch, top) {
      const k = SIZE * six.PIECE, m = 1; this.ch = six.HULL[ch] ? ch : 'ㅁ'; this.k = six.PIECE; this.polys = six.HULL[this.ch].map(P => P.map(p => [p[0] * k, p[1] * k]));
      this.im = 1 / m; this.ii = 1 / (m * k * k * .17); this.mu = .32;
      this.x = 24 + Math.random() * 18; this.y = top; this.vx = (Math.random() - .3) * 20; this.vy = 70; this.rot = (Math.random() - .5) * 1.6; this.w = (Math.random() - .5) * 5; this.z = 0; this.mode = 'pile'; six.Pile.place(this);
    }
    /* 휴대폰 위로 넘친 글자는 옆으로 살짝 튀어 앞으로 떨어진다. 다가오며 커져도 창 옆으로 잘리지 않을 자리를 미리 겨눈다 */
    spill(dx) {
      const A = View.AIR, side = this.x < 50 ? -1 : 1, up = Math.max(-70, Math.min(this.vy, 0) - 40), T = (-up + Math.sqrt(up * up + 2 * G * Math.max(40, A.y + A.h - this.y))) / G, half = SIZE * .55 * (1 + T * GROW) + 5, z = dx * RISE * T;
      const to = Math.max(A.x + half - Math.min(0, z), Math.min(A.x + A.w - half - Math.max(0, z), this.x + side * 34 * T));
      this.mode = 'gone'; this.vx = (to - this.x) / T; this.vy = up; this.w = Math.max(-5, Math.min(5, this.w + side * 2.5));
    }
    step(dt, H) {
      if (this.mode === 'gone') { this.vy += G * dt; this.x += this.vx * dt; this.y += this.vy * dt; this.rot += this.w * dt; this.z += RISE * dt; this.age = (this.age || 0) + dt; if (this.y > View.AIR.y + View.AIR.h + SIZE) this.out = true; return; }
    }
  }

  Object.assign(Site.six, { G, SIZE, R, THICK, TOGGLE, CARDS, HOLE, RISE, GROW, mix, ease, pop, pose, PACE, ROLL, FALL, edge, Ball, Lump });
})();
