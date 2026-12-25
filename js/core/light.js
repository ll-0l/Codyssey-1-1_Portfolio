/* 고정된 머리글이 지금 보는 장면과 같은 쪽에서 빛을 받게 한다.
   방향은 index.html에서 구역에 적은 data-light가 정하고(작품 구역은 왼쪽), 여기서는 머리글과 맨 위로 단추에 옮겨 적기만 한다 */
(() => {
  'use strict';
  const fixed = document.querySelectorAll('[data-nav], .up');
  const left = ['toggle-l', 'round-day-l', 'round-night-l', 'name-day-l', 'name-night-l'];
  let ready = null;

  /* 왼쪽 빛 그림을 다 받은 뒤에 바꿔야 단추가 잠깐 비지 않는다 */
  const load = () => (ready ??= Promise.all(left.map((name) => {
    const picture = new Image();
    picture.src = `ui/img/${name}.webp`;
    return picture.decode().catch(() => {});
  })));
  /* 메뉴를 펼치면 머리글의 단추가 오른쪽 빛을 받는 표지 위에 놓인다 */
  const head = document.querySelector('[data-nav]');
  const here = () => !head?.classList.contains('open') && document.getElementById(document.body.dataset.section)?.dataset.light === 'left';
  const turn = async () => {
    if (here()) await load();
    fixed.forEach((node) => (here() ? node.setAttribute('data-light', 'left') : node.removeAttribute('data-light')));
  };

  document.querySelectorAll('section[data-light="left"]').forEach((section) => Site.stage.near(section, load));
  const watch = new MutationObserver(turn);
  watch.observe(document.body, { attributes: true, attributeFilter: ['data-section'] });
  if (head) watch.observe(head, { attributes: true, attributeFilter: ['class'] });
  turn();
})();
