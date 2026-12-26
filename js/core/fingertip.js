/* 손가락 아래의 단추. 휴대폰에는 마우스오버가 없고, 손가락이 조금만 움직이면 :active도 풀린다.
   그래서 손가락이 지금 덮고 있는 링크나 단추에 data-finger를 달고, 벗어나거나 떼면 바로 거둔다. 모습은 CSS가 :active와 함께 정한다.
   다른 데서 대고 끌어 와도 되고, 휙 쓸어 넘길 때(WAIT보다 빨리 지나갈 때)는 달지 않는다. 고르는 일(click)은 하지 않는다 */
(() => {
  'use strict';
  const WAIT = 70;                        // 이만큼(ms) 머물러야 가리킨 것으로 본다
  let on = null;                          // 지금 가리키는 것
  let wait = 0;

  const point = (next) => {
    if (next === on) return;
    clearTimeout(wait);
    on?.removeAttribute('data-finger');
    on = next;
    if (on) wait = setTimeout(() => on?.setAttribute('data-finger', ''), WAIT);
  };
  const follow = ({ touches }) => {
    const { clientX, clientY } = touches[0];
    point(touches.length === 1 ? document.elementFromPoint(clientX, clientY)?.closest('a, button') ?? null : null);
  };
  const lift = () => point(null);

  const early = { passive: true, capture: true };       // 장면이 손짓을 가져가도 먼저 듣는다
  ['touchstart', 'touchmove'].forEach((name) => addEventListener(name, follow, early));
  ['touchend', 'touchcancel'].forEach((name) => addEventListener(name, lift, early));
  addEventListener('blur', lift);

  /* 화면 안에서 오가는 반달은 오래 대고 있어도 휴대폰의 링크 메뉴가 뜨지 않게 한다. 뜨면 손가락을 놓친 것이 된다 */
  document.querySelector('.half-moon')?.addEventListener('contextmenu', (event) => { if (on) event.preventDefault(); });
})();
