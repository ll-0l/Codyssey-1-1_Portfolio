/* 떠났다가 돌아오면 보던 자리 그대로.
   링크로 다른 탭에 다녀오거나, 새로고침하거나, 뒤로 가기로 돌아왔을 때 떠난 장면의 그 자리에 다시 선다.
   브라우저는 스크롤 값만 기억하는데, 장면의 길이는 그림이 준비되며 달라진다. 그래서 몇 번째 장면의 어디였는지로 적어 두고,
   길이가 다 정해질 때까지 맞춘다. 방문자가 손을 대면 바로 놓는다. stage.js보다 먼저 부른다 */
(() => {
  'use strict';
  const KEY = 'site-place';
  const VISIT = 30 * 60 * 1000;         // 이보다 오래 지나 다시 열렸으면 새로 온 것으로 본다(theme.js와 같다)
  const CALM = 1500;                    // 이만큼 자리가 달라지지 않으면 다 정해진 것(ms)
  const LONG = 15000;                   // 그래도 이보다 오래 붙잡지는 않는다
  const BACK = 700;                     // 다른 탭에서 돌아온 뒤 이만큼은 남아 있던 스크롤을 받지 않는다
  const HANDS = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  const main = document.querySelector('main');
  const rooms = [...document.querySelectorAll('[data-scene]')];
  const reel = document.getElementById('scene-10');

  /* data-rest가 있는 12번은 이음 동안 화면에 붙어 있어, main의 맨 아래가 제자리다(stage.js와 같다) */
  const topOf = (el) => {
    const { top, height } = el.getBoundingClientRect();
    return scrollY + ('rest' in el.dataset ? main.getBoundingClientRect().bottom - height : top);
  };
  const read = () => {
    const at = Math.max(0, rooms.findLastIndex((el) => topOf(el) <= scrollY + 2));
    return { at, gap: (scrollY - topOf(rooms[at])) / innerHeight, time: Date.now() };
  };
  const reach = ({ at, gap }) => Math.max(0, Math.round(topOf(rooms[at]) + gap * innerHeight));
  /* 움직였으면 true */
  const put = (place) => {
    const y = Math.min(reach(place), document.documentElement.scrollHeight - innerHeight);
    if (Math.abs(scrollY - y) < 2) return false;
    scrollTo({ top: y, behavior: 'instant' });
    return true;
  };

  /* ---------- 다른 탭에 다녀올 때 ---------- */
  let left = null;
  let clicked = null;                   // 바깥 링크를 누른 순간의 자리. 탭이 열리는 사이에도 스크롤은 미끄러진다
  document.addEventListener('click', ({ target }) => {
    if (target.closest('a[target="_blank"]')) clicked = read();
  }, { capture: true });
  const refuse = (event) => { if (event.cancelable) event.preventDefault(); };
  const back = () => {
    if (!left) return;
    const place = left;
    left = null;
    const end = performance.now() + BACK;
    const stay = () => { if (!Site.stage.sizing) put(place); };     // 그사이 창 크기까지 바뀌었으면 stage.js가 맞춘다
    const free = () => {
      removeEventListener('wheel', refuse, { passive: false });
      ['scroll', 'resize'].forEach((name) => removeEventListener(name, stay));
      ['touchstart', 'pointerdown', 'keydown'].forEach((name) => removeEventListener(name, free));
    };
    stay();
    addEventListener('wheel', refuse, { passive: false });
    ['scroll', 'resize'].forEach((name) => addEventListener(name, stay, { passive: true }));
    ['touchstart', 'pointerdown', 'keydown'].forEach((name) => addEventListener(name, free, { passive: true }));
    setTimeout(free, end - performance.now());
    document.dispatchEvent(new CustomEvent('site:return'));
  };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { back(); return; }
    left = clicked && Date.now() - clicked.time < 2000 ? clicked : read();
    clicked = null;
  });

  /* ---------- 새로고침과 뒤로 가기 ---------- */
  addEventListener('pagehide', () => { Site.keep.write(KEY, JSON.stringify(left ?? read()), 'sessionStorage'); });
  const saved = () => {
    try { return JSON.parse(Site.keep.read(KEY, 'sessionStorage')); } catch { return null; }
  };
  const place = performance.getEntriesByType('navigation')[0]?.type === 'navigate' ? null : saved();
  if (!place || !rooms[place.at] || Date.now() - place.time > VISIT) return;
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);    // 메뉴로 갔던 장면이 아니라 떠난 자리로
  if (!place.at && place.gap <= 0) return;   // 맨 위에서 떠났으면 맞출 것이 없다
  history.scrollRestoration = 'manual';      // 다 서면 되돌린다. 메뉴로 옮겨 다닌 뒤의 뒤로 가기는 브라우저가 맡는다
  let moved = performance.now();
  let hands = false;
  const begin = moved;
  HANDS.forEach((name) => addEventListener(name, () => { hands = true; }, { once: true, passive: true }));
  /* 10번은 그림이 준비되면 길어진다. 그 아래에서는 준비될 때까지 기다린다 */
  const ready = () => document.readyState === 'complete' && (place.at < rooms.indexOf(reel) || reel.matches('.ready, .plain'));
  const settle = () => {
    const now = performance.now();
    const over = hands || now - begin > LONG;
    if (!over && (put(place) || !ready())) moved = now;
    if (over || now - moved > CALM) history.scrollRestoration = 'auto';
    else requestAnimationFrame(settle);
  };
  settle();
})();
