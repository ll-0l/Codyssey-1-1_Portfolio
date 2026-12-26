/* 마법의 순서. 스크롤 → 지금 장면 → 그 장면의 그림과 ㅇ → 빛 한 알.
   캔버스는 하나뿐이고, 머무는 동안에는 그 장면의 그림과 글 사이에, 이어지는 동안에는 두 장면 위에 놓인다.
   브라우저가 캔버스를 거두어 가거나 기기가 버거워 쉬게 되더라도, 조금 뒤 새 캔버스로 다시 켠다.
   움직임 줄이기를 켰거나 WebGL2가 없으면 아무 일도 하지 않는다 */
(() => {
  'use strict';
  const { scenes, reply = {} } = Site.magic;
  const calm = Site.calm;
  const page = document.documentElement;
  const main = document.querySelector('main');
  if (!main || calm.matches || !Site.stage || navigator.connection?.saveData) return;

  const sheet = () => {
    const one = Object.assign(document.createElement('canvas'), { className: 'magic', width: 1, height: 1 });
    one.setAttribute('aria-hidden', 'true');
    return one;
  };
  let canvas = sheet();
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const smooth = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };

  /* 열두 장면. now는 뼈대가 알려 주는 진행률 */
  const all = [...document.querySelectorAll('main [data-scene]')].map((el) => {
    const n = Number(el.dataset.scene);
    return { n, el, now: { in: 0, hold: 0, out: 0, active: false }, view: el.querySelector('.view'), pinned: el.classList.contains('scene'), set: scenes[n], reply: reply[n] };
  });
  let light = null;
  let here = null;                        // 지금 장면
  let host = null;                        // 캔버스가 놓인 자리
  let ready = '';                         // 올려 둔 그림의 이름
  let want = '';                          // 올리려는 그림의 이름
  let last = 0;
  let frame = 0;
  let asked = 0;

  /* ---------- 어느 장면인가 ---------- */
  const joining = () => {
    const i = all.findIndex(({ pinned, now }) => pinned && now.active && now.out > 0 && now.out < 1);
    return i >= 0 && all[i + 1]?.pinned ? { from: all[i], to: all[i + 1], t: all[i].now.out } : null;
  };
  const resting = () => {
    const seen = all.filter(({ now }) => now.active && now.in > 0.5 && now.out < 1);
    return seen.at(-1) ?? null;
  };

  /* ---------- 자리 ---------- */
  const mount = (scene) => {
    const next = scene ?? document.body;
    if (host === next) return;
    host = next;
    canvas.classList.toggle('over', !scene);
    canvas.classList.toggle('pinned', Boolean(scene?.pinned));
    if (!scene) document.body.append(canvas);
    else if (scene.reply?.under) scene.reply.under().before(canvas);
    else if (scene.pinned) scene.el.querySelector('.pane').after(canvas);
    else scene.reply.mount(canvas, scene.el);
    light.resize();
  };
  const art = ({ view, reply: answer }) => answer?.art?.() ?? ((view && getComputedStyle(view).getPropertyValue('--art').trim()) || 'wide');
  const box = ({ view, reply: answer }) => {
    const area = canvas.getBoundingClientRect();
    if (answer?.box && area.width) return answer.box(area) ?? [0, 0, 1, 1];
    if (!view || !area.width) return [0, 0, 1, 1];
    const at = view.getBoundingClientRect();
    return [(at.left - area.left) / area.width, (at.top - area.top) / area.height, at.width / area.width, at.height / area.height];
  };
  /* 장면이 다음으로, 또는 앞에서 이어지는 ㅇ의 자리(화면의 0~1) */
  const ring = ({ el, view }, side, kind) => {
    const tail = kind === 'wide' ? '' : `-${kind}`;
    const text = [side, 'ring'].map((name) => el.getAttribute(`data-${name}${tail}`)).find(Boolean);
    if (!text || !view) return [0.5, 0.5];
    const [x, y] = text.split(' ').map(Number);
    return [(view.offsetLeft + x / 100 * view.offsetWidth) / innerWidth, (view.offsetTop + y / 100 * view.offsetHeight) / innerHeight];
  };

  /* ---------- 장면 들어가기 ---------- */
  const nameOf = (scene) => `${scene.n}-${art(scene)}${scene.reply?.early?.() ? '-early' : ''}`;
  const files = (scene, kind) => {
    const { art: name, extras = [] } = { ...scene.set.common, ...scene.set[kind] };
    const tail = kind === 'wide' ? '' : `-${kind}`;
    const [day, night] = ['day', 'night'].map((time) => `images/${name}/${time}${tail}.webp`);
    return { day, night, ...Object.fromEntries(['map', ...extras].map((one) => [one, `images/magic/${scene.n}-${kind}-${one}.webp`])) };
  };
  const enter = async (scene) => {
    if (!light) return;                                  // 느린 기기에서 마법을 거둔 뒤
    const turn = asked += 1;
    here = scene;
    const kind = scene ? art(scene) : 'wide';
    const spec = scene?.set?.[kind];
    light.enter(null, null);
    want = scene ? nameOf(scene) : '';
    if (!spec) return;
    const early = scene.reply?.early?.() ?? false;       // 아직 다 만들지 않았다
    const values = { ...scene.set.common, ...spec, ...(early ? { rings: [] } : {}) };
    const name = want;
    if (early || !values.art) { light.enter(values, null); return; }   // 그림을 받지 않는 장면은 빛만 돈다
    try {
      const kit = await light.kit(name, files(scene, kind));
      if (turn !== asked || !light) return;             // 받는 동안 장면이 바뀌었거나 마법을 거두었다
      if (ready && ready !== name) light.drop(ready);
      ready = name;
      light.enter(values, kit);
    } catch (error) {
      console.warn('마법의 그림을 받지 못했어요:', error.message);
    }
  };

  /* ---------- 그리기 ---------- */
  const tick = (time) => {
    frame = 0;
    if (document.hidden || main.inert) return;
    const took = (time - last) / 1000 || 0.016;
    const dt = Math.min(0.05, Math.max(0.004, took));   // 막 깨어난 첫 장은 거꾸로 셈될 수 있다
    last = time;
    const join = joining();
    const scene = join ? (join.t < 0.5 ? join.from : join.to) : resting();
    if (scene !== here || (here?.reply?.early && !join && nameOf(here) !== want)) enter(scene);
    if (!scene) return;
    mount(join ? null : scene);
    light.dark(Site.theme.dark);
    light.fit(join || !scene.set ? [0, 0, 1, 1] : box(scene));
    if (join) {
      /* 카메라가 ㅇ 속으로 날아가는 동안 빛이 한발 앞서 간다 */
      const { t, from, to } = join;
      const kind = art(from);
      const [a, b, k] = t < 0.5 ? [ring(from, 'exit', kind), [0.5, 0.5], smooth(t * 2.4)] : [[0.5, 0.5], ring(to, 'enter', kind), smooth((t - 0.5) * 2)];
      light.halo([]);
      light.lead([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + Math.sin(t * 9) * 0.02], 0.5 + 1.3 * Math.sin(Math.PI * t));
    } else {
      /* 만지는 시범이 나오는 동안 손이 쉬고 있으면 그 빛에 겹쳐 하나로 보이게 한다 */
      const show = light.held ? null : Site.finger?.spot();
      const area = show && canvas.getBoundingClientRect();
      light.lead(area?.width ? [(show[0] - area.left) / area.width, (show[1] - area.top) / area.height] : null, 1, 24);
      light.plain(scene.reply?.busy?.(scene.now, light) ?? false);
      light.halo(scene.reply?.halo?.(canvas.getBoundingClientRect()) ?? []);
      scene.reply?.play?.(light, dt, canvas.getBoundingClientRect());
    }
    light.frame(dt, took);
    if (light.tired) { rest(); return; }              // 가장 가볍게 해도 버거우면 쉬었다가 다시 켠다
    frame = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (frame || !light) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  /* 켜고, 쉬고, 다시 켜기. 한 번 꺼졌다고 끝까지 꺼져 있지 않게 한다 */
  let naps = 0;                           // 잇달아 쉰 횟수. 쉴 때마다 더 오래 기다린다
  let nap = 0;
  let born = 0;
  const off = (wait) => {
    cancelAnimationFrame(frame);
    frame = 0;
    light = here = host = null;
    ready = '';
    asked += 1;                           // 받던 그림은 버린다
    canvas.remove();
    naps = performance.now() - born > 60000 ? 1 : naps + 1;
    clearTimeout(nap);
    nap = setTimeout(raise, wait * Math.min(4, naps));
  };
  const rest = () => { const old = light; off(12000); old.loseContext(); };
  const raise = async () => {
    const mine = canvas = sheet();
    born = performance.now();
    const made = await Site.magic.light(mine, naps > 1 ? 0.5 : 1).catch((error) => { console.warn(error); return null; });
    if (!made || mine !== canvas) return false;
    light = made;
    mine.addEventListener('webglcontextlost', () => { if (light && mine === canvas) off(700); });   // 메모리가 모자라거나 오래 다른 창에 있으면 브라우저가 거두어 간다
    wake();
    return true;
  };

  /* ---------- 손 ---------- */
  const follow = (event) => {
    if (!light || !here) return;
    const { clientX, clientY } = event.touches?.[0] ?? event;
    const under = event.pointerType === 'mouse' ? event.target : document.elementFromPoint(clientX, clientY);   // 손가락의 target은 처음 댄 곳에 머문다
    if (under?.closest?.('.half-moon')) { light.free(); return; }   // 단추를 고르는 동안에는 비켜서 글자에 눈이 가게 한다
    const area = canvas.getBoundingClientRect();
    if (area.width) light.hand((clientX - area.left) / area.width, (clientY - area.top) / area.height);
  };
  const begin = async () => {
    if (!await raise()) return;
    ['pointermove', 'pointerdown', 'touchstart', 'touchmove'].forEach((name) => addEventListener(name, follow, { passive: true }));
    addEventListener('click', ({ target }) => { if (light && !target.closest('a, button, input, textarea')) light.tap(); });
    document.addEventListener('site:theme', () => light?.tap());
    document.addEventListener('visibilitychange', wake);
    new MutationObserver(wake).observe(main, { attributes: true, attributeFilter: ['inert'] });
    let wait = 0;
    Site.stage.size(() => { clearTimeout(wait); wait = setTimeout(() => { if (light) { light.resize(); enter(here); } }, 160); });
    all.forEach((scene) => Site.stage.add(scene.el, (now) => { scene.now = now; if (now.active) wake(); }));
    page.classList.add('magical');
    wake();
  };
  /* 빛이 지금 떠 있는 자리(창의 점). 꺼져 있으면 null */
  Site.magic.spot = () => {
    const area = light && canvas.isConnected ? canvas.getBoundingClientRect() : null;
    if (!area?.width) return null;
    const [x, y] = light.seen();
    return [area.left + x * area.width, area.top + y * area.height];
  };
  /* 첫 화면이 다 뜬 뒤에 시작한다 */
  const start = () => setTimeout(begin, 600);
  if (document.readyState === 'complete') start();
  else addEventListener('load', start, { once: true });
})();
