/* 3번 컵에 꽂힌 머들러. 장면이 멈추면 컵에 퐁당 들어오고, 저으면 늘 한쪽(위에서 보아 시계 반대쪽, 소용돌이와 같은 쪽)으로만 돈다.
   손이 반대로 가거나 좌우로 문질러도 그 빠르기만 받아 같은 쪽으로 돌고, 손과 같은 쪽으로 돌릴 때는 손의 자리를 따라간다.
   물처럼 무게가 있어 서서히 빨라지고, 손을 떼면 서서히 느려지거나 그대로 이어서 저절로 젓는다. 쥔 손은 작은 원을, 물속 끝은 큰 원을 그린다.
   다 저으면 물건들보다 먼저 톡 튀어 올라 사라진다. 자리는 물 겉면의 좌표(places.js: 가운데 0,0, 반지름 1)로 셈하고 그림에는 거꾸로 옮긴다 */
(() => {
  'use strict';
  const NIB = [0.5, 0.725];               // 머들러 그림에서 물에 닿는 자리
  const SIZE = { wide: 0.092, tall: 0.13 };     // 그림의 너비(그림 상자 너비의 비율)
  const LONG = { wide: 0.33, tall: 0.137 };   // 물 위로 보이는 길이(그림 상자 높이의 비율)
  const HAND = { part: 0.42, right: 0.045, lead: 0.05 };      // 쥔 손: 끝이 그리는 원의 이만큼 작은 원을, 이만큼 오른쪽에서, 빠를수록 이만큼(초) 앞서서 돈다
  const PATH = { x: 0.02, y: 0.16, r: 0.42 };      // 끝이 도는 길의 가운데와 반지름. 앞쪽 컵 테에 닿지 않는다
  const START = 0.5;                     // 처음 꽂혀 있는 자리(라디안)
  const SPEED = { most: 9.5, alone: 7.2, up: 6, down: 1.9 };   // 가장 빠를 때와 저절로 저을 때의 빠르기(1초에 라디안), 빨라지고 느려지는 빠르기
  const CATCH = { pull: 5, back: 0.55 };      // 손과 같은 쪽으로 돌 때 손의 자리를 따라잡는 빠르기. 손보다 앞섰으면 이만큼까지만 늦추고 거꾸로 돌지 않는다
  const DROP = 0.55;                     // 들어오는 때(초)
  const HEAD = { bar: 78, over: 0.715, least: 0.5 };   // 위 띠의 높이(px)와 그림에서 물 위로 나온 만큼. 납작한 창에서 구슬이 띠에 가리지 않게 작아지되 이보다 작아지지 않는다
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));      // 가까운 쪽으로 잰 각
  const round = (a, part = 1) => [PATH.x + part * PATH.r * Math.cos(a), PATH.y + part * PATH.r * Math.sin(a)];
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
    let fall = 0;                        // 들어온 만큼
    let at = START;                      // 길 위의 자리
    let spin = 0;                        // 도는 빠르기(1초에 라디안). 0보다 작아지지 않는다
    let given = 0;                       // 지난번 그린 뒤로 손이 지나간 길이
    let hand = 0;                        // 손의 빠르기를 고르게 한 것(1초에 라디안)
    let extra = 0;                       // 손의 자리를 따라잡느라 더하거나 던 빠르기
    let aim = null;                      // 손이 같은 쪽으로 돌고 있으면 그 자리의 각
    let alone = false;                   // 지금 저절로 도나
    return {
      get held() { return fall >= 1 && !rod.hidden; },
      dress(time) {
        if (look === time) return;
        look = time;
        rod.src = `images/03-mugs/stirrer-${time}.webp`;
        deep.src = `images/03-mugs/stirrer-${time}-deep.webp`;
      },
      /* 손이 from에서 to로 지나갔다 */
      push(to, from) {
        given += Math.hypot(to[0] - from[0], to[1] - from[1]);
        const [a, b] = [from, to].map(([x, y]) => Math.atan2(y - PATH.y, x - PATH.x));
        const far = Math.hypot(to[0] - PATH.x, to[1] - PATH.y);
        aim = far > 0.15 && wrap(b - a) > 0 ? b : null;
        alone = false;
      },
      /* 손 없이 이어서 젓는다. 젓던 빠르기에서 시작해 고른 빠르기가 된다 */
      turn() { alone = true; },
      get spin() { return spin; },
      get spot() { return round(at); },
      /* clear: 물이 맑은 만큼(1이면 물속 막대가 비친다), gone: 솟아올라 사라진 만큼. 돌려주는 값은 물에 닿는 자리가 1초에 움직인 거리(물 겉면의 반지름이 1) */
      step(art, dt, { here, clear, gone }) {
        const ready = rod.complete && rod.naturalWidth && deep.complete && deep.naturalWidth;
        if (!here || !ready || gone >= 1) {
          all.forEach((one) => { one.hidden = true; });
          if (!here) { fall = spin = extra = given = hand = 0; alone = false; aim = null; at = START; }
          if (gone >= 1) spin *= Math.exp(-dt * 0.5);
          return 0;
        }
        const [plane, lip] = places[art];
        if (gone > 0) fall = 1;
        const before1 = fall;
        fall = Math.min(1, fall + dt / DROP);
        if (before1 < 0.62 && fall >= 0.62) landed(round(at));
        const was = round(at);
        hand += ((dt > 0 ? given / dt / 0.5 : 0) - hand) * (1 - Math.exp(-dt * 9));
        given = 0;
        const want = alone ? SPEED.alone : Math.min(SPEED.most, hand);
        spin += (want - spin) * (1 - Math.exp(-dt * (want > spin ? SPEED.up : alone ? 3 : SPEED.down)));
        /* 손과 같은 쪽으로 돌 때는 손의 자리로 다가간다. 앞섰으면 늦출 뿐 거꾸로 돌지 않는다 */
        const chase = aim !== null && !alone ? Math.max(wrap(aim - at) * CATCH.pull, spin * (CATCH.back - 1)) : 0;
        extra += (chase - extra) * (1 - Math.exp(-dt * 8));
        if (hand < 0.4) aim = null;
        alone = false;
        const pace = Math.min(14, Math.max(0, spin + extra) * (1 + 0.09 * Math.sin(at + 0.8)));      // 밀 때와 당길 때가 조금 다르다
        at = wrap(at + pace * dt);
        const spot = round(at);
        const { clientWidth: W, clientHeight: H } = view;
        const back = inverse(plane);
        const [[x, y], [hx, hy]] = [through(back, ...spot), through(back, ...round(at + pace * HAND.lead, HAND.part))];      // 물에 닿는 자리와 쥔 손의 바로 아래
        const drop = fall < 0.62 ? 1 - (fall / 0.62) ** 2 : -0.05 * Math.sin((fall - 0.62) / 0.38 * Math.PI);      // 떨어져 살짝 더 잠겼다가 떠오른다
        const hop = gone > 0 ? ease(gone) - 0.05 * Math.sin(Math.PI * clamp(gone / 0.35)) : 0;      // 살짝 눌렸다가 톡 튀어 오른다
        const up = hop * 0.5 + drop * 0.3;
        const shape = rod.naturalHeight / rod.naturalWidth;
        const room = view.getBoundingClientRect().top + through(back, 0, 0.72)[1] * H - HEAD.bar;
        const fit = Math.min(1, Math.max(HEAD.least, room / (SIZE[art] * W * shape * HEAD.over)));
        const width = SIZE[art] * W * fit;
        const tall = width * shape;
        const top = [hx + HAND.right * fit, hy - LONG[art] * fit];
        const angle = Math.atan2((top[0] - x) * W, (y - top[1]) * H) + gone * 0.9;
        const set = (one, w, h, turn, lift, size = 1) => {
          one.style.width = `${w}px`;
          one.style.height = `${h}px`;
          one.style.transform = `translate3d(${x * W - w / 2}px, ${y * H - h * (one === ring ? 0.5 : NIB[1]) - lift * H}px, 0) rotate(${turn}rad) scale(${size})`;
        };
        const long = Math.hypot((top[0] - x) * W, (y - top[1]) * H) / (LONG[art] * fit * H);      // 먼 쪽에 있을 때는 짧게, 가까운 쪽에 있을 때는 길게 보인다
        set(rod, width, tall, angle, up, Math.min(1.1, Math.max(0.9, long)));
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
