/* 물레 판이 도는 일. 손이 문지른 만큼 판이 손 쪽으로 따라 돌고, 손을 떼면 천천히 느려진다.
   흙은 손이나 시간이 판을 돌린 만큼(grown) 세계로 바뀐다. 화면은 모르고 숫자만 다룬다 */
(() => {
  'use strict';
  const TURNS = 3;                        // 흙이 세계로 다 바뀌는 데 도는 바퀴 수
  const FAST = 1.3;                       // 손이 돌릴 수 있는 가장 빠른 빠르기(1초에 몇 바퀴)
  const GAIN = 1.25;                      // 손보다 조금 더 돌아 미끄러지는 느낌
  const SURE = 0.5;                       // 가만히 돌 때보다 이만큼(배) 더 빠르면 손이나 시간이 돌리는 것으로 다 친다
  const near = (value, to, k) => value + (to - value) * Math.min(1, k);
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

  const state = { spun: 0, speed: 0, turned: 0, way: 1, lean: 0, hand: 0, rub: 0, driven: 0 };
  Site.seven.wheel = {
    get spun() { return state.spun; },                       // 지금 돌아간 자리(0~1바퀴)
    get speed() { return Math.abs(state.speed); },
    get step() { return state.speed; },                      // 도는 쪽까지 담은 빠르기
    get grown() { return Math.min(1, state.turned / TURNS); },
    get driven() { return state.driven; },                   // 손이나 시간이 돌리는 중이면 1, 가만히 도는 중이면 0
    /* 손이 돌린 바퀴 수. 오른쪽으로 문지르면 +, 왼쪽이면 -. 쪽이 없는 문지르기(위아래)는 돌던 쪽으로 민다 */
    push(turns, plain = 0) { state.hand += turns || plain * state.way; },
    reset() { state.turned = 0; },
    fill(part = 1) { state.turned = TURNS * part; },
    /* base: 가만히 두어도 도는 빠르기, want: 스크롤이 바라는 자람(0~1), most: 그때의 가장 빠른 빠르기, growing: 흙이 바뀌는 중인가 */
    tick(gap, { base, want, most, growing }) {
      const hand = state.hand / gap;
      state.hand = 0;
      state.rub = near(state.rub, Math.abs(hand), gap * 14);
      /* 왔다 갔다 문지르면 돌던 쪽을 지키고, 한쪽으로 계속 밀면 그쪽으로 돈다 */
      state.lean = near(state.lean, hand, gap * 1.6);
      if (Math.abs(state.lean) > 0.2) state.way = Math.sign(state.lean);
      const behind = want - state.turned / TURNS;
      const to = state.way * Math.max(base, Math.min(FAST, state.rub * GAIN), behind > 0.001 ? clamp(behind * 8, 0.5, most) : 0);
      const push = Math.abs(to) > Math.abs(state.speed) || to * state.speed < 0;
      state.speed = near(state.speed, to, gap * (push ? 6 : 0.9));
      state.spun = (state.spun + state.speed * gap + 1) % 1;
      /* 손을 뗀 뒤에 가만히 도는 것은 세지 않는다. 세면 살짝만 건드려도 흙이 혼자 다 바뀐다 */
      state.driven = clamp((Math.abs(state.speed) - base) / (base * SURE || 1), 0, 1);
      if (growing) state.turned = Math.min(TURNS, state.turned + Math.abs(state.speed) * state.driven * gap);
    }
  };
})();
