/* 전선 놀이: 전선이나 플러그를 누르거나 조금만 당기면 같은 색 자리로 날아가 꽂힌다. 자리에 맞춰 끌 필요는 없다. 네 가닥이 모두 꽂히면 알린다 */
(() => {
  'use strict';
  const { Rope } = Site.eight;
  const NAMES = {o: '주황', y: '노랑', p: '분홍', v: '보라'};
  const ease = (t) => 1 - (1 - t) ** 3, mixTo = (a, b, k) => a + (b - a) * k, part = (k, f) => 1 - (1 - k) ** f;   // part: 60분의 1초에 k만큼 가던 것을 지난 시간 f에 맞춘 값
  const FIRST = 'first', ALL = 'all', HANG = .1;   // HANG: 꽂힌 전선이 처지는 힘. 8에서 9로 넘어가는 그림의 전선과 맞춘 값
  const TUG = .1, FLY = 620, LIFT = .14;   // TUG: 이만큼만 당기면(unit의 배수) 손을 떠나 스스로 꽂힌다, FLY: 날아가는 시간(ms), LIFT: 날아가는 길이 들리는 높이
  const calm = Site.isCalm();
  const lit = () => document.getElementById('scene-8').dataset.told === 'yes';

  class Wires extends EventTarget {
    constructor(cords, box, stage) {
      super(); this.cords = cords; this.box = box; this.stage = stage; this.lit = 0; this.list = []; this.held = null; this.led = null;
      this.buttons = Object.fromEntries(Object.keys(NAMES).map((c) => [c, this.makeButton(c)]));
    }

    // 장면이 보이는 동안만 돈다
    run(on) { if (on === this.on) return; this.on = on; if (on) { this.last = 0; this.redraw(); requestAnimationFrame((t) => this.frame(t)); } }
    redraw() { this.still = 0; }
    // 캔버스의 크기가 바뀌면 비워지므로, 다음 장면을 기다리지 않고 바로 다시 그린다
    paint() { this.redraw(); if (this.on && this.place && this.cords.tape) this.draw(performance.now()); }

    get count() { return this.list.filter((w) => w.in).length; }
    get done() { return this.count === 4; }

    // 화면이 바뀌면 자리 값을 새로 받아 다시 놓는다. how가 없으면 꽂은 것은 꽂은 채로, 꽂지 않은 것은 두던 자리에 그대로 둔다
    setup(place, how = this.list.length ? undefined : FIRST) {
      const was = new Map(how ? [] : this.list.map((w) => [w.color, {in: w.in, fly: Boolean(w.fly), at: w.moved && this.spot(w.home)}]));
      if (this.held) this.buttons[this.held.w.color].classList.remove('held');
      this.place = place; this.held = this.led = null; this.redraw();
      const rad = place.jdir * Math.PI / 180, base = {x: Math.cos(rad), y: -Math.sin(rad)}, side = place.side ? -1 : 1, across = {x: -base.y, y: base.x}, mouth = mouthOf(place.mouth, across), room = (mouth.half - place.thick / 2) * .84;   // room: 네 가닥의 가운데가 입구 안에서 벌어질 수 있는 폭
      this.list = place.order.map((color, i) => {
        const hole = pt(place.holes[i]), start = place.start[color], old = was.get(color), home = old?.at ? this.aside(color, this.there(old.at)) : pt(start), slot = (i - 1.5) * side, fan = slot * place.fan * .5, dir = {x: base.x * Math.cos(fan) - base.y * Math.sin(fan), y: base.x * Math.sin(fan) + base.y * Math.cos(fan)};
        const from = {x: mouth.x + across.x * slot / 1.5 * room, y: mouth.y + across.y * slot / 1.5 * room};
        const w = {color, i, hole, ring: pt(place.rings[i]), home, x: home.x, y: home.y, angle: old?.at ? 0 : start[6] ?? 0, rest: old?.at ? undefined : start[6], moved: Boolean(old?.at), in: how === ALL || (old ? old.in : color === place.ready), glow: 0, grab: 0, seat: 0, length: start[2], curlFree: start[3], z: i};
        if (w.in) { w.x = hole.x; w.y = hole.y; w.seat = 1; w.angle = 0; }
        w.rope = new Rope(from, dir, this.tail(w), this.tailDir(w), w.in ? this.neat(w, from) : this.free(w, from), place.thick * 5, place.thick * 1.1, w.in ? this.bow(w, from, place.thick * 3) : start[7]); w.rope.turns = start[4]; w.rope.phase = start[5]; w.rope.curl = w.in ? 0 : w.curlFree; w.rope.length = w.in ? this.neat(w, from) : this.free(w, from);
        if (w.in) w.rope.calm(HANG);
        return w;
      });
      this.sync();
      for (const w of this.list) if (was.get(w.color)?.fly && !w.in) this.plugIn(w, 220);   // 꽂히는 도중이었으면 마저 꽂는다
    }

    // 처음 모습으로 / 모두 꽂힌 모습으로 바로 놓는다. 알림은 보내지 않는다
    reset() { if (this.place) { this.lit = 0; this.beam = null; this.setup(this.place, FIRST); } }
    settle() { if (this.place) { this.beam = null; this.setup(this.place, ALL); } }

    // 전선이 노는 자리 안에서의 비율로 적은 자리와, 그 반대
    spot({x, y}) { const [x0, y0, w, h] = this.place.play; return [(x - x0) / w, (y - y0) / h]; }
    there([a, b]) { const [x0, y0, w, h] = this.place.play; return {x: x0 + a * w, y: y0 + b * h}; }
    // 다른 색 자리에는 들어가지 않고 밀려난다
    aside(color, home) { const {order, holes, unit, side} = this.place, r = unit * .36; order.forEach((o, i) => { const [x, y] = holes[i]; if (o !== color && Math.hypot(home.x - x, home.y - y) < r) side ? home.x = x + r * 1.25 : home.y = y + r * 1.25; }); return home; }

    neat(w, from) { const t = this.tail({...w, x: w.hole.x, y: w.hole.y, angle: 0}); return Math.hypot(t.x - from.x, t.y - from.y) * this.place.slack[w.i]; }
    // 꽂힌 전선이 휘는 쪽. 저절로 꽂히든, 끌어다 꽂든, 한 번에 놓이든 늘 같아야 다음 장면으로 넘어가는 그림과 두 줄로 겹치지 않는다
    bow(w, from, far = 1) { const t = this.tail({...w, x: w.hole.x, y: w.hole.y, angle: 0}), x = t.x - from.x, y = t.y - from.y, k = (this.place.side ? -far : far) / (Math.hypot(x, y) || 1); return [-y * k, x * k]; }
    // 플러그 꼬리가 깔때기 입구에 너무 붙지 않게 밀어낸다. 전선이 굽을 자리가 늘 남는다
    clear(w) {
      const t = this.tail(w), {from} = w.rope, room = this.place.thick * 7.5, x = t.x - from.x, y = t.y - from.y, d = Math.hypot(x, y) || 1;
      if (d < room) { w.x += x / d * (room - d); w.y += y / d * (room - d); }
    }

    // 꽂지 않은 전선의 길이. 플러그가 깔때기에 가까워지면 남는 만큼 깔때기 속으로 들어가, 길게 접히거나 감기지 않는다
    free(w, from = w.rope.from) { const t = this.tail(w); return this.restOf(w) !== undefined ? w.length : Math.min(w.length, Math.hypot(t.x - from.x, t.y - from.y) * 1.3 + this.place.unit * .3); }
    // 바닥에 누워 있는 각도. 시범을 보이는 빛에 끌려가는 동안(led)에는 전선이 당기는 쪽을 따른다
    restOf(w) { return this.led?.w === w ? undefined : w.rest; }
    tail(w) { const {tail, flange} = this.place.plugs[w.color], dx = tail[0] - flange[0], dy = tail[1] - flange[1], c = Math.cos(w.angle), s = Math.sin(w.angle); return {x: w.x + dx * c - dy * s, y: w.y + dx * s + dy * c}; }
    tailDir(w) { const {tail, flange} = this.place.plugs[w.color], dx = tail[0] - flange[0], dy = tail[1] - flange[1], d = Math.hypot(dx, dy), c = Math.cos(w.angle), s = Math.sin(w.angle); return {x: (dx * c - dy * s) / d, y: (dx * s + dy * c) / d}; }

    /* ---- 손 ---- */
    makeButton(color) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'plug'; b.setAttribute('aria-label', `${NAMES[color]} 전선`); this.box.append(b);
      const mine = () => this.list.find((w) => w.color === color);
      b.addEventListener('pointerdown', (e) => { if (e.button) return; const w = mine(), p = this.point(e); b.setPointerCapture(e.pointerId); w.fly = null; w.rest = undefined; this.held = {w, sx: p.x, sy: p.y, dx: w.x - p.x, dy: w.y - p.y, moved: false, wasIn: w.in}; b.classList.add('held'); });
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
      if (!h.moved && e.pointerType !== 'mouse' && lit() && Math.abs(p.y - h.sy) > Math.abs(p.x - h.sx)) return;   // 불이 켜진 뒤 손가락을 위아래로 쓸면 스크롤이다(css의 touch-action)
      if (!h.moved) { h.moved = true; if (w.in) this.pull(w); }
      const [x, y, wd, ht] = this.place.play; w.tx = Math.max(x, Math.min(x + wd, p.x + h.dx)); w.ty = Math.max(y, Math.min(y + ht, p.y + h.dy));
      if (!h.wasIn && far > this.place.unit * TUG) { this.held = null; this.buttons[color].classList.remove('held'); this.plugIn(w, FLY); return; }
      const near = Math.hypot(p.x + h.dx - w.hole.x, p.y + h.dy - w.hole.y); h.near = near; if (near > this.place.unit * .34) h.free = true;
      if (near < this.place.unit * .17 && h.free) { this.held = null; this.buttons[color].classList.remove('held'); this.plugIn(w, 170); }
    }

    drop(e, color) {
      const h = this.held; if (!h || h.w.color !== color) return; this.held = null; this.buttons[color].classList.remove('held');
      if (!h.moved || !h.wasIn) { if (!lit()) this.press(this.point(e), h.w); return; }   // 불이 켜진 뒤에는 끌어야 뽑힌다. 누르면 다음 장면으로 간다(js/core/tap.js)
      const w = h.w; if (h.near < this.place.unit * .30) { this.plugIn(w, 220); return; }
      w.home = this.aside(w.color, {x: w.tx, y: w.ty}); w.moved = true;
    }

    // 전선 하나를 누른 것. 이미 꽂힌 전선이나 빈 곳을 눌렀으면 거기서 가장 가까운, 아직 꽂지 않은 전선이 대신 날아간다
    press(p, w = null) { const one = w && !w.in ? w : this.near(p); if (one) { one.rest = undefined; this.plugIn(one, calm ? 0 : FLY); } }
    near(p, far = Infinity) {
      let best = null;
      for (const w of this.list) if (!w.in && !w.fly) for (const q of [w, this.tail(w), ...w.rope.p]) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < far) { far = d; best = w; } }
      return best;
    }
    // 마우스가 다가온 전선은 살짝 들리고, 꽂힐 자리가 빛난다
    look(p) { const one = p && this.near(p, this.place.unit * .3); for (const w of this.list) if (!w.in) w.over = w === one; return one; }

    toggle(w) { if (w.in) { this.pull(w); w.home = pt(this.place.start[w.color]); w.moved = false; w.rest = this.place.start[w.color][6]; } else this.plugIn(w, calm ? 0 : FLY); }

    /* ---- 꽂고 빼기 ---- */
    plugIn(w, ms) {
      if (w.fly) return; const a = {x: w.x, y: w.y, angle: w.angle}, {side, unit} = this.place, before = {x: w.hole.x + (side ? unit * .16 : 0), y: w.hole.y + (side ? 0 : unit * .16)};
      w.fly = {t0: performance.now(), ms: ms + 1, a, before}; this.buttons[w.color].setAttribute('aria-pressed', 'true');
    }

    seated(w) {
      w.fly = null; w.in = true; w.seat = 1; w.x = w.hole.x; w.y = w.hole.y; w.angle = 0; w.flash = 1; w.knock = 1; this.sync();
      this.dispatchEvent(new CustomEvent('change', {detail: {count: this.count, plugged: true}}));
    }

    pull(w) { w.in = false; w.seat = 0; w.tx = w.x; w.ty = w.y; this.sync(); this.dispatchEvent(new CustomEvent('change', {detail: {count: this.count}})); }

    // 다음 장면으로 넘어갈 때처럼, 손대지 않아도 저절로 가지런해진다
    finish() {
      if (performance.now() < (this.tidy ?? 0)) return; this.tidy = performance.now() + 1200;
      this.list.filter((w) => !w.in && !w.fly).forEach((w, i) => setTimeout(() => { if (!w.in && !w.fly && this.list.includes(w)) this.plugIn(w, calm ? 0 : 520); }, calm ? 0 : i * 190));
    }

    sync() { for (const w of this.list) { const b = this.buttons[w.color]; b.setAttribute('aria-pressed', String(w.in)); b.style.setProperty('--z', w.in ? 1 : 2); } }

    /* ---- 한 장면 그리기 ---- */
    frame(now) {
      if (!this.on) return; requestAnimationFrame((t) => this.frame(t)); if (!this.place || !this.cords.tape || document.hidden) return;
      if (this.quiet() && ++this.still > 120) return;   // 다 정리되어 움직임이 없으면 다시 그리지 않는다
      const past = this.last ? now - this.last : 17; this.last = now; if (past <= 0) return;
      this.demo?.step(Math.min(100, past) / 1000); this.tick(past, now); this.draw(now);
    }

    // 지난 시간만큼 움직인다. 60분의 1초보다 짧든 길든 같은 빠르기이고, 길게 쉬었으면 잠깐 쉰 것으로 친다
    tick(past, now) {
      const ms = Math.min(100, past), steps = Math.ceil(ms / 34), f = ms / steps / 16.7;
      for (const w of this.list) for (let i = 0; i < steps; i++) this.live(w, now, f);
    }

    quiet() {
      const same = this.done && !this.held && this.beam == null && this.drawn === this.lit && this.list.every((w) => !w.fly && !w.over && !w.knock && !(w.flash > .01) && w.grab < .01);
      if (!same) this.still = 0; return same;
    }

    live(w, now, f = 1) {
      const held = this.held?.w === w && this.held.moved, led = this.led?.w === w && this.led, {unit} = this.place;
      if (w.fly) {
        const f = w.fly, t = Math.min(1, (now - f.t0) / f.ms), a = Math.min(1, t / .78), k = a < .5 ? 2 * a * a : 1 - (2 - 2 * a) ** 2 / 2;
        w.x = mixTo(f.a.x, f.before.x, k); w.y = mixTo(f.a.y, f.before.y, k) - Math.sin(Math.PI * k) * unit * LIFT * (f.ms > 400); w.angle = mixTo(f.a.angle, 0, k);
        if (t > .78) { const q = ((t - .78) / .22) ** 1.6; w.x = mixTo(f.before.x, w.hole.x, q); w.y = mixTo(f.before.y, w.hole.y, q); w.seat = q; }
        if (t >= 1) this.seated(w);
      } else if (!w.in) {
        let x, y; w.pulse = led ? led.k : (w.pulse || 0) * .9 ** f; if (held) { x = w.tx; y = w.ty; } else if (led) { x = led.x; y = led.y; } else {
          const s = now / 1000, sway = calm ? 0 : 1; x = w.home.x + Math.sin(s * .7 + w.i * 1.7) * unit * .018 * sway; y = w.home.y + Math.sin(s * .9 + w.i * 2.3) * unit * .026 * sway;
        }
        if (Boolean(led) !== Boolean(w.led)) { w.soft = 0; w.led = Boolean(led); } if (w.soft < 1) w.soft = held ? 1 : Math.min(1, w.soft + .022 * f);   // 빛이 잡고 놓는 순간에 튀지 않게, 따라가는 힘을 서서히 준다
        const e = part(held ? .42 : led ? .3 : .12 * (w.soft ?? 1) ** 2, f); w.x += (x - w.x) * e; w.y += (y - w.y) * e; this.clear(w);
        const q = w.rope.p[20], t = this.tail({...w, angle: 0}), natural = Math.atan2(q.y - t.y, q.x - t.x) - (this.place.side ? 0 : Math.PI / 2), n = norm(natural), want = this.restOf(w) ?? (Math.abs(n) > 2.2 && w.angle ? Math.sign(w.angle) : Math.sign(n)) * Math.min(Math.abs(n) * .8, .85); w.angle += (want - w.angle) * part(.12 * (w.soft ?? 1), f);   // 전선이 당기는 쪽으로 꼬리가 돈다
      }
      const neat = w.in || (w.fly && now - w.fly.t0 > w.fly.ms * .4);
      w.rope.length += ((neat ? this.neat(w, w.rope.from) : this.free(w)) - w.rope.length) * part(neat ? .10 : .06, f); w.rope.curl += ((neat ? 0 : held || led ? w.curlFree * .55 : w.curlFree) - w.rope.curl) * part(.07, f);
      if (w.knock) { w.knock *= .86 ** f; if (w.knock < .02) w.knock = 0; }
      if (w.in) this.hang(w, f); else w.rope.step(this.tail(w), this.tailDir(w), .06, f);
      const g = w.in ? 1 : held || w.over || w.fly ? .75 : w.pulse ? w.pulse * .7 : 0; w.glow += (g - w.glow) * part(.14, f); w.flash = (w.flash || 0) * .94 ** f;
      w.grab += ((held || w.over ? 1 : 0) - w.grab) * part(.2, f);
    }

    // 꽂힌 전선은 60분의 1초씩 끊어 움직인다. 처지는 만큼이 한 번에 가는 시간에 따라 달라서, 그러지 않으면 화면이 1초에 그리는 장 수마다 다른 모양으로 멈춘다
    hang(w, f) { for (w.due = (w.due ?? 0) + f; w.due >= 1; w.due -= 1) { w.rope.lean(this.bow(w, w.rope.from), 1); w.rope.step(this.tail(w), this.tailDir(w), HANG); } }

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
