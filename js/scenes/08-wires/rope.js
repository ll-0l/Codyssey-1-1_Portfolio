/* 전선 한 가닥의 움직임. 한쪽 끝은 갈래에, 다른 끝은 플러그에 묶여 있고 그 사이가 늘어지고 출렁인다. 단위는 그림의 픽셀 */
(() => {
  'use strict';
  const N = 25, M = 48, TURN = .8, SOFT = 8;   // N: 움직임을 세는 마디, M: 그릴 곡선의 마디, TURN: 전선 굵기만큼 가는 동안 꺾일 수 있는 각도(라디안), SOFT: 천을 감은 전선의 처음 뻣뻣함(2의 몇 제곱)

  class Rope {
    // lead: 곧게 나와 휘는 데 쓰는 길이, deep: 입구 안쪽으로 들어간 길이, bow: 처음 늘어진 쪽
    constructor(from, fromDir, to, toDir, length, lead, deep, bow = [0, 20]) {
      this.from = from; this.fromDir = fromDir; this.lead = lead; this.deep = deep; this.length = length; this.curl = 0; this.sway = 1; this.phase = Math.random() * 6;
      this.p = Array.from({length: N}, (_, i) => { const k = i / (N - 1); return {x: from.x + (to.x - from.x) * k + Math.sin(Math.PI * k) * bow[0], y: from.y + (to.y - from.y) * k + Math.sin(Math.PI * k) * bow[1], ox: 0, oy: 0}; });
      this.p.forEach((q) => { q.ox = q.x; q.oy = q.y; });
      for (let i = 0; i < 160; i++) this.step(to, toDir, .3);
    }

    // to: 플러그 꼬리 자리, toDir: 꼬리가 뻗는 쪽
    step(to, toDir, gravity) {
      this.to = to; this.toDir = toDir;
      const p = this.p, gap = Math.hypot(to.x - this.from.x, to.y - this.from.y), seg = Math.max(this.length, gap * 1.015) / (N - 1);
      for (let i = 2; i < N - 2; i++) { const q = p[i], vx = (q.x - q.ox) * .93, vy = (q.y - q.oy) * .93; q.ox = q.x; q.oy = q.y; q.x += vx; q.y += vy + gravity; }
      for (let k = 0; k < 14; k++) {
        this.pin(p[0], this.from, this.fromDir, 0); this.aim(p[1], seg, 1); this.aim(p[2], seg * 2, .4);
        this.pin(p[N - 1], to, toDir, 0); this.aimEnd(p[N - 2], to, toDir, seg);
        for (let i = 1; i < N - 2; i++) this.link(p[i], p[i + 1], seg, true, i < N - 2);
        for (const [far, stiff] of [[2, .35], [4, .3], [7, .25], [10, .12]]) for (let i = 1; i < N - 1 - far; i++) this.link(p[i], p[i + far], seg * far * .985, true, i + far < N - 1, stiff);   // 천을 감은 전선이라 급하게 꺾이지 않는다
        this.ahead();
      }
    }

    // 늘어진 전선이 깔때기 옆이나 뒤로 돌아가지 않게 입구 앞쪽으로 민다
    ahead() {
      const {from, fromDir: D, lead} = this, near = lead * .3;
      for (let i = 3; i < N - 2; i++) { const q = this.p[i], x = q.x - from.x, y = q.y - from.y, s = x * D.x + y * D.y, side = Math.abs(x * D.y - y * D.x); if (s < near && side < lead * 1.6) { const f = (near - s) * .5; q.x += D.x * f; q.y += D.y * f; } }
    }

    // 갈래에서 나오는 첫 두 마디는 깔때기가 바라보는 쪽으로 곧게 나온 다음에 휜다
    aim(q, d, k) { q.x += (this.from.x + this.fromDir.x * d - q.x) * k; q.y += (this.from.y + this.fromDir.y * d - q.y) * k; q.ox = q.x; q.oy = q.y; }

    aimEnd(q, to, dir, seg) { q.x += (to.x + dir.x * seg - q.x) * .8; q.y += (to.y + dir.y * seg - q.y) * .8; q.ox = q.x; q.oy = q.y; }

    pin(q, at, dir, d) { q.x = q.ox = at.x + dir.x * d; q.y = q.oy = at.y + dir.y * d; }

    link(a, b, want, moveA, moveB, stiff = 1) {
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = (d - want) / d * stiff / ((moveA + moveB) || 1);
      if (stiff < 1 && d > want) return;
      if (moveA) { a.x += dx * f; a.y += dy * f; }
      if (moveB) { b.x -= dx * f; b.y -= dy * f; }
    }

    // 부드러운 곡선 위의 점들. 정리되기 전에는 고리 모양으로 감긴 버릇이 남아 있다
    curve(step, now) {
      const {p, from, fromDir: D, deep} = this, dense = [];
      for (let i = 0; i < N - 1; i++) {
        const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(N - 1, i + 2)];
        for (let j = 0; j < 8; j++) {
          const t = j / 8, u = (i + t) / (N - 1), w = Math.sin(Math.PI * u) ** 2 * this.curl, h = u * Math.PI * 2 * this.turns + this.phase + Math.sin(now / 2600 + this.phase) * .18;
          dense.push({x: cat(a.x, b.x, c.x, d.x, t) + Math.cos(h) * w, y: cat(a.y, b.y, c.y, d.y, t) + Math.sin(h) * w});
        }
      }
      dense.push({x: p[N - 1].x, y: p[N - 1].y});
      const q = this.bend(dense), line = [{x: from.x - D.x * deep, y: from.y - D.y * deep}];
      for (let i = 0; i < M; i++) for (let j = 0; j < 6; j++) { const a = q[i ? i - 1 : M + 1], b = q[i], c = q[i + 1], d = q[i + 2 > M ? M + 2 : i + 2]; line.push({x: cat(a.x, b.x, c.x, d.x, j / 6), y: cat(a.y, b.y, c.y, d.y, j / 6)}); }
      line.push(q[M]);
      const out = even(line, step);
      for (let i = 0; i < out.length; i++) { const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)]; out[i].a = Math.atan2(b.y - a.y, b.x - a.x); }
      return out;
    }

    // 입구에서는 깔때기가 바라보는 쪽으로, 플러그에서는 꼬리가 뻗은 쪽으로 나오는 둥근 곡선(base)을 먼저 정하고, 거기에 늘어지고 출렁이는 모양을 얹는다.
    // TURN보다 급하게 꺾이면 그 자리에서 얹은 모양을 덜어 base에 가까워진다. base는 늘 둥글어서, 어디로 얼마나 빨리 끌어도 접히거나 입구 밖으로 넘치지 않는다
    bend(want) {
      const {from, fromDir: D, to, lead} = this, long = length(want), h = long / M, tight = TURN / (lead / 5), {base, E} = this.arc(tight);
      const t = even(want, h * .9999).slice(0, M + 1); while (t.length <= M) t.push(to); t[0] = from; t[M] = to;
      const a = {x: from.x - D.x * h, y: from.y - D.y * h}, z = {x: to.x - E.x * h, y: to.y - E.y * h}, hold = t.map((_, i) => { const k = Math.min(1, Math.min(i, M - i) * h / Math.min(lead, long * .4)); return k * k * (3 - 2 * k); });   // 두 끝에 가까울수록 움직임보다 끝의 방향을 따른다
      const soft = settle(t, hold, 2 ** SOFT, a, z), mix = (w) => soft.map((o, i) => ({x: base[i].x + (o.x - base[i].x) * w, y: base[i].y + (o.y - base[i].y) * w}));
      this.sway = Math.min(1, this.sway + .03); let q = mix(this.sway);
      while (this.sway > 0 && sharpest(q) > tight) { this.sway = Math.max(0, this.sway - .04); q = mix(this.sway); }
      // 모양이 한 장면 만에 크게 바뀌면 앞 모양에서 이어지게 따라간다
      const late = this.last?.map((o, i) => { const k = i / M, e = hold[i]; return {x: (o.x - q[i].x - (this.last[M].x - to.x) * k) * e, y: (o.y - q[i].y - (this.last[M].y - to.y) * k) * e}; });
      if (late && Math.max(...late.map((d) => Math.hypot(d.x, d.y))) > lead * .15 + 1.5 * Math.hypot(this.last[M].x - to.x, this.last[M].y - to.y)) for (const k of [.8, .6, .4, .2]) { const r = q.map((o, i) => ({x: o.x + late[i].x * k, y: o.y + late[i].y * k})); if (sharpest(r) < tight * 1.5) { q = r; break; } }
      this.last = q;
      return [...q, {x: 2 * q[0].x - q[1].x, y: 2 * q[0].y - q[1].y}, {x: 2 * q[M].x - q[M - 1].x, y: 2 * q[M].y - q[M - 1].y}];
    }

    // 두 끝을 잇는 가장 둥근 곡선. 꼬리 방향 그대로는 너무 급하게 꺾이면, 고무 꼬리가 휘듯 전선이 나오는 방향을 둥글어질 때까지 돌린다
    arc(tight) {
      const {from, fromDir: D, to, toDir} = this, x = to.x - from.x, y = to.y - from.y, gap = Math.hypot(x, y) || 1, c = Math.atan2(y, x), start = wrap(Math.atan2(D.y, D.x) - c), end = wrap(Math.atan2(-toDir.y, -toDir.x) - c), turn = wrap(-.6 * start - end);
      let best = null;
      for (let k = 0; k <= 16; k++) {
        const b = c + end + turn * k / 16, E = {x: -Math.cos(b), y: -Math.sin(b)}; let here = null;
        for (const r of REACH) { const line = hermite(from, D, to, E, gap * r), bent = sharpest(line); if (!here || bent < here.bent) here = {line, bent, E}; }
        if (!best || here.bent < best.bent) best = here;
        if (here.bent < tight * .9) break;
      }
      return {base: even(best.line, length(best.line) / M * .9999).slice(0, M).concat([to]), E: best.E};
    }
  }

  const REACH = [1, 1.15, 1.3, 1.5, 1.75, 2.05, 2.4, 2.8, 3.3, 4];   // 끝의 방향으로 뻗는 힘. 두 끝 거리의 몇 배
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const cat = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  const length = (line) => line.reduce((sum, q, i) => (i ? sum + Math.hypot(q.x - line[i - 1].x, q.y - line[i - 1].y) : 0), 0);

  // 곡선 위에 같은 간격으로 다시 놓은 점들
  function even(line, step) {
    const out = []; let left = 0;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], l = Math.hypot(b.x - a.x, b.y - a.y); if (!l) continue;
      while (left <= l) { const k = left / l; out.push({x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k}); left += step; }
      left -= l;
    }
    return out;
  }

  // 두 끝의 자리와 방향을 잇는 곡선
  function hermite(a, D, b, E, r) {
    return Array.from({length: M + 1}, (_, i) => { const t = i / M, u = r * t * (1 - t) * (1 - t), v = r * t * t * (1 - t), k = t * t * (3 - 2 * t); return {x: a.x + (b.x - a.x) * k + D.x * u + E.x * v, y: a.y + (b.y - a.y) * k + D.y * u + E.y * v}; });
  }

  // 가장 급하게 꺾인 곳의 굽은 정도(길이 1마다 꺾인 라디안)
  function sharpest(q) {
    let most = 0;
    for (let i = 1; i < q.length - 1; i++) { const ux = q[i].x - q[i - 1].x, uy = q[i].y - q[i - 1].y, vx = q[i + 1].x - q[i].x, vy = q[i + 1].y - q[i].y; most = Math.max(most, Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)) * 2 / (Math.hypot(ux, uy) + Math.hypot(vx, vy) || 1)); }
    return most;
  }

  // want에서 멀어지는 만큼과 꺾이는 만큼(k배)을 더한 값이 가장 작은 곡선. 두 끝과 그 바깥 한 점(a, z)은 움직이지 않는다. 다섯 줄짜리 띠 행렬을 바로 푼다
  function settle(want, hold, k, a, z) {
    const n = M - 1, at = (i) => (i < 0 ? a : i > M ? z : want[i]), d0 = new Float64Array(n), d1 = new Float64Array(n), d2 = new Float64Array(n), X = new Float64Array(n), Y = new Float64Array(n);
    for (let i = 0; i < n; i++) { d0[i] = hold[i + 1] + 1e-6; X[i] = d0[i] * want[i + 1].x; Y[i] = d0[i] * want[i + 1].y; }
    for (let j = 0; j <= M; j++) for (const [u, cu] of ROWS) {
      const i = j + u; if (i < 1 || i > n) continue;
      for (const [v, cv] of ROWS) { const o = j + v, c = k * cu * cv; if (o < 1 || o > n) { X[i - 1] -= c * at(o).x; Y[i - 1] -= c * at(o).y; } else if (o === i) d0[i - 1] += c; else if (o === i + 1) d1[i - 1] += c; else if (o === i + 2) d2[i - 1] += c; }
    }
    for (let i = 0; i < n; i++) {
      if (i + 1 < n) { const f = d1[i] / d0[i]; d0[i + 1] -= f * d1[i]; if (i + 2 < n) d1[i + 1] -= f * d2[i]; X[i + 1] -= f * X[i]; Y[i + 1] -= f * Y[i]; }
      if (i + 2 < n) { const f = d2[i] / d0[i]; d0[i + 2] -= f * d2[i]; X[i + 2] -= f * X[i]; Y[i + 2] -= f * Y[i]; }
    }
    for (let i = n - 1; i >= 0; i--) for (const V of [X, Y]) V[i] = (V[i] - (i + 1 < n ? d1[i] * V[i + 1] : 0) - (i + 2 < n ? d2[i] * V[i + 2] : 0)) / d0[i];
    return want.map((q, i) => (i < 1 || i > n ? q : {x: X[i - 1], y: Y[i - 1]}));
  }
  const ROWS = [[-1, 1], [0, -2], [1, 1]];

  Object.assign(Site.eight, { Rope });
})();
