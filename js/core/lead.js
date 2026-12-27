/* 길을 알려 주는 "빛을 따라가세요": 처음 만지는 2번에서 빛 한 알이 만지는 길을 시범으로 보이기 시작하면(js/core/finger.js) 문장이 나올 자리에 옅게 떠오른다.
   한 번 따라 해 보면 아는 것이라 3~8번에서는 빛만 시범을 보인다. 시범이 두 번 지나도 만지지 않으면 그때 한 번만 더 나온다(다녀가는 동안 한 번).
   1번으로 돌아가 새로 시작하면('site:restart') 처음부터 다시 센다.
   그때 빛이 한 번 둥글게 번져 나와 어디를 볼지 알린다. 만지기 시작하거나 스크롤로 넘어가면 물러나고, 다 만지면 그 자리에 문장이 나온다.
   글자의 색과 질감은 css/lead.css가 장면의 빛에 맞춘다 */
(() => {
  'use strict';
  const WORDS = '빛을 따라가세요';
  const SCENES = [2, 3, 4, 5, 6, 7, 8];
  const FIRST = 'scene-2';               // 글자가 나오는 곳
  const MORE = 2;                        // 시범이 이만큼 지나도 만지지 않으면 한 번 더
  const PUFF = 26;                       // 처음에 번져 나오는 빛가루의 수
  const AWAY = 0.2;                      // 머무는 길이의 이만큼 스크롤했으면 만지지 않고 넘어가려는 것이다
  const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x));
  const chance = (a, b) => a + (b - a) * Math.random();
  const main = document.querySelector('main');
  if (Site.calm.matches || !main || !Site.stage || !Site.finger) return;

  /* 빛가루: 방문자의 빛이 흘리는 것(js/magic/shaders.js의 dust)과 같은 모양 셋과 색 셋. 한 번만 그려 두고 크기를 바꿔 찍는다 */
  const TINTS = [[255, 209, 122], [255, 153, 158], [184, 153, 255]];
  const draws = {
    dot: (pen, color) => { const light = pen.createRadialGradient(32, 32, 0, 32, 32, 32); [[0, 1], [0.2, 0.55], [0.5, 0.13], [1, 0]].forEach(([at, a]) => light.addColorStop(at, color(a))); pen.fillStyle = light; pen.fillRect(0, 0, 64, 64); },
    ring: (pen, color) => [[9, 0.12], [5, 0.25], [2, 0.6]].forEach(([wide, a]) => { pen.lineWidth = wide; pen.strokeStyle = color(a); pen.beginPath(); pen.arc(32, 32, 20, 0, Math.PI * 2); pen.stroke(); }),
    star: (pen, color) => { draws.dot(pen, (a) => color(a * 0.6)); [[30, 1.6], [1.6, 30]].forEach(([x, y]) => { pen.fillStyle = color(0.8); pen.beginPath(); pen.ellipse(32, 32, x, y, 0, 0, Math.PI * 2); pen.fill(); }); }
  };
  const looks = Object.fromEntries(Object.entries(draws).map(([name, draw]) => [name, TINTS.map((tint) => {
    const one = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
    draw(one.getContext('2d'), (a) => `rgba(${tint}, ${a})`);
    return one;
  })]));
  const grain = () => {
    const [kind, tint] = [Math.random(), Math.random()];
    const [name, small, big] = kind > 0.8 ? ['ring', 6, 15] : kind > 0.68 ? ['star', 5, 9] : ['dot', 3, 7];
    const [turn, far] = [chance(0, Math.PI * 2), chance(0.25, 1)];
    return { turn, far, age: 0, long: chance(1.1, 2.1), r: chance(small, big), look: looks[name][tint < 0.55 ? 0 : tint < 0.8 ? 1 : 2] };
  };
  /* 시범이 시작한 자리에서 빛가루가 둥글게 번져 나왔다가 사라진다 */
  const puff = (stage, [px, py]) => {
    const area = stage.getBoundingClientRect();
    const size = Math.round(Math.min(area.width, area.height) * 0.9);
    const sheet = Object.assign(document.createElement('canvas'), { className: 'lead-light', width: size, height: size });
    sheet.setAttribute('aria-hidden', 'true');
    Object.entries({ left: px - area.left - size / 2, top: py - area.top - size / 2, width: size, height: size }).forEach(([name, value]) => { sheet.style[name] = `${value}px`; });
    stage.append(sheet);
    const pen = sheet.getContext('2d');
    let dust = Array.from({ length: PUFF }, grain);
    let last = performance.now();
    const tick = (now) => {
      const dt = clamp((now - last) / 1000, 0.004, 0.1);
      last = now;
      dust = dust.filter((one) => { one.age += dt; return one.age < one.long; });
      if (!dust.length || !show) { sheet.remove(); return; }
      pen.globalAlpha = 1;
      pen.clearRect(0, 0, size, size);
      pen.globalCompositeOperation = 'lighter';
      dust.forEach(({ turn, far, age, long, r, look }) => {
        const go = size * 0.42 * far * (1 - Math.exp(-age * 1.7));
        pen.globalAlpha = Math.sin(Math.PI * clamp(age / long) ** 0.6) * 0.8;
        pen.drawImage(look, size / 2 + Math.cos(turn) * go - r, size / 2 + Math.sin(turn) * go - r, r * 2, r * 2);
      });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  /* ---------- 때 ---------- */
  let show = null;                       // 지금 보이는 안내: { el, words, kind }
  let here = null;                       // 다 들어와 멈춰 있는 장면
  let wait = 0;
  let left = { first: true, more: true };   // 아직 남은 안내
  let shown = 0;                         // 만지지 않은 채 지나간 시범의 수
  let trial = false;                     // 지금 시범을 보이는 중인가
  /* 제대로 만지고 있거나 이미 다 만든 장면인가 */
  const busy = (el) => el.dataset.told === 'yes' || el.matches('.handled, .held') || (el.id === 'scene-7' && (Site.seven?.growth?.clay ?? 0) > 0.02);
  /* unread: 읽을 새 없이 거두었으면(창 크기가 바뀌거나 메뉴가 열림) 다음 시범 때 다시 나온다 */
  const leave = (unread = false) => {
    if (!show) return;
    const { words, kind } = show;
    show = null;
    if (unread) left[kind] = true;
    words.classList.replace('on', 'off');
    setTimeout(() => words.remove(), 900);
  };
  const look = () => {
    clearTimeout(wait);
    if (!here) return;
    wait = setTimeout(look, 120);
    const spot = Site.finger.spot();
    const starts = Boolean(spot) && !trial;
    if (trial && !spot) shown += 1;
    trial = Boolean(spot);
    if (show) { if (busy(here) || main.inert) leave(main.inert); return; }
    if (!starts || busy(here) || main.inert || document.hidden || hold > AWAY) return;      // 시범이 시작하기를 기다린다
    const kind = here.id === FIRST && left.first ? 'first' : here.id !== FIRST && left.more && shown >= MORE ? 'more' : null;
    if (!kind) return;
    left[kind] = false;
    const stage = here.querySelector('.stage');
    const words = Object.assign(document.createElement('p'), { className: 'lead-words' });
    words.append(Object.assign(document.createElement('span'), { textContent: WORDS }));
    words.setAttribute('aria-hidden', 'true');
    words.style.top = `${here.querySelector('.line').offsetTop}px`;
    stage.append(words);
    words.getBoundingClientRect();
    words.classList.add('on');
    show = { el: here, words, kind };
    puff(stage, spot);
  };
  let hold = 0;
  SCENES.map((n) => document.getElementById(`scene-${n}`)).filter(Boolean).forEach((el) => {
    Site.stage.add(el, (now) => {
      const seat = now.in === 1 && now.out === 0;
      if (seat) hold = now.hold;
      if (seat && here !== el) { here = el; shown = 0; trial = false; look(); }
      else if (!seat && here === el) { here = null; clearTimeout(wait); }
      if (show?.el === el && (!seat || hold > AWAY)) leave();
    });
  });
  ['pointerdown', 'keydown'].forEach((name) => addEventListener(name, () => { shown = 0; leave(); }, { passive: true, capture: true }));
  Site.stage.size(() => leave(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) leave(true); });
  document.addEventListener('site:restart', () => { leave(); left = { first: true, more: true }; shown = 0; });
})();
