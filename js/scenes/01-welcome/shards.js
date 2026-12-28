/* 유리 조각의 자리와 움직임. 덮인 자리로 돌아가려는 힘 + 손끝에서 밀려나는 힘 */
(() => {
  'use strict';
  const Shards = (() => {
    const random = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

    /* 한 점을 맞아 깨진 판유리(pane.js)에서 이름 둘레의 조각만 가져온다. 세로 화면에서는 판을 돌려 쓴다 */
    function pick({ unit: U, pane: { hit, turn, keep, scale }, head, only, size: [W, H] }) {
      const { hit: from, shards } = Site.welcome.PANE, rnd = random(1027), cos = Math.cos(turn), sin = Math.sin(turn), spread = (v) => (rnd() - .5) * 2 * v;
      const room = (x, y) => Math.max(...only.map(([l, t, r, d]) => Math.min(x - l, r - x, y - t, d - y)));       // 덮을 자리 안으로 들어온 깊이
      return shards.map(([px, py, hw, hh, area], i) => {
        const dx = (px - from[0]) * scale, dy = (py - from[1]) * scale, big = Math.sqrt(area) * scale / U;
        const x = hit[0] + dx * cos - dy * sin, y = hit[1] + dx * sin + dy * cos, d = Math.hypot(x - hit[0], y - hit[1]) || 1;
        // 가장자리 조각은 저마다 조금씩 빠져나오고 틀어져 끝이 가지런하지 않다. 위쪽은 메뉴와 나란해 보이기 쉬워 더 많이 어긋난다
        const rim = Math.min(Math.max(1 - room(x, y) / (95 * U), 0), 1) * (y < hit[1] ? 1 : .6), out = rim * (rnd() ** 1.4 * 52 - 12) * U;
        return { hx: x + (x - hit[0]) / d * out, hy: y + (y - hit[1]) / d * out, w: hw * scale, h: hh * scale, r0: turn + rim * spread(.2), tx: 0, ty: 0, k: rnd(), k2: rnd(), heavy: Math.max(.35, (big / 90) ** .5),
          home: [px, py, hw, i + 1], big, full: area / (hw * hh * 4), high: Math.abs(hw * sin) * scale + Math.abs(hh * cos) * scale };
      }).map((s) => ({ ...s, hy: Math.max(s.hy, head + s.high * .96 + rnd() * 26 * U) }))                            // 메뉴에 닿지 않게
        .filter((s) => s.hy - s.high * .9 > head && room(s.hx, s.hy) > keep * U + spread(9 * U) && s.hx > -s.w * .3 && s.hx < W + s.w * .3 && s.hy < H);
    }

    function create(cfg) {
      const items = pick(cfg).map((s) => ({ ...s, x: s.hx, y: s.hy, r: s.r0, vx: 0, vy: 0, vr: 0, f: 1, lone: 0, loose: 0 }));
      const [W, H] = cfg.size, U = cfg.unit, data = new Float32Array(items.length * 8);
      const perch = cfg.perch || [];                 // 이름이 드러난 뒤 가장자리에 남는 몇 조각의 자리
      items.forEach((s) => { s.rest = null; });
      const tiny = Site.welcome.PANE.lone.map((n) => items.find((s) => s.home[3] === n)).filter(Boolean);
      perch.forEach((q, i) => { if (tiny[i]) tiny[i].rest = q; });
      let open = false;
      let shy = null, line = null;                   // 남은 조각이 비켜날 자리: 작업 바로보기 [x, y, 반지름]와 인사말 [왼쪽, 위, 오른쪽]
      const clear = (s, x, y) => {
        const size = Math.max(s.w, s.h);
        if (line && x > line[0] - size && x < line[2] + size && y < line[1] + size) y = Math.min(y, line[1] - size * 1.2);     // 인사말 위에 걸리면 그 위로
        if (!shy) return [x, y];
        const dx = x - shy[0], dy = y - shy[1], d = Math.hypot(dx, dy) || 1, least = shy[2] + size * 1.28;
        return d < least ? [shy[0] + dx / d * least, shy[1] + dy / d * least] : [x, y];
      };

      /* 화면 밖으로 날아가는 조각도 작업 바로보기 위를 지나지 않는다. 가는 길이 거기에 걸리면 가까운 쪽 옆으로 비켜 난다 */
      const aside = (s, an) => {
        if (!shy) return an;
        const dx = shy[0] - s.x, dy = shy[1] - s.y, d = Math.hypot(dx, dy) || 1, wide = shy[2] + Math.max(s.w, s.h) * 1.28;
        const to = Math.atan2(dy, dx), off = Math.atan2(Math.sin(an - to), Math.cos(an - to)), least = Math.asin(Math.min(wide / d, 1)) + .12;
        return Math.abs(off) < least ? to + (off < 0 ? -least : least) : an;
      };
      const skirt = (s, dt) => {
        const dx = s.x - shy[0], dy = s.y - shy[1], d = Math.hypot(dx, dy) || 1, wide = shy[2] + Math.max(s.w, s.h) * 1.28;
        if (d > wide) return;
        const [nx, ny] = [dx / d, dy / d], into = Math.min(s.vx * nx + s.vy * ny, 0), out = (wide - d) * Math.min(.12 * dt, 1);    // 안으로 드는 빠르기를 없애고 가장자리로 밀어 낸다
        s.vx -= nx * into; s.vy -= ny * into; s.x += nx * out; s.y += ny * out;
      };

      return {
        data, count: items.length, shapes: new Float32Array(items.flatMap((s) => s.home)),
        get open() { return open; },
        get stay() {                                 // 이름이 드러난 뒤 가장자리에 남은 조각의 상자. 그림의 테두리에는 빈 곳이 있어 유리가 보이는 만큼(.7)만 센다 [가운데 x, 가운데 y, 너비의 절반, 높이의 절반]
          return open ? items.filter((s) => s.rest).map((s) => { const c = Math.abs(Math.cos(s.r)), n = Math.abs(Math.sin(s.r)); return [s.x, s.y, Math.max(s.w * c, s.h * n) * s.f * .7, Math.max(s.w * n, s.h * c) * s.f * .7]; }) : [];
        },
        avoid(spot, text) {                          // 창 크기가 바뀔 때마다 다시 잰다
          [shy, line] = [spot, text];
          if (open) for (const s of items) if (s.rest) { [s.ox, s.oy] = clear(s, ...s.rest); [s.x, s.y] = clear(s, s.x, s.y); }
        },
        over: (at) => items.some((s) => { const c = Math.cos(s.r), n = Math.sin(s.r), dx = at.x - s.x, dy = at.y - s.y; return Math.abs(dx * c + dy * n) / s.w + Math.abs(dy * c - dx * n) / s.h < 1.1; }),     // 손끝 아래에 유리가 있는지
        reveal(value, at, instant) {
          open = value;
          for (const s of items) {
            const dx = s.x - at.x, dy = s.y - at.y, d = Math.hypot(dx, dy) || 1;
            if (open) { const e = (cfg.burst || 26) * U * (.55 + s.k) / (1 + d / (520 * U)) / s.heavy; s.vx += dx / d * e; s.vy += dy / d * e; s.vr += (s.k2 - .5) * .22; }
            const far = Math.max(W, H) * (.75 + s.k * .5), an = aside(s, Math.atan2(s.hy - at.y, s.hx - at.x) + (s.k2 - .5) * .7);
            s.ox = s.rest ? s.rest[0] : s.hx + Math.cos(an) * far; s.oy = s.rest ? s.rest[1] : s.hy + Math.sin(an) * far; if (s.rest) [s.ox, s.oy] = clear(s, s.ox, s.oy); s.or = s.r0 + (s.k2 - .5) * (s.rest ? .5 : 2.6);
            if (instant) { s.lone = open && s.rest ? 1 : 0; s.x = open ? s.ox : s.hx; s.y = open ? s.oy : s.hy; s.r = open ? s.or : s.r0; s.vx = s.vy = s.vr = 0; }
          }
        },
        /* 여는 장면: 깨지는 순간을 거꾸로 감는다. 조각이 금이 뻗은 방향을 따라 맞은 자리(hit) 쪽으로 날아와, 먼 조각부터 물리고 가운데가 마지막에 맞춰진다.
           t는 0~1, shift는 카메라가 아직 덜 간 만큼 */
        gather(t, from, [sx, sy]) {
          const [hx, hy] = cfg.pane.hit, reach = Math.hypot(W, H) * .62;
          items.forEach((s, i) => {
            const dx = s.hx - hx, dy = s.hy - hy, d = Math.hypot(dx, dy) || 1, near = Math.max(1 - d / reach, 0);
            const wait = near * .40 + s.k * .12, own = Math.min(Math.max((t - wait) / .48, 0), 1), e = 1 - (1 - own) ** 3.4, left = 1 - e;
            const an = Math.atan2(dy, dx) + (s.k2 - .5) * .5, far = reach * (.45 + s.k * .5 + near * .35) * left, big = 1 + (.25 + s.k2 * .5) * left;       // 카메라에 가까이 있던 조각일수록 크게 보인다
            data.set([s.hx + sx + Math.cos(an) * far, s.hy + sy + Math.sin(an) * far, s.w * big, s.h * big, s.r0 + (s.k2 - .5) * 1.8 * left, s.tx + Math.cos(an) * left * .7, s.ty + Math.sin(an) * left * .7, Math.min(own * 6, 1)], i * 8);
          });
        },
        step(dt, hand) {                             // 움직임이 남아 있으면 true
          let live = false; const reach = cfg.reach * U * (hand && hand.held || open ? 1 : .6);
          items.forEach((s, i) => {
            const gx = open ? s.ox : s.hx, gy = open ? s.oy : s.hy, gr = open ? s.or : s.r0, pull = open ? (s.rest ? .012 : .0035) : (.010 + s.k * .008) * (1 - .8 * s.loose);   // 끌어 놓은 조각은 잠시 머물다 천천히 돌아온다
            s.loose *= Math.pow(.985, dt);
            let ax = (gx - s.x) * pull, ay = (gy - s.y) * pull, ar = (gr - s.r) * .02;
            if (hand) {
              const dx = s.x - hand.x, dy = s.y - hand.y, d = Math.hypot(dx, dy) || 1;
              if (d < reach) { const e = (1 - d / reach) ** 1.3 * (hand.held ? 8 : open ? 11 : 7) * U / s.heavy * (hand.power ?? 1); ax += dx / d * e; ay += dy / d * e; ar += (s.k2 - .5) * .05 * (1 - d / reach); }
              if (hand.held && d < reach * 1.15) {   // 누른 채 끌면 가까운 조각부터 손끝의 빠르기를 따라간다
                const w = (1 - d / (reach * 1.15)) ** .7 / s.heavy, k = 1 - Math.pow(1 - Math.min(w * .5, .9), dt), cap = 60 * U;
                s.vx += (Math.max(-cap, Math.min(cap, hand.vx)) * 1.1 - s.vx) * k * (hand.vx ? 1 : 0); s.vy += (Math.max(-cap, Math.min(cap, hand.vy)) * 1.1 - s.vy) * k * (hand.vy ? 1 : 0);
                s.loose = Math.max(s.loose, Math.min(w * 1.6, 1));
                s.vr += (dx * hand.vy - dy * hand.vx) / (d * d + 400 * U) * .02 * k;
              }
            }
            const drag = Math.pow(.87, dt);
            s.vx = (s.vx + ax * dt) * drag; s.vy = (s.vy + ay * dt) * drag; s.vr = (s.vr + ar * dt) * drag;
            s.x += s.vx * dt; s.y += s.vy * dt; s.r += s.vr * dt; if (open && s.rest) [s.x, s.y] = clear(s, s.x, s.y); else if (open && shy) skirt(s, dt);
            const away = Math.hypot(s.x - s.hx, s.y - s.hy), z = 1 - Math.min(away / (900 * U), .35);
            if (Math.abs(s.vx) + Math.abs(s.vy) > .02 * U || Math.abs(s.vr) > .0004) live = true;
            s.lone += ((s.rest && open ? 1 : 0) - s.lone) * .06 * dt; s.f = 1 + (s.k2 * .6 - .15) * s.lone;
            data.set([s.x, s.y, s.w * z * s.f, s.h * z * s.f, s.r, s.tx + s.vx * .012 / U, s.ty + s.vy * .012 / U, 1 + s.lone], i * 8);     // 마지막 값의 1을 넘는 만큼: 혼자 남은 정도
          });
          return live;
        }
      };
    }
    return { create };
  })();
  Site.welcome.Shards = Shards;
})();
