/* 말 대신 보여 주는 단서. 한동안 아무 움직임이 없으면 바람이 스치듯 조각 사이가 잠깐 벌어져 이름이 비친다 */
(() => {
  'use strict';
  const Cue = (() => {
    const WAIT = [2200, 6500, 9000], LONG = 1500;    // 기다리는 시간(세 번까지만), 한 번 스치는 시간 (ms)
    function create({ size: [w, h], cue: [x0, y0, x1, y1] }) {
      let from = 0, turn = 0, off = false;
      return {
        rest(now) { from = now; },                   // 방문자가 움직였으니 처음부터 다시 기다린다
        stop() { off = true; },                      // 한 번이라도 눌러 보면 더는 필요 없다
        get wait() { return off || turn >= WAIT.length ? null : WAIT[turn]; },
        hand(now) {                                  // 지금 스치는 자리, 없으면 null
          if (off || turn >= WAIT.length) return null;
          const t = (now - from - WAIT[turn]) / LONG;
          if (t < 0) return null;
          if (t >= 1) { turn++; from = now; return null; }
          const e = t * t * (3 - 2 * t);
          return { x: (x0 + (x1 - x0) * e) * w, y: (y0 + (y1 - y0) * e) * h, power: Math.sin(Math.PI * t) * (.45 + turn * .2) };
        }
      };
    }
    return { create };
  })();
  Site.welcome.Cue = Cue;
})();
