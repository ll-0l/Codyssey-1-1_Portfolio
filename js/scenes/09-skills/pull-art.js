/* 9번에서 10번으로 넘어가는 이음의 그림. pull.js가 진행률을 주면(draw) 캔버스 하나에 그린다.
   묶음(images/joins/910-*.bin)의 첫 장은 9번 종이의 자리에, 마지막 장은 10번 렌즈의 자리에 맞춘다.
   종이가 움직이는 처음에는 9번에 맺혀 있던 그림자를 찍어 얹었다가 걷고, 끝에는 그림보다 넓은 화면의 둘레를 진짜 10번으로 잇는다 */
(() => {
  'use strict';
  const page = document.documentElement;
  const skills = document.getElementById('skills');
  const reel = document.getElementById('scene-10');
  if (!skills || !reel) return;
  const upright = matchMedia('(max-aspect-ratio: 1/1)');
  const { nine } = Site;
  const { strip } = Site.film;

  const LAST = 35;
  const LAND = 27;                      // 렌즈가 제 크기로 내려앉기 시작하는 장
  /* 묶음의 모양마다 잰 값. 단위는 그 그림(size)의 화소
     name과 paper: 처음 장마다 이름의 왼쪽 위(name)가 옮겨 간 만큼과 커진 배율. 이 뒤로는 유리 ㅇ이 종이와 따로 움직여 겹쳐 보이므로 그 전에 다 걷는다
     leave: 9번 종이의 자리를 떠나기 시작하는 장. 세로는 종이가 위로 가는 빠르기에 묻히도록 조금 늦게
     lens: 끝의 장들(LAND부터)에서 렌즈의 가운데와 반지름 */
  const WIDE = {
    leave: 1,
    size: [1280, 800],
    name: [640, 140],
    paper: [[1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 3, -3], [1, 6, -12]],
    lens: [[688.9, 330, 345.3], [690.4, 330, 351.3], [691.9, 328.5, 359.5], [691.9, 327.8, 361.7], [692.6, 327.1, 364.7], [691.9, 330.1, 366.2], [691.2, 331.6, 366.2], [691.2, 331.6, 366.2], [691.2, 331.6, 366.2]]
  };
  const TALL = {
    leave: 4,
    size: [780, 1688],
    name: [390, 300],
    paper: [[1, 0, 0], [1, 0, 0], [1.001, 0, -2], [1.004, 1, -9], [1.008, 2, -22]],
    lens: [[389.6, 895.3, 388.6], [389.9, 897.4, 396.1], [390, 899.3, 406.7], [390, 899.8, 410], [390, 900, 413.2], [390, 900, 413.4], [390, 900, 413.4], [390, 900, 413.4], [390, 900, 413.4]]
  };
  const SEEN = 0.84;                    // 렌즈 반지름에 견준, 작품이 보이는 반지름
  const EDGE = 0.07;                    // 끝에서 그림의 옆과 위아래를 서서히 비우는 너비

  const clamp = (x) => Math.min(1, Math.max(0, x));
  const smooth = (x) => x * x * (3 - 2 * x);
  const mix = (from, to, k) => from.map((value, i) => value + (to[i] - value) * k);
  const canvas = document.createElement('canvas');
  const pen = canvas.getContext('2d');
  let form = WIDE;                      // 지금 묶음의 모양. 자리를 잴 때 정한다
  let place = null;                     // 이음이 시작될 때 잰 자리. null이면 다시 잰다
  let paper = null;                     // 찍어 둔 9번
  let desk = null;                      // 찍어 둔 10번
  let bare = null;                      // 찍어 둔 10번에서 필름에 비친 이름을 뺀 것. 세로 그림이 화면보다 좁을 때만 쓴다
  let soft = null;                      // 끝을 비운 그림을 만드는 캔버스

  /* ---------- 묶음 ---------- */
  const sets = (skills.dataset.pullSets ?? '').split(' ');
  const name = () => {                  // 지금 화면 모양과 낮밤의 묶음. 없으면 ''
    const one = `${upright.matches ? 'tall' : 'wide'}-${Site.theme.dark ? 'night' : 'day'}`;
    return sets.includes(one) ? `910-${one}` : '';
  };
  const pack = () => { const one = strip.get(name()); return one?.frames ? one : null; };   // 다 받은 묶음만
  const load = () => strip.load(name());
  const keep = (use) => strip.keep('910', sets, use ? name() : '', skills.getBoundingClientRect().bottom < innerHeight);   // 쓸 묶음만 풀어 둔다. use가 false면 모두 내려놓는다

  /* ---------- 재기와 찍기 ---------- */
  const lens = () => {
    const css = getComputedStyle(page);
    return ['x', 'y', 'r'].map((key) => parseFloat(css.getPropertyValue(`--lens-${key}`)));
  };
  const read = () => {
    form = upright.matches ? TALL : WIDE;
    const [x, y, r] = lens();
    const [cx, cy, glass] = form.lens.at(-1);
    const scale = r / glass;
    place = { W: canvas.offsetWidth, H: canvas.offsetHeight, start: nine.seat(), end: [x - cx * scale, y - cy * scale, form.size[0] * scale, form.size[1] * scale], lens: [x, y, r] };
  };
  const copy = (shown) => {
    if (!shown || shown.width < 2) return null;
    const made = Object.assign(document.createElement('canvas'), { width: shown.width, height: shown.height });
    made.getContext('2d').drawImage(shown, 0, 0);
    return made;
  };

  /* ---------- 그리기 ---------- */
  /* 화면을 다 덮을 때까지 가운데를 기준으로 키운 자리 */
  const cover = ([x, y, w, h]) => {
    const { W, H } = place;
    const k = Math.max(1, W / w, H / h);
    const slide = (at, long, room) => Math.min(0, Math.max(room - long * k, room / 2 + (at - room / 2) * k));
    return [slide(x, w, W), slide(y, h, H), w * k, h * k];
  };
  /* 9번 종이에서 떠나 화면을 덮고 있다가, 렌즈가 내려앉으면 10번의 자리로 줄어든다 */
  const seat = (at) => {
    const { start, end } = place;
    const base = mix(start, end, smooth(at / LAST));
    const full = mix(base, cover(base), smooth(clamp((at - form.leave) / 7)));
    return mix(full, end, smooth(clamp((at - LAND) / (LAST - LAND))));
  };
  /* 9번에 맺혀 있던 그림자와 유리의 빛을, 움직이는 종이와 함께 옮기며 걷는다 */
  const shade = (at, [x, y, w]) => {
    if (at >= form.paper.length) return;
    paper ??= copy(nine.shoot());
    if (!paper) return;
    const { W, H, start } = place;
    const [grow, right, down] = form.paper[at];
    const scale = w / form.size[0];
    const k = grow * w / start[2];
    const [nx, ny] = form.name.map((value, i) => start[i] + value * start[2] / form.size[0]);   // 찍어 둔 화면에서 이름의 자리
    pen.globalAlpha = 1 - smooth(clamp((at - 1) / (form.paper.length - 0.5)));
    pen.drawImage(paper, x + (form.name[0] + right) * scale - nx * k, y + (form.name[1] + down) * scale - ny * k, W * k, H * k);
    pen.globalAlpha = 1;
  };
  /* 끝의 장들은 진짜 10번을 렌즈에 맞춰 밑에 깔고, 화면 안에 들어온 그림의 끝을 서서히 비운다 */
  const under = (at, [x, y, w]) => {
    const { W, H, end, lens: [lx, ly, lr] } = place;
    if (!desk && reel.classList.contains('ready')) {
      if (form === TALL && (end[0] > 0 || end[0] + end[2] < W)) bare = copy(Site.reel.shoot(true));   // 비운 옆으로 이름 조각이 비치지 않게
      desk = copy(Site.reel.shoot());
    }
    if (!desk) return false;
    const [cx, cy, r] = form.lens[at - LAND];
    const scale = w / form.size[0];
    const k = r * scale / lr;
    pen.drawImage(bare ?? desk, x + cx * scale - lx * k, y + cy * scale - ly * k, W * k, H * k);
    return true;
  };
  /* 10번의 렌즈에 다른 작품이 와 있으면 그 작품에서 첫 작품으로 서서히 바뀐다 */
  const shows = () => reel.querySelector('.reel-list button')?.getAttribute('aria-current') === 'true';   // 그림에 찍힌 첫 작품이 와 있나
  const glass = (at, [x, y, w]) => {
    if (at < LAND + 2 || !desk || shows()) return;
    const { W, H, lens: [lx, ly, lr] } = place;
    const [cx, cy, r] = form.lens[at - LAND];
    const scale = w / form.size[0];
    const k = r * scale / lr;
    pen.save();
    pen.beginPath();
    pen.arc(x + cx * scale, y + cy * scale, r * scale * SEEN, 0, Math.PI * 2);
    pen.clip();
    pen.globalAlpha = smooth(clamp((at - LAND - 1) / (LAST - LAND - 1)));
    pen.drawImage(desk, x + cx * scale - lx * k, y + cy * scale - ly * k, W * k, H * k);
    pen.restore();
  };
  /* 세로 화면의 10번은 글이 그림 속 필름에 비친다. 끝의 몇 장에서 진짜 10번을 얹어 글이 툭 나타나지 않게 한다 */
  const words = (at, [x, y, w]) => {
    if (form !== TALL || !desk || at <= LAST - 4) return;
    const { W, H, lens: [lx, ly, lr] } = place;
    const [cx, cy, r] = form.lens[at - LAND];
    const scale = w / form.size[0];
    const k = r * scale / lr;
    pen.globalAlpha = smooth(clamp((at - LAST + 4) / 4));
    pen.drawImage(desk, x + cx * scale - lx * k, y + cy * scale - ly * k, W * k, H * k);
    pen.globalAlpha = 1;
  };
  const fade = (picture, at, [x, y, w, h]) => {
    const { W, H } = place;
    const { width, height } = picture;
    soft ??= Object.assign(document.createElement('canvas'), { width, height });
    const ink = soft.getContext('2d');
    ink.globalCompositeOperation = 'copy';
    ink.drawImage(picture, 0, 0);
    ink.globalCompositeOperation = 'destination-out';
    const wide = width * EDGE;
    const erase = (gone, x0, y0, x1, y1) => {   // 화면 안에 들어온 만큼만 비운다
      if (gone <= 0) return;
      const blank = ink.createLinearGradient(x0, y0, x1, y1);
      blank.addColorStop(0, `rgba(0,0,0,${clamp(gone / 12)})`);
      blank.addColorStop(1, 'transparent');
      ink.fillStyle = blank;
      ink.fillRect(0, 0, width, height);
    };
    erase(x, 0, 0, wide, 0);
    erase(W - x - w, width, 0, width - wide, 0);
    erase(y - 2, 0, 0, 0, wide);
    erase(H - y - h, 0, height, 0, height - wide);
    return soft;
  };
  /* 진행률 t의 모습을 그린다. 그 장의 그림이 아직 풀리지 않아 가까운 장을 대신 썼으면 false */
  const draw = (t) => {
    if (!place) read();
    const { W, H } = place;
    const pictures = pack();
    const at = Math.round(t * LAST);
    strip.open(pictures, at);
    const picture = strip.nearest(pictures, at);
    if (!picture) return false;
    const sharp = Math.min(devicePixelRatio || 1, picture.width / Math.min(W, H * form.size[0] / form.size[1]), 2);
    const [wide, high] = [Math.round(W * Math.max(1, sharp)), Math.round(H * Math.max(1, sharp))];
    if (canvas.width !== wide || canvas.height !== high) Object.assign(canvas, { width: wide, height: high });
    pen.setTransform(wide / W, 0, 0, high / H, 0, 0);
    const here = seat(at);
    if (at >= LAND && under(at, here)) pen.drawImage(fade(picture, at, here), ...here);
    else strip.spread(pen, picture, here, W, H);
    glass(at, here);
    words(at, here);
    shade(at, here);
    return Boolean(pictures.frames[at].picture);
  };
  /* 다 지나가면 찍어 둔 것을 내려놓고, 다음에 쓸 끝의 그림만 풀어 둔다 */
  const forget = () => {
    Site.empty(paper, desk, bare, soft);
    place = paper = desk = bare = soft = null;
  };
  const rest = (t) => {
    forget();
    const pictures = pack();
    if (pictures) strip.open(pictures, t ? LAST : 0);
  };

  Site.pullArt = { canvas, draw, rest, forget, load, keep, get ready() { return Boolean(pack()); } };
})();
