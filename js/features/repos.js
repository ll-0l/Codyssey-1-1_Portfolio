/* 저장소 목록의 상태와 행동. 그리는 일은 repos-view.js가 한다.
   status: idle → loading → success | empty | error. '다시 시도'를 누르면 loading으로 돌아간다 */
(() => {
  'use strict';
  const ALL = '전체';
  const store = Site.createStore({ status: 'idle', items: [], language: ALL, index: 0, view: 'one', way: 0 });

  /* 고른 언어의 저장소만 남긴다 */
  const visible = ({ items, language }) => items.filter((repo) => language === ALL || repo.language === language);

  /* 목록에 있는 언어와 개수: [{ name: '전체', count: 3 }, { name: 'Python', count: 1 } ...] */
  const languages = (items) => {
    const names = [...new Set(items.map(({ language }) => language).filter(Boolean))];
    return [ALL, ...names].map((name) => ({ name, count: visible({ items, language: name }).length }));
  };

  let turnId = 0;                             // 늦게 온 옛 답이 새 답을 덮지 않게 번호로 가린다
  const load = async ({ again = false } = {}) => {
    const mine = ++turnId;
    store.set({ status: 'loading', items: [], language: ALL, index: 0, way: 0 });
    try {
      const items = await Site.github.fetchRepos({ again });
      await Site.repoCard?.keep(items);       // 릴 그림까지 받은 뒤에 보여 준다
      if (mine === turnId) store.set({ status: items.length ? 'success' : 'empty', items, way: 1 });
    } catch (error) {
      if (mine !== turnId) return;
      console.warn('저장소를 불러오지 못했어요:', error.message);
      store.set({ status: 'error' });
    }
  };
  const retry = () => load({ again: true });
  const chooseLanguage = (language) => store.set({ language, index: 0, way: 1 });
  const toggleView = () => store.set({ view: store.state.view === 'one' ? 'all' : 'one', way: 0 });
  /* way: 1이면 다음, -1이면 이전. 끝에서 더 넘기면 처음으로 돌아온다 */
  const turn = (way) => {
    const { length } = visible(store.state);
    if (length > 1) store.set({ index: (store.state.index + way + length) % length, way });
  };

  Site.repos = { ALL, store, visible, languages, load, retry, chooseLanguage, toggleView, turn };
})();
