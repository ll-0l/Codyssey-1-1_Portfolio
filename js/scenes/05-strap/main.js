/* 5번 지하철 손잡이. 스크롤하면 손잡이가 내려오고, 손으로 끌어 내려도 된다. 어느 만큼 내려오면 그림자 손이 붙잡고,
   그때 문장이 올라오며 아이가 끝까지 당긴다. 붙잡힌 손잡이는 마우스를 올려도 흔들리지 않는다. 누르기, 끌기 → 내려간 정도(pull) → 그림자 손(hand.js) → 손잡이와 그림자, 문장 */
(() => {
  'use strict';
  const scene = document.getElementById('scene-5');
  if (!scene) return;
  const view = scene.querySelector('.view');
  const page = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
  const smooth = (t) => t * t * (3 - 2 * t);
  const SCROLL = { from: 0.12, to: 0.5 };   // 머무는 길이(hold)의 어디에서 어디까지 스크롤이 손잡이를 내리나
  const ENOUGH = 0.45;                      // 이만큼 끌고 놓으면 끝까지 내려간다

  const motion = Site.strap.motion();
  const hand = Site.strap.hand();
  let now = { in: 0, hold: 0, out: 0, active: false };
  let live = null;                          // 지금 쓰는 겹 그림
  let form = '';
  let pulled = false;                       // 손으로 끝까지 내렸는지
  let drag = null;                          // { from, start }
  let fist = null;                          // 잡기 전까지 나오는 주먹 그림자
  let hover = false;                        // 커서가 고리 위에 있는지
  let mouse = null;                         // 마우스가 화면의 어디에 있는지. 손가락으로 쓰면 null
  let beside = false;                       // 주먹 그림자가 마우스를 따라다니는 중인지
  let ready = 0;                            // 손잡이를 잡을 수 있게 된 뒤 지난 시간(초)
  let waiting = 1;                          // 기다리는 손(1)과 쥐려는 손(0) 사이
  let frame = 0;
  let last = 0;

  const unit = () => live.box.clientWidth / live.size[0];
  const byScroll = () => smooth(clamp((now.hold - SCROLL.from) / (SCROLL.to - SCROLL.from)));
  /* 스크롤이나 방문자의 손이 바라는 만큼. 그림자 손이 쥐고 나면 아이가 끝까지 당긴다 */
  const want = () => (drag ? drag.want : now.out > 0 || pulled ? 1 : byScroll());
  const rest = () => { motion.roll.to = 0; motion.pitch.to = 0; };
  const aim = () => {
    motion.pull.to = hand.holding ? 1 : want();
    if (now.out > 0 || hand.caught) rest();
  };

  /* ---------- 주먹 그림자가 나올 자리 ----------
     잡을 수 있게 되면 고리 아래에 바로 나오고, 마우스가 가까이 오면 움직이는 동안에도 곁을 따라다닌다. 손잡이를 잡으면 사라진다 */
  const SOON = 0.7;                         // 장면에 들어와 나오기까지(초)
  const LOW = 0.25;                         // 스크롤로 이만큼 내려오기 전까지는 보인다
  const NEAR = 2.3;                         // 마우스가 고리 반지름의 몇 배 안에 들어오면 따라다니나
  const AWAY = 2.8;                         // 이만큼 멀어지면 고리 아래로 돌아간다. 둘 사이를 띄워 경계에서 왔다 갔다 하지 않는다
  const hint = (gap) => {
    const free = !drag && !hand.caught && motion.pull.value < LOW && now.in === 1 && now.out === 0;
    ready = free ? ready + gap : 0;
    if (ready < SOON) return null;
    const [home, cy, , outer] = live.ring;
    const low = cy + motion.pull.value * live.drop;
    const cx = home - Math.sin(motion.roll.value * Math.PI / 180) * (cy - live.hinge);   // 옆으로 기울면 고리의 가운데도 옮겨 간다
    const at = mouse && spot(mouse);
    beside = Boolean(at) && Math.hypot(at.x - home, at.y - low) < outer * (beside ? AWAY : NEAR);
    const px = live.size[0] / (form === 'phone' ? 390 : 1600);
    const clear = outer + (form === 'phone' ? 28 : 48) * px;
    if (!beside) return [cx, low + clear];
    /* 주황 고리 뒤에 가려지거나 보라 손잡이, 아이의 손과 겹치지 않게 고리의 아래쪽 둘레와 그 오른쪽에서만 움직인다 */
    const x = Math.max(at.x + 5 * px, home - outer * 0.6);
    const y = clamp(at.y + 43 * px, low, low + outer * 1.7);
    return [x, Math.max(y, low + Math.sqrt(Math.max(0, clear ** 2 - (x - cx) ** 2)))];
  };

  /* ---------- 그리기 ---------- */
  const paint = (time) => {
    const pull = motion.pull.value;
    const pose = { pull, roll: motion.roll.value, tilt: motion.tilt, shut: hand.shut, reach: hand.reach(pull) };
    live.hung(pose);
    live.draw({ ...pose, wait: waiting, time, dark: page.dataset.theme === 'dark' });
    scene.dataset.told = hand.holding ? 'yes' : 'no';                 // 문장의 모양은 css/stage.css
    scene.classList.toggle('caught', hand.caught);                    // 붙잡힌 동안은 끌 수 있다는 커서도 없다
    live.grip.setAttribute('aria-pressed', String(pull > 0.97));
  };
  const tick = (stamp) => {
    if (!live) { frame = 0; return; }
    const gap = Math.min(0.05, Math.max(0.004, (stamp - last) / 1000 || 0.016));   // 막 깨어난 첫 장은 거꾸로 셈될 수 있다
    last = stamp;
    hand.tick(gap, motion.pull.value, want());
    aim();
    motion.tick(gap, Boolean(drag), hand.shut);
    const idle = motion.pull.value > 0.015 || drag ? 0 : 1;
    waiting = clamp(waiting + Math.sign(idle - waiting) * gap / 0.18);
    paint(stamp / 1000);
    fist.tick(gap, hint(gap));
    /* 이음 도중에 손잡이가 움직이면 ㅇ의 자리도 함께 옮긴다 */
    if (motion.pull.value !== motion.pull.to && (now.in < 1 || now.out > 0)) Site.stage.redraw();
    const seen = now.active && now.in > 0.05 && now.out < 1;
    frame = live && seen ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => {
    if (frame || !live) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  /* ---------- 스크롤 ---------- */
  Site.stage.add(scene, (next) => {
    now = next;
    if (next.in < 1) { pulled = false; drag = null; }   // 앞 장면으로 돌아갈 때는 손잡이가 먼저 올라간다
    /* 멀리 건너뛰어 왔을 때는 기다리지 않고 제자리에 둔다 */
    const skipped = next.out > 0 || next.in < 0.05;
    if (skipped) hand.jump(next.out > 0);
    aim();
    if (skipped) Object.assign(motion.pull, { value: motion.pull.to, pace: 0 });
    if (next.in === 1 && next.out === 0 && next.active) motion.start();
    if (next.active) wake();
  });
  const place = () => {
    const [W, H] = live ? live.size : [100, 100];
    const [x, y, inner] = live ? live.ring : [];
    const wide = view.offsetWidth;
    return { x: view.offsetLeft + x / W * wide, y: view.offsetTop + (y + clamp(motion.pull.value) * live.drop) / H * view.offsetHeight, rx: inner / W * wide, ry: inner / W * wide, tilt: 0 };
  };

  /* ---------- 손 ---------- */
  const spot = ({ clientX, clientY }) => {
    const box = live.box.getBoundingClientRect();
    const k = box.width / live.size[0];
    return { x: (clientX - box.left) / k, y: (clientY - box.top) / k };
  };
  const follow = (event) => {
    if (hand.caught) return;                // 그림자 손이 쥐고 있으면 방문자의 마우스에 흔들리지 않는다
    const { x, y } = spot(event);
    const [cx, cy] = live.ring;
    const centre = cy + motion.pull.value * live.drop;
    /* 고리 아래가 커서를 따라온다: 옆으로 46px(1600 화면)에 약 3.5도, 위아래 10px에 앞뒤 약 5도 */
    motion.roll.to = clamp(-Math.atan2(x - cx, 940) * 180 / Math.PI, -8, 8);
    motion.pitch.to = drag ? 0 : clamp((y - centre) / 12.5 * 5, -9, 9) * 0.6;
  };
  /* 마법의 빛이 가까이 오면 손잡이가 그쪽으로 기운다. 손이 닿아 있을 때는 손을 따른다 */
  document.addEventListener('site:light', ({ detail }) => {
    if (detail.scene !== 5 || !live || hover || drag || hand.caught) return;
    const away = spot({ clientX: detail.x, clientY: detail.y }).x - live.ring[0];
    const calm = clamp((now.hold - 0.8) / 0.12);   // 떠나기 전에 가만히 서야 6번으로 가는 이음 그림의 첫 장과 겹친다
    motion.roll.to = Math.abs(away) < 420 ? clamp(-Math.atan2(away, 940) * 180 / Math.PI * 0.7, -6, 6) * (1 - calm) : 0;
  });
  const grab = (y) => { fist.stop(); drag = { from: y, start: motion.pull.value, want: motion.pull.value }; scene.classList.add('held'); wake(); };
  const move = (y) => {
    const to = drag.start + (y - drag.from) / live.drop;
    /* 끝에서는 고무줄처럼 조금만 더 간다 */
    drag.want = to > 1 ? 1 + (to - 1) * 0.12 : to < 0 ? to * 0.12 : to;
  };
  const drop = () => {
    if (!drag) return;
    drag = null;
    scene.classList.remove('held');
    pulled = hand.caught || motion.pull.value > ENOUGH;
    rest();
    aim();
    wake();
  };
  const listen = ({ grip }) => {
    grip.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      if (drag) move(spot(event).y);
      hover = true;
      follow(event);
      wake();
    });
    grip.addEventListener('pointerleave', () => { hover = false; if (!drag) rest(); });
    grip.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'touch' || event.button || hand.caught) return;
      grip.setPointerCapture(event.pointerId);
      grab(spot(event).y);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) => grip.addEventListener(name, drop));

    /* 손가락: 아래로 끌면 손잡이가, 위로 쓸면 화면이 움직인다 */
    let first = null;
    grip.addEventListener('touchstart', (event) => { first = event.touches.length === 1 ? spot(event.touches[0]) : null; }, { passive: true });
    grip.addEventListener('touchmove', (event) => {
      if (!first) return;
      const at = spot(event.touches[0]);
      if (!drag) {
        if (at.y <= first.y || hand.caught || motion.pull.value > 0.97 || !event.cancelable) { first = null; return; }
        grab(first.y);
      }
      event.preventDefault();
      move(at.y);
      if (!hand.caught) motion.roll.to = clamp(-Math.atan2(at.x - first.x, 940) * 180 / Math.PI, -6, 6);
    }, { passive: false });
    ['touchend', 'touchcancel'].forEach((name) => grip.addEventListener(name, () => { first = null; drop(); }));

    /* 키보드: 엔터나 스페이스로 내리고 올린다 */
    grip.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      pulled = !pulled;
      aim();
      wake();
    });
  };

  /* 주먹 그림자가 따라갈 마우스의 자리. 창 밖으로 나가면 잊는다 */
  document.addEventListener('pointermove', ({ pointerType, clientX, clientY }) => { mouse = pointerType === 'touch' ? null : { clientX, clientY }; }, { passive: true });
  page.addEventListener('pointerleave', () => { mouse = null; });

  /* ---------- 불러오기: 앞 장면쯤 왔을 때 한 번 ---------- */
  const shape = () => (getComputedStyle(view).getPropertyValue('--art').trim() === 'tall' ? 'phone' : 'desktop');
  const load = async () => {
    const kind = shape();
    if (calm.matches || form === kind) return;
    form = kind;
    const next = await Site.strap.build(kind).catch((error) => { console.error(error); return null; });
    if (form !== kind) { next?.free(); return; }   // 기다리는 동안 화면이 돌아갔거나 멀리 지나갔다
    live?.free();
    live = next;
    scene.classList.toggle('live', Boolean(live));
    ['enter', 'exit'].forEach((side) => Site.stage.setRing(scene, side, live ? place : null));
    if (!live) { delete scene.dataset.told; return; }
    fist = Site.strap.hint(kind, live.size);
    live.box.insertBefore(fist.node, live.box.lastElementChild);   // 주황 손잡이보다 뒤에
    view.append(live.box);
    listen(live);
    hand.jump(want() >= 1);
    aim();
    Object.assign(motion.pull, { value: motion.pull.to, pace: 0 });
    paint(0);
    Site.stage.redraw();
    wake();
  };
  const near = (n) => { if (n >= 3 && n <= 7) load(); };
  document.addEventListener('site:scene', ({ detail }) => near(detail.n));
  /* 멀리 지나가면 그림을 내려놓는다 */
  Site.stage.far(scene, () => {
    form = '';
    if (!live) return;
    live.free();
    live = null;
    drag = null;
    scene.classList.remove('live', 'caught');
    delete scene.dataset.told;
    ['enter', 'exit'].forEach((side) => Site.stage.setRing(scene, side, null));
  }, load);
  Site.stage.size(() => { if (form) { load(); wake(); } });
  new MutationObserver(wake).observe(page, { attributes: true, attributeFilter: ['data-theme'] });
  if (now.active) load();
})();
