/* 작업 바로보기 유리(css/features/shortcut.css): 지금 어느 장면에 있는지 알려 주어, 그 장면의 풍경이 유리 옆면에 비치게 한다.
   유리 두 장(.wall)이 번갈아 떠오르며 넘어간다. 스크립트가 없거나 무대가 없어도 맑은 유리로 서 있고 링크는 그대로 된다 */
(() => {
  'use strict';
  const HALF = 0.5;                      // 다음 장면이 이만큼 들어오면 유리도 바뀌기 시작한다
  const link = document.querySelector('.shortcut');
  if (!link || !Site.stage) return;
  const walls = [...link.querySelectorAll('.wall')];
  const show = (scene) => {
    if (link.dataset.at === scene) return;
    link.dataset.at = scene;
    if (walls[0].dataset.pane === scene) return;
    walls.reverse();                     // 쉬던 유리가 새 장면을 받아 앞으로 나온다
    walls[0].dataset.pane = scene;
    walls.forEach((wall, i) => wall.classList.toggle('on', i === 0));
  };
  /* 8번은 전구가 켜지면 낮의 구름이 하얘져, 글자를 어둡게 바꾸라고 알린다 */
  const lamp = document.getElementById('scene-8');
  if (lamp) new MutationObserver(() => link.classList.toggle('lamp-on', lamp.dataset.told === 'yes')).observe(lamp, { attributes: true, attributeFilter: ['data-told'] });
  [2, 3, 4, 5, 6, 7, 8].map((n) => document.getElementById(`scene-${n}`)).filter(Boolean).forEach((el) => {
    Site.stage.add(el, (now) => { if (now.in >= HALF && now.out < HALF) show(el.dataset.scene); });
  });
})();
