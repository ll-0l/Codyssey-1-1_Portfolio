/* 빛 한 알. 손을 따라오고, 가만히 두면 장면의 ㅇ 둘레를 스스로 돈다. ㅇ에 가까워지면 장면이 깨어난다(wake, bloom) */
(() => {
  'use strict';
  const { gl: tools, shaders, dust } = Site.magic;
  const HOLD = 2.6;                       // 손이 멈춘 뒤 이만큼(초)은 그 자리를 지킨다
  const SHARP = 1.25;                     // 화면 점 하나에 그리는 점의 수
  const PLAIN = { kind: -1, reach: 1.1, lift: 0, size: 0.05, far: 6.8, cam: [1.05, 0.66, 0, 0], depth: [2, 0, 0.62], rings: [] };
  const STEAM = { wide: [0.86, 1.06], grow: 0.10, spin: 1, rise: 0.55, from: [-0.05, 0.1] };
  const FLAT = { wide: [0.86, 1.06], grow: 0.28, spin: 1, rise: 0.05, from: [0, 0] };

  const SWELL = { wake: 0.016, tap: 0.03 };   // ㅇ에 다가갔을 때와 눌렀을 때 다른 시간이 비치는 자리가 커지는 만큼(화면 짧은 쪽의 비율). 숨 쉬듯 조금만

  const FAST = 0.026;                     // 한 장이 이보다 오래 걸리면(초) 느린 것으로 본다
  const LEAST = 0.4;                      // 이보다 거칠어진 뒤로는 더 낮추지 않는다

  const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x));
  const near = (value, to, k) => value + (to - value) * k;
  const fade = (dt, speed) => 1 - Math.exp(-dt * speed);
  const unit = (v) => { const r = Math.hypot(...v) || 1; return v.map((x) => x / r); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  /* 느릴 때 스스로 가벼워지는 셈. 마흔다섯 장의 평균을 보고 그림을 거칠게 해 본 다음, 그래도 그대로면 빛 탓이 아니므로 되돌려 놓고 그냥 둔다
     (배터리를 아끼느라 1초에 서른 장만 그리는 사파리나, 다른 그림이 무거운 장면). 낮추면 빨라지는데도 여전히 버거울 때만 지친 것으로 본다(tired) */
  const pacer = (fine) => {
    const me = { fine, tired: false };
    let [sum, count, before, calm, worn] = [0, 0, 0, 0, 0];
    me.again = () => { sum = count = before = calm = worn = 0; me.fine = Math.min(1, me.fine / 0.7); };   // 새 장면에서는 다시 또렷하게 해 본다
    /* took: 이번 장에 걸린 때(초). 또렷함(fine)이 바뀌면 true */
    me.count = (took) => {
      if (took > 0.12) return false;                    // 그림을 받거나 창을 옮긴 순간의 한 번짜리 멈칫
      sum += took;
      count += 1;
      if (count < 45) return false;
      const pace = sum / count;
      sum = count = 0;
      const was = before;
      before = 0;
      if (pace < FAST) { worn = 0; return false; }
      if (was && pace > was * 0.9) { me.fine = Math.min(1, me.fine / 0.7); calm = 20; return true; }
      if (calm > 0) { calm -= 1; return false; }
      if (me.fine > LEAST) { before = pace; me.fine *= 0.7; return true; }
      worn += pace > 0.045 ? 1 : 0;
      me.tired = worn > 2;
      return false;
    };
    return me;
  };

  Site.magic.light = async (canvas, fine = 1) => {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
    if (!gl) return null;
    const made = [tools.program(gl, shaders.quad, shaders.surface), tools.program(gl, shaders.dustV, shaders.dustF)];
    await Site.linked(gl, ...made);
    const [face, cloud] = made.map((p) => tools.slots(gl, p));
    const grains = dust();

    const quad = gl.createVertexArray();
    gl.bindVertexArray(quad);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(face.p, 'p');
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    const swarm = gl.createVertexArray();
    const store = gl.createBuffer();
    gl.bindVertexArray(swarm);
    gl.bindBuffer(gl.ARRAY_BUFFER, store);
    gl.bufferData(gl.ARRAY_BUFFER, grains.spots.byteLength, gl.DYNAMIC_DRAW);
    [['at', 4, 0], ['look', 2, 16]].forEach(([name, size, from]) => {
      const slot = gl.getAttribLocation(cloud.p, name);
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 24, from);
    });
    const blank = tools.skin(gl, new ImageData(1, 1));

    /* plain: 그림 없이 빛만, spec: 장면의 값, kit: 올려 둔 그림, box: 그림 상자가 화면의 어디에 있는지(0~1) */
    const me = { spec: PLAIN, kit: null, plain: true, quiet: true, box: [0, 0, 1, 1], at: [0, 0, -6.8], pull: [0, 0, 0], hand: null, told: -9, way: null, quick: 9, t: 0, wake: 0, bloom: 0, open: 0, tap: 0, near: 0, dark: false, halo: [], stir: [0, 0], size: 1, show: 0 };
    const pace = pacer(fine);

    /* ---------- 화면(0~1) ↔ 그림(0~1) ↔ 공간 ---------- */
    const fit = () => { const [x, y, w, h] = me.box; return [1 / w, 1 / h, (0.5 - x) / w, (0.5 - y) / h]; };
    const inside = (x, y) => { const f = fit(); return [(x - 0.5) * f[0] + f[2], (y - 0.5) * f[1] + f[3]]; };
    const place = ([x, y], z) => { const { cam } = me.spec; return [((x - 0.5) * cam[0] + cam[2]) * z, ((0.5 - y) * cam[1] + cam[3]) * z, -z]; };
    const seen = (P) => {
      const { cam } = me.spec;
      const f = fit();
      return [((P[0] / -P[2] - cam[2]) / cam[0] + 0.5 - f[2]) / f[0] + 0.5, (0.5 - (P[1] / -P[2] - cam[3]) / cam[1] - f[3]) / f[1] + 0.5];
    };
    const under = (x, y) => {
      const spot = inside(x, y);
      const { far, lift, depth: [zoom, low, high] } = me.spec;
      if (!me.kit) return place(spot, far);
      const d = me.kit.read(...spot.map((v) => clamp(v))) * (high - low) + low;
      return place(spot, Math.min(d > 0.03 ? zoom / d : far, far) - lift);
    };
    const around = (index, turn, wide, up) => {
      const ring = me.spec.rings[index];
      if (!ring) return null;
      const u = unit(cross(ring.axis, [0, 1, 0.2]));
      const w = cross(ring.axis, u);
      return ring.at.map((v, i) => v + (u[i] * Math.cos(turn) + w[i] * Math.sin(turn)) * ring.r * wide + ring.axis[i] * up);
    };
    /* 스스로 도는 길 */
    const drift = () => {
      const { rings, idle, lift } = me.spec;
      if (me.halo.length && !rings.length) {
        const [x, y, r] = me.halo[Math.floor(me.t / 14) % me.halo.length];
        const shape = canvas.width / canvas.height;
        const [sx, sy] = shape > 1 ? [1 / shape, 1] : [1, shape];
        return place(inside(x + Math.cos(me.t * 0.8) * r * 0.8 * sx, y + Math.sin(me.t * 0.8) * r * 0.8 * sy), me.spec.far);
      }
      if (!rings.length) return place(inside(0.5 + 0.26 * Math.sin(me.t * 0.31), 0.52 + 0.17 * Math.sin(me.t * 0.47 + 1)), me.spec.far);
      if (rings.length > 1) {
        const k = (Math.sin(me.t * 0.23 - 1.2) + 1) / 2;
        const [a, b] = [around(0, me.t * 0.95, 1.18, lift), around(1, -me.t * 0.95, 1.18, lift)];
        return a.map((v, i) => near(v, b[i], k * k * (3 - 2 * k)));
      }
      const breath = Math.sin(me.t * 0.31);
      const { wide = 1.32, swing = 0.42, up = 0.12, dive = 0.42 } = idle ?? {};
      return around(0, me.t * 0.72, wide - swing * breath, up - dive * breath);
    };

    /* ---------- 움직이기 ---------- */
    const awake = (dt) => {
      const shape = canvas.width / canvas.height;
      let touch = 0;
      if (!me.quiet && me.spec.rings.length) {
        const far = me.spec.rings.map((ring) => Math.hypot(...ring.at.map((v, i) => v - me.at[i])) / ring.r);
        me.near = Math.max(0, far.indexOf(Math.min(...far)));
        touch = clamp((2.05 - far[me.near]) / 0.7);
      }
      const spot = seen(me.at);
      me.halo.forEach(([x, y, r], i) => {
        const far = Math.hypot((x - spot[0]) * Math.max(1, shape), (y - spot[1]) * Math.max(1, 1 / shape)) / r;
        const on = me.way ? 0 : clamp((1.5 - far) / 0.6);
        me.stir[i] = near(me.stir[i], on, fade(dt, on > me.stir[i] ? 2.6 : 0.9));
      });
      if (me.way) touch = 0;
      me.wake = near(me.wake, touch, fade(dt, touch > me.wake ? 2.6 : 0.9));
      me.bloom = clamp(me.bloom + dt * (touch > 0.4 ? 0.42 : -0.35));
    };
    const step = (dt) => {
      me.t += dt;
      const held = me.hand && me.t - me.told < HOLD && !me.way;
      const goal = me.way ? place(inside(...me.way), me.spec.far - me.spec.lift) : held ? under(...me.hand) : drift();
      const was = me.at;
      me.at = was.map((v, i) => near(v, goal[i], fade(dt, held ? 6.5 : me.way ? me.quick : 1.9)));
      me.pull = me.at.map((v, i) => (v - was[i]) / Math.max(dt, 0.001));
      awake(dt);
      me.tap = Math.max(0, me.tap - dt * 0.55);
      const wide = me.way || me.plain || !me.spec.open ? 0 : me.spec.open + SWELL.wake * me.wake + SWELL.tap * Math.sin(Math.PI * clamp(me.tap)) ** 1.2;
      me.open = near(me.open, wide, fade(dt, 4.2));
      me.show = near(me.show, me.way || me.plain ? 0 : 1, fade(dt, me.way || me.plain ? 9 : 3));
      const { reach, size, rings, kind } = me.spec;
      grains.step(dt, { from: me.at, pull: me.pull, reach, size, t: me.t, ring: me.wake > 0.35 && rings.length ? me.near : -1, spill: { ...(kind === 0 || kind === 5 ? FLAT : STEAM), ...me.spec.spill }, star: kind === 2 }, around);
    };

    /* ---------- 그리기 ---------- */
    const paint = () => {
      const { spec, kit } = me;
      const { rings, cam, depth } = spec;
      const ring = rings[me.near] ?? { at: [0, 0, -spec.far], axis: [0, 0, 1], r: 1 };
      const common = ({ p, at }) => {
        gl.useProgram(p);
        gl.uniform4fv(at.fit, fit());
        gl.uniform2f(at.px, canvas.width, canvas.height);
        gl.uniform4fv(at.cam, cam);
        gl.uniform3fv(at.depth, depth);
        gl.uniform1f(at.show, kit ? me.show : 0);
        gl.uniform1f(at.dark, me.dark ? 1 : 0);
        gl.uniform1i(at.map, 0);
      };
      const skins = kit ? [kit.map ?? blank, ...(me.dark ? [kit.night, kit.day] : [kit.day, kit.night]), kit.fine ?? kit.map ?? blank, kit.trace ?? blank] : Array(5).fill(blank);
      skins.forEach((texture, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, texture); });
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      common(face);
      const { at } = face;
      ['here', 'other', 'fine', 'trace'].forEach((name, i) => gl.uniform1i(at[name], i + 1));
      gl.uniform3fv(at.L, me.at);
      gl.uniform3fv(at.C, ring.at);
      gl.uniform3fv(at.axis, ring.axis);
      Object.entries({ R: ring.r, wake: me.wake, bloom: me.bloom, open: Math.max(0.0001, me.open), t: me.t, size: spec.size * me.size, reach: spec.reach }).forEach(([name, value]) => gl.uniform1f(at[name], value));
      gl.uniform1i(at.kind, spec.kind);
      const halo = new Float32Array(8);
      me.halo.slice(0, 2).forEach((one, i) => halo.set(one, i * 4));
      gl.uniform4fv(at.eyes, halo);
      gl.uniform2fv(at.stir, me.stir);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(quad);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      common(cloud);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(swarm);
      gl.bindBuffer(gl.ARRAY_BUFFER, store);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, grains.spots);
      gl.drawArrays(gl.POINTS, 0, grains.COUNT);
    };

    const kits = new Map();
    const light = {
      state: me,
      seen: () => seen(me.at),
      get held() { return Boolean(me.hand) && me.t - me.told < HOLD; },   // 손을 따라가는 중인가
      /* 장면의 그림을 올린다. files: { day, night, map, fine, trace }의 주소 */
      kit(name, files) {
        if (!kits.has(name)) {
          kits.set(name, (async () => {
            const names = Object.keys(files);
            const images = await Promise.all(names.map((key) => Site.picture(files[key])));
            const kit = {};
            for (const [i, key] of names.entries()) {           // 한 화면에 한 장씩 올려 스크롤이 멈추지 않게 한다
              await Site.turn();
              kit[key] = tools.skin(gl, images[i]);
            }
            await Site.turn();
            kit.read = tools.relief(images[names.indexOf('map')]);
            images.forEach((one) => one.close());
            return kit;
          })());
        }
        return kits.get(name);
      },
      /* 멀어진 장면의 그림은 내려놓는다 */
      async drop(name) {
        if (!kits.has(name)) return;
        const kit = await kits.get(name).catch(() => null);
        kits.delete(name);
        if (kit && kit !== me.kit) Object.values(kit).forEach((texture) => { if (texture instanceof WebGLTexture) gl.deleteTexture(texture); });
      },
      /* 장면을 바꾼다. 빛 한 알은 보이던 자리에서 이어진다 */
      enter(spec, kit) {
        const keep = seen(me.at);
        Object.assign(me, { spec: spec ?? PLAIN, kit: kit ?? null, plain: !kit, quiet: !spec, wake: 0, bloom: 0, near: 0, halo: [], stir: [0, 0], show: 0, open: 0 });
        me.at = place(inside(...keep), me.spec.far - me.spec.lift);
        grains.clear();
        if (kit) pace.again();
      },
      fit(box) { me.box = box; },
      halo(list) { me.halo = list; },
      plain(on) { me.quiet = on; me.plain = on || !me.kit; },
      dark(on) { me.dark = on; },
      hand(x, y) { me.hand = [x, y]; me.told = me.t; },
      free() { me.hand = null; },            // 손을 놓고 스스로 도는 길로 돌아간다
      tap() { me.tap = 1; me.bloom = Math.max(me.bloom, 0.3); grains.burst({ from: me.at, pull: me.pull, reach: me.spec.reach, size: me.spec.size, ring: -1 }); },
      /* 이음 동안 화면의 한 자리로 빛을 이끈다. 끝나면 lead(null). quick: 따라붙는 빠르기 */
      lead(way, size = 1, quick = 9) { me.way = way; me.size = way ? size : 1; me.quick = quick; },
      get tired() { return pace.tired; },
      /* took: 앞 장에서 여기까지 실제로 걸린 때 */
      frame(dt, took = dt) {
        if (pace.count(took)) light.resize();   // 크기를 바꾸면 캔버스가 비워진다. 그리기 전에 바꿔야 빛이 한 장 동안 꺼지지 않는다
        step(dt);
        paint();
      },
      resize() {
        const sharp = Math.min(devicePixelRatio || 1, SHARP) * pace.fine;
        const wide = Math.max(1, Math.round(canvas.clientWidth * sharp));
        const tall = Math.max(1, Math.round(canvas.clientHeight * sharp));
        if (canvas.width !== wide || canvas.height !== tall) Object.assign(canvas, { width: wide, height: tall });
      },
      loseContext: () => gl.getExtension('WEBGL_lose_context')?.loseContext()
    };
    return light;
  };
})();
