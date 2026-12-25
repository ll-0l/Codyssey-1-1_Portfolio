/* 화면의 거리. 덮여 있을 때는 이름에 가까이, 드러나면 한 걸음 물러나 글 자리를 비운다 */
(() => {
  'use strict';
  const Camera = (() => {
    // near: 가까이 볼 때 그림의 어디를 보는지 [왼쪽, 위, 배율]. 멀리 볼 때는 그림 전체 [0, 0, 1]
    function create(near) {
      let now = 0;                                   // 0 가까이, 1 멀리
      return {
        step(dt, open, instant, least = 0) {                    // 움직임이 남아 있으면 true
          const goal = open ? 1 : 0;
          if (instant) now = goal; else now += (goal - now) * (1 - Math.pow(.925, dt));
          now = Math.max(now, least);                  // 스크롤이 재촉하는 만큼은 물러나 있다(이음이 시작될 때는 그림 전체가 보여야 한다)
          if (Math.abs(goal - now) < .0004) now = goal;
          return now !== goal;
        },
        get view() { return [near[0] * (1 - now), near[1] * (1 - now), near[2] + (1 - near[2]) * now]; }
      };
    }
    return { create };
  })();
  Site.welcome.Camera = Camera;
})();
