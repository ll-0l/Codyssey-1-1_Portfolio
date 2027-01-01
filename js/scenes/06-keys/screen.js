/* 휴대폰 화면(phone)과 그 앞의 공중(air).
   live 0이면 선으로만 그린 화면, 1이면 두께가 생겨 살아 움직이는 화면.
   화면에서 z만큼 떠오른 점은 카메라 쪽으로 밀려 보인다: x + z*DX, y + z*DY */
(() => {
  'use strict';
  const { View, SIZE, R, THICK, TOGGLE, CARDS, HOLE, GROW, mix, ease, pose, edge } = Site.six;

  const Screen = (() => {
    /* 낮과 밤의 휴대폰 화면 색. ink 글자, line 연필선, fill 선 그림의 속, sky 켜진 화면의 바탕 */
    const DAY = { ink: '#1d1a4d', line: '#2f6fb3', fill: '#dfeaf3', paper: '#fdf7ec', sky: ['143,190,222', '205,226,231', '250,220,210'], card: ['#fffaf1', '#ffffff'], edge: ['#a9b9cc', '#9fb1c8'], bar: ['#a9d3c0', '#6fa38c'], name: ['#8fb3cf', '#5f87a8'], shade: '29,26,77' };
    const NIGHT = { ink: '#fff1da', line: '#7fa3dc', fill: '#202a5c', paper: '#151b42', sky: ['27,38,96', '40,52,118', '96,72,110'], card: ['#2b3670', '#323e7c'], edge: ['#131a42', '#161e4a'], bar: ['#7fb8a4', '#3f7565'], name: ['#8ea2dc', '#4c5fa0'], shade: '6,8,32' };
    const YE = '#ffcf4d', YS = '#c18a16', PK = '#ea8c93', BL = '#2f6fb3', NAVY = '#1d1a4d', CREAM = '#fff6e8'; let C = DAY;
    const TILE = 176, COLS = 11, SHADE = 48, SPAN = 1.80 * SIZE, SHSPAN = 2.4 * SIZE;
    /* 각도마다 3D로 렌더링해 둔 낱장. at: 첫 장, n: 장수, a0부터 step도씩 */
    const SHEET = { ㅁ: { at: 0, n: 18, a0: 0, step: 5, loop: 90 }, ㅅ: { at: 18, n: 34, a0: -40, step: 5 }, ㅇ: { at: 52, n: 36, a0: 0, step: 10, loop: 360 } };
    const sheets = {}, base = document.createElement('canvas'), bx = base.getContext('2d'); let seen, was, held, pc, ac, cx, ax, s, sa, H, DX, DY, sheet, shade;
    function init(a, b) { pc = a; ac = b; cx = a.getContext('2d'); ax = b.getContext('2d'); }
    function load(n) { if (!sheets[n]) { sheets[n] = new Image(); sheets[n].fetchPriority = 'low'; sheets[n].src = `images/06-keys/${n}.webp`; } return sheets[n]; }
    function size() {
      const v = View.get(), d = Math.min(devicePixelRatio || 1, 2) * 1.12, fit = (c, d) => { c.width = Math.round(c.offsetWidth * d); c.height = Math.round(c.offsetHeight * d); };
      fit(pc, d); fit(ac, Math.min(d, 5 * View.AIR.w / ac.offsetWidth)); s = pc.width / 100; H = pc.height / s; sa = ac.width / View.AIR.w; DX = -v.eye[0] / v.eye[2]; DY = v.eye[1] / v.eye[2];
      C = View.dark() ? NIGHT : DAY; held = seen = ''; was = null; base.width = pc.width; base.height = pc.height; sheet = load(View.dark() ? 'nletters' : 'letters'); shade = load('shade');
    }
    const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); };
    const line = (...p) => { cx.beginPath(); cx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) cx.lineTo(p[i], p[i + 1]); cx.stroke(); };

    /* 앞면: 위에서 받는 빛과 둥글게 깎인 모서리의 반짝임 */
    function face(shape, w, h, col) {
      shape(); cx.fillStyle = col; cx.fill(); let g = cx.createLinearGradient(w * .12, -h / 2, -w * .12, h / 2);
      g.addColorStop(0, 'rgba(255,255,255,.26)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(29,26,77,.13)'); cx.fillStyle = g; cx.fill();
      g = cx.createLinearGradient(w * .2, -h / 2, -w * .2, h / 2); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(29,26,77,.20)'); cx.lineWidth = .62; cx.strokeStyle = g; cx.stroke();
    }
    /* 두께 있는 판. 앞면 좌표계를 돌려주어 그 위에 이어 그린다 */
    function slab(o, paint) {
      const { x, y, a = 0, w, h, r, z = 0, d, k, front, side, glow = 0 } = o, n = Math.max(2, Math.min(18, Math.ceil(d * Math.hypot(DX, DY) * s / 1.4)));
      const at = (t, f) => { cx.save(); cx.translate(x + DX * (z + d * t), y + DY * (z + d * t)); cx.rotate(a); f(); cx.restore(); }, shape = () => rr(cx, -w / 2, -h / 2, w, h, r);
      if (k < 1) {
        cx.lineWidth = 1.5; cx.strokeStyle = C.line;
        for (let i = 0; i <= n; i++) at(i / n, () => { shape(); cx.stroke(); });
        cx.fillStyle = C.fill; for (let i = 0; i < n; i++) at(i / n, () => { shape(); cx.fill(); });
        at(1, () => { shape(); cx.fillStyle = C.paper; cx.fill(); cx.lineWidth = .75; cx.stroke(); });
      }
      if (k > 0) {
        cx.save(); if (k < 1) { cx.beginPath(); cx.rect(-20, 0, 20 + x - w / 2 + (w + 14) * ease(k), H); cx.clip(); }
        if (glow) at(0, () => { cx.shadowColor = `rgba(${C.shade},${.34 * k})`; cx.shadowBlur = glow * s; cx.shadowOffsetX = glow * .5 * s; cx.shadowOffsetY = glow * .55 * s; cx.fillStyle = side; shape(); cx.fill(); });
        /* 작은 조각의 그림자는 겹친 옅은 면으로 부드럽게 */
        else if (d > 1) for (let i = 1; i <= 4; i++) { cx.save(); cx.translate(x + DX * z + d * (.10 + .10 * i), y + DY * z + d * (.10 + .11 * i)); cx.rotate(a); rr(cx, -w / 2 - i * .25, -h / 2 - i * .25, w + i * .5, h + i * .5, r + i * .25); cx.fillStyle = `rgba(${C.shade},.085)`; cx.fill(); cx.restore(); }
        cx.fillStyle = side; for (let i = 0; i < n; i++) at(i / n, () => { shape(); cx.fill(); });
        at(1, () => face(shape, w, h, front)); cx.restore();
      }
      if (paint) at(1, paint);
    }
    /* 카드에 얹힌 작은 조각들의 자리: 기울어진 카드 위의 (u, v)를 화면 좌표로 */
    const on = (p, z, u, v) => { const c = Math.cos(p.a), q = Math.sin(p.a); return { x: p.x + u * c - v * q, y: p.y + u * q + v * c, a: p.a, z }; };

    const BAR = [.35, .55, .42, .7, .5, .62, .4];
    function bars(p, z, live, t) {
      const st = (p.w - 13) / 7, bw = st - 2.6;
      BAR.forEach((b, i) => {
        const v = mix(b, .22 + .72 * (.5 + .5 * Math.sin(t * 2.3 + i * .9)) * (.7 + .3 * Math.sin(t * 1.1 + i * 2.2)), p.k * Math.min(1, live)), bh = Math.max(3, (p.h - 9) * v), hot = i === 3;
        slab({ ...on(p, z, -p.w / 2 + 6.5 + st * (i + .5), p.h / 2 - 4.5 - bh / 2), w: bw, h: bh, r: 1.5, d: mix(.1, 1.6 + 5 * v, p.k), k: p.k, front: hot ? YE : C.bar[0], side: hot ? YS : C.bar[1] });
      });
    }
    function mark(ch, col) {
      cx.strokeStyle = col; cx.lineWidth = 2.6; cx.lineCap = 'round'; cx.lineJoin = 'round';
      if (ch === 0) { rr(cx, -4.2, -4.2, 8.4, 8.4, .8); cx.stroke(); } else if (ch === 1) { line(0, -4.6, -.4, -1.2, -4.8, 4.4); line(-.2, -2, 4.8, 4.4); } else { cx.beginPath(); cx.arc(0, 0, 4.3, 0, 7); cx.stroke(); }
    }
    function reel(p, z, t) {
      const live = p.k > .02, st = mix(12.6, 25, p.k), w = mix(9.8, 20.5, p.k), h = p.h - mix(7, 11, p.k), shift = live ? t * 8 % (st * 3) : 0;
      cx.save(); cx.translate(p.x + DX * z, p.y + DY * z); cx.rotate(p.a); rr(cx, -p.w / 2, -p.h / 2, p.w, p.h, 5); cx.rotate(-p.a); cx.translate(-p.x - DX * z, -p.y - DY * z); cx.clip();
      for (let i = 0; i < 8; i++) {
        const u = -p.w / 2 + mix(8.4, 15, p.k) + i * st - shift, n = i % 3; if (u < -p.w / 2 - w || u > p.w / 2 + w || (!live && i > 2)) continue;
        const bob = live ? Math.sin(t * 2.6 + i * 1.7) * p.k : 0;
        slab({ ...on(p, z, u, 0), w, h, r: 3, d: mix(.1, 1.8, p.k), k: p.k, front: [BL, PK, YE][n], side: ['#1a4274', '#a9525e', YS][n] }, () => { if (!live) return; cx.globalAlpha = p.k; cx.translate(0, bob * 1.6); cx.rotate(n === 2 ? t * 1.6 : bob * .22); mark(n, [CREAM, CREAM, NAVY][n]); if (n === 2) { cx.fillStyle = YE; cx.beginPath(); cx.arc(0, -4.3, .8, 0, 7); cx.fill(); } cx.globalAlpha = 1; });
      }
      cx.restore();
    }
    function frame(i, o) { const r = CARDS[i], q = pose(i, o.live), hit = r.hit || 0; r.hit = Math.max(0, hit - 3.3 * o.dt); r.up = mix(r.up || 0, o.near === i ? 1 : 0, 1 - Math.pow(.86, o.dt * 60)); q.y += hit * 1.8 + (q.k > .99 ? Math.sin(o.t * 1.7 + i * 1.9) * .8 : 0); q.d = mix(6, 5 + r.up * 6, q.k); return q; }

    /* 시계, 카메라 구멍, 신호, 배터리, 아래 막대. 세로 그림에서는 바로 앞에 "Scroll or Tap"이 앉으므로 막대를 옅게 */
    function chrome(k) {
      const d = new Date(), c = C.ink; cx.fillStyle = '#030206'; rr(cx, 35, 3.8, 30, 9, 4.5); cx.fill();
      cx.fillStyle = '#15103a'; cx.beginPath(); cx.arc(60.4, 8.3, 2, 0, 7); cx.fill(); cx.fillStyle = '#4336a0'; cx.beginPath(); cx.arc(59.9, 7.8, .7, 0, 7); cx.fill();
      cx.fillStyle = c; cx.font = `700 5.2px ${Site.font}`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(`${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`, 19, 8.7);
      for (let i = 0; i < 4; i++) { const h = 1.3 + i * .75; rr(cx, 73 + i * 1.5, 10.2 - h, 1, h, .3); cx.fill(); }
      cx.lineWidth = .42; cx.strokeStyle = c; rr(cx, 81.4, 6.5, 7.6, 3.8, 1.2); cx.stroke(); rr(cx, 82.1, 7.2, 4.9, 2.4, .6); cx.fill(); rr(cx, 89.4, 7.7, .6, 1.4, .3); cx.fill();
      cx.globalAlpha = View.name() === 'p' ? .2 : .8; rr(cx, 33, H - 4.6, 34, 1.4, .7); cx.fill(); cx.globalAlpha = 1;
    }
    function head(live) {
      const k = ease((live - .25) / .4);
      slab({ x: 16, y: 27, w: 15, h: 15, r: 7.5, d: mix(3, 2.4, k), k, front: YE, side: YS }, () => { if (k > .4) { cx.globalAlpha = k; cx.strokeStyle = NAVY; cx.lineWidth = 1.7; cx.beginPath(); cx.arc(0, 0, 3.3, 0, 7); cx.stroke(); cx.globalAlpha = 1; } });
      /* 이름과 설명 자리는 글자 없이 둥근 막대로 */
      slab({ x: 48, y: 24.2, w: 36, h: 4.6, r: 2.3, d: mix(.5, 1.7, k), k, front: C.ink, side: View.dark() ? '#b5a184' : '#0d0b2c' });
      slab({ x: 41.5, y: 31.6, w: 23, h: 3.4, r: 1.7, d: mix(.5, 1.3, k), k, front: C.name[0], side: C.name[1] });
    }
    /* 글자 낱장에서 지금 각도와 가장 가까운 것을 고르고, 모자란 각도만 살짝 돌린다 */
    function pick(ch, rot) {
      const f = SHEET[ch]; if (!f) return null; let a = rot * 180 / Math.PI; if (f.loop) a = ((a % f.loop) + f.loop) % f.loop;
      let i = Math.round((a - f.a0) / f.step); const j = f.loop ? i % f.n : Math.max(0, Math.min(f.n - 1, i)); return { i: f.at + j, r: (a - (f.a0 + i * f.step) + (f.loop ? 0 : (i - j) * f.step)) * Math.PI / 180 };
    }
    const ready = im => im && im.complete && im.naturalWidth;
    function stamp(c, im, i, tile, span, ox, oy) { c.drawImage(im, (i % COLS) * tile, Math.floor(i / COLS) * tile, tile, tile, ox - span / 2, oy - span / 2, span, span); }
    function shadow(o, dim) {
      const q = pick(o.ch, o.rot); if (!q || !ready(shade)) return; cx.save(); cx.globalAlpha = .46 * dim; cx.translate(o.x + DX * o.z, o.y + (o.dy || 0) + DY * o.z); if (o.k) cx.scale(o.k, o.k); stamp(cx, shade, q.i, SHADE, SHSPAN, THICK * .33, THICK * .31); cx.restore();
    }
    function body(o) {
      const q = pick(o.ch, o.rot); ax.save();
      ax.translate(o.x + DX * o.z, o.y + (o.dy || 0) + DY * o.z); { const b = (o.k || 1) * (1 + (o.age || 0) * GROW) * Math.min(1, .35 + (o.life || 0) * 7); ax.scale(b, b); }
      if (q && ready(sheet)) { ax.save(); ax.translate(DX * THICK / 2, DY * THICK / 2); ax.rotate(q.r); stamp(ax, sheet, q.i, TILE, SPAN, 0, 0); ax.restore(); }
      else if (!q) {   /* 다른 자모는 두께를 겹쳐 그린다 */
        ax.rotate(o.rot); ax.font = `800 27px ${Site.font}`; ax.textAlign = 'center'; ax.textBaseline = 'middle'; ax.lineJoin = 'round'; ax.lineWidth = 2.4; const c = Math.cos(o.rot), n = Math.sin(o.rot);
        for (let i = 0; i <= 12; i++) { const e = THICK * i / 12, X = DX * e, Y = DY * e; ax.fillStyle = ax.strokeStyle = i < 12 ? '#a9525e' : '#ea8c93'; ax.strokeText(o.ch, X * c + Y * n, 1 - X * n + Y * c); ax.fillText(o.ch, X * c + Y * n, 1 - X * n + Y * c); }
      }
      ax.restore();
    }
    /* 휴대폰 바닥에 열리는 구멍: 두꺼운 테두리, 안쪽 벽, 깊은 바닥 */
    function pit(y, rx, ry) {
      const oval = (a, b, c, d) => { cx.beginPath(); cx.ellipse(a, b, Math.max(.01, c), Math.max(.01, d), 0, 0, 7); }, g = cx.createLinearGradient(50 - rx, 0, 50 + rx, 0), w = cx.createLinearGradient(0, y - ry, 0, y + ry * .2);
      cx.save(); oval(50, y + 1.5, rx + 2.2, ry + 1.5); cx.fillStyle = 'rgba(120,40,60,.26)'; cx.fill();
      g.addColorStop(0, '#d9737c'); g.addColorStop(.3, '#ffe9df'); g.addColorStop(.62, '#f2a9ab'); g.addColorStop(1, '#c25c68'); oval(50, y, rx + 1.9, ry + 1.2); cx.fillStyle = g; cx.fill();
      oval(50, y, rx, ry); cx.clip(); w.addColorStop(0, '#8c3f52'); w.addColorStop(1, '#43193a'); cx.fillStyle = w; cx.fillRect(0, y - ry, 100, ry * 2);
      oval(50, y + ry * .62, rx * .97, ry * .98); const d = cx.createLinearGradient(0, y - ry * .3, 0, y + ry); d.addColorStop(0, '#1b0d33'); d.addColorStop(1, '#080416'); cx.fillStyle = d; cx.fill(); cx.restore();
    }
    /* 공중에서 글자가 있는 네모만 지우고 다시 칠한다 */
    function reach(items) {
      if (!items.length) return [0, 0, 0, 0]; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; const V = View.AIR;
      for (const i of items) { const x = i.x + DX * i.z, y = i.y + (i.dy || 0) + DY * i.z, r = SPAN * .8 * (i.k || 1) * (1 + (i.age || 0) * GROW); a = Math.min(a, x - r); b = Math.min(b, y - r); c = Math.max(c, x + r); d = Math.max(d, y + r); }
      const x = Math.max(0, Math.floor((a - V.x) * sa)), y = Math.max(0, Math.floor((b - V.y) * sa)); return [x, y, Math.max(0, Math.min(ac.width, Math.ceil((c - V.x) * sa)) - x), Math.max(0, Math.min(ac.height, Math.ceil((d - V.y) * sa)) - y)];
    }
    function screen(o, k0) {
      const { live, t } = o; cx.setTransform(s, 0, 0, s, 0, 0); cx.fillStyle = C.paper; cx.fillRect(0, 0, 100, H);
      if (k0 > 0) { const g = cx.createLinearGradient(0, 0, 40, H); g.addColorStop(0, `rgba(${C.sky[0]},${k0})`); g.addColorStop(.55, `rgba(${C.sky[1]},${k0})`); g.addColorStop(1, `rgba(${C.sky[2]},${k0})`); cx.fillStyle = g; cx.fillRect(0, 0, 100, H); }
      const A = frame(0, o), B = frame(1, o), T = TOGGLE, w = ease(o.on);
      head(live);
      slab({ x: T.x, y: T.y, w: T.w, h: T.h, r: T.h / 2, d: 3, k: w, front: PK, side: '#a04a58', glow: 5 * w }, () => {
        if (!w) return; cx.globalAlpha = w; const W = T.w - 5, h = T.h - 5, g = cx.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, '#7d3446'); g.addColorStop(.3, '#a9525e'); g.addColorStop(1, '#cc6f79');   /* 손잡이가 앉는 파인 자리 */
        rr(cx, -W / 2, -h / 2, W, h, h / 2); cx.fillStyle = g; cx.fill(); cx.lineWidth = .5; const e = cx.createLinearGradient(0, -h / 2, 0, h / 2); e.addColorStop(0, 'rgba(70,14,34,.7)'); e.addColorStop(1, 'rgba(255,255,255,.55)'); cx.strokeStyle = e; cx.stroke(); cx.globalAlpha = 1;
      });
      if (w < 1) { cx.save(); cx.globalAlpha = 1 - w; cx.setLineDash([2, 2]); cx.strokeStyle = PK; cx.lineWidth = 1; cx.beginPath(); cx.arc(T.x - T.w / 2 + T.h / 2 + DX * 3, T.y + DY * 3, R - .6, 0, 7); cx.stroke(); cx.restore(); }
      slab({ ...B, r: 5, d: B.d, k: B.k, front: C.card[0], side: C.edge[0], glow: 5 * B.k }); reel(B, B.d, t);
      slab({ ...A, r: 5, d: A.d, k: A.k, front: C.card[1], side: C.edge[1], glow: 5 * A.k }); bars(A, A.d, live, t);
      chrome(live);
    }
    function draw(o) {
      const { live, t, items } = o, k0 = ease(live / .5);
      /* 앞 장면과 똑같으면 다시 그리지 않는다 */
      const back = [live, t, o.on, o.near, ...CARDS.flatMap(c => [c.hit || 0, (c.up || 0).toFixed(3)])].join(), now = [back, o.hole, !!ready(sheet), !!ready(shade), ...items.flatMap(i => [i.x.toFixed(2), i.y.toFixed(2), (i.z || 0).toFixed(2), (i.rot || 0).toFixed(3), i.k, i.dy, i.age, Math.min(1, i.life || 0)])].join();
      if (now === seen) return; seen = now;
      /* 글자만 움직일 때는 그려 둔 휴대폰 화면을 그대로 깐다 */
      if (back === held) { cx.setTransform(1, 0, 0, 1, 0, 0); cx.drawImage(base, 0, 0); cx.setTransform(s, 0, 0, s, 0, 0); } else { screen(o, k0); if (!live) { held = back; bx.drawImage(pc, 0, 0); } }
      const V = View.AIR; ax.setTransform(1, 0, 0, 1, 0, 0); was ? ax.clearRect(...was) : ax.clearRect(0, 0, ac.width, ac.height); was = reach(items); ax.setTransform(sa, 0, 0, sa, -V.x * sa, -V.y * sa);
      /* 스위치에 앉은 ㅇ은 먼저, 떨어지는 글자는 그 앞에 */
      for (const i of items) shadow(i, Math.max(0, 1 - (i.age || 0) * 6)); const put = f => { for (const i of items) if (f(i)) body(i); }, e = o.hole, y = H - HOLE.up, rx = HOLE.rx * e, ry = HOLE.ry * Math.min(1, e * 1.25);
      if (e > 0) {   /* 구멍에 들어간 글자는 앞 테두리 뒤로 사라지고, 깊어질수록 어두워진다 */
        pit(y, rx, ry); ax.save(); ax.beginPath(); ax.moveTo(V.x, V.y); ax.lineTo(V.x, H); ax.lineTo(50 - rx, H); ax.lineTo(50 - rx, y); ax.ellipse(50, y, rx, ry, 0, Math.PI, 0, true); ax.lineTo(50 + rx, H); ax.lineTo(V.x + V.w, H); ax.lineTo(V.x + V.w, V.y); ax.clip(); put(i => i.mode === 'pile');
        ax.globalCompositeOperation = 'source-atop'; ax.beginPath(); ax.ellipse(50, y, rx, ry, 0, 0, 7); const g = ax.createLinearGradient(0, y - ry, 0, y + ry); g.addColorStop(0, 'rgba(16,6,32,0)'); g.addColorStop(1, 'rgba(16,6,32,.86)'); ax.fillStyle = g; ax.fill(); ax.restore();
      }
      if (!e) put(i => i.mode === 'pile'); put(i => i.ch === 'ㅇ'); put(i => i.mode === 'gone');   /* 넘친 글자는 맨 앞으로 떨어진다 */
    }
    return { init, size, draw, height: () => H, lean: () => DX };
  })();

  Object.assign(Site.six, { Screen });
})();
