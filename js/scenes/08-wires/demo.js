/* 글자 없는 시범: 빛이 늘어진 전선 하나를 톡 누르면, 그 전선이 제 자리 쪽으로 폴짝 튀었다가 도로 내려앉는다. 꽂힐 자리도 함께 빛난다. 세 번은 보여 주기만 하고,
   그래도 아무도 만지지 않으면 그다음에는 진짜로 꽂고 나머지도 정리한다. 마우스가 지나다니는 것으로는 멈추지 않고, 전선을 잡으면 물러난다.
   빛의 모양은 js/core/finger.js */
(() => {
  'use strict';
  const PRESS = [0.3, 0.42];           // 시범의 어디에서 어디까지 누르고 있나
  const AWAY = 0.62;                   // 빛이 물러나는 때
  const JUMP = [0.36, 0.62];           // 전선이 튀어 오르는 동안. 그 뒤에는 저절로 내려앉는다
  const FAR = 0.42;                    // 제자리까지의 이만큼만 간다. 꽂힌 모습은 먼저 보이지 않는다
  const REST = 2.6;                    // 방문자가 만진 뒤에는 이만큼 더 쉬고 다시 보인다(초)
  const mix = (a, b, k) => a + (b - a) * k;
  const ease = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

  class Demo {
    /* free(): 지금 시범을 보여도 되나, alone(): 저절로 꽂아도 되나, real(): 저절로 꽂기 시작했다 */
    constructor(wires, pad, { free, alone, real }) {
      Object.assign(this, { wires, free, alone, real, light: Site.finger(pad), idle: 0, was: 0, turn: -1, wire: null, from: null });
    }

    /* 처음부터 다시 센다. 방문자가 만졌으면 조금 더 쉰다 */
    again(rest = 0) { this.idle = -rest; }
    touched() { this.again(REST); }
    hide() { this.again(); this.let(); this.wire = null; this.was = 0; this.light.hide(); }
    let() { this.wires.led = null; this.from = null; }

    /* 다음에 눌러 볼 전선 */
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
      const t = free ? this.light.turn(this.idle, true) : 0;
      if (t && !this.was) { this.wire = this.pick(); this.seat = null; }
      this.was = t;
      const w = wires.list.includes(this.wire) && !this.wire.in && !this.wire.fly ? this.wire : null;
      if (!t || !w) { this.let(); this.light.show(null, dt); return; }
      this.light.show(t < AWAY ? this.spot(t, w) : null, dt, t > PRESS[0] && t < PRESS[1]);
      if (t < JUMP[0] || t > JUMP[1]) { this.let(); return; }
      if (this.idle >= Site.finger.ALONE && this.alone()) { this.let(); this.real(); wires.plugIn(w, 520); wires.finish(); return; }
      this.jump(t, w);
    }

    /* 전선이 제자리 쪽으로 튀어 오른다 */
    jump(t, w) {
      const { unit } = this.wires.place;
      this.from ??= { x: w.x, y: w.y };
      const k = ease((t - JUMP[0]) / (JUMP[1] - JUMP[0]));
      this.wires.led = { w, k, x: mix(this.from.x, w.hole.x, k * FAR), y: mix(this.from.y, w.hole.y, k * FAR) - Math.sin(Math.PI * k / 2) * unit * 0.1 };
    }

    /* 빛의 자리: 바깥에서 다가와 플러그의 가운데를 누르고, 그 자리에서 살짝 떠오르며 물러난다. 캔버스 안의 비율로 */
    spot(t, w) {
      const { area: [x0, y0, wide, high], unit } = this.wires.place;
      const tail = this.wires.tail(w);
      if (t < PRESS[0] || !this.seat) this.seat = { x: (w.x + tail.x) / 2, y: (w.y + tail.y) / 2 };
      const come = 1 - ease(t / PRESS[0]);
      const gone = ease((t - PRESS[1]) / (AWAY - PRESS[1]));
      return [(this.seat.x + unit * (0.5 * come + 0.12 * gone) - x0) / wide, (this.seat.y + unit * (0.35 * come + 0.2 * gone) - y0) / high];
    }
  }

  Object.assign(Site.eight, { Demo });
})();
