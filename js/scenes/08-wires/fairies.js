/* 작은 빛 요정들. 전구에서 나와 저마다의 자리에서 8자를 그리며 난다 */
(() => {
  'use strict';
  const SHEET = 320, FLAP = [0, 1, 2, 3, 4, 3, 2, 1];
  const ease = (t) => 1 - (1 - t) ** 3;

  class Fairies {
    constructor(canvas, stage) {
      this.canvas = canvas; this.stage = stage; this.ctx = canvas.getContext('2d');
      this.sheets = []; this.on = false; this.raf = 0;
      this.list = []; this.dust = []; this.alive = false; this.pointer = null; this.day = false;
      this.calm = Site.isCalm();
      this.halo = this.makeGlow([[0, .34], [.15, .27], [.32, .165], [.5, .085], [.7, .032], [.86, .009], [1, 0]], '255,200,128');
      this.speck = this.makeGlow([[0, 1], [.16, .85], [.34, .34], [.6, .08], [1, 0]], '255,236,190');
    }

    // 낮과 밤의 필름 색에 맞춘 그림
    get sheet() { const i = this.day ? 1 : 0; return this.sheets[i] ??= Object.assign(new Image(), {src: `images/08-wires/fairy-${this.day ? 'day' : 'night'}.webp`}); }

    // 경계가 보이지 않게 여러 단계로 옅어지는 빛 한 점
    makeGlow(stops, rgb) {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      stops.forEach(([at, a]) => r.addColorStop(at, `rgba(${rgb},${a})`));
      g.fillStyle = r; g.fillRect(0, 0, 128, 128); return c;
    }

    resize() {
      const d = Math.min(devicePixelRatio || 1, 2), w = this.canvas.offsetWidth, h = this.canvas.offsetHeight;
      this.w = w; this.h = h; this.canvas.width = w * d; this.canvas.height = h * d; this.d = d;
      this.box = {x: this.stage.offsetLeft, y: this.stage.offsetTop, w: this.stage.offsetWidth, h: this.stage.offsetHeight};
    }

    release(place) {
      this.resize(); this.place = place; this.alive = true; this.leaving = 0; this.t0 = performance.now(); this.dust = [];
      this.list = place.fairies.map(([x, y, size, rx, ry, speed], i) => ({x, y, size, rx, ry, speed, i, ph: i * 1.9, delay: i * 260, px: 0, py: 0, sx: 0, sy: 0, face: 1, tilt: 0}));
      this.ask();
    }

    // 장면이 보이는 동안만 난다. 쉬었다 돌아오면 쉰 만큼 시계를 늦춰 이어 난다
    run(on) {
      if (on === this.on) return; this.on = on;
      if (!on) { this.rested = performance.now(); return; }
      if (this.alive && this.rested) this.t0 += performance.now() - this.rested; this.rested = 0; if (this.alive) this.ask();
    }

    ask() { cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame((t) => this.frame(t)); }

    // 바로 사라진다. 멀어지면 캔버스도 비운다
    clear() { cancelAnimationFrame(this.raf); this.alive = false; this.list = []; this.canvas.width = this.canvas.height = 1; }

    dismiss() { this.leaving = performance.now(); }

    frame(now) {
      if (!this.on || !this.alive) return;
      const {ctx, box, d} = this, bulb = this.place.bulb;
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, this.w, this.h);
      const out = this.leaving ? Math.max(0, 1 - (now - this.leaving) / 450) : 1;
      this.drawDust(now, out);
      for (const f of this.list) {
        const age = now - this.t0 - f.delay; if (age < 0) continue;
        const k = this.calm ? 1 : ease(Math.min(1, age / 2100)), s = this.calm ? 0 : age / 1000 * f.speed;
        const hx = f.x + f.rx * Math.sin(s + f.ph) + f.rx * .22 * Math.sin(s * 2.7 + f.i), hy = f.y + f.ry * Math.sin(2 * (s + f.ph)) + f.ry * .3 * Math.sin(s * 3.1);
        const bow = Math.sin(Math.PI * k) * .07;
        let x = box.x + box.w * (bulb[0] + (hx - bulb[0]) * k), y = box.y + box.h * (bulb[1] + (hy - bulb[1]) * k - bow);
        this.shy(f, x, y); x += f.sx; y += f.sy;
        const vx = x - (f.px || x), vy = y - (f.py || y);
        if (Math.abs(vx) > .12) f.face += ((vx > 0 ? -1 : 1) - f.face) * .12;
        f.tilt += (Math.max(-.45, Math.min(.45, vx * .10)) - f.tilt) * .08;
        const size = Math.max(box.w * f.size, f.size > this.place.big ? 56 : 36), a = out * Math.min(1, age / 350);
        if (!this.calm && Math.random() < .16 && Math.hypot(vx, vy) > .2) this.dust.push({x, y: y + size * .3, r: .7 + Math.random() * 1.5, t: now, life: 900 + Math.random() * 900, dx: (Math.random() - .5) * 10});
        this.draw(f, x, y, size, a, now); f.px = x; f.py = y;
      }
      if (this.leaving && !out) { this.alive = false; ctx.clearRect(0, 0, this.w, this.h); return; }
      if (!this.calm || this.leaving || !this.sheet.complete || now - this.t0 < 2600) this.ask();
    }

    // 마우스가 다가오면 수줍게 비켰다가 돌아온다
    shy(f, x, y) {
      let tx = 0, ty = 0;
      if (this.pointer) { const dx = x - this.pointer.x, dy = y - this.pointer.y, r = Math.hypot(dx, dy) || 1, R = 130; if (r < R) { const p = (1 - r / R) * 74; tx = dx / r * p; ty = dy / r * p; } }
      f.sx += (tx - f.sx) * .07; f.sy += (ty - f.sy) * .07;
    }

    drawDust(now, out) {
      const {ctx} = this; this.dust = this.dust.filter((p) => now - p.t < p.life);
      for (const p of this.dust) { const q = (now - p.t) / p.life; const s = p.r * (1 - q * .5) * 6; ctx.globalAlpha = Math.sin(Math.PI * Math.min(1, q * 1.4 + .15)) * (1 - q) * .8 * out; ctx.drawImage(this.speck, p.x + p.dx * q - s / 2, p.y + 26 * q - s / 2, s, s); }
      ctx.globalAlpha = 1;
    }

    draw(f, x, y, size, a, now) {
      const {ctx} = this, bob = this.calm ? 0 : Math.sin(now / 480 + f.i) * 2, fr = this.calm ? 0 : FLAP[Math.floor(now / 34 + f.i * 3) % FLAP.length];
      ctx.save(); ctx.translate(x, y + bob);
      if (!this.day) ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a * (this.day ? .45 : 1); const g = size * 2.5; ctx.drawImage(this.halo, -g / 2, -g / 2, g, g);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a; ctx.rotate(f.tilt); const w = Math.max(.35, Math.abs(f.face)) * Math.sign(f.face || 1); ctx.scale(w, 1);
      if (this.sheet.complete) ctx.drawImage(this.sheet, fr * SHEET, 0, SHEET, SHEET, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
  }

  Object.assign(Site.eight, { Fairies });
})();
