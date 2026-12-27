/* 글자 없는 시범: 빛이 첫 키부터 차례로 드르륵 누르며 내려가다가, 마지막 ㅇ에는 통 튀어 올라 내려앉으며 누른다.
   보여 주기만 하고 진짜로 치지는 않는다. 조금 쉬었다가 한 번 더 보여 주고, 그래도 아무도 만지지 않으면(main.js의 HELP) 빛이 ㅇ만 진짜로 눌러 준다(give).
   마우스가 지나다니는 것으로는 멈추지 않고, 키를 누르면 물러난다. 빛의 모양은 js/core/finger.js */
(() => {
  'use strict';
  const { LETTERS, View } = Site.six;
  const LONG = 3;                      // 시범 한 번의 길이(초). finger.js의 LONG과 같다
  const AGAIN = 4;                     // 첫 시범이 끝나고 다음 시범까지, 방문자가 눌러 볼 틈(초)
  const REST = 2;                      // 방문자가 만진 뒤에는 이만큼 더 쉬고 다시 보인다(초)
  /* 누르고 있는 동안 [키, 부터, 까지](초). ㅇ은 한 번 닿고, 통 튀었다가 다시 내려앉아 지그시 누른다 */
  const PRESS = [[0, .5, .66], [1, .76, .92], [2, 1.46, 1.58], [2, 1.96, 2.4]];
  /* 빛이 지나는 길 [부터, 까지(초), 어느 키에서, 어느 키로, 튀어 오르는 높이(키 높이의 배수)]. 사이에는 그 자리에 머문다 */
  const ROAD = [[0, .5, -1, 0, 0], [.6, .76, 0, 1, .14], [.88, 1.46, 1, 2, .95], [1.54, 1.96, 2, 2, .55]];
  const GIVE = [.95, 2.08];            // 진짜로 누를 때: 길의 여기서부터 나타나, ㅇ을 지그시 누른 이때 글자가 나온다(초)
  const AWAY = [2.5, LONG];            // 다 누르고 물러나는 동안
  const clamp = x => Math.min(1, Math.max(0, x)), ease = t => { const x = clamp(t); return x * x * (3 - 2 * x); };
  const middle = ([x0, y0, x1, y1]) => [(x0 + x1) / 2, (y0 + y1) / 2];

  const Demo = (() => {
    let light, look, pad, seat, idle = 0, down = -1, over = -1, busy = false, real = 0, send = null;   // real: 진짜로 누르러 가는 길의 어디쯤(초), send: 그때 글자를 넣는 일
    /* 그림 안의 비율. 튀어 오른 높이는 늘 화면 위쪽이다. 키가 위아래로 놓인 화면에서는 옆으로도 살짝 휘어, 튀는 길이 누르는 길과 겹치지 않는다 */
    function path(s) {
      const { keys, w, h } = View.get(), K = keys.map(middle), tall = (K[2][1] - K[0][1]) * h > (K[2][0] - K[0][0]) * w;
      const [wide, high] = [keys[2][2] - keys[2][0], keys[2][3] - keys[2][1]], [from, to, a, b, hop] = ROAD.findLast(([t]) => s >= t), u = clamp((s - from) / (to - from));
      const k = a + (b - a) * (a < 0 ? ease(u) : u), up = 4 * hop * u * (1 - u), i = Math.min(1, Math.max(0, Math.floor(k))), gone = ease((s - AWAY[0]) / (AWAY[1] - AWAY[0]));
      const at = [0, 1].map(n => K[i][n] + (K[i + 1][n] - K[i][n]) * (k - i)), aside = tall ? .5 * up - .45 * (k < 0 ? k * k : 0) + .2 * gone : .2 * gone, rise = up + (tall ? 0 : .5 * (k < 0 ? k * k : 0)) + .16 * gone;
      return [at[0] + aside * wide, at[1] - rise * high];
    }
    /* 그림 안의 비율을 키 둘레 안의 비율로. 그림판이 가운데에서 커져 있는 만큼 옮긴다 */
    const inside = at => at.map((v, i) => (.5 + (v - .5) * View.SWELL - seat.tray[i]) / (seat.tray[i + 2] - seat.tray[i]));
    function press(i) { if (i === down) return; if (down >= 0) View.press(down, false); if (i >= 0) View.press(i, true); down = i; look(LETTERS[i] || ''); }
    /* 빛이 지나가는 키는 마우스를 올린 것처럼 살짝 밝아진다 */
    function graze(at) {
      const i = at ? View.get().keys.findIndex(([x0, y0, x1, y1]) => at[0] > x0 && at[0] < x1 && at[1] > y0 && at[1] < y1) : -1;
      if (i === over) return; if (over >= 0) View.hover(over, false); if (i >= 0) View.hover(i, true); over = i;
    }
    return {
      /* 지금 시범을 보이는 중인가 */
      get busy() { return busy; },
      /* plate: 키가 놓인 그림판, peek: 빈칸에 흐리게 비추기. 빛은 키 둘레(tray)에만 그린다 */
      init(plate, peek) { pad = document.createElement('i'); pad.id = 'six-path'; plate.append(pad); light = Site.finger(pad); look = peek; },
      /* 방문자가 만졌다 */
      stop() { idle = -REST; real = 0; send = null; if (down >= 0) { View.press(down, false); down = -1; } graze(null); },
      /* 방문자가 누르려고 다가왔다. 이만큼은(초) 시범도 쉰다 */
      pause(long) { if (!busy) idle = -long; },
      /* 빛이 와서 ㅇ을 진짜로 누른다. done: 눌린 순간에 할 일. 그 전에 방문자가 만지면 그만둔다 */
      give(done) { real = GIVE[0]; send = done; busy = true; },
      /* open: 장면이 멈춰 있고 ㅇ이 아직 없다 */
      step(dt, open) {
        idle = open ? idle + dt : 0;
        if (real) real = real + dt < LONG ? real + dt : 0;
        if (send && real >= GIVE[1]) { const [done, s] = [send, real]; done(); real = s; send = null; }      // 글자가 나오면 stop이 불리지만, 빛은 하던 대로 물러난다
        const s = real || (open ? light.turn(idle, AGAIN) * LONG : 0), at = s ? path(s) : null, now = at ? PRESS.find(([, from, to]) => s > from && s < to) : null; busy = !!at;
        if (seat !== View.get()) { seat = View.get(); View.put(pad, seat.tray); }
        light.show(at && inside(at), dt, !!now); graze(at); press(now ? now[0] : -1);
      },
      hide() { idle = real = 0; send = null; busy = false; press(-1); graze(null); light.hide(); }
    };
  })();

  Object.assign(Site.six, { Demo });
})();
