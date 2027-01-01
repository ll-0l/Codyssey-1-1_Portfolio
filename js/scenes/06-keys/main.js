/* 순서: 빈칸 → 글자를 누름 → 휴대폰 앞으로 떨어짐 → ㅇ이면 굴러가 스위치가 됨 → 그린 화면이 살아나고 그 순간 문장이 나옴(data-told).
   켜진 뒤에도 키는 모두 눌린다. ㅁ과 ㅅ을 누르면 화면이 꺼지며 다시 쌓이고, ㅇ을 누르면 바닥이 열려 우수수 떨어지며 켜진다. 몇 번이고 되풀이된다 */
(() => {
  'use strict';
  const { LETTERS, calm, View, SIZE, R, CARDS, HOLE, ease, pose, PACE, G, ROLL, FALL, Ball, Lump, Pile, Screen, Click, Keys, Demo } = Site.six;

  const $ = id => document.getElementById(`six-${id}`), code = $('code'), sheen = $('sheen'), flip = $('flip'), stage = $('stage'), plate = $('plate');
  let items = [], live = 0, solved = false, mouse = null, hole = 0, open = 0, last = performance.now(), t = 0, tx = 0, ty = 0, ox = 9, oy = 9, px = 0, py = 0, near = -1;
  code.innerHTML = "<span><i>import</i> <q>{</q> phone <q>}</q> <i>from</i> <s>'./phone.js'</s><q>;</q></span><span></span><span><i>const</i> screen <i>=</i> phone.screen<q>;</q></span><span class=\"q\"><i>const</i> letter <i>=</i> <s>'</s><b id=\"six-slot\"></b><s>'</s><q>;</q></span><span>screen.<u>append</u><q>(</q>letter<q>);</q></span><span class=\"run\"><em>screen.<u>play</u><q>();</q></em></span>";
  /* 터미널의 마지막 줄 */
  const say = (mark, text, kind = '') => { $('log').innerHTML = `<i>$</i> run screen.js\n<b class="${kind}">${mark}</b> ${text}`; };
  const slot = $('slot'), run = code.querySelector('.run em'), verb = run.querySelector('u');
  const ball = () => items.find(i => i.ch === 'ㅇ'), pile = () => items.filter(i => i.mode === 'pile');
  let word = '', cool;

  /* 누른 글자가 코드에 한 자씩 쳐진다. 새 글자는 크게 찍히고, 그동안 다른 줄은 물러난다 */
  function write(ch) {
    word += ch; const s = document.createElement('span'); s.textContent = ch; s.dataset.ch = ch; s.className = 'new'; slot.append(s); while (slot.children.length > ($('stage').classList.contains('slim') ? 3 : 4)) slot.firstChild.remove();
    code.classList.add('typed', 'hot'); code.dataset.ch = ch; clearTimeout(cool); cool = setTimeout(() => code.classList.remove('hot'), 900);
  }
  function type(ch) {
    Demo.stop(); if (!LETTERS.includes(ch)) return; const b = ball(); peek('');
    if (b && ch === 'ㅇ') return toggle();
    if (b && !off()) { if (b.mode !== 'knob') return; toggle(); }   /* ㅇ이 굴러가는 동안은 기다리고, 켜져 있으면 끄고 떨어뜨린다 */
    if (b) wrong();
    write(ch); let top = View.name() === 'p' ? -24 : -40;
    /* 빨리 누르거나 위까지 쌓였으면 앞 글자와 겹치지 않게 그 위에서 떨어뜨린다 */
    if (ch !== 'ㅇ') for (const i of pile().filter(i => i.x > 2 && i.x < 64).sort((a, b) => b.y - a.y)) if (Math.abs(i.y - top) < 21) top = i.y - 21;
    items.push(ch === 'ㅇ' ? new Ball(top) : new Lump(ch, top));
    if (ch === 'ㅇ') return enter();
    say('✗', `TypeError: '${word.length > 6 ? '…' + word.slice(-6) : word}' is not rollable`); setTimeout(() => { run.classList.remove('shake'); void run.offsetWidth; run.classList.add('shake'); }, 380);
  }
  /* 꺼 둔 채 다른 글자를 치면 ㅇ이 지워지고 다시 틀린 코드가 된다 */
  function wrong() { quiet(); if (word === 'ㅇ') { word = ''; slot.replaceChildren(); } code.classList.remove('ok', 'sent'); verb.textContent = 'play'; mark(false); }
  function mark(ok) { $('mac').classList.toggle('win-ok', ok); $('bugs').classList.toggle('ok', ok); $('mark').classList.toggle('ok', ok); $('bugs').textContent = ok ? '0' : '1'; }
  /* ㅇ은 엔터처럼 코드를 실행한다: 줄 끝에 엔터 표시, 터미널에 결과가 한 줄씩, 끝에 SUCCESS */
  let timers = []; const later = (f, ms) => timers.push(setTimeout(f, calm.matches ? 0 : ms)), quiet = () => { timers.forEach(clearTimeout); timers = []; };
  function enter() {
    quiet(); [...slot.children].slice(0, -1).reverse().forEach((s, i) => later(() => s.remove(), 160 + i * 40)); word = 'ㅇ';
    later(() => { code.classList.add('sent'); verb.textContent = 'play'; drop(); }, 130);
    later(() => { $('log').innerHTML = '<i>$</i> run screen.js'; $('term').classList.add('win-run'); }, 170);
    later(() => { $('log').innerHTML = "<i>$</i> run screen.js\n<b class=\"ok\">✓</b> 'ㅇ' is rollable"; }, 330);
    later(() => { code.classList.add('ok'); mark(true); result(true); }, 520);
  }
  /* 바닥이 열리고, 그때 쌓여 있던 글자만 떨어진다. 그 뒤에 새로 친 글자는 닫힌 바닥에 쌓인다 */
  function drop() { const P = pile(); if (!P.length) return; open = performance.now(); P.forEach(p => { p.fall = true; p.mu = .03; p.vy -= Math.random() * 26; p.w += (Math.random() - .5) * 5; }); }
  function result(on) { $('log').innerHTML = `<b class="ok">✓</b> 'ㅇ' is rollable\n<strong class="${on ? '' : 'hold'}">${on ? 'SUCCESS' : 'PAUSED'}</strong> screen.${on ? 'play' : 'pause'}()`; }
  function peek(ch) { slot.dataset.peek = ball() ? '' : ch; }
  /* 켜진 뒤에는 휴대폰의 스위치로 끄고 켠다. 켤 때 글자가 쌓여 있으면 ㅇ을 다시 친 것과 같다 */
  const off = () => { const b = ball(); return !!b && b.mode === 'knob' && !b.goal; };
  function toggle() {
    const b = ball(); if (!b || b.mode !== 'knob') return; const on = !b.goal; b.goal = on ? 1 : 0;
    flip.setAttribute('aria-checked', String(on)); View.lamp(on); if (on && word !== 'ㅇ') { write('ㅇ'); return enter(); }
    quiet(); while (slot.children.length > 1) slot.firstChild.remove();
    code.classList.add('ok', 'sent'); mark(true); verb.textContent = on ? 'play' : 'pause'; if (on) drop(); result(on);
  }
  const scene = document.getElementById('scene-6'), words = on => { scene.dataset.told = on ? 'yes' : 'no'; };   /* 문장의 모양은 css/stage.css */
  function finish() { const b = ball(); items = [b]; b.step(1, live); live = 1.2; hole = open = 0; }
  /* 이 장면을 건너뛰어 내려갔다가(작업 바로보기, 메뉴) 아래에서 처음 들어올 때. 이음 그림이 완성된 모습이라, ㅇ이 이미 굴러 스위치에 앉아 있게 한다 */
  function skip() { if (!ball()) type('ㅇ'); const b = ball(); for (let i = 0; i < 900 && b.mode !== 'knob'; i++) b.step(.01, 0); b.knock = 0; if (!solved) solve(); finish(); }
  let sway = 0;
  function layout() { sway = Math.min(5, innerWidth * .004); const v = View.layout(); Keys.place(v); View.solved(solved); Screen.size(); }
  function solve() {
    solved = true; words(true); View.solved(true); flip.hidden = false;
    try { navigator.vibrate && navigator.vibrate([10, 40, 16]); } catch (e) { /* 진동이 없는 기기 */ }
  }
  function reset() {
    items = []; live = 0; solved = false; words(false); hole = open = 0; quiet(); $('term').classList.remove('win-run'); word = ''; slot.replaceChildren(); code.classList.remove('ok', 'typed', 'hot', 'sent'); verb.textContent = 'play'; mark(false); say('⚠', 'screen.js:4  letter is empty');
    flip.setAttribute('aria-checked', 'true'); flip.hidden = true; View.lamp(true); View.solved(false);
  }

  /* 휴대폰 화면의 바닥과 벽, 선으로 그린 카드 두 장. 화면 위쪽은 열려 있고 벽 끝이 바깥으로 비탈져, 넘치면 걸리지 않고 밖으로 떨어진다 */
  let box, boxH; const SOLID = { r: R, im: 0, ii: 0, w: 0, mu: .1 };
  function walls(H) {
    if (boxH !== H) { boxH = H; box = [Pile.rect(50, H + 9, 160, 20, 0), Pile.solid([[-19, 24], [1, 8], [1, H + 6], [-19, H + 6]], { mu: .02 }), Pile.solid([[99, 8], [119, 24], [119, H + 6], [99, H + 6]], { mu: .02 }), Pile.solid([[-4, H - 10], [11, H + 2], [-4, H + 2]]), Pile.solid([[104, H - 10], [104, H + 2], [89, H + 2]])].concat(CARDS.map((c, i) => Pile.rect(c.x, c.y, c.w, c.h, c.a, { mu: .02, card: i }))); }
    if (live > .1) return box.slice(0, 5).concat(CARDS.map((c, i) => { const p = pose(i, live); return Pile.rect(p.x, p.y, p.w, p.h, p.a, { mu: .02, card: i }); }));   /* 끄자마자 떨어뜨리면 아직 펼쳐져 있는 카드 위에 떨어진다 */
    return box;
  }
  /* 바닥이 가운데부터 갈라져 열린다. 비탈에 걸린 글자까지 떨어지게 잠시 뒤에는 카드도 비켜 준다 */
  function drain(H, ms) { const r = HOLE.rx * ease(hole), w = walls(H); return [w[1], w[2], Pile.rect(-r, H + 9, 100, 20, 0, { mu: .02 }), Pile.rect(100 + r, H + 9, 100, 20, 0, { mu: .02 })].concat(ms < 620 ? w.slice(5) : ms < 900 ? w.slice(5, 6) : []); }
  const thud = (o, v) => { o.knock = Math.max(o.knock || 0, v); CARDS.forEach(c => { if (Math.abs(o.x - c.x) < c.w / 2 && Math.abs(o.y - c.y + c.h) < 14) c.hit = Math.max(c.hit || 0, Math.min(1, v / 220)); }); };

  let active = false, looping = false, here = false;   /* here: 장면이 다 들어와 멈춰 있다 */
  function tick(now) {
    if (!active) { looping = false; return; }   /* 화면에 없을 때는 쉰다 */
    const dt = Math.max(.001, Math.min(.1, (now - last) / 1000)), go = dt * PACE, part = Math.ceil(go / .034) || 1; last = now;   /* 화면이 멈칫하면 now가 last보다 앞설 수 있다. 음수가 되면 ㅇ이 뒤집혀 크게 그려진다. 느린 기기에서는 여러 번 나눠 계산해, 떨어지는 빠르기가 늘 같다 */
    const H = Screen.height(), b = ball();
    for (let n = 0; n < part * 6; n++) {
      const x0 = b && b.x; if (b) b.step(dt * ROLL / part / 6 * (b.mode === 'roll' ? FALL : 1), live);
      const P = pile(), d = go / part / 6; if (!P.length) continue; const old = P.filter(p => p.fall), fresh = P.filter(p => !p.fall), ms = (now - open) * 1.3;
      /* 구르는 ㅇ은 쌓인 글자를 밀고, 스위치에 앉은 ㅇ에는 글자가 기대어 쌓인다 */
      const wheel = b && b.mode === 'roll' ? Object.assign(b, SOLID) : b && b.mode === 'knob' ? { ...SOLID, x: b.x, y: b.y, vx: (b.x - x0) / d, vy: 0 } : null;
      if (old.length) Pile.step(old, drain(H, ms), b && b.mode === 'knob' && ms > 420 ? null : wheel, d, thud); if (fresh.length) Pile.step(fresh, walls(H), wheel, d, thud);
    }
    items.forEach(i => { i.life = (i.life || 0) + dt; if (i !== b) for (let n = 0; n < part; n++) i.step(go / part, H); if (i.mode === 'pile' && i.fall && i.y > H + SIZE) i.out = true; else if (i.mode === 'pile' && (i.x < -4 || i.x > 104 || i.y > H + SIZE)) i.spill(Screen.lean()); if (i.knock) { if (now - (i.rang || 0) > 90) { Click.knock(i.knock, i.fall); i.rang = now; } i.knock = 0; } });
    items = items.filter(i => !i.out);
    if (b && b.y > 152 && !solved) solve();
    const falling = pile().some(p => p.fall); if (open && !falling && now - open > 320) open = 0;   /* 다 떨어지면 구멍이 닫힌다 */
    Click.ball(b, dt);
    hole = Math.max(0, Math.min(1, hole + (open ? 1 : -1) * dt / (open ? .20 : .26)));
    const goal = solved && b && b.goal && !(falling && now - open < 800) ? 1.2 : 0;   /* 쌓인 것이 다 떨어진 다음에 화면이 살아난다 */
    live += Math.sign(goal - live) * Math.min(Math.abs(goal - live), dt / (calm.matches ? .01 : .75)); t += dt * (calm.matches ? 0 : Math.min(1, live)); Click.screen(live / 1.2);
    tx += (px - tx) * Math.min(1, dt * 6); ty += (py - ty) * Math.min(1, dt * 6);
    if (Math.abs(tx - ox) + Math.abs(ty - oy) > .0008) { ox = tx; oy = ty;   /* 커서가 멈추면 그림도 다시 움직이지 않는다 */
    plate.style.transform = calm.matches ? '' : `translate3d(${-tx * sway}px,${-ty * sway * .6}px,0) scale(${View.SWELL})`;
    if (!calm.matches) sheen.style.transform = `translate3d(${tx * 2.4}%,${ty * 1.8}%,0)`; }   /* 보는 쪽을 따라 유리의 비침이 미끄러진다 */
    Screen.draw({ hole: ease(hole), live, on: b ? b.on : 0, t: calm.matches ? .6 : t, items, near, dt });
    Keys.idle(now, off() && items.length === 1 && !calm.matches);
    if (!calm.matches) Demo.step(dt, here && !b); Keys.grab(here && !b);
    rest = here && !b && items.length === had ? rest + dt : 0; had = items.length; if (stalled() && !Demo.busy && !helped) calm.matches ? help() : Demo.give(() => { helped = true; type('ㅇ'); });   /* 시범 도중에 눌리면 시범이 완성한 것처럼 보인다 */
    requestAnimationFrame(tick);
  }
  /* 커서나 손가락이 지나가면 쌓인 글자가 밀려 굴러다닌다 */
  function stir(x, y, at) {
    const o = mouse; mouse = { x, y, at }; if (!o || at - o.at > 120 || at <= o.at) return; const d = (at - o.at) / 1000 * PACE, vx = Math.max(-260, Math.min(260, (x - o.x) / d)), vy = Math.max(-260, Math.min(260, (y - o.y) / d));
    pile().forEach(p => { const l = Math.hypot(p.x - x, p.y - y); if (l < 17) { const k = (1 - l / 17) * .55; p.vx += (vx - p.vx) * k; p.vy += (vy - p.vy) * k; p.w += ((p.x - x) * vy - (p.y - y) * vx) * .0035 * k; } });
  }
  stage.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return stir(...View.toPhone(e.clientX, e.clientY), e.timeStamp); px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1;
    /* 커서가 카드 위를 지나면 선으로 그린 카드는 출렁이고, 살아난 카드는 앞으로 솟는다 */
    const [x, y] = View.toPhone(e.clientX, e.clientY); stir(x, y, e.timeStamp); const hit = x > 0 && x < 100 ? CARDS.findIndex((_, i) => { const p = pose(i, live); return Math.abs(x - p.x) < p.w / 2 + 3 && Math.abs(y - p.y) < p.h / 2 + 4; }) : -1;
    if (hit !== near && hit >= 0 && !live) CARDS[hit].hit = .7; near = hit;
  });
  /* 마법의 빛이 지나가면 쌓인 글자가 살짝 떠오른다 */
  document.addEventListener('site:light', ({ detail }) => {
    if (detail.scene !== 6 || !ready) return; const [x, y] = View.toPhone(detail.x, detail.y);
    pile().forEach(p => { const k = 1 - Math.hypot(p.x - x, p.y - y) / 34; if (k > 0) { p.vy -= G * 2.2 * k * detail.dt * PACE; p.w += (p.x - x) * k * detail.dt * .5; } });
  });
  stage.addEventListener('pointerleave', () => { px = py = 0; near = -1; });
  flip.addEventListener('click', toggle);
  const clock = () => { const d = new Date(); $('clock').textContent = `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`; }; clock(); setInterval(clock, 20000); $('bugs').textContent = '1'; say('⚠', 'screen.js:4  letter is empty');
  words(false); Screen.init($('phone'), $('air')); Keys.init($('keys'), { type, look: peek, touch: () => { Demo.stop(); rest = 0; }, near: () => Demo.wait(HELP.near), flick }); Demo.init(plate, peek);
  /* 낮과 밤은 사이트의 토글을 따른다 */
  const sky = async v => { await View.night(v); layout(); };
  let ready = false;
  document.addEventListener('site:theme', ({ detail }) => { if (ready) sky(detail.dark); });
  let wait; Site.stage.size(() => { clearTimeout(wait); wait = setTimeout(() => { if (ready) layout(); }, 100); });
  /* 가까이 왔을 때 그림을 받고 자리를 맞춘다 */
  const wake = () => { if (active && ready && !looping) { looping = true; last = performance.now(); requestAnimationFrame(tick); } };
  Site.stage.near(document.getElementById('scene-6'), async () => { try { await sky(Site.theme.dark); } catch (error) { console.warn(error); delete scene.dataset.told; return; } ready = true; wake(); help(); });   /* 그림을 받기 전에 스크롤을 멈춘 사람도 ㅇ이 눌리는 것을 본다 */

  /* 이야기 안에서: 화면에 있을 때만 움직이고, 아무도 누르지 않은 채 지나가면 ㅇ이 저절로 눌린다 */
  const HELP = { at: .46, alone: Site.finger.ALONE, near: 4, enough: 1, breath: .8 };   /* 머무는 길이의 어디에서, 또는 아무것도 누르지 않고 몇 초 머물면 ㅇ이 저절로 눌리나. near: 마우스를 키 위로 가져오면 적어도 이만큼은 더 기다린다(초). enough: 방문자가 글자를 이만큼 치고 breath(초) 동안 손을 멈추면 ㅇ은 빛이 눌러 준다 */
  let helped = false, way = null, held = 0, rest = 0, had = 0;   /* rest: 마지막으로 누른 뒤 지난 때(초). ㅁ이나 ㅅ만 누르고 멈춘 사람도 ㅇ이 눌리는 것을 본다 */
  const stalled = () => (calm.matches ? rest : Demo.idle) > HELP.alone || (items.length >= HELP.enough && rest > HELP.breath);
  Site.six.far = () => (ball() ? 1 : here && stalled() ? .5 : 0);   /* ㅇ이 나왔으면 1, 빛이 곧 눌러 줄 때면 .5. 나아가는 동안 js/core/lead.js가 문구를 다시 띄우지 않는다 */
  const help = () => { if (active && ready && (held > HELP.at || stalled()) && !ball() && !helped) { helped = true; Keys.tap('ㅇ'); } };
  /* 키 위에서도 다른 장면으로 가려고 쓸면 보내 준다. 아래로 가려는 것이면 ㅇ이 스스로 눌리고, 그다음부터는 그냥 스크롤된다 */
  function flick(way, early) { if (!here || ball()) return true; if (way < 0) { Site.pause.turn(-1); return true; } if (early) return false; helped = true; Keys.tap('ㅇ'); return true; }
  document.addEventListener('site:pause', ({ detail }) => { if (detail.n === 6) { helped = false; help(); } });   /* 스크롤이 문장을 기다리며 멈춰 있다 */
  let deep = 0;
  /* 첫 화면으로 돌아갔으면(js/core/restart.js) 방문자가 손으로 누른 것도 비우고, 휴대폰은 선으로만 그린 화면으로 돌려 놓는다 */
  document.addEventListener('site:restart', () => {
    if (!ready) return; Demo.hide(); reset(); helped = false; way = mouse = null; near = -1; held = rest = deep = 0;
    CARDS.forEach(c => { c.hit = c.up = 0; }); Screen.draw({ hole: 0, live: 0, on: 0, t: 0, items, near, dt: .016 });
  });
  Site.stage.add(scene, now => {
    active = now.active; here = now.in === 1 && now.out === 0; stage.inert = !now.active; Keys.listen(now.active && now.in > .9 && now.out < .1);
    if (!here) { Demo.hide(); Keys.grab(false); rest = 0; }   /* 떠나면 재던 때도 처음부터. 다시 오면 다른 장면과 같은 때에 눌린다 */
    wake();
    /* 나가는 문: ㅇ이 스위치에 앉았으면 스위치, 아니면 ㅇ 키캡. 나가는 도중에는 바꾸지 않는다 */
    if (now.out === 0) way = null; else way ??= ball() && ball().mode === 'knob' ? 'knob' : 2;
    if (ready && now.out > 0 && !Site.stage.going && (!ball() || ball().mode !== 'knob')) skip();
    held = now.hold; help();
    /* 꺼 둔 채 내려가면 다 내려가기 조금 전에 스위치가 켜진다. 그래도 꺼져 있으면 나가는 순간 켜진 모습으로 맞춘다(이음 그림이 거기서 시작한다). 앞으로 나갈 때도 켜 두어, 돌아오면 완성된 채다 */
    const gone = now.out > 0 || now.in < 1;
    if (off() && ((held > .9 && deep <= .9) || gone)) { toggle(); if (gone) finish(); } deep = held;
    if (!active && (helped || ball()) && now.out === 0 && !Site.made(scene)) { helped = false; reset(); }   /* 다 보기 전에 앞으로 되돌아가면 비워, 다시 만져 볼 수 있게 한다 */
  });
  /* 7번으로 가는 이음 그림은 ㅇ이 스위치에 앉은 모습에서 시작한다 */
  Site.film.place(scene, (side, kind) => (ready ? View.film(kind) : null), View.shape);
  Site.stage.setRing(scene, 'enter', () => ready && View.ring(2)); Site.stage.setRing(scene, 'exit', () => ready && View.ring(way ?? 2));
})();
