/* 2번 물레. 흙을 문지르면 물레가 돌고 그릇이 항아리로 자라 올라간다. 다 자라면 문장이 나오고, 더 문지르면 입 안으로 들어간다.
   자라는 모습은 이음 그림(images/joins/23-*.bin)의 앞쪽 장들이고, 손이 그 장을 넘긴다. 순서는 js/core/touch.js가 맡는다 */
(() => {
  'use strict';
  const el = document.getElementById('scene-2');
  const pad = document.getElementById('two-clay');
  if (!el || !pad) return;
  let shown = 0;
  const play = Site.touch(el, {
    pad,
    reach: 5,
    once: 0.7,                            // 흙을 한 번 쓱 문지르거나
    round: [0.5, 0.46, 0.26, 0.10],       // 둘레를 한 바퀴 돌리면 나머지는 저절로 자란다
    more: 4,
    fast: 0.42,
    trial: 0.32,
    path: (x) => { const a = (0.5 - 4 * x) * Math.PI; return [0.5 + 0.26 * Math.cos(a), 0.46 + 0.10 * Math.sin(a)]; },   // 그릇의 앞을 물레가 도는 쪽으로 돈다
    ready: () => Site.film.grows(el),
    paint(far, dt, speed, { demo }) {
      if (!demo) Site.feel?.flow('clay', Math.max(0, speed), 0.1, { far });      // 소리는 손이 아니라 그릇을 따라간다. 그릇이 자라는 빠르기만큼 나고, 멈추면 함께 멎는다
      if (far === shown) return;
      shown = far;
      Site.stage.redraw();
    }
  });
  if (play) Site.film.lead(el, () => shown);
})();
