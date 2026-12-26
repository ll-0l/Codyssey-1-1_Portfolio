/* 스크롤이 아무리 빨라도 장면마다 머무는 자리 두 곳. 방문자가 손으로 아래로 내릴 때만 멈추고, 메뉴로 가거나 위로 올라갈 때는 막지 않는다.
   data-stay   만지는 장면에 막 들어온 자리. 화면이 잠시 붙잡혀 만질 것을 알아볼 틈을 준 뒤 다시 스크롤된다
   data-pause  문장 앞(머무는 길이의 끝). 만지기가 끝나 문장이 나오고(data-told) 읽을 만큼 지난 뒤에 넘어간다. 너무 오래 걸리면 놓아준다.
               멈추면 site:pause를 알린다. 장면은 그때 남은 순서를 서두른다
   두 자리 모두 장면이 화면에 붙어 있어 스크롤을 되돌려도 화면은 흔들리지 않는다 */
(() => {
  'use strict';
  const STAY = 1500;                    // 만지는 장면에 들어와 붙잡혀 있는 시간(ms)
  const READ = 1400;                    // 문장이 나온 뒤 머무는 시간
  const LONG = 5000;                    // 문장이 늦어도 이만큼 뒤에는 보내 준다
  const TAIL = 900;                     // 트랙패드와 손가락의 남은 미끄러짐을 기다리는 가장 긴 시간
  const QUIET = 130;                    // 이만큼 조용하면 손짓이 끝난 것으로 본다
  const AGAIN = 0.3;                    // 들어온 자리에서 화면 높이의 이만큼 위로 되돌아가야, 다시 들어올 때 또 붙잡는다
  const KEYS = [' ', 'ArrowDown', 'PageDown'];
  const told = new Map();               // 장면 → 문장이 나온 때. 문장이 처음부터 보이는 장면은 다 들어온 때
  let stops = null;                     // 멈추는 자리들: { scene, stay, y(), open }. open이면 지나갈 때 멈춘다
  let held = null;                      // { stop, from } 지금 멈춰 있는 자리
  let before = 0;                       // 바로 앞에 보여 준 자리
  let hand = -1e4;                      // 방문자가 마지막으로 스크롤한 때
  let push = 0;                         // 멈춰 있는 동안 마지막으로 아래로 민 때

  const find = (scenes) => scenes.flatMap((scene) => [
    'stay' in scene.el.dataset && { scene, stay: true, open: true, y: () => scene.seat },
    'pause' in scene.el.dataset && { scene, stay: false, open: true, y: () => scene.top + scene.in + scene.hold }
  ].filter(Boolean));
  const read = ({ el }) => performance.now() - (told.get(el) ?? Infinity) > READ;
  const done = () => {
    const now = performance.now();
    const { stop: { scene, stay }, from } = held;
    const least = stay ? from + STAY : told.get(scene.el) + READ;        // 적어도 이때까지는 붙잡는다
    if (!stay && now - from > LONG) return true;
    return now > least && (now - push > QUIET || now > least + TAIL);
  };

  /* 문장이 나온 때를 적는다 */
  const note = (el) => { if (el.dataset.told !== 'yes') told.delete(el); else if (!told.has(el)) told.set(el, performance.now()); };
  const watch = new MutationObserver((list) => new Set(list.map(({ target }) => target)).forEach(note));
  document.querySelectorAll('[data-pause]').forEach((el) => watch.observe(el, { attributes: true, attributeFilter: ['data-told'] }));

  /* 멈춰 있는 동안의 휠. 막을 수 없는 것(이미 미끄러지는 중)은 scroll에서 되돌린다 */
  const block = (event) => {
    if (event.ctrlKey || event.deltaY <= 0) return;
    push = performance.now();
    if (event.cancelable) event.preventDefault();
  };
  const back = () => {
    const now = performance.now();
    if (now - hand < 250) hand = now;   // 손을 뗀 뒤 미끄러지는 동안도 손으로 스크롤하는 것으로 본다
    if (!held || scrollY <= held.stop.y() + 1) return;
    push = now;
    scrollTo({ top: held.stop.y(), behavior: 'instant' });
  };
  const stop = (here) => {
    held = { stop: here, from: performance.now() };
    addEventListener('wheel', block, { passive: false });
    if (!here.stay) Site.tell('pause', { n: here.scene.n });
    back();
  };
  const free = () => {
    held.stop.open = false;
    held = null;
    removeEventListener('wheel', block, { passive: false });
  };

  addEventListener('scroll', back, { passive: true });
  ['wheel', 'touchstart', 'touchmove'].forEach((name) => addEventListener(name, () => { hand = performance.now(); }, { passive: true }));
  addEventListener('keydown', ({ key, metaKey }) => { hand = KEYS.includes(key) && !metaKey ? performance.now() : -1e4; });

  Site.pause = {
    get on() { return Boolean(held); },
    /* 메뉴나 링크로 다른 장면에 갈 때. 붙잡고 있던 것을 놓고, 가는 길의 스크롤은 손으로 한 것으로 치지 않는다 */
    leave() { hand = -1e4; if (held) free(); },
    /* y: 보여 주려는 자리. 멈춰야 하면 멈출 자리를 돌려준다 */
    at(y, scenes) {
      stops ??= find(scenes);
      if (held && (y < held.stop.y() - 2 || Site.stage.going || done())) free();
      if (held) { before = held.stop.y(); return Math.min(y, before); }
      const now = performance.now();
      const moving = now - hand < 400 && !Site.stage.going;
      stops.forEach((one) => {
        const { scene: { el, top, in: inside }, stay } = one;
        if (y < one.y() - (stay ? innerHeight * AGAIN : 2)) one.open = true;
        else if (stay && !moving && Math.abs(y - one.y()) < 3) one.open = false;   // 메뉴로 곧장 온 자리에서는 붙잡지 않는다
        if (stay || 'told' in el.dataset) return;
        if (y < top + inside) told.delete(el);
        else if (!told.has(el)) told.set(el, now);
      });
      const here = moving && stops.find((one) => one.open && before <= one.y() + 1 && y > one.y() && (one.stay || !read(one.scene)));
      if (here) stop(here);
      before = here ? here.y() : y;
      return before;
    }
  };
})();
