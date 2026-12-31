/* 1번 보라 유리 ㅇ 누르기. 이름이 드러난 뒤 ㅇ을 누르고 있으면 그 안의 작은 세계가 점점 커지고, 조금만 누르고 있으면(ENOUGH) 나머지는 저절로 빨려 들어간다. 그 전에 떼면 도로 작아진다.
   톡 누르고 떼면 다른 곳을 누른 것과 같이 2번으로 넘어간다(js/core/tap.js의 규칙)
   그림은 이음 12가 이미 그려 둔 것이라, 여기서는 누르는 동안 스크롤만 대신 넘긴다. 유리와 조각(main.js, glass.js, shards.js)은 건드리지 않는다 */
(() => {
  'use strict';
  const el = document.getElementById('hero');
  const pad = document.getElementById('one-press');
  if (!el || !pad) return;
  const LONG = 2300;                      // 끝까지 누르는 데 걸리는 시간(ms)
  const DEEP = 0.45;                      // 이음의 이만큼까지 손으로 들어간다. 여기를 지나면 저절로 빨려 들어간다
  const ENOUGH = Site.finger.ENOUGH;      // 이만큼 누르고 있으면 나머지는 저절로 빨려 들어간다
  const BACK = 2.2;                       // 떼면 이만큼 빨리 되돌아간다
  const TAP = 600;                        // 이 안에 떼면 톡 누른 것(ms)
  const SLOP = 10;                        // 이만큼 움직이지 않았으면(px)
  const next = document.getElementById('scene-2');
  const rider = Site.rider({ span: () => [0, Site.stage.top(next)], time: 4200 });
  let home = 0;                           // 누르기 시작한 스크롤 자리
  let deep = 0;                           // 누른 만큼(0~1)
  let held = false;
  let spot = null;                        // 누르기 시작한 자리와 때
  let frame = 0;
  let last = 0;

  const length = (name) => parseFloat(getComputedStyle(el).getPropertyValue(name)) * el.querySelector('.stage').offsetHeight || 0;
  /* 머무는 길이를 먼저 지나고, 이음으로 천천히 들어가다 점점 빨라진다 */
  const reach = (x) => {
    const [hold, out] = [length('--hold'), length('--out')];
    const first = Math.min(1, x / 0.22);
    const then = Math.max(0, (x - 0.12) / 0.88);
    return Math.max(home, hold * first * first * (3 - 2 * first)) + out * DEEP * then ** 1.6;
  };
  const go = () => {
    held = false;
    deep = 0;
    rider.ride(Site.stage.top(next));
    wake();
  };
  const tick = (now) => {
    const dt = Math.min(50, Math.max(4, now - last));
    last = now;
    if (!rider.going && (held || deep > 0)) {
      deep = held ? Math.min(1, deep + dt / LONG) : Math.max(0, deep - dt / LONG * BACK);
      scrollTo({ top: deep > 0 ? reach(deep) : home, behavior: 'instant' });
      if (deep >= (Site.welcome.read ? ENOUGH : 1)) go();      // 인사를 읽기 전에는 끝까지 눌러야 들어간다
    }
    rider.step();
    frame = rider.going || held || deep > 0 ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  const drop = () => { held = false; };

  pad.addEventListener('pointerdown', (event) => {
    if (event.button > 0 || document.documentElement.classList.contains('opening')) return;
    if (rider.going && event.pointerType === 'mouse') return;      // 빨려 들어가는 중에 또 누른 것
    if (deep === 0) home = scrollY;
    held = true;
    spot = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    try { pad.setPointerCapture(event.pointerId); } catch { /* 이미 떠난 손가락 */ }
    wake();
  });
  pad.addEventListener('pointerup', ({ clientX, clientY, timeStamp }) => {
    const tapped = held && spot && timeStamp - spot.time < TAP && Math.hypot(clientX - spot.x, clientY - spot.y) < SLOP;
    spot = null;
    if (!tapped || !Site.welcome.read) return;
    held = false;
    deep = 0;
    setTimeout(() => Site.pause.turn(1));   // 손을 뗀 일이 다 끝난 다음에
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) => pad.addEventListener(name, drop));
  pad.addEventListener('contextmenu', (event) => event.preventDefault());
  pad.addEventListener('click', (event) => { if (event.detail === 0) go(); });     // 키보드와 화면 낭독기는 한 번에 들어간다
  /* 누르는 동안 방문자가 직접 굴리면 그 자리에서 놓아준다 */
  ['wheel', 'touchmove'].forEach((name) => addEventListener(name, () => { if (name === 'wheel') { held = false; deep = 0; } }, { passive: true }));
})();
