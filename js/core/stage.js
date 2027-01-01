/* 스크롤 → 장면마다의 진행률(in, hold, out) → 화면.
   장면은 화면에 붙어 있고 앞뒤가 한 화면만큼 겹친다. 겹치는 동안 js/core/film.js(그려 둔 그림)나 js/core/portal.js(ㅇ 통과)가 두 장면을 잇는다.
   장면의 길이(--in, --hold, --out)는 css/stage.css와 css/scenes/에서 정한다 */
(() => {
  'use strict';
  const page = document.documentElement;
  const calm = Site.calm;
  const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));

  new Image().src = new URL('../../images/depth.png', document.currentScript.src).href;   // 첫 이음에서 그늘이 늦지 않게 미리 받아 둔다

  /* 이어지는 장면들. 화면 순서대로 */
  const scenes = [...document.querySelectorAll('.scene[data-scene]')].map((el) => {
    const stage = el.querySelector('.stage');
    const depth = document.createElement('i');       // ㅇ 안쪽의 그늘. 모양은 css/stage.css의 .depth
    depth.className = 'depth';
    depth.setAttribute('aria-hidden', 'true');
    stage.append(depth);
    return { el, stage, depth, pane: stage.querySelector('.pane'), view: stage.querySelector('.view'), n: Number(el.dataset.scene), rings: {}, now: { in: 1, hold: 0, out: 0, active: false } };
  });
  const others = [];                    // 붙지 않는 장면(11번 등)도 진행률은 받을 수 있다
  const readers = new Map();            // 장면 → 진행률을 받는 함수들
  const BEHIND = 0.7;                   // 지나온 장면이 뒤에서 기다리는 길이: 화면 높이의 배수
  const AHEAD = 0.7;                    // 다음 장면을 미리 칠해 두기 시작하는 거리
  const SEATED = 2;                     // 장면의 끝자리에서 이만큼(px)까지는 아직 나가지 않은 것이다. 끝자리에 서면 소수점 아래가 남아, 멈춰 있는데도 나가는 중으로 셈하던 것을 막는다
  let W = 0;
  let wide = 0;                         // 마지막으로 잰 때의 창 너비
  let H = 0;
  let shown = scrollY;
  let last = 0;
  let frame = 0;
  let front = null;
  let lines = [0, 0];                   // 마디들의 자리. 아래의 marks()

  /* ---------- 자리 재기 ---------- */
  const length = (el, name) => parseFloat(getComputedStyle(el).getPropertyValue(name)) || 0;
  /* 화면의 높이. 휴대폰은 705.67px처럼 소수일 때가 많다. offsetHeight는 반올림한 값이라, 여러 화면만큼 긴 장면의 끝이 몇 px씩 밀린다(9번이 10번에 와서도 안 끝난 것으로 셈해졌다) */
  const tall = () => parseFloat(getComputedStyle(scenes[0].stage).height) || scenes[0].stage.offsetHeight;
  /* data-enter="중심x 중심y 가로반지름 세로반지름 기울기". 그림 상자의 %이고 반지름은 둘 다 너비의 % */
  const ring = (scene, side) => {
    const spot = scene.rings[side]?.();
    if (spot) return spot;
    const { el, view } = scene;
    const art = view ? getComputedStyle(view).getPropertyValue('--art').trim() : '';
    const pick = (name) => el.getAttribute(`data-${name}${art ? `-${art}` : ''}`);
    const text = pick(side) ?? pick('ring');
    if (!text || !view) return { x: W / 2, y: H / 2, rx: H * 0.12, ry: H * 0.12, tilt: 0 };
    const [x, y, rx, ry = rx, tilt = 0] = text.split(' ').map(Number);
    const wide = view.offsetWidth;
    return { x: view.offsetLeft + x / 100 * wide, y: view.offsetTop + y / 100 * view.offsetHeight, rx: rx / 100 * wide, ry: ry / 100 * wide, tilt: tilt * Math.PI / 180 };
  };
  /* 장면이 다 들어와 서는 자리(장면의 처음부터 잰 길이). data-stop: 머무는 길이의 어디에 설지. 없으면 다 들어온 바로 뒤 */
  const seat = ({ el, in: inside, hold }) => {
    const stop = Number(el.dataset.stop);
    return inside + (stop ? hold * stop : Math.min(hold * 0.04, 24));
  };
  /* 이음 동안 화면에 붙어 있는 장면(data-rest, 12번)은 지금 보이는 자리 대신 main의 맨 아래가 제자리다 */
  const main = document.querySelector('main');
  const rest = (el) => {
    const { top, height } = el.getBoundingClientRect();
    return scrollY + ('rest' in el.dataset ? main.getBoundingClientRect().bottom - height : top);
  };
  const measure = () => {
    if (!scenes.length) return;
    page.classList.toggle('staged', !calm.matches);
    W = scenes[0].stage.offsetWidth;
    wide = page.clientWidth;
    H = tall();
    [...scenes, ...others].forEach((scene) => {
      scene.top = rest(scene.el);
      scene.height = scene.el.offsetHeight;
      if (!scene.stage || calm.matches) return;
      scene.tall = H;
      scene.in = length(scene.el, '--in') * H;
      scene.hold = length(scene.el, '--hold') * H;
      scene.out = length(scene.el, '--out') * H;
      scene.seat = scene.top + seat(scene);
      scene.art = null;
    });
    lines = marks();
    if (calm.matches) Site.pause.none(); else Site.pause.map(scenes, rest);
    ask();
  };

  /* ---------- 창 크기가 바뀌어도 보던 순간 그대로 ----------
     장면의 길이는 창 크기를 따라 달라진다. 위에서부터의 마디(다 들어온 자리, 서는 자리, 머무름의 끝)를 늘어놓고,
     몇 번째 마디 사이의 어디쯤이었는지로 자리를 기억했다가 새 길이에서 같은 곳으로 옮긴다 */
  const marks = () => {
    const list = [0];
    const view = innerHeight;
    const rests = (scene) => scene && 'rest' in scene.el.dataset;
    [...scenes, ...others].sort((a, b) => a.top - b.top).flatMap((scene, i, all) => {
      const { top, height, stage, in: inside, hold } = scene;
      if (stage && !calm.matches) return [Math.ceil(top + inside), Math.ceil(scene.seat), Math.floor(top + inside + hold)];
      if (rests(scene)) return [Math.ceil(top - view + 1), Math.round(top - view + Math.min(view, height)), Math.round(top)];    // 11→12 뒤집기의 처음과 끝, 제자리(top과 같은 셈). 앞 장면의 자리와 겹치면 앞 장면으로 치게 1을 더한다
      return rests(all[i + 1]) ? [Math.ceil(top)] : [Math.ceil(top), Math.floor(top + height - view)];
    }).concat(page.scrollHeight - view).forEach((y) => list.push(Math.max(list.at(-1), y)));
    return list;
  };
  const where = (y, list) => {
    const i = clamp(list.findLastIndex((mark) => mark <= y + 0.5), 0, list.length - 2);
    const past = y - list[i];
    return { i, part: past < 1 ? 0 : clamp(past / Math.max(1, list[i + 1] - list[i])) };
  };
  const there = ({ i, part }, list) => Math.ceil(list[i] + (list[i + 1] - list[i]) * part);
  let seen = scrollY;                   // 마지막으로 본 스크롤 자리. 창이 작아지며 브라우저가 멋대로 옮긴 자리는 치지 않는다
  let spot = null;                      // 기억한 자리와, 그 자리로 옮겨 둔 스크롤 값
  let hands = false;                    // 창 크기가 바뀐 뒤에 방문자가 손을 댔나
  let sized = -1e4;                     // 창 크기가 마지막으로 바뀐 때. 그 뒤 잠깐(sizing)은 자리를 지키는 때라 돋보기가 스스로 붙잡지 않는다
  const settle = () => {
    seen = spot.y = there(spot, lines);
    shown = seen;
    if (Math.abs(scrollY - seen) > 0.5) scrollTo({ top: seen, behavior: 'instant' });
  };

  /* ---------- 진행률 ---------- */
  const progress = (scene, y) => {
    if (scene.stage && !calm.matches) {
      const at = y - scene.top;
      const past = at - scene.in - scene.hold;
      return {
        in: scene.in ? clamp(at / scene.in) : 1,
        hold: scene.hold ? clamp((at - scene.in) / scene.hold) : 0,
        out: scene.out && past > SEATED ? clamp(past / scene.out) : 0,
        active: at > 0 - (scene.in ? 0 : H) && at < scene.in + scene.hold + scene.out + (scene.out ? 0 : H - 2)   // 다 밀려난 자리에서는 쉰다
      };
    }
    const view = innerHeight;
    const inside = clamp((y + view - scene.top) / Math.min(view, scene.height || view));
    return {
      in: inside,
      hold: clamp((y - scene.top) / Math.max(1, scene.height - view)),
      out: clamp((y - scene.top - scene.height + view) / view),
      active: inside > 0 && y < scene.top + scene.height
    };
  };

  /* 한 장면에서 오류가 나도 나머지 장면과 스크롤은 멈추지 않는다 */
  const tell = (scene) => readers.get(scene.el)?.forEach((read) => {
    try { read(scene.now); } catch (error) { console.error(`장면 ${scene.n}`, error); }
  });
  const paint = (scene, next) => {
    const before = scene.now;
    if (next.in === before.in && next.hold === before.hold && next.out === before.out && next.active === before.active && scene.drawn) return;
    scene.now = next;
    scene.drawn = true;
    if (scene.stage) {
      const { style } = scene.el;
      style.setProperty('--i', next.in.toFixed(4));
      style.setProperty('--h', next.hold.toFixed(4));
      style.setProperty('--o', next.out.toFixed(4));
    }
    tell(scene);
  };

  const update = (y) => {
    [...scenes, ...others].forEach((scene) => paint(scene, progress(scene, y)));
    if (calm.matches) return;
    const busy = new Set();
    scenes.forEach((scene, index) => {
      const next = scenes[index + 1];
      const t = scene.now.out;
      if (!next) return;
      const lead = Site.film.led(scene);          // 스크롤하기 전에 손이 먼저 넘긴 만큼(2번의 물레)
      if ((t <= 0 && lead <= 0) || t >= 1) { Site.film.clear(scene, next); return; }
      if (Site.film.draw(scene, next, t, lead)) {
        [scene, next].forEach(Site.portal.clear);
        busy.add(scene).add(next);
        return;
      }
      if (t <= 0) return;
      const from = ring(scene, 'exit');
      const to = ring(next, 'enter');
      /* data-leave="out"은 반대로, 지금 장면이 다음 장면의 ㅇ 안으로 작아지며 빠져나온다 */
      if (scene.el.dataset.leave === 'out') Site.portal.draw(next, scene, to, from, 1 - t, W, H);
      else Site.portal.draw(scene, next, from, to, t, W, H);
      busy.add(scene).add(next);
    });
    scenes.forEach((scene, index) => {
      if (!busy.has(scene)) Site.portal.clear(scene);
      const early = index > 0 && (scene.now.in <= 0 || scenes[index - 1].now.out <= 0);      // 앞 장면이 아직 나가지 않은 것으로 치는 동안(SEATED)에는 이 장면도 나오지 않는다
      const gone = index < scenes.length - 1 && scene.now.out >= 1;
      /* 막 지나온 장면은 다음 장면 뒤에서 제 크기 그대로 기다린다. 숨겨 두었다가 이음에서 갑자기 크게 꺼내면
         브라우저가 커진 크기로 그림을 새로 칠해, 위로 올라갈 때만 끊긴다. 거꾸로 작아지며 나가는 장면(leave=out)은 필요 없다 */
      const behind = gone && scene.el.dataset.leave !== 'out' && y < scene.top + scene.in + scene.hold + scene.out + H * BEHIND;
      /* 다음 장면도 이음이 시작되기 조금 전에(문장이 나온 장면에서는 바로 넘어갈 수 있으니 그때부터) 보이지 않을 만큼 옅게 얹어, 그림을 풀고 칠하는 일을 멈춰 있는 동안 끝낸다 */
      const ahead = early && scenes[index - 1].el.dataset.leave !== 'out' && (y > scene.top - H * AHEAD || (scenes[index - 1].now.active && Site.pause.told(scenes[index - 1].el)));
      scene.stage.classList.toggle('wait', early || gone || Site.film.hides(scene));
      scene.stage.classList.toggle('behind', behind);
      scene.stage.classList.toggle('ahead', ahead);
      scene.stage.classList.toggle('warm', ahead || behind || scene.now.active);
    });
    const now = [...scenes].reverse().find(({ now: { in: inside } }) => inside > 0.5) ?? scenes[0];
    if (now !== front && y < scenes.at(-1).top + scenes.at(-1).height) {
      front = now;
      Site.tell('scene', { n: now.n, el: now.el });
    }
  };

  /* 휠이 한 칸씩 튀어도 부드럽게 따라간다. 멀리 건너뛸 때는 바로 맞춘다 */
  const tick = (time) => {
    const gap = Math.min(0.05, Math.max(0.004, (time - last) / 1000 || 0.016));   // 막 깨어난 첫 장은 거꾸로 셈될 수 있다. 음수면 스크롤이 반대로 튄다
    last = time;
    const goal = Site.pause.y ?? scrollY;        // 이음을 넘기거나 멈춰 있는 동안은 js/core/pause.js가 정한 자리
    const far = goal - shown;
    const y = calm.matches || Math.abs(far) > H * 1.4 || Math.abs(far) < 0.4 ? goal : shown + far * (1 - Math.exp(-gap * 13));
    shown = calm.matches ? y : Site.pause.at(y, scenes);              // 멈춰 있는 자리의 너머는 보여 주지 않는다
    update(shown);
    frame = shown === goal ? 0 : requestAnimationFrame(tick);
  };
  const ask = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  /* ---------- 밖에서 쓰는 것 ---------- */
  const find = (el) => scenes.find((scene) => scene.el === el) ?? scenes.find((scene) => el.contains(scene.el));
  const top = (el) => {
    const scene = find(el);
    const place = rest(scene?.el ?? el);
    if (calm.matches && scene) return Math.round(place + (Number(scene.el.dataset.stop) || 0) * Math.max(0, scene.el.offsetHeight - innerHeight));
    if (!scene?.in) return Math.round(place);
    return Math.round(place + seat(scene));
  };
  /* 메뉴로 가는 중(going)에는 돋보기처럼 스스로 멈추는 장면이 붙잡지 않는다.
     도착한 뒤 위쪽 장면의 길이가 바뀌면(늦게 온 저장소 목록 등) 손대기 전까지는 그 자리를 지킨다 */
  let going = null;
  let home = null;
  let idle = 0;
  let left = 0;                         // 떠난 때
  const land = () => { home = going ?? home; going = null; };
  /* 이음을 넘기던 스크롤이 끝났다는 알림이 떠난 뒤에 오기도 한다. 도착한 것으로 치면 멈추는 자리들이 가는 길을 붙잡으니, 다 가지 않았으면 정말 멎었을 때만 도착한 것으로 친다 */
  const arrive = () => {
    clearTimeout(idle);
    if (!going || Math.abs(Math.min(top(going), page.scrollHeight - innerHeight) - scrollY) <= 2) { land(); return; }
    const y = scrollY;
    idle = setTimeout(() => requestAnimationFrame(() => { if (!going) return; if (scrollY === y && performance.now() - left > 900) land(); else arrive(); }), 300);
  };
  const letGo = ({ type }) => { if (type === 'wheel' && going && Site.push.spill) return; going = null; home = null; hands = true; };
  const leave = (el) => { going = el; home = null; left = performance.now(); Site.pause.leave(); };
  const go = (el) => {
    leave(el);
    scrollTo({ top: top(el), behavior: calm.matches ? 'auto' : 'smooth' });
  };
  const stay = () => {
    if (!home || going) return;
    const lowest = page.scrollHeight - innerHeight;
    const away = Math.min(top(home), lowest) - scrollY;
    if (Math.abs(away) > 2) scrollTo({ top: scrollY + away, behavior: 'instant' });
  };
  /* 위쪽 장면의 길이를 바꾸는 일(change)을 하는 동안, 지금 서 있는 장면을 손대기 전까지 지킨다 */
  const keep = (change) => {
    const el = home ?? [...document.querySelectorAll('[data-scene]')].findLast((scene) => top(scene) <= scrollY + 4);
    change();
    if (going || !el) return;
    home = el;
    measure();
    stay();
  };
  ['wheel', 'touchstart', 'keydown', 'pointerdown', 'popstate'].forEach((name) => addEventListener(name, letGo, { passive: true, capture: true }));
  document.addEventListener('click', (event) => {   // 메뉴와 본문의 # 링크. 스크롤은 features/scroll.js가 한다
    const id = event.target.closest?.('a[href^="#"]')?.hash.slice(1);
    const el = id && document.getElementById(id);
    if (el) leave(el);
  });
  if ('onscrollend' in window) addEventListener('scrollend', arrive);
  else addEventListener('scroll', () => { clearTimeout(idle); idle = setTimeout(arrive, 300); }, { passive: true });
  const add = (el, read) => {
    if (!scenes.some((scene) => scene.el === el) && !others.some((scene) => scene.el === el)) {
      others.push({ el, now: {}, n: Number(el.dataset.scene) || 0 });
      measure();
    }
    readers.set(el, [...(readers.get(el) ?? []), read]);
    const scene = [...scenes, ...others].find((one) => one.el === el);
    read(scene.now);
  };
  /* 그림 상자가 없는 장면(6, 9번)은 ㅇ의 자리를 직접 알려 준다 */
  const setRing = (el, side, read) => { if (read) find(el).rings[side] = read; else delete find(el).rings[side]; };

  /* 세 화면(before %) 앞까지 왔을 때 한 번만 준비한다. 무거운 그림과 WebGL을 처음부터 받지 않게 한다 */
  const near = (el, ready, before = 300) => new IntersectionObserver((seen, watcher) => {
    if (!seen.some(({ isIntersecting }) => isIntersecting)) return;
    watcher.disconnect();
    ready();
  }, { rootMargin: `${before}% 0px` }).observe(el);
  /* 준비한 것 가운데 메모리를 많이 쓰는 것은 다섯 화면 넘게 멀어지면 내려놓고, 다시 세 화면(before %) 앞까지 오면 준비한다 */
  const far = (el, drop, ready, before = 300) => {
    let kept = true;
    const watch = (margin, seen) => new IntersectionObserver((list) => seen(list.at(-1).isIntersecting), { rootMargin: `${margin}% 0px` }).observe(el);
    watch(500, (inside) => { if (inside || !kept) return; kept = false; drop(); });
    watch(before, (inside) => { if (!inside || kept) return; kept = true; ready(); });
  };

  /* 창 크기를 바꾸는 사이에 손대지 않았는데 자리가 달라졌으면 브라우저가 옮긴 것이다(사파리는 resize보다 먼저, 또는 나중에 옮기기도 한다). 기억한 자리로 되돌린다 */
  const strays = () => Site.stage.sizing && !hands && !going && !page.classList.contains('riding') && Math.abs(scrollY - spot.y) > 1.5;
  addEventListener('scroll', () => {
    if (strays()) { settle(); return; }
    if (page.clientWidth === wide) seen = scrollY;       // 너비가 다르면 곧 resize가 온다. 그 전에 브라우저가 옮긴 자리다
    ask();
  }, { passive: true });
  /* 휴대폰의 주소창이 접히고 펴질 때도 resize가 온다. 장면의 크기가 그대로면 다시 재지 않는다 */
  const fits = [];
  const aims = [];
  /* aim: 기억한 자리를 받아, 새 크기에서 보여 줄 자리로 고쳐 주는 함수(10번) */
  const size = (fit, aim) => { fits.push(fit); if (aim) aims.push(aim); };
  const same = () => !scenes.length || (scenes[0].stage.offsetWidth === W && tall() === H);
  const refit = () => {
    if (scenes.length && same()) return;
    if (!spot || Math.abs(seen - spot.y) > 1.5) spot = where(seen, lines);     // 크기를 끌어 바꾸는 동안에는 처음 기억한 자리를 계속 쓴다
    measure();
    fits.forEach((fit) => fit());
    measure();
    const y = there(spot, lines);
    const to = aims.reduce((at, aim) => aim(at), y);
    if (to !== y) spot = where(to, lines);
    sized = performance.now();
    hands = false;
    settle();
  };
  addEventListener('resize', refit);
  calm.addEventListener('change', () => { scenes.forEach(Site.portal.clear); scenes.forEach(({ stage }) => stage.classList.remove('wait', 'behind', 'ahead', 'warm')); measure(); });
  /* 키보드로 다른 장면의 버튼에 닿으면 그 장면으로 간다 */
  document.addEventListener('focusin', ({ target }) => {
    const scene = scenes.find(({ stage }) => stage.contains(target));
    if (scene && !calm.matches && (scene.now.in < 1 || scene.now.out > 0) && target.matches(':focus-visible')) go(scene.el);
  });
  /* 창 크기를 따라 늦게 자리를 잡는 것(저장소 목록 등)이 있어도 기억한 자리를 지킨다 */
  new ResizeObserver(() => {
    if (!same()) { refit(); return; }      // 사파리는 창 크기가 바뀐 것을 resize보다 여기에 먼저 알리기도 한다. 재기만 하면 뒤따라온 resize가 이미 맞춘 줄 알고 그냥 지나간다
    measure();
    if (Site.stage.sizing && Math.abs(seen - spot.y) < 1.5) settle();
    else stay();
  }).observe(main);

  /* 캔버스에 글자를 그릴 때도 css/fonts.css의 글꼴을 쓴다. 스타일이 늦게 오면 아직 빈 값이라, 읽힐 때까지는 쓸 때마다 다시 읽는다 */
  let font = '';
  Object.defineProperty(Site, 'font', { get: () => font || (font = getComputedStyle(page).getPropertyValue('--font').trim()) || 'sans-serif' });

  Site.stage = { add, near, far, size, top, go, keep, measure, setRing, redraw: ask, get going() { return Boolean(going); }, get home() { return home; }, get shown() { return shown; }, get tall() { return H; }, get sizing() { return performance.now() - sized < 900; } };
  measure();
  update(scrollY);
  /* 주소에 #장면이 있으면 그 자리에서 시작한다 */
  if (location.hash.length > 1) {
    const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target) {
      home = target;
      requestAnimationFrame(() => scrollTo({ top: top(target), behavior: 'instant' }));
      /* 받는 동안과 다 받은 바로 뒤에 브라우저가 # 자리로 또 옮긴다(구역의 처음이라 우리가 설 자리와 다르다). 손대기 전이면 바로 되돌린다 */
      addEventListener('scroll', stay, { passive: true });
      addEventListener('load', () => setTimeout(() => removeEventListener('scroll', stay), 1500), { once: true });
    }
  }
})();
