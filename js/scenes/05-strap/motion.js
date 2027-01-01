/* 5번의 움직임 값: 내려간 정도(pull), 좌우 기울기(roll), 앞뒤 기울기(pitch). 화면은 모르고 숫자만 다룬다 */
(() => {
  'use strict';
  /* 용수철 하나. speed가 크면 빨리 따라오고, damp가 1보다 작으면 살짝 넘쳤다 돌아온다 */
  const spring = (value = 0) => ({ value, pace: 0, to: value });
  const step = (one, gap, speed, damp, to = one.to) => {
    const push = (to - one.value) * speed * speed - one.pace * 2 * damp * speed;
    one.pace += push * gap;
    one.value += one.pace * gap;
    if (Math.abs(to - one.value) < 0.0005 && Math.abs(one.pace) < 0.004) Object.assign(one, { value: to, pace: 0 });
  };

  /* 처음 한 번만 흔들린다: 앞으로 약 12도, 뒤로 약 7도에서 시작해 1.5초 주기로 잦아든다 */
  const SWING = { first: 15.7, period: 1.5, fade: 1.4, length: 6 };
  const swing = (time) => (time < 0 || time > SWING.length ? 0
    : SWING.first * Math.exp(-time / SWING.fade) * Math.sin(time / SWING.period * Math.PI * 2));

  const create = () => {
    const pull = spring();
    const roll = spring();
    const pitch = spring();
    let since = -1;
    let calmed = 1;               // 잡으면 처음 흔들림이 곧 잦아든다
    return {
      pull, roll, pitch,
      get tilt() { return pitch.value + (since < 0 ? 0 : swing(since) * calmed); },
      get swinging() { return since >= 0 && since < SWING.length && calmed > 0.01; },
      get age() { return since; },        // 처음 흔들리기 시작한 뒤 지난 시간(초)
      start() { if (since < 0) since = 0; },
      /* 처음 매달린 모습으로. 다음에 오면 처음 흔들림부터 다시 */
      rewind() {
        [pull, roll, pitch].forEach((one) => Object.assign(one, { value: 0, pace: 0, to: 0 }));
        since = -1;
        calmed = 1;
      },
      /* held: 방문자가 끄는 중, caught(0~1): 그림자 손이 쥔 정도. 쥐고 있으면 손잡이가 옆으로 달아나지 못한다 */
      tick(gap, held, caught = 0) {
        const sway = 1 - 0.82 * caught;
        /* 용수철은 잘게 나눠 계산해야 화면이 느려도 튀지 않는다 */
        const parts = Math.ceil(gap / 0.008);
        for (let i = 0; i < parts; i += 1) {
          step(pull, gap / parts, held ? 30 : 11, held ? 1 : 0.72);
          step(roll, gap / parts, 9 + 7 * caught, 0.55 + 0.25 * caught, roll.to * sway);
          step(pitch, gap / parts, 9 + 7 * caught, 0.6, pitch.to * sway);
        }
        if (since >= 0) since += gap;
        if (held || caught) calmed *= Math.exp(-gap * 9);
      },
      get moving() {
        return [pull, roll, pitch].some((one) => one.value !== one.to) || this.swinging;
      }
    };
  };

  Site.strap = { ...Site.strap, motion: create };
})();
