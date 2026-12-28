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
  const calm = Site.calm;
  const upright = matchMedia('(max-aspect-ratio: 1/1)');
  const TIME = 2100;                    // 한 번 넘기는 데 걸리는 시간(ms)
  const LEAVE = 0.3;                    // 여기까지는 10번 화면을 그림 밑에 붙잡아 둔다
  const clamp = (x) => Math.min(1, Math.max(0, x));

  /* ---------- 놓일 것 ---------- */
  const box = Object.assign(document.createElement('div'), { className: 'wind' });
  const pane = document.createElement('div');
  box.setAttribute('aria-hidden', 'true');
  pane.append(art.canvas);
  box.append(pane);
  reel.append(box);

  let t = 0;
  let covered = false;                  // 그림이 화면을 다 덮었나
  let back = false;                     // 11번에서 되돌아 올라오는 중인가
  let frame = 0;
  const on = () => !calm.matches && reel.classList.contains('ready') && !reel.classList.contains('plain') && art.ready;
  const from = () => reel.getBoundingClientRect().bottom + scrollY - stage.offsetHeight;   // 마지막 작품에 선 자리

  const rider = Site.rider({ span: () => [from(), from() + stage.offsetHeight], time: TIME });
  /* ---------- 진행 ---------- */
  const quiet = () => {                 // 처음 모습으로
    back = false;
    desk.style.removeProperty('translate');
    page.classList.remove('winds');
    stage.style.removeProperty('translate');
    desk.classList.remove('later');
  };
  const step = () => {
    frame = 0;
    const riding = rider.step();
    const high = stage.offsetHeight;
    const start = from();
    const before = t;
    const near = clamp((scrollY - start) / high);
    const next = near > 0.997 ? 1 : near < 0.003 ? 0 : near;   // 화면 점 하나보다 작은 차이는 다 온 것으로
    if (next > 0 && next < 1 && !on()) { t = 0; box.classList.remove('on'); quiet(); if (riding) ask(); return; }
    t = next;
    const winding = t > 0 && t < 1;
    if (before === 1) back = winding;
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
      /* 되돌아 올라올 때는 그림이 다 덮을 때까지 11번도 제자리에 붙잡는다. 먼저 밀려 내려가면 카세트가 두 개로 보인다 */
      if (back && !covered) desk.style.translate = `0 ${(scrollY - start - high).toFixed(2)}px`;
      else desk.style.removeProperty('translate');
      if (!done) ask();
    }
    if (riding) ask();
  };
  const ask = () => { frame ||= requestAnimationFrame(step); };

  /* 한 번 넘기면 끝까지. 돋보기(reel.js)가 갈 자리를 알려 준다. 이 구간의 일이 아니면 false */
  const ride = (to, skip) => {
    if (!on() || !rider.ride(to, skip)) return false;
    ask();
    return true;
  };

  /* ---------- 시작 ---------- */
  pane.addEventListener('transitionend', ({ target }) => { if (target === pane) covered = box.classList.contains('on'); });
  const get = () => { if (!calm.matches && !navigator.connection?.saveData) art.load(); };
  Site.stage.near(reel, () => {
    get();
    const turn = () => { get(); art.keep(true); };
    document.addEventListener('site:theme', turn);
    upright.addEventListener('change', turn);
    Site.stage.far(reel, () => art.keep(false), () => art.keep(true));
  });
  Site.stage.size(() => { art.forget(); if (t > 0 && t < 1) ask(); });
  addEventListener('scroll', ask, { passive: true });
  Site.wind = { ride };
})();
