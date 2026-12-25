/* 유리 조각의 자리와 움직임. 덮인 자리로 돌아가려는 힘 + 손끝에서 밀려나는 힘 */
(() => {
  'use strict';
  const Shards = (() => {
    const random = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

    // 크기가 제각각인 다이아몬드를 빈틈없이 맞춘다.
    // 화면을 비스듬한 작은 칸(반너비 h, 반높이 k)으로 나누면 n×n칸 묶음이 곧 n배 다이아몬드가 된다.
    // 큰 조각(big)을 먼저 흩어 놓고, 남은 자리를 작은 조각(fill)으로 채운다. 이웃한 조각끼리는 되도록 크기가 다르다
    function mosaic({ size: [W, H], mosaic: { h, k, x0, y0, big, fill, seed, gap = 0, ragged }, head, only }) {
      const rnd = random(seed), list = [], taken = new Map(), id = (u, v) => `${u},${v}`;
      const spot = (u, v, n) => [x0 + (u - v) * h, y0 + (u + v + n) * k];
      const inside = (u, v) => {                     // 이 칸에 유리를 둘 수 있는지: 메뉴 아래이고, 덮을 자리 안쪽
        const [x, y] = spot(u, v, 1);
        const wave = (Math.sin(x / h * .55 + seed) + Math.sin(y / k * .5 + x / h * .23) + 1) * ragged;     // 가장자리가 반듯하지 않게
        return y - k > head + (only ? 0 : Math.max(wave, 0)) && y - k < H && x + h > 0 && x - h < W && (!only || only.some(([l, t, r, d]) => Math.min(x - l, r - x, y - t, d - y) > wave));
      };
      const cells = [], span = Math.ceil(H / k + W / h);
      for (let u = -span; u < span; u++) for (let v = -span; v < span; v++) if (inside(u, v)) cells.push([u, v]);
      const free = new Set(cells.map(([u, v]) => id(u, v)));
      const each = (u, v, n, tell) => { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (tell(u + i, v + j) === false) return false; return true; };
      const fits = (u, v, n) => each(u, v, n, (p, q) => free.has(id(p, q)));
      const touches = (u, v, n) => { for (let i = -1; i <= n; i++) for (const [p, q] of [[u + i, v - 1], [u + i, v + n], [u - 1, v + i], [u + n, v + i]]) if (taken.get(id(p, q)) === n) return true; return false; };
      const lay = (u, v, n) => {
        each(u, v, n, (p, q) => { free.delete(id(p, q)); taken.set(id(p, q), n); });
        if (gap && n === 1 && rnd() < gap) return;
        const [x, y] = spot(u, v, n), w = n * h;
        list.push({ n, hx: x, hy: y, w: w * .985, h: n * k * .985, r0: (rnd() - .5) * .035, tx: (rnd() - .5) * .34, ty: (rnd() - .5) * .34, k: rnd(), k2: rnd(), heavy: (w / h / 4) ** .5 });
      };
      for (const n of big) for (let t = 0; t < 90; t++) {
        const [u, v] = cells[Math.floor(rnd() * cells.length)];
        if (fits(u, v, n) && !touches(u, v, n)) { lay(u, v, n); break; }
      }
      for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
      for (const [n, share] of fill) for (const [u, v] of cells) if (rnd() < share && fits(u, v, n) && !touches(u, v, n)) lay(u, v, n);
      for (const n of [3, 2, 1]) for (const [u, v] of cells) if (fits(u, v, n)) lay(u, v, n);     // 남은 틈
      return list;
    }

    function create(cfg) {
      const items = mosaic(cfg).map((s) => ({ ...s, x: s.hx, y: s.hy, r: s.r0, vx: 0, vy: 0, vr: 0, f: 1, loose: 0 }));
      const [W, H] = cfg.size, U = cfg.unit, data = new Float32Array(items.length * 8);
      const perch = cfg.perch || [];                 // 이름이 드러난 뒤 가장자리에 남는 몇 조각의 자리
      items.forEach((s) => { s.rest = null; });
      const tiny = items.filter((s) => s.n === 2 || s.n === 3);
      perch.forEach((q, i) => { tiny[Math.floor((i + .5) / perch.length * tiny.length)].rest = q; });
      let open = false;

      return {
        data, count: items.length,
        get open() { return open; },
        over: (at) => items.some((s) => Math.abs(at.x - s.x) / s.w + Math.abs(at.y - s.y) / s.h < 1.15),     // 손끝 아래에 유리가 있는지
        reveal(value, at, instant) {
          open = value;
          for (const s of items) {
            const dx = s.x - at.x, dy = s.y - at.y, d = Math.hypot(dx, dy) || 1;
            if (open) { const e = (cfg.burst || 26) * U * (.55 + s.k) / (1 + d / (520 * U)) / s.heavy; s.vx += dx / d * e; s.vy += dy / d * e; s.vr += (s.k2 - .5) * .22; }
            const far = Math.max(W, H) * (.75 + s.k * .5), an = Math.atan2(s.hy - at.y, s.hx - at.x) + (s.k2 - .5) * .7;
            s.ox = s.rest ? s.rest[0] : s.hx + Math.cos(an) * far; s.oy = s.rest ? s.rest[1] : s.hy + Math.sin(an) * far; s.or = s.r0 + (s.k2 - .5) * (s.rest ? .5 : 2.6);
            if (instant) { s.x = open ? s.ox : s.hx; s.y = open ? s.oy : s.hy; s.r = open ? s.or : s.r0; s.vx = s.vy = s.vr = 0; }
          }
        },
        step(dt, hand) {                             // 움직임이 남아 있으면 true
          let live = false; const reach = cfg.reach * U;
          items.forEach((s, i) => {
            const gx = open ? s.ox : s.hx, gy = open ? s.oy : s.hy, gr = open ? s.or : s.r0, pull = open ? (s.rest ? .012 : .0035) : (.010 + s.k * .008) * (1 - .8 * s.loose);   // 끌어 놓은 조각은 잠시 머물다 천천히 돌아온다
            s.loose *= Math.pow(.985, dt);
            let ax = (gx - s.x) * pull, ay = (gy - s.y) * pull, ar = (gr - s.r) * .02;
            if (hand) {
              const dx = s.x - hand.x, dy = s.y - hand.y, d = Math.hypot(dx, dy) || 1;
              if (d < reach) { const e = (1 - d / reach) ** 1.3 * (hand.held ? 8 : 11) * U / s.heavy * (hand.power ?? 1); ax += dx / d * e; ay += dy / d * e; ar += (s.k2 - .5) * .05 * (1 - d / reach); }
              if (hand.held && d < reach * 1.15) {   // 누른 채 끌면 가까운 조각부터 손끝의 빠르기를 따라간다
                const w = (1 - d / (reach * 1.15)) ** .7 / s.heavy, k = 1 - Math.pow(1 - Math.min(w * .5, .9), dt), cap = 60 * U;
                s.vx += (Math.max(-cap, Math.min(cap, hand.vx)) * 1.1 - s.vx) * k * (hand.vx ? 1 : 0); s.vy += (Math.max(-cap, Math.min(cap, hand.vy)) * 1.1 - s.vy) * k * (hand.vy ? 1 : 0);
                s.loose = Math.max(s.loose, Math.min(w * 1.6, 1));
                s.vr += (dx * hand.vy - dy * hand.vx) / (d * d + 400 * U) * .02 * k;
              }
            }
            const drag = Math.pow(.87, dt);
            s.vx = (s.vx + ax * dt) * drag; s.vy = (s.vy + ay * dt) * drag; s.vr = (s.vr + ar * dt) * drag;
            s.x += s.vx * dt; s.y += s.vy * dt; s.r += s.vr * dt;
            const away = Math.hypot(s.x - s.hx, s.y - s.hy), z = 1 - Math.min(away / (900 * U), .35);
            if (Math.abs(s.vx) + Math.abs(s.vy) > .02 * U || Math.abs(s.vr) > .0004) live = true;
            const small = s.rest && open ? .8 : 1; s.f += (small - s.f) * .06 * dt;
            data.set([s.x, s.y, s.w * z * s.f, s.h * z * s.f, s.r, s.tx + s.vx * .012 / U, s.ty + s.vy * .012 / U, 1], i * 8);
          });
          return live;
        }
      };
    }
    return { create };
  })();
  Site.welcome.Shards = Shards;
})();
