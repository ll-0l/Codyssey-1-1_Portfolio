/* 글자 없는 시범: 방문자를 따라다니는 빛(js/magic)과 한 가족인 빛 한 알이 물건 위를 스르륵 지나가며 만지는 길을 보여 준다. 지나간 길은 잠깐 빛으로 남는다.
   물건도 그만큼 함께 움직였다가 돌아온다. 방문자가 만지면 바로 물러난다. 쓰는 곳은 js/core/touch.js, 자리는 css/touch.css */
(() => {
  'use strict';
  /* 만지는 장면(2~8번)이 모두 같이 쓰는 순서와 때(초). 안내 문구가 먼저 뜨고(js/core/lead.js), 빛이 시범을 세 번 보이고, 그래도 아무도 만지지 않으면 저절로 완성되기 시작한다.
     만지는 동안에는 세지 않고, 손을 떼면 처음부터 다시 센다 */
  const WORDS = 0.35;                    // 들어온 뒤 안내 문구까지
  const LEAD = 1.5;                      // 문구를 읽고 나서 첫 시범까지
  const LONG = 3;                        // 시범 한 번의 길이
  const TIMES = 3;                       // 시범을 보이는 횟수
  const REST = 4;                        // 시범과 시범 사이에 따라 해 볼 틈
  const AFTER = 5;                       // 마지막 시범이 끝나고 저절로 완성되기 시작할 때까지
  const ENOUGH = 0.45;                   // 방문자가 만져서 이만큼 만들었으면 나머지는 저절로 마저 완성된다. 3번과 4번은 더 일찍(장면이 넘기는 enough). 하나씩 세는 6번과 8번은 여기에 가장 가까운 개수로
  const FIRST = WORDS + LEAD;
  const ALONE = FIRST + LONG * TIMES + REST * (TIMES - 1) + AFTER;      // 들어온 때부터 저절로 완성되기 시작할 때까지
  const AGAIN = 14;                      // 저절로 완성하지 않는 동안(8번에서 다른 창에 다녀왔을 때) 그 뒤로 시범을 다시 보이는 사이
  const FADE = 0.35;                     // 나타나고 사라지는 시간(초)
  const TAIL = 0.95;                     // 지나간 길이 빛으로 남는 시간(초)
  const ROOM = 90;                       // 만지는 자리 밖으로 빛이 번질 여백(px)
  const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x));
  const chance = (a, b) => a + (b - a) * Math.random();
  let clock = null;                      // 지금 때를 세고 있는 장면: { pad: 빛이 지나는 물건의 자리, idle: 만지지 않은 때(초) }. js/core/lead.js가 문구를 그 곁에, 그 때에 맞춰 놓는다
  let now = null;                        // 지금 보이는 시범의 자리(창의 점). js/magic/main.js가 방문자의 빛을 여기로 데려온다

  /* 번지는 빛 한 점. 한 번만 그려 두고 크기를 바꿔 찍는다 */
  const glow = (stops) => {
    const spot = document.createElement('canvas');
    spot.width = spot.height = 96;
    const pen = spot.getContext('2d');
    const light = pen.createRadialGradient(48, 48, 0, 48, 48, 48);
    stops.forEach(([at, color]) => light.addColorStop(at, color));
    pen.fillStyle = light;
    pen.fillRect(0, 0, 96, 96);
    return spot;
  };
  const halo = glow([[0, 'rgba(255, 214, 138, .85)'], [0.22, 'rgba(255, 184, 92, .46)'], [0.55, 'rgba(255, 158, 66, .15)'], [1, 'rgba(255, 150, 60, 0)']]);
  const core = glow([[0, 'rgba(255, 250, 232, 1)'], [0.34, 'rgba(255, 226, 160, .8)'], [0.7, 'rgba(255, 178, 84, .22)'], [1, 'rgba(255, 160, 70, 0)']]);

  const stamp = (pen, what, x, y, r, a) => { if (a > 0.004) { pen.globalAlpha = Math.min(1, a); pen.drawImage(what, x - r, y - r, r * 2, r * 2); } };
  /* 지나간 길: 이웃한 두 자리 [x, y, 지난 때(초)] 사이를 촘촘히 찍어 끊기지 않게 잇는다 */
  const streak = (pen, path, r) => path.forEach(([x1, y1, age], i) => {
    if (!i) return;
    const [x0, y0, past] = path[i - 1];
    const many = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 3));
    for (let k = 0; k < many; k++) {
      const left = clamp(1 - (past + (age - past) * k / many) / TAIL);
      const [x, y] = [x0 + (x1 - x0) * k / many, y0 + (y1 - y0) * k / many];
      stamp(pen, halo, x, y, r * (0.8 + 1.5 * left), 0.17 * left * left);
      stamp(pen, core, x, y, r * (0.14 + 0.38 * left), 0.7 * left ** 1.4);
    }
  });
  /* 빛 한 알: 기울어진 채 천천히 도는 작은 ㅇ */
  const drop = (pen, x, y, r, t, shown, press = 0) => {
    stamp(pen, halo, x, y, r * (4.6 + 1.6 * press), shown * (0.8 + 0.08 * Math.sin(t * 2.3)));
    stamp(pen, core, x, y, r * 1.1, shown * (0.35 + 0.5 * press));
    const thin = 0.62 + 0.38 * Math.abs(Math.cos(t * 1.1));
    [[r * 0.5, 'rgba(255, 176, 84, .5)'], [r * 0.2, 'rgba(255, 244, 214, 1)']].forEach(([wide, color]) => {
      pen.globalAlpha = shown;
      pen.lineWidth = wide;
      pen.strokeStyle = color;
      pen.beginPath();
      pen.ellipse(x, y, r, r * thin, t * 0.7, 0, Math.PI * 2);
      pen.stroke();
    });
  };
  const wide = () => clamp(innerWidth * 0.013, 13, 20);      // 빛 한 알의 크기(px)

  /* pad: 만지는 자리. 이음 그림보다 위에 있어야 하므로 pad가 아니라 장면의 판(.pane)에 놓는다 */
  const finger = (pad) => {
    const sheet = document.createElement('canvas');
    sheet.className = 'finger';
    sheet.width = sheet.height = 1;
    sheet.setAttribute('aria-hidden', 'true');
    pad.closest('.pane').append(sheet);
    const pen = sheet.getContext('2d');
    let shown = 0;
    let press = 0;                       // 눌린 만큼
    let t = 0;
    let trail = [];                      // 지나온 자리와 그때부터 지난 시간. 자리는 pad 안의 비율
    let sparks = [];
    let size = [0, 0];

    const clear = () => {
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.clearRect(0, 0, sheet.width, sheet.height);
      sheet.classList.remove('on');
      shown = press = 0;
      trail = [];
      sparks = [];
      now = null;
    };
    /* 만지는 자리에 맞춰 놓는다 */
    const seat = () => {
      const [w, h] = [pad.offsetWidth, pad.offsetHeight];
      const sharp = Math.min(devicePixelRatio || 1, 1.5);
      if (size[0] !== w || size[1] !== h) {
        size = [w, h];
        Object.assign(sheet, { width: Math.round((w + ROOM * 2) * sharp), height: Math.round((h + ROOM * 2) * sharp) });
      }
      Object.entries({ left: pad.offsetParent.offsetLeft + pad.offsetLeft - ROOM, top: pad.offsetParent.offsetTop + pad.offsetTop - ROOM, width: w + ROOM * 2, height: h + ROOM * 2 }).forEach(([name, value]) => { sheet.style[name] = `${value}px`; });
      pen.setTransform(sharp, 0, 0, sharp, ROOM * sharp, ROOM * sharp);
    };
    const draw = () => {
      const [w, h] = size;
      const r = wide() * (1 - 0.22 * press);
      pen.clearRect(-ROOM, -ROOM, w + ROOM * 2, h + ROOM * 2);
      pen.globalCompositeOperation = 'lighter';
      streak(pen, trail.map(({ x, y, age }) => [x * w, y * h, age]), r);
      sparks.forEach((one) => stamp(pen, core, one.x, one.y, one.r, Math.sin(Math.PI * clamp(one.age / one.long)) * 0.95));
      const head = trail.at(-1);
      if (head && shown > 0) drop(pen, head.x * w, head.y * h, r, t, shown, press);
      pen.globalAlpha = 1;
      pen.globalCompositeOperation = 'source-over';
    };

    return {
      /* 만지지 않은 때(초)로 시범의 어디쯤인지 셈한다. 0이면 쉬는 중, 0보다 크고 1보다 작으면 보이는 중. 보일 수 있는 동안 장면이 매번 부른다.
         more: 저절로 완성될 때가 지나도 시범을 이어 보이나 */
      turn(idle, more = false) {
        clock = { pad, idle };
        if (idle <= FIRST || (idle >= ALONE && !more)) return 0;
        const shown = idle - FIRST;
        const t0 = idle >= ALONE ? (idle - ALONE) % (LONG + AGAIN) : shown < (LONG + REST) * TIMES ? shown % (LONG + REST) : LONG;
        return t0 < LONG ? t0 / LONG : 0;
      },
      /* 자리를 옮긴다. spot이 없으면 서서히 물러난다. down: 누르는 모습 */
      show(spot, dt, down = true) {
        if (!spot && !shown && !trail.length) return;
        if (!sheet.classList.contains('on')) sheet.classList.add('on');
        if (spot && !shown) trail = [];
        seat();
        t += dt;
        shown = clamp(shown + (spot ? dt : -dt * 1.4) / FADE);
        press += ((spot && down ? 1 : 0) - press) * Math.min(1, dt * 12);
        trail.forEach((one) => { one.age += dt; });
        const last = trail.at(-1);
        if (spot) {
          trail.push({ x: spot[0], y: spot[1], age: 0 });
          const [x, y] = [spot[0] * size[0], spot[1] * size[1]];
          const speed = last ? Math.hypot(x - last.x * size[0], y - last.y * size[1]) / dt : 0;
          if (Math.random() < dt * (5 + Math.min(16, speed * 0.03))) sparks.push({ x: x + chance(-8, 8), y: y + chance(-8, 8), go: [chance(-14, 14), chance(-26, 4)], r: chance(1.6, 5), age: 0, long: chance(0.6, 1.5) });
          const area = pad.getBoundingClientRect();
          now = [area.left + x, area.top + y];
        } else now = null;
        while (trail.length > (shown ? 1 : 0) && trail[0].age > TAIL) trail.shift();
        sparks = sparks.filter((one) => { one.age += dt; one.x += one.go[0] * dt; one.y += one.go[1] * dt; return one.age < one.long; });
        if (!spot && !shown && !trail.length) { clear(); return; }
        draw();
      },
      /* 방문자의 손이 닿았거나 장면을 떠났다 */
      hide() { if (shown || trail.length) clear(); }
    };
  };
  Site.finger = Object.assign(finger, { ALONE, ENOUGH, TIMES, spot: () => now, clock: () => clock, box: () => clock?.pad.getBoundingClientRect(), streak, drop, wide, spark: (pen, ...at) => stamp(pen, core, ...at), glow: (pen, ...at) => stamp(pen, halo, ...at) });
})();
