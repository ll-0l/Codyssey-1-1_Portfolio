/* 5번 그림자 손이 하는 일의 순서: 고리가 어느 만큼 내려오면 붙잡고(shut), 다 쥐는 그때(holding) 문장이 나온다.
   스크롤로 내려도 손으로 끌어도 순서가 같다. 화면은 모르고 숫자만 다룬다 */
(() => {
  'use strict';
  const CATCH = 0.62;                   // 고리가 이만큼 내려오면 손이 닿아 붙잡는다
  const LET_GO = 0.38;                  // 도로 이만큼 올라가면 놓친다
  const REACH = 0.3;                    // 이만큼 내려오면 손이 고리 쪽으로 팔을 뻗기 시작한다
  const CLOSE = 0.24;                   // 손을 쥐는 시간(초)
  const clamp = (value) => Math.min(1, Math.max(0, value));
  const ease = (value) => { const t = clamp(value); return t * t * (3 - 2 * t); };

  const create = () => {
    const state = { caught: false, shut: 0 };
    return {
      get caught() { return state.caught; },
      get holding() { return state.caught && state.shut === 1; },   // 다 쥐었다. 이제 아이가 당긴다
      get shut() { return state.shut; },
      reach: (pull) => Math.max(ease((pull - REACH) / (CATCH - REACH)), state.shut),
      /* pull은 지금 내려온 정도, want는 스크롤이나 손이 바라는 정도 */
      tick(gap, pull, want) {
        if (!state.caught && pull >= CATCH && want >= LET_GO) state.caught = true;      // 위로 떠날 때는 아직 덜 올라간 고리를 도로 붙잡지 않는다. 문장이 깜빡인다
        else if (state.caught && want < LET_GO) state.caught = false;
        state.shut = clamp(state.shut + (state.caught ? gap : -gap) / CLOSE);
      },
      /* 멀리서 건너뛰어 왔을 때: 이미 잡고 있거나(true) 아직 기다리는(false) 모습으로 둔다 */
      jump(on) { Object.assign(state, { caught: on, shut: Number(on) }); }
    };
  };

  Site.strap = { ...Site.strap, hand: create };
})();
