/* 1번 첫 화면: 유리 조각에 덮인 이름. 마우스와 손가락에 조각이 비켜나고, 누르거나 스크롤하면 걷히며 인사가 나온다.
   유리는 .view의 그림 위에 WebGL로 그린다. WebGL이 없거나 움직임 줄이기를 켜면 처음부터 드러난 이름을 보여 준다 */
(() => {
  'use strict';
  const { SCENES, Glass, Shards, Camera, Hand, Cue, Light, Gleam } = Site.welcome;
  const scene = document.getElementById('hero');
  const main = document.querySelector('main');
  const view = scene.querySelector('.view');
  const canvas = view.querySelector('canvas');
  const cover = view.querySelector('.cover');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const light = Light.create();
  const gleam = Gleam.create();
  let glass = null;
  let key = '';
  let shards = null;
  let camera = null;
  let cue = null;
  let active = true;                    // 화면에 보이는 동안만 그린다
  let left = 0;                         // 첫 화면에 머문 만큼(0~1). 스크롤이 카메라를 뒤로 물린다
  let frame = 0;
  let last = 0;
  let hint = 0;
  let rest = 0;

  const pick = () => getComputedStyle(view).getPropertyValue('--art').trim() || 'wide';
  const smooth = (t) => t * t * (3 - 2 * t);

  /* ---------- 그림: <picture>가 고른 것을 유리의 바탕으로 함께 쓴다 ---------- */
  const photo = (dark = Site.theme.dark) => view.querySelector(dark ? '.night img' : '.day img');
  const fits = (img, [w, h]) => img.complete && img.naturalWidth && Math.abs(img.naturalWidth / img.naturalHeight / (w / h) - 1) < 0.02;
  const lay = (img, dark) => {
    light.set(dark);
    glass.scene(img, SCENES[key].size, 1);
  };
  const paint = async () => {
    const at = key;
    const dark = Site.theme.dark;
    const img = photo(dark);
    img.loading = 'eager';
    while (!fits(img, SCENES[at].size)) await new Promise((done) => { img.addEventListener('load', done, { once: true }); });
    if (at !== key || dark !== Site.theme.dark) return false;
    lay(img, dark);
    return true;
  };
  /* 낮밤이 바뀔 때: 그림이 와 있으면 그 자리에서 그려야 낮과 밤이 겹치며 바뀐다 */
  const relight = () => {
    if (!shards) return;
    const dark = Site.theme.dark;
    if (!fits(photo(dark), SCENES[key].size)) { paint().then(wake); return; }
    lay(photo(dark), dark);
    if (!active) return;
    cancelAnimationFrame(frame);
    draw(performance.now());
  };

  /* ---------- 상태 → 화면 ---------- */
  const words = () => {
    const open = !glass || Boolean(shards?.open);
    scene.classList.toggle('met', open);
    cover.hidden = !glass;
    cover.setAttribute('aria-pressed', String(open));
  };
  const show = async () => {
    const next = pick();
    if (next === key) { wake(); return; }
    key = next;
    if (!await paint()) return;
    const cfg = SCENES[key];
    const open = Boolean(shards?.open) || calm.matches || left > 0;
    shards = Shards.create(cfg);
    camera = Camera.create(cfg.near);
    cue = Cue.create(cfg);
    if (open) {
      cue.stop();
      shards.reveal(true, middle(), true);
    }
    camera.step(1, open, true);
    shine();
    words();
    scene.classList.add('ready');
    wake();
    waitCue();
  };
  const act = (at) => {
    if (!shards) return;
    shards.reveal(!shards.open, at, calm.matches);
    shine();
    hand.drop();
    cue.stop();
    clearTimeout(hint);
    words();
    wake();
  };

  /* ---------- 그리기: 움직이는 것이 있을 때만 다음 장을 그린다 ---------- */
  function draw(now) {
    const dt = Math.min(Math.max((now - last) / 16.7, 0.25), 2.5) || 1;   // 막 깨어난 첫 장은 거꾸로 셈될 수 있다
    last = now;
    const at = hand.step(dt);
    const touch = at && (!shards.open || at.held) ? at : null;   // 이름이 드러난 뒤에는 끌 때만 남은 조각이 움직인다
    const ghost = touch || shards.open || calm.matches ? null : cue.hand(now);
    const live = shards.step(dt, calm.matches ? null : touch || ghost) || ghost;
    const moving = camera.step(dt, shards.open, calm.matches, shards.open ? smooth(left) : 0);
    const moved = light.step(dt, touch || ghost, SCENES[key].size);
    const glow = gleam.step(now);
    glass.draw(shards.data, shards.count, camera.view, light, SCENES[key].rings, glow);
    if (!glow) nextGleam(now);
    if (moving && left === 1) Site.stage.redraw();   // 이음은 카메라를 따라 ㅇ의 자리를 다시 잰다
    frame = (live || moving || moved || glow) && active && !document.hidden && !main.inert ? requestAnimationFrame(draw) : 0;
  }
  function wake() {
    if (!shards || frame || !active || main.inert) return;   // 메뉴가 펼쳐진 동안(inert)에는 쉰다
    last = performance.now();
    frame = requestAnimationFrame(draw);
  }

  /* 한동안 움직임이 없으면 바람이 스치듯 조각 사이가 벌어진다 */
  function waitCue() {
    clearTimeout(hint);
    cue.rest(performance.now());
    again();
  }
  function again() {
    const wait = cue.wait;
    if (wait !== null) hint = setTimeout(() => { wake(); again(); }, wait + 20);
  }
  /* 이름이 드러나 있는 동안 가끔 ㅇ 유리에 빛이 지나간다 */
  function shine() {
    if (shards.open && !calm.matches) gleam.start(performance.now());
    else gleam.stop();
  }
  function nextGleam(now) {
    clearTimeout(rest);
    const wait = gleam.wait(now);
    if (wait !== null) rest = setTimeout(wake, wait + 20);
  }

  /* ---------- 이벤트 ---------- */
  const place = ({ clientX, clientY }) => {
    const box = canvas.getBoundingClientRect();
    const [w, h] = SCENES[key].size;
    return { x: (clientX - box.left) / box.width * w, y: (clientY - box.top) / box.height * h };
  };
  const middle = () => {
    const [w, h] = SCENES[key].size;
    return { x: w / 2, y: h * 0.45 };
  };
  const stirred = () => {
    if (!shards) return;
    if (!shards.open) waitCue();
    wake();
  };
  const hand = Hand.create(cover, place, stirred, (at) => !shards || shards.open || !shards.over(at));

  const start = () => {
    try { glass = Glass.create(canvas); } catch (error) { console.warn(error); }
    if (!glass) {
      canvas.hidden = true;
      scene.classList.add('ready');
      words();
      return;
    }
    cover.addEventListener('click', (event) => {
      if (!hand.dragged) act(event.detail ? place(event) : middle());   // 키보드로 누르면 가운데서 걷힌다
    });
    document.addEventListener('site:theme', relight);
    document.addEventListener('visibilitychange', wake);
    new MutationObserver(wake).observe(main, { attributes: true, attributeFilter: ['inert'] });
    new ResizeObserver(show).observe(view);
    /* 다른 쪽 낮밤 그림은 첫 화면이 다 뜬 뒤에 받아 둔다 */
    const spare = () => setTimeout(() => { photo(!Site.theme.dark).loading = 'eager'; }, 1500);
    if (document.readyState === 'complete') spare();
    else addEventListener('load', spare, { once: true });
  };
  /* 누르지 않고 지나가도 이름은 드러난다. 이야기는 드러난 보라 ㅇ 속으로 들어가며 시작한다 */
  Site.stage.add(scene, (now) => {
    const back = !active;
    active = now.active && now.out < 1;
    left = now.hold;
    if (shards && !shards.open && left > 0.12) {
      const far = now.out > 0.3;                                  // 메뉴로 멀리 건너뛰었을 때
      act(middle());
      if (far) {
        shards.reveal(true, middle(), true);
        camera.step(1, true, true);
      }
    }
    else if (active && (back || left > 0)) wake();   // 다른 장면에서 한 번에 돌아왔을 때도 지금 모습으로 다시 그린다
  });
  /* 이야기로 들어가는 문: 지금 카메라로 본 보라 ㅇ의 구멍 */
  Site.stage.setRing(scene, 'exit', () => {
    if (!glass || !camera) return null;
    const { size: [w, h], rings: [{ hole: [x, y, r] }] } = SCENES[key];
    const [cx, cy, zoom] = camera.view;
    const wide = view.offsetWidth;
    const radius = r / w / zoom * wide;
    return { x: view.offsetLeft + (x - cx) / zoom / w * wide, y: view.offsetTop + (y - cy) / zoom / h * view.offsetHeight, rx: radius, ry: radius, tilt: 0 };
  });
  start();
})();
