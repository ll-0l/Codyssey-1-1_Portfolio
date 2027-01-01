/* 4번 도면. 처음에는 모눈만 있는 종이에 컵이 반만 서 있다. 종이를 문지르면 지나간 자리의 선이 그려지고 컵의 나머지 반도 철사로 선다.
   다 그려지면 철사 반쪽이 흙으로 채워지고, 그 컵이 부품으로 좌라락 펼쳐져 분해도가 된 뒤 문장이 나온다(연속 그림은 js/core/unfold.js).
   컵을 누르면 부품이 도로 합쳐지고 바닥이 열려 다음 장면으로 간다(이음 45).
   확정된 그림 위에 선을 지운 그림을 덮어 두고 문지른 자리를 벗겨 내는 방식이다. 순서는 js/core/touch.js가 맡는다 */
(() => {
  'use strict';
  const el = document.getElementById('scene-4');
  const pad = document.getElementById('four-paper');
  const cover = document.getElementById('four-blank');
  const shine = document.getElementById('four-glow');
  const sheet = document.getElementById('four-open');
  if (!el || !pad || !cover || !shine || !sheet || !Site.unfold) return;
  const view = el.querySelector('.view');
  const reel = Site.unfold.make(view, sheet, { set: 'open', middle: 0 });
  /* box: 덮는 그림의 자리(그림 상자의 비율로 x, y, 너비, 높이). brush: 붓의 반지름(상자 너비의 비율)
     path: 손이 없을 때 선이 저절로 그려지는 길. cup: 누르면 다음으로 가는, 펼쳐진 컵의 자리(가운데 x, y와 반지름 x, y) */
  const SPOT = {
    wide: { box: [0.27, 0.34, 0.60, 0.66], brush: 0.075, cup: [0.71, 0.55, 0.18, 0.46],
      path: [[0.30, 0.62], [0.34, 0.74], [0.46, 0.66], [0.42, 0.55], [0.36, 0.86], [0.38, 0.96], [0.56, 0.97], [0.74, 0.97], [0.85, 0.92], [0.72, 0.84], [0.58, 0.93], [0.50, 0.84], [0.60, 0.76], [0.50, 0.68], [0.60, 0.60], [0.50, 0.52], [0.60, 0.46], [0.52, 0.38], [0.68, 0.37]] },
    tall: { box: [0, 0.40, 1, 0.45], brush: 0.11, cup: [0.55, 0.52, 0.34, 0.24],
      path: [[0.08, 0.55], [0.16, 0.62], [0.30, 0.56], [0.14, 0.68], [0.36, 0.72], [0.62, 0.72], [0.86, 0.68], [0.66, 0.66], [0.40, 0.66], [0.30, 0.62], [0.48, 0.58], [0.30, 0.54], [0.48, 0.50], [0.30, 0.47], [0.50, 0.44], [0.62, 0.43]] }
  };
  /* 시범에서 빛이 지그재그로 문지르는 길. 컵의 없는 반쪽 위를 지난다. 빛만 움직이고 선은 나오지 않는다. 선은 방문자가 문질러야 나온다 */
  const TRIAL = { wide: [[0.49, 0.88], [0.62, 0.85], [0.49, 0.80], [0.62, 0.76]], tall: [[0.28, 0.625], [0.50, 0.605], [0.29, 0.575], [0.51, 0.55]] };
  const HAND = 0.6;                         // 손이 그을 때의 붓. 한 번에 다 나타나지 않고 문지른 만큼 나타나게 가늘다
  const WIPE = 0.72;                        // 이만큼 그리면 남은 자리로 저절로 번져 나간다
  const clamp = (value) => Math.min(1, Math.max(0, value));
  const ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
  const blank = cover.getContext('2d');
  const glow = shine.getContext('2d');
  const warm = document.createElement('canvas');      // 방금 그린 자리의 온기. 식으면서 빛이 사라진다
  const heat = warm.getContext('2d');
  const pictures = new Map();
  let kind = '';
  let theme = '';
  let tip = null;        // 마지막 붓끝(덮은 그림 안의 비율)
  let drawn = 0;         // 저절로 그려진 길
  let wide = 0;          // 번져 나간 만큼
  let bare = false;      // 덮개가 다 벗겨졌나
  let hot = 0;           // 남은 온기
  const was = document.createElement('canvas');      // 도로 덮기 시작할 때의 모습
  let held = false;      // 도로 덮는 중인가
  let from = 1;          // 도로 덮기 시작할 때 자라 있던 만큼

  const art = () => (getComputedStyle(view).getPropertyValue('--art').trim() === 'tall' ? 'tall' : 'wide');
  const load = (name) => {
    if (!pictures.has(name)) {
      const img = new Image();
      img.src = `images/04-design/${name}.webp`;
      pictures.set(name, img);
      img.decode().then(() => Site.stage.redraw(), () => {});
    }
    const img = pictures.get(name);
    return img.complete && img.naturalWidth ? img : null;
  };
  const both = () => { const [a, t] = [art(), Site.theme.dark ? 'night' : 'day']; return [a, t, load(`blank-${a}-${t}`), load(`ink-${a}`)]; };

  /* 덮개를 처음처럼 덮는다. left: 그려 둔 선이 아직 남아 있는 만큼(1에서 0으로).
     덮는 그림은 가장자리가 비쳐서 그 위에 겹쳐 그리면 선이 남고 낮의 조각도 밤에 남는다. 늘 지우고 새로 그린다 */
  const lay = (a, t, picture, left = 0) => {
    if (cover.width !== picture.naturalWidth || cover.height !== picture.naturalHeight) Object.assign(cover, { width: picture.naturalWidth, height: picture.naturalHeight });
    if (left > 0 && !held) {
      held = true;
      Object.assign(was, { width: cover.width, height: cover.height });
      was.getContext('2d').drawImage(cover, 0, 0);
    }
    blank.globalCompositeOperation = 'source-over';
    blank.clearRect(0, 0, cover.width, cover.height);
    if (left > 0) { blank.globalAlpha = left; blank.drawImage(was, 0, 0); blank.globalCompositeOperation = 'lighter'; } else held = false;
    blank.globalAlpha = 1 - left;
    blank.drawImage(picture, 0, 0);
    blank.globalAlpha = 1;
    blank.globalCompositeOperation = 'source-over';
    [kind, theme] = [a, t];
    bare = false;
  };
  const fit = (a) => {
    const [x, y, w, h] = SPOT[a].box;
    [cover, shine].forEach((one) => { ['--x', '--y', '--w', '--h'].forEach((name, i) => one.style.setProperty(name, `${[x, y, w, h][i] * 100}%`)); });
    Object.assign(shine, { width: Math.round(cover.width / 2), height: Math.round(cover.height / 2) });
    Object.assign(warm, { width: Math.round(cover.width / 8), height: Math.round(cover.height / 8) });
  };
  const blot = (pen, canvas, x, y, r, color, power) => {
    const paint = pen.createRadialGradient(x, y, r * 0.25, x, y, r);
    paint.addColorStop(0, `rgba(${color},${power})`);
    paint.addColorStop(1, `rgba(${color},0)`);
    pen.fillStyle = paint;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const warmUp = (x, y, r, power) => { blot(heat, warm, x * warm.width, y * warm.height, r * warm.width, '255,255,255', power); hot = 1; };
  /* 한 점에서 다음 점까지 붓으로 벗긴다 */
  const stroke = ([x0, y0], [x1, y1], r) => {
    const long = Math.hypot((x1 - x0) * cover.width, (y1 - y0) * cover.height);
    const n = Math.max(1, Math.ceil(long / (r * cover.width * 0.3)));
    blank.globalCompositeOperation = 'destination-out';
    for (let i = 1; i <= n; i += 1) {
      const [x, y] = [x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n];
      blot(blank, cover, x * cover.width, y * cover.height, r * cover.width, '0,0,0', 0.9);
      if (i % 2 === 0 || i === n) warmUp(x, y, r * 1.1, 0.8);
    }
    tip = [x1, y1];
  };
  const along = (path, s) => {
    const t = clamp(s) * (path.length - 1);
    const i = Math.min(path.length - 2, Math.floor(t));
    return path[i].map((v, n) => v + (path[i + 1][n] - v) * (t - i));
  };
  const outside = ([x, y]) => {           // 그림 안의 점을 만지는 자리(pad) 안의 비율로
    const [p, v] = [pad.getBoundingClientRect(), view.getBoundingClientRect()];
    return [(v.left + x * v.width - p.left) / p.width, (v.top + y * v.height - p.top) / p.height];
  };
  const inside = (box, [x, y]) => [(x - box[0]) / box[2], (y - box[1]) / box[3]];

  const light = (a, ink, dt) => {
    if (hot <= 0.01) { if (!shine.hidden) { shine.hidden = true; heat.clearRect(0, 0, warm.width, warm.height); } return; }
    shine.hidden = false;
    hot -= dt * 0.7;
    glow.globalCompositeOperation = 'copy';
    glow.drawImage(ink, 0, 0, shine.width, shine.height);
    glow.globalCompositeOperation = 'destination-in';
    glow.drawImage(warm, 0, 0, shine.width, shine.height);
    heat.globalCompositeOperation = 'destination-out';
    heat.fillStyle = `rgba(0,0,0,${Math.min(1, dt * 2.4)})`;
    heat.fillRect(0, 0, warm.width, warm.height);
    heat.globalCompositeOperation = 'source-over';
  };

  /* 손이 지나간 자리를 바로 벗긴다. 연필(pencil.js)이 그 자리를 따라다니며 선을 긋는다 */
  let hand = [];
  let finger = false;                       // 손가락으로 만지는 중. 심이 손가락에 가리지 않게 조금 위에서 긋는다
  pad.addEventListener('pointerdown', (event) => { finger = event.pointerType === 'touch'; });
  pad.addEventListener('pointermove', (event) => { finger = event.pointerType === 'touch'; });
  const OVER = [-0.035, -0.035];
  const pencil = Site.pencil(view, pad);
  let going = false;                        // 연필이 손을 따라 움직이고 있나
  let since = 9;                            // 손이 마지막으로 그은 지(초). 화면이 손의 소식보다 자주 그려지는 기기에서도 소리가 끊기지 않게 잠깐은 이어 준다
  let side = 0;                             // 그 자리(왼쪽 -1, 오른쪽 1)
  const LINGER = 0.1;
  const REST = 0.3;                         // 손이 이만큼(초) 멈추면 연필이 저절로 긋는 길로 옮겨 간다
  const seat = (x, y) => {
    const [p, v] = [pad.getBoundingClientRect(), view.getBoundingClientRect()];
    return [(p.left + x * p.width - v.left) / v.width, (p.top + y * p.height - v.top) / v.height];
  };
  const nib = (x, y) => seat(x, y).map((v, i) => v + (finger ? OVER[i] : 0));

  const touch = Site.touch(el, {
    pad,
    reach: 2.8,
    strokes: 2,              // 두 번 슥슥 그으면 나머지는 저절로 그려진다
    more: Infinity,          // 문지르기만으로는 넘어가지 않는다. 컵을 누르거나 스크롤한다
    fast: 0.36,
    rush: 1.25,              // 나머지 선은 1초 안에 좌르륵 그려진다
    dive: 3600,
    ready: () => { const [, , picture, ink] = both(); return Boolean(picture && ink && reel.ready()); },
    after: 1.5,              // 철사 반쪽이 채워지고 부품으로 펼쳐지는 때(초)
    trial: 0,
    path(x, far) {
      const { path } = SPOT[art()];
      return outside(far ? along(path, far * 1.04) : along(TRIAL[art()], x));
    },
    press({ x, y }) {
      const { cup } = SPOT[art()];
      const [u, v] = seat(x, y);
      return Math.hypot((u - cup[0]) / cup[2], (v - cup[1]) / cup[3]) < 1;
    },
    move([x, y], [a, b], box, demo) {
      if (demo) return 0;
      hand.push([nib(a, b), nib(x, y)]);
      return Math.hypot(x - a, (y - b) * box.height / box.width);
    },
    paint(far, dt, speed, { before, now, led, bloom }) {
      reel.show(far, bloom, dt);
      const apart = Math.max(0, bloom * 7 - 1) / 6;                                  // 앞의 7분의 1은 철사 쪽이 흙으로 채워지고, 그다음 갈라진다
      el.classList.toggle('blooming', bloom > 0);
      Site.feel?.burst('parts', apart && 0.02 + 0.98 * apart);
      if (bloom > 0) hot -= dt * 2.5;        // 펼쳐지기 시작하면 그은 선의 빛을 서둘러 거둔다
      const [a, t, picture, ink] = both();
      const { box, brush, path, cup } = SPOT[a];
      pencil.dress(a, t);
      if (kind !== a || theme !== t) {
        lay(a, t, picture);
        fit(a);
        if (far >= 1) { blank.clearRect(0, 0, cover.width, cover.height); bare = true; }
        else drawn = wide = 0;
      }
      const r = brush / box[2];
      const pen = r * HAND;
      if (far <= 0) { if (before > 0 || drawn || wide || tip) { lay(a, t, picture); drawn = wide = 0; tip = null; } }
      else if (far < before) { if (!held) from = before; lay(a, t, picture, clamp(1 - (1 - far / from) * 1.4)); drawn = Math.min(drawn, far); wide = 0; }
      else {
        held = false;
        if (hand.length) pencil.to(hand.at(-1)[1]);
        /* 다 그린 뒤에는 긋지 않는다. 그으면 펼쳐진 그림 위로 도면의 선이 손을 따라 다시 비친다 */
        if (!bare) hand.forEach(([from, to]) => stroke(inside(box, from), inside(box, to), pen));
        /* 스크롤이나 시간이 키운 만큼은 길을 따라 저절로 그린다. 손으로 키울 때는 손이 지나간 자리만 그려진다 */
        if (!led) drawn = Math.max(drawn, far);
        if (far > before && led) {
          const next = Math.max(drawn, far * 1.04);
          for (let s = drawn; s < next; s += 0.006) stroke(inside(box, along(path, s)), inside(box, along(path, Math.min(next, s + 0.006))), r * 1.15);
          drawn = next;
          if (since > REST) pencil.to(along(path, Math.min(1, next)));      // 저절로 그려질 때는 연필이 길을 따라 긋는다. 손이 아직 움직이면 손을 따른다
        }
        if (far > WIPE && !bare) {
          const k = ease((far - WIPE) / (1 - WIPE));
          const [x, y] = tip ?? [0.5, 0.6];
          const R = k * 1.35;
          blank.globalCompositeOperation = 'destination-out';
          blank.fillStyle = '#000';
          blank.beginPath();
          blank.arc(x * cover.width, y * cover.height, Math.max(0, R - 0.1) * cover.width, 0, Math.PI * 2);
          blank.fill();
          blot(blank, cover, x * cover.width, y * cover.height, Math.max(0.02, R) * cover.width, '0,0,0', 0.9);
          if (R > wide + 0.01) {
            heat.lineWidth = 0.12 * warm.width;
            heat.strokeStyle = 'rgba(255,255,255,.5)';
            heat.beginPath();
            heat.arc(x * warm.width, y * warm.height, R * warm.width, 0, Math.PI * 2);
            heat.stroke();
            hot = 1;
            wide = R;
          }
          if (far >= 1) { blank.clearRect(0, 0, cover.width, cover.height); bare = true; }
        }
      }
      if (far > WIPE || far < before || now.in < 1) pencil.drop();
      if (now.out > 0 || now.in < 1) pencil.hide();
      const pace = pencil.step(a, dt);
      if (pencil.held) el.classList.add('handled');      // 연필을 쥔 동안에는 마법의 빛이 ㅇ을 거두어 심이 보이게
      since = hand.length ? 0 : since + dt;
      if (hand.length) side = hand.at(-1)[1][0] * 2 - 1;
      if (since < LINGER && far <= WIPE && now.in === 1) { Site.feel?.flow?.('pencil', pace / box[2], side); going = true; }
      else if (going) { Site.feel?.flow?.('pencil', 0, 0); going = false; }
      hand = [];
      cover.hidden = bare || now.out > 0;
      if (now.out > 0) hot = 0;
      light(a, ink, dt);
    }
  });
  if (!touch) return;
  let come = false;          // 가까이 온 적이 있나. 그 전에는 받지 않는다
  Site.stage.near(el, () => { come = true; both(); reel.load(); });
  Site.stage.far(el, () => reel.keep(false), () => { reel.load(); reel.keep(true, touch.far); });
  /* 낮밤이나 화면 모양이 바뀌면 쓸 묶음도 바뀐다 */
  const turn = () => {
    if (!come) return;
    reel.load();
    reel.keep(true, touch.far);
    reel.show(touch.far, touch.bloom, 0);
  };
  document.addEventListener('site:theme', turn);
  Site.stage.size(turn);
})();
