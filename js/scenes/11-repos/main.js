/* 11번 저장소. 목록의 이벤트와 상태는 js/features/repos.js가 맡고, 여기서는 스크롤 자리만 지킨다.
   아래쪽에서 "하나씩 보기"를 누르면 긴 목록이 한 개로 줄어 다음 장면으로 밀려난다. 그때 카세트가 보이는 처음 자리로 돌아온다 */
(() => {
  'use strict';
  const desk = document.getElementById('scene-11');
  const list = desk.querySelector('[data-repos]');
  desk.addEventListener('click', ({ target }) => {
    if (!target.closest('.every') || list.dataset.view === 'all') return;
    const top = Site.stage.top(desk);
    if (scrollY > top) scrollTo({ top, behavior: 'instant' });
  });
})();
