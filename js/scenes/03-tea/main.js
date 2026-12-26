/* 3번 찻잔. 찻물을 저으면 손이 도는 쪽으로 소용돌이가 생기고, 다 돌면 문장이 나온다. 계속 저으면 찻물 속으로 빠진다(이음 34).
   순서는 js/core/touch.js, 겉면을 그리는 일은 water.js, 자리는 places.js가 맡는다 */
(() => {
  'use strict';
  const el = document.getElementById('scene-3');
  const pad = document.getElementById('three-tea');
  const canvas = document.getElementById('three-water');
  if (!el || !pad || !canvas || !Site.three) return;
  const { places, water } = Site.three;
  const view = el.querySelector('.view');
  const CROP = { wide: [0.47, 0.40, 0.31, 0.25], tall: [0.27, 0.455, 0.46, 0.125] };    // 그림에서 떼어 낼 자리(x, y, 너비, 높이)
  const MOVED = { wide: [0.38, 0.40, 0.40, 0.40], tall: [0.25, 0.455, 0.50, 0.175] };   // 이어지는 동안에는 컵이 커지고 내려온다
  const LAST = 9;                         // 이음의 이 자리(48로 나눈 때)까지 소용돌이가 남는다
  const LIGHT = {
    day: { sun: [0.52, 0.60, 0.60], sunColor: [1, 0.93, 0.80], sky: [0.14, 0.42, 0.70], deep: [0.03, 0.27, 0.53] },
    night: { sun: [-0.42, 0.34, 0.84], sunColor: [1, 0.80, 0.52], sky: [0.10, 0.17, 0.44], deep: [0.01, 0.02, 0.10] }
  };
  const near = (value, to, k) => value + (to - value) * Math.min(1, k);
  const ease = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

  let surface = null;
  let live = false;
  let inside = false;                     // 장면이 다 들어와 있나
  let held = '';                          // 올려 둔 그림
  let whirl = 0;
  let turn = 0;
  let way = 1;                            // 도는 쪽. 1이면 왼쪽으로(위에서 볼 때 시계 반대)
  let lean = 0;
  let spin = 0;
  let eye = 0;
  let next = 0;                           // 다음 물방울 자리
  let rest = 0;                           // 마지막 물방울 뒤로 지난 때
  const drops = Array.from({ length: water.DROPS }, () => [0, 0, 9, 0]);
  const snap = document.createElement('canvas');
  const pen = snap.getContext('2d');

  const kind = () => (getComputedStyle(view).getPropertyValue('--art').trim() === 'tall' ? 'tall' : 'wide');
  const image = () => [...view.querySelectorAll('img')].find((img) => img.closest(Site.theme.dark ? '.night' : '.day'));
  const through = ([a, b, c, d, e, f, g, h, i], x, y) => { const w = g * x + h * y + i; return [(a * x + b * y + c) / w, (d * x + e * y + f) / w]; };
  /* 이음의 때(0~48)에 놓이는 찻물의 자리 */
  const place = (list, at) => {
    const i = Math.min(list.length - 2, Math.floor(at));
    const k = Math.min(1, at - i);
    const mix = (a, b) => a.map((x, n) => x + (b[n] - x) * k);
    return { plane: mix(list[i][0], list[i + 1][0]), lip: mix(list[i][1], list[i + 1][1]) };
  };
  const drop = (x, y, size) => { drops[next] = [x, y, 0, size]; next = (next + 1) % drops.length; rest = 0; };

  /* 찻물 자리의 그림을 떼어 올린다. 이어지는 동안에는 이음 그림에서 뗀다 */
  const lift = ([x, y, w, h], film) => {
    if (film) {
      const scale = film.width / film.clientWidth;
      const [W, H] = [view.offsetWidth * scale, view.offsetHeight * scale];
      Object.assign(snap, { width: Math.min(640, Math.round(w * W)), height: Math.round(Math.min(640, Math.round(w * W)) * h * H / (w * W)) });
      pen.drawImage(film, view.offsetLeft * scale + x * W, view.offsetTop * scale + y * H, w * W, h * H, 0, 0, snap.width, snap.height);
      surface.picture(snap);
      held = '';
      return true;
    }
    const img = image();
    if (!img?.complete || !img.naturalWidth) return false;
    const name = `${img.currentSrc} ${x}`;
    if (held === name) return true;
    Object.assign(snap, { width: Math.round(w * img.naturalWidth), height: Math.round(h * img.naturalHeight) });
    pen.drawImage(img, x * img.naturalWidth, y * img.naturalHeight, w * img.naturalWidth, h * img.naturalHeight, 0, 0, snap.width, snap.height);
    surface.picture(snap);
    held = name;
    return true;
  };

  /* 들어오는 동안(이음 23)에는 컵이 작게 멀리 있어 자리가 맞지 않는다. 그동안은 얹지 않고, 이음 그림이 걷히는 만큼만 드러낸다 */
  const FADE = 0.025;                     // 이음 그림이 장면 그림과 겹치는 만큼(film.js의 BLEND)
  const seat = (now) => { inside = now.in === 1; canvas.style.opacity = Math.max(0, 1 - (1 - now.in) / FADE).toFixed(3); };
  /* 나가는 이음 그림. 아직 받는 중이면 앞 장면이 그대로 보이므로, 지난 그림이 남아 있어도 쓰지 않는다 */
  const reel = () => { const box = el.querySelector('.film'); return box && Number(box.style.opacity) > 0 ? box.firstElementChild : null; };

  const draw = (now) => {
    const art = kind();
    const film = now.out > 0 ? reel() : null;
    const at = film ? Math.min(LAST + 1, now.out * 48) : 0;
    const [x, y, w, h] = film ? MOVED[art] : CROP[art];
    const left = whirl * (1 - ease((at - 4) / (LAST - 4)));
    const moving = drops.some(([, , age, size]) => size > 0 && age < 2);
    const shown = now.in > 1 - FADE && at <= LAST && now.out < 1 && (left > 0.002 || moving) && lift([x, y, w, h], film);
    canvas.hidden = !shown;
    if (!shown) return;
    const box = [view.offsetLeft + x * view.offsetWidth, view.offsetTop + y * view.offsetHeight, w * view.offsetWidth, h * view.offsetHeight];
    ['--x', '--y', '--w', '--h'].forEach((name, i) => canvas.style.setProperty(name, `${box[i]}px`));
    const sharp = Math.min(2, devicePixelRatio, 900 / box[2]);
    const [wide, tall] = [Math.round(box[2] * sharp), Math.round(box[3] * sharp)];
    if (canvas.width !== wide || canvas.height !== tall) Object.assign(canvas, { width: wide, height: tall });
    const light = LIGHT[Site.theme.dark ? 'night' : 'day'];
    const sky = light.sky.map((v, i) => v + (light.deep[i] - v) * ease((at - 2) / 4));   // 이음에서 열리는 하늘색으로 이어진다
    surface.draw({ crop: [x, y, w, h], ...place(places[art], at), whirl: left, turn, eye, sun: light.sun, sunColor: light.sunColor, sky, drops });
  };

  Site.touch(el, {
    pad,
    reach: 2.4,
    more: 2.2,
    fast: 0.45,
    dive: 3600,
    ready: () => live && !surface.lost,
    /* 손이 찻물 가운데를 도는 만큼 젓는다(바퀴 수). 가운데를 돌지 않고 문질러도 조금은 저어진다 */
    move([x, y], [a, b], box) {
      const at = view.getBoundingClientRect();
      const plane = places[kind()][0][0];
      const spot = (u, v) => through(plane, (box.left + u * box.width - at.left) / at.width, (box.top + v * box.height - at.top) / at.height);
      const [p, q] = [spot(x, y), spot(a, b)];
      const far = Math.hypot(...p);
      const long = Math.hypot(p[0] - q[0], p[1] - q[1]);
      const angle = Math.atan2(p[1] * q[0] - p[0] * q[1], p[0] * q[0] + p[1] * q[1]) / (2 * Math.PI);
      lean = near(lean, Math.sign(angle), 0.08);
      if (Math.abs(lean) > 0.35) way = Math.sign(lean);
      if (inside && far < 0.95 && long > 0.02 && rest > 0.09) drop(p[0], p[1], Math.min(1, long * 5) * (1 - 0.7 * whirl));
      return Math.max(Math.abs(angle), Math.min(0.12, long / 9));
    },
    paint(far, dt, speed, { idle, rub, told, now }) {
      whirl = near(whirl, ease(far * 0.9 + 0.1 * Math.min(1, rub)) * (far > 0 ? 1 : 0), dt * 5);
      if (whirl < 0.001) whirl = 0;
      spin = near(spin, way * (whirl * 2.6 + Math.min(3, rub * 1.6) + (now.out > 0 ? 3 : 0)), dt * 3);
      turn += spin * dt;
      eye = near(eye, told > 0.4 ? 0.55 + 0.45 * Math.min(1, now.out * 8) : 0, dt * 1.4);
      rest += dt;
      drops.forEach((one) => { one[2] = Math.min(9, one[2] + dt); });
      /* 가만히 두면 이따금 물방울이 떨어진 듯 물결이 인다 */
      if (idle > 1.5 && rest > 4.5 && far < 0.01) drop(-0.15 + 0.3 * Math.random(), 0.05 + 0.25 * Math.random(), 0.9);
      draw(now);
    }
  });

  Site.stage.add(el, seat);              // 스크롤과 같은 때에 바로 감춘다

  Site.stage.near(el, async () => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    try {
      surface = water.make(canvas);
      await surface?.ready;
      live = Boolean(surface);
      Site.stage.redraw();
    } catch (error) { console.warn('찻물을 그리지 못했어요:', error.message); }
  });
})();
