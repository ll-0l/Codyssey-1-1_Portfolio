/* 아래로 이어진다는 표시: 화면 맨 아래 가운데에 아주 옅게 세로로 놓인 점 세 개와 "Scroll or Click"(손가락으로 쓰는 기기는 Tap).
   점이 위에서 아래로 세 번 흐르면 사라지고, 방문자가 아무것도 하지 않고 멈춰 있으면 다시 나타난다. 스크롤하거나 만지면 바로 물러난다.
   나오는 때는 눌러서도 넘어갈 수 있는 때와 같다(js/core/tap.js의 Site.tap): 2~8번은 만지기가 끝나 문장이 나온 뒤, 9번은 역량 글이 나온 뒤, 10번은 마지막 작품, 11번은 다 들어온 뒤.
   색과 자리는 css/lead.css가 장면마다 정한다 */
(() => {
  'use strict';
  const STILL = 0.9;                     // 화면이 이만큼(초) 멈춰 있으면 나타난다
  const FLOW = 5.4;                      // 점이 세 번 흐르는 시간(초). css/lead.css의 1.8초 × 3
  const REST = 4;                        // 사라진 뒤 이만큼 아무것도 하지 않으면 다시 나타난다(초)
  const LEAVE = 0.9;                     // 옅어지는 시간(초). css/lead.css와 맞춘다
  /* 표시 가까이 내려올 수 있는 글과 물건. 글은 줄의 상자가 아니라 글자만큼만 잰다 */
  const TEXTS = { 5: '.line > *', 8: '.stage p', 9: '#nine-skill p', 10: '.reel-line', 11: '.about, .meta, .notice-text' };
  const THINGS = { 11: '.deck3d, .turn, .every, .retry, .tape' };
  /* 가운데나 제자리가 막혔을 때 앉는 빈 곳. 9번은 눕힌 휴대폰에서만 */
  const ASIDE = { 9: '72%', 11: '13%' };
  const SHADE = 150;                     // 눕힌 휴대폰의 9번은 글의 왼쪽 이만큼(px)에 그림자로 비친 "Ryeong's Skills"가 있다
  const page = document.documentElement;
  const main = document.querySelector('main');
  if (!main || !Site.stage) return;
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  const flat = matchMedia('(max-height: 480px) and (min-aspect-ratio: 5/4)');

  const mark = Object.assign(document.createElement('p'), { className: 'onward' });
  const words = document.createElement('span');
  const dots = document.createElement('i');
  dots.append(...[0, 1, 2].map(() => document.createElement('b')));
  mark.append(dots, words);
  mark.setAttribute('aria-hidden', 'true');
  document.body.append(mark);
  const name = () => { words.textContent = `Scroll or ${mouse.matches ? 'Click' : 'Tap'}`; };
  mouse.addEventListener('change', name);
  name();

  let wait = 0;
  let clear = 0;
  let shown = false;
  let told = false;                      // 이번에 멈춘 뒤로 한 번 보였다
  const free = () => !main.inert && !document.hidden && !Site.stage.going && !page.classList.contains('riding') && !Site.pause.early;
  const hide = () => {
    if (!shown) return;
    shown = false;
    mark.classList.remove('on');
    clearTimeout(clear);
    clear = setTimeout(() => mark.classList.remove('flow'), LEAVE * 1000);
  };
  const rects = (scene) => {
    const all = (names) => (names ? [...document.querySelectorAll(`[data-scene="${scene}"] :is(${names})`)].filter((el) => getComputedStyle(el).visibility !== 'hidden') : []);
    const beside = scene === '9' && flat.matches ? SHADE : 0;
    const text = (el) => {
      const at = document.createRange();
      at.selectNodeContents(el);
      const { left, right, top, bottom, width, height } = at.getBoundingClientRect();
      return { left: left - beside, right, top, bottom, width, height };
    };
    return [...all(TEXTS[scene]).map(text), ...all(THINGS[scene]).map((el) => el.getBoundingClientRect())].filter(({ width, height }) => width && height);
  };
  const crowded = (scene) => {
    const [box, line] = [dots, words].map((el) => el.getBoundingClientRect());
    return rects(scene).some(({ left, right, top, bottom }) => left < line.right + 8 && right > line.left - 8 && bottom > box.top + 3 && top < line.bottom - 2);
  };
  /* 10번은 맨 아래에 거르기 버튼이 있어 그 바로 위에 앉는다 */
  const seat = (scene) => {
    const pills = scene === '10' && document.querySelector('.reel-filter')?.getBoundingClientRect();
    const put = (name, value) => (pills ? mark.style.setProperty(name, `${value()}px`) : mark.style.removeProperty(name));
    put('--low', () => innerHeight - pills.top);
    put('--mid', () => pills.left + pills.width / 2);
    /* 글이나 버튼에 닿으면 작게 줄여 비켜 앉고, 그래도 닿으면 나오지 않는다. 납작한 화면의 11번은 카세트가 가운데 아래까지 차서 왼쪽 빈 곳에, 9번은 그림자가 왼쪽으로 기울면 오른쪽 빈 곳에 앉는다 */
    const side = scene === '9' && !flat.matches ? null : ASIDE[scene];
    const seats = [[false], [true], ...(side ? [[false, side], [true, side]] : [])];
    return seats.some(([tight, mid]) => {
      mark.classList.toggle('tight', tight);
      if (mid) mark.style.setProperty('--mid', mid);
      return !crowded(scene);
    });
  };
  const show = (scene) => {
    clearTimeout(clear);
    mark.dataset.at = scene;
    if (!seat(scene)) { again(0.4); return; }
    mark.classList.remove('flow');
    mark.getBoundingClientRect();        // 점의 움직임을 처음부터 다시
    shown = true;
    mark.classList.add('on', 'flow');
    told = true;
    clearTimeout(wait);
    const end = performance.now() + (FLOW + LEAVE * 0.5) * 1000;
    const watch = () => {                // 보이는 동안 장면이 바뀌면(필름이 흐르거나 메뉴가 열리면) 바로 물러난다
      if (performance.now() > end) { hide(); again(REST); return; }
      if (!free() || Site.tap?.open?.dataset.scene !== scene || crowded(scene)) { touched(); return; }
      wait = setTimeout(watch, 200);
    };
    watch();
  };
  /* 멈춘 지 calm초가 지나면 나타난다. 아직 때가 아니면 조금 뒤에 다시 본다 */
  const again = (calm = STILL) => {
    clearTimeout(wait);
    wait = setTimeout(() => {
      const scene = free() ? Site.tap?.open : null;
      if (scene) show(scene.dataset.scene); else again(0.4);
    }, calm * 1000);
  };
  const touched = () => { hide(); told = false; again(); };

  ['scroll', 'wheel', 'touchmove', 'pointerdown', 'pointerup', 'keydown'].forEach((type) => addEventListener(type, touched, { passive: true, capture: true }));
  addEventListener('pointermove', ({ pointerType }) => { if (pointerType === 'mouse' && told && !shown) again(REST); }, { passive: true });
  Site.stage.size(touched);
  document.addEventListener('visibilitychange', touched);
  again();
})();
