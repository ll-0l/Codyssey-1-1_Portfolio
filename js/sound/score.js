/* 장면마다 어떤 소리를 낼지 적어 두는 곳. 시안을 듣고 고른 소리다.
   그 물건의 실제 녹음이 앞에 나오고, 완성되는 순간에만 하프와 현악이 받는다. 높이가 있는 소리는 모두 배경음악(솜구름)과 같은 내림마장조다.
   levels는 장면마다 들리는 크기를 재서 맞춘 값이다. 만지는 소리끼리 같고, 완성되는 소리(done, catch, things, parts)는 그보다 뚜렷하게 크다. 소리를 바꾸면 다시 잰다 */
(() => {
  'use strict';
  const { play, strike, sing, made, ring, run, tide, note, pick, between, clamp, rate } = Site.feel.kit;
  const HARP = [58, 63, 65, 67, 70, 72, 75, 77, 79, 82, 84, 87, 89, 91, 94];
  const near = (pan, much) => clamp(pan + between(-much, much), -1, 1);

  /* 저을 때: 반 바퀴마다 물이 한 번 휘감기고, 한 바퀴쯤마다 숟가락이 잔에 닿는다 */
  const stir = (cup, bright) => (v, dt, pan, state, turn) => {
    state.half = (state.half ?? 0.4) + turn * 2;
    state.full = (state.full ?? 0.3) + turn;
    if (state.half > 1 && v > 0.06) { state.half = 0; play('swirl', { gain: 0.12 + 0.3 * v, rate: between(0.72, 0.86) + 0.16 * v, pan, soft: 0.05, wet: 0.05, high: 2200 + 2600 * v }); }
    if (state.full > 1 && v > 0.16) { state.full = between(-0.25, 0.2); play(cup, { gain: (0.14 + 0.24 * v) * bright, rate: between(0.97, 1.05), pan: near(pan, 0.15), wet: 0.16 }); }
    if (Math.random() < (1.2 + 9 * v) * dt) play('drop', { gain: between(0.09, 0.2) + 0.14 * v, rate: between(0.9, 1.25), pan: near(pan, 0.35), wet: 0.12 });
  };
  /* 손이 간 만큼(way)마다 한 번. every는 가장 빠를 때 1초에 몇 번 */
  const beat = (state, much, every, call) => { state.way = (state.way ?? 0.75) + much * every; if (state.way >= 1) { state.way = between(-0.15, 0.15); call(); } };
  /* 조각이 부딪히는 소리. box: [녹음, 섞이는 몫], many: 가장 빠를 때 1초에 몇 번, size: 크기 */
  const clatter = (box, many, size) => {
    const all = box.flatMap(([name, share]) => Array(share).fill(name));
    const tap = (gain, pan, wait) => play(all[pick(all.length)], { gain, pan, wait, rate: between(0.9, 1.12), wet: 0.1, sky: 0.3 });
    return (v, dt, pan, state) => beat(state, v * dt, many, () => {
      const loud = size * between(0.35, 1) ** 2 * (0.4 + 0.6 * v);
      tap(loud, near(pan, 0.3), 0);
      for (let n = pick(4), wait = 0; n > 0; n -= 1) { wait += between(0.018, 0.075); tap(loud * between(0.15, 0.5), near(pan, 0.45), wait); }
    });
  };
  /* 흙을 쥐었다 놓는 소리 */
  const knead = (many, size) => (v, dt, pan, state) => beat(state, v * dt, many, () => play('squash', { gain: size * between(0.5, 1) * (0.5 + 0.5 * v), rate: between(0.86, 1.1), pan: near(pan, 0.2), wet: 0.04 }));

  /* 3번: 물건이 컵에서 뿅 튀어나온다. 음이 휘어 오르는 나무 건반에 작은 종이 따라 울고, 물건이 내려앉을 때(0.55초 뒤) 그 물건의 소리가 작게 톡 난다 */
  const hop = (v, n, pan, call) => [v, (wait) => { ring('hop', n, { gain: (0.495 + 0.0046 * (n - 72)) * between(0.94, 1.05), pan, wait, far: 0.45 }); call({ pan, wait: wait + 0.55, wet: 0.25 }); }];
  /* 완성되는 마지막 음. 낮은 음부터 거의 한꺼번에 눌러, 한 음이 아니라 두꺼운 화음으로 들린다 */
  const full = (wait, notes, gain) => notes.forEach((n, i) => ring('harp', n, { gain: gain * (1 - i * 0.06), pan: (i / (notes.length - 1) - 0.5) * 0.9, wait: wait + i * 0.014, far: 1.1 }));
  const part = (v, n, pan, call) => [v, (wait) => { ring('harp', n, { gain: 0.12, pan, wait, far: 0.8 }); call({ pan, wait, wet: 0.25 }); }];

  let last = 0;                             // 바로 앞에 키를 누른 때
  const PITCH = [0.965, 1, 1.035];          // ㅁ, ㅅ, ㅇ

  Site.feel.learn({
    levels: {
      glass: 1.25, clay: 1.17, stir: 1.27, pencil: 2.55, strap: 7.8, world: 2, 'done.glass': 1.6, 'done.clay': 2.9, catch: 1.5,
      key: 0.92, land: 3.3, 'done.keys': 0.75, 'done.world': 1.15, pat: 3.3, hold: 5.4, grab: 2.2, plug: 1.44, current: 2.5, flicker: 2.6, glow: 0.68, 'done.fairies': 1.05,
      fill: 2, things: 1, parts: 1.3
    },

    hits: {
      /* 1번: 유리가 걷히는 순간의 "팟!". 한 번 터지고, 그 여운이 넓게 번지며 배경음악에 자리를 내준다 */
      pop() {
        strike(made('pop', () => Site.synth(rate()).pop()), { gain: 0.62, wet: 0.2, sky: 0.5 });
        ['chunk', 'chip', 'chip'].forEach((name, i) => play(name, { gain: 0.24 - i * 0.05, rate: 1.02 + i * 0.08, pan: [0, -0.3, 0.35][i], wait: i * 0.013, sky: 0.7 }));
        [63, 70, 75, 82, 87].forEach((n, i) => ring('harp', n, { gain: 0.13 - i * 0.01, pan: -0.3 + i * 0.15, wait: 0.012 + i * 0.012, far: 1.2 }));
        [87, 94, 99, 103].forEach((n, i) => ring('glock', n, { gain: 0.06 - i * 0.008, pan: 0.4 - i * 0.27, wait: 0.03 + i * 0.055, far: 1.3 }));
        tide('halo', { gain: 0.5, up: 0.16, hold: 0.5, down: 3.6, wait: 0.02, from: 1400, to: 6500 });
      },
      /* 밀려난 조각이 멀리 흩어지며 잦아든다 */
      'done.glass'() {
        Site.feel.hit('pop');
        const box = ['chunk', 'chunk', 'chip'];
        for (let i = 0, wait = 0; i < 30; i += 1) { const k = i / 30; wait += between(0.012, 0.03) + k * 0.085; play(box[pick(box.length)], { gain: 0.36 * (1 - k) ** 1.1 * between(0.4, 1), rate: between(0.92, 1.15), pan: (i % 2 ? 1 : -1) * between(0.1, 0.35 + 0.6 * k), wait, wet: 0.08, sky: 0.35 + 0.9 * k }); }
      },
      /* 2번: 흙에 손을 댈 때, 그리고 그릇이 다 올라온 순간. 손바닥으로 두 번 다독이고 하프가 낮게 받는다 */
      pat: ({ pan = 0 }) => play('pat', { gain: 0.2, pan, rate: between(0.92, 1.06), wet: 0.06 }),
      'done.clay'() {
        play('squash', { gain: 0.26, rate: 0.84, wet: 0.05 });
        [0.24, 0.46].forEach((wait, i) => { play('pat', { gain: 0.34 - i * 0.08, rate: 0.96 + i * 0.06, pan: i ? 0.12 : -0.12, wait, wet: 0.08 }); play('squash', { gain: 0.08, rate: 1.05, wait: wait + 0.03 }); });
        run('harp', [58, 63, 67, 70, 75], 0.13, 0.1, { wait: 0.6, wide: 0.3, far: 0.8 });
      },
      /* 5번: 손잡이를 쥔 순간과, 아이 손이 붙잡은 순간. 하프가 올라간 끝에서 아이가 기쁘게 웃는다 */
      hold: () => play('leather', { gain: 0.1, wet: 0.06 }),
      catch() {
        play('latch', { gain: 0.12, rate: 0.92, wet: 0.12 });
        run('harp', [58, 63, 67, 70, 75], 0.17, 0.07, { wait: 0.1, wide: 0.3 });
        full(0.45, [58, 63, 70, 75, 79], 0.1);
        tide('dawn', { gain: 0.5, up: 0.5, hold: 0.5, down: 2.6, wait: 0.05, from: 700, to: 3600 });
        play('laugh', { gain: 0.42, wait: 0.46, pan: 0.1, wet: 0.08, sky: 0.22 });
      },
      /* 6번: 키를 누르고 뗄 때. 빠르게 이어 치면 손끝이 가볍다 */
      key({ i = 1, way = 'down' }) {
        const now = performance.now();
        const quick = way === 'down' && now - last < 130;
        if (way === 'down') last = now;
        play(`key-clear-${way}`, { gain: 0.7 * between(0.88, 1.05) * (quick ? 0.8 : 1), rate: PITCH[i] * between(0.99, 1.01), pan: (i - 1) * 0.22, wet: 0.05 });
      },
      /* 글자가 휴대폰 위에 떨어져 부딪는 소리. power: 부딪힌 세기 */
      land: ({ power = 0 }) => play('wood', { gain: 0.05 + 0.1 * clamp(power / 260), rate: between(0.95, 1.1), wet: 0.06 }),
      /* 도각도각 치던 소리가 그대로 음이 되어 또르르 올라간다. 앞의 네 음은 키 소리를 업고, 간격이 점점 좁아지다가 화면이 켜지듯 환해진다 */
      'done.keys'() {
        let wait = 0;
        [63, 67, 70, 72, 77, 79, 82, 84].forEach((n, i) => {
          const pan = -0.35 + i * 0.1;
          if (i < 4) play('key-clear-down', { gain: 0.55 * (1 - i * 0.2), rate: 1 + i * 0.03, pan, wait, wet: 0.05 });
          ring('marimba', n, { gain: 0.1 + i * 0.006, pan, wait, far: 0.35 + i * 0.06 });
          if (i > 5) ring('glock', n, { gain: 0.02 * (i - 5), pan: -pan, wait, far: 1 });      // 끝으로 갈수록 유리빛이 섞인다
          wait += 0.112 - i * 0.008;
        });
        [[63, 0.2, -0.15], [70, 0.16, 0.15], [87, 0.2, 0.1]].forEach(([n, gain, pan]) => ring('marimba', n, { gain, pan, wait, far: 0.9 }));      // 낮은 음이 아래를 받쳐 마지막이 두껍다
        full(wait, [58, 63, 70, 75, 79, 82], 0.15);
        [[87, 0.07, 0.1], [94, 0.08, 0.35], [99, 0.055, -0.35]].forEach(([n, gain, pan], i) => ring('glock', n, { gain, pan, wait: wait + i * 0.085, far: 1.1 }));
        tide('dawn', { gain: 0.95, up: wait, hold: 0.9, down: 3, from: 500, to: 5600 });
      },
      /* 7번: 세계가 다 핀 순간 */
      'done.world'() {
        tide('dawn', { gain: 0.95, up: 0.9, hold: 1.7, down: 4.4, from: 900, to: 5600 });
        run('harp', [58, 63, 70, 75, 79, 82, 87], 0.17, 0.13, { wait: 0.2 });
        full(1.12, [58, 63, 70, 75, 82, 87], 0.16);
        [87, 94].forEach((n, i) => ring('glock', n, { gain: 0.05, wait: 1.16 + i * 0.09, pan: i ? 0.3 : -0.3, far: 1.2 }));
        [94, 99].forEach((n, i) => ring('dust', n, { gain: 0.07, wait: 1.5 + i * 0.3, pan: i ? 0.5 : -0.5 }));
      },
      /* 8번: 전선을 집고 꽂을 때, 그리고 전기가 올라가 깜빡이다 켜질 때. 녹음 없이 숫자로 만든다(synth.js) */
      grab: ({ i = 0, pan = 0 }) => strike(made(`grab${i}`, () => Site.synth(rate()).grab(i)), { gain: 0.7, pan }),
      plug: ({ i = 0, pan = 0 }) => strike(made(`plug${i}`, () => Site.synth(rate()).plug(i)), { gain: 0.7, pan }),
      current: ({ pace = 1, pan = 0 }) => strike(made(`current${pace}`, () => Site.synth(rate()).current(pace)), { gain: 0.7, pan }),
      flicker: ({ pace = 1, pan = 0 }) => strike(made(`flicker${pace}`, () => Site.synth(rate()).flicker(pace)), { gain: 0.7, pan }),
      glow: ({ pan = 0 }) => strike(made('glow', () => Site.synth(rate()).glow()), { gain: 0.7, pan }),
      /* 8번: 불이 켜지면 전구에서 요정이 0.26초마다 하나씩 나온다. seats: 요정마다의 자리(-1~1) */
      'done.fairies'({ seats = [0] }) {
        play('tree', { gain: 0.14, sky: 0.7, pan: -0.1 });
        run('harp', [58, 63, 65, 67, 70, 72, 75, 77, 79, 82, 84, 87, 89, 91, 94], 0.12, 0.045, { wide: 0.7 });      // 하프가 한 번에 쓸어 올라간다
        seats.forEach((pan, i) => [[87, 94], [91, 96], [89, 99], [94, 101], [96, 103]][i % 5].forEach((n, k) => ring('glock', n, { gain: 0.095 - k * 0.025, pan, wait: 0.2 + i * 0.26 + k * 0.085, far: 1.1 })));      // 요정마다 저의 자리에서 두 음씩
        tide('dawn', { gain: 0.75, up: 1.1, hold: 1.3, down: 4, from: 900, to: 5600 });
        [[75, 1.55], [79, 1.6], [82, 1.65], [87, 1.7]].forEach(([n, wait]) => ring('harp', n, { gain: 0.06, wait, far: 1.2 }));
      },
      /* 9번: 그림자가 역량을 하나 넘을 때마다 유리잔을 톡 두드린 소리가 한 음씩 올라간다. back: 건너뛰며 지나가는 역량은 작게 */
      skill: ({ i = 0, back = false }) => ring('goblet', [75, 79, 82, 84, 87][i], { gain: [0.403, 0.336, 0.437, 0.362, 0.372][i] * (back ? 0.5 : between(0.94, 1.04)), pan: [-0.45, -0.28, -0.1, 0.08, 0.28][i], wait: back ? 0 : 0.03, far: 0.55 })
    },

    bursts: {
      /* 4번: 갈라지기 바로 앞, 철사 반쪽이 흙으로 채워지는 때 */
      fill: [[0.04, (wait) => tide('halo', { gain: 0.3, up: 0.35, hold: 0.2, down: 1.2, wait })]],
      /* 3번: 저은 소용돌이에서 물건이 차례로 솟는다. 숫자는 소리의 차례이고, js/scenes/03-tea/pop.js가 물건이 튀어나오는 때를 여기에 맞춘다 */
      things: [
        hop(0.185, 72, 0.26, (how) => play('wood', { ...how, gain: 0.09, rate: 0.72 })),              // 의자
        hop(0.24, 75, -0.2, (how) => play('tick', { ...how, gain: 0.08, rate: 1.1 })),                // 자명종
        hop(0.285, 77, -0.1, (how) => play('cloth', { ...how, gain: 0.07, rate: 0.9 })),              // 쿠션
        hop(0.345, 79, 0.4, (how) => play('snip', { ...how, gain: 0.1 })),                            // 가위
        hop(0.4, 82, 0.45, (how) => play('cloth', { ...how, gain: 0.1, rate: 1.15 })),                // 우산
        hop(0.48, 84, 0.55, (how) => play('cup', { ...how, gain: 0.05 })),                            // 찻주전자
        hop(0.55, 87, 0, (how) => play('cup', { ...how, gain: 0.045, rate: 1.1 })),                   // 잔
        hop(0.635, 89, -0.1, (how) => play('latch', { ...how, gain: 0.05 })),                         // 스탠드
        hop(0.72, 91, -0.33, (how) => play('clink', { ...how, gain: 0.05 })),                         // 유리병
        /* 다 나오면 뾰로로롱 */
        [0.84, (wait) => { run('glock', [82, 87, 91, 94, 99, 103], 0.16, 0.055, { wait, wide: 0.6, far: 1.2 }); tide('dawn', { gain: 0.75, up: 0.5, hold: 0.9, down: 3.4, wait, from: 1000, to: 4600 }); run('dust', [94, 96, 99], 0.075, 0.2, { wait: wait + 0.4 }); }]
      ],
      /* 4번: 뚜껑부터 부품이 좌라락 갈라지고, 다른 재질의 컵이 줄지어 나오고, 치수선이 그어진다 */
      parts: [
        part(0.1, 58, 0.2, (how) => play('cup', { ...how, gain: 0.07, rate: 0.95 })),              // 뚜껑
        part(0.145, 63, 0.25, (how) => play('latch', { ...how, gain: 0.05, rate: 1.2 })),           // 고무 고리
        part(0.19, 67, 0.2, (how) => play('clink', { ...how, gain: 0.05, rate: 1.1 })),             // 유리 속컵
        part(0.235, 70, 0.25, (how) => play('latch', { ...how, gain: 0.05, rate: 1.15 })),
        part(0.28, 72, 0.2, (how) => play('snip', { ...how, gain: 0.07, rate: 0.95 })),             // 그물 단열층
        part(0.325, 75, 0.25, (how) => play('cup', { ...how, gain: 0.06, rate: 0.9 })),             // 겉컵
        part(0.37, 79, 0.2, (how) => play('steel', { ...how, gain: 0.03, rate: 0.94 })),            // 강철 바닥
        part(0.415, 82, 0.25, (how) => play('latch', { ...how, gain: 0.05, rate: 1.1 })),
        part(0.46, 87, 0.2, (how) => play('wood', { ...how, gain: 0.07, rate: 0.75 })),             // 코르크
        ...[[0.5, 84], [0.57, 82], [0.64, 84], [0.71, 79], [0.78, 82]].map(([v, n], i) => [v, (wait) => { ring('star', n, { gain: 0.06, pan: -0.45 - i * 0.1, wait }); play('cup', { gain: 0.035, rate: 1.2 - i * 0.07, pan: -0.45 - i * 0.1, wait, wet: 0.3 }); }]),   // 줄지어 나오는 컵 다섯
        [0.82, (wait) => play('line', { gain: 0.06, pan: 0.3, wait })],
        [0.88, (wait) => play('line', { gain: 0.07, rate: 1.1, pan: 0.1, wait })],
        [0.95, (wait) => {
          tide('dawn', { gain: 0.5, up: 0.25, hold: 0.8, down: 3.4, wait, from: 1400, to: 5200 });
          run('harp', [58, 63, 70, 75, 79, 87], 0.17, 0.022, { wait: wait + 0.1, wide: 0.6 });
          run('star', [79, 82], 0.08, 0.05, { wait: wait + 0.16 });
          ring('dust', 99, { gain: 0.05, wait: wait + 0.5, pan: 0.4 });
        }]
      ]
    },

    /* full: 가장 세게 문지른 때의 빠르기. 유리와 흙은 1초에 화면 너비의 몇 배, 젓기는 물 반지름의 몇 배, 연필은 종이 너비의 몇 배, 손잡이는 내려간 정도, 물레는 바퀴 수 */
    flows: {
      /* 1번 유리 조각: 깨진 유리의 실제 녹음. 손이 빠르면 조각이 많이, 세게 부딪힌다. 큰 것 하나에 작은 것 여럿이 뒤따른다 */
      glass: { full: 0.8, loops: [['scrape', 0.34, [2400, 6000], [0.86, 0.96], 0.06]], grain: clatter([['chunk', 5], ['chip', 2], ['splint', 1]], 10, 0.33) },
      /* 2번 흙: 손바닥 밑에서 젖은 흙이 밀리는 소리. 음은 없다 */
      clay: { full: 0.9, loops: [['slip', 0.3, [700, 2600], [0.86, 1.04], 0.07]], grain: knead(2.2, 0.2) },
      /* 3번 젓기: 물과 유리잔 울림 */
      stir: { full: 5, loops: [['water-loop', 0.19, [1100, 3400], [0.86, 1.08], 0.07], ['sing', 0.16, [2400, 5200], [note(75) / 739.4, note(75) / 739.4], 0.4]], grain: stir('clink', 0.72) },
      /* 4번: 연필이 종이를 긋는 소리. 화면의 연필이 움직이는 동안에만 */
      pencil: { full: 1.4, loops: [['pencil-loop', 0.2, [2600, 6500], [0.86, 1.06], 0.03]] },
      /* 5번 손잡이: 당기는 만큼 가죽이 삐걱인다 */
      strap: { full: 1.2, loops: [], grain: (v, dt, pan, state) => beat(state, v * dt, 5, () => play('leather', { gain: 0.05 + 0.08 * v, rate: between(0.86, 1), pan, wet: 0.08 })) },
      /* 7번 새벽: 돌리는 동안 현악이 천천히 밝아 온다. 하프는 어쩌다 한 음 */
      world: {
        full: 1.3,
        loops: [['dawn', 0.4, [450, 1500], [1, 1], 0.45, 3600]],
        grain: (v, dt, pan, state) => beat(state, v * dt, 1.8, () => ring('harp', HARP[clamp(Math.round(4 + state.far * 7) + pick(3) - 1, 0, 14)], { gain: 0.07, pan: near(pan, 0.3), far: 1.4 }))
      }
    }
  });
})();
