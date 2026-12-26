/* 길을 알려 주는 빛: 마우스에서 빛 한 알이 빛가루를 흘리며 나와 "빛을 따라가세요"를 스치고 만질 곳으로 간다.
   첫 화면에서는 유리가 걷히고 이름과 인사가 나온 뒤 scroll 동그라미로 한 번. 그 뒤 만지는 장면에서 방문자가 아무것도 하지 않고 있으면 한 번 더 보인다.
   누르거나 만지면 바로 물러난다. 빛의 모양과 색은 방문자의 빛(js/magic)과 같게 옅고, 글자와 자리는 css/lead.css */
(() => {
  'use strict';
  const WORDS = '빛을 따라가세요';
  const MORE = 1;                        // 첫 화면 뒤에 몇 번 더 보이나
  const SCENES = [2, 3, 4, 5, 6, 7, 8];  // 한 번 더 보일 수 있는 장면
  const CALM = 3.6;                      // 장면에 들어와 이만큼(초) 만지지 않고, 첫 시범도 끝났으면 보인다. 빛이 닿을 즈음 다음 시범이 시작된다
  const HELLO = 1.5;                     // 첫 화면에서 인사가 다 나오기를 기다리는 시간(초)
  const LONG = 2.6;                      // 빛이 흘러가는 시간(초)
  const STAY = 3.2;                      // 빛이 닿은 뒤 글자가 머무는 시간(초)
  const PUFF = 34;                       // 처음에 번져 나오는 빛가루의 수
  const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x));
  const ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
  const chance = (a, b) => a + (b - a) * Math.random();
  const page = document.documentElement;
  const main = document.querySelector('main');
  const hero = document.getElementById('hero');
  if (Site.calm.matches || !main || !hero || !Site.stage || !Site.finger) return;

  let mouse = null;                      // 마우스의 자리(창의 점)
  let show = null;                       // 지금 보이는 안내
  addEventListener('pointermove', ({ pointerType, clientX, clientY }) => { if (pointerType === 'mouse') mouse = [clientX, clientY]; }, { passive: true });

  /* 빛가루: 방문자의 빛이 흘리는 것(js/magic/shaders.js의 dust)과 같은 모양 셋과 색 셋. 한 번만 그려 두고 크기를 바꿔 찍는다 */
  const TINTS = [[255, 209, 122], [255, 153, 158], [184, 153, 255], [236, 142, 30], [226, 84, 128], [126, 84, 232]];      // 뒤의 셋은 첫 화면의 낮: 밝은 종이 위라 조금 짙게
  const draws = {
    dot: (pen, color) => { const light = pen.createRadialGradient(32, 32, 0, 32, 32, 32); [[0, 1], [0.2, 0.55], [0.5, 0.13], [1, 0]].forEach(([at, a]) => light.addColorStop(at, color(a))); pen.fillStyle = light; pen.fillRect(0, 0, 64, 64); },
    ring: (pen, color) => [[9, 0.12], [5, 0.25], [2, 0.6]].forEach(([wide, a]) => { pen.lineWidth = wide; pen.strokeStyle = color(a); pen.beginPath(); pen.arc(32, 32, 20, 0, Math.PI * 2); pen.stroke(); }),
    star: (pen, color) => { draws.dot(pen, (a) => color(a * 0.6)); [[30, 1.6], [1.6, 30]].forEach(([x, y]) => { pen.fillStyle = color(0.8); pen.beginPath(); pen.ellipse(32, 32, x, y, 0, 0, Math.PI * 2); pen.fill(); }); }
  };
  const looks = Object.fromEntries(Object.entries(draws).map(([name, draw]) => [name, TINTS.map(([red, green, blue]) => {
    const one = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
    draw(one.getContext('2d'), (a) => `rgba(${red}, ${green}, ${blue}, ${a})`);
    return one;
  })]));
  const grain = (x, y, go, long, deep) => {
    const [kind, tint] = [Math.random(), Math.random()];
    const [name, small, big] = kind > 0.8 ? ['ring', 6, 15] : kind > 0.68 ? ['star', 5, 9] : ['dot', 3, 7];
    return { x, y, go, long, age: 0, r: chance(small, big), look: looks[name][(tint < 0.55 ? 0 : tint < 0.8 ? 1 : 2) + (deep ? 3 : 0)] };
  };

  /* 점들을 부드럽게 잇는 길. points: [점, 그 점을 지날 때의 방향과 힘]. 0에서 1까지를 길이에 고르게 나눈 자리로 */
  const road = (points) => {
    const spots = [];
    points.slice(1).forEach(([b, go], i) => {
      const [a, out] = points[i];
      for (let k = 0; k < 40; k++) {
        const t = k / 40;
        const [q, c] = [t * t, t ** 3];
        spots.push([0, 1].map((n) => (2 * c - 3 * q + 1) * a[n] + (c - 2 * q + t) * out[n] + (3 * q - 2 * c) * b[n] + (c - q) * go[n]));
      }
    });
    spots.push(points.at(-1)[0]);
    const far = [0];
    spots.slice(1).forEach(([x, y], i) => far.push(far[i] + Math.hypot(x - spots[i][0], y - spots[i][1])));
    const at = (u) => {
      const goal = clamp(u) * far.at(-1);
      const i = Math.max(1, far.findIndex((one) => one >= goal));
      const k = (goal - far[i - 1]) / (far[i] - far[i - 1] || 1);
      return [0, 1].map((n) => spots[i - 1][n] + (spots[i][n] - spots[i - 1][n]) * k);
    };
    return { at, when: (n) => far[n * 40] / far.at(-1) };       // when: n번째 점을 지나는 때
  };

  /* 장면 위에 글자와 빛을 띄운다. seat(글자, 판의 자리): 글자를 앉힌다, goal(): 빛이 갈 곳(창의 점) */
  const lead = (scene, { seat, goal }) => {
    const stage = scene.querySelector('.stage');
    const words = Object.assign(document.createElement('p'), { className: 'lead-words', textContent: WORDS });
    const sheet = Object.assign(document.createElement('canvas'), { className: 'lead-light' });
    [words, sheet].forEach((el) => { el.setAttribute('aria-hidden', 'true'); stage.append(el); });
    const pen = sheet.getContext('2d');
    const area = stage.getBoundingClientRect();
    const [w, h] = [stage.offsetWidth, stage.offsetHeight];
    seat(words, area);
    const sharp = Math.min(devicePixelRatio || 1, 1.25);
    Object.assign(sheet, { width: Math.round(w * sharp), height: Math.round(h * sharp) });
    pen.scale(sharp, sharp);

    const inside = ([x, y]) => [clamp(x - area.left, 0, w), clamp(y - area.top, 0, h)];
    const from = inside(mouse ?? Site.magic?.spot?.() ?? [area.left + w * 0.5, area.top + h * 0.72]);
    const letters = document.createRange();
    letters.selectNodeContents(words);
    const text = letters.getBoundingClientRect();
    const [left, right, low] = [text.left - area.left, text.right - area.left, text.bottom - area.top + 8];
    const to = inside(goal());
    const [first, second] = [[left - 4, low], [right + 4, low]];
    const along = right - left;
    const way = road([[from, [(first[0] - from[0]) * 0.8, (first[1] - from[1]) * 0.8]], [first, [along * 1.1, 0]], [second, [along * 1.3, 0]], [to, [(to[0] - second[0]) * 0.6, (to[1] - second[1]) * 1.4]]]);
    const [start, end] = [way.when(1), way.when(2)];
    const r = Site.finger.wide() * 0.62;
    const deep = scene === hero && !Site.theme.dark;
    let dust = Array.from({ length: PUFF }, () => {                     // 처음에 둥글게 번져 나온다
      const turn = chance(0, Math.PI * 2);
      const far = Math.min(w, h) * chance(0.12, 0.5);
      return { ...grain(...from, [Math.cos(turn) * far, Math.sin(turn) * far], chance(1.1, 2.2), deep), slow: 1.5 };
    });
    let t = 0;
    let last = 0;
    let frame = 0;
    let there = false;                   // 빛이 닿았다
    let gone = 0;                        // 물러나기 시작한 뒤 지난 때
    let spot = null;
    let here = null;                     // 빛의 자리(판의 점)
    let rest = 0;

    const land = () => { if (there) return; there = true; spot = null; rest = setTimeout(leave, STAY * 1000); };
    const clean = () => { cancelAnimationFrame(frame); clearTimeout(rest); sheet.remove(); };
    const tick = (now) => {
      const dt = Math.min(0.1, Math.max(0.004, (now - last) / 1000 || 0.016));
      last = now;
      t += dt;
      if (show?.end !== leave) gone += dt;
      const dim = clamp(1 - gone / 0.5);
      const u = ease(t / LONG) * 0.55 + clamp(t / LONG) * 0.45;
      if (!there && !gone) {
        const [px, y] = way.at(u);
        const x = clamp(px, 14, w - 14);
        const speed = here ? Math.hypot(x - here[0], y - here[1]) / dt : 0;
        for (let left = dt * (14 + Math.min(46, speed * 0.09)); Math.random() < left; left -= 1) dust.push(grain(x + chance(-5, 5), y + chance(-5, 5), [chance(-16, 16), chance(-20, 10)], chance(0.9, 2.3), deep));
        here = [x, y];
        spot = scene === hero ? null : [x + area.left, y + area.top];       // 첫 화면에서는 다른 시간이 비치는 ㅇ이 마우스에 그대로 남는다
        if (u > start) words.classList.add('on');
        if (t >= LONG) land();
      }
      dust = dust.filter((one) => {
        const k = one.slow ? Math.exp(-dt * one.slow) : 1;
        one.age += dt;
        one.x += one.go[0] * dt;
        one.y += one.go[1] * dt;
        one.go = one.go.map((v) => v * k);
        return one.age < one.long;
      });
      pen.clearRect(0, 0, w, h);
      pen.globalCompositeOperation = 'lighter';
      dust.forEach(({ x, y, r: size, age, long, look }) => {
        pen.globalAlpha = Math.sin(Math.PI * clamp(age / long) ** 0.6) * 0.8 * dim;
        pen.drawImage(look, x - size, y - size, size * 2, size * 2);
      });
      const shown = clamp(t / 0.4) * clamp(1 - (t - LONG) / 0.7) * dim;
      if (here && shown > 0) Site.finger.drop(pen, ...here, r, t, shown * 0.6);
      frame = dust.length || t < LONG + 0.7 && gone < 0.5 ? requestAnimationFrame(tick) : 0;
      if (!frame) sheet.remove();
    };
    const leave = () => {
      if (show?.end !== leave) return;
      show = null;
      clearTimeout(rest);
      words.classList.remove('on');
      words.classList.add('off');
      setTimeout(() => words.remove(), 1000);
      if (document.hidden || !scene.isConnected) clean();
    };
    words.style.setProperty('--sweep', `${Math.max(0.3, (end - start) * LONG).toFixed(2)}s`);
    show = { scene, end: leave, get spot() { return spot; } };
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  const leave = () => show?.end();

  /* ---------- 첫 화면: 유리가 걷히고 인사가 나온 뒤 한 번. 빛은 scroll 동그라미로 간다 ---------- */
  const disc = () => hero.querySelector('.guide-disc')?.getBoundingClientRect();
  const front = { active: true, hold: 0, wait: 0, done: false };
  const still = () => hero.classList.contains('met') && !page.classList.contains('opening') && !Site.boot?.now && front.active && front.hold < 0.03 && !main.inert && !document.hidden;
  /* 인사와 동그라미 사이가 넉넉하면 그 가운데, 납작한 창이면 동그라미 왼쪽. 눕힌 휴대폰처럼 동그라미가 인사 옆에 앉으면 인사 바로 아래 */
  const beside = (words, area) => {
    const to = disc();
    const top = hero.querySelector('.hello').getBoundingClientRect().bottom;
    const [wide, tall] = [words.offsetWidth, words.offsetHeight];
    const room = to.top - top - tall;
    const [x, y] = to.top < top ? [area.left + (area.width - wide) / 2, Math.min(top + 1, area.bottom - tall - 2)]
      : room > 30 ? [to.left + to.width / 2 - wide / 2, top + room * 0.56] : [to.left - wide - 22, to.top + (to.height - tall) / 2];
    Object.assign(words.style, { left: `${x - area.left}px`, top: `${y - area.top}px` });
  };
  const greet = (late = HELLO, was = null) => {
    clearTimeout(front.wait);
    if (front.done || !still()) return;
    front.wait = setTimeout(() => {
      const y = hero.querySelector('.guide-seat')?.getBoundingClientRect().top;
      if (front.done || show || !still() || !disc()?.width) return;
      if (was === null || Math.abs(y - was) > 1) { greet(0.15, y); return; }      // 동그라미가 다 내려와 앉기를 기다린다
      front.done = true;
      watch.disconnect();
      lead(hero, { seat: beside, goal: () => { const { left, top, width, height } = disc(); return [left + width / 2, top + height / 2]; } });
    }, late * 1000);
  };
  const watch = new MutationObserver(() => greet());
  watch.observe(hero, { attributes: true, attributeFilter: ['class'] });
  watch.observe(page, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('site:lift', () => setTimeout(greet));
  Site.stage.add(hero, ({ active, hold }) => {
    const was = front.active && front.hold < 0.03;
    Object.assign(front, { active, hold });
    const now = active && hold < 0.03;
    if (!now && show?.scene === hero) leave();
    if (now !== was) greet();
  });

  /* ---------- 만지는 장면: 아무것도 하지 않고 있으면 한 번 더 ---------- */
  let left = MORE;
  let here = null;                       // 다 들어와 멈춰 있는 장면
  let wait = 0;
  /* 제대로 만지고 있거나 이미 다 만든 장면인가 */
  const busy = (el) => el.dataset.told === 'yes' || el.matches('.handled, .held') || (el.id === 'scene-7' && (Site.seven?.growth?.clay ?? 0) > 0.02);
  const again = (calm = CALM) => {
    clearTimeout(wait);
    if (!here || !left) return;
    wait = setTimeout(() => {
      if (busy(here) || main.inert || document.hidden) { again(); return; }
      if (!Site.finger.first(here) || Site.finger.spot()) { again(0.3); return; }      // 첫 시범이 다 끝나기를 기다린다
      left -= 1;
      const el = here;
      lead(el, { seat: (words) => { words.style.top = `${el.querySelector('.line').offsetTop}px`; }, goal: () => Site.finger.first(el) });
      const done = new MutationObserver(() => { if (busy(el)) leave(); if (show?.scene !== el) done.disconnect(); });
      done.observe(el, { attributes: true, attributeFilter: ['class', 'data-told'] });
    }, calm * 1000);
  };
  SCENES.map((n) => document.getElementById(`scene-${n}`)).filter(Boolean).forEach((el) => {
    let hold = 0;
    Site.stage.add(el, (now) => {
      const seat = now.in === 1 && now.out === 0;
      if (seat && here !== el) { here = el; again(); }
      else if (!seat && here === el) { here = null; clearTimeout(wait); }
      else if (seat && Math.abs(now.hold - hold) > 0.01) again();                 // 스크롤하는 중이다
      hold = now.hold;
      if (!seat && show?.scene === el) leave();
    });
  });
  const touched = () => { leave(); greet(); again(); };
  ['pointerdown', 'keydown'].forEach((name) => addEventListener(name, touched, { passive: true, capture: true }));
  Site.stage.size(touched);
  document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); greet(); again(); });

  /* js/core/onward.js의 아래로 흐르는 빛도 같은 빛가루와 길을 쓴다 */
  Site.lead = { WORDS, grain, road, get spot() { return show?.spot ?? Site.onward?.spot ?? null; } };
})();
