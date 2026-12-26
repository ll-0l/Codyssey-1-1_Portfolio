/* 조각에 비치는 빛의 자리. 손끝을 천천히 따라오고, 손이 없으면 낮에는 해, 밤에는 등불 쪽으로 돌아간다 */
(() => {
  'use strict';
  const Light = (() => {
    // 빛이 머무는 자리(화면 너비와 높이에 대한 비율), 빛이 오는 쪽, 빛의 색
    const DAY = { home: [.86, -.12], sun: [.786, -.619], tint: [1, .955, .85] };     // 오른쪽 위의 해
    const NIGHT_LAMP = { home: [.04, 1.08], sun: [-.68, .73], tint: [1, .86, .64] };  // 왼쪽 앞의 등불
    function create() {
      let x = null, y = null, lamp = DAY;
      return {
        step(dt, hand, [w, h]) {                     // 움직임이 남아 있으면 true
          const gx = hand ? hand.x : lamp.home[0] * w, gy = hand ? hand.y : lamp.home[1] * h;
          if (x === null) { x = gx; y = gy; }
          const k = 1 - Math.pow(.93, dt); x += (gx - x) * k; y += (gy - y) * k;
          return Math.abs(gx - x) + Math.abs(gy - y) > w * .002;
        },
        set(dark) { lamp = dark ? NIGHT_LAMP : DAY; },
        get sun() { return lamp.sun; },
        get tint() { return lamp.tint; },
        get at() { return [x, y]; }
      };
    }
    return { create };
  })();
  Site.welcome.Light = Light;
})();
