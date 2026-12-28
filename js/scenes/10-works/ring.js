/* 돋보기 테에 박힌 점.
   점은 지금 거른 작품의 수만큼 있고, 켜진 점이 지금 작품이다. 테를 돌리듯 끌면 점마다 드르륵 걸리며 여러 작품을 건너뛴다.
   끌거나 누르기 → 렌즈 가운데에서 본 각도 → 몇 번째 점인가 → reel.js의 reach. 작품이 바뀌면 site:reel이 온다 */
(() => {
  'use strict';
  const { reel } = Site;
  const stage = document.querySelector('.reel-stage');
  if (!stage || !reel) return;
  /* 점이 놓이는 자리. mid: 가운데 점의 각도(0은 오른쪽, 90은 아래), r: 렌즈 반지름의 배수, gap: 점 사이의 각도, drift: 띠의 가운데가 반지름을 벗어나는 만큼 */
  const TALL = { mid: 90, r: 0.925, gap: 7.2, drift: 0, size: 0.041 };
  const WIDE = { mid: 46, r: 0.94, gap: 4.6, drift: 0.0042, size: 0.029 };
  const APART = 19;                     // 점 사이는 적어도 이만큼(px)
  const SIZE = [6.5, 13];               // 점의 지름(px)
  const QUICK = 420;                    // 한 칸을 건너는 시간(ms)
  const SLOP = 4;                       // 이만큼 움직여야 끄는 것(px)
  const TAP = 10;                       // 이만큼 안쪽이면 누른 것(px)
  const rad = Math.PI / 180;
  const clamp = (x, low, high) => Math.min(high, Math.max(low, x));

  const ring = Object.assign(document.createElement('div'), { className: 'reel-ring', tabIndex: 0 });
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  const track = document.createElementNS(NS, 'path');       // 손이 닿는 띠. 보이지 않는다
  svg.append(track);
  ring.append(svg);
  ring.setAttribute('role', 'slider');
  ring.setAttribute('aria-label', '작품 넘기기');
  ring.setAttribute('aria-valuemin', '1');
  stage.append(ring);

  let dots = [];
  let lens = { x: 0, y: 0, r: 0 };
  let set = TALL;
  let gap = 0;                          // 점 사이의 각도
  let hand = null;                      // 테를 잡은 손: { id, x, y, on }
  let goal = -1;                        // 가려는 차례. 필름이 하던 일을 마치면 그리로 간다
  let wait = 0;

  /* ---------- 그리기 ---------- */
  const angle = (i) => set.mid - (i - (reel.count - 1) / 2) * gap;
  const spot = (i, r = set.r + i * set.drift) => [lens.x + Math.cos(angle(i) * rad) * lens.r * r, lens.y + Math.sin(angle(i) * rad) * lens.r * r];
  const lay = () => {
    set = reel.tall ? TALL : WIDE;
    lens = reel.place();
    gap = Math.max(set.gap, APART / (lens.r * set.r) / rad);
    const size = clamp(lens.r * set.size, ...SIZE);
    ring.style.setProperty('--d', `${size.toFixed(1)}px`);
    ring.classList.toggle('tall', reel.tall);
    if (dots.length !== reel.count) {
      dots.forEach((dot) => dot.remove());
      dots = Array.from({ length: reel.count }, () => document.createElement('b'));
      ring.append(...dots);
      ring.hidden = reel.count < 2;
    }
    dots.forEach((dot, i) => {
      const [x, y] = spot(i);
      dot.style.left = `${x.toFixed(1)}px`;
      dot.style.top = `${y.toFixed(1)}px`;
    });
    const ends = [spot(-0.6, set.r), spot(reel.count - 0.4, set.r)].map((at) => at.map((v) => v.toFixed(1)).join(' '));
    const far = lens.r * set.r;
    track.setAttribute('d', `M${ends[0]} A${far} ${far} 0 0 0 ${ends[1]}`);
  };
  const light = () => {
    const at = goal >= 0 && (!hand || hand.on) ? goal : reel.at;
    dots.forEach((dot, i) => dot.classList.toggle('lit', i === at));
    ring.setAttribute('aria-valuemax', String(reel.count));
    ring.setAttribute('aria-valuenow', String(reel.at + 1));
    ring.setAttribute('aria-valuetext', `${reel.count}개 중 ${reel.at + 1}번째, ${reel.name}`);
  };
  const draw = () => { if (reel.count) { lay(); light(); } };

  /* ---------- 끌기 ---------- */
  const near = ({ clientX, clientY }) => {
    const box = stage.getBoundingClientRect();
    const turn = Math.atan2(clientY - box.top - lens.y, clientX - box.left - lens.x) / rad;
    return clamp(Math.round((set.mid - turn) / gap + (reel.count - 1) / 2), 0, reel.count - 1);
  };
  const go = () => {
    cancelAnimationFrame(wait);
    if (goal < 0) return;
    if (reel.busy && !go.ours) { wait = requestAnimationFrame(go); return; }      // 저절로 흐르던 필름이 멈춘 뒤에
    go.ours = true;
    reel.reach(goal, QUICK);
    if (!hand) rest();
  };
  const rest = () => { goal = -1; go.ours = false; cancelAnimationFrame(wait); light(); };
  const seek = (i) => {
    if (i === goal) return;
    goal = i;
    navigator.vibrate?.(7);             // 드르륵. 진동이 되는 휴대폰에서만
    light();
    go();
  };
  const drop = () => { hand = null; ring.classList.remove('held'); };
  track.addEventListener('pointerdown', (event) => {
    if (event.button || !event.isPrimary) return;
    const { pointerId: id, clientX: x, clientY: y } = event;
    hand = { id, x, y, on: false };
    goal = reel.busy ? -1 : reel.at;
    if (event.pointerType === 'mouse') { event.preventDefault(); track.setPointerCapture(id); }
  });
  track.addEventListener('pointermove', (event) => {
    if (hand?.id !== event.pointerId) return;
    const [x, y] = [Math.abs(event.clientX - hand.x), Math.abs(event.clientY - hand.y)];
    if (!hand.on) {
      if (Math.max(x, y) < SLOP) return;
      if (event.pointerType !== 'mouse' && reel.tall && y > x) { hand = null; goal = -1; return; }       // 위아래로 쓰는 것은 필름의 일이다
      hand.on = true;
      ring.classList.add('held');
      track.setPointerCapture(hand.id);
    }
    seek(near(event));
  });
  track.addEventListener('pointerup', (event) => {
    if (hand?.id !== event.pointerId) return;
    if (!hand.on && Math.hypot(event.clientX - hand.x, event.clientY - hand.y) < TAP) seek(near(event));
    drop();
    if (goal < 0 || go.ours) rest();
    else go();                          // 흐르던 필름을 기다리는 중에 손을 뗐다. 멈추면 그리로 간다
  });
  track.addEventListener('pointercancel', () => { drop(); rest(); });
  /* 테를 따라 비스듬히 끄는 손을 브라우저가 화면 스크롤로 가져가지 않게 한다 */
  track.addEventListener('touchmove', (event) => { if (event.cancelable && (hand?.on || !reel.tall)) event.preventDefault(); }, { passive: false });
  ring.addEventListener('keydown', (event) => {
    const to = { ArrowRight: reel.at + 1, ArrowUp: reel.at + 1, ArrowLeft: reel.at - 1, ArrowDown: reel.at - 1, Home: 0, End: reel.count - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    if (!reel.busy) reel.reach(to, QUICK);
  });

  document.addEventListener('site:reel', draw);
})();
