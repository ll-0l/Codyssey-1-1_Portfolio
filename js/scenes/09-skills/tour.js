/* 9번에 막 들어서면 아무것도 하지 않아도 역량 다섯이 차례로 쭈르륵 지나가고, 첫 역량으로 돌아온다.
   그다음부터는 스크롤이 한 걸음씩 넘긴다. 훑는 동안 스크롤은 첫 역량의 자리에 그대로 있다.
   도중에 아래로 밀거나 손을 대면 거기서 멈추고, 보고 있던 역량의 다음으로 이어진다. 위로 밀면 그냥 떠난다.
   다 합쳐 5초를 넘기지 않는다. 움직임 줄이기에서는 걸음이 없어 훑지 않는다(main.js) */
(() => {
  'use strict';
  const WAIT = 0.9;                     // 첫 역량이 맺히고 나서 떠날 때까지(초)
  const EACH = 0.62;                    // 역량 하나에 머무는 시간(초)
  const LAST = 0.85;                    // 다섯째는 조금 더 머물다 돌아온다(초)
  const COUNT = 5;

  /* show(n): 화면을 n번째 역량으로. rest(n): 스크롤도 n번째 자리로 옮기고 거기서 멈춘다 */
  const Tour = ({ show, rest }) => {
    let armed = true;                   // 이번에 들어와서 아직 훑지 않았나
    let at = 0;                         // 지금 훑고 있는 역량. 0이면 훑는 중이 아니다
    let time = 0;
    const stop = (stay) => {
      const was = at;
      armed = false;
      at = time = 0;
      if (was && stay) rest(was);
    };
    /* 아래로 민 것은 보고 있던 역량의 다음으로 넘기고, 위로 민 것은 첫 역량에서 떠난다. 막 들어와 붙잡힌 동안의 남은 미끄러짐은 치지 않는다 */
    const pushed = (way) => {
      if (!at || !way) return;
      if (way < 0) { stop(); show(1); return; }
      if (Site.pause.early) return;
      stop(true);
      Site.pause.turn(1);
    };
    /* 트랙패드는 1, 2px로 살살 시작한다. 새 손짓이 시작된 뒤로 민 것을 모아, 3px을 넘는 순간 한 번만 친다 */
    let sum = 0;
    let fresh = false;
    addEventListener('wheel', (event) => {
      if (event.ctrlKey || !event.deltaY) return;
      if (Site.push.isNew()) { fresh = true; sum = 0; }
      sum += event.deltaY * (event.deltaMode ? 40 : 1);
      if (!fresh || Math.abs(sum) <= 3) return;
      fresh = false;
      pushed(Math.sign(sum));
    }, { passive: true, capture: true });
    /* 손가락은 어느 쪽으로 밀지 아직 모르니 멈추기만 한다. 민 만큼은 멈춘 자리에서 이어진다 */
    addEventListener('touchstart', () => { if (at && !Site.pause.early) stop(true); }, { passive: true, capture: true });
    addEventListener('keydown', (event) => {
      const way = Site.push.way(event);
      if (!at || !way || event.target.closest?.('input, textarea, select, button, a')) return;
      if (way > 0) event.preventDefault();
      if (!event.repeat) pushed(way);
    }, { capture: true });
    return {
      get at() { return at; },
      get armed() { return armed; },
      arm() { armed = true; at = time = 0; },
      stop,
      /* 첫 역량에 서 있는 동안 화면을 그릴 때마다 부른다 */
      step(dt) {
        if (!armed) return;
        time += dt;
        if (time < (at === COUNT ? LAST : at ? EACH : WAIT)) return;
        time = 0;
        if (at === COUNT) { stop(); show(1); return; }
        at = at ? at + 1 : 2;
        show(at);
      }
    };
  };

  Object.assign(Site.nine, { Tour });
})();
