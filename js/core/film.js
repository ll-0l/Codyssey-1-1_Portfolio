/* 이음 그림: 두 장면 사이를 미리 그려 둔 그림 36장(되감기는 72장)으로 잇는다. 스크롤이 필름처럼 앞뒤로 넘긴다.
   장면에 data-film="23"과 data-film-sets="wide-day tall-day"(있는 묶음)를 적으면 쓰고,
   묶음이 없거나 아직 못 받았으면 portal.js가 ㅇ을 통과하는 방식으로 잇는다.
   묶음은 images/joins/23-wide-day.bin처럼 그림을 이어 붙인 파일이다. 절반까지는 앞 장면, 나머지는 다음 장면이다.
   그림은 앞 장면의 그림 상자(.view)에서 시작해 다음 장면의 그림 상자에서 끝난다. 상자가 없는 장면은 Site.film.place(장면, 함수)로
   자리를 알려 준다. 함수는 { x, y, w, h }(화면 px)를, 이 화면에서 그림이 맞지 않으면 null을 돌려준다.
   since를 함께 주면 그 장부터 다음 장면의 자리로 옮겨 간다 */
(() => {
  'use strict';
  const half = ({ frames }) => frames.length / 2;   // 이 장까지는 앞 장면, 그다음 장부터는 다음 장면
  const AHEAD = 6;                      // 지금 장의 앞뒤로 풀어 둘 장 수. 모두 풀어 두면 메모리를 너무 쓴다
  const REST = 140;                     // 스크롤이 멈췄다고 보는 시간(ms)
  const BLEND = 0.025;                  // 처음과 끝에서 장면 그림과 겹치는 만큼
  const reels = new Map();              // 이름 → { frames, size }
  const joins = new Map();              // 앞 장면 → { reel } 지금 이어지는 중인 것
  const places = new Map();             // 그림 상자가 없는 장면 → 자리를 알려 주는 함수
  const hidden = new Set();             // 이음 그림이 한쪽 장면 위에 있는 동안 가려 둘 다른 쪽 장면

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
  const load = async (name) => {
    if (!name || reels.has(name)) return;
    const reel = { frames: null };
    reels.set(name, reel);
    try {
      const answer = await fetch(`images/joins/${name}.bin`);
      if (!answer.ok) throw new Error(`${answer.status}`);
      reel.frames = unpack(await answer.arrayBuffer());
      open(reel, 0);
    } catch (error) {
      console.warn('이음 그림을 받지 못했어요:', name, error.message);
    }
  };
  /* 지금 화면 모양과 낮밤에 맞는 묶음의 이름. 없으면 '' */
  const art = ({ view }) => (view ? getComputedStyle(view).getPropertyValue('--art').trim() || 'wide' : '');
  const pick = (outer, inner) => {
    const { film, filmSets = '' } = outer.el.dataset;
    if (!film) return '';
    const [from, to] = [art(outer), art(inner)];
    if (from && to && from !== to) return '';          // 두 장면의 그림 모양이 다르면 이을 수 없다
    const kind = `${from || to}-${Site.theme.dark ? 'night' : 'day'}`;
    return filmSets.split(' ').includes(kind) ? `${film}-${kind}` : '';
  };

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
  const nearest = ({ frames }, here) => {
    for (let far = 0; far <= AHEAD; far += 1) {
      const frame = [frames[here - far], frames[here + far]].find((one) => one?.picture);
      if (frame) return frame.picture;
    }
    return null;
  };

  /* ---------- 그리기 ---------- */
  const layer = (scene) => {
    if (scene.film) return scene.film;
    const box = document.createElement('div');
    box.className = 'film';
    box.setAttribute('aria-hidden', 'true');
    const canvas = document.createElement('canvas');
    box.append(canvas, document.createElement('i'));
    scene.pane.append(box);
    scene.film = { box, canvas, pen: canvas.getContext('2d'), shown: '' };
    return scene.film;
  };
  /* 그림이 놓일 자리. 앞 장면의 자리에서 다음 장면의 자리로 옮겨 간다.
     그림 상자가 없는 장면(6번)은 화면을 다 채우지 않을 수 있어, 카메라가 멀리 있을 때만 그 자리에 맞춘다 */
  const seat = (scene, side, kind) => {
    if (places.has(scene.el)) return places.get(scene.el)(side, kind);
    const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = scene.view;
    return { x, y, w, h };
  };
  const seats = (outer, inner, kind, reel) => {
    const [from, to] = [seat(outer, 'exit', kind), seat(inner, 'enter', kind)];
    const [first, last] = places.has(outer.el) ? [0, 6] : places.has(inner.el) ? [to?.since ?? (kind === 'tall' ? 26 : half(reel)), reel.frames.length - 1] : [0, reel.frames.length - 1];   // 세로 그림은 물건이 화면 안에 다 들어온 뒤에 자리를 줄인다
    return from && to ? { from, to, first, last, W: outer.stage.offsetWidth, H: outer.stage.offsetHeight } : null;
  };
  const spot = ({ from, to, first, last }, at) => {
    const t = Math.min(1, Math.max(0, (at - first) / (last - first)));
    const k = t * t * (3 - 2 * t);
    return ['x', 'y', 'w', 'h'].map((key) => from[key] + (to[key] - from[key]) * k);
  };
  /* 자리가 화면보다 좁거나 낮으면 남는 옆과 위아래를, 그림의 맨 가장자리(하늘, 구름, 종이)를 거울처럼 번갈아 뒤집어 채운다 */
  const EDGE = { wide: 0.18, tall: 0.05 };   // 거울로 쓸 가장자리의 너비(그림 너비에 견준 값). 이보다 안쪽에는 물건이 있다
  const BAND = 0.08;                         // 위아래에 거울로 쓸 띠의 높이(그림 높이에 견준 값)
  const spread = (pen, picture, [x, y, w, h], wide, tall) => {
    const edge = w > h ? EDGE.wide : EDGE.tall;
    const strip = w * edge;
    const cut = picture.width * edge;
    const lay = (from, left, turned) => {
      pen.save();
      pen.translate(left + (turned ? strip : 0), y);
      if (turned) pen.scale(-1, 1);
      pen.drawImage(picture, from, 0, cut, picture.height, 0, 0, strip + 1 / 2, h);
      pen.restore();
    };
    for (let i = 1, left = x - strip; left > -strip; i += 1, left -= strip) lay(0, left, i % 2 === 1);
    for (let i = 1, left = x + w; left < wide; i += 1, left += strip) lay(picture.width - cut, left, i % 2 === 1);
    const band = h * BAND;
    const row = picture.height * BAND;
    const stack = (from, top, turned) => {
      pen.save();
      pen.translate(x, top + (turned ? band : 0));
      if (turned) pen.scale(1, -1);
      pen.drawImage(picture, 0, from, picture.width, row, 0, 0, w, band + 1 / 2);
      pen.restore();
    };
    for (let i = 1, top = y - band; top > -band; i += 1, top -= band) stack(0, top, i % 2 === 1);
    for (let i = 1, top = y + h; top < tall; i += 1, top += band) stack(picture.height - row, top, i % 2 === 1);
    pen.drawImage(picture, x, y, w, h);
  };
  const show = (scene, { reel, place }, at, opacity) => {
    const film = layer(scene);
    const here = Math.floor(at);
    const picture = nearest(reel, here);
    film.box.style.opacity = picture ? opacity.toFixed(3) : 0;
    if (!picture) return;
    const next = here !== half(reel) ? reel.frames[here + 1]?.picture : null;
    const part = next && picture === reel.frames[here].picture ? Math.min(1, Math.max(0, (at - here - 0.2) / 0.6)) : 0;   // 넘어가는 동안만 두 장을 섞는다
    const { canvas, pen } = film;
    const sharp = picture.width / Math.min(place.from.w, place.to.w);
    const [wide, tall] = [Math.round(place.W * sharp), Math.round(place.H * sharp)];
    if (canvas.width !== wide || canvas.height !== tall) Object.assign(canvas, { width: wide, height: tall });
    const where = spot(place, at);
    pen.setTransform(sharp, 0, 0, sharp, 0, 0);
    pen.globalAlpha = 1;
    spread(pen, picture, where, place.W, place.H);
    if (part) {
      pen.globalAlpha = part;
      spread(pen, next, where, place.W, place.H);
    }
  };
  const hide = (scene) => { if (scene.film) scene.film.box.style.opacity = 0; };

  /* t: 0이면 앞 장면, 1이면 다음 장면. 이을 수 있으면 true */
  const draw = (outer, inner, t) => {
    const name = pick(outer, inner);
    const ready = reels.get(name)?.frames ? reels.get(name) : null;
    if (!joins.has(outer)) {
      const place = ready && seats(outer, inner, art(outer) || art(inner), ready);
      joins.set(outer, { reel: place ? ready : null, place });   // 도중에 방식이 바뀌지 않게 처음에 정한다
      if (!ready) load(name);
    }
    const join = joins.get(outer);
    if (!join.reel) return false;
    join.place ??= seats(outer, inner, art(outer) || art(inner), join.reel);
    if (!join.place) { clear(outer, inner); return false; }
    if (ready) join.reel = ready;
    else load(name);
    if (join.t !== t) {
      join.t = t;
      join.still = false;
      clearTimeout(join.timer);
      join.timer = setTimeout(() => { join.still = true; Site.stage.redraw(); }, REST);
    }
    const flow = t * (join.reel.frames.length - 1);
    const at = join.still ? Math.round(flow) : flow;   // 멈추면 두 장이 겹쳐 보이지 않게 한 장에 맞춘다
    const cut = half(join.reel);
    const passed = at > cut + 0.5;
    open(join.reel, Math.floor(at));
    show(passed ? inner : outer, join, passed ? Math.max(at, cut + 1) : Math.min(at, cut), Math.min(1, passed ? (1 - t) / BLEND : t / BLEND));
    hide(passed ? outer : inner);
    hidden.delete(passed ? inner : outer);
    if (!passed) hidden.add(inner);
    else if (outer.el.dataset.leave === 'out') hidden.add(outer);   // 빠져나오는 장면(8번)은 다음 장면보다 위에 있다
    return true;
  };
  /* 이음이 끝났거나 멀어졌다 */
  const clear = (outer, inner) => {
    if (!joins.has(outer)) return;
    const { reel, timer } = joins.get(outer);
    clearTimeout(timer);
    joins.delete(outer);
    [outer, inner].forEach((scene) => { hidden.delete(scene); hide(scene); });
    if (reel) open(reel, outer.now.out >= 1 ? reel.frames.length - 1 : 0);
  };

  document.addEventListener('DOMContentLoaded', () => {
    if (navigator.connection?.saveData) return;   // 데이터 절약을 켠 기기에는 받게 하지 않는다
    const all = [...document.querySelectorAll('.scene')].map((el) => ({ el, view: el.querySelector('.view') }));
    all.forEach((scene, i) => {
      if (scene.el.dataset.film && all[i + 1]) Site.stage.near(scene.el, () => load(pick(scene, all[i + 1])));
    });
    Site.stage.size(() => joins.forEach((join) => { join.place = null; }));   // 화면 크기가 바뀌면 자리를 다시 잰다
  });

  Site.film = { draw, clear, hides: (scene) => hidden.has(scene), place: (el, where) => places.set(el, where) };
})();
