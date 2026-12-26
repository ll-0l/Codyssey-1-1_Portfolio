/* 2번 물레. 흙을 문지르면 물레가 돌고 그릇이 항아리로 자라 올라간다. 다 자라면 문장이 나오고, 더 문지르면 입 안으로 들어간다.
   자라는 모습은 이음 그림(images/joins/23-*.bin)의 앞쪽 장들이고, 손이 그 장을 넘긴다. 순서는 js/core/touch.js가 맡는다 */
(() => {
  'use strict';
  const el = document.getElementById('scene-2');
  const pad = document.getElementById('two-clay');
  if (!el || !pad) return;
  const HINT = { every: 5, long: 1.1, far: 0.05 };   // 가만히 두면 물레가 이따금 혼자 조금 돌아 보인다(초, 초, 자라는 만큼)
  let shown = 0;
  const play = Site.touch(el, {
    pad,
    reach: 7,
    more: 4,
    fast: 0.42,
    ready: () => Site.film.grows(el),
    paint(far, dt, speed, { idle, now }) {
      const x = now.hold < 0.3 && far < 0.01 ? (idle % HINT.every) - (HINT.every - HINT.long) : -1;
      const nudge = x > 0 ? HINT.far * Math.sin(x / HINT.long * Math.PI) ** 2 : 0;
      const next = Math.max(far, nudge);
      if (next === shown) return;
      shown = next;
      Site.stage.redraw();
    }
  });
  if (play) Site.film.lead(el, () => shown);
})();
