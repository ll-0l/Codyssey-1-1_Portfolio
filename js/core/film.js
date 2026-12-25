/* 이음 그림: 두 장면 사이를 미리 그려 둔 그림 36장으로 잇는다. 스크롤이 필름처럼 앞뒤로 넘긴다.
   장면에 data-film="23"과 data-film-sets="wide-day tall-day"(있는 묶음)를 적으면 쓰고,
   묶음이 없거나 아직 못 받았으면 portal.js가 ㅇ을 통과하는 방식으로 잇는다.
   묶음은 images/joins/23-wide-day.bin처럼 그림 36장을 이어 붙인 파일이다 */
(() => {
  'use strict';
  const CUT = 18;                       // 18장까지는 앞 장면, 19장부터는 다음 장면
  const AHEAD = 6;                      // 지금 장의 앞뒤로 풀어 둘 장 수. 모두 풀어 두면 메모리를 너무 쓴다
  const REST = 140;                     // 스크롤이 멈췄다고 보는 시간(ms)
  const BLEND = 0.025;                  // 처음과 끝에서 장면 그림과 겹치는 만큼
  const reels = new Map();              // 이름 → { frames, size }
  const joins = new Map();              // 앞 장면 → { reel, layers } 지금 이어지는 중인 것
  const hidden = new Set();             // 이음 그림이 앞 장면 위에 있는 동안 가려 둘 다음 장면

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
  const pick = ({ el, view }) => {
    const { film, filmSets = '' } = el.dataset;
    if (!film) return '';
    const kind = `${getComputedStyle(view).getPropertyValue('--art').trim() || 'wide'}-${Site.theme.dark ? 'night' : 'day'}`;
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
    scene.view.append(box);
    scene.film = { box, canvas, pen: canvas.getContext('2d'), shown: '' };
    return scene.film;
  };
  const show = (scene, reel, at, opacity) => {
    const film = layer(scene);
    const here = Math.floor(at);
    const picture = nearest(reel, here);
    film.box.style.opacity = picture ? opacity.toFixed(3) : 0;
    if (!picture) return;
    const next = here !== CUT ? reel.frames[here + 1]?.picture : null;
    const part = next && picture === reel.frames[here].picture ? Math.min(1, Math.max(0, (at - here - 0.2) / 0.6)) : 0;   // 넘어가는 동안만 두 장을 섞는다
    const { canvas, pen } = film;
    if (canvas.width !== picture.width || canvas.height !== picture.height) Object.assign(canvas, { width: picture.width, height: picture.height });
    pen.globalAlpha = 1;
    pen.drawImage(picture, 0, 0);
    if (part) {
      pen.globalAlpha = part;
      pen.drawImage(next, 0, 0);
    }
  };
  const hide = (scene) => { if (scene.film) scene.film.box.style.opacity = 0; };

  /* t: 0이면 앞 장면, 1이면 다음 장면. 이을 수 있으면 true */
  const draw = (outer, inner, t) => {
    const name = pick(outer);
    const ready = reels.get(name)?.frames ? reels.get(name) : null;
    if (!joins.has(outer)) {
      joins.set(outer, { reel: ready });          // 도중에 방식이 바뀌지 않게 처음에 정한다
      if (!ready) load(name);
    }
    const join = joins.get(outer);
    if (!join.reel) return false;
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
    const passed = at > CUT + 0.5;
    open(join.reel, Math.floor(at));
    show(passed ? inner : outer, join.reel, passed ? Math.max(at, CUT + 1) : Math.min(at, CUT), Math.min(1, passed ? (1 - t) / BLEND : t / BLEND));
    hide(passed ? outer : inner);
    if (passed) hidden.delete(inner);
    else hidden.add(inner);
    return true;
  };
  /* 이음이 끝났거나 멀어졌다 */
  const clear = (outer, inner) => {
    if (!joins.has(outer)) return;
    const { reel, timer } = joins.get(outer);
    clearTimeout(timer);
    joins.delete(outer);
    hidden.delete(inner);
    [outer, inner].forEach(hide);
    if (reel) open(reel, outer.now.out >= 1 ? reel.frames.length - 1 : 0);
  };

  document.addEventListener('DOMContentLoaded', () => {
    if (navigator.connection?.saveData) return;   // 데이터 절약을 켠 기기에는 받게 하지 않는다
    document.querySelectorAll('[data-film]').forEach((el) => {
      Site.stage.near(el, () => load(pick({ el, view: el.querySelector('.view') })));
    });
  });

  Site.film = { draw, clear, hides: (scene) => hidden.has(scene) };
})();
