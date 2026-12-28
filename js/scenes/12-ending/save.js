/* 가져가기: 꾸민 카세트를 세 가지로 만든다. JPG는 하늘 앞에 세운 사진, PNG는 배경 없는 카세트, GIF는 릴이 도는 그림 */
Site.ending.SAVE = (() => {
  'use strict';
  const { CASSETTE, MAKE, GIF } = Site.ending;
  const W = 1080,
    H = 1920,
    S = 1.02,
    BY = 1742,
    MM = 15 * S,
    TOP = BY - 1506 * S,
    CY = (TOP + BY) / 2;
  const img = (s) =>
      new Promise((r) => {
        fetch(s)
          .then((x) => x.blob())
          .then(createImageBitmap)
          .then(r, () => r(null));
      }),
    board = (w, h) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return c;
    },
    breath = () => new Promise((r) => setTimeout(r));
  /* 가장자리가 흐린 그림자. 사파리의 캔버스는 filter를 몰라 그림자가 칼로 자른 듯 나온다.
     그래서 4분의 1로 그린 그림의 점을 가로와 세로로 이웃과 섞어, 어느 브라우저에서나 똑같이 흐리게 한다(9px) */
  const soft = (x, shape, color) => {
    const K = 4,
      R = 9 / K,
      far = Math.ceil(R * 3),
      [w, h] = [W / K + far * 2, H / K + far * 2],      // 화면 밖의 그림자도 가장자리로 번져 들어오게 조금 넓게
      part = Array.from({ length: far * 2 + 1 }, (_, i) => Math.exp(-((i - far) ** 2) / (2 * R * R))),
      all = part.reduce((a, b) => a + b),
      c = board(w, h),
      pen = c.getContext('2d', { willReadFrequently: true });
    pen.setTransform(1 / K, 0, 0, 1 / K, far, far);
    pen.fillStyle = color;
    pen.fill(shape);
    const image = pen.getImageData(0, 0, w, h),
      { data } = image;
    /* 비치는 만큼 곱한 색으로 섞어야 가장자리가 어두워지지 않는다 */
    const mix = (from, step, size, line) => {
      const to = new Float32Array(from.length);
      for (let p = 0; p < w * h; p += 1) {
        const at = line(p);
        for (let d = -far; d <= far; d += 1) {
          if (at + d < 0 || at + d >= size) continue;
          const q = (p + d * step) * 4,
            k = part[d + far] / all;
          for (let n = 0; n < 4; n += 1) to[p * 4 + n] += from[q + n] * k;
        }
      }
      return to;
    };
    const flat = Float32Array.from(data, (v, i) => (i % 4 === 3 ? v : (v * data[i - (i % 4) + 3]) / 255)),
      done = mix(mix(flat, 1, w, (p) => p % w), w, h, (p) => Math.floor(p / w));
    done.forEach((v, i) => { data[i] = i % 4 === 3 ? v : (v * 255) / Math.max(1e-3, done[i - (i % 4) + 3]); });
    pen.putImageData(image, 0, 0);
    x.drawImage(c, -far * K, -far * K, w * K, h * K);
  };
  /* 카세트가 놓일 하늘과 책상, 그림자 */
  const back = async (n0) => {
    const c = board(W, H),
      x = c.getContext('2d'),
      m = n0 ? 'night' : 'day',
      E = 1520;
    const [sky, desk, moon, veil] = await Promise.all([
        img(`images/12-ending/sky-${m}.webp`),
        img(`images/12-ending/desk-${m}.webp`),
        img(`images/12-ending/${n0 ? 'moon' : 'sun'}.webp`),
        img(`images/12-ending/veil-${m}.webp`)
      ]),
      sw = (sky.height * W) / E,
      lay = (i) => x.drawImage(i, sky.width * 0.74 - sw / 2, 0, sw, sky.height, 0, 0, W, E);
    lay(sky);
    if (moon) n0 ? x.drawImage(moon, 260, -320, 1140, 1140) : x.drawImage(moon, 250, -410, 1200, 1200);
    lay(veil);
    x.drawImage(desk, desk.width * 0.1, 0, desk.width * 0.6, desk.height, 0, E, W, H - E);
    /* 밤은 앞 등불이라 뒤로, 낮은 뒤쪽 해라 앞으로 그림자가 진다 */
    const hw = 479 * S,
      k = n0 ? 210 : -120,
      to = n0 ? E + 6 : BY + 112;
    let dye = '#000';
    if (!n0) {
      dye = x.createLinearGradient(0, BY, 0, to);
      dye.addColorStop(0, 'rgba(64,22,92,.6)');
      dye.addColorStop(1, 'rgba(150,40,110,0)');
    }
    const long = new Path2D();
    long.moveTo(W / 2 - hw + 8, BY - 6);
    long.lineTo(W / 2 + hw - 8, BY - 6);
    long.lineTo(W / 2 + hw + k, to);
    long.lineTo(W / 2 - hw + k, to);
    const foot = new Path2D();
    foot.ellipse(W / 2, BY + 2, hw, 15, 0, 0, 7);
    soft(x, long, dye);
    soft(x, foot, dye);
    return c;
  };
  /* 책상에 세로로 선 카세트 */
  const stand = (x, t) => {
    const w = 108 * MM,
      h = (w * t.height) / t.width;
    x.save();
    x.translate(W / 2, CY);
    x.rotate(Math.PI / 2);
    x.drawImage(t, -w / 2, -h / 2, w, h);
    x.restore();
  };
  /* 오래된 사진처럼: 옅은 알갱이와 가장자리의 바랜 빛 */
  const film = (n0, power) => {
    const n = board(256, 256),
      y = n.getContext('2d'),
      d = y.createImageData(256, 256);
    for (let i = 0; i < d.data.length; i += 4) {
      d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() * 255;
      d.data[i + 3] = power;
    }
    y.putImageData(d, 0, 0);
    return (x) => {
      x.globalCompositeOperation = 'overlay';
      x.fillStyle = x.createPattern(n, 'repeat');
      x.fillRect(0, 0, W, H);
      x.globalCompositeOperation = 'source-over';
      const q = x.createRadialGradient(830, n0 ? 250 : 190, 0, 830, n0 ? 250 : 190, 1500);
      (n0
        ? [
            [0, '255,200,128,.12'],
            [0.14, '240,170,110,.10'],
            [0.36, '110,130,198,.06'],
            [1, '95,127,196,0']
          ]
        : [
            [0, '255,238,206,.26'],
            [0.16, '255,226,190,.17'],
            [0.38, '214,216,214,.085'],
            [1, '169,211,236,0']
          ]
      ).forEach(([p, c]) => q.addColorStop(p, `rgba(${c})`));
      x.fillStyle = q;
      x.fillRect(0, 0, W, H);
    };
  };
  const poster = async () => {
    await MAKE.paint();
    const n0 = Site.theme.dark,
      t = CASSETTE.shot(true),
      c = await back(n0),
      x = c.getContext('2d');
    stand(x, t);
    film(n0, 26)(x);
    return c;
  };
  /* 영상에 쓸 하늘과 빛. 알갱이는 하늘에 한 번 구워 두고, 해와 달의 빛만 카세트 위에 겹친다 */
  const scene = async () => {
    await MAKE.paint();
    const n0 = Site.theme.dark,
      b = await back(n0),
      l = board(W / 4, H / 4),
      x = l.getContext('2d');
    x.scale(0.25, 0.25);
    film(n0, 0)(x);
    return { width: W, height: H, back: b, light: l, stand };
  };
  const blob = (c, type, q) => new Promise((r, no) => c.toBlob((b) => (b ? r(b) : no(new Error('그림을 만들지 못함'))), type, q));
  const jpg = async () => blob(await poster(), 'image/jpeg', 0.93);
  const png = async () => {
    await MAKE.paint();
    return blob(CASSETTE.shot(), 'image/png');
  };
  /* 릴이 한 바퀴 도는 동안을 찍는다. 첫 장만 전체를 담고, 다음 장부터는 두 릴이 든 칸에서 움직인 점만 담아 가볍게 한다 */
  const gif = async (step) => {
    await MAKE.paint();
    const n0 = Site.theme.dark,
      G = 720,
      K = G / W,
      T = H * K,
      N = 44,
      c = board(G, T),
      x = c.getContext('2d', { willReadFrequently: true }),
      b = await back(n0),
      glow = film(n0, 14),
      wide = Math.round(108 * MM * K),
      r = Math.ceil(10.7 * MM * K),
      far = Math.ceil(21.25 * MM * K),
      spot = [Math.round((W / 2 - 1.2 * MM) * K) - r, Math.round(CY * K) - far - r, r * 2, (far + r) * 2];
    const shots = (i, n) =>
        CASSETTE.stills(
          wide,
          Array.from({ length: n }, (_, j) => (-(i + j) / N) * Math.PI * 2),
          0,
          1
        ),
      shoot = (t, box) => {
        x.save();
        x.beginPath();
        x.rect(...box);
        x.clip();
        x.setTransform(K, 0, 0, K, 0, 0);
        x.drawImage(b, 0, 0);
        stand(x, t);
        glow(x);
        x.restore();
        return x.getImageData(...box).data;
      };
    const all = [0, 0, G, T],
      one = shoot(shots(0, 1)[0], all);
    let was = x.getImageData(...spot).data;
    const pal = GIF.palette([one, was, was]),
      map = GIF.mapper(pal),
      g = GIF.start(G, T, pal, 7);
    await breath();
    g.add(map(one, G, T), ...all);
    for (let i = 1; i < N; i += 4) {
      await breath();
      for (const t of shots(i, Math.min(4, N - i))) {
        const d = shoot(t, spot);
        g.add(map(d, spot[2], spot[3], was), ...spot);
        was = d;
        await breath();
      }
      if (step) step(Math.min(1, (i + 4) / N));
    }
    return new Blob([g.end()], { type: 'image/gif' });
  };
  /* 고르기 창에 넣을 작은 그림: 저장될 모습 그대로를 줄여서 보여 준다 */
  const small = async (jpgC, pngC, gifC) => {
    await MAKE.paint();
    const w = jpgC.width,
      h = jpgC.height,
      K = w / W,
      b = await back(Site.theme.dark),
      n = 24,
      set = CASSETTE.stills(
        Math.round(108 * MM * K),
        Array.from({ length: n }, (_, i) => (-i / n) * Math.PI * 2),
        0,
        1
      ),
      set2 = CASSETTE.stills(w - 16, [0])[0];
    const put = (c, t) => {
      const x = c.getContext('2d');
      x.save();
      x.scale(K, K);
      x.translate(0, h / K - H + 40);
      x.drawImage(b, 0, 0);
      stand(x, t);
      x.restore();
    };
    put(jpgC, set[0]);
    put(gifC, set[0]);
    const y = pngC.getContext('2d');
    y.clearRect(0, 0, w, h);
    y.drawImage(set2, 8, (h - set2.height) / 2);
    let i = 0;
    return () => put(gifC, set[(i = (i + 1) % n)]);
  };
  return { poster, small, scene, make: { jpg, png, gif } };
})();
