/* 3번 컵. 컵을 저으면 재료가 떠올라 컵으로 빨려 들어가며 속이 은하처럼 물들고, 다 저으면 우산, 스탠드, 의자 같은 물건들이 하나씩 뿅뿅 튀어나온 뒤(pop.js) 문장이 나온다.
   이음 34는 물건들이 떠 있는 그림에서 시작한다. 순서는 js/core/touch.js, 연속 그림은 js/core/unfold.js, 손끝의 물결은 water.js, 물 겉면의 자리는 places.js가 맡는다 */
(() => {
  'use strict';
  const el = document.getElementById('scene-3');
  const pad = document.getElementById('three-tea');
  const canvas = document.getElementById('three-water');
  const sheet = document.getElementById('three-stir');
  if (!el || !pad || !canvas || !sheet || !Site.three || !Site.unfold) return;
  const { places, water } = Site.three;
  const STIRRED = 48;                     // 묶음에서 다 저은 장. 그 뒤의 한 장은 물건의 그림자까지 든 바탕이고, 물건은 pop.js가 그 위에 얹는다(뽑는 법은 만들기-이야기/v08의 fr9.sh와 pops.py)
  const view = el.querySelector('.view');
  const CROP = { wide: [0.47, 0.40, 0.31, 0.25], tall: [0.27, 0.455, 0.46, 0.125] };    // 그림에서 떼어 낼 자리(x, y, 너비, 높이)
  const LIGHT = {
    day: { sun: [0.52, 0.60, 0.60], sunColor: [1, 0.93, 0.80], tint: [1, 1, 1, 0.4] },
    night: { sun: [-0.42, 0.34, 0.84], sunColor: [1, 0.80, 0.52], tint: [1, 0.94, 0.9, 0.2] }
  };
  /* 다 저은 뒤의 소용돌이(water.js의 galaxy). 재료가 다 빨려 든 장부터 비쳐 들고, 물건이 다 나온 뒤에도 머들러가 돌던 쪽으로 천천히 계속 돈다 */
  const WHIRL = { from: 41.5, to: 46.5, rest: 0.85, drag: 0.62, suck: 0.11, deep: [0.045, 0.085] };   // 비쳐 드는 장, 가만히 도는 빠르기(1초에 라디안), 머들러를 따라 도는 몫, 도는 만큼 빨려 드는 몫, 패인 깊이
  const FADE = 0.025;                     // 이음 그림이 장면 그림과 겹치는 만큼(film.js의 BLEND)
  const reel = Site.unfold.make(view, sheet, { set: 'stir', middle: STIRRED, glide: true });

  let surface = null;
  let under = null;                       // 물결 밑에 깔 그림
  let held = '';                          // 올려 둔 그림
  let next = 0;                           // 다음 물결 자리
  let rest = 9;                           // 마지막 물결 뒤로 지난 때(초)
  const drops = Array.from({ length: water?.DROPS ?? 0 }, () => [0, 0, 9, 0]);
  const snap = document.createElement('canvas');
  const pen = snap.getContext('2d');

  const kind = () => (getComputedStyle(view).getPropertyValue('--art').trim() === 'tall' ? 'tall' : 'wide');
  const image = () => [...view.querySelectorAll('picture:not(.done) img')].find((img) => img.closest(Site.theme.dark ? '.night' : '.day'));
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const through = ([a, b, c, d, e, f, g, h, i], x, y) => { const w = g * x + h * y + i; return [(a * x + b * y + c) / w, (d * x + e * y + f) / w]; };
  const drop = (x, y, size) => { drops[next] = [x, y, 0, size]; next = (next + 1) % drops.length; rest = 0; };

  /* 물 자리의 그림을 떼어 올린다. 연속 그림이 넘어가는 동안에는 그 그림에서 뗀다 */
  const lift = ([x, y, w, h]) => {
    const from = under ?? image();
    const [W, H] = [from?.naturalWidth ?? from?.width, from?.naturalHeight ?? from?.height];
    if (!W || from.complete === false) return false;
    const name = from === sheet ? '' : `${from.currentSrc} ${x}`;
    if (name && held === name) return true;
    const [wide, tall] = [Math.round(w * W), Math.round(h * H)];
    if (snap.width !== wide || snap.height !== tall) Object.assign(snap, { width: wide, height: tall });
    pen.drawImage(from, x * W, y * H, w * W, h * H, 0, 0, wide, tall);
    surface.picture(snap);
    held = name;
    return true;
  };

  /* 소용돌이를 돌린다. 연속 그림의 소용돌이와 갈래가 겹치는 각에서 시작한다 */
  const whirl = { much: 0, turn: 0, flow: 0, speed: 0 };
  const churn = (dt, spin, bloom) => {
    const at = under === false ? 0 : bloom >= 1 && under && under === finished() ? WHIRL.to : reel.at;      // 다 된 그림이 놓여 있으면(되돌아왔거나 묶음을 못 받았을 때도) 소용돌이가 돈다
    const want = clamp((at - WHIRL.from) / (WHIRL.to - WHIRL.from));
    if (!whirl.much && want) Object.assign(whirl, { turn: -4.8 - (1 - Math.min(at, STIRRED) / STIRRED) * 9, speed: bloom >= 1 ? WHIRL.rest : Math.max(3.4, spin * WHIRL.drag) });
    whirl.much = want > whirl.much ? Math.min(want, whirl.much + dt * 5) : want;
    const goal = Math.max(WHIRL.rest, spin * WHIRL.drag);
    whirl.speed += (goal - whirl.speed) * (1 - Math.exp(-dt * (goal > whirl.speed ? 4 : 0.8)));
    whirl.turn += whirl.speed * dt;
    whirl.flow += whirl.speed * dt * WHIRL.suck;
  };

  /* 물 겉면을 그린다: 머들러가 남긴 물결과 소용돌이. 둘 다 없으면 감춘다 */
  const ripple = (now) => {
    const moving = drops.some(([, , age, size]) => size > 0 && age < 2);
    const shown = surface && !surface.lost && under !== false && (moving || whirl.much > 0) && now.in > 1 - FADE && now.out < FADE && ((whirl.much >= 1 && held) || lift(CROP[kind()]));
    canvas.hidden = !shown;
    if (!shown) return;
    const [x, y, w, h] = CROP[kind()];
    const box = [view.offsetLeft + x * view.offsetWidth, view.offsetTop + y * view.offsetHeight, w * view.offsetWidth, h * view.offsetHeight];
    ['--x', '--y', '--w', '--h'].forEach((name, i) => canvas.style.setProperty(name, `${box[i]}px`));
    const sharp = Math.min(2, devicePixelRatio, 900 / box[2]);
    const [wide, tall] = [Math.round(box[2] * sharp), Math.round(box[3] * sharp)];
    if (canvas.width !== wide || canvas.height !== tall) Object.assign(canvas, { width: wide, height: tall });
    const [plane, lip] = places[kind()];
    surface.draw({ crop: [x, y, w, h], plane, lip, drops, whirl: [whirl.much, whirl.turn, whirl.flow, WHIRL.deep[0] + (WHIRL.deep[1] - WHIRL.deep[0]) * clamp(whirl.speed / 4)], ...LIGHT[Site.theme.dark ? 'night' : 'day'] });
  };

  /* 들어오는 동안(이음 23)에는 젓기 전 그림이 그대로 있고, 물결은 이음 그림이 걷히는 만큼만 드러난다. 나갈 때는 이음 그림이 겹쳐 오는 만큼 걷힌다.
     완성된 채로 다시 들어올 때는 이음 그림이 끝까지 덮고 있으므로(film.js의 land, shroud) 다 들어온 뒤에만 보인다 */
  Site.stage.add(el, (now) => {
    const over = now.in < 1 && Site.made?.(el) ? '0' : Math.max(0, 1 - (1 - now.in + now.out) / FADE).toFixed(3);
    canvas.style.opacity = over;
    view.querySelector('.pops')?.style.setProperty('opacity', over);      // 얹어 둔 물건도 함께 걷혀, 빠르게 넘겨도 이음 그림 위에 남지 않는다
  });

  const pop = Site.three.pop?.make(view, pad);                                               // 튀어나오는 물건들
  const finished = () => [...view.querySelectorAll('.done')].find((one) => one.matches(Site.theme.dark ? '.night' : '.day'))?.querySelector('img');
  const stirrer = Site.three.stirrer?.(view, pad, places, ([x, y]) => drop(x, y, 0.8));      // 컵에 꽂힌 머들러
  let stirred = false;                    // 지금 손이 머들러로 젓고 있나
  let ringing = false;
  let since = 9;                          // 손이 마지막으로 저은 지(초). 화면이 손의 소식보다 자주 그려지는 기기에서도 소리가 끊기지 않게 잠깐은 이어 준다
  const LINGER = 0.1;

  const touch = Site.touch(el, {
    pad,
    reach: 3,
    once: 0.9,                            // 한 바퀴만 저으면 나머지는 저절로 저어진다
    round: [0.51, 0.36, 0.26, 0.15],
    more: 2.2,
    fast: 0.45,
    dive: 3600,
    after: Site.three.pop?.LONG ?? 1.5,   // 물건들이 튀어나오는 때(초)
    trial: 0,                             // 시범에서는 빛이 젓는 길과 물결만 보인다. 재료는 방문자가 저을 때부터 떠오른다
    sink: 0.25,                           // 마우스가 지나가다 조금 떠오른 재료는 도로 가라앉는다
    path: (x) => { const a = (0.5 - 4 * x) * Math.PI; return [0.51 + 0.26 * Math.cos(a), 0.36 + 0.15 * Math.sin(a)]; },   // 물 위를 두 바퀴 젓는다
    ready: () => reel.ready(),
    /* 손이 컵 가운데를 도는 만큼 젓는다(바퀴 수). 가운데를 돌지 않고 문질러도 조금은 저어진다 */
    move([x, y], [a, b], box, demo) {
      const at = view.getBoundingClientRect();
      const [plane] = places[kind()];
      const spot = (u, v) => through(plane, (box.left + u * box.width - at.left) / at.width, (box.top + v * box.height - at.top) / at.height);
      const [p, q] = [spot(x, y), spot(a, b)];
      const long = Math.hypot(p[0] - q[0], p[1] - q[1]);
      stirrer?.push(p, q);
      stirred = !demo;
      const angle = Math.atan2(p[1] * q[0] - p[0] * q[1], p[0] * q[0] + p[1] * q[1]) / (2 * Math.PI);
      return Math.max(Math.abs(angle), Math.min(0.12, long / 9));
    },
    paint(far, dt, speed, { now, bloom, led, before }) {
      rest += dt;
      drops.forEach((one) => { one[2] = Math.min(9, one[2] + dt); });
      under = reel.show(far, bloom, dt);
      el.classList.toggle('blooming', bloom > 0);
      pop?.draw(kind(), Site.theme.dark ? 'night' : 'day', under === false ? 0 : bloom, Boolean(under), finished(), (count) => drop(0.02 + 0.2 * Math.cos(1.15 + count * 1.25), 0.12 + 0.2 * Math.sin(1.15 + count * 1.25), 0.4), Boolean(surface) && whirl.much >= 1 && now.out < FADE);      // 하나 나올 때마다 그 자리의 물이 튄다
      Site.feel?.burst('things', bloom && (Site.three.pop?.score(bloom) ?? bloom));          // 물건이 나올 때 그 물건의 소리
      if (stirrer) {
        const art = kind();
        stirrer.dress(Site.theme.dark ? 'night' : 'day');
        if (led && far > before && !stirred && since > LINGER) stirrer.turn();                       // 저절로 저어질 때는 머들러가 혼자 돈다
        const pace = stirrer.step(art, dt, { here: now.in === 1 && now.out === 0, clear: 1 - Math.min(1, far * 3), gone: Math.min(1, bloom / 0.28) });
        if (stirrer.held && pace > 0.25 && rest > 0.11) drop(...stirrer.spot, Math.min(1, pace / 3) * 0.24);      // 머들러가 지나간 자리마다 물결이 남는다
        if (stirrer.held) el.classList.add('handled');                             // 마법의 빛이 ㅇ을 거두어 머들러가 보이게
        since = stirred ? 0 : since + dt;
        if (since < LINGER && far < 1) { Site.feel?.flow?.('stir', pace, 0.25); ringing = true; } else if (ringing) { Site.feel?.flow?.('stir', 0, 0); ringing = false; }
        stirred = false;
      }
      churn(dt, stirrer?.held ? stirrer.spin : 0, bloom);
      ripple(now);
    }
  });

  /* 움직임 줄이기에서는 물건들이 떠 있는 완성된 그림이 처음부터 놓여 있다(css/scenes/03-tea.css) */
  if (!touch) return;
  let come = false;                       // 가까이 온 적이 있나. 그 전에는 받지 않는다
  Site.stage.near(el, async () => {
    come = true;
    reel.load();
    pop?.load(kind(), Site.theme.dark ? 'night' : 'day');
    try {
      surface = water?.make(canvas) ?? null;
      await surface?.ready;
    } catch (error) { surface = null; console.warn('물결을 그리지 못했어요:', error.message); }
    Site.stage.redraw();
  });
  Site.stage.far(el, () => reel.keep(false), () => { reel.load(); reel.keep(true, touch.far); });
  /* 낮밤이나 화면 모양이 바뀌면 쓸 묶음도 바뀐다. 새 묶음을 받는 동안에는 저은 만큼 완성된 그림이 비친다 */
  const turn = () => {
    held = '';
    if (!come) return;
    reel.load();
    pop?.load(kind(), Site.theme.dark ? 'night' : 'day');
    reel.keep(true, touch.far);
    under = reel.show(touch.far, touch.bloom, 0);
  };
  document.addEventListener('site:theme', turn);
  Site.stage.size(turn);
})();
