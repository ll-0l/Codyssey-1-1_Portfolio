/* 4번의 연필. 종이에 놓여 있다가 손이나 마우스가 오면 날아와 그 자리에 심을 대고 함께 움직인다. 멈추면 그 자리에 서고, 한참 쉬거나 다 그리면 제자리로 돌아간다.
   놓인 연필은 장면 그림에 함께 찍혀 있다. 들고 있는 동안에는 그 자리를 연필 없는 조각(clear)으로 덮고, 연필과 종이에 비친 그림자를 따로 얹는다 */
(() => {
  'use strict';
  /* clear: 연필 없는 조각의 자리(그림 상자의 비율로 x, y, 너비, 높이). rest: 놓인 연필의 심. small, turn: 쥔 연필을 놓인 모습에 맞추는 크기와 기울기(도). size: 쥔 연필 그림의 너비(상자 너비의 비율) */
  const PLACE = {
    wide: { clear: [0.74187, 0.475, 0.25812, 0.471], rest: [0.98695, 0.90531], small: 0.77, turn: -76.2, size: 0.327 },
    tall: { clear: [0.67692, 0.48756, 0.32308, 0.19846], rest: [0.98087, 0.66639], small: 0.77, turn: -76.2, size: 0.469 }
  };
  const NIB = [0.0732, 0.9216];          // 쥔 연필 그림에서 심의 자리
  const PICK = 0.32;                 // 집어 들거나 내려놓는 데 걸리는 때(초)
  const STAY = 2.6;                  // 손이 멈춘 뒤 이만큼은 종이에 대고 기다린다(초)
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
  const mix = (a, b, k) => a + (b - a) * k;

  Site.pencil = (view, before) => {
    const part = ([name, alt]) => {
      const img = new Image();
      img.alt = alt;
      img.className = `pencil ${name}`;
      img.hidden = true;
      img.setAttribute('aria-hidden', 'true');
      before.before(img);
      return img;
    };
    const [clear, shade, body] = [['clear', '연필을 집어 든 자리의 도면'], ['shade', '도면에 진 연필 그림자'], ['body', '선을 긋는 연필']].map(part);
    const all = [clear, shade, body];
    let look = '';
    let spot = null;                 // 지금 심이 있는 자리(그림 상자의 비율)
    let goal = null;
    let held = 0;                    // 손에 들린 만큼(0은 종이에 놓임)
    let still = 9;                   // 멈춰 있은 때(초)
    let left = null;                 // 내려놓기 시작한 자리
    let lean = 0;                    // 움직이는 쪽으로 기우는 만큼(도)

    const dress = (art, time) => {
      if (look === `${art} ${time}`) return;
      look = `${art} ${time}`;
      clear.src = `images/04-design/clear-${art}-${time}.webp`;
      body.src = `images/04-design/pencil-${time}.webp`;
      shade.src = `images/04-design/pencil-${time}-shade.webp`;
      const { clear: [x, y, w, h], size } = PLACE[art];
      Object.assign(clear.style, { left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` });
      [shade, body].forEach((one) => { one.style.width = `${size * 100}%`; one.style.transformOrigin = `${NIB[0] * 100}% ${NIB[1] * 100}%`; });
    };
    const ready = () => all.every((one) => one.complete && one.naturalWidth);
    const hide = () => { all.forEach((one) => { one.hidden = true; }); held = lean = 0; spot = goal = left = null; still = 9; };

    return {
      get held() { return held > 0.5; },
      dress,
      hide,
      /* 심을 이 자리로 옮긴다 */
      to(point) { goal = point; still = 0; },
      /* 제자리에 내려놓는다 */
      drop() { still = 9; },
      /* 돌려주는 값은 심이 1초에 움직인 거리(그림 상자 너비의 비율) */
      step(art, dt) {
        still += dt;
        const up = still < STAY && goal && ready();
        if (!up && held <= 0) { if (!body.hidden) hide(); return 0; }
        const { rest, small, turn } = PLACE[art];
        spot ??= [...rest];
        held = clamp(held + (up ? dt : -dt) / PICK);
        const k = ease(held);
        const was = [...spot];
        const pull = 1 - Math.exp(-dt * mix(9, 34, k));                   // 집어 드는 동안에는 천천히, 쥔 뒤에는 바짝 따라간다
        if (up) left = null;
        else left ??= spot.map((v, i) => rest[i] + (v - rest[i]) / Math.max(0.05, k));
        spot = spot.map((v, i) => (up ? mix(v, goal[i], pull) : mix(rest[i], left[i], k)));
        const { clientWidth: W, clientHeight: H } = view;
        const [dx, dy] = [(spot[0] - was[0]) * W, (spot[1] - was[1]) * H];
        lean = mix(lean, clamp(Math.abs(dx) / W / dt * 0.5) * 7 * Math.sign(dx), 1 - Math.exp(-dt * 9));
        const near = mix(0.86, 1.06, clamp((spot[1] - 0.4) / 0.5));       // 앞으로 올수록 조금 커진다
        const size = mix(small, near, k);
        const lift = 4 * k * (1 - k);                                     // 날아오는 동안에는 종이에서 떠 그림자가 멀어진다
        const place = (one, x, y) => {
          one.style.transform = `translate3d(${spot[0] * W - NIB[0] * one.clientWidth + x}px, ${spot[1] * H - NIB[1] * one.clientHeight + y}px, 0) rotate(${mix(turn, lean, k)}deg) scale(${size})`;
        };
        all.forEach((one) => { one.hidden = false; });
        place(body, 0, -lift * 0.012 * W);
        place(shade, lift * 0.012 * W, lift * 0.008 * W);
        const seen = clamp(held * 5);                                     // 놓인 연필과 짧게 겹쳐 바뀐다
        clear.style.opacity = body.style.opacity = seen.toFixed(3);
        shade.style.opacity = (seen * (1 - lift * 0.5)).toFixed(3);
        return Math.hypot(dx, dy) / W / dt;
      }
    };
  };
})();
