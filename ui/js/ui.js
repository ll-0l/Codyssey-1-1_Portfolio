/* 공용 부품의 움직임. defer 로 부른다. 이미 낮밤 코드가 있는 화면은 UI.theme 을 쓰지 않아도 되고, 그때도 토글은 data-theme 을 따라간다 */
'use strict';
const UI = (() => {
  const KEY = 'theme', root = document.documentElement, system = matchMedia('(prefers-color-scheme: dark)');
  const isNight = (name) => name === 'dark' || name === 'night';
  const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

  const theme = {
    get dark() { return isNight(root.dataset.theme); },
    set(dark, keep = true) {
      root.dataset.theme = dark ? 'dark' : 'light';
      if (keep) try { localStorage.setItem(KEY, root.dataset.theme); } catch { /* 저장할 수 없으면 이번에만 바뀐다 */ }
    },
    toggle() { theme.set(!theme.dark); }
  };

  /* 토글의 읽는 값(aria-checked)을 화면의 낮밤과 맞춘다 */
  function sync() { document.querySelectorAll('.ui-toggle').forEach((t) => t.setAttribute('aria-checked', String(theme.dark))); }

  /* 거르기의 눌린 자리를 고른 칸으로 옮긴다. 칸을 고르는 일(aria-pressed, aria-current)은 화면의 코드가 한다 */
  function sun(group) {
    if (group.classList.contains('has-sun')) return;
    const ball = document.createElement('i');
    ball.className = 'ui-sun'; ball.setAttribute('aria-hidden', 'true');
    group.append(ball); group.classList.add('has-sun');
    const place = () => {
      const on = group.querySelector('[aria-pressed="true"],[aria-current]');
      ball.hidden = !on;
      if (!on) return;
      ball.style.setProperty('--sx', `${on.offsetLeft}px`); ball.style.setProperty('--sw', `${on.offsetWidth}px`);
    };
    place();
    requestAnimationFrame(() => requestAnimationFrame(() => ball.classList.add('on')));   // 처음 자리는 움직이지 않고 놓는다
    new MutationObserver(place).observe(group, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-pressed', 'aria-current'] });
    new ResizeObserver(place).observe(group);
  }

  function start() {
    if (!root.dataset.theme) {             // 낮밤 코드가 따로 없는 화면에서만 기기 설정을 따른다
      theme.set(isNight(saved()) || (!saved() && system.matches), false);
      system.addEventListener('change', () => { if (!saved()) theme.set(system.matches, false); });
    }
    new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    document.addEventListener('click', (e) => {
      const t = e.target.closest?.('.ui-toggle');
      if (t && !t.hasAttribute('data-manual')) theme.toggle();   // data-manual 이면 그 화면의 코드가 직접 바꾼다
    });
    document.querySelectorAll('.ui-bead[data-color]').forEach((b) => b.style.setProperty('--c', b.dataset.color));
    document.querySelectorAll('.ui-pills').forEach(sun);
    sync();
  }
  start();
  return { theme, sync, sun };
})();
