/* 되감기가 끝난 첫 화면 → 다섯 역량을 저절로 한 번 훑어 보이고(tour.js) → 스크롤로 한 걸음씩, 또는 손가락이 미는 쪽으로 유리 ㅇ의 그림자가 자라 다섯 역량이 된다 */
(() => {
  'use strict';
  const Theme = { get dark() { return Site.theme.dark; } };   // 낮밤은 사이트의 토글을 따른다
  const { SCENES, ease, fit, room, Shade, Light, Skills, Tour, chime } = Site.nine;

  const $ = id => document.getElementById(`nine-${id}`), stage = $('stage'), bar = $('sun');
  let key, scene, b, top, W, H, last = performance.now(), down = null, said = -1, shown = false, seen = null;
  let gl = false; Skills.init($('skill'), $('say'));

  function layout() {
    W = stage.clientWidth; H = stage.clientHeight; const k = W / H < 1 ? 'p' : 'd'; b = fit(SCENES[k], W, H); top = b.y; scene = room(SCENES[k], b, W, H, Skills.safe); settle();
    Shade.place(scene); if (k !== key) { key = k; if (gl) fetchLight(); } if (gl) Light.resize(b, W, H); still().catch(() => {});
  }
  /* 빛이 준비될 때까지, 그리고 빛을 그릴 수 없는 브라우저에서는 이름 종이와 유리 ㅇ 두 개를 아래 캔버스에 한 번 그려 둔다. 종이가 모자라는 아래쪽은 거울처럼 잇는다 */
  const under = $('still'); let close = false, asked = 0;
  const still = async () => {
    if (!close || shown) return;
    const mine = ++asked, name = key + (Theme.dark ? 'n' : ''), { w, h, rings } = SCENES[key], [paper, glass] = await Promise.all(['paper', 'rings'].map(x => Site.picture(`images/09-skills/${name}-${x}.webp`)));
    if (mine !== asked || shown) return;
    const d = Math.min(devicePixelRatio || 1, 2), pen = under.getContext('2d'), tall = H + scene.pan * b.k, cell = glass.height, end = top + h * b.k;
    under.width = W * d; under.height = tall * d; under.style.height = `${tall}px`;
    pen.setTransform(d, 0, 0, -d, 0, 2 * end * d); pen.drawImage(paper, b.x, top, w * b.k, h * b.k); pen.setTransform(d, 0, 0, d, 0, 0); pen.drawImage(paper, b.x, top, w * b.k, h * b.k);
    rings.forEach((r, i) => pen.drawImage(glass, i * cell, 0, cell, cell, b.x + r[6] * b.k, top + r[7] * b.k, r[8] * b.k, r[8] * b.k));
  };
  /* 받다가 끊기면 조금 뒤에 다시 받는다 */
  const fetchLight = (times = 3) => Light.load(key, Theme.dark).then(() => { fresh(); drill(); }).catch(error => { if (times) setTimeout(fetchLight, 1500, times - 1); else console.warn(error.message); });
  /* 셰이더는 처음 그리는 순간 그래픽 카드가 한 번 더 준비하느라 오래 걸린다. 8번에서 넘어오는 첫 순간에 화면이 멎지 않게, 아직 안 보일 때 스크롤이 쉬는 틈에 한 번 그려 둔다 */
  let drilled = false;
  const drill = () => {
    if (drilled || active || !Light.ready) return;
    if (performance.now() - slid < 300) { setTimeout(drill, 200); return; }
    drilled = true; const e = Shade.step(0), time = performance.now() / 1000; for (const grow of [1, e.grow]) Light.draw(scene, { ...e, grow }, time);
    Light.flush();   // 안 보이는 캔버스는 화면에 나올 때까지 그리기를 미룬다. 지금 그리게 한다
  };
  /* 역량 글은 화면이 다 내려간 자리를 기준으로 놓는다 */
  const settle = () => Skills.place(scene, { ...b, y: top - scene.pan * b.k }, W, H);
  const at = e => [(e.clientX - b.x) / b.k, (e.clientY - top) / b.k];
  let active = false, looping = false, coming = false, covered = false, end = null;   // covered: 10번으로 넘어가는 그림(pull.js)이 화면을 다 덮었다
  function tick(n) {
    if (!active || covered) { looping = false; if (shown && !Light.right) swap(); return; }   // 화면에 없을 때는 쉰다
    const dt = Math.min(.05, (n - last) / 1000); last = n; if (coming) Shade.calm(); const e = end = Shade.step(dt); b.y = top - scene.pan * b.k * ease(.45, 1, e.far);
    if (gl) { if (!shown) Light.settle(); Light.draw(scene, e, n / 1000); if (Light.right && !shown) { shown = true; stage.classList.add('ready'); setTimeout(() => { if (shown) under.width = under.height = 1; }, 700); } } else under.style.transform = `translateY(${b.y - top}px)`;
    Skills.follow(e, scene, b); chime(e, Shade.at, !coming && !Site.stage.going && !Site.pull?.going); if (coming) meet(false); else if (e.grow > .5) meet(!touring());
    if (Shade.held) tour.stop(); else if (touring() && turn === 1 && (tour.at || e.grow > .9)) tour.step(dt);
    if (!tour.at && Shade.at && Shade.at !== turn && !Shade.held && !coming && Shade.idle > .5 && Site.pause.steps(scene9)) { turn = Shade.at; dots(); Site.pause.sit(scene9, turn - 1); }   // 손가락이나 키보드로 고른 역량에 스크롤을 맞춘다
    if (Shade.at !== said) { said = Shade.at; bar.value = said; bar.setAttribute('aria-valuetext', said ? Skills.name(said) : '의령'); }
    const r = scene.shadow.r * 2.3 * b.k; Object.assign(bar.style, { left: `${b.x + e.x * b.k}px`, top: `${b.y + e.y * b.k}px`, width: `${r}px`, height: `${r}px` });
    requestAnimationFrame(tick);
  }
  /* 쉬는 동안 낮밤이 바뀌었으면 화면에 나오기 전에 그 모습으로 다시 그려 둔다. 서서히 바뀌는 것은 보고 있을 때만 */
  const fresh = () => { if (gl && !looping && Light.settle() && shown && end) Light.draw(scene, end, performance.now() / 1000); };
  /* 낮밤이 바뀌었는데 쉬는 동안(바뀌자마자 쉬러 갈 때도) 새 그림을 아직 받는 중이면, 다 받을 때까지 아래 캔버스의 그림을 보인다 */
  const swap = () => { if (!looping && shown && !Light.right) { shown = false; stage.classList.remove('ready'); } still().catch(() => {}); };
  const wake = () => { if (active && !covered && !looping) { fresh(); looping = true; last = performance.now(); requestAnimationFrame(tick); } };
  /* 10번으로 넘어가는 이음(pull.js)이 쓰는 것: 지금 종이의 자리, 지금 모습을 그린 캔버스(빛이 없으면 null), 덮인 동안 쉬기 */
  Object.assign(Site.nine, { seat: () => [b.x, b.y, b.w, b.h], shoot: () => { if (!shown || !end) return null; fresh(); Light.draw(scene, end, performance.now() / 1000); return $('paper'); }, rest: on => { covered = on; wake(); },
    /* 그림자로 비친 "Ryeong's Skills"가 화면에서 차지하는 상자. 미끄러지는 중이면 설 자리까지 함께 넣는다. 캔버스에 그린 글자라 다른 코드가 잴 수 없다(js/core/onward.js가 비켜 앉는다) */
    label: () => {
      if (!shown || !Light.word) return null;
      const high = stage.getBoundingClientRect().top, seat = ([l, t, r, o], y) => [b.x + l * b.k, high + y + t * b.k, b.x + r * b.k, high + y + o * b.k];
      const is = seat(Light.word, b.y), to = Shade.goal ? seat(Light.lay(scene, ...Shade.goal), top - scene.pan * b.k) : is, [left, y, right, bottom] = is.map((v, i) => (i < 2 ? Math.min : Math.max)(v, to[i]));
      return { left, top: y, right, bottom, width: right - left, height: bottom - y };
    } });
  /* 역량은 스크롤이 넘긴다. 마우스는 그림자 끝을 제 쪽으로 살짝 기울이기만 한다. 걸음이 없을 때(움직임 줄이기)는 마우스가 가는 쪽 역량이 된다 */
  const hover = e => { if (Site.pause.steps(scene9)) Shade.tilt((e.clientX / innerWidth - .5) * 2); else Shade.aim(...at(e)); };
  stage.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { if (seen && (seen[0] !== e.clientX || seen[1] !== e.clientY)) hover(e); seen = [e.clientX, e.clientY]; return; }   // 화면이 열릴 때 저절로 오는 신호는 움직임이 아니다
    if (!down || down.id !== e.pointerId) return; if (!Shade.held && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) Shade.take();
    if (Shade.held) { Shade.pull((e.clientX - down.x) / b.k, (e.clientY - down.y) / b.k); down.x = e.clientX; down.y = e.clientY; }
  });
  stage.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || down || e.target.closest('button')) return; down = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { stage.setPointerCapture(e.pointerId); } catch (err) { /* 이미 뗀 손 */ } });
  for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, e => { if (down && down.id === e.pointerId) { down = null; Shade.drop(); } });
  stage.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && Shade.at) { Shade.tilt(0); if (!tour.at) Shade.go(turn || Shade.at); } });
  /* 그림자를 움직여 보다가 누르면 10번으로 넘어간다. 끌거나 쓸어 넘긴 것, 미끄러지던 화면을 세운 것은 누르기로 치지 않는다.
     아직 역량이 하나도 맺히지 않았으면(met) 먼저 첫 역량을 보여 준다. 저절로 훑는 동안 누르면 보고 있던 역량에서 멈추기만 한다 */
  const SLOP = 10, LONG = 600; let tap = null, met = false, slid = 0;
  const leave = () => { if (Site.pull) Site.pull.go(); else Site.stage.go(document.getElementById('scene-10')); };
  const meet = on => { if (on !== met) { met = on; stage.classList.toggle('met', on); } };   // 이때부터 마우스가 손 모양이 된다
  addEventListener('scroll', () => { slid = performance.now(); }, { passive: true });
  stage.addEventListener('pointerdown', e => { const glide = e.pointerType !== 'mouse' && performance.now() - slid < 120; tap = e.isPrimary && !glide && !e.target.closest('button') ? { x: e.clientX, y: e.clientY, time: e.timeStamp, toured: touring() } : null; });
  stage.addEventListener('pointermove', e => { if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > SLOP) tap = null; });
  stage.addEventListener('click', e => { const ok = tap && e.timeStamp - tap.time < LONG, toured = tap?.toured; tap = null; if (!ok || coming) return; if (toured) tour.stop(true); else if (met) leave(); else Shade.go(1); });
  bar.addEventListener('keydown', e => { if (e.key === 'Enter') leave(); });
  bar.addEventListener('input', () => { tour.stop(); Shade.go(Math.max(1, +bar.value)); });
  document.addEventListener('site:theme', () => {
    if (gl) fetchLight();
    swap();
  });
  let wait; Site.stage.size(() => { clearTimeout(wait); wait = setTimeout(layout, 100); });
  document.fonts.ready.then(settle); document.fonts.addEventListener('loadingdone', settle);
  layout();
  /* 가까이 왔을 때 셰이더와 그림을 준비한다 */
  Site.stage.near(stage, async () => { close = true; still().catch(() => {}); gl = await Light.init($('paper')); if (gl) { Light.resize(b, W, H); fetchLight(); } });
  /* 메모리가 모자라면 브라우저가 그래픽을 거두어 간다. 돌아와 다시 그릴 수 있을 때까지(light.js) 검은 화면 대신 아래 캔버스의 그림을 보인다 */
  $('paper').addEventListener('webglcontextlost', () => { if (!shown) return; shown = false; stage.classList.remove('ready'); still().catch(() => {}); });
  /* 멀어지면 화면만 한 캔버스를 비워 메모리를 돌려준다 */
  Site.stage.far(stage, () => { if (gl) { shown = false; stage.classList.remove('ready'); $('paper').width = $('paper').height = 1; } }, () => { if (gl) Light.resize(b, W, H); });

  /* 스크롤이 해를 기울인다: 한 번 밀 때마다 다음 역량으로 간다. 손가락으로 그림자를 끌면 그쪽을 먼저 따른다 */
  const scene9 = document.getElementById('skills'); let turn = 0;
  /* 다섯 가운데 몇 번째인지 보여 주는 점. 10번 돋보기 테의 점과 같은 뜻이다. 누르면 그 역량으로 간다 */
  const rail = Object.assign(document.createElement('div'), { className: 'nine-dots' }); rail.setAttribute('aria-hidden', 'true');
  rail.append(...Array.from({ length: 5 }, (_, i) => { const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.addEventListener('click', () => { tour.stop(); Shade.go(i + 1); turn = i + 1; dots(); Site.pause.sit(scene9, i); }); return b; }));
  stage.append(rail);
  const dots = () => { rail.hidden = !Site.pause.steps(scene9); [...rail.children].forEach((b, i) => b.classList.toggle('lit', i + 1 === (tour.at || turn))); };
  /* 저절로 훑기. 보이는 것만 바뀌고 스크롤은 첫 걸음에 있다. 멈추면 스크롤을 보고 있던 역량에 맞춘다 */
  const tour = Tour({ show: n => { Shade.go(n); dots(); }, rest: n => { turn = n; dots(); Site.pause.sit(scene9, n - 1); } });
  const touring = () => tour.armed && turn <= 1 && !Site.stage.going && Boolean(Site.pause.steps(scene9)) && (shown || !gl);
  Site.stage.add(scene9, now => {
    active = now.active; coming = now.in < 1; if (coming || Site.stage.going) tour.arm();   // 위에서 들어오거나 메뉴로 온 때마다
    document.documentElement.classList.toggle('skills-on', active && now.hold >= .05 && now.out < .4);   // 역량 글이 나와 있는 동안
    wake();
    /* 걸음마다 멈춘다(js/core/pause.js). 넘어가기 시작하면 바로 다음 역량으로 바뀐다. 스크롤이 걸음 자리에 딱 서 있으면 화면이 늦게 따라오는 중이어도 그 걸음이다 */
    const ys = Site.pause.steps(scene9); if (rail.hidden === Boolean(ys)) dots();
    if (ys) {
      const goal = Site.pause.goal, y = goal !== null && goal > ys[0] - 2 && goal < ys.at(-1) + 2 ? goal : ys.find(v => Math.abs(v - scrollY) < 2) ?? Site.stage.shown, i = ys.reduce((best, v, n) => (Math.abs(v - y) < Math.abs(ys[best] - y) ? n : best), 0), next = now.hold < .02 ? 0 : i + 1;
      if (next === turn) return;
      if (next === 1 && Site.stage.home === scene9) tour.arm();   // 느린 기기에서는 메뉴로 온 스크롤이 이 장면을 그리기도 전에 끝나 있다
      if (next > 1 && !Site.stage.going) tour.stop();
      turn = next; dots(); if (Shade.held || Site.pull?.going) return; if (turn) Shade.go(turn); else Shade.home();
      return;
    }
    const at = Math.min(1, now.hold / (Site.pull?.share ?? 1)), next = at < .05 ? 0 : Math.min(5, 1 + Math.floor((at - .05) / .19)); if (next === turn) return;
    turn = next; if (Shade.held || Site.pull?.going) return; if (turn) Shade.go(turn); else Shade.home();
  });
  /* 8번에서 빠져나오는 자리: 보라 유리 ㅇ의 구멍 */
  Site.stage.setRing(scene9, 'enter', () => { const r = SCENES[key].rings[0]; return { x: b.x + r[3] * b.k, y: top + r[4] * b.k, rx: r[5] * b.k, ry: r[5] * b.k, tilt: 0 }; });
  /* 되감기 그림(js/core/film.js)의 끝은 이 종이와 똑같은 그림이다. 가로는 47장, 세로는 43장부터 종이만 보여서 그때 자리를 맞춘다. 세로로 선 태블릿의 그림(tab)은 옆이 더 넓다 */
  Site.film.place(scene9, (side, kind) => {
    if ((kind === 'wide') !== (key === 'd')) return null;
    const w = kind === 'tab' ? b.h * 3 / 4 : b.w;
    return { x: b.x + (b.w - w) / 2, y: top, w, h: b.h, since: kind === 'wide' ? 46 : 42 };
  });
})();
