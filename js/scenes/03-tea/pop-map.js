/* 3번에서 튀어나오는 물건들의 자리표(pop.js가 읽는다). 만들기-이야기/v08의 pops.py와 popmap.py가 조각 그림과 함께 적는다.
   order: 나오는 차례, layers: 먼 것부터 그리는 차례, size: 그림의 크기, from: 컵 속의 튀어나오는 자리, flip: 돌며 나오는 쪽,
   place: 물건마다 [조각 그림에서의 x, y, 너비, 높이, 완성된 그림에서의 x, y] */
(() => {
  'use strict';
  if (!Site.three) return;
  const FLIP = { chair: 1, clock: -1, cushion: -1, scissors: 1, umbrella: 1, teapot: 1, cup: -1, lamp: -1, bottle: -1 };
  Site.three.pops = {
    order: ['chair', 'clock', 'cushion', 'scissors', 'umbrella', 'teapot', 'cup', 'lamp', 'bottle'],
    layers: ['cushion', 'umbrella', 'chair', 'cup', 'lamp', 'scissors', 'bottle', 'clock', 'teapot'],
    sets: {
      wide: { size: [1600, 1000], from: [1003, 460], flip: FLIP, place: {
          chair: [551, 489, 237, 220, 1117, 216],
          clock: [916, 489, 121, 169, 764, 275],
          cushion: [225, 782, 158, 124, 827, 145],
          scissors: [1041, 489, 141, 158, 1281, 314],
          umbrella: [212, 489, 335, 240, 1231, 86],
          teapot: [0, 782, 221, 132, 1379, 402],
          cup: [387, 782, 107, 119, 939, 288],
          lamp: [0, 489, 208, 289, 974, 59],
          bottle: [792, 489, 120, 184, 658, 315],
          back: [667, 0, 663, 485, 730, 0],
          front: [0, 0, 663, 485, 730, 0]
        } },
      tall: { size: [780, 1688], from: [390, 826], flip: FLIP, place: {
          chair: [239, 784, 167, 154, 471, 645],
          clock: [498, 784, 85, 119, 225, 686],
          cushion: [859, 784, 112, 87, 268, 595],
          scissors: [587, 784, 100, 111, 586, 714],
          umbrella: [0, 784, 235, 169, 552, 554],
          teapot: [691, 784, 164, 94, 655, 775],
          cup: [0, 957, 75, 84, 347, 695],
          lamp: [621, 392, 146, 203, 372, 535],
          bottle: [410, 784, 84, 129, 150, 714],
          back: [0, 392, 617, 388, 201, 446],
          front: [0, 0, 617, 388, 201, 446]
        } }
    }
  };
})();
