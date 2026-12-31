/* 8번 전선 정리. 전선 하나를 누르면 스스로 날아가 꽂히고 나머지도 차례로 꽂힌다 → 빛이 전선을 타고 → 깜빡이며 켜지는 전구 → 켜지는 순간 나오는 문장(data-told), 환해지는 구름과 심볼 → 요정.
   만지지 않아도 스크롤하거나 잠시 머물면 전선이 저절로 가지런해지고 불이 켜진다. 상태는 #scene-8의 data-phase(dark, current, flicker, bloom, lit, fade)와 data-count에 적고, 모양은 css가 정한다 */
(() => {
  'use strict';
  const el = document.getElementById('scene-8');
  const view = el?.querySelector('.view');
  const canvas = document.getElementById('eight-cords');
  if (!canvas) return;
  const { place, applyPlace, onLayoutChange, Cords, Wires, Demo, Fairies } = Site.eight;
  const cable = document.getElementById('eight-cable');
  const air = document.getElementById('eight-fairies');
  const calm = Site.isCalm();
  const thumb = matchMedia('(pointer: coarse)');
  const tidy = () => (thumb.matches ? 0.17 : 0.45);        // 머무는 길이의 어디부터 저절로 정리하나. 휴대폰은 한 번 쓸면 바로 움직이게 2~4번과 같은 거리(화면의 3분의 1)로
  const HURRY = 0.45;                // 스크롤이 문장을 기다리며 멈춰 있거나 저절로 꽂힐 때는 이만큼으로 줄여 켠다
  const EMBER = [0, 0, 0.06, 0.18, 0.18];                 // 꽂힌 가닥 수에 따라 전선에 닿는 전구 빛
  const ENOUGH = 2;                 // 넷 가운데 이만큼 꽂혀 있으면 나머지는 저절로 꽂힌다. 하나는 처음부터 꽂혀 있으니 방문자가 하나를 누른 때다
  const BREATH = 380;                // 방문자가 꽂은 소리와 빛을 본 뒤 나머지가 움직이기까지(1000분의 1초)
  const BLINK = [[0, 0.18], [0.16, 0.42], [0.3, 0.2], [0.46, 0.22], [0.58, 0.55], [0.72, 0.34], [1, 0.62]];   // 켜지기 직전의 깜빡임. css의 eight-flicker와 같은 박자
  const blink = (t) => {
    const i = Math.max(1, BLINK.findIndex(([at]) => at >= t));
    const [[a, from], [b, to]] = [BLINK[i - 1], BLINK[i]];
    return from + (to - from) * (t - a) / (b - a);
  };

  /* 스크립트가 있을 때만 쓰는 그림들: 밝아지는 단계(g2, g3). 뜻이 없는 덧칠이라 배경 그림으로 둔다 */
  const layer = (name) => Object.assign(document.createElement('i'), { className: `coat ${name}` });
  view.querySelector('.lit').before(layer('level g2'), layer('level g3'));

  const cords = new Cords(canvas);
  const wires = new Wires(cords, document.getElementById('eight-plugs'), view);
  const fairies = new Fairies(air, view);
  let now = { in: 0, hold: 0, out: 0, active: false };
  let ready = false;                 // 전선 그림을 다 받은 뒤
  let pace = 1;                      // 켜지는 순서에 걸리는 시간의 배수
  let stay = false;                  // 창의 크기를 바꾸거나 다른 창에 다녀왔으면 true. 그 뒤로는 시간이 지나도 저절로 꽂지 않고, 두고 간 그대로 둔다
  let came = false;                  // 이 장면에 들어와 있나. 앞 장면으로 되돌아가면 처음 모습으로 푼다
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
    pace = 1;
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
    stay = false;
    fairies.clear();
    count(wires.count);
    phase('dark');
  };
  /* 방문자가 꽂아 ENOUGH개가 되면 나머지는 저절로 꽂힌다. 켜진 불에서 뽑아 그만큼 남은 때는 아니다. 다음 전선을 이미 쥐고 있으면 놓을 때까지 기다린다 */
  let soon = 0;
  const rest = () => {
    if (wires.count < ENOUGH || wires.done || !here()) return;
    if (wires.held) soon = setTimeout(rest, 300); else wires.finish();
  };
  wires.addEventListener('change', ({ detail }) => {
    count(detail.count);
    clearTimeout(soon);
    if (detail.count >= ENOUGH && detail.count < 4 && detail.plugged) soon = setTimeout(rest, BREATH);
    if (detail.count === 4) light();
    else if (bright()) dim();
    else {
      run += 1;
      glide(wires.lit, EMBER[detail.count], 800, (value) => { wires.lit = value; });
    }
  });

  /* ---------- 스크롤 ---------- */
  const seen = () => ready && now.active && now.in > 0 && now.out < 1;
  const here = () => ready && now.in === 1 && now.out === 0;
  /* 빛이 전선을 끌어 보인다. 몇 개만 꽂고 멈춘 사람에게도 나머지를 마저 꽂아 준다. 창을 떠나 있거나 자리를 떠났다 돌아왔으면 보여 주기만 하고 저절로 꽂지는 않는다 */
  if (!calm) {
    wires.demo = new Demo(wires, canvas, {
      free: () => here() && el.dataset.phase === 'dark' && !wires.done,
      alone: () => !stay && document.hasFocus(),
      real: () => { pace = HURRY; }
    });
  }
  /* 지금 자리에 맞는 모습으로. 창 크기가 바뀌는 동안에는 장면의 길이와 자리가 잠깐 어긋나므로 하지 않는다 */
  const follow = (down) => {
    if (!ready || calm || Site.stage.sizing) return;
    if (now.in > 0) came = true;
    else if (came) { came = false; reset(); }                                 // 앞 장면으로 돌아가면 처음 모습으로
    if (now.out > 0 && el.dataset.phase !== 'lit') rush();
    else if (down && now.hold > tidy() && !wires.done && !wires.held) wires.finish();   // 손으로 아래로 내렸을 때만
  };
  Site.stage.add(el, (next) => {
    const down = next.hold > now.hold;
    now = next;
    if (!here()) wires.demo?.hide();
    follow(down);
    wires.run(seen());
    fairies.run(seen());
  });
  /* 창의 크기가 바뀌거나 다른 창에 다녀왔을 때 */
  let sized = 0;
  const keep = () => { wires.demo?.again(); if (seen()) stay = true; };
  const resized = () => {
    keep();
    clearTimeout(sized);
    sized = setTimeout(() => follow(false), 1000);
  };
  window.addEventListener('blur', keep);
  document.addEventListener('visibilitychange', keep);

  el.addEventListener('keydown', () => { if (!wires.done) wires.demo?.touched(); });      // 키보드로 꽂는 동안에도 저절로 꽂지 않는다
  document.addEventListener('site:pause', ({ detail }) => { if (detail.n === 8) pace = HURRY; });
  /* 첫 화면으로 돌아갔다(js/core/restart.js). 창 크기가 바뀌는 사이에 떠났어도 여기서 풀린다 */
  document.addEventListener('site:restart', () => {
    if (!ready || calm) return;
    came = false;
    wires.demo.hide();
    reset();
  });

  /* ---------- 불러오기 ---------- */
  const time = () => (Site.theme.dark ? 'night' : 'day');
  const show = async () => {
    fairies.day = time() === 'day';
    applyPlace(view, cable);
    const { name } = place();
    if (cords.name !== name) { cords.name = name; cords.tape = null; }       // 다른 벌의 전선 그림으로는 그리지 않는다
    cords.resize(place(), view.offsetWidth);
    wires.paint();
    ['g2', 'g3'].forEach((part) => { view.querySelector(`.${part}`).style.backgroundImage = `url(images/08-wires/${name}-${time()}-${part}.webp)`; });
    await cords.load(name, time());
    wires.paint();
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
    Site.stage.size(() => { cords.resize(place(), view.offsetWidth); if (fairies.alive) fairies.resize(); wires.paint(); resized(); });
    Site.stage.far(el, () => { cords.rest(); fairies.clear(); }, () => {
      cords.resize(place(), view.offsetWidth);
      if (el.dataset.phase === 'lit') fairies.release(place());
      wires.redraw();
    });
  });

  /* 플러그를 겨누지 않아도 된다. 불을 켜기 전에는 전선이든 그 둘레든 장면을 누르면 가장 가까운 전선이 꽂힌다. 화면을 쓸어 넘긴 것은 click이 아니라 여기 오지 않는다 */
  const open8 = () => here() && !calm && !wires.done && el.dataset.told !== 'yes';
  /* 사파리는 플러그 바로 옆을 손가락으로 누르면 click만 플러그에 보낸다. 플러그에 직접 댄 것은 wires.js가 맡으니, 대지 않은 플러그에 온 click은 그 둘레를 누른 것으로 친다 */
  let onPlug = false;
  el.addEventListener('pointerdown', ({ target }) => { onPlug = Boolean(target.closest('.plug')); }, { capture: true, passive: true });
  el.addEventListener('click', (event) => {
    const own = event.target.closest('a, button, input');
    if (!open8() || (own && !(own.matches('.plug') && event.detail && !onPlug))) return;
    wires.demo?.touched();
    wires.press(wires.point(event));
  });

  /* 요정은 마우스가 다가오면 비킨다 */
  el.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    if (ready && !wires.held) wires.look(open8() ? wires.point(event) : null);
    const area = air.getBoundingClientRect();
    fairies.pointer = { x: event.clientX - area.left, y: event.clientY - area.top };
  });
  el.addEventListener('pointerleave', () => { fairies.pointer = null; if (ready) wires.look(null); });
})();
