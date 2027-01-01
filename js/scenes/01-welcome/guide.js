/* 1번의 길잡이: 동그라미(ㅇ) 하나. 유리가 덮인 동안 마우스를 대신해 click이 되고, 이름이 드러나면 물러난다. 그다음의 "Scroll or Click"은 다른 장면과 같은 표시(js/core/onward.js)가 한다.
   손가락으로 볼 때는 유리 한가운데에 tap으로 떠 있다가, 손가락이 닿으면 그 자리로 따라오고 떼면 거기서 기다린다. 화면 낭독기에는 읽히지 않는다(유리와 이야기에 이름이 따로 있다) */
(() => {
  'use strict';
  const scene = document.getElementById('hero');
  const stage = scene?.querySelector('.stage');
  const cover = scene?.querySelector('.cover');
  if (!stage || !cover || !Site.stage) return;
  const page = document.documentElement;
  const calm = Site.calm;
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  const HOME = { x: 0.5, y: 0.5 };                 // 덮여 있을 때 기다리는 자리(화면의 비율). 세로 화면은 두 글자 사이
  const near = (value, to, k) => value + (to - value) * k;

  /* ---------- 만들기 ---------- */
  const box = Object.assign(document.createElement('div'), { className: 'words guide' });
  const disc = Object.assign(document.createElement('div'), { className: 'guide-disc' });
  box.setAttribute('aria-hidden', 'true');
  const word = Object.assign(document.createElement('span'), { lang: 'en' });
  disc.append(word);
  const seat = Object.assign(document.createElement('div'), { className: 'guide-seat' });   // 자리는 이 상자가, 떠 있고 눌리는 움직임은 동그라미가 맡는다
  seat.append(disc);
  box.append(seat);
  stage.append(box);

  /* ---------- 상태 ---------- */
  let on = false;                                  // 유리가 덮인 동안만 떠 있다
  let hand = null;                                 // 유리 위에 있는 마우스나 손가락의 자리
  let left = null;                                 // 손가락을 뗀 자리(화면의 비율)
  let at = null;                                   // 지금 자리
  let gone = 0;                                    // 첫 화면에서 스크롤한 만큼
  let active = true;
  let frame = 0;
  let last = 0;

  const goal = () => {
    const home = left ?? HOME;
    return hand ?? { x: stage.clientWidth * home.x, y: stage.clientHeight * home.y };
  };
  const put = () => { seat.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`; };
  const step = (now) => {
    const dt = Math.min(Math.max((now - last) / 1000, 0.004), 0.2);   // 느린 화면에서도 제때 닿게
    last = now;
    const to = goal();
    const k = calm.matches || !at ? 1 : 1 - Math.exp(-dt * (hand ? 20 : 6));   // 마우스에는 바짝, 제자리로 갈 때는 느긋하게
    at = at ? { x: near(at.x, to.x, k), y: near(at.y, to.y, k) } : to;
    put();
    frame = Math.hypot(to.x - at.x, to.y - at.y) > 0.3 && active ? requestAnimationFrame(step) : 0;
  };
  const move = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  };
  const settle = () => {
    const busy = page.classList.contains('opening') || page.classList.contains('sound-asking') || Boolean(Site.boot?.now);   // 로딩과 여는 장면, 소리를 묻는 일(js/features/sound-ask.js)이 끝난 뒤에 나온다
    const next = !busy && scene.classList.contains('ready') && !scene.classList.contains('met') && gone <= 0.03;
    if (next !== on) {
      if (next) at = left = null;                  // 새로 나올 때는 처음 자리에서
      on = next;
      move();
    }
    box.classList.toggle('on', on);
    box.classList.toggle('held', on && Boolean(hand));
    scene.classList.toggle('pointing', on && Boolean(hand));   // 이때만 원래 마우스 모양을 숨긴다
  };

  /* ---------- 이벤트 ---------- */
  const point = (event) => {
    if (event.pointerType === 'mouse') follow(event);
  };
  const follow = ({ clientX, clientY }) => {
    const area = stage.getBoundingClientRect();
    hand = { x: clientX - area.left, y: clientY - area.top };
    settle();
    move();
  };
  const leave = () => { hand = null; settle(); move(); };
  /* 손가락: 유리(hand.js)와 같은 touch 이벤트를 따라가 둘이 함께 움직인다 */
  const touch = ({ touches }) => {
    box.classList.add('by-hand');
    follow(touches[0]);
  };
  const lift = () => {
    if (hand) left = { x: hand.x / stage.clientWidth, y: hand.y / stage.clientHeight };
    leave();
  };
  cover.addEventListener('pointerenter', point);
  cover.addEventListener('pointermove', point);
  cover.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse') leave(); });
  ['touchstart', 'touchmove'].forEach((name) => cover.addEventListener(name, touch, { passive: true }));
  ['touchend', 'touchcancel'].forEach((name) => cover.addEventListener(name, lift));
  cover.addEventListener('pointerdown', (event) => {
    box.classList.toggle('by-hand', event.pointerType === 'touch');
    box.classList.add('down');
  });
  ['pointerup', 'pointercancel'].forEach((name) => addEventListener(name, () => box.classList.remove('down')));
  const name = () => { word.textContent = mouse.matches ? 'click' : 'tap'; };
  mouse.addEventListener('change', name);
  name();
  const watch = new MutationObserver(settle);
  watch.observe(scene, { attributes: true, attributeFilter: ['class'] });
  watch.observe(page, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('site:lift', () => setTimeout(settle));
  document.addEventListener('site:restart', () => { left = null; });     // 처음으로 돌아왔으면 손가락을 뗀 자리도 잊고 가운데에서 기다린다
  new ResizeObserver(() => { if (on) move(); }).observe(stage);
  Site.stage.add(scene, (now) => {
    active = now.active && now.out < 1;
    gone = now.hold;
    settle();
  });
  settle();
})();
