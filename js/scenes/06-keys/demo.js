/* 글자 없는 시범: 빛이 키 위를 스쳐 와 ㅇ을 눌러 보인다. 두 번은 보여 주기만 하고, 그래도 아무도 누르지 않으면 세 번째에 진짜로 누른다.
   마우스가 지나다니는 것으로는 멈추지 않고, 키를 누르면 물러난다. 빛의 모양은 js/core/finger.js */
(() => {
  'use strict';
  const { View } = Site.six;
  const O = 2;                         // ㅇ 키의 차례
  const COME = .44;                    // 시범의 어디쯤에 ㅇ 위에 닿나
  const PRESS = [.5, .68];             // 누르고 있는 동안
  const REAL = 3;                      // 몇 번째에 진짜로 누르나
  const REST = 4;                      // 방문자가 누른 뒤에는 이만큼 더 쉬고 다시 보인다(초)
  const ease = t => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };
  const middle = ([x0, y0, x1, y1]) => [(x0 + x1) / 2, (y0 + y1) / 2];

  const Demo = (() => {
    let light, tap, look, pad, seat, idle = 0, was = 0, round = 0, down = false, over = -1;
    /* 휴대폰은 키가 위아래로 놓여 있다. 키를 스쳐 내려오는 빛을 손가락으로 따라 하면 화면이 스크롤되니, 왼쪽 바깥에서 와서 ㅇ만 누른다 */
    function beside(t, [x0, y0, x1, y1]) {
      const k = ease(t / COME), [x, y] = middle([x0, y0, x1, y1]);
      return [x - (x1 - x0) * (1.25 * (1 - k) - .12 * ease((t - .72) / .28)), y - (y1 - y0) * (.35 * (1 - k) + .25 * Math.sin(Math.PI * k))];
    }
    /* 첫 키의 바깥에서 들어와 키들을 스치고 ㅇ에 앉았다가, 가던 쪽으로 조금 더 간다. 그림 안의 비율 */
    function path(t) {
      const { keys, w: wide, h: high } = View.get(), [first, , last] = keys;
      if ((last[1] - first[1]) * high > Math.abs(last[0] - first[0]) * wide) return beside(t, last);
      const K = keys.map(middle), [a, , c] = K, along = [c[0] - a[0], c[1] - a[1]], k = t < COME ? -.45 + 1.45 * ease(t / COME) : 1 + .1 * ease((t - .72) / .28);
      const lift = Math.sin(Math.PI * Math.min(1, t / COME)) * .16, { w, h } = View.get();   /* 가는 길은 살짝 휜다 */
      return [a[0] + along[0] * k + along[1] * h / w * lift, a[1] + along[1] * k - along[0] * w / h * lift];
    }
    /* 그림 안의 비율을 키 둘레 안의 비율로. 그림판이 가운데에서 커져 있는 만큼 옮긴다 */
    const inside = at => at.map((v, i) => (.5 + (v - .5) * View.SWELL - seat.tray[i]) / (seat.tray[i + 2] - seat.tray[i]));
    function press(on) { if (on === down) return; down = on; View.press(O, on); look(on ? 'ㅇ' : ''); }
    /* 빛이 지나가는 키는 마우스를 올린 것처럼 살짝 밝아진다 */
    function graze(at) {
      const i = at ? View.get().keys.findIndex(([x0, y0, x1, y1]) => at[0] > x0 && at[0] < x1 && at[1] > y0 && at[1] < y1) : -1;
      if (i === over) return; if (over >= 0) View.hover(over, false); if (i >= 0) View.hover(i, true); over = i;
    }
    return {
      /* plate: 키가 놓인 그림판, send: 진짜로 누르기, peek: 빈칸에 흐리게 비추기. 빛은 키 둘레(tray)에만 그린다 */
      init(plate, send, peek) { pad = document.createElement('i'); pad.id = 'six-path'; plate.append(pad); light = Site.finger(pad); tap = send; look = peek; },
      /* 방문자가 눌렀다 */
      stop() { idle = -REST; round = 0; if (down) { down = false; View.press(O, false); } graze(null); },
      /* open: 장면이 멈춰 있고 ㅇ이 아직 없다, alone: 아무것도 누르지 않았다 */
      step(dt, open, alone) {
        idle = open ? idle + dt : 0; if (!open) round = 0;
        const t = open ? light.turn(idle) : 0; if (t && !was) round++; was = t;
        const at = t ? path(t) : null, on = t > PRESS[0] && t < PRESS[1];
        if (seat !== View.get()) { seat = View.get(); View.put(pad, seat.tray); }
        light.show(at && inside(at), dt, on); graze(at);
        if (on && !down && alone && round >= REAL) { graze(null); tap(); return; }
        press(on);
      },
      hide() { idle = was = round = 0; press(false); graze(null); light.hide(); }
    };
  })();

  Object.assign(Site.six, { Demo });
})();
