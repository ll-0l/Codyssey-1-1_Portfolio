/* 다크 모드.
   토글 click → store의 dark가 바뀜 → <html data-theme>이 바뀜 → CSS 변수가 전부 밤의 값으로 바뀜.
   고른 값은 localStorage의 'site-theme'에 남아 새로고침해도 그대로다.
   사이트를 새로 열면(새 탭, 다시 방문) 전에 고른 값이나 기기 설정과 상관없이 늘 낮에서 시작한다. ui.js보다 먼저 부른다 */
(() => {
  'use strict';
  const KEY = 'site-theme';
  const SEEN = 'site-theme-seen';        // 이 탭에서 고른 적이 있다는 표시. 값은 이 탭을 마지막으로 본 때
  const VISIT = 30 * 60 * 1000;          // 이만큼 지나 다시 열린 탭(브라우저가 되살린 탭)은 새로 연 것으로 본다
  const page = document.documentElement;

  /* sessionStorage는 탭마다 따로 있고, 탭을 닫으면 사라진다 */
  const seen = () => Number(Site.keep.read(SEEN, 'sessionStorage'));
  const mark = (time) => Site.keep.write(SEEN, time, 'sessionStorage');
  /* 보던 탭을 새로고침했거나 뒤로 가기로 돌아온 것인가. 주소를 치거나 링크로 들어오면 type이 navigate다 */
  const type = performance.getEntriesByType('navigation')[0]?.type;
  const again = type !== 'navigate' && Date.now() - seen() < VISIT;
  if (!again) mark(0);

  const store = Site.createStore({ dark: again && Site.keep.read(KEY) === 'dark' });

  const render = ({ dark }, before) => {
    page.dataset.theme = dark ? 'dark' : 'light';
    document.querySelectorAll('[data-theme-toggle]').forEach((toggle) => toggle.setAttribute('aria-checked', String(dark)));
    if (before) Site.tell('theme', { dark });
  };
  store.subscribe(render);

  const choose = (dark) => {
    Site.keep.write(KEY, dark ? 'dark' : 'light');
    mark(Date.now());
    store.set({ dark });
  };
  /* 낮과 밤 그림이 겹치며 바뀐다. 지원하지 않는 브라우저에서는 바로 바뀐다 */
  const toggle = () => {
    const change = () => choose(!store.state.dark);
    if (document.startViewTransition && !Site.isCalm()) document.startViewTransition(change);
    else change();
  };

  document.addEventListener('click', ({ target }) => {
    if (target.closest('[data-theme-toggle]')) toggle();
  });
  /* 다른 탭에서 바꾸면 이 탭도 함께 바뀐다 */
  addEventListener('storage', ({ key, newValue }) => {
    if (key !== KEY || !newValue) return;
    mark(Date.now());
    store.set({ dark: newValue === 'dark' });
  });
  /* 떠날 때(새로고침 포함) 본 때를 다시 적는다 */
  addEventListener('pagehide', () => { if (seen()) mark(Date.now()); });
  /* 다른 코드(ui.js 등)가 data-theme을 직접 바꿔도 상태를 맞춘다 */
  new MutationObserver(() => store.set({ dark: page.dataset.theme === 'dark' }))
    .observe(page, { attributes: true, attributeFilter: ['data-theme'] });

  Site.theme = { get dark() { return store.state.dark; }, choose, toggle };
})();
