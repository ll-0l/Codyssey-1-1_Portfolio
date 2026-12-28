/* 스크롤 기능 세 가지.
   1) #으로 시작하는 링크를 누르면 부드럽게 이동  2) 300px부터 맨 위로 버튼  3) 보이기 시작하면 나타나는 글과 그림 */
(() => {
  'use strict';
  /* 1) 부드러운 이동 ------------------------------------------------ */
  let goal = null;                            // 가는 중인 장면. 손으로 스크롤하면 바로 놓아준다
  /* 누르기 전에 굴린 휠의 남은 미끄러짐(Site.push.spill)은 가는 길을 끊지 못하게 막는다. 막지 못하는 것이면 멎은 뒤에 다시 간다 */
  let cut = false;
  const hush = (event) => {
    if (!Site.push?.spill) { drop(); return; }
    if (event.cancelable) event.preventDefault(); else cut = true;
  };
  const drop = () => { goal = null; cut = false; removeEventListener('wheel', hush); };
  const move = () => {
    left = performance.now();
    wait();
    scrollTo({ top: Site.topOf(goal), behavior: Site.isCalm() ? 'instant' : 'smooth' });
  };
  const go = (id) => {
    const target = document.getElementById(id);
    if (!target) return false;
    drop();
    goal = target;
    addEventListener('wheel', hush, { passive: false });
    move();
    return true;
  };
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const id = decodeURIComponent(link.hash.slice(1));
    const from = Site.place?.read();          // 뒤로 가기로 돌아올 자리. 옮기기 전에 적는다
    if (!go(id)) return;                      // 없는 곳이면 브라우저에 맡긴다
    event.preventDefault();
    if (link.hash !== location.hash) {
      if (Site.place) Site.place.step(link.hash, from);
      else history.pushState(null, '', link.hash);
    }
    /* 화면 낭독기와 키보드도 같은 장면에서 이어 가게 초점을 옮긴다 */
    const spot = document.getElementById(id);
    if (spot && !spot.matches('a, button, input, [tabindex]')) spot.tabIndex = -1;
    spot?.focus({ preventScroll: true });
  });
  ['touchstart', 'keydown', 'popstate'].forEach((name) => addEventListener(name, drop, { passive: true }));

  /* 멀리 갈 때 돋보기의 멈추는 자리에 걸리거나, 늦게 뜬 그림이 자리를 밀면, 멈춘 뒤에 마저 데려간다 */
  const START = 900;                          // 떠나서 이만큼은 기다려 본다(ms). 느린 기기는 떠나는 데도 시간이 걸린다
  const STILL = 250;                          // 이만큼 그대로면 멈춘 것(ms)
  let still = 0;
  let left = 0;                               // 떠난 때
  const wait = () => {
    clearTimeout(still);
    const y = scrollY;
    still = setTimeout(() => requestAnimationFrame(() => { if (goal) arrive(scrollY === y); }), Math.max(STILL, left + START - performance.now()));
  };
  /* 장면이 저절로 넘어가던 중에 누르면, 그 스크롤이 끝났다는 알림이 떠난 뒤에 온다. 다 가지 않았으면 정말 멈췄는지 보고 나서 데려간다 */
  const arrive = (stopped = false) => {
    if (!goal) return;
    const lowest = document.documentElement.scrollHeight - innerHeight;
    const to = Math.min(Site.topOf(goal), lowest);
    const far = Math.abs(to - scrollY) > 2;
    if (far && !stopped) { wait(); return; }
    if (far && cut) { cut = false; move(); return; }
    clearTimeout(still);
    drop();
    if (far) scrollTo({ top: to, behavior: 'instant' });
  };
  let timer = 0;
  if ('onscrollend' in window) addEventListener('scrollend', () => arrive());
  else addEventListener('scroll', () => { clearTimeout(timer); timer = setTimeout(() => arrive(), 160); }, { passive: true });

  /* 2) 맨 위로 버튼 ------------------------------------------------- */
  const buttons = document.querySelectorAll('[data-top]');
  const store = Site.createStore({ far: scrollY >= Site.limits.topButton });
  store.subscribe(({ far }) => buttons.forEach((button) => {
    if (far) button.classList.add('on');
    else button.classList.remove('on');
    button.inert = !far;                      // 보이지 않을 때는 Tab으로도 닿지 않는다
  }));
  const readScroll = () => store.set({ far: scrollY >= Site.limits.topButton });
  addEventListener('scroll', readScroll, { passive: true });

  /* 3) 스크롤 애니메이션 ---------------------------------------------
     20%가 보이면 나타난다. 화면보다 훨씬 큰 것은 20%가 다 들어올 수 없으니 화면의 절반을 채우면 나타난다 */
  const { reveal } = Site.limits;
  const watcher = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting, intersectionRatio, intersectionRect, rootBounds }) => {
      const fills = rootBounds && intersectionRect.height >= rootBounds.height * 0.5;
      if (!isIntersecting || (intersectionRatio < reveal && !fills)) return;
      target.classList.add('shown');
      watcher.unobserve(target);
    });
  }, { threshold: [0, 0.05, 0.1, reveal] });
  const watch = (root = document) => root.querySelectorAll('[data-reveal]:not(.shown)').forEach((node) => watcher.observe(node));
  watch();

  Site.scroll = { go, watch };
})();
