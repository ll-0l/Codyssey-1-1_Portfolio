/* 전선과 플러그 그리기. Blender에서 열두 방향으로 찍은 천 전선 무늬를 곡선 위에 촘촘히 깔고, 매끈한 선 모양으로 오린다 */
(() => {
  'use strict';
  const ANGLES = 12, ROWS = 13, STRIDE = 3, SLICES = 21 / STRIDE, PAD = 6 / 138, STRAIGHT = .05, BASE = {o: '#d9502f', y: '#d99a34', p: '#e08aa0', v: '#8370d0'}, ROW = {o: 0, y: 1, p: 2, v: 3};

  const SOFT = 1.3, GRAIN = .017;   // GRAIN은 film.py의 알갱이 세기

  class Cords {
    constructor(canvas) {
      this.canvas = canvas; this.ctx = canvas.getContext('2d');
      this.grain = grain();
      this.glow = glow([[0, .95], [.12, .62], [.3, .27], [.55, .085], [.8, .015], [1, 0]], '255,206,132');
    }

    load(name, time) {
      const get = (part) => Object.assign(new Image(), {src: `images/08-wires/${name}-${time}-${part}.webp`});
      const tape = get('cords'), plugs = get('plugs'), mine = this.want = `${name}-${time}`;
      // 한 번 풀어 둔 캔버스에서 잘라 쓰면 그릴 때마다 그림을 다시 풀지 않는다
      const copy = (im) => { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0); return c; };
      return Promise.all([tape.decode(), plugs.decode()]).then(() => { if (this.want === mine) { this.tape = copy(tape); this.plugs = copy(plugs); } });
    }

    // area: 전선이 노는 자리 [x, y, w, h], 단위는 그림의 픽셀
    resize(place, width) {
      this.place = place; const d = devicePixelRatio || 1, [x, y, w, h] = place.area;
      const k = Math.min(width / place.size[0] * d, SOFT), wide = Math.round(w * k), high = Math.round(h * k);
      if (k === this.k && this.canvas.width === wide && this.canvas.height === high && this.x0 === x && this.y0 === y) return; this.k = k;   // 배경 그림보다 또렷해지면 전선만 떠 보이므로 그림과 같은 촘촘함까지만 그린다
      this.canvas.width = wide; this.canvas.height = high; this.x0 = x; this.y0 = y;
    }

    // 멀리 있는 동안에는 캔버스를 비워 메모리를 돌려준다
    rest() { this.canvas.width = this.canvas.height = 1; }

    clear() { this.ctx.setTransform(1, 0, 0, 1, 0, 0); this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height); this.used = [1e9, 1e9, -1e9, -1e9]; }

    // 이번에 그린 자리의 바깥 네모. 알갱이를 이 안에만 얹는다
    mark(x, y, r) { const u = this.used; u[0] = Math.min(u[0], x - r); u[1] = Math.min(u[1], y - r); u[2] = Math.max(u[2], x + r); u[3] = Math.max(u[3], y + r); }

    // 전선 한 가닥. 곡선을 따라 매끈한 전선 모양으로 오려 둔 자리에 바탕색과 무늬를 넘치게 깐다.
    // 그래서 어느 쪽으로 휘어도 사이가 벌어지지 않고 가장자리가 매끈하다
    strip(color, points, lit) {
      const {ctx, k} = this, r = this.place.thick / 2, last = points.length - 1, skin = new Path2D();
      for (let i = 0; i <= last; i++) skin.lineTo(points[i].x - Math.sin(points[i].a) * r, points[i].y + Math.cos(points[i].a) * r);
      for (let i = last; i >= 0; i--) skin.lineTo(points[i].x + Math.sin(points[i].a) * r, points[i].y - Math.cos(points[i].a) * r);
      ctx.save(); ctx.setTransform(k, 0, 0, k, -this.x0 * k, -this.y0 * k); ctx.clip(skin); ctx.fillStyle = BASE[color]; ctx.fill(skin);
      this.weave(color, points, lit); ctx.restore();
    }

    // 천 무늬: 곡선의 방향에 가까운 두 각도의 그림을 섞어 빛의 방향이 끊기지 않게 한다
    weave(color, points, lit) {
      const {ctx, k, tape, x0, y0} = this, {tile} = this.place, ch = tape.height / (ROWS * 4), half = tape.width / 2, pad = half * PAD, cw = half - pad * 2, sw = cw / SLICES, more = cw / tile, h = ch * tile / cw, w = tile / SLICES;
      for (let i = 0, m = 1; i < points.length; i += STRIDE * m) {
        // 거의 곧은 데서는 조각 여럿을 한 번에 깐다. 그리는 횟수가 줄어 느린 브라우저에서도 끊기지 않는다
        const n = i / STRIDE % SLICES, at = points[i]; m = 1; while (n + m < SLICES && points[i + STRIDE * m] && Math.abs(Math.sin(points[i + STRIDE * m].a - at.a)) < STRAIGHT) m++;
        const mid = i + STRIDE * (m - 1) / 2, q0 = points[Math.floor(mid)], q1 = points[Math.ceil(mid)], q = q0 === q1 ? q0 : {x: (q0.x + q1.x) / 2, y: (q0.y + q1.y) / 2, a: q0.a}, wide = w * m + 1.1, back = Math.cos(q.a) < 0, up = back ? q.a - Math.PI : q.a, turn = ((-up / Math.PI * ANGLES) % ANGLES + ANGLES) % ANGLES, a0 = Math.floor(turn), mix = turn - a0;
        this.mark(q.x, q.y, wide); const sx = pad + (back ? SLICES - m - n : n) * sw - more, c = Math.cos(up) * k, s = Math.sin(up) * k;
        ctx.setTransform(c, s, -s, c, (q.x - x0) * k, (q.y - y0) * k);
        // 세로로 선 조각은 위로 뻗을 때와 아래로 뻗을 때 빛이 반대라 따로 둔다(열셋째 줄)
        const put = (row, alpha, side) => { if (alpha > .03) { ctx.globalAlpha = alpha; ctx.drawImage(tape, side * half + sx, (ROW[color] * ROWS + row) * ch + 1, sw * m + more * 2, ch - 2, -wide / 2, -h / 2, wide, h); } };
        const next = (a0 + 1) % ANGLES, row = (r) => (r === 6 && s > 0 ? 12 : r);
        if (lit < 1) { put(row(a0), 1, 0); put(row(next), mix, 0); }
        if (lit > 0) { put(row(a0), lit, 1); put(row(next), mix * lit, 1); }
      }
    }

    // 필름 알갱이. 전선이 움직여도 알갱이는 배경 그림의 것처럼 제자리에 있다
    film() {
      const {ctx, k, place} = this, s = Math.max(.8, place.size[0] / 1600), [x0, y0, x1, y1] = this.used, at = (v, o) => (v - o) / s; ctx.setTransform(k * s, 0, 0, k * s, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = this.pattern ??= ctx.createPattern(this.grain, 'repeat'); ctx.fillRect(at(x0, this.x0), at(y0, this.y0), (x1 - x0) / s, (y1 - y0) / s); ctx.globalCompositeOperation = 'source-over';
    }

    // 갈림목의 입구. 전선이 이 어두운 안쪽에서 나온다
    mouth() {
      const {ctx, k, place} = this; ctx.setTransform(k, 0, 0, k, -this.x0 * k, -this.y0 * k); ctx.globalAlpha = 1; ctx.fillStyle = '#26111c'; ctx.beginPath(); place.mouth.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.fill();
    }

    // 깔때기 앞면만큼 전선을 지운다. 밑에 있는 배경 그림의 앞면이 그대로 드러나, 전선은 늘 입구 속에서 나오는 것처럼 보인다.
    // 앞면을 따로 얹는 그림이 없으므로 그림이 늦게 오거나 빠져도 전선 끝이 드러나지 않는다
    cover() {
      const {ctx, k, place} = this, [w, h] = place.size; ctx.setTransform(k, 0, 0, k, -this.x0 * k, -this.y0 * k); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000';
      ctx.beginPath(); place.front.forEach(([x, y]) => ctx.lineTo(x * w, y * h)); ctx.closePath(); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
    }

    // 아래에 있는 전선 위로만 떨어지는 옅은 그림자
    shade(points) {
      const {ctx, k} = this; if (points.length < 2) return;
      ctx.save(); ctx.setTransform(k, 0, 0, k, -this.x0 * k, -this.y0 * k); ctx.globalCompositeOperation = 'source-atop'; ctx.lineCap = 'butt';
      for (const [wide, a] of [[1.75, .10], [1.35, .16], [1.05, .20]]) {
        ctx.strokeStyle = `rgba(16,10,40,${a})`; ctx.lineWidth = this.place.thick * wide; ctx.beginPath();
        for (let i = 0; i < points.length; i += 3) ctx.lineTo(points[i].x - this.place.thick * .22, points[i].y + this.place.thick * .34);
        ctx.stroke();
      }
      ctx.restore();
    }

    plug(color, x, y, angle, scale, lit, inside) {
      const {ctx, k, plugs, place} = this; this.mark(x, y, place.cell); const cw = plugs.width / 4, ch = plugs.height / 2, w = place.cell, {flange: [fx, fy], tip: end, rim} = place.plugs[color];
      const c = Math.cos(angle) * k * scale, s = Math.sin(angle) * k * scale;
      ctx.save(); ctx.setTransform(c, s, -s, c, (x - this.x0) * k, (y - this.y0) * k);
      if (inside > 0) {   // 구멍에 들어간 만큼 핀을 가린다. 구멍 앞에 닿는 둥근 황동 턱(rim)은 가리지 않는다
        const tip = place.side ? end[0] - fx : end[1] - fy, cut = tip * (1 - inside);
        ctx.beginPath(); place.side ? ctx.rect(cut, -w, w * 2, w * 2) : ctx.rect(-w, cut, w * 2, w * 2); rim.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.closePath(); ctx.clip();
      }
      const put = (row, a) => { ctx.globalAlpha = a; ctx.drawImage(plugs, ROW[color] * cw, row * ch, cw, ch, -w / 2 - fx, -w / 2 - fy, w, w); };
      if (lit < 1) put(0, 1); if (lit > 0) put(1, lit);
      ctx.restore();
    }

    light(x, y, r, a) {
      if (a <= .01) return; const {ctx, k} = this; ctx.setTransform(k, 0, 0, k, -this.x0 * k, -this.y0 * k); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, a);
      ctx.drawImage(this.glow, x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
  }

  // 밝은 알갱이와 어두운 알갱이가 고르게 섞인 256칸짜리 무늬
  function grain() {
    const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n), r = new Float32Array(n * n); let seed = 3;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); for (let i = 0; i < r.length; i++) r[i] = rnd() + rnd() + rnd() - 1.5;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let v = 0; for (const [a, b, w] of [[0, 0, .30], [1, 0, .13], [-1, 0, .13], [0, 1, .13], [0, -1, .13], [1, 1, .045], [-1, -1, .045], [1, -1, .045], [-1, 1, .045]]) v += r[(y + b + n) % n * n + (x + a + n) % n] * w;
      v = v / .5 / .397 * GRAIN; const i = (y * n + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = v > 0 ? 255 : 0; d.data[i + 3] = Math.min(255, Math.abs(v) * 1.9 * 255);
    }
    g.putImageData(d, 0, 0); return c;
  }

  function glow(stops, rgb) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    stops.forEach(([at, a]) => r.addColorStop(at, `rgba(${rgb},${a})`)); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return c;
  }

  Object.assign(Site.eight, { Cords });
})();
