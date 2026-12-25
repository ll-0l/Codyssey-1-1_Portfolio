/* 전선 한 가닥의 움직임. 한쪽 끝은 갈래에, 다른 끝은 플러그에 묶여 있고 그 사이가 늘어지고 출렁인다. 단위는 그림의 픽셀 */
(() => {
  'use strict';
  const N = 25;

  class Rope {
    constructor(from, fromDir, to, toDir, length) {
      this.from = from; this.fromDir = fromDir; this.length = length; this.curl = 0; this.phase = Math.random() * 6;
      this.p = Array.from({length: N}, (_, i) => { const k = i / (N - 1); return {x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k + Math.sin(Math.PI * k) * 20, ox: 0, oy: 0}; });
      this.p.forEach((q) => { q.ox = q.x; q.oy = q.y; });
      for (let i = 0; i < 160; i++) this.step(to, toDir, .3);
    }

    // to: 플러그 꼬리 자리, toDir: 꼬리가 뻗는 쪽
    step(to, toDir, gravity) {
      const p = this.p, gap = Math.hypot(to.x - this.from.x, to.y - this.from.y), seg = Math.max(this.length, gap * 1.015) / (N - 1);
      for (let i = 2; i < N - 2; i++) { const q = p[i], vx = (q.x - q.ox) * .93, vy = (q.y - q.oy) * .93; q.ox = q.x; q.oy = q.y; q.x += vx; q.y += vy + gravity; }
      for (let k = 0; k < 14; k++) {
        this.pin(p[0], this.from, this.fromDir, 0); this.aim(p[1], seg);
        this.pin(p[N - 1], to, toDir, 0); this.aimEnd(p[N - 2], to, toDir, seg);
        for (let i = 1; i < N - 2; i++) this.link(p[i], p[i + 1], seg, true, i < N - 2);
        for (const [far, stiff] of [[2, .35], [4, .3], [7, .25], [10, .12]]) for (let i = 1; i < N - 1 - far; i++) this.link(p[i], p[i + far], seg * far * .985, true, i + far < N - 1, stiff);   // 천을 감은 전선이라 급하게 꺾이지 않는다
      }
    }

    // 갈래에서 나오는 첫 마디는 느슨하게만 방향을 지킨다
    aim(q, seg) { q.x += (this.from.x + this.fromDir.x * seg - q.x) * .5; q.y += (this.from.y + this.fromDir.y * seg - q.y) * .5; q.ox = q.x; q.oy = q.y; }

    aimEnd(q, to, dir, seg) { q.x += (to.x + dir.x * seg - q.x) * .8; q.y += (to.y + dir.y * seg - q.y) * .8; q.ox = q.x; q.oy = q.y; }

    pin(q, at, dir, d) { q.x = q.ox = at.x + dir.x * d; q.y = q.oy = at.y + dir.y * d; }

    link(a, b, want, moveA, moveB, stiff = 1) {
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = (d - want) / d * stiff / ((moveA + moveB) || 1);
      if (stiff < 1 && d > want) return;
      if (moveA) { a.x += dx * f; a.y += dy * f; }
      if (moveB) { b.x -= dx * f; b.y -= dy * f; }
    }

    // 마디가 꺾여 보이지 않게 이웃한 마디끼리 고르게 편다
    soft() {
      let p = this.p.map(({x, y}) => ({x, y}));
      for (let k = 0; k < 16; k++) p = p.map((q, i) => (i < 1 || i > N - 2 ? q : {x: q.x * .4 + (p[i - 1].x + p[i + 1].x) * .3, y: q.y * .4 + (p[i - 1].y + p[i + 1].y) * .3}));
      return p;
    }

    // 부드러운 곡선 위의 점들. 정리되기 전에는 고리 모양으로 감긴 버릇이 남아 있다
    curve(step, now) {
      const p = this.soft(), dense = [];
      for (let i = 0; i < N - 1; i++) {
        const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(N - 1, i + 2)];
        for (let j = 0; j < 8; j++) {
          const t = j / 8, u = (i + t) / (N - 1), w = Math.sin(Math.PI * u) ** 2 * this.curl, h = u * Math.PI * 2 * this.turns + this.phase + Math.sin(now / 2600 + this.phase) * .18;
          dense.push({x: cat(a.x, b.x, c.x, d.x, t) + Math.cos(h) * w, y: cat(a.y, b.y, c.y, d.y, t) + Math.sin(h) * w});
        }
      }
      dense.push({x: p[N - 1].x, y: p[N - 1].y});
      const out = []; let left = 0;
      for (let i = 1; i < dense.length; i++) {
        const a = dense[i - 1], b = dense[i], l = Math.hypot(b.x - a.x, b.y - a.y); if (!l) continue;
        while (left <= l) { const k = left / l; out.push({x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k}); left += step; }
        left -= l;
      }
      for (let i = 0; i < out.length; i++) { const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)]; out[i].a = Math.atan2(b.y - a.y, b.x - a.x); }
      return out;
    }
  }

  const cat = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);

  Object.assign(Site.eight, { Rope });
})();
