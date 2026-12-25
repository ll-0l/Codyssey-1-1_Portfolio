/* 이름이 드러난 뒤 ㅇ 유리 속을 지나는 빛. 해나 등불 쪽에서 들어와 양쪽으로 고리를 타고 돌다가 반대편에서 만나 종이에 번진다 */
(() => {
  'use strict';
  const Gleam = (() => {
    const FIRST = 900, REST = 6000;                  // 조각이 걷히기를 기다리는 시간, 다음 빛까지 쉬는 시간 (ms)
    const LONG = 2600, LATER = 700;                  // 고리 하나를 지나는 시간, 둘째 고리가 늦게 시작하는 만큼 (ms)
    function create() {
      let from = null, turn = 0;
      const total = LONG + LATER;
      return {
        start(now) { from = now + FIRST; turn = 0; },
        stop() { from = null; },
        // 다음 빛까지 남은 시간. 지금 빛나는 중이거나 멈춰 있으면 null
        wait: (now) => from !== null && now < from ? from - now : null,
        // 고리마다 지금 빛이 어디까지 갔는지(0~1)와 세기. 빛이 없으면 null
        step(now) {
          if (from === null || now < from) return null;
          if (now >= from + total) { from = now + REST; turn++; return null; }
          const power = turn ? .95 : 1.4;              // 처음 한 번이 가장 밝고, 다음부터는 숨 쉬듯 옅다
          return [0, LATER].flatMap((late) => { const t = (now - from - late) / LONG; return t > 0 && t < 1 ? [t, power] : [0, 0]; });
        }
      };
    }
    return { create };
  })();
  Site.welcome.Gleam = Gleam;
})();
