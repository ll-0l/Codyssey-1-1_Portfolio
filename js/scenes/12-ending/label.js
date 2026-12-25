/* 라벨과 몸통 인쇄: 방문자가 쓴 문구와 고른 색으로 종이 라벨을 그린다. 단위는 mm */
Site.ending.LABEL = (() => {
  'use strict';
  const { PALETTE } = Site.ending;
  const W = 81.6,
    H = 16.6,
    S = 24,
    FOOT = 3.9,
    MAKER = 'made by. Shin Euiryeong',
    CONTACT = 'contact. yr77angel@gmail.com',
    DARK = '#1d1a4d',
    PAPER = '#fbf3e8';
  const cv = document.createElement('canvas'),
    c = cv.getContext('2d');
  cv.width = Math.round(W * S);
  cv.height = Math.round(H * S);
  const pv = document.createElement('canvas'),
    p = pv.getContext('2d');
  pv.width = 1080;
  pv.height = 704;
  const rnd = (seed) => () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const on = (h) => (PALETTE.lum(h) > 0.3 ? DARK : PAPER);
  const near = (a, b) => {
    const x = PALETTE.lin(a),
      y = PALETTE.lin(b);
    return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 0.16;
  };
  /* 종이 결과 닳은 자리는 한 번만 만들어 두고 겹친다 */
  const wear = (() => {
    const w = document.createElement('canvas'),
      x = w.getContext('2d'),
      r = rnd(4711);
    w.width = cv.width;
    w.height = cv.height;
    for (let i = 0; i < 5200; i++) {
      x.fillStyle = r() < 0.5 ? `rgba(70,45,20,${r() * 0.1})` : `rgba(255,255,255,${r() * 0.12})`;
      x.fillRect(r() * w.width, r() * w.height, 1 + r() * 2.2, 1 + r() * 1.6);
    }
    x.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const a = r() * w.width,
        b = r() * w.height,
        l = 10 + r() * 90,
        t = (r() - 0.5) * 0.5;
      x.strokeStyle = r() < 0.6 ? `rgba(255,255,255,${0.06 + r() * 0.16})` : `rgba(60,38,20,${0.03 + r() * 0.06})`;
      x.lineWidth = 0.6 + r() * 1.2;
      x.beginPath();
      x.moveTo(a, b);
      x.quadraticCurveTo(a + l * 0.5, b + l * t * 0.4, a + l, b + l * t);
      x.stroke();
    }
    for (let i = 0; i < 150; i++) {
      const s = Math.floor(r() * 4),
        d = Math.pow(r(), 3) * 9,
        a = s < 2 ? r() * w.width : s === 2 ? d : w.width - d,
        b = s === 0 ? d : s === 1 ? w.height - d : r() * w.height;
      x.fillStyle = `rgba(252,248,240,${0.12 + r() * 0.34})`;
      x.beginPath();
      x.ellipse(a, b, 1 + r() * 5, 0.7 + r() * 1.7, s < 2 ? 0 : 1.57, 0, 7);
      x.fill();
    }
    const g = x.createLinearGradient(0, 0, w.width, w.height);
    g.addColorStop(0, 'rgba(255,244,214,.10)');
    g.addColorStop(0.6, 'rgba(226,180,110,.03)');
    g.addColorStop(1, 'rgba(150,96,40,.12)');
    x.fillStyle = g;
    x.fillRect(0, 0, w.width, w.height);
    return w;
  })();
  const ring = (x, y, r, w, col) => {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.stroke();
  };
  const print = (t, x, y, s, col, f = '"IBM Plex Mono"', al = 'left') => {
    c.font = `500 ${s}px ${f}`;
    c.textAlign = al;
    c.textBaseline = 'alphabetic';
    c.fillStyle = col;
    c.fillText(t, x, y);
  };
  const poly = (P, col) => {
    c.fillStyle = col;
    c.beginPath();
    P.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.fill();
  };
  const ART = {
    /* 겹겹의 ㅇ: 오른쪽에서 떠오르는 고리 */
    ring(base, a, b, ink) {
      const x = 68.4,
        y = 9.2,
        R = [15.6, 12.7, 9.8, 6.9],
        K = [a, b, near(PAPER, base) ? DARK : PAPER, a];
      c.save();
      c.beginPath();
      c.rect(0, 0, W, H - FOOT);
      c.clip();
      R.forEach((r, i) => {
        c.fillStyle = K[i];
        c.beginPath();
        c.arc(x, y, r, 0, 7);
        c.fill();
      });
      c.fillStyle = base;
      c.beginPath();
      c.arc(x, y, 4.0, 0, 7);
      c.fill();
      c.restore();
      print('A', x, y + 1.75, 5, ink, '"NanumSquareRound"', 'center');
      return [4.4, 47];
    },
    /* 비스듬한 줄 */
    stripe(base, a, b, ink) {
      const h = H - FOOT,
        K = [a, b, near(PAPER, base) ? DARK : PAPER],
        q = (x) =>
          poly(
            [
              [x, h],
              [x + 9.8, 0],
              [x + 9.8 + 4.4, 0],
              [x + 4.4, h]
            ],
            K[Math.round((x - 43.6) / 5.4) % 3]
          );
      [0, 1, 2].forEach((i) => q(43.6 + i * 5.4));
      print('60', 77.4, 7.9, 6.6, ink, '"NanumSquareRound"', 'right');
      print('MIN', 77.6, 11.0, 2.1, ink, '"IBM Plex Mono"', 'right');
      return [4.4, 40];
    },
    /* 색 조각 */
    block(base, a, b, ink) {
      const h = H - FOOT;
      poly(
        [
          [0, 0],
          [15.4, 0],
          [11.2, h],
          [0, h]
        ],
        a
      );
      poly(
        [
          [15.4, 0],
          [19.2, 0],
          [15.0, h],
          [11.2, h]
        ],
        b
      );
      poly(
        [
          [W - 11.5, 0],
          [W, 0],
          [W, h],
          [W - 17, h]
        ],
        b
      );
      poly(
        [
          [W - 17, h],
          [W - 20.6, h],
          [W - 15.1, 0],
          [W - 11.5, 0]
        ],
        a
      );
      const t = on(a),
        u = on(b);
      ring(6.3, 4.6, 1.9, 0.95, t);
      print('SIDE A', 2.6, 10.7, 1.95, t);
      print('60', W - 2.6, 8.4, 6.4, u, '"NanumSquareRound"', 'right');
      return [20.6, 40];
    }
  };
  let last = { x0: 4.4, w: 47, size: 9.9, font: '"Pen"' };
  const draw = (st) => {
    const base = PALETTE.hex(st.label),
      ink = on(base),
      clean = (k) => {
        const h = PALETTE.hex(k);
        return near(h, base) ? ink : h;
      };
    let a = clean(st.tape),
      b = clean(st.reel);
    if (near(a, b)) b = near(a, ink) ? PALETTE.C.coral : ink;
    c.setTransform(S, 0, 0, S, 0, 0);
    c.globalAlpha = 1;
    c.fillStyle = base;
    c.fillRect(0, 0, W, H);
    const [x0, w] = ART[st.art](base, a, b, ink),
      h = H - FOOT;
    /* 글씨를 쓰는 줄 */
    c.strokeStyle = ink;
    c.globalAlpha = 0.34;
    c.lineWidth = 0.13;
    c.beginPath();
    c.moveTo(x0, h - 2.5);
    c.lineTo(x0 + w, h - 2.5);
    c.stroke();
    c.globalAlpha = 1;
    /* 만든 사람과 연락처 */
    const foot = ink === DARK ? DARK : PAPER,
      ft = foot === DARK ? PAPER : DARK;
    c.fillStyle = foot;
    c.fillRect(0, h, W, FOOT);
    print(MAKER, 4.4, h + 2.68, 2.16, ft);
    print(CONTACT, W - 4.4, h + 2.68, 2.16, ft, '"IBM Plex Mono"', 'right');
    /* 손으로 쓴 문구 */
    const [f, k] = PALETTE.FONT[st.font],
      t = st.text;
    let s = 9.9 * k;
    c.font = `400 ${s}px ${f}`;
    const m = c.measureText(t).width;
    if (m > w - 1) s *= (w - 1) / m;
    c.save();
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.font = `400 ${s}px ${f}`;
    c.fillStyle = PALETTE.hex(st.ink);
    c.translate(x0 + 0.5, h - 2.9 - (9.9 * k - s) * 0.12);
    c.rotate(-0.012);
    c.fillText(t, 0, 0);
    c.globalAlpha = 0.35;
    c.fillText(t, 0.05, 0.03);
    c.restore();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(wear, 0, 0);
    return (last = { x0, w, size: s, font: f });
  };
  /* 투명한 몸통에 찍힌 흰 인쇄: 남은 테이프 눈금과 앞면 표시 */
  const shell = () => {
    const s = 10,
      X = (x) => (x + 54) * s,
      Y = (y) => (35.2 - y) * s;
    p.clearRect(0, 0, 1080, 704);
    p.fillStyle = p.strokeStyle = '#fff';
    p.lineWidth = 1.7;
    for (let i = 0; i <= 20; i++) {
      const x = -10 + i,
        l = i % 10 === 0 ? 2.5 : i % 5 === 0 ? 1.9 : 1.2;
      p.beginPath();
      p.moveTo(X(x * 0.82), Y(-12.6));
      p.lineTo(X(x * 0.82), Y(-12.6 + l));
      p.stroke();
    }
    p.font = '500 17px "IBM Plex Mono"';
    p.textAlign = 'center';
    [
      ['100', -8.2],
      ['50', 0],
      ['0', 8.2]
    ].forEach(([t, x]) => p.fillText(t, X(x), Y(-14.7)));
    p.font = '700 34px "NanumSquareRound"';
    p.fillText('A', X(-45.2), Y(5.5));
    p.lineWidth = 3.4;
    p.beginPath();
    p.arc(X(45.2), Y(6.8), 13, 0, 7);
    p.stroke();
    return pv;
  };
  const fonts = (st) => {
    const f = PALETTE.FONT[st.font][0].split(','),
      t = st.text + 'A';
    return Promise.all([
      ...f.map((x) => document.fonts.load(`400 40px ${x}`, t)),
      document.fonts.load('500 20px "IBM Plex Mono"'),
      document.fonts.load('700 20px "NanumSquareRound"', 'A60')
    ]).catch(() => {});
  };
  return {
    draw,
    shell,
    fonts,
    on,
    canvas: cv,
    W,
    H,
    get last() {
      return last;
    },
    MAKER,
    CONTACT
  };
})();
