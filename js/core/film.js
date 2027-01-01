/* 이음 그림: 두 장면 사이를 미리 그려 둔 그림 36장(되감기는 72장)으로 잇는다. 스크롤이 필름처럼 앞뒤로 넘긴다.
   장면에 data-film="23"과 data-film-sets="wide-day tall-day"(있는 묶음)를 적으면 쓰고,
   묶음이 없으면 portal.js가 ㅇ을 통과하는 방식으로 잇는다. 아직 받는 중이면 앞 장면을 그대로 두고 기다렸다가, 다 받는 대로 그 자리의 그림부터 보인다.
   묶음은 images/joins/23-wide-day.bin처럼 그림을 이어 붙인 파일이다. 절반까지는 앞 장면, 나머지는 다음 장면이다.
   그림은 앞 장면의 그림 상자(.view)에서 시작해 다음 장면의 그림 상자에서 끝난다. 상자가 없는 장면은 Site.film.place(장면, 함수, 모양을 알려 주는 함수)로
   자리를 알려 준다. 함수는 { x, y, w, h }(화면 px)를, 이 화면에서 그림이 맞지 않으면 null을 돌려준다.
   since를 함께 주면 그 장부터 다음 장면의 자리로 옮겨 간다.
   두 장면의 그림 모양이 다른 화면(세로로 선 태블릿, 정사각형에 가까운 창)에는 78-wide-tab-day처럼 모양을 둘 적은 묶음을 쓴다.
   절반까지는 앞 장면의 모양, 그 뒤는 다음 장면의 모양으로 그려져 있고, 두 그림의 크기 비는 motion.json의 part에 있다.
   장과 장 사이는 images/joins/motion.json에 적힌 움직임(커지는 배율, 돌기, 옮김)만큼 두 장을 서로에게 맞춰 옮긴 다음 섞는다.
   그대로 겹치면 ㅇ의 가장자리가 두 겹으로 보인다 */
