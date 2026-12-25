/* 쌓여서 굴러다니는 ㅁ과 ㅅ: 딱딱한 물체 여러 개가 서로 부딪히고 기대는 작은 물리.
   좌표는 휴대폰 화면의 가로를 100으로 본 값, 아래가 +y, 시계 방향이 + */
(() => {
  'use strict';
  const { G, R } = Site.six;

  const PIECE = .68;   /* 스위치에 앉는 ㅇ보다 조금 작게 */
  const HULL = {
    ㅁ: [[[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]],
    ㅅ: [[[-.158, -.5], [0, -.5], [0, .115], [-.185, .47], [-.525, .47]], [[0, -.5], [.158, -.5], [.525, .47], [.185, .47], [0, .115]]]
  };
  const Pile = (() => {
    const cross = (ax, ay, bx, by) => ax * by - ay * bx;
    /* 물체의 꼭짓점과 바깥 방향을 지금 자리로 옮긴다 */
    function place(b) {
      const c = Math.cos(b.rot), s = Math.sin(b.rot); let l = 1e9, r = -1e9, t = 1e9, d = -1e9;
      b.world = b.polys.map(P => P.map(p => { const x = b.x + p[0] * c - p[1] * s, y = b.y + p[0] * s + p[1] * c; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); d = Math.max(d, y); return [x, y]; })); b.box = [l, t, r, d];
    }
    const solid = (pts, extra = {}) => { const b = { polys: [pts], x: 0, y: 0, rot: 0, vx: 0, vy: 0, w: 0, im: 0, ii: 0, mu: .4, ...extra }; place(b); return b; };
    const rect = (x, y, w, h, a, extra) => { const c = Math.cos(a), s = Math.sin(a); return solid([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(p => [x + p[0] * c - p[1] * s, y + p[0] * s + p[1] * c]), extra); };

    /* A의 변 가운데 B가 가장 덜 파고든 변 */
    function gap(A, B) {
      let best = -1e9, at = 0, N;
      for (let i = 0; i < A.length; i++) {
        const p = A[i], q = A[(i + 1) % A.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (q[1] - p[1]) / l, ny = -(q[0] - p[0]) / l; let m = 1e9;
        for (const v of B) m = Math.min(m, (v[0] - p[0]) * nx + (v[1] - p[1]) * ny);
        if (m > best) { best = m; at = i; N = [nx, ny]; if (best > 0) break; }
      }
      return { d: best, i: at, n: N };
    }
    /* 두 볼록한 조각이 닿은 점들. n은 A에서 B로 */
    function touch(A, B) {
      const a = gap(A, B); if (a.d > 0) return null; const b = gap(B, A); if (b.d > 0) return null;
      const flip = b.d > a.d + .02, R = flip ? B : A, O = flip ? A : B, f = flip ? b : a, p = R[f.i], q = R[(f.i + 1) % R.length], n = f.n;
      let k = 0, low = 1e9;
      for (let i = 0; i < O.length; i++) { const u = O[i], v = O[(i + 1) % O.length], l = Math.hypot(v[0] - u[0], v[1] - u[1]), d = ((v[1] - u[1]) * n[0] - (v[0] - u[0]) * n[1]) / l; if (d < low) { low = d; k = i; } }
      const tx = -n[1], ty = n[0], t0 = p[0] * tx + p[1] * ty, t1 = q[0] * tx + q[1] * ty, lo = Math.min(t0, t1), hi = Math.max(t0, t1);
      let u = O[k], v = O[(k + 1) % O.length]; const su = u[0] * tx + u[1] * ty, sv = v[0] * tx + v[1] * ty, cut = s => { const m = Math.max(0, Math.min(1, (s - su) / (sv - su || 1e-9))); return [u[0] + (v[0] - u[0]) * m, u[1] + (v[1] - u[1]) * m]; };
      const pts = [su < lo ? cut(lo) : su > hi ? cut(hi) : u, sv < lo ? cut(lo) : sv > hi ? cut(hi) : v], out = [];
      for (const c of pts) { const d = (c[0] - p[0]) * n[0] + (c[1] - p[1]) * n[1]; if (d <= 0) out.push({ x: c[0], y: c[1], d: -d }); }
      return { n: flip ? [-n[0], -n[1]] : n, pts: out };
    }
    function round(P, c) {   /* 조각과 굴러가는 ㅇ. n은 조각에서 ㅇ으로 */
      const g = gap(P, [[c.x, c.y]]); if (g.d > c.r) return null; const p = P[g.i], q = P[(g.i + 1) % P.length], ex = q[0] - p[0], ey = q[1] - p[1], u = Math.max(0, Math.min(1, ((c.x - p[0]) * ex + (c.y - p[1]) * ey) / (ex * ex + ey * ey)));
      const X = p[0] + ex * u, Y = p[1] + ey * u, l = Math.hypot(c.x - X, c.y - Y); if (g.d > 0 && l > c.r) return null;
      const n = g.d > 0 && l ? [(c.x - X) / l, (c.y - Y) / l] : g.n; return { n, pts: [{ x: X, y: Y, d: g.d > 0 ? c.r - l : c.r - g.d }] };
    }
    const near = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

    function step(list, still, ball, dt, bang) {
      const C = [], all = list;
      for (const b of all) { b.vy += G * dt; place(b); }
      const add = (a, b, m) => { if (m) for (const p of m.pts) { const c = { a, b, n: m.n, x: p.x, y: p.y, d: p.d, jn: 0, jt: 0 }; const rax = p.x - a.x, ray = p.y - a.y, rbx = p.x - b.x, rby = p.y - b.y, [nx, ny] = m.n, na = cross(rax, ray, nx, ny), nb = cross(rbx, rby, nx, ny), ta = cross(rax, ray, -ny, nx), tb = cross(rbx, rby, -ny, nx);
        Object.assign(c, { rax, ray, rbx, rby, mn: 1 / (a.im + b.im + na * na * a.ii + nb * nb * b.ii), mt: 1 / (a.im + b.im + ta * ta * a.ii + tb * tb * b.ii), mu: Math.sqrt(a.mu * b.mu) });
        const v = (b.vx - b.w * rby - a.vx + a.w * ray) * nx + (b.vy + b.w * rbx - a.vy - a.w * rax) * ny; c.bias = Math.max(0, p.d - .12) * .18 / dt; c.back = v < -45 ? -v * .22 : 0; if (v < -30 && bang) bang(b.im ? b : a, -v); C.push(c); } };
      for (let i = 0; i < all.length; i++) {
        const a = all[i];
        for (const s of still) if (near(a.box, s.box)) for (const P of a.world) add(s, a, touch(s.world[0], P));
        for (let j = i + 1; j < all.length; j++) { const b = all[j]; if (near(a.box, b.box)) for (const P of a.world) for (const Q of b.world) add(a, b, touch(P, Q)); }
        if (ball && near(a.box, [ball.x - ball.r, ball.y - ball.r, ball.x + ball.r, ball.y + ball.r])) for (const P of a.world) { const m = round(P, ball); if (m) add(a, ball, m); }
      }
      for (let k = 0; k < 10; k++) for (const c of C) {
        const { a, b, n } = c, nx = n[0], ny = n[1]; let dx = b.vx - b.w * c.rby - a.vx + a.w * c.ray, dy = b.vy + b.w * c.rbx - a.vy - a.w * c.rax;
        let j = c.mn * (-(dx * nx + dy * ny) + Math.max(c.bias, c.back)), o = c.jn; c.jn = Math.max(0, o + j); j = c.jn - o; push(c, nx * j, ny * j);
        dx = b.vx - b.w * c.rby - a.vx + a.w * c.ray; dy = b.vy + b.w * c.rbx - a.vy - a.w * c.rax; j = -c.mt * (dx * -ny + dy * nx); o = c.jt; const m = c.mu * c.jn; c.jt = Math.max(-m, Math.min(m, o + j)); j = c.jt - o; push(c, -ny * j, nx * j);
      }
      for (const b of all) { const q = Math.hypot(b.vx, b.vy); if (q > 420) { b.vx *= 420 / q; b.vy *= 420 / q; } if (b.y < 12) b.vy = Math.max(-105, b.vy); b.w = Math.max(-16, Math.min(16, b.w * (1 - .35 * dt))); if (!(q < 2.2 && Math.abs(b.w) < .10)) { b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.w * dt; } }
    }
    function push(c, x, y) { const { a, b } = c; a.vx -= x * a.im; a.vy -= y * a.im; a.w -= cross(c.rax, c.ray, x, y) * a.ii; b.vx += x * b.im; b.vy += y * b.im; b.w += cross(c.rbx, c.rby, x, y) * b.ii; }
    return { step, rect, solid, place };
  })();

  Object.assign(Site.six, { PIECE, HULL, Pile });
})();
