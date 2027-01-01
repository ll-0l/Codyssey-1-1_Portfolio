/* 스크롤이 멈추는 자리. 열두 장면이 모두 이 규칙을 따른다.
   아래로 밀든 위로 밀든, 한 번 민 것으로는 다음 화면까지만 가서 멈춘다. 남은 미끄러짐으로는 더 넘어가지 않고, 새로 밀어야 그다음으로 간다.
   이음은 손가락이 닿아 있는 동안만 손을 따라가고, 손을 떼거나 휠로 밀면 가던 쪽 화면까지 정한 시간에 걸쳐 데려간다(carry).
   문장까지 다 본 장면(2~8번)은 머무는 길이가 남아 있어도 화면이 더 바뀌지 않는다. 그 길이만큼 헛쓸지 않게, 손가락으로 쓸면 남은 길이를 건너뛰고 바로 이음을 보여 준다(lean).
   세게 밀어 스크롤이 한꺼번에 뛰어도 전환은 보던 데서부터 끝까지 흐른다. 메뉴, 버튼, 탭 키, 스크롤 막대로 움직일 때는 붙잡지 않는다.

   자리는 세 가지다
   seat  장면에 막 들어온 자리(data-stay). 내려올 때 선다. 만지는 장면에서는 만질 것을 알아볼 틈을 준다
   line  문장 앞, 머무는 길이의 끝(data-pause). 내려올 때는 문장이 나와(data-told) 읽을 만큼 지나고 그림도 다 완성되어야 놓아주고,
         멈추면 site:pause를 알려 장면이 남은 순서를 서두르게 한다. 올라올 때도 이 자리에 선다
         그 전에는 위로 되돌아갔다 와도, 붙잡힌 동안 시작한 손짓이 길게 이어져도 넘어가지 않는다
   edge  그 밖의 화면 끝. 11번의 긴 목록은 안에서는 그냥 스크롤되고 맨 위와 맨 아래에서 선다
   step  한 장면 안의 걸음(data-steps="5", 9번의 다섯 역량). 한 번 밀면 한 걸음씩 간다. 첫 걸음은 seat, 마지막 걸음은 장면의 끝에 선다
         휠과 트랙패드는 민 길이를 보지 않고 민 번수(push.js의 stroke)로 넘긴다. 넘어가는 중에 민 것도 하나는 기억했다가 이어서 넘긴다
   10번의 작품마다 멈추는 일은 js/scenes/10-works/reel.js가 같은 규칙으로 한다. 손짓을 읽는 일은 js/core/push.js가 한다 */
