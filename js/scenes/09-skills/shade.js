/* 그림자의 끝이 어디에 있는가. 마우스가 있는 쪽, 손가락이 미는 쪽으로 그림자가 자란다.
   끝이 고리 가까이면 짧은 유리 그림자로 남고, 조금이라도 벗어나면 이름 아래까지 끝까지 내려가 역량의 모양이 맺힌다.
   중간에서 멈추지 않으므로 모양이 이름의 '령' 위에 서지 않는다 */
(() => {
  'use strict';
  const { still, clamp, ease } = Site.nine;

  const Shade = (() => {
    let s, O, R, x, y, vx = 0, vy = 0, tx, ty, px, py, held = false, woke = false, long = false, idle = 0, sway = 0, swing = 0;
    function place(scene) {
      const t = s ? [T(tx), reach()] : null; s = scene; O = s.rings[0]; R = O[2];
      x = tx = O[0] + s.rest[0] * R; y = ty = O[1] + s.rest[1] * R; vx = vy = 0; px = x; py = y; if (t && t[1] > .8) go(Math.round(t[0]));
    }
    const T = X => clamp(1 + 4 * (X - s.shadow.x + s.shadow.half) / (2 * s.shadow.half), 1, 5);
    const atX = n => s.shadow.x + s.shadow.half * (n - 3) / 2;
    const reach = () => Math.hypot(tx - O[0], ty - O[1]) / span(tx, ty);
    /* 그 방향으로 그림자가 다 자랐을 때의 길이 */
    function span(X, Y) { const hy = s.shadow.y - O[1], dy = Math.max(Y - O[1], hy * .3), e = clamp(O[0] + (X - O[0]) * hy / dy, s.shadow.x - s.shadow.half, s.shadow.x + s.shadow.half); return Math.hypot(e - O[0], hy); }
    /* 가리키는 자리를 그림자의 끝으로. 글자와 글이 있는 쪽으로는 넘지 않는다 */
    function aim(X, Y) {
      const hy = s.shadow.y - O[1], dy = Math.max(Y - O[1], hy * .5), e = clamp(O[0] + (X - O[0]) * hy / dy, s.shadow.x - s.shadow.half, s.shadow.x + s.shadow.half), l = Math.hypot(e - O[0], hy), q = Math.hypot(X - O[0], Y - O[1]);
      long = q > R * (long ? .95 : 1.3); const d = long ? l : Math.max(q, R * .5);
      tx = O[0] + (e - O[0]) / l * d; ty = O[1] + hy / l * d; woke = true; idle = 0;
    }
    function take() { held = true; px = x; py = y; }
    /* 손가락은 민 만큼 끝을 옮긴다. 아래로는 조금만 밀어도 길게 자란다 */
    function pull(dx, dy) {
      const m = s.shadow, hy = m.y - O[1]; px = clamp(px + dx * 1.05, m.x - m.half * 1.15, m.x + m.half * 1.15); py = clamp(py + (dy > 0 ? dy * 2 : dy * 1.6) + Math.abs(dx) * .9 * (py < m.y - 4 && dy > -.5 ? 1 : 0), O[1] - R * .5, m.y); aim(px, py);
    }
    function drop() { if (!held) return; held = false; if (reach() > .3) go(clamp(Math.round(T(tx + vx * .06)), 1, 5)); else home(); }
    function home() { tx = O[0] + s.rest[0] * R; ty = O[1] + s.rest[1] * R; woke = long = false; idle = 0; }
    /* 들어오는 동안에는 되감기 그림의 끝과 똑같은 처음 그림자로 기다린다 */
    function calm() { if (!woke) idle = 0; }
    function go(n) { tx = atX(clamp(n, 1, 5)); ty = s.shadow.y; woke = long = true; idle = 0; }
    function step(dt) {
      let gx = tx, gy = ty; idle += dt;
      /* 아직 아무도 만지지 않았으면 해가 천천히 기울듯 그림자가 스스로 조금 길어졌다 돌아온다 */
      if (!woke && !still.matches) { const q = (1 - Math.cos(Math.max(0, idle - .9) * 1.15)) / 2, a = -.9 + .75 * q, l = R * (.53 + 1.0 * q); gx = O[0] + Math.sin(a) * l; gy = O[1] + Math.cos(a) * l; }
      /* 두 모양 사이에서 멈추면 물방울이 끌리듯 가까운 역량으로 선다 */
      if (woke && !held && idle > .45 && reach() > .8) { const q = (gy - O[1]) / (s.shadow.y - O[1]); gx = O[0] + (atX(Math.round(T(O[0] + (gx - O[0]) / q))) - O[0]) * q; }
      /* 마우스 쪽으로 끝이 살짝 기운다. 옆 역량으로 넘어가지는 않는다 */
      swing += ((woke && long ? sway : 0) - swing) * Math.min(1, dt * 7); gx += swing * s.shadow.half * .09;
      if (still.matches) { x = gx; y = gy; }
      else { const k = held ? 70 : 34, c = held ? 16 : 11.6; for (let i = 0; i < 4; i++) { const h = dt / 4; vx += (k * (gx - x) - c * vx) * h; vy += (k * (gy - y) - c * vy) * h; x += vx * h; y += vy * h; } }
      const L = Math.hypot(x - O[0], y - O[1]), l = span(x, y), t = T(O[0] + (x - O[0]) * (s.shadow.y - O[1]) / Math.max(y - O[1], (s.shadow.y - O[1]) * .3)), i = Math.round(t), f = t - i;
      return { x, y, L, grow: ease(.80, .99, L / l), far: clamp(L / l, 0, 1.1), t: i + Math.sign(f) * .5 * Math.pow(Math.abs(f) * 2, 3), near: Math.abs(f), n: i };
    }
    return { place, aim, take, pull, drop, home, calm, go, step, get at() { return woke && reach() > .8 ? Math.round(T(tx)) : 0; }, get goal() { return this.at ? [atX(this.at), s.shadow.y] : null; }, get held() { return held; }, get idle() { return idle; }, tilt: v => { sway = clamp(v, -1, 1); } };
  })();

  Object.assign(Site.nine, { Shade });
})();
