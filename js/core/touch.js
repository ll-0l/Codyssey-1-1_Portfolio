/* 만지면 바뀌는 장면(2, 3, 4번)의 공통 순서. 손짓을 모아 0에서 1까지 자라게 하고, 다 자란 순간에 문장을 내보내고, 더 만지면 다음 장면으로 데려간다.
   만지지 않고 스크롤만 해도, 그냥 머물러도 같은 순서로 끝난다. 위로 되돌아가면 처음 모습으로 풀린다.
   장면은 얼마나 자랐는지(far)만 받아 그린다. 쓰는 법: Site.touch(장면, { pad, ready, paint, ... }) */
(() => {
  'use strict';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
  const near = (value, to, k) => value + (to - value) * Math.min(1, k);
  const ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
  const SCROLL = { from: 0.28, to: 0.86 };   // 머무는 길이의 어디에서 어디까지 스크롤이 대신 키우나. 그 앞은 방문자가 만질 자리
  const ALONE = 9;                           // 아무도 만지지 않고 머물면 저절로 자라기 시작하는 때(초)
  const SLOP = 8;                            // 손가락이 이만큼 움직이면 문지르기인지 스크롤인지 정한다(px)
  const FLICK = 140;                         // 그때까지 걸린 시간이 이보다 짧고 위아래 방향이면 스크롤이다(ms)
  const READ = 1.6;                          // 문장이 나온 뒤 다음 장면으로 데려가기까지 적어도 기다리는 때(초)

  /* pad: 손이 닿는 자리(요소). ready(): 그릴 준비가 되었나. paint(far, dt, speed): 그리기. speed는 1초에 자라는 만큼
     reach: 다 자랄 때까지 문질러야 하는 길이(pad 너비의 배수), more: 다 자란 뒤 다음 장면으로 갈 때까지의 길이, fast: 손으로 가장 빨리 자라는 빠르기(1초), dive: 다음 장면까지 가는 시간(ms)
     press(점): 다 자란 뒤 그 자리를 누르면 다음 장면으로 가나
     move(점, 앞의 점, 상자): 손이 지나간 길을 문지른 길이로 바꾸는 셈. 적지 않으면 지나간 길이 그대로 */
  const touch = (el, { pad, ready, paint, reach = 5, more = 3, fast = 0.5, slow = 0.9, dive = 3600, move, press }) => {
    const scenes = [...document.querySelectorAll('.scene')];
    const next = scenes[scenes.indexOf(el) + 1];
    const at = { x: 0, y: 0, down: false, seen: false };
    let now = { in: 0, hold: 0, out: 0, active: false };
    let far = 0;
    let speed = 0;
    let hand = 0;            // 아직 쓰지 않은 문지른 길이
    let rub = 0;             // 손의 빠르기
    let extra = 0;           // 다 자란 뒤에 더 문지른 길이
    let told = 0;            // 문장이 나온 뒤 지난 때(초)
    let idle = 0;
    let alone = false;
    let hurry = false;
    let back = false;        // 위로 되돌아가는 중
    let frame = 0;
    let last = 0;
    if (calm.matches) return null;

    const say = (on) => { el.dataset.told = on ? 'yes' : 'no'; };
    const tops = () => { const y = Site.stage.top(next); return [y - innerHeight * 3, y]; };
    const rider = Site.rider({ span: tops, time: dive * 2 });
    /* 다음 장면으로. 머무는 길이의 남은 자리는 화면이 바뀌지 않으니 건너뛴다 */
    const go = () => {
      if (rider.going || now.out > 0) return;
      extra = 0;
      const { height } = el.querySelector('.stage').getBoundingClientRect();
      const out = parseFloat(getComputedStyle(el).getPropertyValue('--out')) * height;
      const end = el.getBoundingClientRect().bottom + scrollY - height - out;
      if (scrollY < end) scrollTo({ top: end, behavior: 'instant' });
      rider.ride(Site.stage.top(next));
      wake();
    };

    const grow = (dt) => {
      const want = now.out > 0 || alone ? 1 : back ? 0 : ease((now.hold - SCROLL.from) / (SCROLL.to - SCROLL.from));
      rub = near(rub, hand / dt, dt * 12);
      hand = 0;
      if (now.in < 0.98 || (back && now.hold < 0.02)) { far = speed = 0; return; }
      if (back) { speed = -2.2; far = Math.max(now.hold > 0.3 ? far : 0, far + speed * dt); if (now.hold > 0.3) speed = 0; return; }
      const pull = want > far + 0.002 ? clamp((want - far) * 5, 0.12, now.out > 0 ? 4 : hurry ? 0.9 : alone ? fast * 0.7 : fast * 1.6) : 0;
      const to = Math.max(Math.min(fast, rub / reach), pull);
      speed = near(speed, to, dt * (to > speed ? 7 : slow * 2.4));
      far = Math.min(1, far + speed * dt);
    };
    const seen = () => now.active && now.in > 0 && now.out < 1;
    const tick = (stamp) => {
      const dt = Math.min(0.05, Math.max(0.004, (stamp - last) / 1000 || 0.016));   // 막 깨어난 첫 장은 거꾸로 셈될 수 있다
      last = stamp;
      const before = far;
      if (ready()) {
        grow(dt);
        const done = far >= 1;
        if (done && el.dataset.told !== 'yes') { say(true); told = extra = 0; }
        if (!done && far < 0.9 && (el.dataset.told ? el.dataset.told === 'yes' : now.in < 0.9)) say(false);
        told += done ? dt : 0;
        idle = now.in === 1 && rub < 0.02 ? idle + dt : 0;
        if (idle > ALONE && !done && !back) alone = true;
        el.classList.toggle('touched', far > 0.01);
        paint(far, dt, speed, { idle, before, rub, at, told: done ? told : 0, now });
        if (done && told > READ && extra > more) go();
        if (far !== before) Site.stage.redraw();
      }
      rider.step();
      frame = seen() || rider.going ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => {
      if (frame || !(seen() || rider.going)) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };

    let late = 0;
    Site.stage.add(el, (state) => {
      const before = now;
      now = state;
      if (state.out > 0 || state.hold > before.hold) back = false;
      else if (state.in < before.in || state.hold < before.hold - 0.0005) { back = true; alone = false; }
      if (state.in < 1) hurry = alone = false;
      /* 그림이 늦게 오면 문장을 오래 숨기지 않는다 */
      if (!ready() && state.in === 1 && !late) late = setTimeout(() => { late = 0; if (!ready()) delete el.dataset.told; }, 4000);
      wake();
    });
    document.addEventListener('site:pause', ({ detail }) => { if (detail.n === Number(el.dataset.scene)) { hurry = true; wake(); } });

    /* ---------- 손 ---------- */
    const point = (event) => {
      const box = pad.getBoundingClientRect();
      const [x, y] = [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height];
      if (at.seen) {
        const long = move ? move([x, y], [at.x, at.y], box) : Math.hypot(x - at.x, (y - at.y) * box.height / box.width);
        const step = Math.min(0.6, long);
        hand += step;
        if (far >= 1) extra += step;
        if (step > 0.004) back = false;
      }
      Object.assign(at, { x, y, seen: true });
    };
    pad.addEventListener('pointermove', (event) => { if (event.pointerType === 'mouse' || at.down) point(event); wake(); });
    pad.addEventListener('pointerdown', (event) => { at.down = true; at.seen = false; point(event); wake(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((name) => pad.addEventListener(name, () => { at.down = at.seen = false; }));
    /* 손가락: 위아래로 빠르게 쓸면 화면이 움직이고, 천천히 문지르거나 옆으로 시작하면 만지는 것이다. 다 자란 뒤에는 위아래로 쓸면 늘 화면이 움직인다 */
    let from = null;
    let mode = '';
    pad.addEventListener('touchstart', (event) => { const [t] = event.touches; from = { x: t.clientX, y: t.clientY, time: event.timeStamp }; mode = event.touches.length > 1 ? 'page' : ''; }, { passive: true });
    pad.addEventListener('touchmove', (event) => {
      const [t] = event.touches;
      const [dx, dy] = [Math.abs(t.clientX - from.x), Math.abs(t.clientY - from.y)];
      if (!mode && Math.hypot(dx, dy) > SLOP) mode = dy > dx * 1.6 && (far >= 1 || event.timeStamp - from.time < FLICK) ? 'page' : 'rub';
      if (mode === 'rub' && event.cancelable) event.preventDefault();
    }, { passive: false });
    pad.addEventListener('click', () => { if (far >= 1 && told > 0.6 && press?.(at)) go(); });
    /* 키보드: 엔터나 스페이스 한 번이면 스스로 다 자라고, 한 번 더 누르면 다음 장면으로 간다 */
    pad.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (far >= 1) go(); else alone = true;
      wake();
    });
    return { go, get far() { return far; } };
  };

  Site.touch = touch;
})();
