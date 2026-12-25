/* 손에 닿는 소리: 딸깍, 덜컥, 사르륵. 누른 순간에만 난다 */
Site.ending.SOUND = (() => {
  'use strict';
  let c = null,
    nb = null;
  const wake = () => {
    if (!c) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return null;
      c = new A();
      nb = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (c.state !== 'running') c.resume();
    return c;
  };
  const noise = (t, f, q, v, len) => {
    const s = c.createBufferSource(),
      b = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = nb;
    b.type = 'bandpass';
    b.frequency.value = f;
    b.Q.value = q;
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0004, t + len);
    s.connect(b);
    b.connect(g);
    g.connect(c.destination);
    s.start(t, Math.random() * 0.5, len + 0.02);
  };
  const thud = (t, f, v, len) => {
    const o = c.createOscillator(),
      g = c.createGain();
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.5, t + len);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0004, t + len);
    o.connect(g);
    g.connect(c.destination);
    o.start(t);
    o.stop(t + len + 0.02);
  };
  const go =
    (f) =>
    (...a) => {
      if (wake()) f(c.currentTime + 0.004, ...a);
    };
  return {
    wake,
    tick: go((t) => noise(t, 3600, 2.2, 0.1, 0.03)),
    click: go((t) => {
      noise(t, 2600, 1.4, 0.28, 0.035);
      thud(t, 210, 0.16, 0.06);
    }),
    seat: go((t) => {
      noise(t, 900, 0.8, 0.34, 0.07);
      thud(t, 120, 0.34, 0.12);
      noise(t + 0.05, 2400, 1.6, 0.16, 0.03);
    }),
    shut: go((t) => {
      noise(t, 1500, 0.9, 0.32, 0.06);
      thud(t, 150, 0.3, 0.1);
      noise(t + 0.028, 3200, 2, 0.16, 0.03);
    })
  };
})();
