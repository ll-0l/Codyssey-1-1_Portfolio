/* 스크롤을 정한 구간의 끝까지 한 번에 넘긴다. 붙어 있지 않은 장면을 잇는
   9→10(js/scenes/09-skills/pull.js)과 10→11(js/scenes/10-works/wind.js)이 쓴다.
   span: 구간의 [시작, 끝] 스크롤 자리를 주는 함수. time: 처음부터 끝까지 걸리는 시간(ms) */
(() => {
  'use strict';
  const page = document.documentElement;
  const smooth = (x) => x * x * (3 - 2 * x);
  const NEAR = 3;                       // 이만큼 가까우면 다 온 것(px)
  const LEAST = 500;                    // 조금만 남았어도 이보다 급하게 넘기지는 않는다(ms)

  const rider = ({ span, time }) => {
    let trip = null;                    // 넘기는 중: { from, to, start, time, line }. line은 떠날 때의 구간
    const stop = () => {
      if (trip) page.classList.remove('riding');
      trip = null;
    };
    /* 넘기는 도중에 창 크기가 바뀌어 구간이 달라지면, 옛 자리로 끌고 가지 않게 새 구간의 같은 곳으로 고친다 */
    const refit = () => {
      const [a, b] = trip.line;
      const [start, end] = span();
      if (Math.abs(start - a) < 1 && Math.abs(end - b) < 1) return;
      const same = (y) => start + (y - a) / Math.max(1, b - a) * (end - start);
      trip = { ...trip, from: same(trip.from), to: same(trip.to), line: [start, end] };
    };
    /* 시간이 간 만큼 스크롤한다. 아직 넘기는 중이면 true */
    const step = () => {
      if (!trip) return false;
      refit();
      const x = Math.min(1, (performance.now() - trip.start) / trip.time);
      scrollTo({ top: trip.from + (trip.to - trip.from) * smooth(x), behavior: 'instant' });
      if (x === 1) stop();
      return Boolean(trip);
    };
    /* 갈 자리를 받는다. 이 구간의 일이 아니면 false */
    const ride = (to) => {
      const [start, end] = span();
      const inside = (y) => y > start - NEAR && y < end + NEAR;
      if (!inside(to) || !inside(scrollY)) return false;
      if (trip && Math.abs(trip.to - to) < NEAR) return true;
      const far = Math.abs(to - scrollY);
      if (far < NEAR) return false;
      page.classList.add('riding');     // 스크롤이 멈추는 자리(.reel-stops)가 붙잡지 않게
      trip = { from: scrollY, to, start: performance.now(), time: Math.max(LEAST, time * far / (end - start)), line: [start, end] };
      return true;
    };
    ['touchstart', 'pointerdown'].forEach((event) => addEventListener(event, stop, { passive: true }));
    return { ride, step, get going() { return Boolean(trip); } };
  };

  Site.rider = rider;
})();
