/* 스크롤이 멈추는 자리. 열두 장면이 모두 이 규칙을 따른다.
   아래로 밀든 위로 밀든, 한 번 민 것으로는 다음 화면까지만 가서 멈춘다. 남은 미끄러짐으로는 더 넘어가지 않고, 새로 밀어야 그다음으로 간다.
   이음 도중에 멎으면 가던 쪽 화면까지 마저 데려간다. 메뉴, 버튼, 탭 키, 스크롤 막대로 움직일 때는 붙잡지 않는다.

   자리는 세 가지다
   seat  장면에 막 들어온 자리(data-stay). 내려올 때 선다. 만지는 장면에서는 만질 것을 알아볼 틈을 준다
   line  문장 앞, 머무는 길이의 끝(data-pause). 내려올 때는 문장이 나와(data-told) 읽을 만큼 지나야 놓아주고,
         멈추면 site:pause를 알려 장면이 남은 순서를 서두르게 한다. 올라올 때도 이 자리에 선다
   edge  그 밖의 화면 끝. 11번의 긴 목록은 안에서는 그냥 스크롤되고 맨 위와 맨 아래에서 선다
   10번의 작품마다 멈추는 일은 js/scenes/10-works/reel.js가 같은 규칙으로 한다. 손짓을 읽는 일은 js/core/push.js가 한다 */
