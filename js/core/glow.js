/* 완성한 문장이 처음 떴을 때 한 번만 도는 은은한 빛. 모양과 때는 css/glow.css.
   made.js가 막 완성한 장면에 적는 data-made="now"를 보고, 문장과 똑같이 앉은 빛 겹을 얹었다가 다 가라앉으면 치운다.
   완성된 장면으로 되돌아오면 값이 kept라 다시 빛나지 않고, 첫 화면에서 초기화된 뒤 다시 완성하면 한 번 더 빛난다 */
(() => {
  'use strict';
  const shine = (el) => {
    const line = el.querySelector('.line');
    if (!line || Site.calm.matches || el.querySelector('.glow')) return;
    const glow = document.createElement('div'), inner = document.createElement('div');
    glow.className = 'line glow';
    glow.setAttribute('aria-hidden', 'true');
    inner.className = 'glow-in';
    inner.append(...[...line.children].map((part) => part.cloneNode(true)));
    glow.append(inner);
    const clear = () => glow.remove();
    inner.addEventListener('animationend', clear);
    inner.addEventListener('animationcancel', clear);
    line.before(glow);
  };
  /* 빛이 도는 중에 떠나면 툭 꺼지지 않고 금세 옅어진다 */
  const dim = (glow) => {
    if (glow) glow.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).onfinish = () => glow.remove();
  };
  document.querySelectorAll('.scene[data-pause]').forEach((el) => {
    new MutationObserver(() => {
      if (el.dataset.made === 'now') shine(el); else dim(el.querySelector('.glow'));
    }).observe(el, { attributes: true, attributeFilter: ['data-made'] });
  });
})();
