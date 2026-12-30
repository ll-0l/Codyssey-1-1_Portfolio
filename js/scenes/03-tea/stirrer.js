/* 3번 컵에 꽂힌 머들러. 장면이 멈추면 컵에 퐁당 들어오고, 저으면 물에 잠긴 자리가 손과 마우스를 따라 돈다. 손이 멈추면 그 자리에 선다.
   다 저으면 물건들보다 먼저 솟아올라 사라진다. 자리는 물 겉면의 좌표(places.js: 가운데 0,0, 반지름 1)로 셈하고 그림에는 거꾸로 옮긴다 */
(() => {
  'use strict';
  const NIB = [0.5, 0.725];               // 머들러 그림에서 물에 닿는 자리
  const SIZE = { wide: 0.092, tall: 0.13 };     // 그림의 너비(그림 상자 너비의 비율)
  const LONG = { wide: 0.33, tall: 0.137 };   // 물 위로 보이는 길이(그림 상자 높이의 비율)
  const HAND = [0.32, 0.055];            // 쥔 자리: 물에 닿는 자리를 이만큼만 따라가고, 이만큼 오른쪽에 있다(그림 상자 너비의 비율)
  const REST = [0.34, 0.12];             // 처음 꽂혀 있는 자리
  const ROUND = { r: 0.5, fast: 5.4 };   // 저절로 저을 때의 반지름과 빠르기(1초에 라디안)
  const DROP = 0.55;                     // 들어오는 때(초)
  const HEAD = { bar: 78, over: 0.715, least: 0.5 };   // 위 띠의 높이(px)와 그림에서 물 위로 나온 만큼. 납작한 창에서 구슬이 띠에 가리지 않게 작아지되 이보다 작아지지 않는다
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
  const inverse = ([a, b, c, d, e, f, g, h, i]) => [e * i - f * h, c * h - b * i, b * f - c * e, f * g - d * i, a * i - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d];
  const through = ([a, b, c, d, e, f, g, h, i], x, y) => { const w = g * x + h * y + i; return [(a * x + b * y + c) / w, (d * x + e * y + f) / w]; };

  /* before: 이 앞에 놓는다. places: 물 겉면의 자리. landed: 물에 닿는 순간 부른다 */
  Site.three.stirrer = (view, before, places, landed) => {
    const part = (tag, name, alt) => {
      const one = document.createElement(tag);
      one.className = `stirrer ${name}`;
      one.hidden = true;
      one.setAttribute('aria-hidden', 'true');
      if (alt) one.alt = alt;
      before.before(one);
      return one;
    };
    const [ring, deep, rod] = [part('span', 'ring'), part('img', 'deep', '물에 잠긴 머들러'), part('img', 'rod', '컵을 젓는 머들러')];
    const all = [ring, deep, rod];
    let look = '';
    let spot = [...REST];
    let goal = [...REST];
    let fall = 0;                        // 들어온 만큼
    const kept = ([x, y], [cx, cy, r]) => {      // 컵 벽과 앞쪽 테에 닿지 않는 자리
      const far = Math.hypot(x, y) / 0.72;
      if (far > 1) [x, y] = [x / far, y / far];
      const near = Math.hypot(x - cx, y - cy) / (r - 0.16);
      return near > 1 ? [cx + (x - cx) / near, cy + (y - cy) / near] : [x, y];
    };
    return {
      get held() { return fall >= 1 && !rod.hidden; },
      dress(time) {
        if (look === time) return;
        look = time;
        rod.src = `images/03-mugs/stirrer-${time}.webp`;
        deep.src = `images/03-mugs/stirrer-${time}-deep.webp`;
      },
      to(point) { goal = point; },
      /* 저절로 한 바퀴씩 돈다 */
      turn(dt) {
        const a = Math.atan2(goal[1], goal[0]) - ROUND.fast * dt;
        const r = Math.hypot(...goal) + (ROUND.r - Math.hypot(...goal)) * (1 - Math.exp(-dt * 4));
        goal = [r * Math.cos(a), r * Math.sin(a)];
      },
      /* clear: 물이 맑은 만큼(1이면 물속 막대가 비친다), gone: 솟아올라 사라진 만큼. 돌려주는 값은 물에 닿는 자리가 1초에 움직인 거리(물 겉면의 반지름이 1) */
      step(art, dt, { here, clear, gone }) {
        const ready = rod.complete && rod.naturalWidth && deep.complete && deep.naturalWidth;
        if (!here || !ready || gone >= 1) {
          all.forEach((one) => { one.hidden = true; });
          if (!here) { fall = 0; spot = [...REST]; goal = [...REST]; }
          return 0;
        }
        const [plane, lip] = places[art];
        if (gone > 0) fall = 1;
        const before1 = fall;
        fall = Math.min(1, fall + dt / DROP);
        if (before1 < 0.62 && fall >= 0.62) landed(spot);
        goal = kept(goal, lip);
        const pull = 1 - Math.exp(-dt * 26);
        const was = spot;
        spot = spot.map((v, i) => v + (goal[i] - v) * pull);
        const { clientWidth: W, clientHeight: H } = view;
        const back = inverse(plane);
        const [[x, y], [mx]] = [through(back, ...spot), through(back, 0, 0)];
        const drop = fall < 0.62 ? 1 - (fall / 0.62) ** 2 : -0.05 * Math.sin((fall - 0.62) / 0.38 * Math.PI);      // 떨어져 살짝 더 잠겼다가 떠오른다
        const up = ease(gone) * 0.55 + drop * 0.3;
        const shape = rod.naturalHeight / rod.naturalWidth;
        const room = view.getBoundingClientRect().top + through(back, 0, 0.72)[1] * H - HEAD.bar;
        const fit = Math.min(1, Math.max(HEAD.least, room / (SIZE[art] * W * shape * HEAD.over)));
        const width = SIZE[art] * W * fit;
        const tall = width * shape;
        const top = [mx + (x - mx) * HAND[0] + HAND[1] * fit, y - LONG[art] * fit];
        const angle = Math.atan2((top[0] - x) * W, (y - top[1]) * H);
        const set = (one, w, h, turn, lift, size = 1) => {
          one.style.width = `${w}px`;
          one.style.height = `${h}px`;
          one.style.transform = `translate3d(${x * W - w / 2}px, ${y * H - h * (one === ring ? 0.5 : NIB[1]) - lift * H}px, 0) rotate(${turn}rad) scale(${size})`;
        };
        set(rod, width, tall, angle, up, 1 / Math.max(0.8, Math.cos(angle)) ** 0.5);
        set(deep, width, tall, angle * 0.8, up);
        /* 물 겉면을 지나는 만큼만 물 위와 물속으로 나눈다. 드나들 때 아래 끝의 구슬까지 이어져 보이고, 물속 막대는 앞쪽 컵 테에서 가려진다 */
        const line = NIB[1] + up * H / tall;
        const [cx, cy, r] = lip;
        const [, edge] = through(back, spot[0], cy - Math.sqrt(Math.max(0, r * r - (spot[0] - cx) ** 2)));
        const seen = Math.max(0, (edge - y) * H) / tall;
        rod.style.clipPath = `inset(-5% -50% ${(Math.max(0, 1 - line) * 100).toFixed(1)}% -50%)`;
        deep.style.clipPath = `inset(${(Math.min(1, line) * 100).toFixed(1)}% -50% ${(Math.max(0, 1 - line - seen) * 100).toFixed(1)}% -50%)`;
        set(ring, width * 0.62, width * 0.26, 0, 0);
        all.forEach((one) => { one.hidden = false; });
        const wet = ease((1 - line) / 0.08);          // 아래 끝이 물을 떠나면 물결 고리도 사라진다
        rod.style.opacity = (Math.min(1, fall * 5) * (1 - ease(gone * 2.4 - 1.4))).toFixed(3);
        deep.style.opacity = (wet * clear).toFixed(3);
        ring.style.opacity = wet.toFixed(3);
        return Math.hypot(spot[0] - was[0], spot[1] - was[1]) / dt;
      }
    };
  };
})();
