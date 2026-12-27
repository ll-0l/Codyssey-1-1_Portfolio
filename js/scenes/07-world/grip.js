/* 물레를 손가락으로 잡는 자리. 물레 판과 흙 그릇 위에서 시작한 손짓에는 화면이 따라 스크롤되지 않아, 둥글게 돌려도 손짓이 끊기지 않는다.
   그 밖을 쓸면 늘 스크롤된다. 세계가 다 자라면 자리를 거둔다. 그래도 갇히지 않게, 가만히 있다가 위아래로 한 번 짧고 곧게 쓸면 가려는 손짓으로 본다.
   자리는 그림 안의 비율(places.js의 pond와 clay), 물레를 미는 일은 main.js, 모양은 css/scenes/07-world.css */
(() => {
  'use strict';
  const EDGE = 1.12;                                            // 판보다 이만큼 넓게 잡힌다
  const ABOVE = 80;                                             // 빛이 지나는 줄보다 이만큼 위까지(px)
  const FLICK = { time: 340, long: 56, calm: 700, wait: 240 };  // js/core/touch.js와 같은 셈: 가만히 있다가(ms) 짧고(ms) 곧게(px) 쓸고, 곧바로(ms) 또 대지 않았다
  const pad = document.createElement('div');
  pad.id = 'seven-grip';
  const WIDE = 1.35;                                            // 가로 그림에서는 시범의 빛이 도는 길보다 이만큼 넓게 잡힌다
  const parts = ['pond', 'clay', 'orbit'].map((name) => ({ name, spot: document.createElement('i') }));
  pad.append(...parts.map(({ spot }) => spot));

  Site.seven.grip = {
    pad,
    /* box: 그림이 화면에 놓인 자리, orbit: 시범의 빛이 그릇 둘레를 도는 길(없으면 null), floor: 시범의 빛이 내려갈 수 있는 아래 끝. 판이 화면 아래로 잘리는 창에서는 빛이 지나는 데까지 자리를 올린다 */
    place(box, scene, floor, orbit) {
      parts.forEach(({ name, spot }) => {
        const round = name === 'orbit';
        spot.hidden = round && !orbit;
        if (spot.hidden) return;
        const [x, y, rx, ry] = round ? orbit : scene[name];
        const edge = round ? WIDE : EDGE;
        const [w, h] = [rx * edge * box.w, ry * edge * box.h];
        const top = Math.min(box.y + y * box.h - h, floor - ABOVE);
        Object.entries({ left: box.x + x * box.w - w, top, width: w * 2, height: box.y + y * box.h + h - top }).forEach(([side, value]) => { spot.style[side] = `${value}px`; });
      });
    },
    open(on) { pad.classList.toggle('open', on); },
    /* flick(쪽): 가려는 손짓이면 부른다. 아래 장면 쪽이면 1, 위 장면 쪽이면 -1. 받아들이지 않으면 false를 돌려받아, 그 손짓은 만지작거린 것으로 치지 않는다 */
    listen(flick) {
      let from = null;
      let left = -1e4;                                          // 손을 뗀 때
      let sent = 0;
      pad.addEventListener('touchstart', (event) => {
        clearTimeout(sent);
        const [t] = event.touches;
        from = event.touches.length === 1 ? { x: t.clientX, y: t.clientY, time: event.timeStamp, calm: event.timeStamp - left > FLICK.calm } : null;
      }, { passive: true });
      pad.addEventListener('touchmove', (event) => { if (from && event.cancelable) event.preventDefault(); }, { passive: false });   // touch-action을 모르는 브라우저
      pad.addEventListener('touchend', (event) => {
        left = event.timeStamp;
        if (!from?.calm || left - from.time > FLICK.time) return;
        const [t] = event.changedTouches;
        const [dx, dy] = [t.clientX - from.x, t.clientY - from.y];
        if (Math.abs(dy) < FLICK.long || Math.abs(dy) < Math.abs(dx) * 2) return;
        sent = setTimeout(() => { if (!flick(dy < 0 ? 1 : -1)) left = -1e4; }, FLICK.wait);
      });
    }
  };
})();
