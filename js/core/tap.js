/* 다 끝난 장면을 한 번 누르면 다음 장면으로 넘어간다. 2번부터 8번까지 같은 규칙을 따른다(9번은 js/scenes/09-skills/main.js가 맡는다).
   눌러도 되는 때는 스크롤을 놓아주는 때와 같다: 문장이 나와 읽을 만큼 지났고, 그림도 다 완성된 뒤(Site.pause.done).
   그 전에 댄 손, 끌거나 쓴 손, 오래 누른 손, 미끄러지던 화면을 세운 손은 누르기로 치지 않는다. 버튼과 링크는 제 할 일을 한다 */
(() => {
  'use strict';
  const SLOP = 10;                      // 누른 채 이만큼 움직이면 끌거나 쓴 것(px)
  const LONG = 600;                     // 이보다 오래 누르면 누르기가 아니다(ms)
  const SLID = 120;                     // 화면이 움직인 지 이만큼 안에 댄 손은 화면을 세운 것(ms)
  const OWN = 'a, button, input, select, textarea, label, summary';
  /* 장면에서 만지던 물건은 버튼이어도, 할 일을 다 했으면 눌러서 넘어간다. 6번의 키캡은 화면이 켜져 있는 동안만 */
  const THING = '.touch-pad, .strap-grip, .plug, #six-flip[aria-checked="true"] ~ #six-keys button';
  const page = document.documentElement;
  const scenes = [...document.querySelectorAll('.scene[data-pause]')].map((el) => ({ el, here: false }));
  let slid = -SLID;
  let press = null;                     // 지금 누르고 있는 손: { id, x, y, time }

  scenes.forEach((scene) => Site.stage.add(scene.el, (now) => {
    const here = now.active && now.in > 0.99 && now.out < 0.01;         // 스크롤 값은 1픽셀쯤 어긋나 설 수 있다
    if (scene.here && !here) page.classList.remove('tap-on');
    scene.here = here;
  }));
  /* 지금 눌러서 넘어갈 수 있는 장면 */
  const open = () => scenes.find(({ el, here }) => here && Site.pause.done(el) && !page.classList.contains('riding'));
  const free = (target) => {
    if (!target.closest?.('main')) return false;                                   // 윗줄, 메뉴
    const own = target.closest(OWN);
    return !own || own.matches(THING);
  };

  addEventListener('scroll', () => { slid = performance.now(); }, { passive: true });
  addEventListener('pointerdown', (event) => {
    const { target, pointerId: id, clientX: x, clientY: y, isPrimary, button, pointerType } = event;
    const stops = pointerType !== 'mouse' && performance.now() - slid < SLID;
    press = isPrimary && !button && !stops && open() && free(target) ? { id, x, y, time: performance.now() } : null;
  }, { passive: true });
  addEventListener('pointermove', ({ pointerId, clientX, clientY, pointerType, buttons, target }) => {
    if (press?.id === pointerId && Math.hypot(clientX - press.x, clientY - press.y) > SLOP) press = null;
    if (pointerType === 'mouse') page.classList.toggle('tap-on', !buttons && Boolean(open()) && free(target));   // 마우스가 손 모양이 된다(css/stage.css)
  }, { passive: true });
  addEventListener('pointercancel', () => { press = null; }, { passive: true });
  addEventListener('pointerup', ({ pointerId }) => {
    const ok = press?.id === pointerId && performance.now() - press.time < LONG;
    press = null;
    if (ok) setTimeout(() => { if (open()) Site.pause.turn(1); });                  // 손을 뗀 일이 다 끝난 다음에
  }, { passive: true });
})();
