/* 9번에서 10번으로 넘어가는 이음. 스크롤 → 진행률 t(0~1) → 그림(pull-art.js).
   9번이 머무는 끝의 ROOM만큼은 역량 글이 다 지나간 뒤라, 종이가 움직이기 시작하는 데 쓴다.
   묶음이 없는 때나 움직임 줄이기에서는 아무 일도 하지 않고, 두 장면이 차례로 지나간다 */
(() => {
  'use strict';
  const art = Site.pullArt;
  if (!art) return;
  const { nine } = Site;
  const skills = document.getElementById('skills');
  const reel = document.getElementById('scene-10');
  const stage = skills.querySelector('.stage');
  const calm = Site.calm;
  const upright = matchMedia('(max-aspect-ratio: 1/1)');
  const ROOM = 0.6;                     // 9번이 붙어 있는 동안의 길이(화면 높이의 배수). css/scenes/09-pull.css의 높이와 맞춘다
  const HOLD = 3.6;                     // css/scenes/09-skills.css의 --hold
  const PAPER = 0.35;                   // 여기까지는 9번을 밑에서 계속 그려 둔다. 거꾸로 올라올 때 곧바로 이어진다
  const TIME = 2200;                    // 처음부터 끝까지 넘기는 데 걸리는 시간(ms)
  const clamp = (x) => Math.min(1, Math.max(0, x));

  /* ---------- 놓일 것 ---------- */
  const box = Object.assign(document.createElement('div'), { className: 'pull' });
  const pane = document.createElement('div');
  box.setAttribute('aria-hidden', 'true');
  pane.append(art.canvas);
  box.append(pane);
  skills.append(box);

  let t = 0;
  let covered = false;                  // 그림이 화면을 다 덮었나
  let seen = scrollY;                   // 마지막으로 그린 스크롤 자리
  let frame = 0;
  const on = () => !calm.matches && art.ready && !reel.classList.contains('plain');

  const lead = () => Site.stage.tall * (1 + ROOM);        // 이음의 길이. 높이는 소수까지(js/core/stage.js의 tall)
  const top = () => reel.getBoundingClientRect().top + scrollY;
  const rider = Site.rider({ span: () => [top() - lead(), top()], time: TIME });

  /* ---------- 진행 ---------- */
  const hands = (event) => Site.reel.wheel?.(event);
  const quiet = () => {                 // 처음 모습으로
    box.classList.remove('on', 'now');
    skills.removeEventListener('wheel', hands, { passive: false });
    reel.classList.remove('later');
    nine.rest(false);
  };
  const step = () => {
    frame = 0;
    const riding = rider.step();
    seen = scrollY;
    const near = clamp(1 - reel.getBoundingClientRect().top / lead());
    const before = t;
    t = near > 0.997 ? 1 : near < 0.003 ? 0 : near;
    const pulling = t > 0 && t < 1;
    if (!pulling || !on()) {
      if (before > 0 && before < 1) { art.rest(t); quiet(); }
      if (riding) ask();
      return;
    }
    const done = art.draw(t);
    /* 10번에서 올라올 때는 그림의 끝 장이 보던 10번과 같은 모습이라 바로 덮는다. 서서히 덮으면 10번이 먼저 옅어져 빈 바탕이 비친다 */
    if (before === 1) { covered = true; box.classList.add('now'); }
    box.classList.add('on');
    skills.addEventListener('wheel', hands, { passive: false });
    reel.classList.toggle('later', !covered);
    nine.rest(covered && t > PAPER);    // 다 덮고 종이가 떠난 뒤에는 9번의 빛을 그리지 않고 쉰다
    if (!done || riding) ask();
  };
  const ask = () => { frame ||= requestAnimationFrame(step); };
  /* 한 번 넘기면 끝까지. 돋보기(reel.js)가 갈 자리를 알려 준다. 이 구간의 일이 아니면 false */
  const ride = (to) => {
    if (!on() || !rider.ride(to)) return false;
    ask();
    return true;
  };

  /* 9번을 누르면(main.js) 다음 장면으로. 머무는 길이의 남은 자리는 화면이 바뀌지 않으니 건너뛴다. 이음이 없으면 스크롤로 간다 */
  const go = () => {
    if (rider.going) return;
    if (!on()) { Site.stage.go(reel); return; }
    Site.pause.leave();
    const start = Math.ceil(top() - lead());
    if (scrollY < start) scrollTo({ top: start, behavior: 'instant' });
    ride(top());
  };

  /* ---------- 시작 ---------- */
  pane.addEventListener('transitionend', ({ target }) => {
    if (target !== pane) return;
    covered = box.classList.contains('on');
    ask();
  });
  const get = () => { if (!calm.matches && !navigator.connection?.saveData) art.load(); };
  Site.stage.near(stage, () => {
    get();
    const turn = () => { get(); art.keep(true); };
    document.addEventListener('site:theme', () => { turn(); art.forget(); ask(); });
    upright.addEventListener('change', turn);
    Site.stage.far(stage, () => art.keep(false), () => art.keep(true));
  });
  Site.stage.size(() => { art.forget(); ask(); });
  addEventListener('scroll', ask, { passive: true });

  /* 이음이 있으면 다섯 역량은 이음이 시작되기 전까지 다 지나간다 */
  Site.pull = {
    ride,
    go,
    get going() { return rider.going; },
    get seen() { return seen; },
    get lead() { return on() ? lead() : 0; },
    get share() { return on() ? (HOLD - ROOM) / HOLD : 1; }
  };
})();
