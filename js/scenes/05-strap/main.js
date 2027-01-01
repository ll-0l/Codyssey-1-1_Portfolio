/* 5번 지하철 손잡이. 스크롤하면 손잡이가 내려오고, 손으로 끌어 내려도 된다. 어느 만큼 내려오면 그림자 손이 붙잡고,
   그때 문장이 올라오며 아이가 끝까지 당긴다. 붙잡힌 손잡이는 마우스를 올려도 흔들리지 않는다. 누르기, 끌기 → 내려간 정도(pull) → 그림자 손(hand.js) → 손잡이와 그림자, 문장 */
(() => {
  'use strict';
  const scene = document.getElementById('scene-5');
  if (!scene) return;
  const view = scene.querySelector('.view');
  const page = document.documentElement;
  const calm = Site.calm;
  const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
  const smooth = (t) => t * t * (3 - 2 * t);
  const SCROLL = { from: 0.12, to: 0.5 };   // 머무는 길이(hold)의 어디에서 어디까지 스크롤이 손잡이를 내리나
  const ENOUGH = 0.1;                       // 살짝 당겨 이만큼만 내려와도 나머지는 놓지 않아도 저절로 내려간다
  const SURE = 0.08;                        // 시범이 내려 둔 고리를 쥐기만 한 것은 아니게, 적어도 이만큼은 끌어야 한다

  const motion = Site.strap.motion();
  const hand = Site.strap.hand();
  let now = { in: 0, hold: 0, out: 0, active: false };
  let live = null;                          // 지금 쓰는 겹 그림
  let form = '';
  let pulled = false;                       // 손으로 끝까지 내렸는지
  let drag = null;                          // { from, start, want, done: 저절로 내려가기 시작했나 }
  let train = null;                         // 지하철이 달릴 때 지나가는 창틀 그늘(train.js)
  let rode = { ride: false, pull: false };  // 들어올 때, 내려갈 때 한 번씩만 지나간다
  let demo = null;                          // 빛이 손잡이를 내려 보이는 시범(hint.js)
  let led = 0;                              // 시범이 지금 끌어 내린 만큼
  let hover = false;                        // 커서가 고리 위에 있는지
  let waiting = 1;                          // 기다리는 손(1)과 쥐려는 손(0) 사이
  let frame = 0;
  let last = 0;

  const unit = () => live.box.clientWidth / live.size[0];
  const byScroll = () => smooth(clamp((now.hold - SCROLL.from) / (SCROLL.to - SCROLL.from)));
  /* 스크롤이나 방문자의 손이 바라는 만큼. 그림자 손이 쥐고 나면 아이가 끝까지 당긴다 */
  const made = () => Site.made(scene);       // 한 번 끝까지 내렸으면 첫 화면으로 돌아갈 때까지 내려와 있다(js/core/made.js)
  const want = () => (made() ? 1 : drag && !drag.done ? drag.want : now.out > 0 || pulled || drag?.done ? 1 : byScroll());
  const rest = () => { motion.roll.to = 0; motion.pitch.to = 0; };
  const aim = () => {
    motion.pull.to = hand.holding ? 1 : Math.max(want(), led);
    if (now.out > 0 || hand.caught || led) rest();
  };

  /* ---------- 글자 없는 시범 ---------- */
  const LOW = 0.12;                         // 스크롤이 손잡이를 이만큼 내리기 전까지 보인다
  const show = (gap) => {
    const free = !drag && !hand.caught && !pulled && now.in === 1 && now.out === 0 && byScroll() < LOW;
    const [cx, cy, inner, outer] = live.ring;
    const turn = motion.roll.value * Math.PI / 180;
    const long = cy + (inner + outer) / 2 - live.hinge;      // 끈이 달린 데에서 잡을 자리까지
    led = demo.step(gap, free, [cx - Math.sin(turn) * long, live.hinge + Math.cos(turn) * long + motion.pull.value * live.drop]);
    if (free && demo.idle >= Site.finger.ALONE) pulled = true;
  };

  Site.strap.far = () => (drag || pulled ? clamp(motion.pull.value) : 0);      // 방문자가 끌어 내린 만큼. js/core/lead.js가 본다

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
  /* 소리는 손잡이가 실제로 움직인 만큼만 난다(js/sound/score.js). 내려가는 빠르기와, 처음 들어왔을 때 앞뒤로 흔들리는 빠르기. 빛의 시범은 조용하다 */
  let tilted = 0;
  const hum = (gap) => {
    const swing = (motion.tilt - tilted) / gap;
    tilted = motion.tilt;
    if (now.in < 1 || now.out > 0 || led) return;
    Site.feel?.flow('strap', Math.max(0, motion.pull.pace), 0.05, { far: motion.pull.value });
    if (motion.swinging) Site.feel?.flow('sway', Math.abs(swing), 0.05, { far: motion.tilt > 0 ? 1 : 0 });
  };
  /* 지하철 소리가 나는 때에 창틀 그늘도 지나간다. 들어와 흔들릴 때와, 손잡이가 정말로 내려갈 때. 빛의 시범에는 지나가지 않는다 */
  const pass = (gap) => {
    if (now.in < 1 || now.out > 0) { train.stop(); return; }
    if (!rode.ride && motion.swinging) rode.ride = hand.caught || train.go('ride', motion.age) || motion.age > 1.5;   // 그림이 조금 늦게 와도 남은 만큼은 지나간다
    const { value, pace } = motion.pull;
    if (!rode.pull && !led && !made() && value > 0.06 && pace > 0.25) { rode.pull = true; train.go('pull'); }
    else if (rode.pull && value < 0.03) rode.pull = false;
    train.tick(gap);
  };
  const tick = (stamp) => {
    if (!live) { frame = 0; return; }
    const gap = Math.min(0.05, Math.max(0.004, (stamp - last) / 1000 || 0.016));   // 막 깨어난 첫 장은 거꾸로 셈될 수 있다
    last = stamp;
    hand.tick(gap, motion.pull.value, want());
    show(gap);
    aim();
    motion.tick(gap, Boolean((drag && !drag.done) || led), hand.shut);
    const idle = motion.pull.value > 0.015 || drag ? 0 : 1;
    waiting = clamp(waiting + Math.sign(idle - waiting) * gap / 0.18);
    paint(stamp / 1000);
    hum(gap);
    pass(gap);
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
    if (next.in < 1 || next.out > 0) { demo?.stop(); led = 0; }   // 넘어가는 동안에는 시범을 거둔다
    if (next.in < 1 && !made()) { pulled = false; drag = null; }   // 다 내리기 전에 앞 장면으로 돌아갈 때는 손잡이가 먼저 올라간다
    /* 멀리 건너뛰어 왔을 때는 기다리지 않고 제자리에 둔다 */
    const skipped = next.out > 0 || next.in < 0.05;
    if (skipped) hand.jump(next.out > 0 || made());
    aim();
    if (skipped) Object.assign(motion.pull, { value: motion.pull.to, pace: 0 });
    if (next.in === 1 && next.out === 0 && next.active) motion.start();
    if (next.active) wake();
  });
  /* 첫 화면으로 돌아갔다(js/core/restart.js) */
  document.addEventListener('site:restart', () => {
    pulled = hover = false;
    drag = null;
    led = 0;
    hand.jump(false);
    motion.rewind();
    rode = { ride: false, pull: false };
    train?.stop();
    scene.classList.remove('held');
    if (!live) return;
    demo.stop();
    paint(0);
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
    if (detail.scene !== 5 || !live || hover || drag || led || hand.caught) return;
    const away = spot({ clientX: detail.x, clientY: detail.y }).x - live.ring[0];
    const calm = clamp((now.hold - 0.8) / 0.12);   // 떠나기 전에 가만히 서야 6번으로 가는 이음 그림의 첫 장과 겹친다
    motion.roll.to = Math.abs(away) < 420 ? clamp(-Math.atan2(away, 940) * 180 / Math.PI * 0.7, -6, 6) * (1 - calm) : 0;
  });
  const grab = (y) => { demo.stop(true); led = 0; drag = { from: y, start: motion.pull.value, want: motion.pull.value }; scene.classList.add('held'); wake(); };
  const move = (y) => {
    const to = drag.start + (y - drag.from) / live.drop;
    /* 끝에서는 고무줄처럼 조금만 더 간다 */
    drag.done ||= to >= ENOUGH && to - drag.start > SURE;
    drag.want = to > 1 ? 1 + (to - 1) * 0.12 : to < 0 ? to * 0.12 : to;
  };
  const drop = () => {
    if (!drag) return;
    const { done } = drag;
    drag = null;
    scene.classList.remove('held');
    pulled = done || hand.caught;                 // 누르기만 했거나 살짝 건드린 것이면 도로 올라간다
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
      if (made()) return;
      pulled = !pulled;
      aim();
      wake();
    });
  };

  /* ---------- 불러오기: 앞 장면쯤 왔을 때 한 번 ---------- */
  const shape = () => (getComputedStyle(view).getPropertyValue('--art').trim() === 'tall' ? 'phone' : 'desktop');
  const load = async () => {
    const kind = shape();
    if (calm.matches || form === kind) return;
    form = kind;
    const next = await Site.strap.build(kind).catch((error) => { console.error(error); return null; });
    if (form !== kind) { next?.free(); return; }   // 기다리는 동안 화면이 돌아갔거나 멀리 지나갔다
    train?.free();
    live?.free();
    live = next;
    scene.classList.toggle('live', Boolean(live));
    ['enter', 'exit'].forEach((side) => Site.stage.setRing(scene, side, live ? place : null));
    if (!live) { delete scene.dataset.told; return; }
    demo ??= Site.strap.hint(view);
    demo.seat(kind, live.size, live.ring);
    view.append(live.box);
    train = Site.strap.train(kind, live);
    train.load();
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
    train.free();
    live.free();
    demo.stop();
    led = 0;
    live = null;
    drag = null;
    scene.classList.remove('live', 'caught');
    delete scene.dataset.told;
    ['enter', 'exit'].forEach((side) => Site.stage.setRing(scene, side, null));
  }, load);
  Site.stage.size(() => { if (form) { load(); wake(); } });
  new MutationObserver(() => { train?.load(); wake(); }).observe(page, { attributes: true, attributeFilter: ['data-theme'] });
  if (now.active) load();
})();
