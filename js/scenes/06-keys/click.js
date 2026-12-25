/* 키캡이 바닥을 치는 소리. 녹음 파일 없이 만든다: 짧은 마찰음 + 낮은 울림 */
(() => {
  'use strict';

  const Click = (() => {
    let ac, noise;
    function ready() {
      if (ac) return ac.state === 'suspended' ? ac.resume() : 0;
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return 0;
      ac = new C(); noise = ac.createBuffer(1, ac.sampleRate * .05, ac.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / d.length * 7);
      return 0;
    }
    function hit(freq, gain, len) {
      if (!ac) return; const t = ac.currentTime, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), o = ac.createOscillator(), h = ac.createGain();
      n.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq * 9; f.Q.value = 1.1; g.gain.value = gain; n.connect(f).connect(g).connect(ac.destination); n.start(t);
      o.frequency.setValueAtTime(freq * 1.5, t); o.frequency.exponentialRampToValueAtTime(freq, t + .03); h.gain.setValueAtTime(gain * .9, t); h.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(h).connect(ac.destination); o.start(t); o.stop(t + len);
    }
    const down = i => { ready(); hit(172 + i * 14, .10, .07); }, up = () => hit(300, .035, .03), on = () => hit(110, .14, .16);
    /* 두꺼운 플라스틱이 카드에 부딪는 소리. 셀수록 크게, 글자마다 높이가 다르다 */
    const knock = (ch, v) => { if (v > 25) hit({ ㅁ: 128, ㅅ: 176, ㅇ: 214 }[ch] || 150, Math.min(.10, v / 2600), .09); };
    /* 쌓인 글자가 한꺼번에 빨려 내려가는 소리 */
    function whoosh() {
      if (!ac) return; const t = ac.currentTime, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), b = ac.createBuffer(1, ac.sampleRate * .6, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      n.buffer = b; f.type = 'bandpass'; f.Q.value = 1.6; f.frequency.setValueAtTime(1500, t); f.frequency.exponentialRampToValueAtTime(190, t + .5); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.07, t + .12); g.gain.exponentialRampToValueAtTime(.0001, t + .56); n.connect(f).connect(g).connect(ac.destination); n.start(t);
    }
    return { down, up, on, knock, whoosh };
  })();

  Object.assign(Site.six, { Click });
})();
