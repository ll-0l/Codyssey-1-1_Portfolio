/* 자람의 밭: 화면을 잘게 나눈 칸마다 얼마나 자랐는지(0~1)를 적어 둔다.
   손이 닿으면 먼저 그릇이 통째로 떠오르고(clay), 기운은 옆 칸으로 번지며 그 위의 세계를 스스로 키운다. */
(() => {
  'use strict';
  let w = 0, h = 0, grown, power, next, reach;
  const api = { data: null, w: 0, h: 0, whole: 0, clay: 0, touched: false };

  api.resize = (cols, { ratio, world: [wx, wy, wrx, wry] }) => {
    w = api.w = cols; h = api.h = Math.round(cols / ratio);
    grown = api.data = new Float32Array(w * h); power = new Float32Array(w * h); next = new Float32Array(w * h);
    reach = Uint8Array.from({ length: w * h }, (_, k) => (((k % w) / w - wx) / wrx) ** 2 + ((Math.floor(k / w) / h - wy) / wry) ** 2 < 1);
    api.whole = api.clay = 0; api.touched = false;
  };

  /* x, y, r: 칸 단위. 가까울수록 세게 */
  api.touch = (x, y, r, amount) => {
    api.touched = true;
    const x0 = Math.max(0, Math.floor(x - r * 2)), x1 = Math.min(w - 1, Math.ceil(x + r * 2));
    const y0 = Math.max(0, Math.floor(y - r * 2)), y1 = Math.min(h - 1, Math.ceil(y + r * 2));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const d = ((i - x) ** 2 + (j - y) ** 2) / (r * r), k = j * w + i;
      power[k] = Math.min(1, power[k] + amount * Math.exp(-d * 1.6));
    }
  };

  /* push: 지금 문지르고 있으면 1 */
  api.step = (dt, push) => {
    if (!api.touched) return;
    api.clay = Math.min(1, api.clay + dt * (push ? .62 : .34));
    const free = Math.max(0, (api.clay - .85) / .15);
    const a = Math.min(.24, dt * 3.5);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = j * w + i, l = i ? k - 1 : k, r = i < w - 1 ? k + 1 : k, u = j ? k - w : k, d = j < h - 1 ? k + w : k;
      next[k] = power[k] + a * (power[l] + power[r] + power[u] + power[d] - 4 * power[k]) + dt * .10 * power[k] * (1 - power[k]);
    }
    [power, next] = [next, power];
    let sum = 0, n = 0;
    for (let k = 0; k < grown.length; k++) {
      grown[k] = Math.min(1, grown[k] + dt * .52 * free * power[k]);
      if (reach[k]) { sum += grown[k]; n++; }
    }
    api.whole = sum / n;
    /* 거의 다 자라면 남은 곳도 마저 자란다 */
    if (api.whole > .72) for (let k = 0; k < grown.length; k++) grown[k] = Math.min(1, grown[k] + dt * .35);
  };

  api.fill = v => { grown.fill(v); power.fill(v); api.touched = v > 0; api.whole = api.clay = v; };
  /* 스크롤이 바라는 만큼(v)까지는 자라 있게 한다. raise: 그릇이 떠오르는 데 쓰는 몫, most: 한 번에 자랄 수 있는 양 */
  api.lift = (v, raise, most) => {
    api.touched = true;
    api.clay = Math.max(api.clay, Math.min(1, v / raise, api.clay + most / raise));
    const to = api.clay < 1 ? 0 : (v - raise) / (1 - raise);
    for (let k = 0; k < grown.length; k++) if (grown[k] < to) { grown[k] = Math.min(to, grown[k] + most); power[k] = Math.max(power[k], .15); }
  };
  /* 온 자리가 함께 깨어나 스스로 다 자란다 */
  api.wake = () => { api.touched = true; power.fill(1); };
  /* 다시 그릇으로 가라앉는다. 다 가라앉으면 true */
  api.sink = v => {
    api.touched = false; power.fill(0); let most = 0;
    for (let k = 0; k < grown.length; k++) { grown[k] = Math.max(0, grown[k] - v); most = Math.max(most, grown[k]); }
    if (most <= .3) api.clay = Math.max(0, api.clay - v);
    api.whole = most; return api.clay <= 0;
  };
  Site.seven.growth = api;
})();
