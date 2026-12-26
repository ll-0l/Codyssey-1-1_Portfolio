/* 장면의 자리 값과 함께 쓰는 도구. d는 컴퓨터(1000x625), p는 휴대전화(390x844) 기준.
   rings: [중심 x, y, 바깥 반지름, 구멍 x, y, 구멍 반지름, 오려 낸 그림의 왼쪽, 위, 한 변]. top: 이름의 위 끝, foot: 주황 ㅇ의 아래 끝, under: 주황 ㅇ의 그림자가 가장 길 때의 아래 끝. rest: 1번에서 이어지는 처음 그림자의 끝(반지름의 배수) */
(() => {
  'use strict';
  Site.nine = {};
  const { Skills } = Site.nine;

  const SCENES = {
    d: { w: 1000, h: 625, rest: [-.41, .33], word: { size: 22, gap: 13, side: 30 }, shadow: { x: 306, y: 524, half: 182, r: 92 }, top: 116, foot: 413, under: 464, rings: [[327.92, 213.34, 89.24, 341.7, 199.67, 48.94, 233.2, 118.75, 189.06], [634.55, 337.13, 75.88, 645.19, 325.73, 41.62, 554.3, 257.03, 160.16]] },
    p: { w: 390, h: 844, rest: [-.41, .33], word: { size: 23, gap: 16, side: 23 }, shadow: { x: 195, y: 678, half: 90, r: 82 }, top: 164, foot: 570, rings: [[144.95, 223.02, 56.41, 153.76, 214.28, 31.42, 85.22, 163.22, 119.17], [217.96, 483.41, 48.1, 224.89, 476.15, 26.38, 166.83, 432.25, 101.83]] }
  };
  const WORD = "Ryeong's Skills";
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  /* 화면을 채우되 가장자리를 조금만 자른다. 모자라는 곳은 종이의 끝을 거울처럼 이어 채운다 */
  function fit(s, W, H) {
    const a = W / s.w, b = H / s.h, k = Math.min(Math.max(a, b), Math.min(a, b) * 1.13), w = s.w * k, h = s.h * k;
    return { k, w, h, x: (W - w) / 2, y: (H - h) / 2 };
  }
  /* 이름이 화면 가운데쯤 있어 아래가 좁으므로, 그림자가 자라는 동안 화면이 pan만큼 그림자를 따라 내려간다. 처음 화면은 1번과 똑같은 자리다.
     그림자의 끝은 이름에서 되도록 멀리, 화면 아래에 둔다. 그 밑으로 그림자 글자가 들어가고, 세로 화면에서는 역량 글과 여백 자리까지 남긴다 */
  const band = s => s.word.gap + s.word.size * .94;
  function room(s, b, W, H, safe = 0) {
    const wide = s.w > s.h, sill = wide ? (H < 700 ? 44 : Math.max(88, W * .062)) : H - safe < 680 ? 40 : 72, down = (H - safe - b.y - (wide ? 24 : W < 768 ? 14 + 100 + 24 : 40 + 90 + 32)) / b.k - band(s);   // sill: 이름 위에 남길 자리(px)
    const pan = clamp(s.foot + 2 * s.shadow.r - down, 0, Math.max(0, s.top + (b.y - sill) / b.k)), low = down + pan, r = clamp((low - s.foot) / 2, wide ? 76 : 42, s.shadow.r);
    /* 옆이 잘리는 화면(가로로 든 태블릿)에서는 첫 모양이 왼쪽 밖으로 나가지 않게 안쪽으로 들인다 */
    const right = s.shadow.x + s.shadow.half, left = Math.max(s.shadow.x - s.shadow.half, r + (16 - b.x) / b.k * (b.x < 0));
    return { ...s, pan, shadow: { ...s.shadow, x: (left + right) / 2, half: (right - left) / 2, y: Math.min(s.shadow.y, low - r), r } };
  }

  Object.assign(Site.nine, { SCENES, WORD, still, clamp, ease, fit, band, room });
})();
