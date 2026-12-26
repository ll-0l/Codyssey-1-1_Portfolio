/* 윗줄(이름표, 토글, 단추)이 보고 있는 장면의 빛과 색을 머금게 한다.
   스크롤 → 지금 장면의 번호 → <header data-air="번호"> → css/air.css의 표에 있는 색으로 천천히 옮겨 간다.
   색은 장면마다 윗줄 자리의 그림을 재어 정했다 */
(() => {
  'use strict';
  const head = document.querySelector('[data-nav]');
  const scenes = [...document.querySelectorAll('[data-scene]')];
  if (!head || !scenes.length) return;
  let asked = false;

  /* 멈출 자리까지 화면 절반이 남으면 그 장면에 온 것으로 본다(메뉴의 강조와 같은 셈) */
  const look = () => {
    asked = false;
    const line = scrollY + innerHeight / 2;
    const now = scenes.findLast((scene) => Site.topOf(scene) <= line) ?? scenes[0];
    if (head.dataset.air !== now.dataset.scene) head.dataset.air = now.dataset.scene;
  };
  const ask = () => {
    if (asked) return;
    asked = true;
    requestAnimationFrame(look);
  };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  addEventListener('load', ask);
  look();
})();