(() => {
  'use strict';
  const STAY = 1500;                    // 만지는 장면과 11번에 들어와 적어도 붙잡혀 있는 시간(ms)
  const LEAST = 1000;                   // 그 밖의 자리에서 적어도 붙잡혀 있는 시간
  const READ = 1400;                    // 문장이 나온 뒤 머무는 시간
  const LONG = 5000;                    // 문장이 늦거나 스크롤이 끊이지 않아도 이만큼 뒤에는 보내 준다
  const AGAIN = 0.3;                    // 화면 높이의 이만큼 멀어져야 다음에 올 때 또 붙잡는다
  const SAME = 0.25;                    // 두 자리가 이보다 가까우면 한 화면이니 한 번만 선다
  const NEAR = 2;                       // 이만큼 가까우면 다 온 것(px)
  const SLIP = 24;                      // 이음을 이만큼도 밀지 않았으면 있던 화면으로 되돌린다(px)
  const PACE = 950;                     // 이음을 마저 넘길 때 한 화면에 걸리는 시간(ms)
  const page = document.documentElement;
  const { push } = Site;
  const told = new Map();               // 장면 → 문장이 나온 때. 문장이 처음부터 보이는 장면은 다 들어온 때
  let stops = [];                       // 멈추는 자리들: { key, el, n, kind, ways, y(), open }. open이면 다음에 올 때 멈춘다
  let joins = [];                       // 이음들: { from(), to() }
  let held = null;                      // 지금 멈춰 있는 자리: { stop, way, from }
  let glide = null;                     // 이음을 마저 넘기는 중: { from, to, way, start, time, stop }
  let touch = null;                     // 멈춰 있는 동안 닿은 손가락의 높이
  let was = scrollY;
  let heading = 1;

  /* ---------- 자리 ---------- */
  const DOWN = [1];
  const BOTH = [1, -1];
  const find = (scenes, rest) => {
    const list = [];
    const add = (el, kind, ways, y) => {
      const key = `${el.id}-${kind}`;
      list.push({ key, el, n: Number(el.dataset.scene), kind, ways, y, open: stops.find((one) => one.key === key)?.open ?? true });
    };
    joins = [];
    scenes.forEach((scene, i) => {
      const { el, seat, top, in: inside, hold } = scene;
      const line = 'pause' in el.dataset;
      const next = scenes[i + 1];
      const spare = () => (next ? 0 : Math.max(0, (Site.pull?.lead ?? 0) - scene.stage.offsetHeight));   // 9번이 머무는 끝은 10번으로 넘어가는 그림이 쓴다
      const end = () => top + inside + hold - spare();
      if ('stay' in el.dataset) add(el, 'seat', line ? DOWN : BOTH, () => seat);
      if (line) add(el, 'line', BOTH, end);
      else add(el, 'edge', next ? [-1] : BOTH, end);
      if (next) joins.push({ from: end, to: () => next.seat });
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
  const early = () => {                 // 아직은 새로 밀어도 놓아주지 않는 때인가
    const now = performance.now();
    const { stop: { kind, el }, way, from } = held;
    if (now - from > LONG) return false;
    if (kind === 'line' && way > 0) return now < Math.max(from + LEAST, (told.get(el) ?? Infinity) + READ);
    return now - from < (kind === 'seat' && way > 0 ? STAY : LEAST);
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
    /* 손을 뗀 뒤의 미끄러짐은 막을 수 없어, 잠깐 스크롤되지 않는 화면으로 만들어 끊는다. 스크롤 막대가 자리를 차지하는 화면은 흔들리니 하지 않는다 */
    if (push.live && push.touched && innerWidth === page.clientWidth) page.classList.add('halt');
    listen(true);
    pin();
    if (stop.kind === 'line' && way > 0) Site.tell('pause', { n: stop.n });
  };
  const wheel = (event) => {
    if (event.ctrlKey || !event.deltaY) return;
    const way = Math.sign(event.deltaY);
    if (glide) {
      if (way === glide.way) event.preventDefault(); else halt();
      return;
    }
    if (!held) return;
    const turned = way !== held.way && Math.abs(event.deltaY) > 3;
    const fresh = event.timeStamp > held.from && push.isNew() && !early();
    if (turned || fresh || performance.now() - held.from > LONG) free();
    else if (event.cancelable) event.preventDefault();
  };
  const swipe = (event) => {
    if (!held || touch === null) return;
    const far = touch - event.touches[0].clientY;
    if (Math.abs(far) < 3) return;
    if (Math.sign(far) !== held.way || !early()) free();
    else if (event.cancelable) event.preventDefault();
  };
  addEventListener('touchstart', ({ touches }) => {
    if (glide) halt();
    if (!held) return;
    if (early()) touch = touches[0].clientY;
    else free();
  }, { passive: true, capture: true });
  ['touchend', 'touchcancel'].forEach((name) => addEventListener(name, () => { touch = null; }, { passive: true }));
  addEventListener('keydown', (event) => {
    if (push.leaps(event)) { free(); halt(); return; }
    const way = push.way(event);
    if (!way || !held || event.defaultPrevented || event.target.closest?.('input, textarea, select, button, a, [contenteditable]')) return;
    if (way === held.way && (early() || event.repeat)) event.preventDefault();
    else free();
  });
  /* 버튼과 링크가 옮기는 스크롤은 막지 않는다 */
  addEventListener('click', ({ target }) => {
    if (!target.closest?.('a, button')) return;
    push.stop();
    free();
  }, { capture: true });

  /* ---------- 스크롤 ---------- */
  const riding = () => page.classList.contains('riding');    // js/core/ride.js가 넘기는 중
  const read = ({ el }) => performance.now() - (told.get(el) ?? Infinity) > READ;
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
    was = y;
    if (!stops.length || Site.stage.sizing) return;                           // 창 크기가 바뀌어 보던 자리로 옮기는 중
    if (held) { keep(y); return; }
    stops.forEach((one) => { if (Math.abs(y - one.y()) > innerHeight * AGAIN) one.open = true; });
    if (glide || riding()) return;
    /* 휠을 민 지 한참인데 한 번에 한 화면 넘게 움직였으면 스크롤 막대나 찾기로 건너뛴 것이다. 손가락은 화면이 버벅이면 미끄러짐이 한꺼번에 온다 */
    const leap = !push.touched && Math.abs(y - before) > innerHeight && performance.now() - push.last > 400;
    if (!push.live || leap || Site.stage.going) {
      stops.forEach((one) => { if (Math.abs(y - one.y()) < 3) one.open = false; });    // 메뉴로 곧장 온 자리에서는 붙잡지 않는다
      return;
    }
    if (!way) return;
    heading = way;
    const here = stops
      .filter((one) => one.open && one.ways.includes(way) && (one.y() - before) * way > NEAR && (y - one.y()) * way >= -NEAR)
      .filter((one) => !(one.kind === 'line' && way > 0 && read(one)))                   // 만지기를 끝내고 문장까지 읽었으면 그냥 지나간다
      .sort((a, b) => (a.y() - b.y()) * way)[0];
    if (here) hold(here, way);
  };
  addEventListener('scroll', scroll, { passive: true });
  addEventListener('resize', () => { if (held && !Site.stage.sizing) requestAnimationFrame(() => { if (held) pin(); }); });   // 주소창이 접히고 펴지면 11번의 맨 아래 자리가 달라진다

  /* ---------- 이음을 마저 넘기기 ---------- */
  const smooth = (x) => x * x * (3 - 2 * x);
  const halt = () => { if (glide) { glide = null; listen(false); } };
  const arrive = (y, way) => {
    const stop = stops.find((one) => one.open && one.ways.includes(way) && Math.abs(one.y() - y) < 3);
    if (stop) hold(stop, way);
  };
  const step = () => {
    if (!glide) return;
    if (Site.stage.going || Site.stage.sizing || riding()) { halt(); return; }
    const { from, to, way, start, time } = glide;
    const x = Math.min(1, (performance.now() - start) / time);
    scrollTo({ top: from + (to - from) * smooth(x), behavior: 'instant' });
    if (x < 1) { requestAnimationFrame(step); return; }
    halt();
    was = to;
    arrive(to, way);
  };
  const finish = () => {
    page.classList.remove('halt');                           // 미끄러짐이 끝났다. 자리는 계속 지킨다
    if (held || glide || !joins.length || push.finger || riding() || Site.stage.going || Site.stage.sizing) return;
    const y = scrollY;
    const join = joins.find(({ from, to }) => y > from() + NEAR && y < to() - NEAR);
    if (!join) return;
    const [top, low] = [join.from(), join.to()];
    const down = heading > 0 ? y - top > SLIP : low - y < SLIP;
    const to = down ? low : (join.back?.() ?? top);
    glide = { from: y, to, way: Math.sign(to - y), start: performance.now(), time: Math.max(450, Math.abs(to - y) / innerHeight * PACE) };
    listen(true);
    requestAnimationFrame(step);
  };
  push.rest(finish);

  /* ---------- 문장이 나온 때 ---------- */
  const note = (el) => { if (el.dataset.told !== 'yes') told.delete(el); else if (!told.has(el)) told.set(el, performance.now()); };
  const watch = new MutationObserver((list) => new Set(list.map(({ target }) => target)).forEach(note));
  document.querySelectorAll('[data-pause]').forEach((el) => watch.observe(el, { attributes: true, attributeFilter: ['data-told'] }));
  /* 깃허브에 다녀온 뒤에도 남은 스크롤에 밀리지 않게 */
  document.addEventListener('site:return', () => {
    const stop = stops.find((one) => Math.abs(scrollY - one.y()) < 3);
    if (stop) hold(stop, stop.ways[0]);
  });

  Site.pause = {
    get on() { return Boolean(held); },
    /* 장면의 길이를 잴 때마다. rest: 장면이 제자리에 서는 스크롤 값을 주는 함수 */
    map(scenes, rest) { stops = find(scenes, rest); if (held) held.stop = stops.find(({ key }) => key === held.stop.key) ?? held.stop; },
    none() { free(); halt(); stops = []; joins = []; },
    /* 메뉴나 링크로 다른 장면에 갈 때. 붙잡고 있던 것을 놓고, 가는 길의 스크롤은 손으로 민 것으로 치지 않는다 */
    leave() { push.stop(); free(); halt(); },
    /* 스스로 넘기던 것(js/core/ride.js)이 다 왔을 때 */
    arrive,
    /* y: 보여 주려는 자리. 멈춰 있으면 그 너머는 보여 주지 않는다 */
    at(y, scenes) {
      scenes.forEach(({ el, top, in: inside }) => {
        if (!('pause' in el.dataset) || 'told' in el.dataset) return;
        if (y < top + inside) told.delete(el);
        else if (!told.has(el)) told.set(el, performance.now());
      });
      if (!held) return y;
      return held.way > 0 ? Math.min(y, held.stop.y()) : Math.max(y, held.stop.y());
    }
  };
})();
