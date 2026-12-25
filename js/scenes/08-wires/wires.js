/* 전선 놀이: 잡고, 끌고, 같은 색 자리에 꽂는다. 네 가닥이 모두 꽂히면 알린다 */
(() => {
  'use strict';
  const { Rope } = Site.eight;
  const NAMES = {o: '주황', y: '노랑', p: '분홍', v: '보라'};
  const ease = (t) => 1 - (1 - t) ** 3, mixTo = (a, b, k) => a + (b - a) * k;
  const calm = Site.isCalm();

  class Wires extends EventTarget {
    constructor(cords, box, stage) {
      super(); this.cords = cords; this.box = box; this.stage = stage; this.lit = 0; this.list = []; this.held = null; this.touched = false;
      this.buttons = Object.fromEntries(Object.keys(NAMES).map((c) => [c, this.makeButton(c)]));
    }

    // 장면이 보이는 동안만 돈다
    run(on) { if (on === this.on) return; this.on = on; if (on) { this.last = 0; this.redraw(); requestAnimationFrame((t) => this.frame(t)); } }
    redraw() { this.still = 0; }

    get count() { return this.list.filter((w) => w.in).length; }
    get done() { return this.count === 4; }

    // 화면이 바뀌면 자리 값을 새로 받아 다시 놓는다. 꽂아 둔 전선은 그대로 둔다
    setup(place, kept = new Set(this.list.filter((w) => w.in).map((w) => w.color))) {
      this.place = place; this.held = null; this.redraw();
      const rad = place.jdir * Math.PI / 180, base = {x: Math.cos(rad), y: -Math.sin(rad)}, side = place.side ? -1 : 1, across = {x: -base.y, y: base.x}, mouth = mouthOf(place.mouth, across), room = (mouth.half - place.thick / 2) * .84;   // room: 네 가닥의 가운데가 입구 안에서 벌어질 수 있는 폭
      this.list = place.order.map((color, i) => {
        const hole = pt(place.holes[i]), start = place.start[color], home = {x: start[0], y: start[1]}, slot = (i - 1.5) * side, fan = slot * place.fan * .5, dir = {x: base.x * Math.cos(fan) - base.y * Math.sin(fan), y: base.x * Math.sin(fan) + base.y * Math.cos(fan)};
        const from = {x: mouth.x + across.x * slot / 1.5 * room, y: mouth.y + across.y * slot / 1.5 * room};
        const w = {color, i, hole, ring: pt(place.rings[i]), home, x: home.x, y: home.y, angle: start[6] ?? 0, rest: start[6], in: kept.size ? kept.has(color) : color === place.ready, glow: 0, grab: 0, seat: 0, length: start[2], curlFree: start[3], z: i};
        if (w.in) { w.x = hole.x; w.y = hole.y; w.seat = 1; w.angle = 0; }
        w.rope = new Rope(from, dir, this.tail(w), this.tailDir(w), w.in ? this.neat(w, from) : this.free(w, from), place.thick * 5, place.thick * 1.1, start[7]); w.rope.turns = start[4]; w.rope.phase = start[5]; w.rope.curl = w.in ? 0 : w.curlFree; w.rope.length = w.in ? this.neat(w, from) : this.free(w, from);
        return w;
      });
      this.sync();
    }

    // 처음 모습으로 / 모두 꽂힌 모습으로 바로 놓는다. 알림은 보내지 않는다
    reset() { if (this.place) { this.lit = 0; this.beam = null; this.setup(this.place, new Set()); } }
    settle() { if (this.place) { this.beam = null; this.setup(this.place, new Set(Object.keys(NAMES))); } }

    neat(w, from) { const t = this.tail({...w, x: w.hole.x, y: w.hole.y, angle: 0}); return Math.hypot(t.x - from.x, t.y - from.y) * this.place.slack[w.i]; }
    // 플러그 꼬리가 깔때기 입구에 너무 붙지 않게 밀어낸다. 전선이 굽을 자리가 늘 남는다
    clear(w) {
      const t = this.tail(w), {from} = w.rope, room = this.place.thick * 7.5, x = t.x - from.x, y = t.y - from.y, d = Math.hypot(x, y) || 1;
      if (d < room) { w.x += x / d * (room - d); w.y += y / d * (room - d); }
    }

    // 꽂지 않은 전선의 길이. 플러그가 깔때기에 가까워지면 남는 만큼 깔때기 속으로 들어가, 길게 접히거나 감기지 않는다
    free(w, from = w.rope.from) { const t = this.tail(w); return w.rest !== undefined ? w.length : Math.min(w.length, Math.hypot(t.x - from.x, t.y - from.y) * 1.3 + this.place.unit * .3); }
    tail(w) { const {tail, flange} = this.place.plugs[w.color], dx = tail[0] - flange[0], dy = tail[1] - flange[1], c = Math.cos(w.angle), s = Math.sin(w.angle); return {x: w.x + dx * c - dy * s, y: w.y + dx * s + dy * c}; }
    tailDir(w) { const {tail, flange} = this.place.plugs[w.color], dx = tail[0] - flange[0], dy = tail[1] - flange[1], d = Math.hypot(dx, dy), c = Math.cos(w.angle), s = Math.sin(w.angle); return {x: (dx * c - dy * s) / d, y: (dx * s + dy * c) / d}; }

    /* ---- 손 ---- */
    makeButton(color) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'plug'; b.setAttribute('aria-label', `${NAMES[color]} 전선`); this.box.append(b);
      const mine = () => this.list.find((w) => w.color === color);
      b.addEventListener('pointerdown', (e) => { if (e.button) return; const w = mine(), p = this.point(e); b.setPointerCapture(e.pointerId); this.touched = true; w.fly = null; w.rest = undefined; this.held = {w, sx: p.x, sy: p.y, dx: w.x - p.x, dy: w.y - p.y, moved: false, wasIn: w.in}; b.classList.add('held'); });
      b.addEventListener('pointermove', (e) => this.move(e, color));
      const up = (e) => this.drop(e, color); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
      b.addEventListener('click', (e) => { if (e.detail === 0) this.toggle(mine()); });   // 키보드
      b.addEventListener('pointerenter', () => { const w = mine(); if (w) w.over = true; }); b.addEventListener('pointerleave', () => { const w = mine(); if (w) w.over = false; });
      return b;
    }

    point(e) { const r = this.stage.getBoundingClientRect(), k = this.place.size[0] / r.width; return {x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k}; }

    move(e, color) {
      const h = this.held; if (!h || h.w.color !== color) return; const p = this.point(e), w = h.w, far = Math.hypot(p.x - h.sx, p.y - h.sy);
      if (!h.moved && far < this.place.unit * (h.wasIn ? .09 : .025)) return;
      if (!h.moved) { h.moved = true; if (w.in) this.pull(w); }
      const [x, y, wd, ht] = this.place.play; w.tx = Math.max(x, Math.min(x + wd, p.x + h.dx)); w.ty = Math.max(y, Math.min(y + ht, p.y + h.dy));
      const near = Math.hypot(p.x + h.dx - w.hole.x, p.y + h.dy - w.hole.y); h.near = near; if (near > this.place.unit * .34) h.free = true;
      if (near < this.place.unit * .17 && (h.free || !h.wasIn)) { this.held = null; this.buttons[color].classList.remove('held'); this.plugIn(w, 170); }
    }

    drop(e, color) {
      const h = this.held; if (!h || h.w.color !== color) return; this.held = null; this.buttons[color].classList.remove('held');
      if (!h.moved) { this.toggle(h.w); return; }
      const w = h.w; if (h.near < this.place.unit * .30) { this.plugIn(w, 220); return; }
      w.home = {x: w.tx, y: w.ty};
      for (const o of this.list) { const d = Math.hypot(w.home.x - o.hole.x, w.home.y - o.hole.y), r = this.place.unit * .36; if (o !== w && d < r) this.place.side ? w.home.x = o.hole.x + r * 1.25 : w.home.y = o.hole.y + r * 1.25; }   // 다른 색 자리에는 들어가지 않고 밀려난다
    }

    toggle(w) { this.touched = true; if (w.in) { this.pull(w); w.home = {...pt(this.place.start[w.color])}; w.rest = this.place.start[w.color][6]; } else this.plugIn(w, calm ? 0 : 620); }

    /* ---- 꽂고 빼기 ---- */
    plugIn(w, ms) {
      if (w.fly) return; const a = {x: w.x, y: w.y, angle: w.angle}, {side, unit} = this.place, before = {x: w.hole.x + (side ? unit * .16 : 0), y: w.hole.y + (side ? 0 : unit * .16)};
      w.fly = {t0: performance.now(), ms: ms + 1, a, before}; this.buttons[w.color].setAttribute('aria-pressed', 'true');
    }

    seated(w) {
      w.fly = null; w.in = true; w.seat = 1; w.x = w.hole.x; w.y = w.hole.y; w.angle = 0; w.flash = 1; w.knock = 1; this.sync();
      this.dispatchEvent(new CustomEvent('change', {detail: {count: this.count}}));
    }

    pull(w) { w.in = false; w.seat = 0; w.tx = w.x; w.ty = w.y; this.sync(); this.dispatchEvent(new CustomEvent('change', {detail: {count: this.count}})); }

    // 다음 장면으로 넘어갈 때처럼, 손대지 않아도 저절로 가지런해진다
    finish() {
      if (performance.now() < (this.tidy ?? 0)) return; this.tidy = performance.now() + 1200;
      this.list.filter((w) => !w.in && !w.fly).forEach((w, i) => setTimeout(() => { if (!w.in && !w.fly && this.list.includes(w)) this.plugIn(w, calm ? 0 : 520); }, calm ? 0 : i * 190));
    }

    // 한 가닥이 제자리 쪽으로 고개를 들었다 돌아온다
    hint() { const free = this.list.filter((w) => !w.in && !w.fly); if (!free.length || this.held || calm) return; this.turnHint = ((this.turnHint ?? -1) + 1) % free.length; free[this.turnHint].reach = performance.now(); }

    sync() { for (const w of this.list) { const b = this.buttons[w.color]; b.setAttribute('aria-pressed', String(w.in)); b.style.setProperty('--z', w.in ? 1 : 2); } }

    /* ---- 한 장면 그리기 ---- */
    frame(now) {
      if (!this.on) return; requestAnimationFrame((t) => this.frame(t)); if (!this.place || !this.cords.tape || document.hidden) return;
      if (this.quiet() && ++this.still > 120) return;   // 다 정리되어 움직임이 없으면 다시 그리지 않는다
      const steps = Math.min(3, Math.max(1, Math.round((now - (this.last || now)) / 16.7))); this.last = now;
      for (const w of this.list) { for (let i = 0; i < steps; i++) this.live(w, now); }
      this.draw(now);
    }

    quiet() {
      const same = this.done && !this.held && this.beam == null && this.drawn === this.lit && this.list.every((w) => !w.fly && !w.over && !w.knock && !(w.flash > .01) && w.grab < .01);
      if (!same) this.still = 0; return same;
    }

    live(w, now) {
      const held = this.held?.w === w && this.held.moved, {unit} = this.place;
      if (w.fly) {
        const f = w.fly, t = Math.min(1, (now - f.t0) / f.ms), a = Math.min(1, t / .78), k = a < .5 ? 2 * a * a : 1 - (2 - 2 * a) ** 2 / 2;
        w.x = mixTo(f.a.x, f.before.x, k); w.y = mixTo(f.a.y, f.before.y, k); w.angle = mixTo(f.a.angle, 0, k);
        if (t > .78) { const q = ((t - .78) / .22) ** 1.6; w.x = mixTo(f.before.x, w.hole.x, q); w.y = mixTo(f.before.y, w.hole.y, q); w.seat = q; }
        if (t >= 1) this.seated(w);
      } else if (!w.in) {
        let x, y; if (held) { x = w.tx; y = w.ty; } else {
          const s = now / 1000, sway = calm ? 0 : 1; x = w.home.x + Math.sin(s * .7 + w.i * 1.7) * unit * .018 * sway; y = w.home.y + Math.sin(s * .9 + w.i * 2.3) * unit * .026 * sway;
          const r = w.reach ? (now - w.reach) / 1500 : 1; w.pulse = r < 1 ? Math.sin(Math.PI * r) : 0;
          if (r < 1) { const d = Math.hypot(w.hole.x - x, w.hole.y - y), g = Math.sin(Math.PI * Math.min(1, r * 1.15)) ** 2 * Math.min(unit * .26, d * .4), j = Math.sin(r * 34) * unit * .012 * (1 - r); x += (w.hole.x - x) / d * g; y += (w.hole.y - y) / d * g + j; }
        }
        const e = held ? .42 : .12; w.x += (x - w.x) * e; w.y += (y - w.y) * e; this.clear(w);
        const q = w.rope.p[20], t = this.tail({...w, angle: 0}), natural = Math.atan2(q.y - t.y, q.x - t.x) - (this.place.side ? 0 : Math.PI / 2), n = norm(natural), want = w.rest ?? (Math.abs(n) > 2.2 && w.angle ? Math.sign(w.angle) : Math.sign(n)) * Math.min(Math.abs(n) * .8, .85); w.angle += (want - w.angle) * .12;   // 전선이 당기는 쪽으로 꼬리가 돈다
      }
      const neat = w.in || (w.fly && now - w.fly.t0 > w.fly.ms * .4);
      w.rope.length += ((neat ? this.neat(w, w.rope.from) : this.free(w)) - w.rope.length) * (neat ? .10 : .06); w.rope.curl += ((neat ? 0 : held ? w.curlFree * .55 : w.curlFree) - w.rope.curl) * .07;
      if (w.knock) { w.knock *= .86; if (w.knock < .02) w.knock = 0; }
      w.rope.step(this.tail(w), this.tailDir(w), w.in ? .10 : .06);
      const g = w.in ? 1 : held || w.over ? .75 : w.pulse ? w.pulse * .7 : 0; w.glow += (g - w.glow) * .14; w.flash = (w.flash || 0) * .94;
      w.grab += ((held || w.over ? 1 : 0) - w.grab) * .2;
    }

    draw(now) {
      const c = this.cords, {place} = this, step = place.tile / 21, lit = this.drawn = this.lit, beam = this.beam; c.clear();
      const sets = this.list.map((w) => ({w, pts: w.rope.curve(step, now)})).sort((a, b) => (this.held?.w === a.w) - (this.held?.w === b.w));
      // 나중에 그린 가닥이 위에 놓이고, 아래 가닥에 옅은 그림자를 떨군다
      c.mouth(); sets.forEach(({w, pts}, i) => { if (i) c.shade(pts); c.strip(w.color, pts, lit); });
      c.cover();
      for (const {w} of sets) c.plug(w.color, w.x, w.y, w.angle, 1 + w.grab * .05 + (w.knock || 0) * .05, lit, w.seat);
      c.film();
      for (const {w} of sets) { const r = place.unit; c.light(w.ring.x, w.ring.y, r * (.26 + .22 * w.flash), w.glow * (w.in ? .85 : .7) * (1 - lit * .55)); c.light(w.hole.x, w.hole.y, r * .5, w.flash * .7); }
      if (beam !== undefined && beam !== null) for (const {pts} of sets) for (let i = 0; i < 7; i++) { const u = beam - i * .035; if (u < 0 || u > 1) continue; const q = pts[Math.round((pts.length - 1) * (1 - u))]; c.light(q.x, q.y, place.unit * (.17 - i * .012), (.62 - i * .075) * (1 - u * .72)); }
      for (const {w} of sets) { const b = this.buttons[w.color], t = this.tail(w), x = (w.x + t.x) / 2, y = (w.y + t.y) / 2; if (Math.hypot(x - (w.bx ?? -99), y - (w.by ?? -99)) < 2) continue;   // 거의 그대로면 단추를 옮기지 않는다
        w.bx = x; w.by = y; b.style.setProperty('--x', `${(x / place.size[0] * 100).toFixed(2)}%`); b.style.setProperty('--y', `${(y / place.size[1] * 100).toFixed(2)}%`); }
    }
  }

  const pt = ([x, y]) => ({x, y});
  // 깔때기 입구의 가운데와, 전선이 늘어서는 방향으로 잰 반지름
  function mouthOf(ring, across) {
    const x = ring.reduce((a, q) => a + q[0], 0) / ring.length, y = ring.reduce((a, q) => a + q[1], 0) / ring.length;
    return {x, y, half: Math.max(...ring.map((q) => Math.abs((q[0] - x) * across.x + (q[1] - y) * across.y)))};
  }
  const norm = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  Object.assign(Site.eight, { Wires });
})();
