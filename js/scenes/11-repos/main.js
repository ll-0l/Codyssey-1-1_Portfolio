/* 11번 저장소. 목록의 이벤트와 상태는 js/features/repos.js가 맡고, 여기서는 스크롤 자리만 지킨다.
   1) 아래쪽에서 "하나씩 보기"를 누르면 긴 목록이 한 개로 줄어 다음 장면으로 밀려난다. 그때 카세트가 보이는 처음 자리로 돌아온다
   2) 10번에서 내려오면 카세트 앞에서 멈춘다. 트랙패드는 손을 뗀 뒤에도 스크롤이 이어져 그대로 12번까지 가 버리므로,
      적어도 STAY만큼 붙잡고, 남은 스크롤이 끝난 뒤 새로 스크롤해야 넘어간다. 위로 갈 때와 메뉴로 갈 때는 붙잡지 않는다 */
(() => {
  'use strict';
  const desk = document.getElementById('scene-11');
  const list = desk.querySelector('[data-repos]');
  const seat = () => Site.stage.top(desk);
  desk.addEventListener('click', ({ target }) => {
    if (!target.closest('.every') || list.dataset.view === 'all') return;
    if (scrollY > seat()) scrollTo({ top: seat(), behavior: 'instant' });
  });

  /* ---------- 머물기 ---------- */
  const STAY = 1500;                    // 적어도 이만큼은 붙잡는다. 만지는 장면(js/core/pause.js)과 같다(ms)
  const LONG = 5000;                    // 스크롤이 끊이지 않아도 이만큼 뒤에는 보내 준다
  const QUIET = 140;                    // 이만큼 조용하면 손짓이 끝난 것
  const FRAME = 34;                     // 화면이 한 번 그려지는 데 걸리는 긴 쪽의 시간
  const KEYS = [' ', 'ArrowDown', 'PageDown', 'End'];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let before = scrollY;
  let held = 0;                         // 붙잡기 시작한 때. 0이면 붙잡지 않는 중
  let sizes = [];                       // 요즘 휠의 [때, 크기]. 남은 스크롤은 줄기만 하고, 새 손짓은 다시 커진다
  let finger = null;                    // 붙잡혀 있는 동안 닿은 손가락의 높이

  let pushed = -1e4;                    // 휠이나 손가락으로 마지막으로 민 때
  ['wheel', 'touchmove'].forEach((name) => addEventListener(name, () => { pushed = performance.now(); }, { passive: true }));
  let stuck = 0;                        // 마지막으로 버벅인 때. 밀린 신호가 하나로 합쳐져 커 보인다
  let drawn = 0;
  const beat = (now) => {
    if (!held) return;
    if (now - drawn > FRAME * 2) stuck = now;
    drawn = now;
    requestAnimationFrame(beat);
  };
  const last = () => sizes.at(-1)?.[0] ?? -1e4;
  /* 새로 민 것인가: 조용하다가 왔거나, 크기가 늘 같은 마우스 휠이거나, 잠깐 전보다 두 번 이어서 커졌거나.
     때는 받은 때가 아니라 손이 움직인 때(timeStamp)로 센다. 화면이 버벅이면 신호가 한참 늦게 온다 */
  const fresh = ({ timeStamp: now, deltaY, deltaMode }) => {
    const size = Math.abs(deltaY) * (deltaMode ? 40 : 1);
    const past = sizes.at(-1);
    sizes = [...sizes.filter(([time]) => now - time < 400), [now, size]];
    if (now < held) return false;       // 붙잡기 전에 민 것이 이제야 왔다
    if (!past || now - past[0] > QUIET || (size >= 40 && size === past[1])) return true;
    const grows = ([time, high]) => {
      const old = sizes.findLast(([then]) => time - then > 60);
      return Boolean(old) && high > old[1] * 1.5 + 6;
    };
    return now - stuck > 300 && performance.now() - drawn < FRAME * 2 && sizes.length > 2 && sizes.slice(-2).every(grows);
  };
  const free = () => {
    if (!held) return;
    held = 0;
    finger = null;
    removeEventListener('wheel', wheel, { passive: false });
    removeEventListener('touchmove', swipe, { passive: false });
  };
  const early = () => performance.now() - held < STAY;
  const wheel = (event) => {
    if (event.ctrlKey || event.deltaY === 0) return;
    if (event.deltaY < 0 || (fresh(event) && !early()) || performance.now() - held > LONG) { free(); return; }
    if (event.cancelable) event.preventDefault();
  };
  const swipe = (event) => {
    if (finger !== null && event.touches[0].clientY < finger && event.cancelable) event.preventDefault();
  };
  const hold = () => {
    held = performance.now();
    drawn = held;
    requestAnimationFrame(beat);
    addEventListener('wheel', wheel, { passive: false });
    addEventListener('touchmove', swipe, { passive: false });
  };
  /* 막을 수 없는 스크롤(이미 미끄러지는 중)은 제자리로 되돌린다 */
  const read = () => {
    const y = scrollY;
    const top = seat();
    const came = before < top - 2 && y >= top - 2;
    /* 손으로 밀지 않았는데 한 번에 한 화면 넘게 움직였으면 탭 키나 스크롤 막대로 건너뛴 것이다. 붙잡지 않는다 */
    const leap = Math.abs(y - before) > innerHeight && performance.now() - pushed > 400;
    before = y;
    if (Site.stage.going || Site.stage.sizing || leap || y < top - 2) { free(); return; }
    if (came && !held && !calm.matches) hold();
    if (!held || y <= top + 1) return;
    if (early() || performance.now() - last() < QUIET) {
      before = top;
      scrollTo({ top, behavior: 'instant' });
    } else free();
  };
  addEventListener('scroll', read, { passive: true });
  document.addEventListener('site:return', () => { if (Math.abs(scrollY - seat()) < 3 && !calm.matches) { free(); hold(); } });   // 깃허브에 다녀온 뒤에도 남은 스크롤에 밀리지 않게
  addEventListener('touchstart', ({ touches }) => {
    if (held && !early()) free();
    finger = held ? touches[0].clientY : null;
  }, { passive: true });
  addEventListener('keydown', (event) => {
    if (!held || !KEYS.includes(event.key) || event.metaKey || event.target.closest('input, textarea, select, button, a')) return;
    if (early() || event.repeat) event.preventDefault();
    else free();
  });
})();