(() => {
  'use strict';
  const clamp = (value) => Math.min(1, Math.max(0, value));
  const half = ({ name, frames }) => motion[name]?.cut ?? frames.length / 2;   // 이 장까지는 앞 장면, 그다음 장부터는 다음 장면
  const AHEAD = 6;                      // 지금 장의 앞뒤로 풀어 둘 장 수. 모두 풀어 두면 메모리를 너무 쓴다
  const NONE = -2 * AHEAD;              // 이 자리를 주면 모두 내려놓는다
  const REST = 140;                     // 스크롤이 멈췄다고 보는 시간(ms)
  const SETTLE = 90;                    // 멈춘 뒤 가장 가까운 장에 가라앉는 빠르기(ms). 멈춘 화면은 늘 원래 그림 한 장이라 또렷하다
  const FILL = 9;                       // 화면을 다 채우지 못하는 자리에서 다 채우는 자리로 옮기는 장 수
  const BLEND = 0.025;                  // 처음과 끝에서 장면 그림과 겹치는 만큼
  const reels = new Map();              // 이름 → { frames, size }
  const joins = new Map();              // 앞 장면 → { reel } 지금 이어지는 중인 것
  const places = new Map();             // 그림 상자가 없는 장면 → 자리와 그림 모양을 알려 주는 함수
  const leads = new Map();              // 앞 장면 → 손이 넘긴 만큼(0~1)을 알려 주는 함수
  const hidden = new Set();             // 이음 그림이 한쪽 장면 위에 있는 동안 가려 둘 다른 쪽 장면
  const led = ({ el, now }) => (now.in < 1 ? 0 : leads.get(el)?.() ?? 0);   // 아직 들어오는 중이면 앞 이음이 같은 판에 그리고 있다

  /* ---------- 받기 ---------- */
  const unpack = (data) => {
    const [count] = new Uint32Array(data, 0, 1);
    let at = 4 + count * 4;
    return [...new Uint32Array(data, 4, count)].map((size) => {
      const frame = { file: new Blob([new Uint8Array(data, at, size)], { type: 'image/webp' }), picture: null, busy: false };
      at += size;
      return frame;
    });
  };
  /* 묶음마다 { at: 장이 놓인 때(0~1), move: 다음 장까지 [배율의 로그, 도는 각도, 옮김 x, 옮김 y] }.
     grown이 있으면 그 장까지는 스크롤 대신 손이 넘긴다(Site.film.lead). cut은 앞 장면의 마지막 장. 없으면 한가운데 */
  let motion = {};
  fetch('images/joins/motion.json').then((answer) => (answer.ok ? answer.json() : {})).then((list) => { motion = list; }).catch(() => {});
  const load = async (name) => {
    if (!name || reels.has(name)) return;
    const reel = { name, frames: null };
    reels.set(name, reel);
    try {
      const answer = await fetch(`images/joins/${name}.bin`);
      if (!answer.ok) throw new Error(`${answer.status}`);
      reel.frames = unpack(await answer.arrayBuffer());
      open(reel, 0);
    } catch (error) {
      reel.failed = true;
      console.warn('이음 그림을 받지 못했어요:', name, error.message);
      Site.stage.redraw();
    }
  };
  /* 장면이 지금 쓰는 그림의 모양: wide, tall, tab(세로 태블릿의 8번), sq(정사각형에 가까운 화면의 6번), short(짧은 휴대폰의 1번). 정해져 있지 않으면 '' */
  const shape = ({ el, view }) => (view ? getComputedStyle(view).getPropertyValue('--art').trim() || 'wide' : places.get(el)?.shape?.() ?? '');
  /* 지금 화면 모양과 낮밤에 맞는 묶음의 이름. 없으면 '' */
  const pick = (outer, inner) => {
    const { film, filmSets = '' } = outer.el.dataset;
    if (!film || navigator.connection?.saveData) return '';   // 데이터 절약을 켠 기기에는 받게 하지 않고 portal.js로 잇는다
    const [from, to] = [shape(outer), shape(inner)];
    const same = from === 'short' || !from || !to || from === to;   // 짧은 휴대폰의 1번은 다음이 늘 tall이라 short 하나로 적는다
    const kind = `${same ? from || to : `${from}-${to}`}-${Site.theme.dark ? 'night' : 'day'}`;
    return filmSets.split(' ').includes(kind) ? `${film}-${kind}` : '';
  };
  const stem = (name) => name.replace(/-(day|night)$/, '');

  /* ---------- 풀기: 지금 장 둘레만 그림으로 풀고, 멀어진 것은 놓아준다 ---------- */
  const open = ({ frames }, here) => frames.forEach((frame, i) => {
    const wanted = Math.abs(i - here) <= AHEAD;
    if (!wanted && frame.picture) {
      frame.picture.close();
      frame.picture = null;
    }
    frame.wanted = wanted;
    if (!wanted || frame.picture || frame.busy) return;
    frame.busy = true;
    createImageBitmap(frame.file).then((picture) => {
      frame.busy = false;
      if (!frame.wanted) { picture.close(); return; }
      frame.picture = picture;
      Site.stage.redraw();
    });
  });
  /* 한 이음의 묶음들 가운데 name만 첫머리(지나왔으면 끝)를 풀어 두고, 나머지는 내려놓는다. name이 ''이면 모두 내려놓는다 */
  const keep = (film, kinds, name, passed) => {
    const busy = [...joins.values()].map(({ reel }) => reel);
    kinds.map((kind) => reels.get(`${film}-${kind}`)).forEach((reel) => {
      if (!reel?.frames || busy.includes(reel)) return;
      if (reel.name !== name) open(reel, NONE);
      else open(reel, passed ? reel.frames.length - 1 : 0);
    });
  };
  const nearest = ({ frames }, here) => {
    for (let far = 0; far <= AHEAD; far += 1) {
      const frame = [frames[here - far], frames[here + far]].find((one) => one?.picture);
      if (frame) return frame.picture;
    }
    return null;
  };

  /* ---------- 그리기 ---------- */
  const layer = (scene, name = 'film') => {      // veil: 완성된 장면의 덮개. 아래의 drape
    if (scene[name]) return scene[name];
    const box = document.createElement('div');
    box.className = name === 'film' ? 'film' : `film ${name}`;
    box.setAttribute('aria-hidden', 'true');
    const canvas = document.createElement('canvas');
    box.append(canvas, document.createElement('i'));
    scene.pane.append(box);
    scene[name] = { box, canvas, pen: canvas.getContext('2d') };
    return scene[name];
  };
  /* 그림이 놓일 자리. 앞 장면의 자리에서 다음 장면의 자리로 옮겨 간다.
     그림 상자가 없는 장면(6번)은 화면을 다 채우지 않을 수 있어, 카메라가 멀리 있을 때만 그 자리에 맞춘다 */
  const seat = (scene, side, kind) => {
    if (places.has(scene.el)) return places.get(scene.el).where(side, kind);
    const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = scene.view;
    return { x, y, w, h };
  };
  const LONG = 1688 / 780;                   // 세로 묶음의 높이. short 묶음은 짧은 그림을 한가운데에 둔 긴 그림이다
  /* 화면을 꽉 채워 한가운데에 놓은 자리 */
  const cover = (ratio, W, H) => {
    const w = Math.max(W, H * ratio);
    return { x: (W - w) / 2, y: (H - w / ratio) / 2, w, h: w / ratio };
  };
  /* 자리는 { from, to, first, last } 구간으로 적는다. 앞뒤 그림의 모양이 다른 묶음은 앞 절반과 뒤 절반이 저마다 한 구간이다 */
  const seats = (outer, inner, reel) => {
    const kind = shape(outer) || shape(inner);
    const [W, H] = [outer.stage.offsetWidth, outer.stage.offsetHeight];
    const [from, to] = [seat(outer, 'exit', kind), seat(inner, 'enter', shape(inner) || kind)];
    if (!from || !to) return { W, H, legs: [] };
    if (kind === 'short') Object.assign(from, { y: from.y + (from.h - from.w * LONG) / 2, h: from.w * LONG });
    const end = reel.frames.length - 1;
    const cut = half(reel);
    const full = ({ x, y, w, h }) => x < 2 && y < 2 && x + w > W - 2 && y + h > H - 2;
    const part = motion[reel.name]?.part;
    if (part) {
      const middle = cover(from.w / from.h, W, H);     // 앞 장면은 ㅇ이 화면 한가운데에서 열리게 가운데로 옮겨 가고, 다음 장면은 거기에서 이어받는다
      const [w, h] = [middle.w * part[0], middle.h * part[1]];
      const start = { x: (W - w) / 2, y: (H - h) / 2, w, h };
      return { W, H, cut, legs: [{ from, to: middle, first: 0, last: full(from) ? cut : FILL }, { from: start, to, first: cut, last: end }] };
    }
    let [first, last] = [0, end];
    if (places.has(outer.el)) last = 6;
    else if (places.has(inner.el)) first = to.since ?? motion[reel.name]?.rest ?? (kind === 'tall' ? 26 : cut);   // 세로 그림은 물건이 화면 안에 다 들어온 뒤에 자리를 줄인다. 사이 장을 끼운 묶음은 그 장을 motion.json의 rest에 적는다
    /* 그림이 화면을 다 채우지 못하는 장면(태블릿의 1번과 9번)은, 이름이 그림 끝에 닿기 전에 화면을 채우는 자리로 옮긴다 */
    else if (full(from) !== full(to)) [first, last] = full(to) ? [0, FILL] : [end - FILL, end];
    return { W, H, legs: [{ from, to, first, last }] };
  };
  /* i번째 장이 놓일 자리. 구간이 없으면(넘어가는 도중에 창 모양이 바뀌어 새 묶음을 기다리는 동안) 제 모양 그대로 화면을 채운다 */
  const leg = ({ legs, cut = Infinity }, i) => (i > cut ? legs[1] : legs[0]);
  const spot = (place, i, at, { width, height }) => {
    const way = leg(place, i);
    if (!way) return Object.values(cover(width / height, place.W, place.H));
    const { from, to, first, last } = way;
    const t = clamp((at - first) / (last - first));
    const k = t * t * (3 - 2 * t);
    return ['x', 'y', 'w', 'h'].map((key) => from[key] + (to[key] - from[key]) * k);
  };
  /* 자리가 화면보다 좁거나 낮으면 남는 옆과 위아래를, 그림의 맨 가장자리(하늘, 구름, 종이)를 거울처럼 번갈아 뒤집어 채운다 */
  const EDGE = { wide: 0.18, tall: 0.05 };   // 거울로 쓸 가장자리의 너비(그림 너비에 견준 값). 이보다 안쪽에는 물건이 있다
  const BAND = 0.08;                         // 위아래에 거울로 쓸 띠의 높이(그림 높이에 견준 값)
  const spread = (pen, picture, [x, y, w, h], wide, tall, more = 0) => {   // more: 화면 밖으로 더 채워 둘 만큼
    const edge = w > h ? EDGE.wide : EDGE.tall;
    const strip = w * edge;
    const cut = picture.width * edge;
    /* 그림의 from부터 row만큼의 가로줄을 top에 band 높이로, 양옆까지 이어 그린다. 위아래를 채울 때도 양옆을 함께 그려야 네 귀가 비지 않는다 */
    const line = (from, row, top, band, over, flip = false) => {
      const lay = (start, width, left, long, turned) => {
        pen.save();
        pen.translate(left + (turned ? long : 0), top + (flip ? band : 0));
        pen.scale(turned ? -1 : 1, flip ? -1 : 1);
        pen.drawImage(picture, start, from, width, row, 0, 0, long + (width === cut ? 1 / 2 : 0), band + over);
        pen.restore();
      };
      for (let i = 1, left = x - strip; left > -strip - more; i += 1, left -= strip) lay(0, cut, left, strip, i % 2 === 1);
      for (let i = 1, left = x + w; left < wide + more; i += 1, left += strip) lay(picture.width - cut, cut, left, strip, i % 2 === 1);
      lay(0, picture.width, x, w, false);
    };
    const band = h * BAND;
    const row = picture.height * BAND;
    for (let i = 1, top = y - band; top > -band - more; i += 1, top -= band) line(0, row, top, band, 1 / 2, i % 2 === 1);
    for (let i = 1, top = y + h; top < tall + more; i += 1, top += band) line(picture.height - row, row, top, band, 1 / 2, i % 2 === 1);
    line(0, picture.height, y, h, 0);
  };
  /* 한 장을 움직임의 part만큼(0이면 그대로, 1이면 다음 장의 자리) 옮겨 그린다. 자리 hub의 가운데를 기준으로 커지고 돈다 */
  const lay = (pen, picture, [x, y, w, h], hub, [grow, turn, right, down], part, { W, H }, alone = false) => {
    const [cx, cy] = [hub[0] + hub[2] / 2, hub[1] + hub[3] / 2];
    pen.save();
    pen.translate(cx + right * hub[2] * part, cy + down * hub[3] * part);
    pen.rotate(turn * part);
    pen.scale(Math.exp(grow * part), Math.exp(grow * part));
    pen.translate(-cx, -cy);
    if (alone) pen.drawImage(picture, x, y, w, h);
    else spread(pen, picture, [x, y, w, h], W, H, W * 0.1);   // 옮긴 장의 바깥도 제 가장자리로 이어서, 장의 끝이 선으로 보이지 않게
    pen.restore();
  };
  /* 위에 겹칠 장의 가장자리를 서서히 비운 것. 작아진 장의 바깥에는 밑에 깔린 장이 이어서 보이고, 장의 끝은 선으로 남지 않는다 */
  const SOFT = 0.08;                         // 서서히 비울 가장자리의 너비(그림에 견준 값)
  const soft = () => ({ canvas: document.createElement('canvas'), of: null, sides: '' });
  const [upper, lower] = [soft(), soft()];   // 위에 겹칠 장과 밑에 깔 장
  const ALL = [true, true, true, true];
  /* 가장자리를 둥글게 비운다. 되감기에서는 앞 장이 다음 장의 둥근 구멍 속으로 물러나므로, 네모로 비우면 구멍 테두리 위에 네모난 끝이 보인다 */
  const ROUND = [0.55, 0.98];                // 다 보이는 자리와 다 비는 자리(가운데에서 변까지를 1로 본 값)
  const rounded = (pen, w, h) => {
    const shade = pen.createRadialGradient(0, 0, ROUND[0], 0, 0, ROUND[1]);
    shade.addColorStop(0, 'transparent');
    shade.addColorStop(1, '#000');
    pen.setTransform(w / 2, 0, 0, h / 2, w / 2, h / 2);
    pen.fillStyle = shade;
    pen.fillRect(-1, -1, 2, 2);
  };
  const fade = (faded, picture, sides = ALL) => {   // sides: 비울 변. 왼쪽, 오른쪽, 위, 아래. 'round'면 둥글게
    if (faded.of === picture && faded.sides === `${sides}`) return faded.canvas;
    const { canvas } = faded;
    const { width: w, height: h } = picture;
    Object.assign(canvas, { width: w, height: h });
    const pen = canvas.getContext('2d');
    pen.drawImage(picture, 0, 0);
    pen.globalCompositeOperation = 'destination-out';
    if (sides === 'round') rounded(pen, w, h);
    else [[0, 0, w * SOFT, 0], [w, 0, w - w * SOFT, 0], [0, 0, 0, h * SOFT], [0, h, 0, h - h * SOFT]].filter((line, i) => sides[i]).forEach((line) => {
      const shade = pen.createLinearGradient(...line);
      shade.addColorStop(0, '#000');
      shade.addColorStop(1, 'transparent');
      pen.fillStyle = shade;
      pen.fillRect(0, 0, w, h);
    });
    Object.assign(faded, { of: picture, sides: `${sides}` });
    return canvas;
  };
  const STILL = [0, 0, 0, 0];
  const PASSED = 0.47;                       // 이때부터는 지나온 구멍의 테두리가 화면 밖에 있다
  /* 물러나며 다음 장의 자리에서 거꾸로 옮긴 그림이 비우는 왼쪽, 오른쪽, 위, 아래의 너비(그림에 견준 값). 0보다 작으면 비지 않는다 */
  const bare = ([grow, turn, right, down], [, , w, h]) => {
    const [x, y] = [h / w, w / h].map((ratio) => grow / 2 + Math.abs(turn) * ratio / 2);
    return [x - right, x + right, y - down, y + down];
  };
  const show = (scene, { reel, place }, at, opacity, film = layer(scene)) => {
    const here = Math.floor(at);
    const picture = nearest(reel, here);
    film.box.style.opacity = picture ? opacity.toFixed(3) : 0;
    if (!picture) return;
    const next = reel.frames[here + 1]?.picture;
    const both = next && picture === reel.frames[here].picture;
    const part = both && at - here > 0.01 ? at - here : 0;
    const move = motion[reel.name]?.move[here] ?? STILL;
    const { canvas, pen } = film;
    const way = leg(place, here);
    const where = spot(place, here, at, picture);
    const after = both ? spot(place, here + 1, at, next) : where;
    const hub = here === place.cut ? after : where;       // 앞 장면에서 다음 장면으로 넘어가는 한 장은 다음 그림의 크기로 잰 움직임이다
    const sharp = picture.width / (way ? Math.min(way.from.w, way.to.w) : where[2]);
    const [wide, tall] = [Math.round(place.W * sharp), Math.round(place.H * sharp)];
    if (canvas.width !== wide || canvas.height !== tall) Object.assign(canvas, { width: wide, height: tall });
    pen.setTransform(sharp, 0, 0, sharp, 0, 0);
    pen.globalAlpha = 1;
    const mixed = clamp((part - 0.2) / 0.6);
    /* 더 넓게 담은 장(다가갈 때는 앞의 장, 물러날 때는 뒤의 장)을 밑에 맞춰 깔아, 옮긴 장의 바깥이 비거나 어긋나 보이지 않게 한다 */
    const back = both && move[0] < 0;
    const fills = ([x, y, w, h]) => x < 2 && y < 2 && x + w > place.W - 2 && y + h > place.H - 2;   // 화면을 다 채우는 자리
    const pair = [[picture, where, part], [next, after, part - 1]];
    const [base, top] = back ? pair.reverse() : pair;
    /* 물러날 때 밑의 장은 커지면서 옮겨 가, 한쪽 끝이 빈다. 그쪽 변만 골라 거울로 이은 끝 대신 앞 장의 그림이 스며 보이게 한다.
       다음 장의 때가 되면 빈틈도 없어지므로, 비워 둔 변을 다시 채워 이어지게 한다 */
    const passed = (motion[reel.name]?.at?.[here] ?? here / (reel.frames.length - 1)) > PASSED;
    const gaps = part && back && passed && fills(base[1]) ? bare(move, base[1]) : [];
    if (Math.max(0, ...gaps) > 0.01) {
      const full = clamp((part - 0.6) / 0.4);
      lay(pen, top[0], top[1], hub, move, top[2], place);
      lay(pen, fade(lower, base[0], gaps.map((gap) => gap > 0)), base[1], hub, move, base[2], place, true);
      pen.globalAlpha = full;
      if (full) lay(pen, base[0], base[1], hub, move, base[2], place, true);
      pen.globalAlpha = 1;
    } else if (part) {
      spread(pen, picture, where, place.W, place.H);
      lay(pen, base[0], base[1], hub, move, base[2], place);
    }
    const over = back ? 1 - mixed : mixed;
    if (!part) spread(pen, picture, where, place.W, place.H);
    else if (over > 0) {
      pen.globalAlpha = over;
      const alone = fills(top[1]) && Math.abs(move[0]) > 0.03;   // 많이 작아지는 장만. 조금 움직일 때는 가장자리로 이어도 표가 나지 않는다
      lay(pen, alone ? fade(upper, top[0], back && move[0] < -0.1 ? 'round' : ALL) : top[0], top[1], hub, move, top[2], place, alone);
    }
  };
  const hide = (scene) => { if (scene.film) scene.film.box.style.opacity = 0; };

  /* ---------- 완성된 장면의 덮개 ----------
     이음의 마지막 장은 다음 장면을 만들기 전의 모습이다. 완성한 장면(js/core/made.js)은 그 밑에서 내내 완성된 채로 있고,
     위에서 들어올 때는 마지막 장을 덮개에 옮겨 두었다가 걷고(land), 위로 나갈 때는 먼저 덮은 다음 이음을 시작한다(shroud).
     덮여 있는 동안 장면에 data-cover를 달아 문장도 함께 물러난다(css/stage.css) */
  const LIFT = 380;                          // 걷는 시간(ms)
  const COVER = 240;                         // 덮는 시간(ms)
  const SPARE = 600;                         // 마지막 장이 풀리기를 기다려 주는 시간(ms)
  const IDLE = 8;                            // 덮어 달라는 말이 이만큼(장) 없으면 떠나지 않기로 한 것이다
  const drape = (inner, join, time) => {
    const veil = layer(inner, 'veil');
    veil.box.style.transitionDuration = `${time}ms`;
    getComputedStyle(veil.box).opacity;      // 막 만든 덮개도 비치던 데서부터 짙어지게
    show(inner, join, join.reel.frames.length - 1, 1, veil);
    Object.assign(veil, { up: true, since: performance.now(), idle: 0 });
    inner.el.dataset.cover = '';
  };
  const lift = (inner, time = LIFT) => {
    const { veil } = inner;
    if (!veil?.up) return;
    veil.up = false;
    veil.box.style.transitionDuration = `${time}ms`;
    veil.box.style.opacity = 0;
  };
  const unveil = (inner) => { lift(inner); delete inner.el.dataset.cover; };
  /* 위에서 막 들어왔다. 마지막 장을 덮개로 이어받고, 밑의 그림이 준비되면 걷는다(2번의 자란 그릇은 다음 이음의 그림이라 풀릴 때까지 기다린다) */
  const land = (inner, join) => {
    drape(inner, join, 0);
    const look = () => {
      if (!inner.veil.up) return;
      inner.veil.idle += 1;
      if (inner.veil.idle < 90 && led(inner) > 0 && !(inner.film.box.style.opacity > 0)) { requestAnimationFrame(look); return; }
      unveil(inner);
    };
    requestAnimationFrame(look);
  };
  /* 위로 떠나려 한다. 다 덮을 때까지 true(js/core/pause.js가 기다린다). 이을 그림이 없으면 덮지 않는다. 그때는 portal.js가 장면을 그대로 줄인다 */
  const shroud = (outer, inner) => {
    if (!Site.made(inner.el)) return false;
    const reel = reels.get(pick(outer, inner));
    if (!reel?.frames) return false;
    const veil = layer(inner, 'veil');
    const last = reel.frames.length - 1;
    veil.idle = 0;
    if (!veil.up) {
      open(reel, last);
      if (!reel.frames[last].picture) {
        veil.asked ??= performance.now();
        return performance.now() - veil.asked < SPARE;
      }
      drape(inner, { reel, place: seats(outer, inner, reel) }, COVER);
      /* 덮다가 되돌아오면 다시 걷는다. 떠나면 이음이 걷는다(draw) */
      const look = () => {
        if (!veil.up) return;
        veil.idle += 1;
        if (veil.idle < IDLE || (Site.stage.shown < inner.seat - 1 && veil.idle < 90)) requestAnimationFrame(look);
        else unveil(inner);
      };
      requestAnimationFrame(look);
    }
    veil.asked = null;
    return performance.now() - veil.since < COVER;
  };

  /* 그림을 기다리는 동안: 오려 낸 구멍을 보이는 대신 앞 장면을 그대로 두고, 절반을 넘으면 다음 장면을 보인다 */
  const wait = (outer, inner, t) => {
    const [seen, unseen] = t < 0.5 ? [outer, inner] : [inner, outer];
    hidden.delete(seen);
    hidden.add(unseen);
    return true;
  };
  /* t에 놓일 장(소수까지). 장들이 고른 사이로 뽑힌 것이 아니면 motion.json의 at으로 고르게 맞춘다 */
  const when = ({ name, frames }, t, lead) => {
    const last = frames.length - 1;
    const { at, grown = 0 } = motion[name] ?? {};
    if (!at || t >= 1) return t * last;
    const i = Math.max(0, at.findIndex((one) => one > t) - 1);
    return i + (t - at[i]) / (at[i + 1] - at[i]) - (1 - lead) * grown * clamp(1 - t * 4);
  };
  /* 스크롤이 멈추면 가장 가까운 장으로 부드럽게 가라앉고, 다시 움직이면 제자리로 돌아온다 */
  const settle = (join, at) => {
    const now = performance.now();
    const aim = join.still ? Math.round(at) - at : 0;
    const pace = 1 - Math.exp(-Math.min(50, now - (join.time ?? now)) / SETTLE);
    join.time = now;
    join.shift += (aim - join.shift) * pace;
    if (Math.abs(aim - join.shift) < 0.01) join.shift = aim;
    else requestAnimationFrame(Site.stage.redraw);
    return Math.min(join.reel.frames.length - 1, Math.max(0, at + join.shift));
  };
  /* t: 0이면 앞 장면, 1이면 다음 장면. lead: 스크롤보다 먼저 손이 넘긴 만큼. 이을 수 있으면 true */
  const draw = (outer, inner, t, lead = 0) => {
    const name = pick(outer, inner);
    if (!name && !joins.get(outer)?.reel) return false;
    const reel = reels.get(name);
    const ready = reel?.frames ? reel : null;
    if (!ready) load(name);
    if (!joins.has(outer)) joins.set(outer, { reel: null, place: null, shift: 0 });
    const join = joins.get(outer);
    join.reel ??= ready;                               // 이어지는 도중에 낮밤이나 창 모양이 바뀌면, 새 묶음이 올 때까지 보던 것을 쓴다
    if (!join.reel) return reel?.failed ? false : wait(outer, inner, t);
    if (ready && ready !== join.reel) {
      const here = Math.floor(when(ready, t, lead));
      open(ready, here);
      if (nearest(ready, here)) {                      // 새 묶음의 그림이 풀린 뒤에 바꾼다. 그 전에 바꾸면 한순간 비어 깜빡인다
        open(join.reel, NONE);
        Object.assign(join, { reel: ready, place: null });
      }
    }
    join.place ??= stem(join.reel.name) === stem(name) ? seats(outer, inner, join.reel) : { W: outer.stage.offsetWidth, H: outer.stage.offsetHeight, legs: [] };
    if (join.t !== t || join.lead !== lead) {
      Object.assign(join, { t, lead });
      join.still = false;
      clearTimeout(join.timer);
      join.timer = setTimeout(() => { join.still = true; Site.stage.redraw(); }, REST);
    }
    const at = when(join.reel, t, lead);
    const cut = half(join.reel);
    const passed = at > cut + 0.5;
    open(join.reel, Math.floor(at));
    const here = settle(join, at);
    /* 빨리 넘겨 이 둘레에 아직 풀린 장이 없으면, 밑의 장면이 비치지 않게 보던 장을 그대로 두고 기다린다. 풀리는 대로 다시 그린다(open) */
    if (!nearest(join.reel, Math.floor(here)) && join.box?.style.opacity > 0) {
      /* 앞 장면에 다 왔는데도 못 풀었으면, 보던 장이 앞 장면으로 스며들게 한다. 그대로 두면 앞 장면의 물건(3번)이 그 위에 먼저 뜬다 */
      if (!lead && t < BLEND && join.box === outer.film?.box) join.box.style.opacity = Math.min(join.box.style.opacity, t / BLEND);
      return true;
    }
    /* 완성된 장면 위에서는 끝까지 짙게 둔다. 덮개가 이어받았거나 이어받을 것이다 */
    const made = passed && Site.made(inner.el);
    if (made && (inner.veil?.up || t < 1 - BLEND)) join.solid = true;
    show(passed ? inner : outer, join, here, made && join.solid ? 1 : Math.min(1, passed ? (1 - t) / BLEND : t / BLEND + (lead && at)));
    join.box = (passed ? inner : outer).film.box;
    if (made && join.solid) inner.el.dataset.cover = '';
    if (inner.film?.box.style.opacity > 0) lift(inner, 0);
    hide(passed ? outer : inner);
    hidden.delete(passed ? inner : outer);
    if (!passed) hidden.add(inner);
    else if (outer.el.dataset.leave === 'out') hidden.add(outer);   // 빠져나오는 장면(8번)은 다음 장면보다 위에 있다
    return true;
  };
  /* 이음이 끝났거나 멀어졌다 */
  const clear = (outer, inner) => {
    if (!joins.has(outer)) return;
    const join = joins.get(outer);
    const { reel, timer } = join;
    clearTimeout(timer);
    joins.delete(outer);
    [outer, inner].forEach((scene) => { hidden.delete(scene); hide(scene); });
    if (join.solid && outer.now.out >= 1 && inner.now.out <= 0) land(inner, join);
    else if (join.solid) delete inner.el.dataset.cover;
    if (reel) open(reel, outer.now.out >= 1 ? reel.frames.length - 1 : 0);
  };

  document.addEventListener('DOMContentLoaded', () => {
    const all = [...document.querySelectorAll('.scene')].map((el) => ({ el, view: el.querySelector('.view') }));
    /* 가까이 오면 받고, 이어서 그다음 이음까지 미리 받는다. 빨리 내려가도 기다리지 않게 한다 */
    const ahead = () => all.forEach((scene, i) => {
      if (scene.el.dataset.film && all[i + 1]) Site.stage.near(scene.el, async () => {
        await load(pick(scene, all[i + 1]));
        if (all[i + 2]) load(pick(all[i + 1], all[i + 2]));
      });
    });
    /* 지금 쓸 묶음만 풀어 둔다. use가 false면(멀어졌으면) 모두 내려놓는다 */
    const tidy = (scene, i, use = true) => {
      const { film, filmSets = '' } = scene.el.dataset;
      if (film && all[i + 1]) keep(film, filmSets.split(' '), use ? pick(scene, all[i + 1]) : '', scene.el.getBoundingClientRect().bottom < innerHeight);
    };
    all.forEach((scene, i) => Site.stage.far(scene.el, () => tidy(scene, i, false), () => tidy(scene, i)));
    /* 낮밤이나 화면 모양이 바뀌면 쓸 묶음도 바뀐다. 다음 이음에서 멈칫하지 않게 바로 받는다 */
    const turn = () => { all.forEach((scene, i) => tidy(scene, i)); ahead(); };
    ahead();
    document.addEventListener('site:theme', turn);
    Site.stage.size(() => { joins.forEach((join) => { join.place = null; }); turn(); });   // 자리도 다시 잰다
  });

  /* 손이 넘기는 장(grown)이 있는 묶음을 지금 화면에서 쓸 수 있나 */
  const grows = (el) => {
    const all = [...document.querySelectorAll('.scene')];
    const [outer, inner] = [el, all[all.indexOf(el) + 1]].map((one) => ({ el: one, view: one.querySelector('.view') }));
    const name = pick(outer, inner);
    return Boolean(reels.get(name)?.frames && motion[name]?.grown);
  };

  Site.film = { draw, clear, cover: shroud, grows, lead: (el, far) => leads.set(el, far), led, hides: (scene) => hidden.has(scene), place: (el, where, shape) => places.set(el, { where, shape }), seat: (el, side, kind) => places.get(el)?.where(side, kind) ?? null };
  /* 붙어 있지 않은 장면을 잇는 9→10(js/scenes/09-skills/pull.js)과 10→11(js/scenes/10-works/wind.js)도 같은 묶음을 같은 방법으로 받고 풀어 쓴다 */
  Site.film.strip = { load, open, keep, nearest, spread, get: (name) => reels.get(name) };
})();
