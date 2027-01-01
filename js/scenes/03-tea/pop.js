/* 3번 마무리: 다 저은 컵에서 물건 아홉 개가 하나씩 뿅뿅 튀어나와 통통 튀다 제자리에 앉는다.
   물건은 따로 찍어 한 장에 모은 투명한 조각(images/03-mugs/pops-*.webp)이고, 조각의 자리와 나오는 차례는 pop-map.js에 있다.
   그리는 것은 나아간 만큼(bloom)만으로 정해져서, 되감아도 같은 길로 돌아간다. 끝에는 완성된 그림(picture.done)으로 스며든다 */
(() => {
  'use strict';
  if (!Site.three?.pops) return;
  const { order, layers, sets } = Site.three.pops;
  const LONG = 1.5;                       // 마무리의 길이(초)
  const FIRST = 0.12;                     // 첫 물건이 나오는 때(초)
  const EVERY = 0.088;                    // 다음 물건까지(초)
  const FLY = 0.23;                       // 컵에서 제자리까지(초)
  const BOUNCE = { swing: 17, calm: 7.5 };      // 다다른 뒤 통통 튀는 빠르기와 잦아드는 빠르기
  const SEAL = 0.1;                       // 끝의 이만큼(초)은 완성된 그림으로 스며드는 때
  const SCORE = [0.015, 0.185, 0.24, 0.285, 0.345, 0.4, 0.48, 0.55, 0.635, 0.72, 0.84, 1];      // 소리 악보(js/sound/score.js의 things)에 적힌 때
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
  const born = (name) => FIRST + order.indexOf(name) * EVERY;
  const TIMES = [0.01, ...order.map((name) => born(name) + 0.03), FIRST + order.length * EVERY + 0.06, LONG];      // 그 소리가 나야 하는 때(초)

  /* 나아간 만큼을 악보의 때로 옮긴다. 물건이 튀어나올 때 그 물건의 소리가 난다 */
  const score = (bloom) => {
    const t = bloom * LONG;
    const i = TIMES.findIndex((at) => at > t);
    if (i < 0) return 1;
    const [t0, v0] = i ? [TIMES[i - 1], SCORE[i - 1]] : [0, 0];
    return v0 + (SCORE[i] - v0) * (t - t0) / (TIMES[i] - t0);
  };

  /* view: 장면의 그림 상자, before: 이 앞에 놓는다 */
  const make = (view, before) => {
    const canvas = document.createElement('canvas');
    canvas.className = 'unfold pops';
    canvas.hidden = true;
    canvas.setAttribute('aria-hidden', 'true');
    before.before(canvas);
    const pen = canvas.getContext('2d');
    const sheets = new Map();             // 받아 둔 조각 그림
    let out = 0;                          // 지금까지 나온 물건 수

    const load = (art, time) => {
      if (navigator.connection?.saveData) return null;
      const name = `images/03-mugs/pops-${time}${art === 'tall' ? '-tall' : ''}.webp`;
      if (!sheets.has(name)) {
        const img = new Image();
        img.decoding = 'async';
        img.src = name;
        sheets.set(name, img);
        img.decode().catch(() => { if (!img.naturalWidth) sheets.delete(name); });
      }
      const img = sheets.get(name);
      return img.complete && img.naturalWidth ? img : null;
    };

    /* 물건 하나: 컵에서 작고 길쭉하게 튀어나와, 제자리를 지나쳤다가 돌아와 통통 튄다 */
    const thing = (img, name, t, { place, from, flip }) => {
      const age = t - born(name);
      if (age <= 0) return;
      const [sx, sy, w, h, dx, dy] = place[name];
      const [cx, cy] = [dx + w / 2, dy + h / 2];
      const way = clamp(age / FLY);
      const go = 1 - (1 - way) ** 2.2;
      const since = Math.max(0, age - FLY * 0.72);
      const spring = since ? Math.exp(-since * BOUNCE.calm) * Math.sin(since * BOUNCE.swing) : 0;      // 1을 넘었다가 모자랐다가 1에 앉는다
      const long = Math.hypot(cx - from[0], cy - from[1]);
      const bow = Math.sin(Math.PI * go) * long * 0.16 * (order.indexOf(name) % 2 ? -1 : 1);         // 살짝 휘어 날아간다
      const [ux, uy] = [(cx - from[0]) / long, (cy - from[1]) / long];
      const over = 1 + spring * 0.1;
      const x = from[0] + (cx - from[0]) * go * over - uy * bow;
      const y = from[1] + (cy - from[1]) * go * over + ux * bow;
      const size = (0.1 + 0.9 * go) * (1 + spring * 0.34);
      const thin = (1 - way) * 0.34 - spring * 0.16;                                                  // 날아갈 때는 길쭉하고 앉을 때는 납작하다
      const lean = Math.atan2(ux, -uy);
      pen.save();
      pen.translate(x, y);
      pen.rotate(lean);
      pen.scale(size * (1 - thin), size * (1 + thin));
      pen.rotate(-lean + ((1 - go) * 1.5 - spring * 0.16) * flip[name]);
      pen.globalAlpha = clamp(age / 0.03);
      pen.drawImage(img, sx, sy, w, h, -w / 2, -h / 2, w, h);
      pen.restore();
    };

    /* 빛 줄기와 방울: 컵에서부터 위로 차오른다 */
    const swirl = (img, name, t, { place, from }) => {
      const up = ease((t - 0.08) / 0.8);
      if (up <= 0) return;
      const [sx, sy, w, h, dx, dy] = place[name];
      const top = dy + (h - 8) * (1 - up);                   // 여기까지 차올랐다
      const soft = h * 0.14;
      const band = Math.max(2, Math.round(h / 90));
      const tall = 0.72 + 0.28 * up + Math.sin(Math.PI * up) * 0.06;      // 눌려 있다가 쭉 늘어난다
      for (let at = 0; at < h; at += band) {
        const much = clamp((dy + at - top) / soft + up);
        if (much <= 0) continue;
        pen.globalAlpha = much;
        const y = from[1] + (dy + at - from[1]) * tall;
        pen.drawImage(img, sx, sy + at, w, Math.min(band, h - at), dx, y, w, Math.min(band, h - at) * tall + 0.6);
      }
      pen.globalAlpha = 1;
    };

    return {
      load,
      /* 나아간 만큼 그린다. popped: 물건이 하나 나올 때마다 부른다. ground: 젓기가 끝난 바탕이 밑에 깔려 있나.
         도중에 낮밤이나 화면 모양이 바뀌어 바탕을 다시 푸는 동안에는 완성된 그림을 놓고, 조각을 아직 못 받았으면 완성된 그림이 서서히 떠오른다 */
      draw(art, time, bloom, ground, done, popped) {
        if (bloom <= 0) out = 0;
        if (bloom <= 0 || bloom >= 1) { canvas.hidden = true; return; }
        const t = bloom * LONG;
        const set = sets[art];
        const img = load(art, time);
        const [W, H] = set.size;
        const sharp = Math.min(1, view.clientWidth * Math.min(2, devicePixelRatio) / W);
        const [wide, tall] = [Math.round(W * sharp), Math.round(H * sharp)];
        if (canvas.width !== wide || canvas.height !== tall) Object.assign(canvas, { width: wide, height: tall });
        pen.setTransform(1, 0, 0, 1, 0, 0);
        pen.globalAlpha = 1;
        pen.clearRect(0, 0, wide, tall);
        pen.setTransform(wide / W, 0, 0, tall / H, 0, 0);
        if (img && ground) {
          swirl(img, 'back', t, set);
          layers.forEach((name) => thing(img, name, t, set));
          swirl(img, 'front', t, set);
        }
        const seal = !ground ? 1 : img ? clamp((t - LONG + SEAL) / SEAL) : ease(bloom);
        if (seal > 0 && done?.complete && done.naturalWidth) { pen.globalAlpha = seal; pen.drawImage(done, 0, 0, W, H); pen.globalAlpha = 1; }
        canvas.hidden = false;
        const count = order.filter((name) => t > born(name)).length;
        if (count > out) popped(count);
        out = count;
      }
    };
  };
  Site.three.pop = { LONG, make, score };
})();
