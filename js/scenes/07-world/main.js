/* 7번 물레 위에서 자라는 세계. 문지르면 물레가 돌고, 도는 만큼 그릇이 떠올라 세계로 핀다. 손이 닿은 자리부터 마을이 자란다.
   세계가 다 피는 순간에 문장이 나온다(data-told). 만지지 않아도 스크롤하거나 잠시 머물면 물레가 저절로 돌아 같은 순서로 끝난다.
   손짓, 스크롤 → 물레(wheel) → 자란 정도(growth) → 그림(stage) */
(() => {
  'use strict';
  const el = document.getElementById('scene-7');
  const canvas = document.getElementById('seven-view');
  if (!el || !canvas) return;
  const { scenes, growth, ripple, stage, wheel, demo, grip } = Site.seven;
  const pane = el.querySelector('.pane');
  const view = el.querySelector('.view');
  const page = document.documentElement;
  const calm = Site.calm;
  /* 머무는 길이(hold)의 어디에서 어디까지 스크롤이 물레를 돌리나. 그 앞은 방문자가 만질 자리. 휴대폰은 한 번 쓸면 바로 돌기 시작하게 2~4번과 같은 거리(화면의 3분의 1)로 */
  const thumb = matchMedia('(pointer: coarse)');
  const SCROLL = { get from() { return thumb.matches ? 0.16 : 0.32; }, to: 0.74 };
  const RAISE = 0.3;                        // 자라는 동안 그릇이 떠오르는 데 쓰는 몫
  const { ENOUGH } = Site.finger;           // 손으로 이만큼 키우면 나머지는 물레가 마저 돌려 완성한다
  const ONCE = { push: 0.22, lap: 0.7 };     // 그만큼 자라지 않았어도 누른 채 한 번 쓱 밀거나(바퀴 수), 한쪽으로 한 바퀴 돌리면 이어진다. 그냥 지나가는 마우스는 한쪽으로 돌지 않으므로 바퀴는 누르지 않아도 친다
  const RIM = 1.4;                          // 물레를 잡을 수 있는 자리: 물이 고인 판의 몇 배까지
  const LAP = { in: 0.6, out: 1.6 };        // 가로 그림에서 그릇 둘레를 크게 돌리는 손: 시범의 빛이 도는 길의 몇 배 안쪽부터 몇 배 바깥까지
  const HOVER = 0.5;                        // 누르지 않고 마우스만 지나간 것은 절반만 친다. 다른 데로 가던 마우스가 세계를 다 키워 버리지 않게
  const AGAIN = 3;                          // 돌리다 멈춘 뒤 때를 다시 세기까지(초). js/core/lead.js의 문구가 이때 다시 나온다
  const MEANT = 1.1;                        // 누르지 않은 마우스는 이만큼(바퀴 수) 이어서 문질러야 만진 것으로 본다. 그냥 지나가는 마우스에는 물레만 조금 돈다
  const SIDE = 40;                          // 막 들어왔을 때 댄 손가락이 물레를 돌리는 것으로 보일 만큼 옆으로 움직인 길이(px)
  const LONG = 700;                         // 또는 이만큼 대고 있으면(ms)
  const READ = 1.4;                         // 다 자라 문장이 나온 뒤 이만큼은(초) 물레를 돌리던 손을 스크롤로 보지 않는다. js/core/pause.js의 READ와 같다
  const REST = { spin: 0.14, grow: 0.3, ring: 0.12, done: 0.05, back: 0.14 };   // 손을 대지 않아도 도는 빠르기(1초에 몇 바퀴)

  const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
  const near = (value, to, k) => value + (to - value) * Math.min(1, k);
  const within = (u, v, [x, y, rx, ry]) => ((u - x) / rx) ** 2 + ((v - y) / ry) ** 2 < 1;

  const at = { x: 0, y: 0, on: false, down: false, moved: 0, seen: false, early: false, since: 0, side: 0, rise: 0 };   // 손의 자리. early: 막 들어왔을 때 댄 손가락, since: 댄 때, side와 rise: 그 뒤로 옆과 위아래로 움직인 길이(px)
  const { hand } = stage;
  let now = { in: 0, hold: 0, out: 0, active: false };
  let state = 'spin';      // spin 도는 그릇 → grow 자라는 중 → ring 고리가 그려짐 → done, back은 앞 장면으로 돌아가는 중
  let kind = '';           // d 가로 그림, p 세로 그림
  let scene = null;
  let box = null;
  let live = false;
  let away = false;        // 멀어져서 그림을 내려놓은 동안
  let alone = false;       // 오래 머물러 저절로 돌기 시작했다
  let waited = false;      // 그것이 기다린 때문인가. 방문자가 다시 돌리면 맡긴다
  let hurry = false;       // 스크롤이 문장을 기다리며 멈춰 있다
  let leaving = false;     // 문장을 읽고 아래로 쓸었다. 고리를 마저 빨리 그리면 js/core/pause.js가 넘겨 준다
  let gust = 1;
  let light = null;        // 시범을 보이는 빛 (js/core/finger.js)
  let ghost = null;        // 그 빛의 자리
  let rubbed = 0;          // 마우스가 이어서 문지른 바퀴 수
  let given = 0;           // 누른 채 물레를 민 바퀴 수
  let wound = 0;           // 한쪽으로 돌린 바퀴 수
  let pause = 0;           // 마지막으로 문지르거나 스크롤한 뒤 지난 때(초)
  let idle = 0;
  let wait = 0;
  let swell = 0;
  let last = 0;
  let frame = 0;

  const night = () => page.dataset.theme === 'dark';
  const side = () => (night() ? 'N' : 'D');
  const sun = () => (night() ? 1 : 0);

  const here = () => now.in === 1 && now.out === 0;
  const kept = () => Site.made.kept(el);    // 완성하고 떠났다 돌아왔다. 더는 만져지지 않는다(js/core/made.js)
  /* 막 들어와 화면이 붙잡혀 있는 동안 댄 손가락은 앞 장면에서 이어 쓸던 중일 수 있다. 옆으로도 움직이거나 오래 대고 있어야 물레를 만진 것으로 본다 */
  const rubs = () => !at.early || (at.side > SIDE && at.side * 2 > at.rise) || performance.now() - at.since > LONG;
  const once = () => given >= ONCE.push || Math.abs(wound) >= ONCE.lap;
  const meant = () => (at.down && rubs()) || rubbed > MEANT || once();
  const hold = () => grip.open(live && here() && (state === 'spin' || state === 'grow' || (state === 'ring' && wait < READ)));   // 이때만 손가락을 붙잡는다. 문장을 읽은 뒤에는 물레 위를 쓸어도 스크롤된다

  /* ---------- 순서 ---------- */
  const say = (on) => { el.dataset.told = on ? 'yes' : 'no'; };      // 문장의 모양은 css/stage.css
  const grown = (on) => { el.dataset.grown = on ? 'yes' : 'no'; };    // 다 자란 마을은 마법의 빛에 창문을 켠다 (js/magic/reply.js)
  const reset = () => {
    state = 'spin';
    idle = wait = swell = rubbed = given = wound = 0;
    alone = waited = hurry = leaving = false;
    wheel.reset();
    say(false);
    stage.sweep = stage.rise = stage.glow = stage.bud = stage.clay = 0;
    grown(false);
    growth.fill(0);
    ripple.still();
  };
  const finish = () => {
    state = 'done';
    growth.fill(1);
    wheel.fill();
    say(true);
    stage.sweep = stage.rise = stage.glow = stage.clay = 1;
    grown(true);
  };

  /* 물레가 돈 만큼 자라게 한다. 스크롤이 바라는 만큼보다 덜 돌았으면 물레가 서둘러 돈다 */
  const follow = (dt) => {
    const t = clamp((now.hold - SCROLL.from) / (SCROLL.to - SCROLL.from));
    const enough = state === 'grow' && here() && (once() || Math.max(wheel.grown, growth.whole) >= ENOUGH);      // 이만큼 자랐으면 손을 대고 있든 떼든 나머지는 물레가 마저 돌려 완성한다
    const want = now.out > 0 || alone || enough ? 1 : t * t * (3 - 2 * t);
    if (state === 'spin' && want > 0) { state = 'grow'; pause = 0; }
    if (state === 'grow' && here() && !at.down && pause - AGAIN > Site.finger.ALONE && !alone) alone = waited = true;      // 조금 돌리다 멈춘 사람에게도 나머지를 마저 보인다
    const growing = state === 'grow';
    wheel.tick(dt, { base: REST[state], want: growing ? want : 0, most: now.out > 0 ? 6 : hurry ? 2.8 : enough ? 1.4 : alone ? 0.95 : 1.4, growing });
    stage.spun = wheel.spun;
    if (growing) growth.lift(wheel.grown, RAISE, dt * (now.out > 0 ? 4 : 1.3));
  };

  /* 하늘로 솟은 탑을 만져도 발밑의 땅이 자란다 (stage.js의 foot과 같은 셈) */
  const foot = (u, v) => {
    const [x, y, rx, ry] = scene.world;
    const a = (u - x) / rx;
    const b = (v - y) / ry;
    const long = Math.hypot(a, b) || 0.001;
    const k = Math.min(1, (0.85 - 0.35 * Math.max(0, -b / long)) / long);
    return [x + a * k * rx, y + b * k * ry];
  };

  const touch = (dt) => {
    const u = (at.x - box.x) / box.w;
    const v = (at.y - box.y) / box.h;
    const soft = state === 'spin' || state === 'grow';
    const hit = within(u, v, scene.world) || (soft && within(u, v, scene.clay));
    const wet = within(u, v, scene.pond) && !hit;
    const vane = stage.sweep >= 1 && at.on && scene.sails.some(([x, y, r]) => Math.hypot((u - x) * scene.ratio, v - y) < r * scene.ratio * 1.25);
    gust = near(gust, vane ? 7 : 1, dt * (vane ? 3 : 0.8));
    const [px, py, prx, pry] = scene.pond;
    canvas.classList.toggle('touchable', !kept() && (hit ? state !== 'done' : within(u, v, [px, py, prx * RIM, pry * RIM]) || laps(u, v)));
    canvas.classList.toggle('alive', vane);
    if (at.on) {
      hand[0] = near(hand[0], u, dt * 14);
      hand[1] = near(hand[1], v, dt * 14);
    }
    hand[3] = near(hand[3], at.on && hit && stage.sweep >= 1 ? 1 : 0, dt * 5);
    if (hit && !soft) at.moved = Math.max(0, at.moved - dt * 6);
    if (!at.on || !stage.loaded[side()]) return;
    if (hit && soft && (state === 'grow' || meant())) {
      const [x, y] = foot(u, v);
      const r = kind === 'p' ? 0.15 : 0.07;
      state = 'grow';
      growth.touch(x * growth.w, y * growth.h, r * growth.w, dt * 5.5 * (at.down ? (at.moved > 0 ? 1 : 0.35) : at.moved > 0 ? HOVER : 0));
      at.moved = Math.max(0, at.moved - dt * 6);
    }
    if (wet && at.moved > 0) {
      const [x, y, rx, ry] = scene.pond;
      ripple.drop((u - x) / rx, (v - y) / ry, 0.07, 0.12);
      at.moved = Math.max(0, at.moved - dt * 6);
    }
  };

  const tell = (dt) => {
    if (state === 'spin') {
      stage.turn += dt * wheel.step;
      idle = here() ? idle + dt : 0;                                 // 다 들어와 멈춘 뒤부터 센다. 다른 장면에 다녀오면 처음부터
      /* 빛이 물레를 돌려 보이는 동안 그릇의 입술도 조금 피어났다 가라앉는다 */
      const t = light.turn(idle);
      swell = near(swell, here() && t > 0.25 && stage.loaded[side()] ? 0.32 : 0, dt * (t > 0.25 ? 2.4 : 1.6));
      alone = waited = idle >= Site.finger.ALONE;
    } else {
      const left = Math.ceil(stage.turn * scene.turns) / scene.turns - stage.turn;
      stage.turn += Math.min(left, dt * 0.1);
      swell = near(swell, 0, dt);
    }
    if (state === 'back') {
      stage.sweep = Math.max(0, stage.sweep - dt * 4);
      stage.rise = Math.max(0, stage.rise - dt * 4);
      stage.glow = Math.max(0, stage.glow - dt * 4);
      if (growth.sink(dt * 2.6)) reset();
    }
    stage.clay = Math.max(growth.clay, swell);
    stage.bud = near(stage.bud, state === 'grow' && at.on && growth.clay < 1 ? 0.06 : 0, dt * 3);
    if (state === 'grow' && growth.whole > 0.985) { state = 'ring'; wait = 0; say(true); }
    if (state === 'ring') {
      const fast = now.out > 0 || leaving ? 4 : 1;
      wait += dt * fast;
      stage.rise = Math.min(1, stage.rise + dt * fast / 2.6);
      const x = clamp((wait - 0.5) / 2.4);
      stage.sweep = x * x * (3 - 2 * x);
      if (stage.sweep >= 1) { state = 'done'; grown(true); }
    }
    if (state === 'done') {
      stage.rise = Math.min(1, stage.rise + dt / 2.6);
      stage.glow = Math.min(1, stage.glow + dt / 2.2);
    }
    /* 해가 지고 뜨는 데 2초. 반대쪽 그림을 다 받은 뒤에 넘어간다 */
    const to = sun();
    if (stage.dark !== to && stage.loaded[side()]) stage.dark = to ? Math.min(1, stage.dark + dt / 2) : Math.max(0, stage.dark - dt / 2);
    const off = night() ? 'D' : 'N';
    if (stage.dark === to && stage.loaded[side()] && stage.loaded[off]) stage.free(off);
  };

  /* 글자 없는 시범: 빛이 물레 판을 돌려 보이고, 판도 그만큼 돈다. 만지기 시작하면 물러난다. 저절로 자랄 때는 빛이 함께 돌린다 */
  const lead = (dt) => {
    pause = at.down ? 0 : pause + dt;
    if (pause > 0.5) rubbed = Math.max(0, rubbed - dt);
    if (pause > 0.3 && !once()) wound = Math.sign(wound) * Math.max(0, Math.abs(wound) - dt * 0.5);
    const before = ghost;
    const more = state === 'grow' && !alone && !at.down && growth.whole < ENOUGH;      // 돌리다 멈춘 사람에게도 처음부터 다시 보인다. 이때는 길만 보이고 물레는 돌리지 않는다
    const t = here() && (state === 'spin' || more) ? light.turn(state === 'spin' ? idle : pause - AGAIN) : 0;
    ghost = t ? demo.path(t, scene) : state === 'grow' && alone && here() && !at.down ? demo.round(stage.time, scene) : null;
    if (t && before && state === 'spin') turn(before, ghost, true);
    light.show(ghost && demo.spot(ghost, box), dt);
  };

  /* ---------- 그리기: 장면이 보이는 동안만 ---------- */
  /* 느린 기기에서는 앞뒤 장면과 이어지는 동안 세 번에 한 번만 그려 스크롤에 힘을 준다 */
  let slow = 0;
  let beat = 0;
  const skip = () => slow > 0.024 && (now.in < 1 || now.out > 0) && ++beat % 3 > 0;
  const seen = () => live && now.active && now.in > 0 && now.out < 1;
  const tick = (stamp) => {
    const dt = Math.min(0.05, Math.max(0.004, (stamp - last) / 1000 || 0.016));   // 막 깨어난 첫 장은 거꾸로 셈될 수 있다
    last = stamp;
    slow = near(slow, dt, 0.1);
    lead(dt);
    follow(dt);
    touch(dt);
    tell(dt);
    hold();
    stage.time += dt;
    stage.wind = (stage.wind + dt * 2.6 * gust) % scene.mills;
    stage.flow = (stage.flow + dt * 20) % scene.pours;
    const tilt = at.seen ? [(at.x / pane.clientWidth - 0.5) * 2, (at.y / pane.clientHeight - 0.5) * 2] : [0, 0];
    stage.look = [near(stage.look[0], tilt[0], dt * 3), near(stage.look[1], tilt[1], dt * 3)];
    growth.step(dt * clamp(wheel.speed * 1.5, 0.1, 1.6) * (state === 'grow' ? wheel.driven : 1), at.on);      // 손이 멈추면 번지던 것도 멈춘다
    ripple.step(dt);
    if (!el.classList.contains('live')) fresh();
    else if (!skip()) stage.draw();
    frame = seen() ? requestAnimationFrame(tick) : 0;
  };
  /* 쉬는 사이에 낮밤이 바뀌었으면 화면에 나오기 전에 그 모습으로 다시 그려 둔다. 해가 지고 뜨는 것은 보고 있을 때만 */
  const fresh = () => {
    if ((frame && el.classList.contains('live')) || !live) return;
    if (stage.dark !== sun() && stage.loaded[side()]) stage.dark = sun();
    if (stage.dark === sun() && stage.draw()) el.classList.add('live');
  };
  const wake = () => {
    if (frame || !seen()) return;
    fresh();
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  /* 그림이 늦게 오면 문장을 오래 숨기지 않는다 */
  let slowly = 0;
  const late = () => { slowly ||= setTimeout(() => { slowly = 0; if (!live) delete el.dataset.told; }, 4000); };

  /* ---------- 스크롤 ---------- */
  Site.stage.add(el, (next) => {
    const before = now;
    now = next;
    if (next.hold !== before.hold) pause = 0;
    if (!here()) light?.hide();
    hold();
    if (!live) { if (next.active && next.in === 1) late(); return; }
    if (next.in < 1 && state !== 'spin' && next.out <= 0) {          // 다 자라기 전에 앞 장면으로 돌아가면 세계가 다시 그릇으로 가라앉는다
      if (Site.made(el)) { if (state !== 'done') finish(); }
      else if (next.in <= 0) reset();
      else { state = 'back'; say(false); }
    }
    if (next.out >= 1 || (next.out > 0 && before.out >= 1)) { if (state !== 'done') finish(); }
    if (next.active && next.in > 0) other();
    wake();
  });
  document.addEventListener('site:pause', ({ detail }) => { if (detail.n === 7) { hurry = true; wake(); } });
  document.addEventListener('site:hurry', ({ detail }) => { if (detail.n === 7) leaving = true; });
  /* 첫 화면으로 돌아갔으면(js/core/restart.js) 그림을 내려놓은 뒤라도 처음의 그릇이다. 내려놓은 동안에는 문장을 그림과 함께 둔다 */
  document.addEventListener('site:restart', () => {
    if (!growth.w) return;
    light?.hide();
    reset();
    if (!live) delete el.dataset.told;
  });
  /* 들어올 때의 ㅇ은 그릇의 열린 입이다. 나갈 때는 고리(data-ring) */
  const mouth = () => {
    const [x, y, rx, ry] = scene.mouth;
    return { x: box.x + x * box.w, y: box.y + y * box.h, rx: rx * box.w, ry: ry * box.h, tilt: 0 };
  };

  /* ---------- 불러오기 ---------- */
  const place = () => {
    box = { x: view.offsetLeft, y: view.offsetTop, w: view.offsetWidth, h: view.offsetHeight };
    stage.size(canvas, pane.clientWidth, pane.clientHeight, box);
    demo.place(box, scene, pane.clientHeight - 40);
    grip.place(box, scene, pane.clientHeight - 40, demo.orbit);
  };
  const shape = () => (getComputedStyle(view).getPropertyValue('--art').trim() === 'tall' ? 'p' : 'd');
  /* 반대쪽(낮이면 밤) 그림은 장면에 들어온 뒤에 파일만 받아 둔다. 바꿀 때 그래픽 메모리에 올린다 */
  let asked = '';
  const other = () => {
    if (asked === kind || !stage.loaded[side()]) return;
    asked = kind;
    stage.fetch(night() ? 'D' : 'N').catch(() => { asked = ''; });
  };
  const open = async () => {
    const want = shape();
    if (kind === want) { place(); wake(); return; }
    const done = Site.made(el) || (now.in > 0 && (state === 'ring' || state === 'done' || now.hold > SCROLL.to || now.out > 0));   // 완성하지 않고 멀리 갔다가 위에서 다시 내려오면 처음의 그릇이다
    const part = now.in > 0 && state === 'grow' ? wheel.grown : 0;      // 자라던 중에 휴대폰을 돌리거나 창을 바꾸면 그만큼 자란 데서 이어 간다
    kind = want;
    asked = '';
    scene = scenes[want];
    live = false;
    el.classList.remove('live');
    place();
    growth.resize(want === 'p' ? 90 : 160, scene);
    [hand[0], hand[1]] = [scene.clay[0], scene.clay[1] - scene.clay[3] * 0.7];
    hand[2] = want === 'p' ? 0.04 : 0.087;
    stage.dark = sun();
    if (done) finish(); else reset();
    if (!done && part) {
      state = 'grow';
      wheel.fill(part);
      growth.lift(part, RAISE, 1);
    }
    await stage.open(want, scene);
    if (kind !== want) return;       // 기다리는 사이에 멀어졌거나 화면 모양이 바뀜
    await stage.load(scene, side());
    if (kind !== want) return;
    live = true;
    say(state === 'done');
    canvas.tabIndex = 0;
    Site.stage.setRing(el, 'enter', mouth);
    Site.stage.redraw();
    wake();
  };
  const show = () => {
    if (calm.matches || away) return;
    open().catch((error) => { console.warn(error); live = false; el.classList.remove('live'); delete el.dataset.told; });   // 그림을 못 받으면 정지 그림이 남는다
  };
  Site.stage.near(el, async () => {
    if (calm.matches) return;
    try { if (!await stage.init(canvas)) return; } catch (error) { console.warn(error); return; }
    pane.append(demo.pad, grip.pad);
    light = Site.finger(demo.pad);
    show();
    let soon = 0;
    Site.stage.size(() => { clearTimeout(soon); soon = setTimeout(show, 120); });
    /* 다섯 화면 넘게 멀어지면 그래픽 메모리를 비우고 정지 그림만 남긴다. 다시 가까워지면 받아 둔 파일로 올린다 */
    Site.stage.far(el, () => {
      away = true;
      live = false;
      kind = '';
      el.classList.remove('live');
      delete el.dataset.told;
      stage.rest();
    }, () => { away = false; show(); });
    document.addEventListener('site:theme', () => {
      if (away) return;
      if (!stage.loaded[side()]) {
        if (!frame) el.classList.remove('live');      // 쉬는 동안 바뀌었으면 새 그림을 다 받을 때까지 정지 그림을 보인다
        stage.load(scene, side()).then(fresh).catch((error) => {
          console.warn(error);
          if (el.classList.contains('live')) return;
          live = false; kind = ''; delete el.dataset.told;      // 끝내 못 받으면 정지 그림과 문장을 보인다. 다음에 다시 열 때 새로 받는다
        });
      }
      wake();
    });
  });

  /* ---------- 손 ---------- */
  /* 그림 위의 점이 물레 판의 어느 쪽(각도, 바퀴 수)인가. 판의 행렬은 places.js */
  const angle = (u, v) => {
    const m = scene.plate;
    const z = m[2] * u + m[5] * v + m[8];
    return Math.atan2((m[1] * u + m[4] * v + m[7]) / z, (m[0] * u + m[3] * v + m[6]) / z) / (2 * Math.PI);
  };
  /* 그릇 둘레를 크게 도는 손인가, 그 둘레의 어느 쪽(바퀴 수)인가. 판의 각도와 같은 쪽으로 커진다 */
  const laps = (u, v) => {
    if (!demo.orbit || (state !== 'spin' && state !== 'grow')) return false;
    const [x, y, rx, ry] = demo.orbit;
    const far = Math.hypot((u - x) / rx, (v - y) / ry);
    return far > LAP.in && far < LAP.out;
  };
  const round = (u, v) => {
    const [x, y, rx, ry] = demo.orbit;
    return -Math.atan2((v - y) / ry, (u - x) / rx) / (2 * Math.PI);
  };
  /* 손이 a에서 b로 가며 그릇 둘레를 돈 바퀴 수. 그릇 바로 위를 지날 때는 각이 뛰므로 세지 않는다 */
  const wind = (a, b) => {
    const [x, y, rx, ry] = demo.orbit ?? scene.pond;
    const [p, q] = [a, b].map(([u, v]) => [(u - x) / rx, (v - y) / ry]);
    const way = Math.atan2(p[0] * q[1] - p[1] * q[0], p[0] * q[0] + p[1] * q[1]);
    const inner = Math.min(Math.hypot(...p), Math.hypot(...q));
    const outer = Math.max(Math.hypot(...p), Math.hypot(...q));
    return inner > 0.3 && outer < 1.9 && Math.abs(way) < 2.4 ? way / (2 * Math.PI) : 0;
  };
  /* 손이 a에서 b로 지나간 만큼 물레를 민다. 판 위에서는 판을 잡고 돌리듯, 흙과 세계 위에서는 앞면을 옆으로 밀듯. 그릇 둘레를 크게 돌면 돈 만큼 */
  const turn = (a, b, shown = false) => {
    const [x, y, rx, ry] = scene.pond;
    const lap = laps(...b);
    if (!shown && rubs()) { wound += wind(a, b); pause = 0; }
    const over = !lap && (within(...b, scene.world) || (growth.clay < 0.6 && within(...b, scene.clay)));
    if (!lap && !over && !within(...b, [x, y, rx * RIM, ry * RIM])) return;
    const plain = Math.hypot(b[0] - a[0], (b[1] - a[1]) / scene.ratio) / (2 * Math.PI * scene.clay[2]);
    if (!shown) { rubbed += lap ? Math.abs(spin(round(...b) - round(...a))) * 1.8 : plain; pause = 0; }      // 크게 도는 손은 반 바퀴 남짓이면 만진 것으로 본다
    if (!shown && waited && meant()) alone = waited = false;
    if (state === 'spin' && !shown && meant() && stage.loaded[side()]) state = 'grow';
    const way = over ? plain * Math.sign(b[0] - a[0]) * (Math.abs(b[0] - a[0]) * scene.ratio > Math.abs(b[1] - a[1]) * 0.3) : lap ? round(...b) - round(...a) : angle(...b) - angle(...a);
    const turns = over ? way : spin(way);
    if (!shown && at.down && rubs()) given += Math.abs(turns);
    const much = shown || at.down ? 1 : HOVER;
    wheel.push(Math.abs(turns) > plain * 0.3 ? turns * much : 0, plain * 0.6 * much);
  };
  const spin = (way) => way - Math.round(way);
  const point = (event) => {
    const area = pane.getBoundingClientRect();
    const x = event.clientX - area.left;
    const y = event.clientY - area.top;
    const far = Math.hypot(x - at.x, y - at.y);
    if (at.on && live) turn([(at.x - box.x) / box.w, (at.y - box.y) / box.h], [(x - box.x) / box.w, (y - box.y) / box.h]);
    at.moved = Math.min(1, at.moved + far / 24);
    at.side += Math.abs(x - at.x);
    at.rise += Math.abs(y - at.y);
    Object.assign(at, { x, y, seen: true });
  };
  const spots = [canvas, grip.pad];
  const hear = (name, act) => spots.forEach((spot) => spot.addEventListener(name, act));
  hear('pointermove', (event) => { point(event); at.on = !kept() && (event.pointerType === 'mouse' || event.buttons > 0); });
  hear('pointerdown', (event) => { at.down = true; at.on = at.on && event.pointerType === 'mouse'; point(event); at.on = !kept(); at.moved = 1; Object.assign(at, { early: event.pointerType !== 'mouse' && Site.pause.early, since: performance.now(), side: 0, rise: 0 }); });
  ['pointerup', 'pointercancel'].forEach((name) => hear(name, (event) => { at.down = false; if (event.pointerType !== 'mouse') at.on = false; }));
  hear('pointerleave', ({ relatedTarget }) => { if (!spots.some((spot) => spot.contains(relatedTarget))) at.on = at.down = false; });   // 캔버스와 잡는 자리 사이를 오가는 것은 떠난 것이 아니다
  /* 물레 위에서도 다른 장면으로 가려고 쓸면 보내 준다. 아래로 가려는 것이면 세계가 스스로 마저 자라고, 그다음부터는 그냥 스크롤된다 */
  grip.listen((way) => {
    if (!here() || state === 'done') return true;
    if (way < 0) { Site.pause.turn(-1); return true; }
    if (at.early) return false;
    if (state === 'spin') state = 'grow';
    alone = hurry = true;
    waited = false;
    return true;
  });
  /* 키보드: 엔터나 스페이스로 한 번 만지면 스스로 다 자란다 */
  canvas.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    if (state !== 'spin' && state !== 'grow') return;
    state = 'grow';
    alone = true;
    waited = false;
  });
})();
