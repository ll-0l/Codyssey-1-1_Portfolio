/* 10번에서 11번으로 넘어가는 한 화면. 스크롤 → 진행률 t(0~1) → 그림(wind-art.js).
   마지막 작품이 렌즈 속에서 돌며 테이프로 감기고, 렌즈의 테가 릴이 되어, 책상에 놓인 저장소 카세트로 조립된다.
   다 넘어오면 그림이 진짜 카세트 위에서 옅어진다.
   묶음이 없는 밤이나 움직임 줄이기에서는 아무 일도 하지 않고, 두 장면이 차례로 지나간다 */
(() => {
  'use strict';
  const page = document.documentElement;
  const art = Site.windArt;
  if (!art) return;
  const reel = document.getElementById('scene-10');
  const desk = document.getElementById('scene-11');
  const stage = reel.querySelector('.reel-stage');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const upright = matchMedia('(max-aspect-ratio: 1/1)');
  const TIME = 2100;                    // 한 번 넘기는 데 걸리는 시간(ms)
  const LEAVE = 0.3;                    // 여기까지는 10번 화면을 그림 밑에 붙잡아 둔다
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const smooth = (x) => x * x * (3 - 2 * x);

  /* ---------- 놓일 것 ---------- */
  const box = Object.assign(document.createElement('div'), { className: 'wind' });
  const pane = document.createElement('div');
  box.setAttribute('aria-hidden', 'true');
  pane.append(art.canvas);
  box.append(pane);
  reel.append(box);

  let t = 0;
  let covered = false;                  // 그림이 화면을 다 덮었나
  let frame = 0;
  let trip = null;                      // 넘기는 중: { from, to, start, time }
  const on = () => !calm.matches && reel.classList.contains('ready') && !reel.classList.contains('plain') && art.ready;
  const from = () => reel.getBoundingClientRect().bottom + scrollY - stage.offsetHeight;   // 마지막 작품에 선 자리

  /* ---------- 진행 ---------- */
  const quiet = () => {                 // 처음 모습으로
    page.classList.remove('winds');
    stage.style.removeProperty('translate');
    desk.classList.remove('later');
  };
  const step = () => {
    frame = 0;
    if (trip) {
      const x = clamp((performance.now() - trip.start) / trip.time);
      scrollTo({ top: trip.from + (trip.to - trip.from) * smooth(x), behavior: 'instant' });
      if (x >= 1) { scrollTo({ top: trip.to, behavior: 'instant' }); stop(); }
    }
    const high = stage.offsetHeight;
    const start = from();
    const before = t;
    const near = clamp((scrollY - start) / high);
    const next = near > 0.997 ? 1 : near < 0.003 ? 0 : near;   // 화면 점 하나보다 작은 차이는 다 온 것으로
    if (next > 0 && next < 1 && !on()) { t = 0; box.classList.remove('on'); quiet(); if (trip) ask(); return; }
    t = next;
    const winding = t > 0 && t < 1;
    if (!winding) {
      if (before > 0 && before < 1) art.rest(t);
      box.classList.remove('on');
      quiet();
    } else {
      const done = art.draw(t);
      box.classList.add('on');
      page.classList.add('winds');
      /* 그림이 덮는 동안 10번은 제자리에 붙잡고, 다 덮은 뒤에는 멀리 치워 WebGL이 쉬게 한다 */
      stage.style.translate = covered && t > LEAVE ? '0 -300vh' : `0 ${(scrollY - start).toFixed(2)}px`;
      desk.classList.toggle('later', t < 0.5);
      if (!done) ask();
    }
    if (trip) ask();
  };
  const ask = () => { frame ||= requestAnimationFrame(step); };
  const stop = () => { trip = null; page.classList.remove('winding'); };

  /* 한 번 넘기면 끝까지. 돋보기(reel.js)가 갈 자리를 알려 준다. 이 구간의 일이 아니면 false */
  const ride = (to) => {
    if (!on()) return false;
    const start = from();
    const end = start + stage.offsetHeight;
    const inside = (y) => y > start - 3 && y < end + 3;
    if (!inside(to) || !inside(scrollY)) return false;
    if (trip && Math.abs(trip.to - to) < 3) return true;
    const far = Math.abs(to - scrollY);
    if (far < 3) return false;
    page.classList.add('winding');       // 스크롤이 멈추는 자리(.reel-stops)가 붙잡지 않게
    trip = { from: scrollY, to, start: performance.now(), time: Math.max(500, TIME * far / (end - start)) };
    ask();
    return true;
  };

  /* ---------- 시작 ---------- */
  pane.addEventListener('transitionend', ({ target }) => { if (target === pane) covered = box.classList.contains('on'); });
  const get = () => { if (!calm.matches && !navigator.connection?.saveData) art.load(); };
  Site.stage.near(reel, () => {
    get();
    document.addEventListener('site:theme', get);
    upright.addEventListener('change', get);
  });
  Site.stage.size(() => { art.forget(); if (t > 0 && t < 1) ask(); });
  addEventListener('scroll', ask, { passive: true });
  ['touchstart', 'pointerdown'].forEach((event) => addEventListener(event, stop, { passive: true }));
  Site.wind = { ride };
})();
