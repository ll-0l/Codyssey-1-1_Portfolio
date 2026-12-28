/* 5번의 글자 없는 시범: 빛 한 알이 스르륵 와서 주황 고리를 잡고, 조금 끌어 내렸다가 놓는다. 고리는 튕겨 제자리로 돌아간다.
   끌어 내리는 동안에는 빛가루가 그 아래로 모여 아주 옅은 화살촉이 된다. 문지르는 다른 장면과 달리 여기서는 잡고 당겨야 하기 때문이다.
   마우스가 지나다니는 것으로는 멈추지 않고, 손잡이를 잡으면 물러난다. 빛의 모양은 js/core/finger.js */
(() => {
  'use strict';
  const GRAB = 0.27;                    // 시범의 어디쯤에 고리를 잡나
  const REACH = 0.72;                   // 다 끌어 내린 때
  const LEAVE = 0.8;                    // 놓는 때
  const FAR = 0.5;                      // 이만큼만 내린다. 더 내리면 그림자 손이 잡아 버려 다음 모습을 미리 보이게 된다
  const REST = 3;                       // 방문자가 잡았다 놓은 뒤에는 이만큼 더 쉬고 다시 보인다(초)
  /* 빛이 오는 곳: 고리 가운데에서 고리 반지름의 몇 배. 컴퓨터는 기다리는 아이의 손끝에서, 휴대폰은 따라 해도 화면이 스크롤되지 않게 옆에서 온다 */
  const FROM = { desktop: [-1.3, 1.6], phone: [-1.6, 0.7] };
  const ease = (value) => { const t = Math.min(1, Math.max(0, value)); return t * t * (3 - 2 * t); };

  /* ---------- 아래를 가리키는 빛가루 ---------- */
  const GRAINS = 9;                     // 화살촉 한쪽을 따라 흐르는 빛가루의 수
  const VEIL = 16;                      // 그 밑에 깔리는 부드러운 빛을 한쪽에 몇 번 찍나
  const FAINT = 0.7;                    // 가장 진할 때의 세기
  const SPAN = 9;                       // 그리는 종이의 한 변. 빛 한 알의 크기(js/core/finger.js의 wide)의 몇 배
  const TIP = 2.75;                     // 화살촉 끝이 빛 한 알에서 떨어진 거리(같은 단위)
  const WING = [2.15, 1.95];            // 화살촉 한쪽이 옆과 위로 뻗은 길이(같은 단위)
  const DRIFT = 0.9;                    // 놓은 뒤 흩어지며 흘러내리는 거리(같은 단위)
  const chance = (a, b) => a + (b - a) * Math.random();

  const arrow = (pad) => {
    const sheet = Object.assign(document.createElement('canvas'), { className: 'strap-arrow', width: 1, height: 1 });
    sheet.setAttribute('aria-hidden', 'true');
    pad.closest('.pane').append(sheet);
    const pen = sheet.getContext('2d');
    /* side: 왼쪽(-1) 오른쪽(1), s: 끝(0)에서 날개 끝(1)까지의 자리, off: 줄에서 비껴 난 만큼, r: 크기, beat: 반짝이는 때 */
    const dust = [-1, 1].flatMap((side) => Array.from({ length: GRAINS }, (_, i) => ({ side, s: i / GRAINS, off: chance(-0.1, 0.1), r: chance(0.1, 0.32), beat: chance(0, 6) })));
    let shown = 0;
    let t = 0;
    let at = null;                      // 빛 한 알의 자리(pane 안의 px)
    let fall = 0;
    const clear = () => { shown = fall = 0; at = null; sheet.classList.remove('on'); };
    /* go: 끝(0)에서 날개 끝(1)까지의 자리, off: 줄에서 비껴 난 만큼 */
    const seat = (way, go, off = 0) => [way * (WING[0] * go + off * 0.7), TIP - WING[1] * go ** 0.92 + off];
    const draw = (unit) => {
      const side = Math.round(unit * SPAN);
      const sharp = Math.min(devicePixelRatio || 1, 1.5);
      const dots = Math.round(side * sharp);
      if (sheet.width !== dots) { sheet.width = sheet.height = dots; sheet.style.width = sheet.style.height = `${side}px`; }
      sheet.style.transform = `translate(${(at[0] - side / 2).toFixed(1)}px, ${(at[1] + fall * unit - side * 0.3).toFixed(1)}px)`;
      pen.setTransform(sharp * unit, 0, 0, sharp * unit, dots / 2, dots * 0.3);
      pen.clearRect(-SPAN, -SPAN, SPAN * 2, SPAN * 2);
      pen.globalCompositeOperation = 'lighter';
      const power = shown * shown * (3 - 2 * shown) * FAINT;
      const loose = 1 + fall * 2.4;     // 흩어질수록 줄에서 멀어진다
      [-1, 1].forEach((way) => {
        for (let i = 0; i <= VEIL; i++) {
          const go = i / VEIL;
          const a = power * (1 - go) ** 0.8 / loose;
          const [x, y] = seat(way, go);
          Site.finger.glow(pen, x, y, 0.95, a * 0.24);
          Site.finger.spark(pen, x, y, 0.37 - 0.15 * go, a * 0.4);
        }
      });
      dust.forEach(({ side: way, s, off, r, beat }) => {
        const go = (s + 1 - t * 0.22 % 1) % 1;                 // 빛가루는 날개에서 끝으로 흘러내린다
        const [x, y] = seat(way, go, off * loose);
        Site.finger.spark(pen, x, y, r * 1.7, power * Math.min(1, go * 9) * (1 - go) ** 0.6 * (0.6 + 0.4 * Math.sin(t * 3.1 + beat)));
      });
      pen.globalAlpha = 1;
      pen.globalCompositeOperation = 'source-over';
    };
    return {
      /* spot: 끌어 내리는 빛의 자리(pad 안의 비율). 없으면 마지막 자리에서 흘러내리며 흩어진다 */
      show(spot, dt) {
        if (!spot && !shown) return;
        const on = Boolean(spot);
        t += dt;
        shown = Math.min(1, Math.max(0, shown + (on ? dt / 0.45 : -dt / 0.8)));
        if (on) {
          const base = pad.offsetParent;
          at = [base.offsetLeft + pad.offsetLeft + spot[0] * pad.offsetWidth, base.offsetTop + pad.offsetTop + spot[1] * pad.offsetHeight];
          fall = 0;
        } else fall += (DRIFT - fall) * Math.min(1, dt * 1.6);
        if (!shown) { clear(); return; }
        sheet.classList.add('on');
        draw(Math.max(Site.finger.wide(), pad.offsetWidth * 0.048));      // 고리가 큰 태블릿에서는 고리에 맞춰 커진다
      },
      hide() { if (shown) clear(); }
    };
  };

  /* view: 그림 상자. 빛은 고리 둘레(pad)에만 그린다 */
  const create = (view) => {
    const pad = Object.assign(document.createElement('i'), { className: 'strap-path' });
    pad.setAttribute('aria-hidden', 'true');
    view.append(pad);
    const light = Site.finger(pad);
    const point = arrow(pad);
    let area = [0, 0, 1, 1];
    let from = [0, 0];
    let idle = 0;                       // 방문자가 만지지 않은 때(초)
    return {
      get idle() { return idle; },
      /* 그림이 바뀌면 자리를 다시 잡는다. size: 그림의 크기, ring: 고리의 가운데와 안팎 반지름(그림 px) */
      seat(form, [W, H], [cx, cy, , outer]) {
        from = FROM[form].map((value) => value * outer);
        area = [cx - outer * 1.8, cy - outer * 0.2, outer * 2.6, outer * 2.4];
        const [x, y, w, h] = area;
        Object.entries({ left: x / W, top: y / H, width: w / W, height: h / H }).forEach(([name, value]) => { pad.style[name] = `${value * 100}%`; });
      },
      /* free: 지금 보여도 되나, grip: 고리에서 잡을 자리(그림 px, 고리를 따라 움직인다). 고리를 끌어 내릴 만큼을 돌려준다. 끌지 않을 때는 0 */
      step(gap, free, [gx, gy]) {
        idle = free ? idle + gap : Math.min(idle, 0);
        const t = free ? light.turn(idle) : 0;
        if (!t || t > LEAVE) { light.show(null, gap); point.show(null, gap); return 0; }
        const away = 1 - ease(t / GRAB);
        const bend = Math.sin(Math.PI * away) * 0.16;        // 오는 길은 살짝 휜다
        const x = gx + from[0] * away + from[1] * bend;
        const y = gy + from[1] * away - Math.abs(from[0]) * bend;
        const spot = [(x - area[0]) / area[2], (y - area[1]) / area[3]];
        light.show(spot, gap, t > GRAB);
        point.show(t > GRAB ? spot : null, gap);
        return FAR * ease((t - GRAB) / (REACH - GRAB));
      },
      /* 방문자가 잡았다(rest) 또는 장면을 떠났다 */
      stop(rest = false) { idle = rest ? -REST : 0; light.hide(); point.hide(); }
    };
  };

  Site.strap = { ...Site.strap, hint: create };
})();
