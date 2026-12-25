/* 문장 앞에서 한 번 머무는 일. 스크롤이 아무리 빨라도 만지기가 끝나 문장이 나오고(data-told), 읽을 만큼 지난 뒤에 다음 장면으로 넘어간다.
   data-pause를 적은 장면에서, 방문자가 손으로 아래로 내릴 때만 멈춘다. 메뉴로 가거나 위로 올라갈 때는 막지 않고, 너무 오래 걸리면 놓아준다.
   멈추는 자리(머무는 길이의 끝)에서는 장면이 화면에 붙어 있어 스크롤을 되돌려도 화면은 흔들리지 않는다.
   멈추면 site:pause를 알린다. 장면은 그때 남은 순서를 서두른다 */
(() => {
  'use strict';
  const READ = 1400;                    // 문장이 나온 뒤 머무는 시간(ms)
  const LONG = 5000;                    // 문장이 늦어도 이만큼 뒤에는 보내 준다
  const TAIL = 900;                     // 트랙패드와 손가락의 남은 미끄러짐을 기다리는 가장 긴 시간
  const QUIET = 130;                    // 이만큼 조용하면 손짓이 끝난 것으로 본다
  const KEYS = [' ', 'ArrowDown', 'PageDown'];
  const told = new Map();               // 장면 → 문장이 나온 때. 문장이 처음부터 보이는 장면은 다 들어온 때
  let held = null;                      // { scene, from } 지금 멈춰 있는 장면
  let gone = null;                      // 막 보내 준 장면. 도로 올라가기 전에는 다시 멈추지 않는다
  let before = 0;                       // 바로 앞에 보여 준 자리
  let hand = -1e4;                      // 방문자가 마지막으로 스크롤한 때
  let push = 0;                         // 멈춰 있는 동안 마지막으로 아래로 민 때

  const end = ({ top, in: inside, hold }) => top + inside + hold;
  const read = ({ el }) => performance.now() - (told.get(el) ?? Infinity) > READ;
  const done = () => {
    const now = performance.now();
    if (now - held.from > LONG) return true;
    return read(held.scene) && (now - push > QUIET || now - told.get(held.scene.el) > READ + TAIL);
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
    if (!held || scrollY <= end(held.scene) + 1) return;
    push = now;
    scrollTo({ top: end(held.scene), behavior: 'instant' });
  };
  const stop = (scene) => {
    held = { scene, from: performance.now() };
    addEventListener('wheel', block, { passive: false });
    Site.tell('pause', { n: scene.n });
    back();
  };
  const free = () => {
    gone = held.scene;
    held = null;
    removeEventListener('wheel', block, { passive: false });
  };

  addEventListener('scroll', back, { passive: true });
  ['wheel', 'touchstart', 'touchmove'].forEach((name) => addEventListener(name, () => { hand = performance.now(); }, { passive: true }));
  addEventListener('keydown', ({ key, metaKey }) => { hand = KEYS.includes(key) && !metaKey ? performance.now() : -1e4; });

  Site.pause = {
    get on() { return Boolean(held); },
    /* y: 보여 주려는 자리. 멈춰야 하면 멈출 자리를 돌려준다 */
    at(y, scenes) {
      if (held && (y < end(held.scene) - 2 || Site.stage.going || done())) free();
      if (held) { before = end(held.scene); return Math.min(y, before); }
      if (gone && y < end(gone) - 2) gone = null;
      const stops = scenes.filter(({ el }) => 'pause' in el.dataset);
      stops.forEach(({ el, top, in: inside }) => {
        if ('told' in el.dataset) return;
        if (y < top + inside) told.delete(el);
        else if (!told.has(el)) told.set(el, performance.now());
      });
      const here = performance.now() - hand < 400 && !Site.stage.going
        && stops.find((scene) => scene !== gone && before <= end(scene) + 1 && y > end(scene) && !read(scene));
      if (here) stop(here);
      before = here ? end(here) : y;
      return before;
    }
  };
})();
