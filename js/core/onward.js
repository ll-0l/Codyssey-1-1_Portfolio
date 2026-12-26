/* 아래로 이끄는 빛: 11번(GitHub)에서 화면이 멈춰 있으면 빛 한 알이 글자와 버튼을 비켜 화면 아래로 흘러 나간다. 끝이 아니라 아래에 더 있다는 뜻이다.
   처음 한 번은 "빛을 따라가세요"도 함께 나온다. 스크롤하거나 만지면 바로 물러나고, 다시 멈추면 또 흐른다.
   빛가루와 길은 js/core/lead.js의 것을 함께 쓰고, 글자와 자리는 css/lead.css */
(() => {
  'use strict';
  const CALM = 2.4;                      // 화면이 이만큼(초) 멈춰 있으면 흐른다
  const LONG = 3;                        // 한 번 흘러 나가는 시간(초)
  const GAPS = [0.4, 0.4, 6];            // 빛가루까지 사라진 뒤 다음 빛까지 쉬는 시간(초). 세 번 뒤에는 뜸하게
  const STAY = 3.4;                      // 빛이 나간 뒤 글자가 머무는 시간(초)
  const ROOM = 74;                       // 글자가 한 줄 들어갈 자리의 높이
  const EDGE = 70;                       // 빛가루가 번지는 너비
  const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x));
  const chance = (a, b) => a + (b - a) * Math.random();
  const desk = document.getElementById('scene-11');
  const last = document.getElementById('contact');
  const main = document.querySelector('main');
  if (!Site.lead || !desk || !last || !Site.stage) return;
  const { WORDS, grain, road } = Site.lead;

  const layer = Object.assign(document.createElement('div'), { className: 'onward' });
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);

  let show = null;                       // 지금 흐르는 빛
  let wait = 0;
  let count = 0;                         // 이번에 멈춘 뒤로 흐른 수
  let told = false;                      // 글자는 한 번만
  let spot = null;                       // 빛의 자리(창의 점). 손이 쉬고 있으면 방문자의 빛이 여기에 겹쳐 하나로 보인다
  let moved = 0;                         // 마우스가 마지막으로 움직인 때
  let later = 0;
  let quiet = null;                      // 떠 있는 글자를 거두는 일
  let rest = 0;
  /* 흘러 나간 빛이 글자를 거슬러 올라오지 않게, 화면 밖에서 잠깐 꺼 두고 처음 자리로 옮긴다 */
  const hush = (on) => document.body.classList.toggle('onward-off', on);
  const free = () => { clearTimeout(later); spot = null; hush(false); };

  /* ---------- 자리 ---------- */
  const box = (el) => { const at = document.createRange(); at.selectNodeContents(el); return at.getBoundingClientRect(); };
  /* 비켜 갈 것: 카세트와 양옆 버튼, 설명 글, "모두 보기", 목록을 못 받았을 때의 그림과 글과 "다시 시도". 12번으로 넘어가느라 카세트가 뒤집히는 중이면 글과 버튼은 보이지 않는다 */
  const blocks = () => {
    const pick = (names, read) => [...desk.querySelectorAll(names)].filter((el) => el.offsetParent && getComputedStyle(el).visibility !== 'hidden').map(read);
    return [...pick('.liner .about, .liner .meta, .notice-text', box), ...pick('.deck3d, .turn, .tape, .every, .notice-picture, .retry', (el) => el.getBoundingClientRect())]
      .filter(({ width, top, bottom }) => width && bottom > 0 && top < innerHeight);
  };
  /* 11번에 다 들어와 있고 12번이 오기 전인가. 목록을 펼쳤으면 맨 아래까지 왔을 때만 */
  const here = () => {
    if (main.inert || document.hidden || Site.stage.going) return false;
    const [top, bottom] = [Site.stage.top(desk), Site.stage.top(last)];
    if (scrollY < top - 4 || scrollY > bottom - innerHeight * 0.3) return false;
    const every = desk.querySelector('[data-view="all"] .every');
    return !every || every.getBoundingClientRect().bottom < innerHeight - 40;
  };
  const plan = (words) => {
    const [w, h] = [layer.offsetWidth, layer.offsetHeight];
    const held = blocks();
    const low = Math.max(h * 0.55, ...held.map(({ bottom }) => bottom));       // 놓인 것이 다 끝나는 높이
    const deck = Math.max(0, ...held.filter((at) => at.width > w * 0.4 || at.height > h * 0.3).map(({ bottom }) => bottom)) + 14;
    const top = deck < h * 0.72 ? Math.max(h * 0.45, deck) : h * 0.45;         // 빛이 나오는 높이. 휴대폰에서는 카세트 바로 아래
    const side = Math.min(w * 0.5, ...held.filter(({ bottom }) => bottom > top).map(({ left }) => left));      // 그 아래로 왼쪽에 빈 자리
    const [wide, tall] = [words.offsetWidth, words.offsetHeight];
    const from = [clamp(side * 0.5, 26, w * 0.3), top];
    let seat = null;
    if (h - low > ROOM) seat = [(w - wide) / 2, low + (h - low - tall) * 0.36];
    else if (side > wide + 70) seat = [(side - wide) / 2, h - 58 - tall];
    const line = seat && seat[1] + tall + 6;
    const goal = seat ? seat[0] + wide * 0.5 : side * 0.5;
    const points = seat
      ? [[from, [0, (line - top) * 0.9]], [[seat[0] + 6, line], [wide * 0.5, 0]], [[seat[0] + wide * 0.86, line + 4], [wide * 0.4, 10]], [[seat[0] + wide * 0.62, h + 44], [-wide * 0.2, 90]]]
      : [[from, [0, h * 0.2]], [[goal, h + 44], [0, h * 0.25]]];
    return { seat, points, text: seat !== null };
  };

  /* ---------- 흐르기 ---------- */
  const flow = () => {
    const words = Object.assign(document.createElement('p'), { className: 'lead-words', textContent: WORDS });
    layer.append(words);
    const { seat, points, text } = plan(words);
    const way = road(points);
    const spots = Array.from({ length: 41 }, (_, i) => way.at(i / 40));
    const [left, top] = [0, 1].map((n) => Math.floor(Math.min(...spots.map((at) => at[n]))) - EDGE);
    const right = Math.ceil(Math.max(...spots.map(([x]) => x))) + EDGE;
    const [w, h] = [right - left, layer.offsetHeight - top];
    const sheet = Object.assign(document.createElement('canvas'), { className: 'lead-light' });
    const sharp = Math.min(devicePixelRatio || 1, 1.25);
    Object.assign(sheet, { width: Math.round(w * sharp), height: Math.round(h * sharp) });
    Object.assign(sheet.style, { left: `${left}px`, top: `${top}px`, width: `${w}px`, height: `${h}px` });
    layer.append(sheet);
    const pen = sheet.getContext('2d');
    pen.setTransform(sharp, 0, 0, sharp, -left * sharp, -top * sharp);
    const speak = text && !told;
    const [start, end] = text ? [way.when(1), way.when(2)] : [2, 2];
    if (speak) {
      Object.assign(words.style, { left: `${seat[0]}px`, top: `${seat[1]}px` });
      words.style.setProperty('--sweep', `${Math.max(0.5, (end - start) * LONG).toFixed(2)}s`);
      quiet = () => { quiet = null; clearTimeout(rest); words.classList.remove('on'); words.classList.add('off'); setTimeout(() => words.remove(), 1000); };
    } else words.remove();

    const r = Site.finger.wide() * 0.62;
    let dust = [];
    const was = spot ? null : Site.magic?.spot?.();      // 떠다니던 방문자의 빛은 여기서부터 미끄러져 와 하나가 된다
    let at = null;
    let t = 0;
    let gone = 0;
    let out = false;                     // 다 흘러 나갔다
    let before = performance.now();
    let frame = 0;
    const tick = (now) => {
      const dt = clamp((now - before) / 1000, 0.004, 0.1);
      before = now;
      t += dt;
      if (show?.end !== leave) gone += dt;
      const dim = clamp(1 - gone / 0.4);
      const u = clamp(t / LONG);
      if (u === 1 && !out && !gone) { out = true; exit(); }
      if (u < 1 && !gone) {
        const [x, y] = way.at(u * 0.65 + u * u * 0.35);                         // 아래로 갈수록 조금 빨라진다
        const speed = at ? Math.hypot(x - at[0], y - at[1]) / dt : 0;
        for (let more = dt * (14 + Math.min(40, speed * 0.1)); Math.random() < more; more -= 1) dust.push(grain(x + chance(-5, 5), y + chance(-5, 5), [chance(-12, 12), chance(4, 34)], chance(0.8, 2)));
        at = [x, y];
        const join = clamp(t / 0.8);
        spot = was ? at.map((v, n) => was[n] + (v - was[n]) * join * join * (3 - 2 * join)) : at;
        if (speak && u > start) { told = true; words.classList.add('on'); }
      }
      dust = dust.filter((one) => { one.age += dt; one.x += one.go[0] * dt; one.y += one.go[1] * dt; return one.age < one.long; });
      pen.clearRect(left, top, w, h);
      pen.globalCompositeOperation = 'lighter';
      dust.forEach(({ x, y, r: size, age, long, look }) => {
        pen.globalAlpha = Math.sin(Math.PI * clamp(age / long) ** 0.6) * 0.8 * dim;
        pen.drawImage(look, x - size, y - size, size * 2, size * 2);
      });
      const lit = clamp(t / 0.5) * dim;
      if (at && u < 1 && lit > 0) Site.finger.drop(pen, ...at, r, t, lit * 0.6);
      if (gone < 0.4 && (u < 1 || dust.length)) { frame = requestAnimationFrame(tick); return; }
      frame = 0;
      sheet.remove();
      if (show?.end === leave) finish();
    };
    /* 빛가루까지 다 사라졌다. 잠시 뒤 다시 흐른다 */
    const finish = () => {
      show = null;
      again(GAPS[Math.min(count, GAPS.length) - 1]);
    };
    const leave = () => {
      if (show?.end !== leave) return;
      show = null;
      if (document.hidden) { cancelAnimationFrame(frame); sheet.remove(); }
    };
    const exit = () => {
      if (speak) rest = setTimeout(() => quiet?.(), STAY * 1000);      // 글자는 다음 빛이 올 때까지 조금 더 머문다
      if (performance.now() - moved < 3000) { spot = null; return; }
      hush(true);
      later = setTimeout(() => { spot = way.at(0); if (count >= GAPS.length) later = setTimeout(free, 700); }, 320);
    };
    clearTimeout(later);
    hush(false);
    count += 1;
    show = { end: leave };
    frame = requestAnimationFrame(tick);
  };
  const again = (calm = CALM) => {
    clearTimeout(wait);
    wait = 0;
    if (!near) return;
    wait = setTimeout(() => {
      if (show || Site.calm.matches) return;
      if (here()) flow(); else again();
    }, calm * 1000);
  };

  /* ---------- 때 ---------- */
  let near = false;                      // 11번이 화면에 있나
  const touched = () => { count = 0; show?.end(); quiet?.(); free(); again(); };
  new IntersectionObserver(([{ isIntersecting }]) => { near = isIntersecting; touched(); }).observe(desk);
  addEventListener('scroll', () => { if (near) touched(); }, { passive: true });
  ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach((name) => addEventListener(name, () => { if (near) touched(); }, { passive: true, capture: true }));
  addEventListener('pointermove', ({ pointerType }) => { if (pointerType !== 'mouse') return; moved = performance.now(); if (near) hush(false); }, { passive: true });
  Site.stage.size(touched);
  document.addEventListener('visibilitychange', touched);

  Site.onward = { get spot() { return spot; } };
})();
