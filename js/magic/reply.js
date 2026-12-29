/* 장면마다 빛에 대답하는 법. 그림(map)이 있는 1, 7번의 대답은 shaders.js가 그리고, 여기에는 나머지를 적는다.
   busy: 빛만 띄울 때, early: 아직 다 만들지 않아 빛이 돌 ㅇ이 없을 때,
   halo: 빛이 닿으면 깨어나는 화면 속 ㅇ(x, y, 반지름, 방식 1 감기는 빛, 2 밝아지는 렌즈), mount: 캔버스를 놓을 자리, under: 캔버스를 이 요소 아래에 */
(() => {
  'use strict';
  const $ = (name) => document.querySelector(name);

  /* 요소의 가운데와 크기를 캔버스의 0~1로. 반지름은 짧은 쪽을 1로 본다 */
  const round = (el, area, kind, scale = 1) => {
    if (!el || !area.width) return null;
    const at = el.getBoundingClientRect();
    if (!at.width || at.bottom < area.top || at.top > area.bottom) return null;
    return [(at.left + at.width / 2 - area.left) / area.width, (at.top + at.height / 2 - area.top) / area.height, at.width / 2 * scale / Math.min(area.width, area.height), kind];
  };
  /* 빛의 자리를 장면에 알린다. 장면은 document의 site:light를 들으면 된다. x, y는 화면의 점 */
  const tell = (scene) => (light, dt, area) => {
    const [x, y] = light.seen();
    document.dispatchEvent(new CustomEvent('site:light', { detail: { scene, x: area.left + x * area.width, y: area.top + y * area.height, dt } }));
  };
  const over = (canvas) => { canvas.classList.add('over'); document.body.append(canvas); };

  /* 11번의 두 릴. 화면에 보이는 카세트 하나에서 찾는다 */
  const hubs = () => [...document.querySelectorAll('#scene-11 .hub')].filter((el) => el.offsetParent && getComputedStyle(el).visibility !== 'hidden').slice(0, 2);
  /* 12번 카세트의 두 릴: 그림 안의 자리로 셈한다 */
  const tape = (area) => {
    const at = $('#end-cv canvas')?.getBoundingClientRect();
    return at?.width ? [-1, 1].map((side) => [(at.left + at.width * (0.5 + side * 0.1968) - area.left) / area.width, (at.top + at.height * 0.517 - area.top) / area.height, at.width * 0.15 / Math.min(area.width, area.height), 1]) : [];
  };
  const turning = () => $('#contact').matches('.later, .turning');
  let lit = false;

  /* 만지면 바뀌는 장면(2, 3, 4번). 방문자가 문지르는 동안에는 빛이 손만 따라다닌다 */
  const handled = (n) => () => $(`#scene-${n}`).classList.contains('handled');

  Site.magic.reply = {
    /* 처음 만나기 전에는 첫 화면의 연출에 자리를 내준다. ㅇ 안에 다른 시간이 비치는 것은 첫 화면뿐이다 */
    1: { busy: (now) => !$('#hero').classList.contains('met') || now.hold > 0.02 },   // 스크롤로 물러나기 시작하면 빛만 남긴다
    2: { busy: handled(2) },
    3: { busy: handled(3) },
    4: { busy: handled(4), early: () => $('#scene-4').dataset.told === 'no' },
    5: { play: tell(5) },
    6: { play: tell(6) },
    7: { early: () => $('#scene-7').dataset.grown !== 'yes' },           // 마을이 다 자란 뒤에 창문에 불이 켜진다
    /* 전선을 다 이으면 빛 한 알이 터지며 요정들이 깨어난다. 장면은 켜졌을 때 data-on="true"를 단다 */
    8: {
      under: () => $('#eight-cable'),                                   // 전선과 심볼은 빛보다 위에 둔다
      play(light, dt, area) {
        const on = $('#scene-8')?.dataset.on === 'true';
        if (on && !lit) light.tap();
        lit = on;
        tell(8)(light, dt, area);
      }
    },
    9: { play: tell(9) },
    10: {
      mount: (canvas, el) => el.querySelector('.reel-canvas').after(canvas),
      halo(area) {
        const style = getComputedStyle($('#scene-10'));
        const [x, y, r] = ['x', 'y', 'r'].map((name) => parseFloat(style.getPropertyValue(`--lens-${name}`)));
        return r ? [[x / area.width, y / area.height, r * 0.86 / Math.min(area.width, area.height), 2]] : [];
      }
    },
    /* 카세트가 뒤집히는 동안에는 빛만 따라간다 */
    11: { mount: over, halo: (area) => (turning() ? [] : hubs().map((el) => round(el, area, 1, 1.5)).filter(Boolean)) },
    /* 인사 화면에서는 "카세트 챙겨가기"로 흐르는 빛(12-ending/lead.js)에 겹쳐 하나로 보인다. 손이 움직이는 동안에는 손을 따라간다 */
    12: {
      mount: over,
      halo: (area) => (turning() ? [] : tape(area)),
      play(light, dt, area) {
        if (turning()) return;
        const show = light.held ? null : Site.ending.LEAD?.spot();
        if (show && area.width) light.lead([(show[0] - area.left) / area.width, (show[1] - area.top) / area.height], 1, 24);
        tell(12)(light, dt, area);
      }
    }
  };
})();
