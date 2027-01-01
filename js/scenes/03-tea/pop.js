/* 3번 마무리: 다 저은 컵의 소용돌이에서 물건 아홉 개가 하나씩 뿅뿅 튀어나온다. 물 겉면을 뚫고 솟구쳐 제자리보다 조금 높이 떴다가 살랑 내려앉고, 나온 자리에는 물방울이 튄다.
   물건은 따로 찍어 한 장에 모은 투명한 조각(images/03-mugs/pops-*.webp)이고, 조각의 자리와 나오는 차례는 pop-map.js에 있다.
   그리는 것은 나아간 만큼(bloom)만으로 정해져서, 되감아도 같은 길로 돌아간다. 끝 모습은 완성된 그림(picture.done)과 같다 */
(() => {
  'use strict';
  if (!Site.three?.pops) return;
  const { order, layers, sets } = Site.three.pops;
  const LONG = 1.85;                      // 마무리의 길이(초)
  const BORN = [0.24, 0.38, 0.50, 0.61, 0.71, 0.805, 0.895, 0.985, 1.08];      // 물건이 차례로 물 겉면을 뚫고 나오는 때(초). 뒤로 갈수록 조금씩 잦아진다
  const RISE = { calm: 5.6, swing: 9.4 };      // 솟구치는 움직임이 잦아드는 빠르기와 출렁이는 빠르기. 제자리를 15%쯤 지나쳤다가 돌아온다
  const AWAY = 7.2;                       // 옆으로 퍼지는 빠르기. 위로 먼저 솟고 옆으로는 부드럽게 따라간다
  const SPLASH = { many: 7, long: 0.5, fall: 1500 };      // 물건마다 튀는 물방울: 수, 떠 있는 때(초), 떨어지는 세기(그림 1000칸 높이 기준)
  const SEAL = 0.1;                       // 끝의 이만큼(초)은 완성된 그림으로 스며드는 때
  const SCORE = [0.015, 0.185, 0.24, 0.285, 0.345, 0.4, 0.48, 0.55, 0.635, 0.72, 0.84, 1];      // 소리 악보(js/sound/score.js의 things)에 적힌 때
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
  const born = (name) => BORN[order.indexOf(name)];
  const spring = (t, kick = 0.1) => (t <= 0 ? 0 : 1 - Math.exp(-RISE.calm * t) * (Math.cos(RISE.swing * t) - kick * Math.sin(RISE.swing * t)));      // 0에서 튀어 올라 1을 지나쳤다가 1에 앉는다
  const dice = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };      // 늘 같은 주사위. 되감아도 같은 물방울이 튄다
  const TIMES = [0.01, ...order.map((name) => born(name)), BORN.at(-1) + 0.14, LONG];      // 그 소리가 나야 하는 때(초)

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
    let still = '';                       // 다 앉은 모습을 그려 두었으면 그 이름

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

    /* 물건이 나오는 자리: 소용돌이 가운데 둘레를 머들러와 같은 쪽으로 돌아가며 */
    const spout = (art, i, [W, H]) => {
      const a = 2.4 + i * 1.25;
      const [x, y] = Site.three.onto(art, 0.02 + 0.2 * Math.cos(a), 0.12 + 0.2 * Math.sin(a));
      return [x * W, y * H];
    };
    /* 물건 하나: 물속에서 작게 떠올라 겉면을 뚫고 솟구친다. 옆으로는 부드럽게 퍼지고, 돌던 몸은 살랑살랑 바로 선다 */
    const thing = (img, name, t, { place, flip, size }, art) => {
      const age = t - born(name);
      if (age <= 0) return;
      const i = order.indexOf(name);
      const [sx, sy, w, h, dx, dy] = place[name];
      const [cx, cy] = [dx + w / 2, dy + h / 2];
      const [ox, oy] = spout(art, i, size);
      const grow = 0.24 + 0.76 * spring(age * 1.12, 0);
      const deep = oy + h * 0.16;                                                    // 물 겉면 바로 밑에서 시작한다
      const high = Math.max(0, size[1] * 0.05 - (oy - cy) * 0.12);                   // 컵 곁에 앉는 물건도 한 번 떴다가 내려앉는다
      const up = spring(age);
      const y = deep + (cy - deep) * up - high * Math.sin(Math.PI * clamp(age / 0.62)) ** 2;
      const side = 1 - Math.exp(-AWAY * age) * (1 + AWAY * age);
      const x = ox + (cx - ox) * side;
      const rush = Math.exp(-RISE.calm * age) * Math.cos(RISE.swing * age * 0.9);    // 솟을 때는 살짝 길쭉하고, 멈출 때는 살짝 납작하다
      const turn = Math.exp(-4.2 * age) * Math.cos(7.2 * age) * (0.75 + 0.35 * dice(i, 1)) * flip[name];
      pen.save();
      const line = oy + 6 + Math.max(0, age - 0.13) ** 2 * size[1] * 9;              // 겉면 아래에 잠긴 만큼은 아직 보이지 않는다
      if (line < size[1]) { pen.beginPath(); pen.rect(0, 0, size[0], line); pen.clip(); }
      pen.translate(x, y);
      pen.scale(grow * (1 - rush * 0.13), grow * (1 + rush * 0.16));
      pen.rotate(turn);
      pen.globalAlpha = clamp(age / 0.04);
      pen.drawImage(img, sx, sy, w, h, -w / 2, -h / 2, w, h);
      pen.restore();
    };

    /* 물건이 뚫고 나온 자리에서 튀는 물방울 */
    const COLORS = ['#fff0dc', '#f6b9da', '#b08cf0', '#ffe0a8'];
    const splash = (t, i, size, art) => {
      const age = t - BORN[i] - 0.03;
      if (age <= 0 || age >= SPLASH.long) return;
      const [ox, oy] = spout(art, i, size);
      const unit = size[1] / (art === 'tall' ? 1688 : 1000);
      for (let k = 0; k < SPLASH.many; k += 1) {
        const a = -Math.PI / 2 + (dice(i, k) - 0.5) * 1.7;
        const fast = (230 + 260 * dice(i, k + 20)) * unit;
        const x = ox + Math.cos(a) * fast * age;
        const y = oy + Math.sin(a) * fast * age + SPLASH.fall * unit * age * age / 2;
        if (y > oy + 10 * unit) continue;                                             // 물로 돌아갔다
        const r = (1.6 + 3.4 * dice(i, k + 40) ** 2) * unit * (1 - 0.5 * age / SPLASH.long);
        pen.globalAlpha = clamp((SPLASH.long - age) / 0.15);
        pen.fillStyle = COLORS[Math.floor(dice(i, k + 60) * COLORS.length)];
        pen.beginPath();
        pen.arc(x, y, r, 0, 2 * Math.PI);
        pen.fill();
        pen.fillStyle = '#fff';
        pen.beginPath();
        pen.arc(x - r * 0.3, y - r * 0.35, r * 0.28, 0, 2 * Math.PI);
        pen.fill();
      }
      pen.globalAlpha = 1;
    };

    /* 빛 줄기와 방울: 컵에서부터 위로 차오른다 */
    const swirl = (img, name, t, { place, from }) => {
      const up = ease((t - 0.18) / 1.15);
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
         도중에 낮밤이나 화면 모양이 바뀌어 바탕을 다시 푸는 동안에는 완성된 그림을 놓고, 조각을 아직 못 받았으면 완성된 그림이 서서히 떠오른다.
         stay: 다 나온 뒤에도 물건을 얹어 둔다. 계속 도는 소용돌이(water.js)가 완성된 그림 위에 놓이므로, 그 앞의 물건을 다시 얹어야 한다 */
      draw(art, time, bloom, ground, done, popped, stay = false) {
        if (bloom <= 0) { out = 0; still = ''; }
        const img = bloom > 0 ? load(art, time) : null;
        if (bloom <= 0 || (bloom >= 1 && !(stay && img))) { canvas.hidden = true; return; }
        const t = bloom * LONG;
        const set = sets[art];
        const [W, H] = set.size;
        const sharp = Math.min(1, view.clientWidth * Math.min(2, devicePixelRatio) / W);
        const [wide, tall] = [Math.round(W * sharp), Math.round(H * sharp)];
        const what = bloom >= 1 ? `${art} ${time} ${wide}` : '';
        canvas.hidden = false;
        if (what && what === still) return;                  // 다 앉은 물건은 한 번만 그린다
        still = what;
        if (canvas.width !== wide || canvas.height !== tall) Object.assign(canvas, { width: wide, height: tall });
        pen.setTransform(1, 0, 0, 1, 0, 0);
        pen.globalAlpha = 1;
        pen.clearRect(0, 0, wide, tall);
        pen.setTransform(wide / W, 0, 0, tall / H, 0, 0);
        if (bloom >= 1) {
          ['back', ...layers, 'front'].forEach((name) => { const [sx, sy, w, h, dx, dy] = set.place[name]; pen.drawImage(img, sx, sy, w, h, dx, dy, w, h); });
          return;
        }
        if (img && ground) {
          swirl(img, 'back', t, set);
          layers.forEach((name) => thing(img, name, t, set, art));
          BORN.forEach((_, i) => splash(t, i, set.size, art));
          swirl(img, 'front', t, set);
        }
        const seal = !ground ? 1 : img ? (stay ? 0 : clamp((t - LONG + SEAL) / SEAL)) : ease(bloom);
        if (seal > 0 && done?.complete && done.naturalWidth) { pen.globalAlpha = seal; pen.drawImage(done, 0, 0, W, H); pen.globalAlpha = 1; }
        const count = order.filter((name) => t > born(name)).length;
        if (count > out) popped(count);
        out = count;
      }
    };
  };
  Site.three.pop = { LONG, make, score };
})();
