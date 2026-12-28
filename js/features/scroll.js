/* 스크롤 기능 세 가지.
   1) #으로 시작하는 링크를 누르면 부드럽게 이동  2) 300px부터 맨 위로 버튼  3) 보이기 시작하면 나타나는 글과 그림 */
(() => {
  'use strict';
  /* 1) 부드러운 이동 ------------------------------------------------ */
  let goal = null;                            // 가는 중인 장면. 손으로 스크롤하면 바로 놓아준다
  const go = (id) => {
    const target = document.getElementById(id);
    if (!target) return false;
    goal = target;
    scrollTo({ top: Site.topOf(target), behavior: Site.isCalm() ? 'instant' : 'smooth' });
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
  ['wheel', 'touchstart', 'keydown', 'popstate'].forEach((name) => addEventListener(name, () => { goal = null; }, { passive: true }));

  /* 멀리 갈 때 돋보기의 멈추는 자리에 걸리거나, 늦게 뜬 그림이 자리를 밀면, 멈춘 뒤에 마저 데려간다 */
  const arrive = () => {
    if (!goal) return;
    const lowest = document.documentElement.scrollHeight - innerHeight;
    const left = Math.min(Site.topOf(goal), lowest) - scrollY;
    goal = null;
    if (Math.abs(left) > 2) scrollBy({ top: left, behavior: 'instant' });
  };
  let timer = 0;
  if ('onscrollend' in window) addEventListener('scrollend', arrive);
  else addEventListener('scroll', () => { clearTimeout(timer); timer = setTimeout(arrive, 160); }, { passive: true });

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
