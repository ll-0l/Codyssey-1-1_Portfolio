/* 인사 화면의 길잡이. 마법의 빛이 왼쪽 릴을 한 바퀴 감고 흘러내려 "카세트 챙겨가기" 둘레를 돈 뒤 단추에 스민다.
   인사가 끝이 아니라 여기부터 시작이라는 것을 말 없이 알려 준다. 화면을 누르면 물러났다가, 가만히 있으면 다시 나온다.
   빛의 모양은 js/core/finger.js의 것이고, 방문자의 빛(js/magic)도 이 빛에 겹쳐 하나로 보인다(js/magic/reply.js) */
Site.ending.LEAD = (() => {
  'use strict';
  const { PLAYER, MAIL } = Site.ending;
  const { streak, drop, spark, glow, wide } = Site.finger;
  const ROOM = document.getElementById('contact');
  const start = document.getElementById('end-start');
  const goal = document.getElementById('end-take');
  const tape = document.getElementById('end-cv');
  const WAIT = 1.1;                      // 인사 화면에 선 뒤 첫 빛까지(초)
  const LONG = 3.3;                      // 한 번 흐르는 길이
  const REST = 3.6;                      // 다음 빛까지. 그동안 단추에는 온기가 남는다
  const HUSH = 6;                        // 화면을 누른 뒤 쉬는 때
  const TAIL = 0.95;                     // 지나간 길이 남는 때. finger.js의 streak와 같다
  const EDGE = 70;                       // 빛이 번질 여백(px)
  const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x));
  const smooth = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
  const chance = (a, b) => a + (b - a) * Math.random();

  const sheet = document.createElement('canvas');
  sheet.id = 'end-lead';
  sheet.width = sheet.height = 1;
  sheet.setAttribute('aria-hidden', 'true');
  start.after(sheet);
  const pen = sheet.getContext('2d');
  let clock = -WAIT;                     // 0부터 LONG까지 흐르고, 그다음은 쉰다
  let road = null;                       // 이번에 지나갈 길: { at(k): 점, box }
  let trail = [];
  let sparks = [];
  let now = null;                        // 빛이 떠 있는 자리(창의 점)

  /* 길: 릴 둘레를 돌고(0~.34), 흘러내려(~.6), 단추 둘레를 돌고(~.92), 가운데로 스민다 */
  const lay = () => {
    const home = ROOM.getBoundingClientRect();
    const [a, b] = [tape, goal].map((el) => { const { left, top, width, height } = el.getBoundingClientRect(); return { x: left - home.left, y: top - home.top, w: width, h: height }; });
    const reel = { x: a.x + a.w * 0.3032, y: a.y + a.h * 0.517, r: a.w * 0.125 };
    const [cx, cy, r] = [b.x + b.w / 2, b.y + b.h / 2, b.h / 2 + 3];
    const flat = b.w / 2 - b.h / 2;
    /* 알약 모양 둘레: 윗변 가운데에서 시계 방향으로 한 바퀴 */
    const [side, arc] = [flat, Math.PI * r];
    const whole = side * 4 + arc * 2;
    const rim = (k) => {
      let d = k * whole;
      if (d < side) return [cx + d, cy - r];
      d -= side;
      if (d < arc) { const q = -Math.PI / 2 + d / r; return [cx + flat + Math.cos(q) * r, cy + Math.sin(q) * r]; }
      d -= arc;
      if (d < side * 2) return [cx + flat - d, cy + r];
      d -= side * 2;
      if (d < arc) { const q = Math.PI / 2 + d / r; return [cx - flat + Math.cos(q) * r, cy + Math.sin(q) * r]; }
      return [cx - flat + d - arc, cy - r];
    };
    /* 릴을 떠나는 자리는 왼쪽, 나아가는 쪽은 아래. 단추의 윗변에는 오른쪽으로 흐르며 닿는다 */
    const from = [reel.x - reel.r, reel.y];
    const to = rim(0);
    const drift = (to[1] - from[1]) * 0.62;
    const pull = [[from[0], from[1] + drift], [to[0] - Math.max(60, b.w * 0.42), to[1]]];
    const at = (k) => {
      if (k < 0.34) { const q = Math.PI + Math.PI * 2 * (1 - k / 0.34); return [reel.x + Math.cos(q) * reel.r, reel.y + Math.sin(q) * reel.r]; }
      if (k < 0.6) { const t = (k - 0.34) / 0.26; const s = 1 - t; return [0, 1].map((i) => s ** 3 * from[i] + 3 * s * s * t * pull[0][i] + 3 * s * t * t * pull[1][i] + t ** 3 * to[i]); }
      if (k < 0.92) return rim((k - 0.6) / 0.32);
      const t = smooth((k - 0.92) / 0.08);
      return [to[0] + (cx - to[0]) * t, to[1] + (cy - to[1]) * t];
    };
    const left = Math.min(reel.x - reel.r, b.x) - EDGE;
    const top = reel.y - reel.r - EDGE;
    const box = { x: left, y: top, w: Math.max(reel.x + reel.r, b.x + b.w) + EDGE - left, h: b.y + b.h + EDGE - top };
    const sharp = Math.min(devicePixelRatio || 1, 1.5);
    Object.assign(sheet, { width: Math.round(box.w * sharp), height: Math.round(box.h * sharp) });
    Object.entries({ left: box.x, top: box.y, width: box.w, height: box.h }).forEach(([name, value]) => { sheet.style[name] = `${value}px`; });
    pen.setTransform(sharp, 0, 0, sharp, -box.x * sharp, -box.y * sharp);
    return { at, box, button: { x: cx, y: cy, w: b.w } };
  };
  const clear = () => {
    if (!road) return;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, sheet.width, sheet.height);
    sheet.width = sheet.height = 1;
    road = now = null;
    trail = [];
    sparks = [];
  };
  const warm = (on) => goal.classList.toggle('warm', on);
  /* 스민 순간: 단추가 살짝 눌렸다 돌아온다 */
  const press = () => {
    warm(true);
    goal.animate([{ scale: '1' }, { scale: '.965', offset: 0.32 }, { scale: '1.018', offset: 0.7 }, { scale: '1' }], { duration: 620, easing: 'ease-out' });
  };
  const hush = (long) => { clear(); clock = -long; };

  const ready = () => ROOM.dataset.step === 'make' && !ROOM.classList.contains('made') && PLAYER.come && MAIL.quiet;
  const tick = (dt) => {
    if (!ready()) { clear(); warm(false); clock = -WAIT; return; }
    if (Site.calm.matches) { warm(true); return; }      // 움직임을 줄인 기기에는 흐르는 빛 없이 단추의 온기만
    const was = clock;
    clock += dt;
    if (clock < 0) return;
    if (clock >= LONG + REST) { clock = 0; road = null; trail = []; }
    if (clock > LONG + TAIL + 0.6) { clear(); return; }
    if (!road) { road = lay(); trail = []; }
    const k = clock / LONG;
    const shown = clamp(clock / 0.4) * (1 - smooth((k - 0.93) / 0.07));
    trail.forEach((one) => { one[2] += dt; });
    while (trail.length && trail[0][2] > TAIL) trail.shift();
    if (k < 1) {
      const [x, y] = road.at(k);
      const last = trail.at(-1);
      trail.push([x, y, 0]);
      const speed = last ? Math.hypot(x - last[0], y - last[1]) / dt : 0;
      if (Math.random() < dt * (6 + Math.min(18, speed * 0.03))) sparks.push({ x: x + chance(-8, 8), y: y + chance(-8, 8), go: [chance(-14, 14), chance(-26, 4)], r: chance(1.6, 5), age: 0, long: chance(0.6, 1.5) });
      const home = ROOM.getBoundingClientRect();
      now = [home.left + x, home.top + y];
    } else now = null;
    if (was / LONG < 0.96 && k >= 0.96) {
      press();
      const { x, y, w } = road.button;
      for (let i = 0; i < 12; i += 1) sparks.push({ x: x + chance(-0.5, 0.5) * w, y: y - chance(18, 30), go: [chance(-10, 10), chance(-34, -10)], r: chance(1.6, 4.6), age: 0, long: chance(0.7, 1.5) });
    }
    sparks = sparks.filter((one) => { one.age += dt; one.x += one.go[0] * dt; one.y += one.go[1] * dt; return one.age < one.long; });
    const { x, y, w, h } = road.box;
    const r = wide();
    pen.clearRect(x, y, w, h);
    pen.globalCompositeOperation = 'lighter';
    streak(pen, trail, r);
    sparks.forEach((one) => spark(pen, one.x, one.y, one.r, Math.sin(Math.PI * clamp(one.age / one.long)) * 0.95));
    const head = trail.at(-1);
    if (head && k < 1) drop(pen, head[0], head[1], r, clock, shown);
    if (k > 0.9) glow(pen, road.button.x, road.button.y, road.button.w * 0.62, 0.42 * Math.sin(Math.PI * clamp((clock / LONG - 0.9) * LONG / 1.3)));
    pen.globalAlpha = 1;
    pen.globalCompositeOperation = 'source-over';
  };
  ROOM.addEventListener('pointerdown', ({ target }) => { if (ready() && !goal.contains(target)) hush(HUSH); });
  /* 메일 창이 떠 있으면 방문자의 빛은 쉰다(css/magic.css). 창 밖에서 손이 움직이는 동안만 다시 켠다 */
  const letter = document.getElementById('end-mail');
  let idle = 0;
  ROOM.addEventListener('pointermove', ({ target }) => {
    clearTimeout(idle);
    const out = !letter.contains(target);
    ROOM.classList.toggle('hand', out);
    if (out) idle = setTimeout(() => ROOM.classList.remove('hand'), 1600);
  }, { passive: true });
  Site.stage.size(() => { if (road) hush(0.6); });
  return { tick, spot: () => now };
})();
