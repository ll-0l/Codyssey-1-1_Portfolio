/* 글자 없는 시범: 1번 길잡이와 같은 동그라미(ㅇ)가 방문자의 손가락처럼 물건 위를 문질러 보인다.
   물건도 그만큼 함께 움직였다가 돌아온다. 방문자가 만지면 바로 물러난다. 쓰는 곳은 js/core/touch.js, 모양은 css/touch.css */
(() => {
  'use strict';
  const FIRST = 0.35;                    // 들어온 뒤 첫 시범까지(초)
  const LONG = 2.6;                      // 시범 한 번의 길이(초)
  const AGAIN = 3.4;                     // 아무도 만지지 않으면 이만큼 쉬고 다시 보인다(초)
  const FADE = 0.3;                      // 나타나고 사라지는 시간(초)

  /* pad: 만지는 자리. 동그라미는 이음 그림보다 위에 있어야 하므로 pad가 아니라 장면의 판(.pane)에 놓는다 */
  const finger = (pad) => {
    const disc = document.createElement('i');
    disc.className = 'finger';
    disc.setAttribute('aria-hidden', 'true');
    pad.closest('.pane').append(disc);
    let shown = 0;
    let at = null;                       // 지금 자리(pad 안의 비율)
    const put = () => {
      disc.style.opacity = shown.toFixed(2);
      if (!at) return;
      const view = pad.offsetParent;
      const [x, y] = [view.offsetLeft + pad.offsetLeft + at[0] * pad.offsetWidth, view.offsetTop + pad.offsetTop + at[1] * pad.offsetHeight];
      disc.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    };
    return {
      /* 가만히 있은 때(초)로 시범의 어디쯤인지 셈한다. 0이면 쉬는 중, 0보다 크고 1보다 작으면 문지르는 중 */
      turn(idle) {
        const t = (idle - FIRST) % (LONG + AGAIN);
        return idle > FIRST && t < LONG ? t / LONG : 0;
      },
      /* 자리를 옮긴다. spot이 없으면 서서히 물러난다. down: 누르는 모습 */
      show(spot, dt, down = true) {
        if (!spot && !shown) return;
        at = spot ?? at;
        shown = Math.min(1, Math.max(0, shown + (spot ? dt : -dt * 1.6) / FADE));
        disc.classList.toggle('down', Boolean(spot) && down);
        put();
      },
      /* 방문자의 손이 닿았거나 장면을 떠났다 */
      hide() { if (!shown) return; shown = 0; put(); }
    };
  };
  Site.finger = finger;
})();
