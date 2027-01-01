/* 만지는 손과 소리를 잇는 곳. 장면의 코드는 건드리지 않고, 장면이 스스로 적어 두는 상태(data-told, 클래스, 숫자)와 손의 움직임만 본다.
   손이 움직임 → 빠르기 → Site.feel.flow. 장면이 완성됨 → 만지는 소리를 거두고(still) → 완성되는 소리 한 번(hit).
   빛이 보여 주는 시범과 저절로 자라는 동안에는 만지는 소리가 나지 않는다. 손이 만진 것이 아니기 때문이다.
   2번(clay), 3번(stir, things), 4번(pencil, parts), 5번(strap, sway), 6번(roll, screen)은 그 장면이 그리면서 직접 부르고, 여기서는 끝났을 때 거두기만 한다. 6번만 완성된 뒤에도 난다 */
(() => {
  'use strict';
  const { feel } = Site;
  const HOVER = 0.75;                       // 누르지 않고 지나가는 마우스는 이만큼의 빠르기로 친다
  const LINGER = 0.3;                       // 손이 멎은 뒤 소리가 잦아들 때까지 더 셈하는 때(초)
  const HOLD = 0.1;                         // 손의 소식이 없는 장에도 빠르기를 이어 주는 때(초). 3번, 4번과 같다
  const AGAIN = 4000;                       // 끝 언저리에서 스크롤이 오르내려도 완성되는 소리는 이 사이에 한 번만(ms)
  const inside = (value) => Math.min(1, Math.max(0, value));

  /* 장면 하나. sound: 만지는 소리의 이름, done: 완성되는 소리의 이름, missed(): 완성되는 소리를 내지 못했을 때, ended(): 완성되었나 */
  const follow = (el, { sound, done, missed, ended = () => el.dataset.told === 'yes' }) => {
    const scene = { el, open: false, over: ended() };
    let rang = -AGAIN;
    Site.stage.add(el, (now) => {
      const open = now.in === 1 && now.out === 0 && now.active;
      if (scene.open && !open && sound) feel.close(sound);
      scene.open = open;
    });
    new MutationObserver(() => {
      const over = ended();
      if (over === scene.over) return;
      scene.over = over;
      if (sound) feel.still(sound, over);
      if (!over || !scene.open || !done || Site.made.kept(el) || performance.now() - rang < AGAIN) return;        // 메뉴로 지나가며 완성된 모습이 된 것과 완성하고 돌아온 장면은 조용히
      rang = performance.now();
      if (!feel.hit(done)) missed?.();
    }).observe(el, { attributes: true, attributeFilter: ['data-told', 'class'] });
    return scene;
  };
  const free = (scene) => scene.open && !scene.over;
  /* 화면이 그려질 때마다 step(지난 시간)을 부른다. false를 돌려주면 멈춘다 */
  const loop = (step) => {
    let frame = 0;
    let last = 0;
    const tick = (stamp) => {
      const gap = Math.min(0.05, Math.max(0.004, (stamp - last) / 1000 || 0.016));
      last = stamp;
      frame = step(gap) === false ? 0 : requestAnimationFrame(tick);
    };
    return () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };
  };
  const side = (x) => x / innerWidth * 2 - 1;

  /* 문지르는 자리(pad)에서 손이 지나간 길이를 소리로. where(점): 소리가 나는 자리인가 */
  const rub = (pad, scene, sound, where = () => true) => {
    let from = null;
    let way = 0;
    let still = 0;
    let speed = 0;
    const wake = loop((gap) => {
      still += gap;
      if (!free(scene) || still - gap > LINGER) { way = 0; speed = 0; still = 0; feel.close(sound); return false; }
      /* 손의 소식은 화면이 그려지는 것보다 드물게 올 수 있다. 소식이 없는 장에는 0이 아니라 바로 앞의 빠르기를 잠깐 잇는다 */
      if (way) { speed = way / Math.min(innerWidth, innerHeight * 1.6) / Math.min(still, HOLD); still = 0; } else if (still > HOLD) speed = 0;
      feel.flow(sound, speed, side(from?.x ?? innerWidth / 2));
      way = 0;
      return true;
    });
    pad.addEventListener('pointerdown', ({ clientX: x, clientY: y }) => { from = { x, y }; });
    pad.addEventListener('pointermove', ({ clientX: x, clientY: y, buttons, pointerType }) => {
      const mouse = pointerType === 'mouse';
      if (!mouse && !buttons) return;
      if (from && free(scene) && where({ x, y })) {
        way += Math.hypot(x - from.x, y - from.y) * (mouse && !buttons ? HOVER : 1);
        wake();
      }
      from = { x, y };
    });
    ['pointerleave', 'pointercancel'].forEach((name) => pad.addEventListener(name, () => { from = null; }));
  };

  /* ---------- 1번: 유리 조각이 덮인 자리를 치울 때 ---------- */
  const hero = document.getElementById('hero');
  const cover = hero.querySelector('.cover');
  const view = hero.querySelector('.view');
  let owed = 0;                             // 유리는 걷혔는데 브라우저가 소리를 막고 있어 못 낸 때
  const glass = follow(hero, { sound: 'glass', done: 'done.glass', missed: () => { owed = performance.now(); }, ended: () => hero.classList.contains('met') });
  /* 첫 누름이 유리를 걷으면, 휴대폰은 손가락을 뗄 때에야 소리를 허락한다. 그때 바로 이어서 낸다.
     스크롤로도 유리가 걷히므로, 한참 뒤의 첫 누름이면 "팟" 한 번만. 배경음악도 이 누름에서 깔리기 시작한다 */
  document.addEventListener('site:sound', ({ detail }) => {
    if (!detail.on || !owed) return;
    const late = performance.now() - owed > 900;
    owed = 0;
    if (glass.open && glass.over) feel.hit(late ? 'pop' : 'done.glass');
  });
  rub(cover, glass, 'glass', ({ x, y }) => {
    const shape = Site.welcome.SCENES[getComputedStyle(view).getPropertyValue('--art').trim() || 'wide'];
    if (!shape) return false;
    const box = view.getBoundingClientRect();
    const [u, v] = [(x - box.left) / box.width * shape.size[0], (y - box.top) / box.height * shape.size[1]];
    return shape.only.some(([left, top, right, bottom]) => u > left && u < right && v > top && v < bottom);
  });

  /* ---------- 2번: 흙에 손을 댈 때. 그릇이 자라는 소리는 장면이 부른다 ---------- */
  const pot = follow(document.getElementById('scene-2'), { sound: 'clay', done: 'done.clay' });
  const clay = document.getElementById('two-clay');
  clay.addEventListener('pointerdown', ({ clientX }) => { if (free(pot)) feel.hit('pat', { pan: side(clientX) * 0.5 }); });

  /* ---------- 3번, 4번: 소리는 장면이 부르고, 끝나면 거둔다 ---------- */
  follow(document.getElementById('scene-3'), { sound: 'stir' });
  follow(document.getElementById('scene-4'), { sound: 'pencil' });
  /* 다 만들기 전에 스크롤로 떠나면 그림이 서둘러 마저 펼쳐진다. 지나가는 길이니 그 소리는 내지 않는다 */
  [['scene-3', ['things']], ['scene-4', ['parts']], ['scene-6', ['screen', 'roll']]].forEach(([id, names]) => {
    Site.stage.add(document.getElementById(id), (now) => { const here = now.in === 1 && now.out === 0; names.forEach((name) => feel.still(name, !here)); });
  });

  /* ---------- 5번: 내려가고 흔들리는 소리는 장면이 부른다. 여기서는 손이 쥔 순간과 아이 손이 붙잡은 순간만 ---------- */
  const strap = document.getElementById('scene-5');
  const grip = follow(strap, { done: 'catch', ended: () => strap.classList.contains('caught') });
  let held = false;
  new MutationObserver(() => {
    const now = strap.classList.contains('held');
    if (now === held) return;
    held = now;
    if (held && free(grip)) feel.hit('hold');
  }).observe(strap, { attributes: true, attributeFilter: ['class'] });
  Site.stage.add(strap, (now) => { if (now.in < 1 || now.out > 0) ['strap', 'sway'].forEach(feel.close); });

  /* ---------- 7번: 손이 물레를 돌리는 동안 ---------- */
  const world = follow(document.getElementById('scene-7'), { sound: 'world', done: 'done.world' });
  const SPIN = 1.2;                         // 손을 뗀 뒤 물레가 손의 힘으로 더 도는 때(초)
  let since = 9;
  let across = 0;
  const turn = loop((gap) => {
    since += gap;
    if (!free(world) || since > SPIN) { feel.close('world'); return false; }
    const { speed, driven, grown } = Site.seven.wheel;
    feel.flow('world', speed * driven, across, { far: grown });
    return true;
  });
  world.el.addEventListener('pointermove', ({ clientX, buttons, pointerType }) => {
    if ((pointerType !== 'mouse' && !buttons) || !free(world)) return;
    since = 0;
    across = side(clientX);
    turn();
  });

  /* ---------- 8번: 전선을 집고, 꽂고, 전기가 올라가 켜지고, 요정이 나온다 ---------- */
  const wires = follow(document.getElementById('scene-8'), {});
  const { dataset } = wires.el;
  const HURRY = 0.45;                       // 서둘러 켜질 때의 배수(js/scenes/08-wires/main.js와 같다)
  let plugged = 4;                          // 전선을 받아 놓을 때 처음부터 꽂혀 있던 것은 소리 내지 않는다
  let phase = dataset.phase;
  let full = 0;                             // 마지막 가닥이 꽂힌 때
  let pace = 1;
  const pan = 0.1;
  wires.el.addEventListener('pointerdown', ({ target }) => {
    if (target.closest('.plug') && free(wires) && plugged < 4) feel.hit('grab', { i: plugged % 4, pan: side(target.getBoundingClientRect().left) * 0.5 });
  });
  new MutationObserver(() => {
    const count = Number(dataset.count) || 0;
    const now = dataset.phase;
    if (count === plugged && now === phase) return;
    if (wires.open && count > plugged && now !== 'lit') feel.hit('plug', { i: (count - 1) % 4, pan: (count - 2.5) * 0.2 });
    if (count === 4 && plugged < 4) full = performance.now();
    plugged = count;
    if (now === phase) return;
    phase = now;
    if (!wires.open) return;
    if (now === 'current') {
      pace = performance.now() - full < 190 ? HURRY : 1;     // 꽂힌 뒤 전기가 오르기까지(260 또는 117ms) 재면 서두르는지 알 수 있다
      feel.hit('current', { pace, pan });
    } else if (now === 'flicker') feel.hit('flicker', { pace, pan });
    else if (now === 'bloom') {
      feel.hit('glow', { pan });
      feel.hit('done.fairies', { seats: Site.eight.place().fairies.map(([x]) => inside(x) * 2 - 1) });
    }
  }).observe(wires.el, { attributes: true, attributeFilter: ['data-count', 'data-phase'] });

  /* ---------- 8번 → 9번: 기억에서 현실로 쑥 빠져나올 때 ----------
     이음 그림(images/joins/89-*.bin)의 카메라는 넘어가는 동안 고르게 물러나지 않는다. 20분의 1마다 얼마나 물러나 있나(0~1)를 적어 두고,
     화면이 실제로 물러나는 빠르기만큼 바람이 세진다. 멈추면 멎고, 거꾸로 올라가면 바람만 작게 난다 */
  const AWAY = [0, 0.003, 0.014, 0.047, 0.107, 0.21, 0.328, 0.428, 0.55, 0.643, 0.738, 0.818, 0.883, 0.936, 0.962, 0.974, 0.98, 0.985, 0.99, 0.996, 1];
  const FREE = 0.88;                        // 여기까지 물러나면 마지막 보라 유리 ㅇ을 빠져나온 것
  const BACK = 0.75;                        // 거꾸로 갈 때의 빠르기를 줄여 치는 만큼
  const away = (out) => {
    const at = inside(out) * (AWAY.length - 1);
    const i = Math.min(AWAY.length - 2, Math.floor(at));
    return AWAY[i] + (AWAY[i + 1] - AWAY[i]) * (at - i);
  };
  let was = 0;
  let when = 0;
  let pull = 0;                             // 물러나는 빠르기. 장마다 들쭉날쭉한 것을 0.1초쯤 고르게 편다(그대로 쓰면 바람이 뚝뚝 끊긴다)
  Site.stage.add(wires.el, ({ out }) => {
    const now = performance.now();
    const gap = (now - when) / 1000;
    const far = away(out);
    const way = far - was;
    if (gap < 0.004 && way) return;         // 한 장에 두 번 불리면 다음 것과 함께 센다
    [was, when] = [far, now];
    if (gap > 0.4 || Math.abs(way) > 0.5 || Site.stage.going || Site.isCalm()) { pull = 0; return; }      // 막 움직이기 시작했거나 멀리 건너뛴다
    pull += (way / gap - pull) * (1 - Math.exp(-gap / 0.1));
    if (out > 0 && out < 1) feel.flow('out', pull > 0 ? pull : -pull * BACK, 0, { far });
    if (far >= FREE && far - way < FREE && pull > 0.1) feel.hit('done.out');
    if (out === 0 || out === 1) feel.close('out');
  });
})();
