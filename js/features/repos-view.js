/* 저장소 목록의 화면. 상태가 바뀔 때마다 render가 그 상태대로 그린다. 비어 있는 [data-repos] 안을 모두 채운다 */
(() => {
  'use strict';
  const root = document.querySelector('[data-repos]');
  if (!root) return;
  const { github, repos: model, repoCard, repoDeck } = Site;
  const whole = github && model && repoCard && repoDeck;   // 서버가 잠깐 막혀 파일 하나라도 못 받았으면 거짓
  const home = github?.URL_HOME ?? 'https://github.com/ll-0l';

  const NOTICES = {
    error: { text: '프로젝트를 불러올 수 없습니다', picture: '테이프가 풀려 나온 카세트' },
    empty: { text: '표시할 프로젝트가 없습니다', picture: '릴과 테이프가 없는 빈 카세트' }
  };

  root.classList.add('repos');
  root.tabIndex = -1;
  root.innerHTML = `
    <h3 class="repo-home" lang="en"><a href="${home}" target="_blank" rel="noopener">GitHub<span class="ui-round small" aria-hidden="true"><i class="ui-icon i-out"></i></span></a></h3>
    <p class="repo-status" role="status"></p>
    <div class="ui-pills repo-filter" role="group" aria-label="저장소 언어"></div>
    <div class="player" role="group" aria-label="저장소 카세트">
      <button class="ui-round turn prev" type="button" aria-label="이전 저장소"><i class="ui-icon i-left" aria-hidden="true"></i></button>
      <div class="deck3d"></div>
      <button class="ui-round turn next" type="button" aria-label="다음 저장소"><i class="ui-icon i-right" aria-hidden="true"></i></button>
      <div class="liner" aria-live="polite"></div>
    </div>
    <ul class="tapes"></ul>
    <button class="ui-btn small every" type="button"><i class="ui-icon i-all" aria-hidden="true"></i><i class="ui-icon i-one" aria-hidden="true"></i><span></span></button>
    <div class="notice">
      <span class="notice-picture" role="img"></span>
      <div><p class="notice-text"></p><button class="ui-btn retry" type="button"><i class="ui-icon i-retry" aria-hidden="true"></i>다시 시도</button></div>
    </div>`;

  const pick = (selector) => root.querySelector(selector);
  const [status, filter, player, liner, list, every, notice, again] =
    ['.repo-status', '.repo-filter', '.player', '.liner', '.tapes', '.every', '.notice', '.retry'].map(pick);
  const turns = root.querySelectorAll('.turn');

  const drawNotice = ({ text, picture }) => {
    pick('.notice-text').textContent = text;
    pick('.notice-picture').setAttribute('aria-label', picture);
  };

  /* 목록을 그릴 파일이 없으면 오류 상태만 그린다. 이때의 다시 시도는 빠진 파일까지 받도록 페이지를 새로 부른다 */
  if (!whole) {
    root.dataset.state = 'error';
    [filter, list].forEach((part) => { part.hidden = true; });
    drawNotice(NOTICES.error);
    again.addEventListener('click', () => { Site.place?.stay(); location.reload(); });     // 이 장면에 그대로 선다
    return;
  }

  const { store, visible, languages, load, retry, chooseLanguage, toggleView, turn } = model;
  const { card } = repoCard;
  const deck = repoDeck.mount(pick('.deck3d'), liner);

  const drawFilter = (items) => {
    filter.querySelectorAll('button').forEach((button) => button.remove());   // 고른 칸으로 굴러가는 해는 남긴다
    filter.insertAdjacentHTML('afterbegin', languages(items).map(({ name }) => `
      <button type="button" data-language="${Site.escapeHtml(name)}">${Site.escapeHtml(name)}</button>`).join(''));
    if (typeof UI !== 'undefined') UI.sun?.(filter);
  };
  const drawList = (repos) => Site.slide(list, () => { list.innerHTML = repos.map(card).join(''); });

  const render = (state, before) => {
    const { status: now, items, language, index, view, way } = state;
    const repos = visible(state);
    const ready = now === 'success';
    const all = ready && view === 'all';

    root.dataset.state = now;
    root.dataset.view = view;
    root.setAttribute('aria-busy', String(now === 'loading'));
    status.textContent = now === 'loading' ? '로딩 중...' : '';
    filter.hidden = !ready;
    every.hidden = ready && items.length < 2;
    every.lastElementChild.textContent = all ? '하나씩 보기' : '모두 보기';
    player.hidden = all;                      // 오류와 빈 상태에서도 자리는 남겨 아래 장면이 밀리지 않는다
    list.hidden = !all;
    notice.hidden = !(now in NOTICES);
    again.hidden = now !== 'error';
    turns.forEach((button) => { button.hidden = !ready || repos.length < 2; });

    if (now in NOTICES) { drawNotice(NOTICES[now]); return; }
    if (!ready) { if (now !== before?.status) deck.show(null); return; }
    if (items !== before?.items) drawFilter(items);
    filter.querySelectorAll('button').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.language === language)));
    if (all) { drawList(repos); return; }
    list.innerHTML = '';
    deck.show(repos[index], { way, order: repos.length > 1 ? `${index + 1} / ${repos.length}` : '' });
  };
  store.subscribe(render);

  /* 이벤트 → 상태 */
  filter.addEventListener('click', ({ target }) => {
    const button = target.closest('button');
    if (button) chooseLanguage(button.dataset.language);
  });
  turns.forEach((button) => button.addEventListener('click', () => turn(button.classList.contains('next') ? 1 : -1)));
  player.addEventListener('keydown', ({ key }) => {
    const way = { ArrowRight: 1, ArrowLeft: -1 }[key];
    if (way) turn(way);
  });
  every.addEventListener('click', toggleView);
  again.addEventListener('click', () => {
    root.focus({ preventScroll: true });      // 버튼이 사라져도 키보드의 자리를 잃지 않게
    retry();
  });

  /* 가까이 왔을 때 한 번만 부른다. 새로고침하면 "멀다"와 "가깝다"가 한꺼번에 오기도 하니 모두 본다 */
  const near = new IntersectionObserver((seen) => {
    if (!seen.some(({ isIntersecting }) => isIntersecting)) return;
    near.disconnect();
    load();
  }, { rootMargin: '100% 0px' });
  near.observe(root);
})();
