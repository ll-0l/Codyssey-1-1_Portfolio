/* 로딩 끝의 click. 브라우저는 방문자가 한 번 누르기 전까지 소리를 막는다. 유리가 덮인 첫 화면부터 배경음악이 깔리도록,
   유리를 다 부은 ㅇ 한가운데에 1번과 같은 동그라미를 잠깐 띄운다.
   누르면 그 누름에서 배경음악이 시작되고(js/features/music.js) 여는 장면으로 간다. WAIT 동안 누르지 않으면 조용히 그냥 들어간다 */
(() => {
  'use strict';
  const WAIT = 3000;
  const PRESS = 180;                      // 눌린 모습을 보이는 시간
  const LATE = 11000;                     // 여기까지 오는 데 이만큼 걸렸으면 더 붙잡지 않는다
  const HOLE = [0.12, -0.17];             // 고리의 가운데에서 구멍의 가운데까지(반지름의 비율). 두께가 있어 살짝 비켜나 보인다
  const make = (tag, className) => Object.assign(document.createElement(tag), { className });

  /* 벌써 소리가 나거나, 지난번에 소리를 껐거나, 이미 무엇인가 눌렀거나, 다른 탭에 가 있으면 묻지 않는다 */
  const wanted = () => !(Site.music?.on !== false || Site.keep.read('site-music') === 'off' || navigator.userActivation?.hasBeenActive || document.hidden || performance.now() > LATE);

  /* el: 로딩 화면, ring: 유리 ㅇ의 가운데와 반지름. 들어가도 될 때 끝난다 */
  const ask = (el, ring) => new Promise((done) => {
    if (!wanted()) { done(); return; }
    const box = make('div', 'guide');
    const seat = make('div', 'guide-seat');
    const disc = make('div', 'guide-disc');
    const word = Object.assign(make('span', ''), { lang: 'en', textContent: matchMedia('(hover: hover) and (pointer: fine)').matches ? 'click' : 'tap' });
    box.setAttribute('aria-hidden', 'true');
    const sit = () => { const { x, y, r } = ring(); seat.style.transform = `translate(${x + r * HOLE[0]}px, ${y + r * HOLE[1]}px)`; };
    sit();
    disc.append(word);
    seat.append(disc);
    box.append(seat);
    el.append(box);
    el.classList.add('asking');
    requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('on')));

    const off = new AbortController();
    const on = (target, names, act, how) => names.forEach((name) => target.addEventListener(name, act, { ...how, signal: off.signal }));
    const go = (wait) => {
      off.abort();
      clearTimeout(timer);
      setTimeout(() => {
        box.classList.remove('on');
        el.classList.remove('asking');
        done();
      }, wait);
    };
    const timer = setTimeout(go, WAIT, 0);
    const press = () => { box.classList.add('down'); go(PRESS); };
    /* 여기서 누른 것은 들어가겠다는 뜻이지 빨리 감으라는 뜻이 아니다. 여는 장면(main.js)에는 알리지 않는다 */
    on(el, ['pointerdown'], (event) => { event.stopPropagation(); box.classList.add('down'); });
    on(el, ['click'], press);
    on(document, ['site:sound'], press);   // 누른 순간 소리가 열렸다
    on(window, ['wheel', 'keydown'], () => go(0), { passive: true });
    on(window, ['resize'], sit);
  });
  Object.assign(Site.boot, { ask, wanted });
})();
