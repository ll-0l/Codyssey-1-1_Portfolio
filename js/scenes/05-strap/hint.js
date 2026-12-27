/* 5번의 글자 없는 시범: 빛 한 알이 스르륵 와서 주황 고리를 잡고, 조금 끌어 내렸다가 놓는다. 고리는 튕겨 제자리로 돌아간다.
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

  /* view: 그림 상자. 빛은 고리 둘레(pad)에만 그린다 */
  const create = (view) => {
    const pad = Object.assign(document.createElement('i'), { className: 'strap-path' });
    pad.setAttribute('aria-hidden', 'true');
    view.append(pad);
    const light = Site.finger(pad);
    let area = [0, 0, 1, 1];
    let from = [0, 0];
    let idle = 0;                       // 방문자가 만지지 않은 때(초)
    return {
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
        if (!t || t > LEAVE) { light.show(null, gap); return 0; }
        const away = 1 - ease(t / GRAB);
        const bend = Math.sin(Math.PI * away) * 0.16;        // 오는 길은 살짝 휜다
        const x = gx + from[0] * away + from[1] * bend;
        const y = gy + from[1] * away - Math.abs(from[0]) * bend;
        light.show([(x - area[0]) / area[2], (y - area[1]) / area[3]], gap, t > GRAB);
        return FAR * ease((t - GRAB) / (REACH - GRAB));
      },
      /* 방문자가 잡았다(rest) 또는 장면을 떠났다 */
      stop(rest = false) { idle = rest ? -REST : 0; light.hide(); }
    };
  };

  Site.strap = { ...Site.strap, hint: create };
})();
