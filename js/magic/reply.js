/* 장면마다 빛에 대답하는 법. 그림(map)이 있는 1, 2, 3, 4, 7번의 대답은 shaders.js가 그리고, 여기에는 나머지를 적는다.
   busy: 빛만 띄울 때, flat: 낮과 밤 그림만 있어 ㅇ 안의 다른 시간만 비치는 때, phase: 그림이 바뀌는 때의 이름, pictures: 그 그림들,
   halo: 빛이 닿으면 깨어나는 화면 속 ㅇ(x, y, 반지름, 방식 1 감기는 빛, 2 밝아지는 렌즈), mount: 캔버스를 놓을 자리 */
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
  /* 이음 그림에서 떼어 둔 낮과 밤의 멈춘 그림 */
  const still = (name, tail) => ['day', 'night'].map((time) => `images/magic/${name}-${tail === '-tall' ? 'tall' : 'wide'}-${time}.webp`);
  const seated = (name, side, kind, area) => {
    const at = Site.film.seat($(name), side, kind);
    const from = $(`${name} .stage`).getBoundingClientRect();
    return at && [(from.left + at.x - area.left) / area.width, (from.top + at.y - area.top) / area.height, at.w / area.width, at.h / area.height];
  };
  const always = () => true;
  const bloomed = () => $('#scene-7').dataset.grown === 'yes';
  const bright = () => $('#scene-8').dataset.phase === 'lit';
  let pressed = false;                     // 무엇을 누르고 있는 동안에는 ㅇ을 거두어 손 밑이 보이게 한다
  addEventListener('pointerdown', () => { pressed = true; }, { passive: true });
  ['pointerup', 'pointercancel'].forEach((name) => addEventListener(name, () => { pressed = false; }, { passive: true }));
  const turning = () => $('#contact').matches('.later, .turning');
  let lit = false;

  /* 만지면 바뀌는 장면(2, 3, 4번). 물건이 달라진 동안에도 ㅇ 안에는 만지기 전의 다른 시간이 비친다.
     방문자가 문지르는 동안에만 ㅇ을 거두어 손 밑의 물건이 보이게 한다 */
  const made = (n) => {
    const has = (name) => $(`#scene-${n}`).classList.contains(name);
    return { busy: () => has('handled'), loose: () => has('touched') };
  };

  Site.magic.reply = {
    /* 처음 만나기 전에는 첫 화면의 연출에 자리를 내준다 */
    1: { busy: (now) => !$('#hero').classList.contains('met') || now.hold > 0.02 },   // 스크롤로 물러나기 시작하면 빛만 남긴다
    2: made(2),
    /* 다 그리기 전에는 ㅇ 안에도 빈 종이가 비치고, 도면의 선도 깨어나지 않는다. 완성된 모습은 그린 뒤에 보인다 */
    4: {
      ...made(4),
      flat: () => $('#scene-4').dataset.told === 'no',
      phase() { return this.flat() ? '-off' : ''; },
      pictures(tail) { return this.flat() ? still('4-off', tail) : null; }
    },
    3: made(3),
    5: { play: tell(5), flat: always, busy: () => $('#scene-5').classList.contains('held') },
    /* 화면을 켜기 전과 켠 뒤의 그림이 따로 있다. 컴퓨터와 휴대폰은 그때그때 그리는 것이라 그림 상자 대신 이음 그림의 자리에 맞춘다 */
    6: {
      play: tell(6),
      flat: always,
      busy: () => pressed,
      art: () => ($('#six-stage').dataset.view === 'p' ? 'tall' : 'wide'),
      phase: () => ($('#scene-6').dataset.told === 'yes' ? '-on' : ''),
      pictures: (tail) => still(`6-${$('#scene-6').dataset.told === 'yes' ? 'on' : 'off'}`, tail),
      box(area) { return seated('#scene-6', 'exit', this.art(), area); }
    },
    /* 마을이 다 자란 뒤에 창문에 불이 켜진다 */
    7: {
      flat: () => !bloomed(),
      phase: () => (bloomed() ? '' : '-off'),
      pictures: (tail) => (bloomed() ? null : still('7-off', tail)),     // 자라기 전에는 물레 위의 흙이 비친다
      busy: () => !bloomed() && (Site.seven?.growth.clay ?? 0) > 0.02
    },
    /* 전선을 다 이으면 빛 한 알이 터지며 요정들이 깨어난다. 장면은 켜졌을 때 data-on="true"를 단다 */
    8: {
      flat: always,
      under: () => $('#eight-cable'),                                   // 전선과 심볼은 빛보다 위에 둔다
      phase: () => (bright() ? '-on' : ''),
      pictures: (tail) => ['day', 'night'].map((time) => `images/08-wires/${{ '-tall': 'port', '-tab': 'tab' }[tail] ?? 'land'}-${time}-${bright() ? 'on' : 'off'}.webp`),
      busy: () => pressed || !['dark', 'lit', undefined].includes($('#scene-8').dataset.phase),   // 불이 켜지는 동안에는 비켜 있는다
      play(light, dt, area) {
        const on = $('#scene-8')?.dataset.on === 'true';
        if (on && !lit) light.tap();
        lit = on;
        tell(8)(light, dt, area);
      }
    },
    /* 1번과 같은 종이. 역량의 그림자와 글이 맺히는 아래쪽에서는 ㅇ을 거둔다 */
    9: {
      play: tell(9),
      flat: always,
      art: () => (Site.film.seat($('#skills'), 'enter', 'tall') ? 'tall' : 'wide'),
      pictures: (tail) => still('9', tail),
      busy: (now, light) => light.seen()[1] > 0.5,
      box(area) { return seated('#skills', 'enter', this.art(), area); }
    },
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
    12: { mount: over, halo: (area) => (turning() ? [] : tape(area)), play: (...now) => { if (!turning()) tell(12)(...now); } }
  };
})();
