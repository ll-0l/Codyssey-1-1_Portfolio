/* 길을 알려 주는 빛: 마우스에서 빛이 쫙 뻗어 나와 "빛을 따라가세요"를 스치며 만질 곳으로 간다. 첫 화면에서 한 번 보이고,
   그 뒤 만지는 장면에서 방문자가 아무것도 하지 않고 있으면 한 번 더 보인다. 만지기 시작하면 바로 물러난다.
   빛의 모양은 js/core/finger.js, 글자와 자리는 css/lead.css. 마우스가 없으면 마법의 빛(js/magic)이 떠 있던 자리에서 나온다 */
(() => {
  'use strict';
  const WORDS = '빛을 따라가세요';
  const MORE = 1;                        // 첫 화면 뒤에 몇 번 더 보이나
  const SCENES = [2, 3, 4, 6, 7, 8];     // 한 번 더 보일 수 있는 장면. 5번은 아이 손의 그림자가 알려 준다
  const CALM = 3.6;                      // 장면에 들어와 이만큼(초) 만지지 않고, 첫 시범도 끝났으면 보인다. 빛이 닿을 즈음 다음 시범이 시작된다
  const LONG = 1.9;                      // 빛이 날아가는 시간(초)
  const STAY = 2.9;                      // 빛이 닿은 뒤 글자가 머무는 시간(초)
  const RAYS = 22;                       // 뻗어 나오는 빛줄기의 수
  const TAIL = 0.95;                     // 지나간 길이 남는 시간(초). finger.js와 같다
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

  /* 장면 위에 글자와 빛을 띄운다. slot: 글자가 앉을 자리(장면의 문장이 나올 곳), goal(): 빛이 갈 곳(창의 점), landed: 빛이 닿으면 */
  const lead = (scene, { slot, goal, landed }) => {
    const stage = scene.querySelector('.stage');
    const words = Object.assign(document.createElement('p'), { className: 'lead-words', textContent: WORDS });
    const sheet = Object.assign(document.createElement('canvas'), { className: 'lead-light' });
    [words, sheet].forEach((el) => { el.setAttribute('aria-hidden', 'true'); stage.append(el); });
    words.classList.toggle('middle', scene === hero);
    if (scene !== hero) words.style.top = `${slot.offsetTop}px`;
    const pen = sheet.getContext('2d');
    const area = stage.getBoundingClientRect();
    const [w, h] = [stage.offsetWidth, stage.offsetHeight];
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
    const reach = Math.min(w, h) * 0.5;
    const r = Site.finger.wide();
    const rays = Array.from({ length: RAYS }, (_, i) => ({ turn: (i + chance(-0.3, 0.3)) / RAYS * Math.PI * 2, far: reach * chance(0.45, 1), long: chance(0.7, 1.15), size: chance(5, 11) }));
    let sparks = [];
    let trail = [];
    let t = 0;
    let last = 0;
    let frame = 0;
    let there = false;                   // 빛이 닿았다
    let gone = 0;                        // 물러나기 시작한 뒤 지난 때
    let spot = null;
    let rest = 0;

    const land = () => { if (there) return; there = true; spot = null; rest = setTimeout(leave, STAY * 1000); landed?.(); };
    const clean = () => { cancelAnimationFrame(frame); clearTimeout(rest); sheet.remove(); };
    /* 뻗어 나오는 빛줄기. 처음에 빠르고 갈수록 느려진다 */
    const burst = (dim) => {
      rays.forEach(({ turn, far, long, size }) => {
        const k = t / long;
        if (k >= 1) return;
        const [head, tail] = [1 - (1 - k) ** 3, 1 - (1 - Math.max(0, k - 0.2)) ** 3];
        for (let i = 0; i <= 18; i++) {
          const d = far * (tail + (head - tail) * i / 18) + r;
          Site.finger.spark(pen, from[0] + Math.cos(turn) * d, from[1] + Math.sin(turn) * d, size * (0.25 + 0.75 * i / 18), (1 - k) ** 1.2 * (0.2 + 0.8 * i / 18) * dim);
        }
      });
    };
    /* 번져 나가는 ㅇ. 떠난 자리에서는 크게, 닿은 자리에서는 작게 */
    const ripple = ([x, y], age, wide, dim) => {
      const k = age / 1.1;
      if (k <= 0 || k >= 1) return;
      const far = r + wide * (1 - (1 - k) ** 3);
      Site.finger.glow(pen, x, y, far * 1.5, (1 - k) ** 2 * 0.75 * dim);
      [[9, 0.28], [2.5, 0.95]].forEach(([line, a]) => {
        pen.globalAlpha = (1 - k) ** 1.5 * a * dim;
        pen.lineWidth = line * (1 - k * 0.6);
        pen.strokeStyle = 'rgb(255, 214, 140)';
        pen.beginPath();
        pen.arc(x, y, far, 0, Math.PI * 2);
        pen.stroke();
      });
    };
    const tick = (now) => {
      const dt = Math.min(0.1, Math.max(0.004, (now - last) / 1000 || 0.016));
      last = now;
      t += dt;
      if (show?.end !== leave) gone += dt;
      const dim = clamp(1 - gone / 0.3);
      const u = ease(t / LONG) * 0.35 + clamp(t / LONG) * 0.65;       // 나올 때 힘 있게, 닿을 때 살짝 느리게
      trail.forEach((one) => { one[2] += dt; });
      trail = trail.filter((one) => one[2] < TAIL);
      if (!there && !gone) {
        const [px, y] = way.at(u);
        const x = clamp(px, 14, w - 14);
        trail.push([x, y, 0]);
        spot = [x + area.left, y + area.top];
        if (Math.random() < dt * 34) sparks.push({ x: x + chance(-8, 8), y: y + chance(-8, 8), go: [chance(-22, 22), chance(-30, 14)], r: chance(1.8, 5.5), age: 0, long: chance(0.6, 1.5) });
        if (u > start) words.classList.add('on');
        if (t >= LONG) land();
      }
      sparks = sparks.filter((one) => { one.age += dt; one.x += one.go[0] * dt; one.y += one.go[1] * dt; return one.age < one.long; });
      pen.clearRect(0, 0, w, h);
      pen.globalCompositeOperation = 'lighter';
      burst(dim);
      ripple(from, t, reach * 0.6, dim);
      if (there) ripple(way.at(1), t - LONG, reach * 0.26, dim);
      Site.finger.streak(pen, trail, r);
      sparks.forEach((one) => Site.finger.spark(pen, one.x, one.y, one.r, Math.sin(Math.PI * clamp(one.age / one.long)) * dim));
      if (trail.length && !there && !gone) Site.finger.drop(pen, trail.at(-1)[0], trail.at(-1)[1], r * 1.15, t, clamp(t / 0.12));
      frame = trail.length || sparks.length || t < LONG + 1.2 && gone < 0.3 ? requestAnimationFrame(tick) : 0;
      if (!frame) sheet.remove();
    };
    const leave = () => {
      if (show?.end !== leave) return;
      show = null;
      clearTimeout(rest);
      if (!there) landed?.();
      words.classList.remove('on');
      words.classList.add('off');
      setTimeout(() => words.remove(), 700);
      if (document.hidden || !scene.isConnected) clean();
    };
    words.style.setProperty('--sweep', `${Math.max(0.3, (end - start) * LONG).toFixed(2)}s`);
    show = { scene, end: leave, get spot() { return spot; } };
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  const leave = () => show?.end();

  /* ---------- 첫 화면: 로딩과 여는 장면이 끝나면 한 번. 빛이 닿은 자리에서 click 동그라미가 나온다(guide.js가 leading이 빠지기를 기다린다) ---------- */
  const state = { hero: { active: true, hold: 0 } };
  let waiting = 0;
  hero.classList.add('leading');
  const free = () => hero.classList.remove('leading');
  const skip = () => { clearTimeout(waiting); watch.disconnect(); if (show?.scene !== hero) free(); };
  const ready = () => hero.classList.contains('ready') && !page.classList.contains('opening') && !Site.boot?.now;
  const greet = () => {
    if (hero.classList.contains('met') || state.hero.hold > 0.03 || !state.hero.active) { skip(); return; }
    if (!ready() || waiting) return;
    waiting = setTimeout(() => {
      watch.disconnect();
      if (hero.classList.contains('met') || state.hero.hold > 0.03) { free(); return; }
      const area = hero.querySelector('.stage').getBoundingClientRect();
      lead(hero, { slot: hero.querySelector('.hello'), goal: () => [area.left + area.width / 2, area.top + area.height / 2], landed: free });
    }, 300);
  };
  const watch = new MutationObserver(greet);
  [hero, page].forEach((el) => watch.observe(el, { attributes: true, attributeFilter: ['class'] }));
  document.addEventListener('site:lift', () => setTimeout(greet));
  Site.stage.add(hero, (now) => {
    state.hero = now;
    if (show?.scene === hero && (now.hold > 0.03 || !now.active)) leave();
    else if (!show) greet();
  });

  /* ---------- 만지는 장면: 아무것도 하지 않고 있으면 한 번 더 ---------- */
  let left = MORE;
  let here = null;                       // 다 들어와 멈춰 있는 장면
  let wait = 0;
  /* 제대로 만지고 있거나 이미 다 만든 장면인가 */
  const busy = (el) => el.dataset.told === 'yes' || el.classList.contains('handled') || (el.id === 'scene-7' && (Site.seven?.growth?.clay ?? 0) > 0.02);
  const again = (calm = CALM) => {
    clearTimeout(wait);
    if (!here || !left) return;
    wait = setTimeout(() => {
      if (busy(here) || main.inert || document.hidden) { again(); return; }
      if (!Site.finger.first(here) || Site.finger.spot()) { again(0.3); return; }      // 첫 시범이 다 끝나기를 기다린다
      left -= 1;
      const el = here;
      lead(el, { slot: el.querySelector('.line'), goal: () => Site.finger.first(el) });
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
  const touched = () => { leave(); again(); };
  ['pointerdown', 'keydown'].forEach((name) => addEventListener(name, touched, { passive: true, capture: true }));
  Site.stage.size(() => { leave(); again(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); again(); });

  Site.lead = { get spot() { return show?.spot ?? null; } };
})();
