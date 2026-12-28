/* 방문자가 화면을 미는 손짓을 읽는다. 멈추는 자리(js/core/pause.js)가 쓴다.
   live      방문자가 민 스크롤이 이어지는 중인가. 손을 뗀 뒤의 미끄러짐까지 친다
   finger    손가락이 닿아 있나
   touched   마지막 손짓이 손가락이었나
   last      마지막으로 민 때
   isNew(e)  휠 신호가 새 손짓인가, 앞 손짓의 남은 미끄러짐인가
   heading   가던 쪽: 1 아래, -1 위. 손을 떼는 순간 손가락이 조금 되밀리는 것은 돌아선 것으로 치지 않는다
   face(way) 가던 쪽을 정해 준다. 멈추는 자리에 섰을 때
   rest(fn)  민 스크롤이 다 멎으면 부른다
   spill     버튼이나 링크를 누르기 전에 굴린 휠의 남은 미끄러짐이 아직 오고 있나. 가는 길을 끊지 않게 새 손짓과 가른다 */
(() => {
  'use strict';
  const QUIET = 140;                    // 휠이 이만큼 조용하면 손짓이 끝난 것(ms)
  const REST = 250;                     // 스크롤이 이만큼 조용하면 다 멎은 것
  const FRAMES = 4;                     // 화면이 버벅이는 동안을 조용한 것으로 잘못 보지 않게, 그동안 적어도 이만큼은 그려져야 한다
  const FRAME = 34;                     // 화면이 한 번 그려지는 데 걸리는 긴 쪽의 시간
  const SPILL = 400;                    // 버튼을 누른 뒤 이만큼은 같은 쪽 휠을 남은 미끄러짐으로 친다(ms)
  const GAP = 600;                      // 버벅여도 미끄러짐이 이보다 오래 쉬지는 않는다(ms)
  const TURN = 40;                      // 거꾸로 이만큼은 가야 돌아선 것(px)
  const DOWN = ['ArrowDown', 'PageDown', ' '];
  const UP = ['ArrowUp', 'PageUp'];
  const ENDS = ['Home', 'End', 'Tab'];  // 한 번에 건너뛰는 키
  const hears = [];
  let live = false;
  let finger = false;
  let touched = false;
  let last = -1e4;                      // 마지막으로 민 때
  let moved = -1e4;                     // 마지막으로 스크롤된 때
  let count = 0;                        // 그 뒤로 그려진 장 수
  let drawn = 0;
  let stuck = -1e4;                     // 마지막으로 버벅인 때. 밀린 신호가 하나로 합쳐져 커 보인다
  let frame = 0;
  let sizes = [];                       // 요즘 휠의 [때, 크기]. 남은 미끄러짐은 줄기만 하고, 새 손짓은 다시 커진다
  let newest = false;
  let spill = false;
  let before = { time: -1e4, push: 0 }; // 바로 앞의 휠
  let pressed = 0;                      // 버튼이나 링크를 누른 때. 0이면 그 앞의 미끄러짐은 끝났다
  const still = () => { spill = false; pressed = 0; };
  let heading = 1;
  let edge = scrollY;                   // 가던 쪽으로 가장 멀리 간 자리

  const beat = (now) => {
    frame = 0;
    count += 1;
    if (now - drawn > FRAME * 2) stuck = now;
    drawn = now;
    if (live && !finger && count > FRAMES && performance.now() - Math.max(moved, last) > REST) {
      live = false;
      hears.forEach((hear) => hear());
    }
    if (live) frame = requestAnimationFrame(beat);
  };
  const push = () => {
    live = true;
    last = performance.now();
    count = 0;
    if (frame) return;
    drawn = last;
    frame = requestAnimationFrame(beat);
  };

  /* 새로 민 것인가: 조용하다가 왔거나, 크기가 늘 같은 마우스 휠이거나, 잠깐 전보다 두 번 이어서 커졌거나.
     때는 받은 때가 아니라 손이 움직인 때(timeStamp)로 센다. 화면이 버벅이면 신호가 한참 늦게 온다 */
  const weigh = ({ timeStamp: now, deltaY, deltaMode }) => {
    const size = Math.abs(deltaY) * (deltaMode ? 40 : 1);
    const past = sizes.at(-1);
    sizes = [...sizes.filter(([time]) => now - time < 400), [now, size]];
    if (!past || now - past[0] > QUIET || (size >= 40 && size === past[1])) return true;
    const grows = ([time, high]) => {
      const old = sizes.findLast(([then]) => time - then > 60);
      return Boolean(old) && high > old[1] * 1.5 + 6;
    };
    return now - stuck > 300 && performance.now() - drawn < FRAME * 2 && sizes.length > 2 && sizes.slice(-2).every(grows);
  };

  /* 버벅이는 기기에서는 미끄러짐도 띄엄띄엄 와서 새 손짓처럼 보인다. 누른 바로 뒤이거나 앞의 것보다 줄어들며 같은 쪽으로 오면 남은 미끄러짐으로 친다 */
  const trails = ({ timeStamp: now, deltaY }) => Math.sign(deltaY) === Math.sign(before.push) && now - before.time < GAP && (now - pressed < SPILL || Math.abs(deltaY) < Math.abs(before.push));
  addEventListener('wheel', (event) => {
    if (event.ctrlKey || !event.deltaY) return;
    touched = false;
    newest = weigh(event);
    spill = pressed > 0 && (event.timeStamp <= pressed || !newest || trails(event));    // 화면이 버벅이면 먼저 굴린 휠이 누른 것보다 늦게 오기도 한다
    if (!spill) still();
    before = { time: event.timeStamp, push: event.deltaY };
    push();
  }, { passive: true, capture: true });
  addEventListener('touchstart', () => { finger = touched = true; still(); }, { passive: true, capture: true });
  addEventListener('touchmove', push, { passive: true, capture: true });
  ['touchend', 'touchcancel'].forEach((name) => addEventListener(name, ({ touches }) => { finger = touches.length > 0; }, { passive: true, capture: true }));
  const face = (way) => { heading = way; edge = scrollY; };
  addEventListener('scroll', () => {
    moved = performance.now();
    count = 0;
    const move = (scrollY - edge) * heading;
    if (move >= 0) edge = scrollY; else if (-move > TURN) face(-heading);
  }, { passive: true });
  const way = ({ key, shiftKey, metaKey, altKey, ctrlKey }) => {
    if (metaKey || altKey || ctrlKey) return 0;
    if (UP.includes(key) || (key === ' ' && shiftKey)) return -1;
    return DOWN.includes(key) ? 1 : 0;
  };
  addEventListener('keydown', (event) => {
    still();
    if (way(event)) { touched = false; push(); } else if (ENDS.includes(event.key)) live = false;
  }, { capture: true });

  Site.push = {
    get live() { return live; },
    get finger() { return finger; },
    get touched() { return touched; },
    get last() { return last; },
    get spill() { return spill; },
    get heading() { return heading; },
    face,
    isNew: () => newest,
    way,                                // 누른 키가 미는 쪽: 1 아래, -1 위, 0 스크롤하는 키가 아님
    leaps: ({ key }) => ENDS.includes(key),
    stop(time) { pressed = time ?? pressed; live = false; },           // 메뉴나 버튼으로 움직일 때. 그 스크롤은 민 것으로 치지 않는다
    rest(hear) { hears.push(hear); }
  };
})();
