/* 전선을 집고 꽂는 소리, 전구가 켜지는 소리, 유리가 걷힐 때의 "팟!". 녹음 없이 숫자로 만든다.
   나머지 소리는 녹음한 것이라 audio/touch에 있다 */
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const note = (n) => 440 * 2 ** ((n - 69) / 12);          // 피아노 건반의 번호를 높이로
  const dice = (seed) => {                                  // 늘 같은 순서로 나오는 주사위
    let s = seed * 2654435761 >>> 0;
    return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  };

  const make = (rate) => {
    const blank = (sec) => new Float32Array(Math.ceil(sec * rate));
    /* 울림: [높이(Hz), 잦아드는 때(초), 크기]. at초에 두드린다. soft는 두드리는 것이 무를수록 길다(초) */
    const ring = (out, at, modes, { gain = 1, soft = 0.0006, bend = 0, off = 0 } = {}) => {
      const from = Math.round(at * rate);
      modes.forEach(([f, d, a], i) => {
        const long = Math.min(out.length - from, Math.ceil(d * 7 * rate));
        let phase = off * i;
        for (let n = 0; n < long; n += 1) {
          const t = n / rate;
          phase += TAU * f * (1 + bend * Math.exp(-t / 0.012)) / rate;
          out[from + n] += gain * a * Math.sin(phase) * Math.exp(-t / d) * (1 - Math.exp(-t / soft));
        }
      });
      return out;
    };
    /* 마찰: 부딪는 순간의 짧은 잡음. low와 high 사이만 남긴다 */
    const rub = (out, at, sec, low, high, gain, luck, curve = 6) => {
      const from = Math.round(at * rate);
      const long = Math.min(out.length - from, Math.ceil(sec * rate));
      const [a, b] = [1 - Math.exp(-TAU * high / rate), 1 - Math.exp(-TAU * low / rate)];
      let x = 0, y = 0, z = 0;
      for (let n = 0; n < long; n += 1) {
        x += (luck() * 2 - 1 - x) * a;
        y += (x - y) * a;
        z += (y - z) * b;
        out[from + n] += (y - z) * gain * Math.exp(-n / long * curve) * Math.min(1, n / (0.0004 * rate));
      }
      return out;
    };
    /* 책상과 통에 되울리는 아주 짧은 메아리. 이것이 없으면 소리가 허공에 뜬다 */
    const room = (out, size = 1, wet = 0.3) => {
      const dry = out.slice();
      [[0.0037, 0.5], [0.0071, 0.42], [0.0113, 0.34], [0.0179, 0.26], [0.0267, 0.18], [0.0391, 0.12]].forEach(([d, g]) => {
        const k = Math.round(d * size * rate);
        let low = 0;
        for (let n = k; n < out.length; n += 1) { low += (dry[n - k] - low) * 0.32; out[n] += low * g * wet; }
      });
      return out;
    };
    /* 가장 큰 곳을 top에 맞추고, 끝을 조용히 닫는다 */
    const level = (out, top) => {
      let most = 1e-6;
      out.forEach((v) => { most = Math.max(most, Math.abs(v)); });
      const end = Math.round(0.01 * rate);
      for (let n = 0; n < out.length; n += 1) out[n] *= top / most * Math.min(1, (out.length - n) / end);
      return out;
    };
    const jig = (luck, much) => 1 + (luck() * 2 - 1) * much;
    const shift = (modes, k, luck, much = 0.02) => modes.map(([f, d, a]) => [f * k * jig(luck, much), d * jig(luck, 0.12), a * jig(luck, 0.18)]);

    /* 전기가 전선을 타고 올라가(current) 깜빡이다(flicker) 켜진다(glow). 박자는 js/scenes/08-wires/main.js의 light()와 같고, pace는 거기서처럼 걸리는 시간의 배수다.
       시안에서는 한 줄로 이어진 소리였다. 셋을 더하면 그때와 같도록 같은 배수(SIZE)로 맞춘다 */
    const SIZE = 0.298;
    const close = (out) => { const end = Math.round(0.01 * rate); for (let n = 0; n < out.length; n += 1) out[n] *= SIZE * Math.min(1, (out.length - n) / end); return out; };
    const bell = (out, at, n, gain, long) => ring(out, at, [[note(n), long, 1], [note(n) * 2.003, long * 0.55, 0.26], [note(n) * 3.98, long * 0.22, 0.2], [note(n) * 9.1, long * 0.05, 0.07]], { gain, soft: 0.0012 });
    return {
      /* 유리가 걷히는 순간의 "팟". 물방울이 터질 때처럼 높이가 빠르게 튀어 오르고, 얇은 유리가 살짝 울린다 */
      pop: () => {
        const out = blank(0.5);
        const luck = dice(77);
        let phase = 0;
        for (let n = 0; n < 0.09 * rate; n += 1) { const t = n / rate; phase += TAU * (note(63) + (note(82) - note(63)) * (1 - Math.exp(-t / 0.014))) / rate; out[n] += 0.9 * Math.sin(phase) * Math.exp(-t / 0.02) * (1 - Math.exp(-t / 0.0008)); }
        rub(out, 0, 0.03, 1800, 9000, 0.5, luck, 7);
        ring(out, 0.004, [[note(87), 0.09, 0.16], [note(94), 0.07, 0.12], [note(99) * 1.5, 0.03, 0.05]]);
        return level(room(out, 1.6, 0.35), 0.5);
      },
      /* 플러그를 집는다, 뽑는다, 꽂는다 */
      grab: (seed) => { const luck = dice(seed + 170); const out = blank(0.14); rub(out, 0, 0.006, 700, 3000, 0.5, luck); ring(out, 0, shift([[330, 0.014, 0.8], [690, 0.010, 0.6], [1500, 0.005, 0.3]], 1, luck, 0.04)); return level(room(out, 1, 0.4), 0.24); },
      plug: (i) => {
        const luck = dice(i + 210); const out = blank(0.8);
        rub(out, 0, 0.045, 900, 3600, 0.24, luck, 2);                                                  // 구멍 속으로 스윽
        ring(out, 0.045, shift([[150, 0.034, 0.9], [310, 0.024, 0.9], [720, 0.012, 0.6]], 1, luck), { bend: 0.1 });       // 쑥 들어가 앉고
        rub(out, 0.052, 0.006, 2000, 7000, 0.8, luck); ring(out, 0.052, [[2480, 0.010, 0.5], [4100, 0.007, 0.35]]);       // 쇠가 딸깍 물린다
        ring(out, 0.055, [[note([75, 79, 82, 87][i % 4]), 0.16, 0.16], [note([75, 79, 82, 87][i % 4]) * 2.76, 0.05, 0.05]]);
        return level(room(out, 1.4, 0.4), 0.5);
      },
      current: (pace) => {
        const long = 0.72 * pace;
        const out = blank(long + 0.2);
        let phase = 0;
        for (let n = 0; n < long * rate; n += 1) { const t = n / rate / long; phase += TAU * (150 + 620 * t * t) / rate; out[n] += (Math.sin(phase) + 0.4 * Math.sin(phase * 2.01)) * 0.13 * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 1.4 * (0.8 + 0.2 * Math.sin(TAU * 60 * n / rate)); }
        return close(room(out, 3, 0.35));
      },
      flicker: (pace) => {
        const out = blank(0.52 * pace + 0.3);
        const luck = dice(340);
        [0, 0.16, 0.46, 0.58, 0.72].forEach((t, i) => { const at = t * 0.52 * pace; rub(out, at, 0.004, 2500, 9000, 0.24 + i * 0.03, luck); ring(out, at, [[3150, 0.02, 0.12], [5200, 0.012, 0.08]]); });
        return close(room(out, 3, 0.35));
      },
      glow: () => {
        const out = blank(3.6);
        [[51, 0.55], [58, 0.42], [63, 0.4], [67, 0.42], [74, 0.26], [82, 0.16]].forEach(([n, g], i) => ring(out, i * 0.012, [[note(n), 0.95, 1], [note(n) * 2, 0.5, 0.2]], { gain: g, soft: 0.06 }));
        bell(out, 0, 87, 0.5, 0.6);
        return close(room(out, 3, 0.35));
      }
    };
  };
  const kits = new Map();                  // 소리 길의 촘촘함(rate)마다 한 벌
  Site.synth = (rate) => { if (!kits.has(rate)) kits.set(rate, make(rate)); return kits.get(rate); };
})();