(() => {
  'use strict';
  const STAY = 1500;                    // 만지는 장면과 11번에 들어와 적어도 붙잡혀 있는 시간(ms)
  const LEAST = 1000;                   // 그 밖의 자리에서 적어도 붙잡혀 있는 시간
  const READ = 1400;                    // 문장이 나온 뒤 머무는 시간
  const BEAT = 200;                     // 한 장면 안의 걸음(data-steps, 9번의 역량)마다 적어도 붙잡혀 있는 시간
  const LEAVE = 500;                    // 마지막 걸음에서 다음 장면으로, 첫 걸음에서 앞 장면으로 나가기 전에 붙잡혀 있는 시간
  const STRIDE = 450;                   // 한 걸음을 넘기는 시간. 이음 그림이 없어 짧다(ms)
  const LONG = 5000;                    // 스크롤이 끊이지 않아도 이만큼 뒤에는 보내 준다
  const WAIT = 8000;                    // 문장이 끝내 나오지 않아도 이만큼 뒤에는 보내 준다
  const MOST = 4500;                    // 문장이 나온 뒤에도 그림이 다 완성되지 않으면 이만큼까지만 기다린다
  const AGAIN = 0.3;                    // 화면 높이의 이만큼 멀어져야 다음에 올 때 또 붙잡는다
  const SAME = 0.25;                    // 두 자리가 이보다 가까우면 한 화면이니 한 번만 선다
  const NEAR = 2;                       // 이만큼 가까우면 다 온 것(px)
  const SLIP = 24;                      // 이음을 이만큼도 밀지 않았으면 있던 화면으로 되돌린다(px). 붙잡힌 손가락도 거꾸로 이만큼 가야 놓아준다
  const SIDE = 12;                      // 이음을 세운 손가락이 옆으로 이만큼 가면 새 장면의 만질 것을 문지르는 중으로 본다(px)
  const PACE = 1200;                    // 이음을 넘길 때 한 화면에 걸리는 시간(ms)
  const FAST = 1.8;                     // 세게 밀어도 이보다 빨리 떠나지는 않는다(고르게 갈 때의 몇 배)
  const SOON = 600;                     // 조금만 남았어도 이보다 급하게 넘기지는 않는다(ms)
  const LATE = 2600;                    // 긴 이음(8→9)도 이보다 오래 끌지는 않는다(ms)
  const page = document.documentElement;
  const { push } = Site;
  const paces = new Map();              // 장면 → 걸음들의 자리
  const told = new Map();               // 장면 → 문장이 나온 때. 문장이 처음부터 보이는 장면은 다 들어온 때
  let stops = [];                       // 멈추는 자리들: { key, el, n, kind, ways, y(), open, first }. open이면 다음에 올 때 멈춘다. first는 이번에 와서 처음 붙잡은 때
  let joins = [];                       // 이음들: { from(), to(), back(), ride(y) }. back은 위로 갈 때 서는 자리가 from과 다를 때, ride는 스스로 넘기는 이음(9→10)일 때
  let held = null;                      // 지금 멈춰 있는 자리: { stop, way, from }
  let glide = null;                     // 이음을 넘기는 중: { from, to, way, start, time, fast, y }. fast는 떠날 때의 빠르기, y는 지금 자리
  let touch = null;                     // 멈춰 있는 동안 닿은 손가락의 높이
  let cut = null;                       // 넘기던 이음을 손가락이 세운 것: { way, y, at, own }. at은 댄 자리, own은 여기서(carry) 넘기던 것인가. 아니면 장면이 스스로 넘기던 것(js/core/ride.js)이다
  let lean = null;                      // 다 본 장면을 쓰는 손가락: { y, low, high }. y는 댄 자리, low와 high는 위아래 이음이 시작되는 자리. 손을 뗀 뒤의 미끄러짐이 멎을 때까지 이어진다
  let wish = null;                      // 문장은 읽었는데 그림이 아직 이어지는 장면(7번)에 댄 손가락: { el, n, y }. 아래로 쓸면 asked가 되고, 그림이 다 되는 대로 넘긴다
  let asked = null;
  let next = 0;                         // 걸음을 넘기는 중에 또 민 쪽. 다 넘어가면 이어서 넘긴다. 하나만 기억한다
  let was = scrollY;
  let pace = { at: 0, now: 0 };         // 스크롤이 움직이는 빠르기(px/ms)와 잰 때

  /* ---------- 자리 ---------- */
  const DOWN = [1];
  const BOTH = [1, -1];
  const find = (scenes, rest) => {
    const list = [];
    const add = (el, kind, ways, y) => {
      const key = `${el.id}-${kind}`;
      const old = stops.find((one) => one.key === key);
      list.push({ key, el, n: Number(el.dataset.scene), kind, ways, y, open: old?.open ?? true, first: old?.first });
    };
    joins = [];
    paces.clear();
    scenes.forEach((scene, i) => {
      const { el, seat, top, in: inside, hold, tall } = scene;
      const line = 'pause' in el.dataset;
      const next = scenes[i + 1];
      const spare = () => (next ? 0 : Math.max(0, (Site.pull?.lead ?? 0) - tall));   // 9번이 머무는 끝은 10번으로 넘어가는 그림이 쓴다
      const end = () => top + inside + hold - spare();
      if ('stay' in el.dataset) add(el, 'seat', line ? DOWN : BOTH, () => seat);
      const count = Number(el.dataset.steps) || 0;
      const spot = (i) => seat + (end() - seat) * i / (count - 1);        // i번째 걸음의 자리. 0부터
      for (let i = 1; i < count; i += 1) {
        add(el, `step${i}`, BOTH, () => spot(i));
        joins.push({ from: () => spot(i - 1), to: () => spot(i), stride: true });
      }
      if (count) paces.set(el, () => Array.from({ length: count }, (_, i) => spot(i)));
      else if (line) add(el, 'line', BOTH, end);
      else add(el, 'edge', next ? [-1] : BOTH, end);
      if (next) joins.push({ from: end, to: () => next.seat });
      else joins.push({ from: end, to: () => end() + Site.pull.lead, ride: Site.pull?.ride, get off() { return !Site.pull?.lead || (!push.touched && !count); } });   // 9→10. 휠은 돋보기(reel.js)가 맡는다
    });
    /* 붙지 않는 장면(11번, 12번) */
    const free = [...document.querySelectorAll('[data-stay]:not(.scene)')].map((el) => ({ el, top: rest(el) }));
    free.forEach(({ el, top }, i) => {
      const next = free[i + 1];
      const low = () => next.top - innerHeight;
      add(el, next ? 'seat' : 'edge', BOTH, () => top);
      if (!next) return;
      if (low() - top > innerHeight * SAME) add(el, 'edge', BOTH, low);
      if ('rest' in next.el.dataset) joins.push({ from: low, to: () => next.top, back: () => (low() - top > innerHeight * SAME ? low() : top) });
    });
    return list;
  };

  /* ---------- 붙잡기 ---------- */
  const now = () => performance.now();
  /* 문장을 읽고 그림까지 다 본 때. data-grown이 no인 동안은 문장이 나온 뒤에도 그림이 이어지는 중이다(7번의 세계) */
  const seen = (el) => told.get(el) + (el.dataset.grown === 'no' ? MOST : READ);
  /* 그 자리에서 놓아줄 때. 이보다 앞서는 새로 밀어도 놓아주지 않는다 */
  const until = ({ kind, el, first }, way) => {
    const ys = paces.get(el)?.();
    if (ys && (kind !== 'seat' || way < 0)) return first + (ys.some((y) => (y - scrollY) * way > NEAR) ? BEAT : LEAVE);
    if (kind !== 'line' || way < 0) return first + (kind === 'seat' && way > 0 ? STAY : LEAST);
    return Math.max(first + LEAST, told.has(el) ? seen(el) : first + WAIT);
  };
  const early = () => now() < until(held.stop, held.way);
  /* 이 자리를 지날 때 멈춰야 하나. 문장 앞은 다 읽을 때까지 몇 번을 지나도 멈춘다. 다른 자리는 한 번 멈추고, 잠깐 되돌아갔다 와도 정한 만큼은 채운다 */
  const waits = (stop, way) => {
    const { kind, el, open, first } = stop;
    if (kind === 'line' && way > 0) return told.has(el) ? now() < seen(el) : !first || now() < first + WAIT;
    return open || (first && now() < until(stop, way));
  };
  /* 문장을 읽은 장면에 서 있으면 그 장면과, 거기서 위아래로 이어지는 이음이 시작되는 자리 */
  const stood = () => {
    const y = scrollY;
    const line = stops.find(({ kind, el, y: end }) => kind === 'line' && y <= end() + NEAR && y >= Site.stage.top(el) - NEAR);
    if (!line || Site.stage.sizing || Site.stage.going || riding() || !(now() >= told.get(line.el) + READ)) return null;
    return { el: line.el, n: line.n, y, low: Site.stage.top(line.el), high: line.y() };
  };
  /* 다 본 장면에서 손가락이 민 길이와, 그만큼 이음에 들어간 자리 */
  const leaned = () => (lean && !Site.stage.sizing && !riding() ? scrollY - lean.y : 0);
  const over = () => {
    const far = leaned();
    if (!far) return null;
    if (far > 0) return lean.high + far;
    const slack = Site.made(lean.el) ? SLIP : 0;             // 완성한 장면은 위로 살짝 스친 것으로 이음 그림에 덮이지 않게
    return far < -slack ? lean.low + far + slack : lean.y;
  };
  const forget = () => { lean = wish = asked = null; next = 0; };
  /* 조금 쓸다 말았으면 다 본 화면으로 되돌린다. 아래로 스쳤던 것은 이음이 시작되는 자리에 둔다 */
  const drop = () => {
    const far = leaned();
    if (far) was = far > 0 ? lean.high : lean.y;
    lean = null;
    if (far && Math.abs(scrollY - was) > 0.5) scrollTo({ top: was, behavior: 'instant' });
  };
  /* 보고 있던 자리로 스크롤을 옮겨 놓고, 거기서부터 마저 넘긴다 */
  const enter = () => {
    const up = leaned() < 0;
    was = over();
    lean = null;
    scrollTo({ top: was, behavior: 'instant' });
    if (up) Site.pause.turn(-1); else finish();
  };
  const pin = () => { was = held.stop.y(); if (Math.abs(scrollY - was) > 0.5) scrollTo({ top: was, behavior: 'instant' }); };
  const listen = (on) => {
    const set = on ? addEventListener : removeEventListener;
    set('wheel', wheel, { passive: false });
    set('touchmove', swipe, { passive: false, capture: true });
  };
  const free = () => {
    if (!held) return;
    held = null;
    touch = null;
    page.classList.remove('halt');
    listen(false);
  };
  const hold = (stop, way) => {
    free();
    held = { stop, way, from: performance.now() };
    touch = null;
    stop.open = false;
    stop.first ??= held.from;
    /* 손을 뗀 뒤의 미끄러짐은 막을 수 없어, 잠깐 스크롤되지 않는 화면으로 만들어 끊는다. 스크롤 막대가 자리를 차지하는 화면은 흔들리니 하지 않는다 */
    if (push.live && push.touched && innerWidth === page.clientWidth) page.classList.add('halt');
    listen(true);
    pin();
    push.face(way);
    if (stop.kind === 'line' && way > 0) Site.tell('pause', { n: stop.n });
  };
  /* ---------- 걸음 ---------- */
  /* 걸음이 있는 장면에 서 있거나 걸음을 넘기는 중인가. 이때 휠로는 스크롤되지 않고 민 번수만큼 넘어간다 */
  const paced = () => {
    if (!Site.stage || Site.stage.going || Site.stage.sizing || riding() || Site.nav?.state.open) return false;     // 새로고침한 바로 뒤에는 stage.js보다 스크롤 알림이 먼저 오기도 한다
    if (glide) return Boolean(glide.stride);
    return [...paces.values()].some((spots) => { const ys = spots(); return scrollY > ys[0] - NEAR && scrollY < ys.at(-1) + NEAR; });
  };
  const mute = (event) => { if (!event.ctrlKey && Math.abs(event.deltaY) > Math.abs(event.deltaX) && event.cancelable && paced()) event.preventDefault(); };      // 옆으로 쓰는 것은 브라우저의 뒤로 가기일 수 있어 막지 않는다
  let muted = false;
  const guard = () => {
    const on = paced();
    if (on === muted) return;
    muted = on;
    (on ? addEventListener : removeEventListener)('wheel', mute, { passive: false });
  };
  const onto = () => {
    if (!next || glide || !paced()) return;
    clearTimeout(onto.timer);
    const left = held ? until(held.stop, next) - now() : 0;
    if (left > 0) { onto.timer = setTimeout(onto, left + 1); return; }
    Site.pause.turn(next);
  };
  push.stroke((way) => {
    if (push.spill || !paced()) return false;
    if (glide?.way === way || (held && held.way === way && early())) {
      if (held?.stop.kind === 'seat' && way > 0) return true;      // 막 들어온 첫 걸음에서는 앞 장면에서 이어 밀던 것일 수 있다
      next = way;
      onto();
    } else Site.pause.turn(way);
    return true;
  });
  const wheel = (event) => {
    if (event.ctrlKey || !event.deltaY) return;
    if (paced()) { mute(event); return; }
    const way = Math.sign(event.deltaY);
    if (glide) {
      if (way === glide.way || Math.abs(event.deltaY) <= 3) event.preventDefault(); else halt();
      return;
    }
    if (!held) return;
    const turned = way !== held.way && Math.abs(event.deltaY) > 3;
    const over = !early() && (push.isNew() || performance.now() - held.from > LONG);
    if (turned || (over && event.timeStamp > held.from)) free();
    else if (event.cancelable) event.preventDefault();
  };
  const swipe = (event) => {
    if (!held || touch === null) return;
    if ((event.touches[0].clientY - touch) * held.way > SLIP) free();      // 온 쪽으로 되돌아간다
    else if (event.cancelable) event.preventDefault();
  };
  let rode = false;                     // 손가락이 닿기 직전에 장면이 스스로 넘기고 있었나. ride.js는 pointerdown에서 멈추므로 그보다 먼저 적는다
  addEventListener('pointerdown', () => { rode = riding(); }, { passive: true, capture: true });
  addEventListener('touchstart', ({ touches }) => {
    const [{ clientX, clientY }] = touches;
    cut = glide || rode ? { way: glide?.way ?? push.heading, y: scrollY, at: [clientX, clientY], own: Boolean(glide) } : null;
    halt();
    drop();
    forget();
    const one = touches.length === 1 && stood();
    if (one && Site.pause.done(one.el)) lean = one; else if (one) wish = { ...one, y: clientY };
    if (!held) return;
    if (early()) touch = clientY;
    else free();
  }, { passive: true, capture: true });
  /* 이음이 다 오기 전에 만질 것부터 문지르면, 손을 떼기를 기다리지 않고 마저 넘긴다. 위아래로 쓸면 손가락을 따라간다 */
  addEventListener('touchmove', ({ touches }) => {
    if (!cut || held || glide || touches.length > 1 || Site.stage.sizing) return;
    const [{ clientX, clientY }] = touches;
    const [dx, dy] = [clientX - cut.at[0], clientY - cut.at[1]].map(Math.abs);
    const join = dx > SIDE && dx > dy * 2 && Math.abs(scrollY - cut.y) < NEAR && between();
    if (!join || join.ride) return;
    push.face(cut.way);
    carry(join, cut.way);
    cut = null;
  }, { passive: true });
  ['touchend', 'touchcancel'].forEach((name) => addEventListener(name, ({ changedTouches }) => {
    touch = null;
    if (wish && wish.y - changedTouches[0].clientY > SLIP) {
      asked = wish.el;
      Site.tell('hurry', { n: wish.n });
    }
    wish = null;
    if (Math.abs(leaned()) > SLIP) { enter(); return; }
    const { way, y } = cut?.own ? cut : {};
    cut = null;
    if (leaned()) { if (!push.live) drop(); return; }        // 조금 쓸었다. 미끄러짐까지 보고 넘기거나(scroll) 되돌린다(rest)
    lean = null;
    if (way && !push.finger && Math.abs(scrollY - y) < NEAR) Site.pause.turn(way);           // 톡 건드리기만 했으면 가던 쪽으로 마저 넘긴다
    else finish();                                           // 이음 도중에 손을 떼면 미끄러짐을 기다리지 않고 바로 넘긴다
  }, { passive: true }));
  addEventListener('keydown', (event) => {
    if (push.leaps(event)) { free(); halt(); return; }
    const way = push.way(event);
    if (!way || !held || event.defaultPrevented || event.target.closest?.('input, textarea, select, button, a, [contenteditable]')) return;
    if (way === held.way && (early() || event.repeat)) event.preventDefault();
    else free();
  });
  /* 버튼과 링크가 옮기는 스크롤은 막지 않는다 */
  addEventListener('click', ({ target, timeStamp }) => {
    if (!target.closest?.('a, button')) return;
    push.stop(timeStamp);
    forget();
    free();
  }, { capture: true });

  /* ---------- 스크롤 ---------- */
  const riding = () => page.classList.contains('riding');    // js/core/ride.js가 넘기는 중
  const keep = (y) => {
    const far = (y - held.stop.y()) * held.way;
    if (far < -NEAR) { free(); return; }
    if (far <= 1) return;
    const slides = push.live || push.touched;                // 막지 못한 미끄러짐
    if (early() || (slides && performance.now() - held.from < LONG)) pin();
    else free();
  };
  const scroll = () => {
    const y = scrollY;
    const before = was;
    const way = Math.sign(y - before);
    guard();
    /* 막지 못한 휠이 걸음에서 밀어낸 것은 도로 세운다 */
    if (!held && !glide && push.live && push.wheeled && !push.spill && Math.abs(y - before) < innerHeight && paced()) {
      const on = [...paces.values()].flatMap((spots) => spots()).find((spot) => Math.abs(spot - before) < NEAR);
      if (on !== undefined) { if (Math.abs(y - before) > 0.5) scrollTo({ top: before, behavior: 'instant' }); return; }
    }
    was = y;
    pace = { at: performance.now(), now: Math.abs(y - before) / Math.max(8, performance.now() - pace.at) };
    if (!stops.length || Site.stage.sizing) return;                           // 창 크기가 바뀌어 보던 자리로 옮기는 중
    if (held) { keep(y); return; }
    stops.forEach((one) => { if (Math.abs(y - one.y()) > innerHeight * AGAIN) Object.assign(one, { open: true, first: undefined }); });
    if (glide || riding()) return;
    if (!push.touched) lean = null;
    if (!push.finger && Math.abs(leaned()) > SLIP) { enter(); return; }
    /* 휠을 민 지 한참인데 한 번에 한 화면 넘게 움직였으면 스크롤 막대나 찾기로 건너뛴 것이다. 손가락은 화면이 버벅이면 미끄러짐이 한꺼번에 온다 */
    const leap = !push.touched && Math.abs(y - before) > innerHeight && performance.now() - push.last > 400;
    if (!push.live || leap || push.spill || Site.stage.going) {
      stops.forEach((one) => { if (Math.abs(y - one.y()) < 3) one.open = false; });    // 메뉴로 곧장 온 자리에서는 붙잡지 않는다
      return;
    }
    if (!way) return;
    const here = stops
      .filter((one) => one.ways.includes(way) && (one.y() - before) * way > NEAR && (y - one.y()) * way >= -NEAR && waits(one, way))
      .sort((a, b) => (a.y() - b.y()) * way)[0];
    /* 손가락 없이 이음에 들어섰거나 한 번에 건너뛰었으면 전환을 맡아서 보여 준다 */
    const join = push.finger ? null : joins
      .filter((one) => !one.off && (y - start(one, way)) * way > SLIP && (goal(one, way) - before) * way > NEAR)
      .sort((a, b) => (a.from() - b.from()) * way)[0];
    if (here && !(join && (here.y() - start(join, way)) * way > NEAR)) hold(here, way);
    else if (join) carry(join, way);
  };
  addEventListener('scroll', scroll, { passive: true });
  addEventListener('resize', () => { if (held && !Site.stage.sizing) requestAnimationFrame(() => { if (held) pin(); }); });   // 주소창이 접히고 펴지면 11번의 맨 아래 자리가 달라진다

  /* ---------- 이음을 넘기기 ---------- */
  const start = ({ from, to }, way) => (way > 0 ? from() : to());
  const goal = ({ from, to, back }, way) => (way > 0 ? to() : (back ?? from)());
  /* 0에서 1까지. 밀던 빠르기(fast)로 떠나 천천히 선다 */
  const flow = (x, fast) => fast * x * (1 - x) ** 2 + x * x * (3 - 2 * x);
  const halt = () => {
    if (!glide) return;
    glide = null;
    listen(false);
    if (!held) page.classList.remove('halt');
  };
  /* 보고 있던 데서부터 그쪽 끝까지 넘긴다. 스크롤이 이미 저만치 가 있어도 전환은 건너뛰지 않는다 */
  const carry = (join, way) => {
    const [first, to] = [start(join, way), goal(join, way)];
    const seen = join.ride ? Site.pull.seen : Site.stage.shown;     // 9→10의 그림은 늦추지 않고 스크롤을 바로 따른다. 늦춘 자리로 되돌리면 손을 뗄 때 그림이 뒤로 튄다
    const from = (first - seen) * way > 0 ? first : (seen - scrollY) * way > 0 ? scrollY : seen;
    if (join.ride) {
      if (Math.abs(scrollY - from) > 1) scrollTo({ top: from, behavior: 'instant' });
      join.ride(to);
      return;
    }
    const far = Math.abs(to - from);
    const time = join.stride ? STRIDE : Math.min(LATE, Math.max(SOON, far / innerHeight * PACE));
    const fast = performance.now() - pace.at < 80 ? Math.min(FAST, pace.now * time / Math.max(1, far)) : 0;
    glide = { from, to, way, start: performance.now(), time, fast, y: from, stride: join.stride };
    if (push.touched && innerWidth === page.clientWidth) page.classList.add('halt');      // 손을 뗀 뒤의 미끄러짐을 끊는다
    listen(true);
    step();
  };
  const arrive = (y, way) => {
    const stop = stops.find((one) => waits(one, way) && one.ways.includes(way) && Math.abs(one.y() - y) < 3);
    if (stop) hold(stop, way);
  };
  const step = () => {
    if (!glide) return;
    if (Site.stage.going || Site.stage.sizing || riding()) {
      if (Site.stage.sizing) resume();
      halt();
      return;
    }
    const { from, to, way, start: begun, time, fast } = glide;
    const x = Math.min(1, (performance.now() - begun) / time);
    glide.y = from + (to - from) * flow(x, fast);
    scrollTo({ top: glide.y, behavior: 'instant' });
    if (x < 1) { requestAnimationFrame(step); return; }
    halt();
    was = to;
    arrive(to, way);
    guard();
    onto();
  };
  const between = () => joins.find(({ from, to, off }) => !off && scrollY > from() + NEAR && scrollY < to() - NEAR);      // 지금 지나는 이음
  const finish = () => {
    if (held || glide || !joins.length || push.finger || riding() || Site.stage.going || Site.stage.sizing) return;
    const y = scrollY;
    const join = between();
    if (!join) return;
    const [top, low] = [join.from(), join.to()];
    const down = push.heading > 0 ? y - top > SLIP : low - y < SLIP;
    carry(join, down ? 1 : -1);
  };
  push.rest(() => {
    page.classList.remove('halt');                           // 미끄러짐이 끝났다. 자리는 계속 지킨다
    drop();
    finish();
  });
  /* 넘기는 도중에 창 크기가 바뀌면 자리가 다 정해진 뒤에 마저 넘긴다 */
  const resume = () => {
    clearTimeout(resume.timer);
    resume.timer = setTimeout(() => { if (Site.stage.sizing) resume(); else if (!push.live) finish(); }, 200);
  };

  /* ---------- 문장이 나온 때 ---------- */
  const note = (el) => {
    if (el.dataset.told !== 'yes') told.delete(el);
    else if (!told.has(el)) { told.set(el, now()); Site.stage.redraw(); }      // 이제 언제든 넘어갈 수 있으니 다음 장면을 미리 칠해 둔다(js/core/stage.js의 ahead)
    if (asked === el && el.dataset.grown !== 'no') { if (stood()?.el === el) Site.pause.turn(1); asked = null; }
  };
  const watch = new MutationObserver((list) => new Set(list.map(({ target }) => target)).forEach(note));
  document.querySelectorAll('[data-pause]').forEach((el) => watch.observe(el, { attributes: true, attributeFilter: ['data-told', 'data-grown'] }));
  /* 깃허브에 다녀온 뒤에도 남은 스크롤에 밀리지 않게 */
  document.addEventListener('site:return', () => {
    const stop = stops.find((one) => Math.abs(scrollY - one.y()) < 3);
    if (stop) hold(stop, stop.ways[0]);
  });

  Site.pause = {
    get on() { return Boolean(held); },
    /* 막 멈춰서 새로 밀어도 아직 놓아주지 않는 동안인가 */
    get early() { return Boolean(held) && early(); },
    /* 문장을 읽고 그림까지 다 본 장면인가. 이때부터는 눌러서도 넘어간다(js/core/tap.js) */
    told: (el) => told.has(el),
    done(el) { return told.has(el) && now() >= seen(el); },
    /* 보여 줄 자리. 스크롤이 미끄러져 어긋나도 이 자리를 보여 준다. 스크롤을 그대로 따라가면 null */
    get y() { return glide?.y ?? held?.stop.y() ?? over(); },
    /* 넘기는 중이면 가려는 자리 */
    get goal() { return glide?.to ?? null; },
    /* 걸음들의 자리. 걸음이 없는 장면이면 null */
    steps: (el) => paces.get(el)?.() ?? null,
    /* 점이나 손가락, 키보드로 고른 걸음에 스크롤을 맞춘다. 화면은 그대로이고, 다음에 밀면 보이는 것의 다음으로 간다 */
    sit(el, i) {
      const y = paces.get(el)?.()[i];
      if (y === undefined || glide || riding()) return;
      free();
      was = y;
      stops.forEach((one) => { if (one.el === el && Math.abs(one.y() - y) < 1) Object.assign(one, { open: false, first: now() - STAY }); });
      if (Math.abs(scrollY - y) > 0.5) scrollTo({ top: y, behavior: 'instant' });
    },
    /* 장면의 길이를 잴 때마다. rest: 장면이 제자리에 서는 스크롤 값을 주는 함수 */
    map(scenes, rest) { stops = find(scenes, rest); if (held) held.stop = stops.find(({ key }) => key === held.stop.key) ?? held.stop; },
    none() { free(); halt(); stops = []; joins = []; paces.clear(); },
    /* 메뉴나 링크로 다른 장면에 갈 때. 붙잡고 있던 것을 놓고, 가는 길의 스크롤은 손으로 민 것으로 치지 않는다 */
    leave() { clearTimeout(onto.timer); push.stop(); forget(); free(); halt(); Site.rider.stop(); },
    /* 스크롤이 막힌 자리(만지는 자리)에서 쓸어 넘길 때. 그쪽 이음을 처음부터 넘긴다. way: 1 아래, -1 위 */
    turn(way) {
      const join = joins
        .filter((one) => !one.off && (goal(one, way) - scrollY) * way > NEAR)
        .sort((a, b) => (a.from() - b.from()) * way)[0];
      if (!join) return;
      forget();
      free();
      halt();
      push.face(way);
      carry(join, way);
    },
    /* 스스로 넘기던 것(js/core/ride.js)이 다 왔을 때 */
    arrive,
    /* y: 보여 주려는 자리. 멈춰 있으면 그 너머는 보여 주지 않는다 */
    at(y, scenes) {
      scenes.forEach(({ el, top, in: inside }) => {
        if (!('pause' in el.dataset) || 'told' in el.dataset) return;
        if (y < top + inside) told.delete(el);
        else if (!told.has(el)) told.set(el, performance.now());
      });
      const far = leaned();
      const lined = far ? over() : null;
      const next = far > 0 ? Math.max(y, lean.high) : far && lined < lean.low ? Math.min(y, lean.low) : y;      // 화면이 그대로인 길이는 건너뛴다
      /* 이음의 그림은 만들기 전 모습에서 시작한다. 위로 떠날 때는 만들다 만 것이 처음으로 다 풀리거나(undo), 완성된 그림 위로 이음의 마지막 장이 다 덮인(cover) 뒤에 이음을 보여 준다 */
      const last = Site.stage.shown;
      const i = far < 0 || glide?.way < 0 ? scenes.findIndex(({ seat }) => last >= seat - NEAR && next < seat - NEAR) : -1;
      if (i > 0 && (Site.touch?.undo(scenes[i].el) || Site.film.cover(scenes[i - 1], scenes[i]))) {
        if (glide) glide.start = performance.now();
        return scenes[i].seat;
      }
      if (far) return next;
      if (!held) return y;
      return held.way > 0 ? Math.min(y, held.stop.y()) : Math.max(y, held.stop.y());
    }
  };
})();
