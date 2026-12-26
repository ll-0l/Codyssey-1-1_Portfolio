/* 움직임을 줄여 보여 줄지 정한다. 기기에서 "애니메이션 줄이기"를 켰으면 장면을 멈춘 그림으로 보여 준다(어지러운 사람을 위한 약속).
   모르고 켜 둔 사람도 있어서, 그런 기기에는 첫 화면에 "움직임 켜기" 버튼이 나온다. 누르면 그 뜻을 기억하고(localStorage) 움직이는 사이트로 다시 연다.
   다른 파일은 Site.calm.matches(지금 줄여 보여 주는가)만 본다. core.js 바로 뒤에 읽혀야 한다 */
(() => {
  'use strict';
  const KEY = 'site-motion';
  const device = matchMedia('(prefers-reduced-motion: reduce)');
  /* 저장할 수 없는 브라우저에서는 주소의 ?motion=on 이 같은 일을 한다 */
  const asked = Site.keep.read(KEY) === 'on' || /[?&]motion=on\b/.test(location.search);
  if (asked) Site.keep.write(KEY, 'on');

  Site.calm = {
    get matches() { return device.matches && !asked; },
    addEventListener: (type, hear) => device.addEventListener(type, hear)
  };

  /* CSS의 같은 조건도 함께 바꾼다: 줄이라는 규칙은 끄고, 줄이지 않을 때의 규칙은 켠다 */
  const swap = (rules) => [...rules].forEach((rule) => {
    const text = rule.media?.mediaText;
    if (text?.includes('prefers-reduced-motion')) {
      rule.media.mediaText = text.replace(/\(prefers-reduced-motion: ?reduce\)/g, 'not all').replace(/\(prefers-reduced-motion: ?no-preference\)/g, 'all');
    }
    if (rule.cssRules?.length) swap(rule.cssRules);
  });
  const free = () => {
    if (!device.matches || !asked) return;
    [...document.styleSheets].forEach((sheet) => { try { swap(sheet.cssRules); } catch { /* 파일로 곧장 연 때는 읽을 수 없다 */ } });
  };
  free();

  const button = document.querySelector('[data-motion]');
  if (!button || !device.matches) return;
  button.hidden = false;
  if (asked) {
    button.querySelector('span').textContent = '움직임 끄기';
    button.querySelector('i').classList.replace('i-play', 'i-stop');
  }
  button.addEventListener('click', () => {
    const saved = Site.keep.write(KEY, asked ? 'off' : 'on');
    scrollTo({ top: 0, behavior: 'instant' });
    if (saved && !location.search.includes('motion=')) location.reload();
    else location.search = asked ? '' : '?motion=on';
  });
})();
