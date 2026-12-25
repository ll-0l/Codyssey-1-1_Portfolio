/* 8번 전선 정리. 네 가닥을 제자리에 꽂으면 → 빛이 전선을 타고 → 깜빡이며 켜지는 전구 → 켜지는 순간 나오는 문장(data-told), 환해지는 구름과 심볼 → 요정.
   만지지 않아도 스크롤하거나 잠시 머물면 전선이 저절로 가지런해지고 불이 켜진다. 상태는 #scene-8의 data-phase(dark, current, flicker, bloom, lit, fade)와 data-count에 적고, 모양은 css가 정한다 */
(() => {
  'use strict';
  const el = document.getElementById('scene-8');
  const view = el?.querySelector('.view');
  const canvas = document.getElementById('eight-cords');
  if (!canvas) return;
  const { place, applyPlace, onLayoutChange, Cords, Wires, Fairies } = Site.eight;
  const cable = document.getElementById('eight-cable');
  const air = document.getElementById('eight-fairies');
  const calm = Site.isCalm();
  const TIDY = 0.45;                 // 머무는 길이의 어디부터 저절로 정리하나
  const HURRY = 0.45;                // 스크롤이 문장을 기다리며 멈춰 있을 때는 이만큼으로 줄여 켠다
  const EMBER = [0, 0, 0.06, 0.18, 0.18];                 // 꽂힌 가닥 수에 따라 전선에 닿는 전구 빛
  const BLINK = [[0, 0.18], [0.16, 0.42], [0.3, 0.2], [0.46, 0.22], [0.58, 0.55], [0.72, 0.34], [1, 0.62]];   // 켜지기 직전의 깜빡임. css의 eight-flicker와 같은 박자
  const blink = (t) => {
    const i = Math.max(1, BLINK.findIndex(([at]) => at >= t));
    const [[a, from], [b, to]] = [BLINK[i - 1], BLINK[i]];
    return from + (to - from) * (t - a) / (b - a);
  };

  /* 스크립트가 있을 때만 쓰는 그림들: 밝아지는 단계(g2, g3)와, 전선 위에 한 번 더 얹는 갈림목의 앞면. 뜻이 없는 덧칠이라 배경 그림으로 둔다 */
  const layer = (name) => Object.assign(document.createElement('i'), { className: `coat ${name}` });
  const front = Object.assign(document.createElement('div'), { className: 'front' });
  front.setAttribute('aria-hidden', 'true');
  front.append(...['off', 'level g2', 'level g3', 'lit'].map(layer));
  canvas.after(front);
  view.querySelector('.lit').before(layer('level g2'), layer('level g3'));

  const cords = new Cords(canvas);
  const wires = new Wires(cords, document.getElementById('eight-plugs'), view);
  const fairies = new Fairies(air, view);
  let now = { in: 0, hold: 0, out: 0, active: false };
  let ready = false;                 // 전선 그림을 다 받은 뒤
  let pace = 1;                      // 켜지는 순서에 걸리는 시간의 배수
  let run = 0;                       // 켜지고 꺼지는 순서의 번호. 새로 시작하면 앞의 것은 멈춘다

  /* 두 손가락으로 확대해 둔 화면인지 적어 둔다(css의 touch-action) */
  window.visualViewport?.addEventListener('resize', () => el.toggleAttribute('data-zoomed', visualViewport.scale > 1.01));

  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  /* data-on은 다 이은 순간부터 true. 마법의 빛(js/magic/reply.js)이 이것을 보고 터진다 */
  const phase = (name) => {
    const on = name === 'bloom' || name === 'lit';
    el.dataset.phase = name;
    el.dataset.on = String(on);
    el.dataset.told = on ? 'yes' : 'no';     // 문장의 모양은 css/stage.css
  };
  const count = (number) => { el.dataset.count = number; };
  const bright = () => ['current', 'flicker', 'bloom', 'lit'].includes(el.dataset.phase);

  /* 0에서 1까지, 또는 그 반대로 부드럽게 */
  const glide = (from, to, ms, put) => {
    const me = run;
    const start = performance.now();
    return new Promise((done) => {
      const tick = (time) => {
        const t = Math.min(1, (time - start) / ms);
        if (me !== run) { done(); return; }
        put(from + (to - from) * t * t * (3 - 2 * t), t);
        if (t < 1) requestAnimationFrame(tick); else done();
      };
      requestAnimationFrame(tick);
    });
  };

  /* ---------- 켜기와 끄기 ---------- */
  const light = async () => {
    const me = ++run;
    const gone = () => me !== run;
    await wait(260 * pace); if (gone()) return;
    phase('current');
    await glide(0, 1.25, 720 * pace, (value) => { wires.beam = value; });
    if (gone()) return;
    wires.beam = null;
    await wait(420 * pace); if (gone()) return;
    phase('flicker');
    await glide(0, 1, 520 * pace, (_, t) => { wires.lit = blink(t); });
    if (gone()) return;
    phase('bloom');
    glide(wires.lit, 1, 900, (value) => { wires.lit = value; });
    fairies.release(place());
    await wait(1600); if (gone()) return;
    phase('lit');
  };
  const dim = async () => {
    const me = ++run;
    wires.beam = null;
    fairies.dismiss();
    phase('fade');
    const rest = EMBER[wires.count];
    glide(wires.lit, rest, 450, (value) => { wires.lit = value; });
    await wait(560);
    if (me === run) { wires.lit = rest; phase('dark'); }
  };
  /* 정리하기 전에 지나쳐 갈 때: 순서를 건너뛰고 켜진 모습으로 넘어간다 */
  const rush = () => {
    run += 1;
    if (!wires.done) wires.settle();
    wires.beam = null;
    glide(wires.lit, 1, 300, (value) => { wires.lit = value; });
    count(4);
    if (el.dataset.phase !== 'bloom') fairies.release(place());
    phase('lit');
  };
  const reset = () => {
    run += 1;
    pace = 1;
    wires.reset();
    wires.touched = false;
    fairies.clear();
    count(wires.count);
    phase('dark');
  };
  wires.addEventListener('change', ({ detail }) => {
    count(detail.count);
    if (detail.count === 4) light();
    else if (bright()) dim();
    else {
      run += 1;
      glide(wires.lit, EMBER[detail.count], 800, (value) => { wires.lit = value; });
    }
  });

  /* ---------- 스크롤 ---------- */
  const seen = () => ready && now.active && now.in > 0 && now.out < 1;
  Site.stage.add(el, (next) => {
    const before = now;
    now = next;
    if (!ready) return;
    if (!calm) {
      if (next.in <= 0 && before.in > 0) reset();                               // 앞 장면으로 돌아가면 처음 모습으로
      else if (next.out > 0 && el.dataset.phase !== 'lit') rush();
      else if (next.hold > TIDY && !wires.done && !wires.held) wires.finish();
    }
    wires.run(seen());
    fairies.run(seen());
  });

  document.addEventListener('site:pause', ({ detail }) => { if (detail.n === 8) pace = HURRY; });

  /* ---------- 불러오기 ---------- */
  const time = () => (Site.theme.dark ? 'night' : 'day');
  const show = async () => {
    fairies.day = time() === 'day';
    applyPlace(view, cable);
    cords.resize(place(), view.offsetWidth);
    const { name } = place();
    Object.entries({ '.front .off': 'off', '.front .lit': 'on', '.g2': 'g2', '.g3': 'g3' }).forEach(([what, part]) => {
      view.querySelectorAll(what).forEach((coat) => { coat.style.backgroundImage = `url(images/08-wires/${name}-${time()}-${part}.webp)`; });
    });
    await cords.load(name, time());
    wires.redraw();
  };
  const arrange = () => {
    wires.setup(place());
    count(wires.count);
    if (el.dataset.phase === 'lit') fairies.release(place());
    return show();
  };
  const open = async () => {
    try { await arrange(); } catch (error) { console.warn(error); el.classList.remove('play'); delete el.dataset.told; return; }   // 그림을 못 받으면 켜진 그림이 남는다
    ready = true;
    if (calm || now.out > 0) rush();
    wires.run(seen());
    fairies.run(seen());
  };
  el.classList.add('play');
  phase('dark');
  Site.stage.near(el, () => {
    open();
    onLayoutChange(() => arrange().catch((error) => console.warn(error)));
    document.addEventListener('site:theme', () => { show().catch((error) => console.warn(error)); });
    Site.stage.size(() => { cords.resize(place(), view.offsetWidth); if (fairies.alive) fairies.resize(); wires.redraw(); });
    Site.stage.far(el, () => { cords.rest(); fairies.clear(); }, () => {
      cords.resize(place(), view.offsetWidth);
      if (el.dataset.phase === 'lit') fairies.release(place());
      wires.redraw();
    });
    /* 4.2초마다 한 가닥이 제자리 쪽으로 고개를 든다. 아무도 만지지 않은 채 세 번째가 되면 저절로 정리된다 */
    let nods = 0;
    setInterval(() => {
      if (!seen() || now.in < 1 || now.out > 0) { nods = 0; return; }
      if (el.dataset.phase !== 'dark' || document.hidden || wires.held) return;
      nods += 1;
      if (nods > 2 && !wires.touched) wires.finish(); else wires.hint();
    }, 4200);
  });

  /* 요정은 마우스가 다가오면 비킨다 */
  el.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    const area = air.getBoundingClientRect();
    fairies.pointer = { x: event.clientX - area.left, y: event.clientY - area.top };
  });
  el.addEventListener('pointerleave', () => { fairies.pointer = null; });
})();
