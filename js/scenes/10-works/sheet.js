/* 작품을 목록으로 보기: List 버튼을 누르면 필름이 펼쳐져 작품이 한눈에 보인다.
   버튼 click → open 상태 → html의 reel-listing 클래스와 버튼의 그림, 이름. 모양은 css/scenes/10-sheet.css.
   작품을 고르면(reel.js의 build) 닫히고 필름이 그 작품으로 간다. 거르기는 목록에도 똑같이 걸린다 */
(() => {
  'use strict';
  const { reel } = Site;
  const root = document.querySelector('.reel');
  const button = root?.querySelector('.reel-view');
  if (!button || !reel) return;
  const page = document.documentElement;
  const sheet = root.querySelector('.reel-sheet');
  const list = root.querySelector('.reel-list');
  const icon = button.querySelector('.ui-icon');
  const word = button.querySelector('span');
  let open = false;

  const fit = () => {                   // 거른 뒤에 남은 작품 수대로 필름의 길이를 맞춘다
    const count = [...list.children].filter((item) => !item.hidden).length;
    sheet.style.setProperty('--count', String(count));
    sheet.style.setProperty('--half', String(Math.ceil(count / 2)));
  };
  const show = (next) => {
    if (next === open || root.classList.contains('plain')) return;
    open = next;
    fit();
    page.classList.toggle('reel-listing', open);
    word.textContent = open ? 'Film' : 'List';
    icon.classList.toggle('i-all', !open);
    icon.classList.toggle('i-one', open);
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? 'Film, 필름으로 보기' : 'List, 목록으로 보기');
    if (open) list.scrollTop = 0;
    reel.listing = open;
  };
  const close = () => {
    if (open && list.contains(document.activeElement)) button.focus({ preventScroll: true });
    show(false);
  };

  button.addEventListener('click', () => show(!open));
  root.querySelector('.reel-stage').addEventListener('click', ({ target }) => { if (open && !target.closest('.reel-sheet, .reel-filter')) close(); });
  addEventListener('keydown', ({ key }) => { if (key === 'Escape') close(); });
  document.addEventListener('site:reel-leave', close);
  document.addEventListener('site:works', fit);
  Site.stage.far(root, close, () => {});
})();
