/* 작품 자료와 거르기. 작품을 더하거나 고칠 때는 data/works.json만 바꾼다.
   거르기 버튼 click → kind 상태가 바뀜 → 버튼 표시와 개수를 다시 그리고, 돋보기 화면에 site:works로 알린다 */
(() => {
  'use strict';
  const FILE = new URL('../../data/works.json', document.currentScript.src);   // 어느 페이지에서 불러도 같은 자리
  const KINDS = { all: 'All', service: 'Service', uxui: 'UX/UI' };

  /* 자료 한 줄에서 화면이 쓰는 모양으로. 그림 자리는 장면 코드가 id로 정한다 (예: lens-carebridge.webp) */
  const shape = ({ id, name, line, kind, team = false, role = null, alt = '', clip = null, url = null }) => ({
    id, name, line, kind, team, role, alt, clip, url,
    chips: [KINDS[kind], team ? 'Team project' : 'Personal project']
  });
  const byKind = (items, kind) => items.filter((work) => kind === 'all' || work.kind === kind);

  const store = Site.createStore({ items: [], kind: 'all' });
  const groups = document.querySelectorAll('[data-works-filter]');

  /* 이미 HTML에 버튼이 있으면 그대로 쓰고, 비어 있으면 종류마다 하나씩 만든다 */
  groups.forEach((group) => {
    if (group.querySelector('[data-kind]')) return;
    group.insertAdjacentHTML('afterbegin', Object.entries(KINDS).map(([kind, word]) => `
      <button type="button" data-kind="${kind}" aria-pressed="${kind === 'all'}">${word}</button>`).join(''));
    if (typeof UI !== 'undefined') UI.sun?.(group);
  });

  store.subscribe(({ items, kind }, before) => {
    groups.forEach((group) => group.querySelectorAll('[data-kind]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.kind === kind))));
    if (before) Site.tell('works', { kind, items: byKind(items, kind) });
  });

  /* 그 종류의 작품이 하나도 없으면 바꾸지 않는다 */
  const choose = (kind) => { if (kind in KINDS && byKind(store.state.items, kind).length) store.set({ kind }); };
  groups.forEach((group) => group.addEventListener('click', ({ target }) => {
    const button = target.closest('[data-kind]');
    if (button) choose(button.dataset.kind);
  }));

  const load = async () => {
    const response = await fetch(FILE);
    if (!response.ok) throw new Error(`작품 자료 ${response.status}`);
    const items = (await response.json()).map(shape);
    store.set({ items });
    return items;
  };

  Site.works = {
    KINDS, shape, byKind, choose,
    ready: load().catch((error) => { console.error(error); return []; }),
    get items() { return store.state.items; },
    get kind() { return store.state.kind; },
    get visible() { return byKind(store.state.items, store.state.kind); }
  };
})();
