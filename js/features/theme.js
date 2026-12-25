/* 다크 모드.
   토글 click → store의 dark가 바뀜 → <html data-theme>이 바뀜 → CSS 변수가 전부 밤의 값으로 바뀜.
   고른 값은 localStorage의 'theme'에 남고, 고른 적이 없으면 기기 설정을 따른다. ui.js보다 먼저 부른다 */
(() => {
  'use strict';
  const KEY = 'theme';
  const page = document.documentElement;
  const system = matchMedia('(prefers-color-scheme: dark)');
  const saved = () => Site.keep.read(KEY);
  const firstValue = () => (saved() ? saved() === 'dark' : system.matches);

  const store = Site.createStore({ dark: firstValue() });

  const render = ({ dark }, before) => {
    page.dataset.theme = dark ? 'dark' : 'light';
    document.querySelectorAll('[data-theme-toggle]').forEach((toggle) => toggle.setAttribute('aria-checked', String(dark)));
    if (before) Site.tell('theme', { dark });
  };
  store.subscribe(render);

  const choose = (dark) => {
    Site.keep.write(KEY, dark ? 'dark' : 'light');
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
  /* 고른 적이 없을 때만 기기 설정을 따라간다 */
  system.addEventListener('change', ({ matches }) => { if (!saved()) store.set({ dark: matches }); });
  /* 다른 탭에서 바꾸면 이 탭도 함께 바뀐다 */
  addEventListener('storage', ({ key, newValue }) => {
    if (key === KEY && newValue) store.set({ dark: newValue === 'dark' });
  });
  /* 다른 코드(ui.js 등)가 data-theme을 직접 바꿔도 상태를 맞춘다 */
  new MutationObserver(() => store.set({ dark: page.dataset.theme === 'dark' }))
    .observe(page, { attributes: true, attributeFilter: ['data-theme'] });

  Site.theme = { get dark() { return store.state.dark; }, choose, toggle };
})();
