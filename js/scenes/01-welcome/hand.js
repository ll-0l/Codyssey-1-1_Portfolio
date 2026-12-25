/* 손끝: 마우스와 손가락의 자리와 빠르기. 조각은 스치면 비켜나고, 누른 채 끌면 손끝을 따라 밀려간다 */
(() => {
  'use strict';
  const Hand = (() => {
    const SLOP = 8, FLICK = 140;                     // 이만큼 움직이면 끌기(px), 이보다 빨리 위아래로 쓸면 화면 넘기기(ms)
    function create(stage, place, moved, free) {
      let now = null, held = false, from = null, mode = '', dragged = false, px = 0, py = 0;
      const put = (e) => { const p = place(e); if (!now) { px = p.x; py = p.y; } now = p; moved(); };
      const down = (e, t) => { from = { x: e.clientX, y: e.clientY, t }; mode = ''; dragged = false; held = true; };
      const travel = (e) => { if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > SLOP) dragged = true; };
      const rest = () => { held = false; from = null; setTimeout(() => { if (!held) dragged = false; }, 350); };
      const up = () => { rest(); now = null; moved(); };
      const page = document.documentElement;
      const scrolls = () => page.scrollHeight > page.clientHeight + 1;

      stage.addEventListener('touchstart', (e) => { now = null; down(e.touches[0], e.timeStamp); from.free = free(place(e.touches[0])); put(e.touches[0]); }, { passive: true });
      stage.addEventListener('touchmove', (e) => {
        if (!from) return;
        const t = e.touches[0], dx = Math.abs(t.clientX - from.x), dy = Math.abs(t.clientY - from.y);
        travel(t);
        if (!mode && dragged) mode = scrolls() && dy > dx * 1.6 && (from.free || e.timeStamp - from.t < FLICK) ? 'scroll' : 'drag';
        if (mode === 'drag' && e.cancelable) e.preventDefault();       // 덮여 있을 때는 천천히 문지르면 유리가, 빠르게 쓸면 화면이 움직인다. 유리 바깥이나 이름이 드러난 뒤에는 위아래로 쓸면 늘 화면이 움직인다
        put(t);
      }, { passive: false });
      for (const name of ['touchend', 'touchcancel']) stage.addEventListener(name, up);

      stage.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') { down(e, e.timeStamp); } });
      stage.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') { travel(e); put(e); } });
      addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch') rest(); });
      stage.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') up(); });

      return {
        get dragged() { return dragged; },           // 방금 끌었다면 누른 것으로 치지 않는다
        drop() { now = null; },
        step(dt) {
          if (!now) return null;
          const vx = (now.x - px) / dt, vy = (now.y - py) / dt; px = now.x; py = now.y;
          return { x: px, y: py, vx, vy, held };
        }
      };
    }
    return { create };
  })();
  Site.welcome.Hand = Hand;
})();
