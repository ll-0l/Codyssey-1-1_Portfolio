/* 가로, 휴대폰, 태블릿 그림마다 다른 자리 값. 단위는 그림의 픽셀이고, 전구와 요정과 굵은 전선만 비율이다 */
(() => {
  'use strict';
  const { LAND, PORT, TAB } = Site.eight;
  const wide = matchMedia('(min-aspect-ratio: 1/1)'), tablet = matchMedia('(min-width: 600px) and (min-aspect-ratio: 3/5) and (max-aspect-ratio: 1/1)');

  const place = () => (wide.matches ? LAND : tablet.matches ? TAB : PORT);
  const onLayoutChange = (fn) => [wide, tablet].forEach((q) => q.addEventListener('change', fn));

  function applyPlace(stage, svg) {
    const p = place(), [w, h] = p.size, [x, y, aw, ah] = p.area, set = (k, v) => stage.style.setProperty(k, `${v * 100}%`);
    set('--bx', p.bulb[0]); set('--by', p.bulb[1]); set('--br', p.bulb[2]); set('--ax', x / w); set('--ay', y / h); set('--aw', aw / w); set('--ah', ah / h); set('--grab', p.grab / w); ['--lx', '--ly', '--lw', '--lh'].forEach((n, i) => set(n, p.level[i]));
    stage.style.setProperty('--front', `polygon(${p.front.map(([a, b]) => `${a * 100}% ${b * 100}%`).join(',')})`);
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const d = p.cable.map(([a, b], i) => `${i ? 'L' : 'M'}${(a * w).toFixed(1)} ${(b * h).toFixed(1)}`).join('');
    svg.querySelectorAll('path').forEach((el) => el.setAttribute('d', d));
  }

  Object.assign(Site.eight, { place, applyPlace, onLayoutChange });
})();
