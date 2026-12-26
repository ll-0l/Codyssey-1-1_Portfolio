/* 마법의 순서. 스크롤 → 지금 장면 → 그 장면의 그림과 ㅇ → 빛 한 알.
   캔버스는 하나뿐이고, 머무는 동안에는 그 장면의 그림과 글 사이에, 이어지는 동안에는 두 장면 위에 놓인다.
   움직임 줄이기를 켰거나 WebGL2가 없으면 아무 일도 하지 않는다 */
(() => {
  'use strict';
  const { scenes, reply = {} } = Site.magic;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const page = document.documentElement;
  const main = document.querySelector('main');
  if (!main || calm.matches || !Site.stage || navigator.connection?.saveData) return;

  const canvas = Object.assign(document.createElement('canvas'), { className: 'magic' });
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = canvas.height = 1;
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
    else if (scene.pinned) scene.el.querySelector('.pane').after(canvas);
    else scene.reply.mount(canvas, scene.el);
    light.resize();
  };
  const art = ({ view }) => (view && getComputedStyle(view).getPropertyValue('--art').trim()) || 'wide';
  const box = ({ view }) => {
    const area = canvas.getBoundingClientRect();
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
  const files = (scene, kind) => {
    const { art: name, extras = [] } = { ...scene.set.common, ...scene.set[kind] };
    const tail = kind === 'wide' ? '' : `-${kind}`;
    const own = scene.reply?.pictures?.(tail) ?? ['day', 'night'].map((time) => `images/${name}/${time}${tail}.webp`);
    return { day: own[0], night: own[1], ...Object.fromEntries(['map', ...extras].map((one) => [one, `images/magic/${scene.n}-${kind}-${one}.webp`])) };
  };
  const enter = async (scene) => {
    if (!light) return;                                  // 느린 기기에서 마법을 거둔 뒤
    const turn = asked += 1;
    here = scene;
    const kind = scene ? art(scene) : 'wide';
    const spec = scene?.set?.[kind];
    light.enter(null, null);
    if (!spec) return;
    const name = `${scene.n}-${kind}${scene.reply?.phase?.() ?? ''}`;
    try {
      const kit = await light.kit(name, files(scene, kind));
      if (turn !== asked || !light) return;             // 받는 동안 장면이 바뀌었거나 마법을 거두었다
      if (ready && ready !== name) light.drop(ready);
      ready = name;
      light.enter({ ...scene.set.common, ...spec }, kit);
    } catch (error) {
      console.warn('마법의 그림을 받지 못했어요:', error.message);
    }
  };

  /* ---------- 그리기 ---------- */
  const tick = (time) => {
    frame = 0;
    if (document.hidden || main.inert) return;
    const dt = Math.min(0.05, Math.max(0.004, (time - last) / 1000 || 0.016));   // 막 깨어난 첫 장은 거꾸로 셈될 수 있다
    last = time;
    const join = joining();
    const scene = join ? (join.t < 0.5 ? join.from : join.to) : resting();
    if (scene !== here || (here?.reply?.phase && !join && `${here.n}-${art(here)}${here.reply.phase()}` !== ready && ready.startsWith(`${here.n}-`))) enter(scene);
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
      light.plain(scene.reply?.busy?.(scene.now) ?? false);
      light.loose(scene.reply?.loose?.() ?? false);
      light.halo(scene.reply?.halo?.(canvas.getBoundingClientRect()) ?? []);
      scene.reply?.play?.(light, dt, canvas.getBoundingClientRect());
    }
    light.frame(dt);
    if (light.tired) { stop(); return; }              // 가장 가볍게 해도 느리면 마법을 거둔다
    frame = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (frame || !light) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    light.loseContext();
    light = null;
    canvas.remove();
  };

  /* ---------- 손 ---------- */
  const follow = (event) => {
    if (!light || !here) return;
    if (event.target.closest?.('.half-moon')) { light.free(); return; }   // 단추를 고르는 동안에는 비켜서 글자에 눈이 가게 한다
    const { clientX, clientY } = event.touches?.[0] ?? event;
    const area = canvas.getBoundingClientRect();
    if (area.width) light.hand((clientX - area.left) / area.width, (clientY - area.top) / area.height);
  };
  const begin = async () => {
    light = await Site.magic.light(canvas).catch((error) => { console.warn(error); return null; });
    if (!light) return;
    ['pointermove', 'pointerdown', 'touchstart', 'touchmove'].forEach((name) => addEventListener(name, follow, { passive: true }));
    addEventListener('click', ({ target }) => { if (light && !target.closest('a, button, input, textarea')) light.tap(); });
    document.addEventListener('site:theme', () => light?.tap());
    document.addEventListener('visibilitychange', wake);
    canvas.addEventListener('webglcontextlost', () => { cancelAnimationFrame(frame); frame = 1; });
    new MutationObserver(wake).observe(main, { attributes: true, attributeFilter: ['inert'] });
    let wait = 0;
    Site.stage.size(() => { clearTimeout(wait); wait = setTimeout(() => { if (light) { light.resize(); enter(here); } }, 160); });
    all.forEach((scene) => Site.stage.add(scene.el, (now) => { scene.now = now; if (now.active) wake(); }));
    page.classList.add('magical');
    wake();
  };
  /* 첫 화면이 다 뜬 뒤에 시작한다 */
  const start = () => setTimeout(begin, 600);
  if (document.readyState === 'complete') start();
  else addEventListener('load', start, { once: true });
})();
