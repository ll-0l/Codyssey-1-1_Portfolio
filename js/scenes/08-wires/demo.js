/* 글자 없는 시범: 빛이 늘어진 전선 하나를 잡아 제자리 앞까지 끌고 갔다가 놓는다. 한 번은 보여 주기만 하고,
   그래도 아무도 만지지 않으면 두 번째에는 진짜로 꽂고 나머지도 정리한다. 마우스가 지나다니는 것으로는 멈추지 않고, 전선을 잡으면 물러난다.
   빛의 모양은 js/core/finger.js */
(() => {
  'use strict';
  const GRAB = 0.2;                    // 시범의 어디쯤에 전선을 잡나
  const REACH = 0.74;                  // 제자리 앞에 닿는 때
  const LEAVE = 0.86;                  // 놓는 때
  const REAL = 2;                      // 몇 번째에 진짜로 꽂나
  const GAP = Site.finger.FREE[8];     // 첫 시범이 끝나고 진짜로 꽂으러 오기까지, 방문자가 직접 꽂아 볼 틈(초)
  const AGAIN = 6;                     // 저절로 꽂지 않을 때 다시 보여 주기까지(초)
  const REST = 2.6;                    // 방문자가 만진 뒤에는 이만큼 더 쉬고 다시 보인다(초). 쉰 만큼 GAP에서 빼므로 진짜로 꽂으러 오는 때는 finger.js의 ALONE 그대로다
  const mix = (a, b, k) => a + (b - a) * k;
  const ease = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

  class Demo {
    /* free(): 지금 시범을 보여도 되나, alone(): 저절로 꽂아도 되나, real(): 저절로 꽂기 시작했다 */
    constructor(wires, pad, { free, alone, real }) {
      Object.assign(this, { wires, free, alone, real, light: Site.finger(pad), idle: 0, rest: 0, round: 0, was: 0, turn: -1, wire: null, from: null });
    }

    /* 처음부터 다시 센다. 방문자가 만졌으면 조금 더 쉰다 */
    again(rest = 0) { this.idle = -rest; this.rest = rest; this.round = 0; }
    touched() { this.again(REST); }
    hide() { this.again(); this.let(); this.wire = null; this.was = 0; this.light.hide(); }
    let() { this.wires.led = null; this.from = null; }

    /* 다음에 끌어 볼 전선 */
    pick() {
      const loose = this.wires.list.filter((w) => !w.in && !w.fly);
      this.turn += 1;
      return loose[this.turn % loose.length] ?? null;
    }

    step(dt) {
      const { wires } = this;
      if (wires.held) this.touched();
      const free = this.free() && !wires.held;
      if (free) this.idle += dt; else if (!wires.held) this.again();
      const t = free ? this.light.turn(this.idle, this.alone() ? GAP - this.rest : AGAIN) : 0;
      if (t && !this.was) { this.round += 1; this.wire = this.pick(); }
      this.was = t;
      const w = wires.list.includes(this.wire) ? this.wire : null;
      if (!t || !w || t > LEAVE) { this.let(); this.light.show(null, dt); return; }
      this.light.show(this.spot(t, w), dt, t > GRAB);
      if (w.in || w.fly || t < GRAB) return;
      this.drag(t, w);
      if (t > REACH && this.round >= REAL && this.alone()) { this.let(); this.real(); wires.plugIn(w, 260); wires.finish(); }
    }

    /* 전선을 제자리 앞까지 살짝 들린 길로 끈다 */
    drag(t, w) {
      const { unit, side } = this.wires.place;
      this.from ??= { x: w.x, y: w.y };
      const k = ease((t - GRAB) / (REACH - GRAB));
      const goal = { x: w.hole.x + (side ? unit * 0.2 : 0), y: w.hole.y + (side ? 0 : unit * 0.2) };
      this.wires.led = { w, k, x: mix(this.from.x, goal.x, k), y: mix(this.from.y, goal.y, k) - Math.sin(Math.PI * k) * unit * 0.12 };
    }

    /* 빛의 자리: 바깥에서 다가와 플러그의 가운데에 앉고, 그 뒤로는 플러그와 함께 간다. 캔버스 안의 비율로 */
    spot(t, w) {
      const { area: [x0, y0, wide, high], unit } = this.wires.place;
      const tail = this.wires.tail(w);
      const come = 1 - ease(t / GRAB);
      return [((w.x + tail.x) / 2 + unit * 0.5 * come - x0) / wide, ((w.y + tail.y) / 2 + unit * 0.35 * come - y0) / high];
    }
  }

  Object.assign(Site.eight, { Demo });
})();
