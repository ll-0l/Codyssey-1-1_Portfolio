/* 만지는 장면(2~8번)에서 할 동작을 짧게 알려 준다. 그 물건 곁에 옅게 빛나는 글자가 먼저 떠오르고, 이어서 빛 한 알이 만지는 길을 시범으로 보인다(때는 js/core/finger.js).
   장면마다 하는 일이 달라 글자도 장면마다 다르다. 처음 만지는 2번에서는 빛이 한 번 둥글게 번져 나와 어디를 볼지 알린다.
   들어오면 나와서 만질 때까지 떠 있다. 만진 것은 물건이 실제로 반응한 것만 친다. 마우스가 지나가거나, 빈 곳을 누르거나, 스크롤한 것은 아니다.
   살짝 스친 것으로는 물러나지 않는다. 나머지가 저절로 완성되기 시작할 만큼 나아간 때부터 서서히 옅어지고, 끝내지 않고 멈추면 다시 나온다. 장면이 다 만들어지거나 저절로 만들어지기 시작하면 더 나오지 않는다.
   글자의 색과 빛은 css/lead.css가 장면에 맞춘다 */
(() => {
  'use strict';
  /* 글자와 자리. 자리는 빛이 지나는 물건의 상자(Site.finger.box) 안의 비율로, 글자의 가운데가 놓일 곳. tall은 세로로 긴 화면, wide는 가로로 넓은 화면 */
  const ASK = {
    2: { words: '흙을 문질러 보세요', tall: [0.41, 0], wide: [0.34, 0.16] },
    3: { words: '컵을 저어 보세요', tall: [0.29, -0.79], wide: [-0.48, -0.31] },   // 재료가 날아다니는 자리의 바깥 하늘
    4: { words: '컵을 문질러 보세요', tall: [0.25, -0.12], wide: [0.17, -0.1] },
    5: { words: '손잡이를 잡고 아래로 당겨 보세요', tallWords: '손잡이를\n잡고 아래로\n당겨 보세요', tall: [0.85, 1.28], wide: [0.89, 1.04], flat: [0.95, 1.04] },   // 기다리는 아이의 손 그림자 오른쪽
    6: { words: '키보드를 눌러 보세요', tall: [1.57, -1.02], wide: [0.5, -0.2] },   // 휴대폰은 컴퓨터 위쪽 하늘
    7: { words: '물레를 돌려 보세요', tall: [0.33, -1.2], wide: [0.336, -1.05] },
    8: { words: '전선을 눌러 보세요', tall: [0.5, 0], wide: [0.5, 0] }
  };
  const EDGE = { side: 14, top: 72, bottom: 72 };   // 화면 가장자리, 머리글, 아래 버튼에서 떨어질 거리(px)
  const upright = matchMedia('(max-aspect-ratio: 4/5)');      // 세로 그림을 쓰는 때(css/stage.css)
  const low = matchMedia('(max-height: 500px)');              // 눕힌 휴대폰. 그림에 견주어 글자가 커서 자리를 따로 둔다
  const FIRST = 'scene-2';               // 빛이 번져 나오는 곳
  const PUFF = 26;                       // 처음에 번져 나오는 빛가루의 수
  const AWAY = 0.3;                      // 머무는 길이의 이만큼 스크롤하면 스크롤이 대신 만들기 시작한다
  const { ENOUGH } = Site.finger;        // 만져서 이만큼 나아가면 옅어진다. 나머지가 저절로 완성되기 시작하는 때와 같다
  const READ = 2;                        // 나온 뒤 적어도 이만큼은 떠 있다(초)
  const REST = 3;                        // 만지다 멈춘 뒤 다시 나올 때까지(초)
  const SOON = 0.6;                      // 저절로 만들어지기 이만큼 전에 비킨다(초)
  const SETTLE = 500;                    // 창 크기가 바뀐 뒤 물건이 새 자리에 앉을 때까지 기다렸다가 문구를 놓는다(ms)
  const TRY = 8;                         // 저절로 만들어지기 시작하고도 이만큼 지나도록 끝나지 않으면 다시 알려 준다(초)
  const KEYS = '#six-keys button';       // 6번은 한 번 누르면 곧 끝나므로 누른 때를 만진 때로 친다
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
  let show = null;                       // 지금 보이는 안내: { el, words }
  let here = null;                       // 다 들어와 멈춰 있는 장면
  let wait = 0;
  let fresh = true;                      // 2번의 빛이 아직 번져 나오지 않았나
  let ready = 0;                         // 창 크기가 바뀐 뒤 물건이 새 자리에 앉을 때(ms)
  let known = false;                     // 물건의 자리를 아나. 이 장면이 때를 세기 시작하면 안다
  let touched = false;                   // 이 장면에서 만진 적이 있나
  let quiet = 0;                         // 만지지 않은 때(초)
  let grown = 0;                         // 방문자가 만들어 놓은 만큼
  let last = 0;
  /* 방문자가 만져서 장면이 얼마나 나아갔나(0~1). 시범이 잠깐 움직여 보인 것은 넣지 않는다 */
  const far = (el) => {
    const n = Number(el.dataset.scene);
    if (n === 5) return Site.strap?.far?.() ?? 0;
    if (n === 6) return Site.six?.far?.() ?? 0;
    if (n === 7) { const { clay = 0, whole = 0 } = Site.seven?.growth ?? {}; return (clay + whole) / 2; }
    if (n === 8) return Math.max(0, (Number(el.dataset.count) || 1) - 1) / 3;       // 넷 가운데 하나는 처음부터 꽂혀 있다
    return Site.touch?.far?.(el) ?? 0;
  };
  const feel = () => { touched = true; quiet = 0; };
  const start = () => { known = touched = false; quiet = 0; grown = here ? far(here) : 0; last = performance.now(); };
  const leave = () => {
    if (!show) return;
    const { el, words } = show;
    show = null;
    words.classList.replace('on', 'off');
    setTimeout(() => { words.remove(); if (show?.el !== el) el.classList.remove('leading'); }, 900);
  };
  /* 물건 곁에 놓되 화면 밖이나 버튼 밑으로는 나가지 않게 한다 */
  const seat = (words, stage, [x, y]) => {
    const [area, thing] = [stage.getBoundingClientRect(), Site.finger.box()];
    const [w, h] = [words.offsetWidth, words.offsetHeight];
    const left = clamp(thing.left - area.left + x * thing.width - w / 2, EDGE.side, area.width - EDGE.side - w);
    const top = clamp(thing.top - area.top + y * thing.height - h / 2, EDGE.top, area.height - EDGE.bottom - h);
    Object.entries({ left, top }).forEach(([name, value]) => { words.style[name] = `${Math.round(value)}px`; });
  };
  /* 저절로 만들어지기까지 남은 때(초). 지났으면 음수 */
  const left = () => Site.finger.ALONE - Site.finger.clock().idle;
  const counted = () => Boolean(here.contains(Site.finger.clock()?.pad ?? null));
  /* 지금 떠 있어야 하나 */
  const due = () => {
    if (here.dataset.told === 'yes' || main.inert || document.hidden || hold > AWAY) return false;
    if (touched && quiet < REST) return false;
    return left() > SOON || left() < -TRY;
  };
  const look = () => {
    clearTimeout(wait);
    if (!here) return;
    wait = setTimeout(look, 120);
    const now = performance.now();
    if (!document.hidden) quiet += Math.min(0.5, (now - last) / 1000);
    last = now;
    const more = far(here);
    if (more > grown + 0.002 && known && left() > SOON) { quiet = 0; touched ||= more >= ENOUGH; }      // 저절로 만들어지는 것은 만진 것이 아니다
    grown = more;
    const spot = Site.finger.spot();
    if (!known && now > ready && counted()) { known = true; quiet = 0; }      // 그림이 늦게 와 기다린 때는 세지 않는다
    if (!known) return;
    if (here.id === FIRST && fresh && spot && show) { fresh = false; puff(here.querySelector('.stage'), spot); }
    if (!due()) { if (here.dataset.told === 'yes' || main.inert || !show || now - show.at > READ * 1000) leave(); return; }
    if (show) return;
    const ask = ASK[here.dataset.scene];
    const at = upright.matches ? 'tall' : 'wide';
    const stage = here.querySelector('.stage');
    const words = Object.assign(document.createElement('p'), { className: 'lead-words' });
    const text = Object.assign(document.createElement('span'), { textContent: ask[`${at}Words`] ?? ask.words });
    text.dataset.words = text.textContent;             // 글자 위를 지나가는 빛이 같은 글자를 한 번 더 그린다
    words.append(text);
    words.setAttribute('aria-hidden', 'true');
    stage.append(words);
    seat(words, stage, low.matches && !upright.matches && ask.flat || ask[at]);
    words.getBoundingClientRect();
    words.classList.add('on');
    here.classList.add('leading');      // 저절로 다 만들어지면 이 글자가 곧바로 비킨다(css/lead.css)
    show = { el: here, words, at: now };
  };
  let hold = 0;
  Object.keys(ASK).map((n) => document.getElementById(`scene-${n}`)).filter(Boolean).forEach((el) => {
    Site.stage.add(el, (now) => {
      const seat = now.in === 1 && now.out === 0;
      if (seat) hold = now.hold;
      if (seat && here !== el) { here = el; start(); look(); }
      else if (!seat && here === el) { here = null; clearTimeout(wait); }
      if (show?.el === el && !seat) leave();
    });
  });
  ['pointerdown', 'click'].forEach((name) => addEventListener(name, ({ target }) => { if (here?.contains(target) && target.closest?.(KEYS)) feel(); }, { passive: true, capture: true }));
  Site.stage.size(() => { leave(); known = false; ready = performance.now() + SETTLE; });
  document.addEventListener('site:restart', () => { leave(); fresh = true; start(); });
})();
