/* 여는 장면: 로딩 화면에서 다 찬 유리 ㅇ 하나로 시작해 첫 화면의 구도까지 카메라 한 번으로 잇는다.
   1) 카메라가 다가가 ㅇ이 이름의 ㅇ만큼 커진다  2) 유리 조각이 모여 덮는다
   3) 덮인 유리 뒤로 이름이 배어 나온다            4) 카메라가 이름의 구도로 옮겨 간다
   여기서는 지금이 몇 ms인지로 카메라와 조각과 이름의 값만 정한다. 그리기는 main.js가 한다 */
(() => {
  'use strict';
  const CLOSER = [0, 900];                 // 단계마다 시작과 끝 (ms). 앞 단계가 끝나기 전에 다음이 시작해 한 호흡으로 이어진다
  const GATHER = [680, 1750];
  const NAME = [1400, 2350];
  const MOVE = [1900, 3100];
  const HURRY = 5;                         // 방문자가 누르거나 굴리면 이만큼 빨리 감는다

  const part = (now, [from, to]) => Math.min(Math.max((now - from) / (to - from), 0), 1);
  const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const mix = (a, b, t) => a + (b - a) * t;

  /* cfg: scenes.js의 값, seat: 로딩 화면의 ㅇ이 캔버스에서 차지한 자리 { x, y, r } (그림의 좌표) */
  const create = (cfg, seat) => {
    const [x, y, radius] = cfg.rings[0].at;
    const [nearX, nearY, zoom] = cfg.near;
    const far = radius / seat.r;           // 처음 배율: 그림 속 ㅇ이 로딩 화면의 ㅇ과 같은 크기로 보인다
    let time = 0;
    let last = null;
    let rate = 1;
    let rolling = false;
    return {
      play() { rolling = true; last = null; },
      hurry() { rate = HURRY; },
      get over() { return time >= MOVE[1]; },
      get started() { return rolling; },
      step(now) {
        const gap = last === null ? 0 : now - last;
        last = now;
        if (rolling) time += Math.min(Math.max(gap, 0), 500) * rate;               // 다른 탭에 다녀온 시간은 세지 않는다
        const closer = ease(part(time, CLOSER));
        const move = ease(part(time, MOVE));
        const z = 1 / mix(1 / far, 1 / zoom, closer);                          // 화면에서 커지는 빠르기가 고르게
        const centered = [x - seat.x * z, y - seat.y * z];                     // ㅇ이 제자리에 머무는 카메라 자리
        const view = [mix(centered[0], nearX, move), mix(centered[1], nearY, move), z];
        return {
          view,
          gather: part(time, GATHER),
          shift: [(nearX - view[0]) / z, (nearY - view[1]) / z],               // 조각은 이름과 함께 카메라를 따라 흐른다
          from: seat,
          name: part(time, NAME)
        };
      }
    };
  };
  Site.welcome.Opening = { create };
})();
