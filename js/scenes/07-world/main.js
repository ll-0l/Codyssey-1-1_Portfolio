/* 7번 물레 위에서 자라는 세계. 문지르면 그릇이 떠올라 세계로 피고, 손이 닿은 자리부터 마을이 자란다.
   만지지 않아도 스크롤하면 저절로 다 자란다. 손짓, 스크롤 → 자란 정도(growth) → 그림(stage) */
(() => {
  'use strict';
  const el = document.getElementById('scene-7');
  const canvas = document.getElementById('seven-view');
  const again = document.getElementById('seven-again');
  if (!el || !canvas) return;
  const { scenes, growth, ripple, stage } = Site.seven;
  const pane = el.querySelector('.pane');
  const view = el.querySelector('.view');
  const page = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const SCROLL = { from: 0.1, to: 0.62 };   // 머무는 길이(hold)의 어디에서 어디까지 스크롤이 세계를 키우나
  const RAISE = 0.3;                        // 그 가운데 그릇이 떠오르는 데 쓰는 몫

  const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
  const near = (value, to, k) => value + (to - value) * Math.min(1, k);
  const within = (u, v, [x, y, rx, ry]) => ((u - x) / rx) ** 2 + ((v - y) / ry) ** 2 < 1;

  const at = { x: 0, y: 0, on: false, moved: 0, seen: false };   // 손의 자리
  const { hand } = stage;
  let now = { in: 0, hold: 0, out: 0, active: false };
  let state = 'spin';      // spin 도는 그릇 → grow 자라는 중 → ring 고리가 그려짐 → done, back은 앞 장면으로 돌아가는 중
  let kind = '';           // d 가로 그림, p 세로 그림
  let scene = null;
  let box = null;
  let live = false;
  let away = false;        // 멀어져서 그림을 내려놓은 동안
  let free = false;        // 다시 하기를 누른 뒤에는 떠날 때까지 스크롤이 키우지 않는다
  let speed = 1;
  let whirl = 0;           // 물레 판이 도는 빠르기(1초에 몇 바퀴)
  let gust = 1;
  let idle = 0;
  let wait = 0;
  let swell = 0;
  let last = 0;
  let frame = 0;

  const night = () => page.dataset.theme === 'dark';
  const side = () => (night() ? 'N' : 'D');

  /* ---------- 순서 ---------- */
  const reset = () => {
    state = 'spin';
    idle = wait = swell = 0;
    stage.sweep = stage.rise = stage.glow = stage.bud = stage.clay = 0;
    again.hidden = true;
    growth.fill(0);
    ripple.still();
  };
  const finish = () => {
    state = 'done';
    growth.fill(1);
    stage.sweep = stage.rise = stage.glow = stage.clay = 1;
    again.hidden = false;
  };

  /* 스크롤이 바라는 만큼은 늘 자라 있게 한다 */
  const follow = (dt) => {
    if (state === 'done' || state === 'ring' || state === 'back') return;
    const t = clamp((now.hold - SCROLL.from) / (SCROLL.to - SCROLL.from));
    const want = now.out > 0 ? 1 : free ? 0 : t * t * (3 - 2 * t);
    if (want <= 0) return;
    state = 'grow';
    growth.lift(want, RAISE, dt * (now.out > 0 ? 4 : 1.3));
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
    canvas.classList.toggle('touchable', hit && state !== 'done');
    canvas.classList.toggle('alive', vane || wet);
    if (at.on) {
      hand[0] = near(hand[0], u, dt * 14);
      hand[1] = near(hand[1], v, dt * 14);
    }
    hand[3] = near(hand[3], at.on && hit && stage.sweep >= 1 ? 1 : 0, dt * 5);
    /* 문지르는 만큼 물레 판이 밀려 돌고, 손을 떼면 천천히 멈춘다 */
    const push = at.on && (hit || wet) ? at.moved : 0;
    const roll = { spin: 0.1 * speed, grow: 0.07 }[state] ?? 0;
    const pace = roll + 0.2 * push;
    whirl = near(whirl, pace, dt * (pace > whirl ? 4 : 1.1));
    stage.spun = (stage.spun + whirl * dt) % 1;
    stage.muddy = 1;
    if (hit && !soft) at.moved = Math.max(0, at.moved - dt * 6);
    if (!at.on || !stage.loaded[side()]) return;
    if (hit && soft) {
      const [x, y] = foot(u, v);
      const r = kind === 'p' ? 0.15 : 0.07;
      state = 'grow';
      growth.touch(x * growth.w, y * growth.h, r * growth.w, dt * 5.5 * (at.moved > 0 ? 1 : 0.35));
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
      stage.turn += dt * whirl;
      idle += dt;
      /* 오래 두면 그릇의 입술이 스스로 조금 피어났다 가라앉는다 */
      const s = idle % 7;
      swell = s > 4 && stage.loaded[side()] && !at.on ? 0.3 * Math.sin((s - 4) / 3 * Math.PI) ** 2 : near(swell, 0, dt * 4);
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
    if (state === 'grow' && growth.whole > 0.985) { state = 'ring'; wait = 0; }
    if (state === 'ring') {
      const hurry = now.out > 0 ? 4 : 1;
      wait += dt * hurry;
      stage.rise = Math.min(1, stage.rise + dt * hurry / 2.6);
      const x = clamp((wait - 0.5) / 2.4);
      stage.sweep = x * x * (3 - 2 * x);
      if (stage.sweep >= 1) { state = 'done'; again.hidden = false; }
    }
    if (state === 'done') {
      stage.rise = Math.min(1, stage.rise + dt / 2.6);
      stage.glow = Math.min(1, stage.glow + dt / 2.2);
    }
    /* 해가 지고 뜨는 데 2초. 반대쪽 그림을 다 받은 뒤에 넘어간다 */
    const to = night() ? 1 : 0;
    if (stage.dark !== to && stage.loaded[side()]) stage.dark = to ? Math.min(1, stage.dark + dt / 2) : Math.max(0, stage.dark - dt / 2);
    const off = night() ? 'D' : 'N';
    if (stage.dark === to && stage.loaded[side()] && stage.loaded[off]) stage.free(off);
  };

  /* ---------- 그리기: 장면이 보이는 동안만 ---------- */
  /* 느린 기기에서는 앞뒤 장면과 이어지는 동안 세 번에 한 번만 그려 스크롤에 힘을 준다 */
  let slow = 0;
  let beat = 0;
  const skip = () => slow > 0.024 && (now.in < 1 || now.out > 0) && ++beat % 3 > 0;
  const seen = () => live && now.active && now.in > 0 && now.out < 1;
  const tick = (stamp) => {
    const dt = Math.min(0.05, (stamp - last) / 1000 || 0.016);
    last = stamp;
    slow = near(slow, dt, 0.1);
    follow(dt);
    touch(dt);
    speed = near(speed, state === 'spin' ? 1 : 0, dt * 2.2);
    tell(dt);
    stage.time += dt;
    stage.wind = (stage.wind + dt * 2.6 * gust) % scene.mills;
    stage.flow = (stage.flow + dt * 20) % scene.pours;
    const tilt = at.seen ? [(at.x / pane.clientWidth - 0.5) * 2, (at.y / pane.clientHeight - 0.5) * 2] : [0, 0];
    stage.look = [near(stage.look[0], tilt[0], dt * 3), near(stage.look[1], tilt[1], dt * 3)];
    growth.step(dt, at.on);
    ripple.step(dt);
    if (!skip() && stage.draw()) el.classList.add('live');
    frame = seen() ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => {
    if (frame || !seen()) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  /* ---------- 스크롤 ---------- */
  Site.stage.add(el, (next) => {
    const before = now;
    now = next;
    if (!live) return;
    if (next.in < 1 && state !== 'spin' && next.out <= 0) {          // 앞 장면으로 돌아가면 세계가 다시 그릇으로 가라앉는다
      if (next.in <= 0) reset();
      else state = 'back';
    }
    if (next.in < 1) free = false;
    if (next.out >= 1 || (next.out > 0 && before.out >= 1)) { free = false; if (state !== 'done') finish(); }
    if (next.active && next.in > 0) other();
    wake();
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
    const done = state === 'done' || now.hold > SCROLL.to || now.out > 0;
    kind = want;
    asked = '';
    scene = scenes[want];
    live = false;
    el.classList.remove('live');
    place();
    growth.resize(want === 'p' ? 90 : 160, scene);
    [hand[0], hand[1]] = [scene.clay[0], scene.clay[1] - scene.clay[3] * 0.7];
    hand[2] = want === 'p' ? 0.04 : 0.087;
    stage.dark = night() ? 1 : 0;
    if (done) finish(); else reset();
    await stage.open(want, scene);
    if (kind !== want) return;       // 기다리는 사이에 멀어졌거나 화면 모양이 바뀜
    await stage.load(scene, side());
    if (kind !== want) return;
    live = true;
    canvas.tabIndex = 0;
    Site.stage.setRing(el, 'enter', mouth);
    Site.stage.redraw();
    wake();
  };
  const show = () => {
    if (calm.matches || away) return;
    open().catch((error) => { console.warn(error); live = false; el.classList.remove('live'); });   // 그림을 못 받으면 정지 그림이 남는다
  };
  Site.stage.near(el, async () => {
    if (calm.matches) return;
    try { if (!await stage.init(canvas)) return; } catch (error) { console.warn(error); return; }
    show();
    let soon = 0;
    Site.stage.size(() => { clearTimeout(soon); soon = setTimeout(show, 120); });
    /* 다섯 화면 넘게 멀어지면 그래픽 메모리를 비우고 정지 그림만 남긴다. 다시 가까워지면 받아 둔 파일로 올린다 */
    Site.stage.far(el, () => {
      away = true;
      live = false;
      kind = '';
      el.classList.remove('live');
      stage.rest();
    }, () => { away = false; show(); });
    document.addEventListener('site:theme', () => {
      if (away) return;
      if (!stage.loaded[side()]) stage.load(scene, side()).catch((error) => console.warn(error));
      wake();
    });
  });

  /* ---------- 손 ---------- */
  const point = (event) => {
    const area = pane.getBoundingClientRect();
    const x = event.clientX - area.left;
    const y = event.clientY - area.top;
    at.moved = Math.min(1, at.moved + Math.hypot(x - at.x, y - at.y) / 24);
    Object.assign(at, { x, y, seen: true });
  };
  canvas.addEventListener('pointermove', (event) => { point(event); at.on = event.pointerType === 'mouse' || event.buttons > 0; });
  canvas.addEventListener('pointerdown', (event) => { point(event); at.on = true; at.moved = 1; });
  ['pointerup', 'pointercancel'].forEach((name) => canvas.addEventListener(name, (event) => { if (event.pointerType !== 'mouse') at.on = false; }));
  canvas.addEventListener('pointerleave', () => { at.on = false; });
  /* 키보드: 엔터나 스페이스로 한 번 만지면 스스로 다 자란다 */
  canvas.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    if (state !== 'spin' && state !== 'grow') return;
    state = 'grow';
    growth.wake();
  });
  again.addEventListener('click', () => { free = true; reset(); canvas.focus({ preventScroll: true }); });
})();
