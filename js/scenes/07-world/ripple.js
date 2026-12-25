/* 연못의 물결: 네모 판 위의 파동. 손이 스치면 일렁이고 스스로 잔잔해진다. */
(() => {
  'use strict';
  const N = 96; let now = new Float32Array(N * N), old = new Float32Array(N * N), acc = 0;
  const api = { N, data: now, energy: 0 };
  /* u, v: 연못 안의 자리(-1~1) */
  api.drop = (u, v, size, force) => {
    const x = (u * .5 + .5) * N, y = (v * .5 + .5) * N, r = size * N * .5, m = Math.ceil(r * 2);
    for (let j = Math.max(1, y - m | 0); j < Math.min(N - 1, y + m); j++) for (let i = Math.max(1, x - m | 0); i < Math.min(N - 1, x + m); i++)
      now[j * N + i] += force * Math.exp(-((i - x) ** 2 + (j - y) ** 2) / (r * r));
  };
  function once() {
    let e = 0;
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
      const k = j * N + i, q = (i / N * 2 - 1) ** 2 + (j / N * 2 - 1) ** 2;
      if (q > 1) { old[k] = 0; continue; }
      const v = ((now[k - 1] + now[k + 1] + now[k - N] + now[k + N]) * .5 - old[k]) * .985;
      old[k] = v; e += v * v;
    }
    [now, old] = [old, now]; api.data = now; api.energy = Math.sqrt(e / (N * N));
  }
  api.step = dt => { acc = Math.min(acc + dt, .05); while (acc > 1 / 90) { once(); acc -= 1 / 90; } };
  api.still = () => { now.fill(0); old.fill(0); api.energy = 0; };
  Site.seven.ripple = api;
})();
