/* 스크롤을 정한 구간의 끝까지 한 번에 넘긴다. 붙어 있지 않은 장면을 잇는
   9→10(js/scenes/09-skills/pull.js)과 10→11(js/scenes/10-works/wind.js)이 쓴다.
   span: 구간의 [시작, 끝] 스크롤 자리를 주는 함수. time: 처음부터 끝까지 걸리는 시간(ms)
   손가락으로 넘긴 뒤에는 남은 미끄러짐이 다음 장면을 지나치지 않게, 도착한 자리를 잠잠해질 때까지 지킨다 */
(() => {
  'use strict';
  const page = document.documentElement;
  const smooth = (x) => x * x * (3 - 2 * x);
  const NEAR = 3;                       // 이만큼 가까우면 다 온 것(px)
  const LEAST = 500;                    // 조금만 남았어도 이보다 급하게 넘기지는 않는다(ms)

  const QUIET = 160;                    // 도착한 자리에서 이만큼 움직임이 없으면 미끄러짐이 끝난 것(ms)
  const LONG = 1500;                    // 그래도 이보다 오래 지키지는 않는다(ms)
  let touched = false;                  // 마지막 손짓이 손가락이었나
  addEventListener('touchstart', () => { touched = true; }, { passive: true, capture: true });
  addEventListener('wheel', () => { touched = false; }, { passive: true, capture: true });

  const stops = [];                     // 넘기는 것들을 모두 멈출 때 부른다
  const rider = ({ span, time }) => {
    let trip = null;                    // 넘기는 중: { from, to, start, time, line }. line은 떠날 때의 구간
    let stay = null;                    // 도착해서 지키는 중: { to, start, moved }
    const stop = () => {
      if (trip || stay) page.classList.remove('riding');
      if (trip && !Site.pause.on) page.classList.remove('halt');
      trip = null;
      stay = null;
    };
    const keep = () => {
      const now = performance.now();
      if (Math.abs(scrollY - stay.to) > 1) {
        stay.moved = now;
        scrollTo({ top: stay.to, behavior: 'instant' });
      }
      if (now - stay.moved > QUIET || now - stay.start > LONG) stop();
    };
    const arrive = () => {
      const { to, from } = trip;
      const now = performance.now();
      stop();
      Site.pause.arrive(to, Math.sign(to - from));
      if (!touched) return;
      page.classList.add('riding');
      stay = { to, start: now, moved: now };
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
      if (stay) keep();
      if (!trip) return Boolean(stay);
      refit();
      const x = Math.min(1, (performance.now() - trip.start) / trip.time);
      scrollTo({ top: trip.from + (trip.to - trip.from) * smooth(x), behavior: 'instant' });
      if (x === 1) arrive();
      return Boolean(trip || stay);
    };
    /* 갈 자리를 받는다. 이 구간의 일이 아니면 false. skip: 처음부터 지나간 것으로 칠 시간(0~1) */
    const ride = (to, skip = 0) => {
      const [start, end] = span();
      const inside = (y) => y > start - NEAR && y < end + NEAR;
      if (!inside(to) || !inside(scrollY)) return false;
      if (trip && Math.abs(trip.to - to) < NEAR) return true;
      const far = Math.abs(to - scrollY);
      if (far < NEAR) return false;
      stay = null;
      if (touched && innerWidth === page.clientWidth) page.classList.add('halt');     // 손을 뗀 뒤의 미끄러짐을 끊는다(js/core/pause.js와 같다)
      page.classList.add('riding');     // 스크롤이 멈추는 자리(pause.js, reel.js)가 붙잡지 않게
      const long = Math.max(LEAST, time * far / (end - start));
      trip = { from: scrollY, to, start: performance.now() - long * skip, time: long, line: [start, end] };
      return true;
    };
    addEventListener('touchstart', stop, { passive: true });
    /* 손가락이 대어 세운 것은 떼는 때 js/core/pause.js가 마저 넘긴다. 마우스에는 그런 때가 없어, 화면을 눌러도 하던 대로 넘기고 스크롤 막대를 잡았을 때만 선다 */
    addEventListener('pointerdown', ({ pointerType, clientX }) => { if (pointerType !== 'mouse' || stay || clientX >= page.clientWidth) stop(); }, { passive: true });
    ['wheel', 'keydown', 'resize'].forEach((event) => addEventListener(event, () => { if (stay) stop(); }, { passive: true }));
    stops.push(stop);
    return { ride, step, get going() { return Boolean(trip); } };
  };

  Site.rider = rider;
  Site.rider.stop = () => stops.forEach((stop) => stop());      // 메뉴나 링크로 다른 장면에 갈 때(js/core/pause.js의 leave)
})();
