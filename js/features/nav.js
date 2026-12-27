/* 내비게이션.
   1) 스크롤 60px부터 띠가 생긴다  2) 지금 보는 장면의 낱말을 메뉴에서 강조한다
   3) 햄버거 버튼으로 오른쪽 메뉴를 펼치고 접는다  4) 메뉴를 누르면 그 장면으로 부드럽게 간다 */
(() => {
  'use strict';
  const header = document.querySelector('[data-nav]');
  if (!header) return;
  const button = header.querySelector('[data-nav-toggle]');
  const panel = header.querySelector('[data-nav-panel]');
  const scrim = header.querySelector('[data-nav-scrim]');
  const links = [...panel.querySelectorAll('a[href^="#"]')];
  const sections = [...document.querySelectorAll('main > section[id]')];
  const bareScenes = [...document.querySelectorAll('[data-nav-bare]')];   // 화면을 꽉 채우는 동안 띠를 걷는 장면

  const foot = document.querySelector('body > footer');

  const store = Site.createStore({ open: false, stuck: false, bare: false, lift: 0, section: sections[0]?.id ?? '', pointed: -1, heading: -1 });

  /* 장면의 id로 메뉴의 몇 번째 낱말인지 찾는다. 메뉴에 없는 장면은 data-nav-for에 적힌 낱말을 쓴다 */
  const indexOf = (id) => {
    const word = document.getElementById(id)?.dataset.navFor ?? id;
    return links.findIndex(({ hash }) => hash === `#${word}`);
  };

  const renderOpen = (open) => {
    if (panel.classList.contains('active') !== open) [panel, button, scrim].forEach((node) => node?.classList.toggle('active'));
    header.classList.toggle('open', open);
    panel.classList.remove('settled');
    panel.classList.toggle('going', !open && store.state.heading >= 0);   // 낱말을 눌러 접을 때는 해와 달이 먼저 그 낱말로 굴러간다
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    const behind = [...document.body.children].filter((node) => node !== header && !node.matches('script'));
    [...behind, header.querySelector('[data-nav-logo]')].forEach((node) => { if (node) node.inert = open; });
  };
  const render = (state, before) => {
    const { open, stuck, bare, lift, section, pointed, heading } = state;
    header.classList.toggle('stuck', stuck);
    header.classList.toggle('bare', bare);
    if (lift !== before?.lift) document.documentElement.style.setProperty('--lift', `${lift}px`);
    if (open !== before?.open) renderOpen(open);
    if (section !== before?.section) {
      const here = indexOf(section);
      links.forEach((link, index) => (index === here ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current')));
      document.body.dataset.section = section;
      if (before) Site.tell('section', { id: section });
    }
    /* 강조는 가리킨 낱말, 눌러서 가는 중인 낱말, 지금 보는 장면의 낱말 순서로 따른다. 해와 달도 그 옆으로 굴러간다 */
    const mark = [pointed, heading, indexOf(section)].find((index) => index >= 0) ?? -1;
    links.forEach((link, index) => link.classList.toggle('here', index === mark));
    panel.dataset.at = Math.max(mark, 0);
  };
  store.subscribe(render);

  /* 스크롤 → stuck, bare, lift(화면에 들어온 꼬리글의 높이), section. 멈출 자리까지 화면 절반이 남으면 그 장면에 온 것으로 본다 */
  const stay = () => store.set({ heading: -1 });      // 다 왔거나 손으로 스크롤하면 다시 지금 장면을 따른다
  const readScroll = () => {
    const here = sections.filter((node) => scrollY >= Site.topOf(node) - innerHeight / 2).at(-1);
    store.set({
      stuck: scrollY >= Site.limits.navStuck,
      bare: bareScenes.some((scene) => {
        const { top, bottom } = scene.getBoundingClientRect();
        return top < 30 && bottom > innerHeight - 120;
      }),
      lift: foot ? Math.max(0, Math.round(innerHeight - foot.getBoundingClientRect().top)) : 0,
      section: here?.id ?? ''
    });
    if (indexOf(store.state.section) === store.state.heading) stay();
  };
  addEventListener('scroll', readScroll, { passive: true });
  addEventListener('resize', readScroll);
  /* 주소 끝에 #contact를 붙여 열거나 마지막 화면에서 새로고침하면, 스크롤이 멈춘 뒤에 위 장면들의 높이가 정해져 꼬리글이 저절로 올라오기도 한다. 그때도 다시 잰다 */
  if (foot) new IntersectionObserver(readScroll, { threshold: [0, 0.5, 1] }).observe(foot);
  ['wheel', 'touchmove'].forEach((name) => addEventListener(name, stay, { passive: true }));
  readScroll();

  /* 가리키거나 키보드로 고른 낱말 → pointed */
  links.forEach((link, index) => {
    ['pointerenter', 'focus'].forEach((name) => link.addEventListener(name, () => store.set({ pointed: index })));
    ['pointerleave', 'blur'].forEach((name) => link.addEventListener(name, () => store.set({ pointed: -1 })));
  });

  /* 펼치면서 처음 굴러올 때는 천천히, 다 온 뒤(settled)에는 가리키는 대로 빠르게 구른다 */
  panel.addEventListener('transitionend', ({ target, propertyName }) => {
    if (target !== panel) return;
    if (propertyName === '--at') panel.classList.toggle('settled', store.state.open);
    if (propertyName === 'transform' && !store.state.open) panel.classList.remove('going');
  });

  /* 펼치기와 접기 → open. 낱말을 누르면 가는 곳(heading)도 함께 적는다 */
  const fold = () => { store.set({ open: false }); button.focus({ preventScroll: true }); };
  button.addEventListener('click', () => store.set({ open: !store.state.open }));
  scrim?.addEventListener('click', fold);
  panel.addEventListener('click', ({ target }) => { if (target.closest('a')) store.set({ open: false, pointed: -1, heading: links.indexOf(target.closest('a')) }); });

  /* 펼쳐진 동안의 키보드: Esc로 접고, Tab은 메뉴 안에서만 돌고, 위아래 화살표는 낱말 사이를 옮긴다 */
  const keys = {
    Escape: fold,
    Tab: ({ shiftKey }) => {
      const stops = [...header.querySelectorAll('button, [data-nav-panel] a')].filter((node) => !node.inert && node.getClientRects().length);
      const now = stops.indexOf(document.activeElement);
      stops[(now + (shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
    },
    ArrowDown: () => step(1),
    ArrowUp: () => step(-1)
  };
  const step = (way) => {
    const now = links.indexOf(document.activeElement);
    links[now < 0 ? (way > 0 ? 0 : links.length - 1) : (now + way + links.length) % links.length].focus();
  };
  addEventListener('keydown', (event) => {
    if (!store.state.open || !keys[event.key]) return;
    event.preventDefault();
    event.stopPropagation();
    keys[event.key](event);
  }, { capture: true });

  /* 펼쳐진 동안 뒤 화면은 스크롤되지 않는다. 메뉴 안이 넘칠 때는 메뉴만 움직인다 */
  const words = links[0]?.closest('ul')?.parentElement;    // 낱말이 든 상자. 화면이 낮으면 안에서 스크롤된다
  const hold = (event) => {
    const inside = words?.contains(event.target) && words.scrollHeight > words.clientHeight + 1;
    if (store.state.open && event.cancelable && !inside) event.preventDefault();
  };
  ['wheel', 'touchmove'].forEach((name) => header.addEventListener(name, hold, { passive: false }));

  Site.nav = { get state() { return store.state; }, open: () => store.set({ open: true }), close: () => store.set({ open: false }) };
})();
