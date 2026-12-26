/* 고를 수 있는 색과 글씨. 처음 화면의 조합과 섞기에 쓰는 조합도 여기 있다 */
Site.ending = {};
Site.ending.PALETTE = (() => {
  'use strict';
  const C = {
    candy: '#ff8cc6',
    coral: '#ff5548',
    peach: '#ff9a52',
    butter: '#ffd55e',
    lime: '#b5de34',
    mint: '#86e0c0',
    sky: '#66aaff',
    violet: '#7450ff',
    lilac: '#c2a6ff',
    cream: '#fbf3e8',
    night: '#1d1a4d'
  };
  const NAME = {
    candy: '솜사탕 분홍',
    coral: '산호',
    peach: '복숭아',
    butter: '버터',
    lime: '연두',
    mint: '민트',
    sky: '하늘',
    violet: '보라',
    lilac: '연보라',
    cream: '아이보리',
    night: '밤하늘'
  };
  const SHELL = {
    clear: ['#ffffff', '투명'],
    pink: ['#ffb3da', '분홍 투명'],
    coral: ['#ff9d92', '산호 투명'],
    peach: ['#ffc48f', '복숭아 투명'],
    butter: ['#ffe39a', '버터 투명'],
    lime: ['#d9f08c', '연두 투명'],
    mint: ['#a6f0d6', '민트 투명'],
    blue: ['#a4c8ff', '하늘 투명'],
    violet: ['#a58cff', '보라 투명'],
    lilac: ['#d3c2ff', '연보라 투명'],
    smoke: ['#a7a1b8', '회색 투명']
  };
  const FONT = {
    pen: ['"Pen"', 1.0, '펜'],
    script: ['"Kaushan","Brush"', 0.86, '필기체'],
    thin: ['"Sacra","Brush"', 1.06, '가는 필기체'],
    marker: ['"Reenie","Dokdo"', 1.12, '마커'],
    neat: ['"Gaegu"', 0.84, '또박또박']
  };
  const ART = { ring: '고리', stripe: '줄', block: '조각' };
  const PART = { song: '노래', text: '글씨', tape: '테이프', reel: '릴', label: '라벨', shell: '몸통' };
  /* [테이프, 릴, 라벨, 몸통, 무늬, 글씨체, 글씨색] */
  const MIX = [
    ['candy', 'lime', 'cream', 'clear', 'ring', 'pen', 'night'],
    ['lime', 'candy', 'night', 'clear', 'stripe', 'marker', 'candy'],
    ['lilac', 'coral', 'butter', 'lilac', 'block', 'pen', 'night'],
    ['sky', 'butter', 'candy', 'blue', 'ring', 'script', 'night'],
    ['coral', 'cream', 'sky', 'clear', 'stripe', 'script', 'night'],
    ['mint', 'violet', 'cream', 'mint', 'block', 'marker', 'violet'],
    ['butter', 'sky', 'lilac', 'butter', 'ring', 'thin', 'night'],
    ['violet', 'candy', 'lime', 'pink', 'stripe', 'pen', 'night'],
    ['peach', 'violet', 'cream', 'pink', 'ring', 'script', 'coral'],
    ['cream', 'coral', 'mint', 'smoke', 'block', 'neat', 'night']
  ];
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255),
    lin = (h) => rgb(h).map((x) => (x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)));
  const lum = (h) => {
    const [r, g, b] = lin(h);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const hex = (k) => C[k] || (SHELL[k] ? SHELL[k][0] : k);
  /* 몸통은 어떤 색을 골라도 속이 비치도록, 직접 고른 색은 흰빛을 섞어 옅게 만든다 */
  const glass = (k) =>
    SHELL[k]
      ? SHELL[k][0]
      : '#' +
        rgb(k)
          .map((x) =>
            Math.round((x * 0.55 + 0.45) * 255)
              .toString(16)
              .padStart(2, '0')
          )
          .join('');
  return { glass, C, NAME, SHELL, FONT, ART, PART, MIX, lin, lum, hex };
})();
