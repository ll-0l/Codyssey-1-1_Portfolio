/* 10번에서 11번으로 넘어가는 이음의 그림. wind.js가 진행률을 주면(draw) 캔버스 하나에 그린다.
   묶음(images/joins/1011-*.bin)의 서른여섯 장을 차례로 놓되, 첫 장은 10번 렌즈의 자리에, 마지막 장은 11번 카세트의 자리에 맞춘다.
   그림보다 넓은 화면의 둘레는 벽과 필름을 이어 그리고, 렌즈에 다른 작품이 있었으면 그 작품이 감기게 그린다 */
(() => {
  'use strict';
  const page = document.documentElement;
  const reel = document.getElementById('scene-10');
  const desk = document.getElementById('scene-11');
  if (!reel || !desk) return;
  const upright = matchMedia('(max-aspect-ratio: 1/1)');
  const { strip } = Site.film;

  const LAST = 35;
  /* 그림 속 렌즈(첫 장)와 카세트(마지막 장)의 자리, 그림의 화소 */
  const ART = {
    wide: { size: [1280, 800], lens: [640, 364, 416], tape: [330, 278, 620], film: [208, 505] },
    tall: { size: [780, 1688], lens: [390, 900, 413.4], tape: [90.8, 541, 598.4], film: [100, 695] }
  };
  /* 그림 밖은 10번의 진짜 화면을 찍어 이어 그린다. 장마다 테의 크기와, 화면 끝에서 그림 끝까지 필름이 남은 길이.
     처음 두 장(BEFORE)은 10번과 같은 모습이라, 그림 대신 찍어 둔 화면을 그대로 보인다 */
  const BEFORE = 2;
  /* 세로 그림에서 창에서 든 둥근 빛: 가운데의 x와 가장자리가 번지는 폭, 그리고 9번 장(까지)부터 25번 장(부터)까지 장마다 잰 가운데의 y와 반지름 */
  const SPOT = { x: 607, soft: 19, at: [[733, 298], [730, 296], [721, 293], [716, 291], [710, 289], [699, 285], [694, 283], [688, 281], [676, 276], [670, 274], [658, 270], [653, 268], [648, 266], [637, 262], [631, 261], [624, 259], [617, 258]] };
  /* 그 빛의 색과 위아래 벽의 색: 9번 장까지, 25번 장부터 */
  const GLOW = {
    day: { top: [[205, 123, 128], [188, 111, 121]], foot: [[202, 123, 129], [206, 130, 138]], light: [[232, 191, 155], [240, 209, 162]] },
    night: { top: [[65, 21, 69], [67, 25, 71]], foot: [[75, 27, 73], [90, 39, 83]], light: [[218, 161, 89], [207, 152, 104]] }
  };
  const RIM = [[1, 0], [1, 0], [1, 0.42], [0.995, 0], [0.976, 0], [0.904, 0]];
  /* 렌즈 속 작품이 감기는 동안(0~8번 장): 그림 속에서 작품이 보이는 반지름, 커지는 배율, 가장자리와 가운데가 도는 각도 */
  const CURL = [[346, 1, 0, 0], [346, 1, 0, 0.03], [346, 1, 0.05, 0.3], [344, 1, 0.3, 1], [340, 1, 0.6, 2], [240, 0.96, 2.2, 4.4], [180, 0.8, 3.7, 6.6], [122, 0.62, 5.3, 9], [28, 0.3, 7, 11.5]];
  const HOLD = RIM.length / LAST;       // 테가 그림 안에 다 들어오는 때의 진행률
  const REACH = CURL[0][0] / ART.wide.lens[2];   // 렌즈 반지름에 견준, 오려 둘 반지름
  const RINGS = 40;
  const DISC = 560;                     // 찍어 둔 작품의 크기(화소)
  const PRINTED = 'kimi';               // 그림에 찍힌 마지막 작품. 다른 작품이면 찍어 둔 모습으로 바꿔 그린다

  const clamp = (x) => Math.min(1, Math.max(0, x));
  const smooth = (x) => x * x * (3 - 2 * x);
  const canvas = document.createElement('canvas');
  const pen = canvas.getContext('2d');
  let place = null;                     // 이음이 시작될 때 잰 자리. null이면 다시 잰다
  let shot = null;                      // 찍어 둔 10번 화면
  let wall = null;                      // 찍어 둔 화면에서 벽만 남긴 것
  let disc = null;                      // 찍어 둔 렌즈 속 작품 { still, curled: [] }

  /* ---------- 묶음 ---------- */
  const kind = () => (upright.matches ? 'tall' : 'wide');
  const sets = (reel.dataset.filmSets ?? '').split(' ');
  const name = () => {                  // 지금 화면 모양과 낮밤의 묶음. 없으면 ''
    const one = `${kind()}-${Site.theme.dark ? 'night' : 'day'}`;
    return sets.includes(one) ? `1011-${one}` : '';
  };
  const pack = () => { const one = strip.get(name()); return one?.frames ? one : null; };   // 다 받은 묶음만
  const work = () => [...reel.querySelectorAll('.reel-list button')].findIndex((one) => one.getAttribute('aria-current') === 'true');
  let works = [];
  Site.works.ready.then((all) => { works = all; }).catch(() => {});
  const last = () => works[work()]?.id;
  const load = () => strip.load(name());
  const keep = (use) => strip.keep('1011', sets, use ? name() : '', reel.getBoundingClientRect().bottom < innerHeight);   // 쓸 묶음만 풀어 둔다. use가 false면 모두 내려놓는다

  /* ---------- 재기 ---------- */
  const spot = (el, home) => {          // 나타나기(translate)와 상관없는 제자리
    let [x, y] = [0, 0];
    for (let one = el; one && one !== home; one = one.offsetParent) { x += one.offsetLeft; y += one.offsetTop; }
    return { x, y, w: el.offsetWidth };
  };
  const read = () => {
    const { size: [wide, high], lens: glass, tape } = ART[kind()];
    const [x, y, r] = lens();
    const deck = [...desk.querySelectorAll('.deck3d, .shell')].find((el) => el.offsetWidth);
    const W = canvas.offsetWidth;
    const near = Math.min(W * 0.76, 620);
    const end = deck ? spot(deck, desk) : { x: (W - near) / 2, y: 270, w: near };
    const seat = (scale, [ax, ay], bx, by) => [bx - ax * scale, by - ay * scale, wide * scale, high * scale];
    place = { W, H: canvas.offsetHeight, start: seat(r / glass[2], glass, x, y), end: seat(end.w / tape[2], tape, end.x, end.y) };
  };

  /* ---------- 찍어 둔 10번 ---------- */
  const sheet = (wide, high = wide) => Object.assign(document.createElement('canvas'), { width: wide, height: high });
  const lens = () => {
    const css = getComputedStyle(page);
    return ['x', 'y', 'r'].map((key) => parseFloat(css.getPropertyValue(`--lens-${key}`)));
  };
  const shoot = () => {
    const shown = Site.reel.shoot();
    const copy = sheet(shown.width, shown.height);
    copy.getContext('2d').drawImage(shown, 0, 0);
    return copy;
  };
  /* 렌즈 둘레의 검은 안쪽까지 오려 둔다 */
  const cut = () => {
    const [x, y, r] = lens().map((value) => value * shot.width / place.W);
    const part = r * REACH;
    const still = sheet(DISC);
    still.getContext('2d').drawImage(shot, x - part, y - part, part * 2, part * 2, 0, 0, DISC, DISC);
    return { still, curled: [] };
  };
  /* 가운데로 갈수록 더 도는 고리들로 나눠 그린다. 장마다 한 번만 */
  const curl = (index) => {
    disc.curled[index] ??= (() => {
      const [seen, grow, rim, core] = CURL[index];
      const made = sheet(DISC);
      const ink = made.getContext('2d');
      const half = DISC / 2;
      ink.translate(half, half);
      for (let i = RINGS; i > 0; i -= 1) {
        const far = i / RINGS;
        ink.save();
        ink.beginPath();
        ink.arc(0, 0, half * far, 0, Math.PI * 2);
        ink.clip();
        ink.rotate(rim + (core - rim) * (1 - far) ** 1.4);
        ink.scale(grow, grow);
        ink.drawImage(disc.still, -half, -half);
        ink.restore();
      }
      /* 테이프가 감긴 만큼 가장자리부터 부드럽게 오려 낸다 */
      const reach = seen / CURL[0][0];
      const mask = ink.createRadialGradient(0, 0, 0, 0, 0, half * reach);
      mask.addColorStop(Math.max(0, 1 - (reach < 0.9 ? 0.1 : 0.015) / reach), '#000');
      mask.addColorStop(1, 'transparent');
      ink.globalCompositeOperation = 'destination-in';
      ink.fillStyle = mask;
      ink.fillRect(-half, -half, DISC, DISC);
      return made;
    })();
    return disc.curled[index];
  };

  /* ---------- 그리기 ---------- */
  /* 그림의 가장자리(벽만 있는 띠)를 뒤집어 화면 끝까지 늘인다. 벽은 고르게 번진 색이라 늘여도 티가 나지 않는다.
     한 방향을 앞의 빈 곳, 그림, 뒤의 빈 곳으로 나눈다. at과 long은 화면의 자리, from과 take는 그림의 자리 */
  const split = (start, size, room, length, share) => [
    { at: 0, long: start, from: 0, take: length * share, turned: true },
    { at: start, long: size, from: 0, take: length },
    { at: start + size, long: room - start - size, from: length * (1 - share), take: length * share, turned: true }
  ].filter(({ long }) => long > 0);
  /* 띠를 그대로 늘이면 종이 결이 줄무늬가 되므로, 작게 줄여 결을 고른 뒤에 늘인다. 장마다 한 번만 */
  const plain = new WeakMap();
  const even = (picture) => {
    if (!plain.has(picture)) {
      const small = sheet(picture.width / 20, picture.height / 20);
      const ink = small.getContext('2d');
      ink.imageSmoothingQuality = 'high';
      ink.drawImage(picture, 0, 0, small.width, small.height);
      plain.set(picture, small);
    }
    return plain.get(picture);
  };
  const fill = (picture, [x, y, w, h]) => {
    const wall = even(picture);
    const across = split(x, w, place.W, wall.width, 0.04);
    const down = split(y, h, place.H, wall.height, 0.02);
    across.forEach((a) => down.forEach((b) => {
      if (!a.turned && !b.turned) return;               // 가운데는 그림이 놓일 자리
      pen.save();
      pen.translate(a.at + (a.turned ? a.long : 0), b.at + (b.turned ? b.long : 0));
      pen.scale(a.turned ? -1 : 1, b.turned ? -1 : 1);
      pen.drawImage(wall, a.from, b.from, a.take, b.take, 0, 0, a.long + 0.5, b.long + 0.5);
      pen.restore();
    }));
  };
  /* 세로 그림은 창에서 든 둥근 빛의 오른쪽이 잘려 있다. 그림 밖의 벽에 나머지를 이어 그린다 */
  const glow = (at, [x, y, w, h]) => {
    const scale = w / ART.tall.size[0];
    const k = clamp((at - 9) / 16);
    const mix = (one, two, clear = '') => `rgb(${one.map((value, i) => Math.round(value + (two[i] - value) * k)).join()}${clear})`;
    const [cx, cy, r, blur] = [SPOT.x, ...SPOT.at[Math.round(k * 16)], SPOT.soft].map((value) => value * scale);
    const reach = Math.sqrt(r * r - (w * 0.95 - cx) ** 2) + 30 * scale;   // 뒤집어 늘인 띠에서 빛이 닿는 위아래
    const [left, wide] = [x + w - 1, place.W - x - w + 1];
    if (wide <= 1) return;
    const wall = pen.createLinearGradient(0, y + cy - reach, 0, y + cy + reach);
    const { top, foot, light } = GLOW[Site.theme.dark ? 'night' : 'day'];
    wall.addColorStop(0, mix(...top));
    wall.addColorStop(1, mix(...foot));
    pen.fillStyle = wall;
    pen.fillRect(left, y + cy - reach, wide, reach * 2);
    const round = pen.createRadialGradient(x + cx, y + cy, 0, x + cx, y + cy, r + blur / 2);
    round.addColorStop((r - blur / 2) / (r + blur / 2), mix(...light));
    round.addColorStop(1, mix(...light, ',0'));
    pen.fillStyle = round;
    pen.fillRect(left, y + cy - reach, wide, reach * 2);
  };
  /* 그림이 다 덮지 못하는 둘레: 벽을 채우고, 처음 몇 장은 찍어 둔 화면에서 테와 필름을 이어 그린다 */
  const around = (at, wall, seat) => {
    const { W, H } = place;
    fill(wall, seat);
    pen.drawImage(wall, ...seat);                        // 끝을 비운 장(soft) 밑에 깔릴 벽
    if (kind() === 'tall') glow(at, seat);
    if (at >= RIM.length) return;
    const { size, film: [low, high] } = ART[kind()];
    const [x, y, r] = lens();
    const [rim, left] = RIM[at];
    const scale = seat[2] / size[0];
    const [cx, cy] = ART[kind()].lens.map((value, i) => seat[i] + value * scale);
    const grow = rim * scale * ART[kind()].lens[2] / r;
    const lay = () => pen.drawImage(shot, cx - x * grow, cy - y * grow, W * grow, H * grow);
    pen.save();
    pen.beginPath();
    pen.arc(cx, cy, r * grow * 1.012, 0, Math.PI * 2);
    if (left) {
      const [far, wide] = [Math.max(W, H) * left, (high - low) * scale];
      if (kind() === 'wide') pen.rect(seat[0] - far, seat[1] + low * scale, seat[2] + far * 2, wide);
      else pen.rect(seat[0] + low * scale, seat[1] - far, wide, seat[3] + far * 2);
    }
    pen.clip();
    lay();
    pen.restore();
  };
  /* 찍어 둔 화면의 벽만 남긴 것: 렌즈와 필름이 지나는 띠를 부드럽게 오려 낸다 */
  const bare = () => {
    const made = sheet(shot.width, shot.height);
    const ink = made.getContext('2d');
    const by = shot.width / place.W;
    const [x, y, r] = lens();
    const { lens: glass, film } = ART[kind()];
    const [low, high] = film.map((edge) => (edge - glass[kind() === 'wide' ? 1 : 0]) * r / glass[2]);
    ink.drawImage(shot, 0, 0);
    ink.scale(by, by);
    ink.globalCompositeOperation = 'destination-out';
    const ring = ink.createRadialGradient(x, y, r * 0.98, x, y, r * 1.03);
    ring.addColorStop(0, '#000');
    ring.addColorStop(1, 'transparent');
    ink.fillStyle = ring;
    ink.fillRect(x - r * 1.03, y - r * 1.03, r * 2.06, r * 2.06);
    const [from, to] = [low - r * 0.2, high + r * 0.35];         // 필름의 그림자까지
    const band = kind() === 'wide' ? ink.createLinearGradient(0, y + from, 0, y + to) : ink.createLinearGradient(x + from, 0, x + to, 0);
    const at = (value) => (value - from) / (to - from);
    [[0, 'transparent'], [at(low), '#000'], [at(high + r * 0.1), '#000'], [1, 'transparent']].forEach((stop) => band.addColorStop(...stop));
    ink.fillStyle = band;
    ink.fillRect(0, 0, place.W, place.H);
    return made;
  };
  /* 10번의 벽과 렌즈 그림자가 뚝 바뀌지 않게, 찍어 둔 벽을 그림 위에 얹었다가 서서히 걷는다 */
  const veil = (t, at, seat) => {
    const alpha = clamp(1 - (t * LAST - BEFORE + 0.5) / (RIM.length - BEFORE));
    if (!alpha || at >= RIM.length) return;
    wall ??= bare();
    const { lens: glass, size } = ART[kind()];
    const [x, y, r] = lens();
    const scale = seat[2] / size[0];
    const grow = RIM[at][0] * scale * glass[2] / r;
    pen.globalAlpha = smooth(alpha);
    pen.drawImage(wall, seat[0] + glass[0] * scale - x * grow, seat[1] + glass[1] * scale - y * grow, place.W * grow, place.H * grow);
    pen.globalAlpha = 1;
  };
  /* 가로 그림의 네 끝을 서서히 비운 것. 렌즈의 테와 그림자, 벽이 그림 끝에서 줄로 잘려 보이지 않게 한다. 필름이 지나는 띠는 그대로 둔다 */
  const FADE = [0.05, 0.12];
  const faded = { sheet: null, of: null };
  const soft = (picture, at) => {
    if (at > RIM.length || kind() === 'tall') return picture;
    if (faded.of === picture) return faded.sheet;
    const { width, height } = picture;
    faded.sheet ??= sheet(width, height);
    faded.of = picture;
    const ink = faded.sheet.getContext('2d');
    ink.globalCompositeOperation = 'copy';
    ink.drawImage(picture, 0, 0);
    ink.globalCompositeOperation = 'destination-out';
    const [side, foot] = [width * FADE[0], height * FADE[1]];
    const erase = (x0, y0, x1, y1, ...box) => {
      const shade = ink.createLinearGradient(x0, y0, x1, y1);
      shade.addColorStop(0, '#000');
      shade.addColorStop(1, 'transparent');
      ink.fillStyle = shade;
      ink.fillRect(...box);
    };
    erase(0, height, 0, height - foot, 0, height - foot, width, foot);
    erase(0, 0, 0, side, 0, 0, width, side);
    const { size: [wide], film } = ART.wide;
    const [low, high] = [film[0] - 14, film[1] + 14].map((edge) => edge * width / wide);
    const rows = RIM[at]?.[1] ? [[0, height]] : [[0, low], [high, height - high]];   // 찍어 둔 필름이 밑에 이어져 있는 장은 필름의 끝도 비워 층이 지지 않게
    rows.forEach(([y, tall]) => {
      erase(0, 0, side, 0, 0, y, side, tall);
      erase(width, 0, width - side, 0, width - side, y, side, tall);
    });
    return faded.sheet;
  };
  /* 진행률 t의 모습을 그린다. 그 장의 그림이 아직 풀리지 않아 가까운 장을 대신 썼으면 false */
  const draw = (t) => {
    if (!place) read();
    const { W, H, start, end } = place;
    const pictures = pack();
    const at = Math.round(t * LAST);
    strip.open(pictures, at);
    const picture = strip.nearest(pictures, at);
    if (!picture) return false;
    const k = smooth(t);
    const seat = start.map((value, i) => value + (end[i] - value) * k);
    /* 가로 그림은 처음 몇 장에서 테의 위쪽이 그림 끝에 잘려 있다. 테가 그림 안에 다 들어올 때까지 위 끝을 화면 밖에 둔다 */
    if (kind() === 'wide') seat[1] = start[1] + (end[1] - start[1]) * smooth(clamp((t - HOLD) / (1 - HOLD)));
    const sharp = Math.min(picture.width / Math.min(start[2], end[2]), 2);
    const [wide, tall] = [Math.round(W * sharp), Math.round(H * sharp)];
    if (canvas.width !== wide || canvas.height !== tall) Object.assign(canvas, { width: wide, height: tall });
    pen.setTransform(sharp, 0, 0, sharp, 0, 0);
    if (at < CURL.length) shot ??= shoot();
    if (at < BEFORE) { pen.drawImage(shot, 0, 0, W, H); return true; }
    around(at, at > RIM.length ? picture : strip.nearest(pictures, RIM.length) ?? picture, seat);
    pen.drawImage(soft(picture, at), ...seat);
    veil(t, at, seat);
    if (at < CURL.length && last() !== PRINTED) {
      disc ??= cut();
      const { size, lens: [x, y, glass] } = ART[kind()];
      const scale = seat[2] / size[0];
      const r = REACH * glass * scale;
      pen.drawImage(curl(at), seat[0] + x * scale - r, seat[1] + y * scale - r, r * 2, r * 2);
    }
    return Boolean(pictures.frames[at].picture);
  };
  /* 다 지나가면 찍어 둔 것을 내려놓고, 다음에 쓸 끝의 그림만 풀어 둔다 */
  const forget = () => {
    Site.empty(shot, wall, faded.sheet, disc?.still, ...(disc?.curled ?? []));
    place = shot = wall = disc = faded.sheet = faded.of = null;
  };
  const rest = (t) => {
    forget();
    const pictures = pack();
    if (pictures) strip.open(pictures, t ? LAST : 0);
  };

  Site.windArt = { canvas, draw, rest, forget, load, keep, get ready() { return Boolean(pack()); } };
})();
