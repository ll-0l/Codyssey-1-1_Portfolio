/* 5번에서 손잡이를 잡기 전까지 나오는 주먹 그림자: 편 손이 톡 나와, 쥐면서 내려갔다가 펴면서 올라온다. 마우스가 움직이면 조금 늦게 따라온다.
   그림은 images/05-strap/fist.webp(편 손에서 주먹까지 여덟 칸), 모양은 css/scenes/05-strap.css의 .strap-fist */
(() => {
  'use strict';
  const POSES = 8;
  const POP = 0.32;                     // 톡 나오는 시간(초)
  const FIRST = 0.42;                   // 처음 내려가기까지
  const EVERY = 1.5;                    // 내려갔다 올라오는 주기
  const CHASE = 13;                     // 따라오는 빠르기. 크면 바싹, 작으면 느긋하게(0.15초쯤 늦다)
  const LEAVE = 0.16;                   // 사라지는 시간
  /* 손의 크기와 움직이는 거리. 화면 너비가 unit일 때의 px */
  const FORMS = {
    desktop: { unit: 1600, size: 90, from: 1, grow: 0.5, rise: 0, travel: 56 },
    phone: { unit: 390, size: 90, from: 0.8, grow: 0.08, rise: 10, travel: 44 }
  };
  const clamp = (value) => Math.min(1, Math.max(0, value));
  const ease = (value) => { const t = clamp(value); return t * t * (3 - 2 * t); };
  const pop = (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
  /* 한 주기 안에서 내려간 정도: 0.57초에 내려가고 0.54초에 올라온다 */
  const down = (time) => {
    if (time < FIRST) return 0;
    const turn = ((time - FIRST) / EVERY) % 1;
    return turn < 0.46 ? ease(turn / 0.38) : 1 - ease((turn - 0.46) / 0.36);
  };

  /* width, height: 겹 그림의 크기 */
  const create = (form, [width, height]) => {
    const { unit, size, from, grow, rise, travel } = FORMS[form];
    const node = Object.assign(document.createElement('i'), { className: 'strap-fist' });
    node.setAttribute('aria-hidden', 'true');
    node.style.setProperty('--size', `${size / unit * 100}%`);
    const scale = width / unit;         // 화면 px → 그림 px
    let age = -1;                       // 나온 뒤 지난 시간
    let left = 1;                       // 사라지는 동안 1 → 0
    let place = [0, 0];
    let path = [0, 0];                  // place가 뒤쫓는 자리. 두 번 늦춰서 출발과 멈춤이 모두 부드럽다
    const chase = (from, to, gap) => from.map((value, i) => value + (to[i] - value) * (1 - Math.exp(-CHASE * gap)));
    return {
      node,
      /* spot은 손의 가운데 자리(그림 px). 보일 때가 아니면 null */
      tick(gap, spot) {
        if (spot) {
          [path, place] = age < 0 ? [spot, spot] : [chase(path, spot, gap), chase(place, path, gap)];
          age = age < 0 ? 0 : age + gap;
          left = Math.min(1, left + gap / LEAVE);
        }
        else if (age >= 0) { left -= gap / LEAVE; if (left <= 0) { age = -1; left = 1; } }
        if (age < 0) { node.style.opacity = 0; return; }
        const out = pop(clamp(age / POP));
        const low = down(age);
        node.style.left = `${place[0] / width * 100}%`;
        node.style.top = `${(place[1] + (rise * out + travel * low) * scale) / height * 100}%`;
        node.style.scale = (from + grow * out).toFixed(3);
        node.style.setProperty('--pose', Math.round(ease(low * 1.6) * (POSES - 1)));
        node.style.opacity = (0.95 * clamp(age / 0.12) * clamp(left)).toFixed(3);
      },
      stop() { age = -1; left = 1; node.style.opacity = 0; }
    };
  };

  Site.strap = { ...Site.strap, hint: create };
})();
