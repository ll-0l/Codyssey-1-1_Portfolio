/* 장면마다 빛이 알아야 할 값. 그림은 images/magic/에 있다.
   art: 낮과 밤 그림의 폴더, extras: 더 받을 그림(fine 촘촘한 거리, trace 깨어나는 자리), kind: 깨어나는 방식(shaders.js), reach: 빛이 닿는 거리, lift: 겉면에서 떠 있는 높이, size: 빛 한 알의 크기, far: 가장 먼 자리,
   cam: 화면에서 공간으로(가로, 세로, 가운데 x, y), depth: 거리 그림 읽는 법, rings: 장면의 ㅇ(가운데, 축, 반지름) */
(() => {
  'use strict';
  const WHEEL = { at: [0.7678, 0.2436, -5.6244], axis: [0, 0.88372, 0.46802], r: 0.91 };      // 물레가 카메라 쪽으로 기운 방향
  const MUG = { at: [0.7722, 0.2201, -5.663], axis: [0, 0.8755, 0.4833], r: 0.90 };
  const MOLD = { ...MUG, r: 0.93 };
  const WORLD = { at: [0, 0, -11], axis: [-0.303, 0.832, 0.465], r: 1.25 };

  const ONLY = { reach: 1.1, lift: 0, size: 0.05, far: 6.8 };

  Site.magic = {};
  Site.magic.scenes = {
    1: {
      common: { kind: 0, reach: 0.42, lift: 0.10, size: 0.022, far: 6.8 },
      wide: { art: '01-welcome', cam: [0.41667, 0.26042, 0, 0], depth: [3.425, 0.49747, 0.51253], rings: [{ at: [-0.4504, 0.3202, -6.80], axis: [0, 0, 1], r: 0.19 }, { at: [0.4134, -0.0376, -6.80], axis: [0, 0, 1], r: 0.16 }] },
      tall: { art: '01-welcome', cam: [0.41667, 0.90171, 0, 0], depth: [3.425, 0.53164, 0.55573], rings: [{ at: [-0.2778, 1.4067, -6.36], axis: [0, 0, 1], r: 0.29 }, { at: [0.2049, -0.3633, -6.36], axis: [0, 0, 1], r: 0.25 }] },
      short: { art: '01-welcome', cam: [0.58323, 1.03736, -0.00112, -0.0275], depth: [3.425, 0.53164, 0.55573], rings: [{ at: [-0.2778, 1.4067, -6.36], axis: [0, 0, 1], r: 0.29 }, { at: [0.2049, -0.3633, -6.36], axis: [0, 0, 1], r: 0.25 }] }
    },
    2: {
      common: { kind: 1, reach: 1.25, lift: 0.42, size: 0.075, far: 7.5, extras: ['fine'], rings: [WHEEL] },
      wide: { art: '02-wheel', cam: [1.09091, 0.68182, 0, 0], depth: [2, 0, 0.62] },
      tall: { art: '02-wheel', cam: [0.87183, 1.88674, 0.13636, -0.00341], depth: [2, 0, 0.62] }
    },
    3: {
      common: { kind: 2, reach: 1.25, lift: 0.42, size: 0.07, far: 7.5, extras: ['fine'], rings: [MUG] },
      wide: { art: '03-mugs', cam: [1.09091, 0.68182, 0, 0], depth: [2, 0, 0.53] },
      tall: { art: '03-mugs', cam: [0.75959, 1.64416, 0.13636, 0], depth: [2, 0, 0.53] }
    },
    4: {
      common: { kind: 3, reach: 1.25, lift: 0.42, size: 0.07, far: 7.5, extras: ['fine', 'trace'], rings: [MOLD] },
      wide: { art: '04-design', cam: [1.09091, 0.68182, 0, 0], depth: [2, 0, 0.53] },
      tall: { art: '04-design', cam: [0.75959, 1.64416, 0.13636, 0], depth: [2, 0, 0.53] }
    },
    /* 5, 6, 8, 9번은 낮과 밤 그림만 있다(reply.js의 flat) */
    5: {
      common: { ...ONLY },
      wide: { art: '05-strap', cam: [1.05, 0.65625, 0, 0] },
      tall: { art: '05-strap', cam: [0.66, 1.42832, 0, 0] }
    },
    6: {
      common: { ...ONLY },
      wide: { cam: [1.05, 0.65625, 0, 0] },
      tall: { cam: [0.66, 1.42832, 0, 0] }
    },
    8: {
      common: { ...ONLY },
      wide: { cam: [1.05, 0.65625, 0, 0] },
      tall: { cam: [0.66, 1.42832, 0, 0] },
      tab: { cam: [0.66, 0.88, 0, 0] }
    },
    9: {
      common: { ...ONLY },
      wide: { cam: [1.05, 0.65625, 0, 0] },
      tall: { cam: [0.66, 1.42832, 0, 0] }
    },
    7: {
      common: { kind: 4, reach: 1.4, lift: 0.4, size: 0.064, far: 11, extras: ['fine', 'trace'], rings: [WORLD] },
      wide: { art: '07-world', cam: [0.71687, 0.44805, -0.11201, 0.06497], depth: [2, 0, 0.30] },
      tall: { art: '07-world', cam: [0.31362, 0.67885, 0, 0.0352], depth: [2, 0, 0.30] }
    }
  };
})();
