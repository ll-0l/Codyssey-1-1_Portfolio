/* 장면마다 어떤 소리를 낼지 적어 두는 곳. 시안을 듣고 고른 소리다.
   그 물건의 실제 녹음이 앞에 나온다. 완성되는 소리도 장면마다 재료가 달라서, 유리는 와르르 쏟아지고 텀블러는 부품이 딸깍 물린다. 하프와 현악은 세계가 피고 요정이 나올 때만 받는다. 높이가 있는 소리는 모두 배경음악(솜구름)과 같은 내림마장조다.
   levels는 배경음악과 함께 재서 맞춘 크기다. 만지는 소리는 배경음악과 비슷하거나 조금 크고, 완성되는 소리도 가장 큰 순간이 8dB쯤만 더 크다. 그림이 멈추면 소리도 곧 잦아든다. 소리를 바꾸면 다시 잰다 */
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
  /* 2번: 그릇의 모양이 바뀌는 만큼. 이음 그림을 한 장씩 보고 적었다. 처음에는 돌기만 하고(0.27까지), 벽이 모여 서며 주름이 접히고(0.57까지), 곧게 서 있다가(0.74까지), 배가 부푼다 */
  const SHAPE = [[0, 0.15], [0.22, 0.25], [0.32, 0.9], [0.52, 1], [0.6, 0.45], [0.72, 0.4], [0.8, 0.95], [0.95, 1], [1, 0.75]];
  const shape = (far) => { const i = Math.max(1, SHAPE.findIndex(([at]) => at >= far)); const [[a, p], [b, q]] = [SHAPE[i - 1], SHAPE[i]]; return p + (q - p) * clamp((far - a) / (b - a)); };
  /* 그릇이 자란 길이(far)를 따라 소리를 놓는다. 시간이 아니라 길이라서 빨리 자라면 촘촘하고 세게, 천천히 자라면 드문드문 난다. 그릇이 커질수록 소리가 낮아진다. */
  const mold = (v, dt, pan, state) => {
    const was = state.was ?? state.far;
    const step = clamp(state.far - was, 0, 0.1);
    state.was = state.far;
    if (!step) return;
    const much = shape(state.far);
    const low = 1.14 - 0.34 * state.far;
    const loud = (0.35 + 0.65 * v) * much;
    const edge = () => (Math.random() < 0.5 ? -1 : 1) * between(0.05, 0.3 + 0.15 * much) + pan;
    state.fold = (state.fold ?? 0.7) + step / 0.055;
    if (state.fold >= 1) { state.fold -= 1; play(state.odd ? 'squish' : 'squash', { gain: 0.5 * loud, rate: low * between(0.92, 1.04), pan: edge() * 0.5, wet: 0.04 }); state.odd = !state.odd; }
    if (was < 0.56 && state.far >= 0.56) play('lips', { gain: 0.26 * (0.5 + 0.5 * v), rate: 1.05, pan, wet: 0.08 });      // 접힌 주름이 입술까지 올라가 쏙 빠진다
  };

  /* 5번: 내려가며 가죽이 삐걱이고, 아이가 끝까지 당겨 덜컹 멈춘다. joint는 진짜 기차 바퀴가 레일 이음새를 넘는 두 박자다 */
  const ride = (v, dt, pan, state) => {
    const was = state.was ?? state.far;
    state.was = state.far;
    beat(state, clamp(state.far - was, 0, 0.2), 7, () => play('leather', { gain: 0.05 + 0.07 * v, rate: between(0.86, 1), pan, wet: 0.08 }));
    if (was < 0.97 && state.far >= 0.97) play('joint', { gain: 0.35, pan, wet: 0.1 });
  };
  const sway = (v, dt, pan, state) => {
    if (state.side !== undefined && state.side !== state.far) play('joint', { gain: 0.38 * v ** 0.7, rate: state.far ? 1 : 0.94, pan: state.far ? 0.15 : -0.15, wet: 0.1 });
    state.side = state.far;
  };

  /* 8번 → 9번: 지나온 장면의 ㅇ(물레, 스위치, 손잡이, 도면의 컵 둘, 찻잔, 도자기)이 화면을 지나갈 때마다 하나씩 스친다. RINGS는 그때까지 물러난 길이(0~1). 뒤로 갈수록 밖이 가까워 높고 가볍다 */
  const RINGS = [0.19, 0.345, 0.45, 0.57, 0.66, 0.755, 0.835];
  const leave = (v, dt, pan, state) => {
    const ring = RINGS.filter((at) => at <= state.far).length;
    if (state.ring !== undefined && ring !== state.ring) play('swish', { gain: 0.15 * v, soft: 0.04, rate: 0.82 + 0.05 * ring, pan: ring % 2 ? 0.35 : -0.35, wet: 0.12 });
    state.ring = ring;
  };

  /* 3번: 물건이 컵에서 뿅 튀어나온다. 음이 휘어 오르는 나무 건반에 작은 종이 따라 울고, 물건이 내려앉을 때(0.55초 뒤) 그 물건의 소리가 작게 톡 난다 */
  const hop = (v, n, pan, call) => [v, (wait) => { ring('hop', n, { gain: (0.495 + 0.0046 * (n - 72)) * between(0.94, 1.05), pan, wait, far: 0.45 }); call({ pan, wait: wait + 0.55, wet: 0.25 }); }];
  /* 완성되는 마지막 음. 낮은 음부터 거의 한꺼번에 눌러, 한 음이 아니라 두꺼운 화음으로 들린다 */
  const full = (wait, notes, gain) => notes.forEach((n, i) => ring('harp', n, { gain: gain * (1 - i * 0.06), pan: (i / (notes.length - 1) - 0.5) * 0.9, wait: wait + i * 0.014, far: 1.1 }));

  let last = 0;                             // 바로 앞에 키를 누른 때
  const PITCH = [0.965, 1, 1.035];          // ㅁ, ㅅ, ㅇ

  Site.feel.learn({
    levels: {
      glass: 0.78, clay: 0.5, stir: 0.95, pencil: 1.45, strap: 0.85, sway: 0.9, world: 1, 'done.glass': 0.33, pop: 0.6, 'done.clay': 0.4, catch: 0.9,
      key: 0.92, land: 2, roll: 1, seat: 1, snap: 0.85, screen: 1, 'done.world': 0.8, pat: 1.6, hold: 5.4, grab: 1.8, plug: 1.2, current: 2.3, flicker: 2, glow: 0.5, 'done.fairies': 0.76, skill: 0.85, out: 1, 'done.out': 1,
      things: 0.62, parts: 0.38
    },

    hits: {
      /* 1번: 유리가 걷히는 순간의 "팟!". 이미 걷힌 뒤에 소리가 열렸을 때는 이것만 난다 */
      pop() {
        strike(made('pop', () => Site.synth(rate()).pop()), { gain: 0.62, wet: 0.2, sky: 0.5 });
        ['chunk', 'chip', 'chip'].forEach((name, i) => play(name, { gain: 0.24 - i * 0.05, rate: 1.02 + i * 0.08, pan: [0, -0.3, 0.35][i], wait: i * 0.013, sky: 0.7 }));
      },
      /* "팟!"에 이어 유리 조각이 와르르 쏟아지고, 마지막 하나가 또르르 구른다. 여러 녹음을 섞어 한 줄로 만들어 둔 것이다 */
      'done.glass': () => play('end-glass', { gain: 1 }),
      /* 2번: 흙에 손을 댈 때, 그리고 그릇이 다 자라 멈추는 순간. 손을 떼며 뽁 하고, 그 뒤로는 그림처럼 조용하다 */
      pat: ({ pan = 0 }) => play('pat', { gain: 0.2, pan, rate: between(0.92, 1.06), wet: 0.06 }),
      'done.clay'() {
        play('lips', { gain: 0.6, rate: 0.82, pan: 0.1, wet: 0.1 });
        play('pat', { gain: 0.5, rate: 0.94, pan: 0.1, wet: 0.08 });
      },
      /* 5번: 손잡이를 쥔 순간과, 아이 손 그림자가 붙잡은 순간. 손을 다 쥐는 0.24초 뒤에 문장이 올라오고, 아이가 멀리서 작게 웃는다 */
      hold: () => play('leather', { gain: 0.1, wet: 0.06 }),
      catch() {
        play('grasp', { gain: 0.34, pan: 0.05, wet: 0.08 });
        play('laugh', { gain: 0.25, wait: 0.42, pan: 0.15, wet: 0.1, sky: 0.22 });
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
      /* ㅇ이 스위치의 파인 자리에 톡 앉고, 밀려가 끝에서 딸깍 */
      seat: ({ pan = 0 }) => play('thock', { gain: 0.3, rate: 0.94, pan, wet: 0.07 }),
      snap: ({ on = true, pan = 0 }) => play('snap', { gain: on ? 0.34 : 0.26, rate: on ? 1 : 0.92, pan, wet: 0.08 }),
      /* 9번: 마지막 보라 유리 ㅇ에서 종이 위로 쏙 빠져나온 순간 */
      'done.out'() {
        play('burst-out', { gain: 0.25, soft: 0.02, wet: 0.16, sky: 0.25 });
      },
      /* 7번: 세계가 다 핀 순간 */
      'done.world'() {
        tide('dawn', { gain: 0.95, up: 0.7, hold: 0.9, down: 2.2, from: 900, to: 5600 });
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
        tide('dawn', { gain: 0.75, up: 0.9, hold: 0.9, down: 2, from: 900, to: 5600 });
        [[75, 1.55], [79, 1.6], [82, 1.65], [87, 1.7]].forEach(([n, wait]) => ring('harp', n, { gain: 0.06, wait, far: 1.2 }));
      },
      /* 9번: 그림자가 역량을 하나 넘을 때마다 유리잔을 톡 두드린 소리가 한 음씩 올라간다. back: 건너뛰며 지나가는 역량은 작게 */
      skill: ({ i = 0, back = false }) => ring('goblet', [75, 79, 82, 84, 87][i], { gain: [0.403, 0.336, 0.437, 0.362, 0.372][i] * (back ? 0.5 : between(0.94, 1.04)), pan: [-0.45, -0.28, -0.1, 0.08, 0.28][i], wait: back ? 0 : 0.03, far: 0.55 })
    },

    bursts: {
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
        [0.84, (wait) => { run('glock', [82, 87, 91, 94, 99, 103], 0.16, 0.055, { wait, wide: 0.6, far: 0.7 }); tide('dawn', { gain: 0.75, up: 0.35, hold: 0.25, down: 1.1, wait, from: 1000, to: 4600 }); run('dust', [94, 96, 99], 0.06, 0.12, { wait: wait + 0.3, far: 0.5 }); }]
      ],
      /* 6번: 화면이 켜지며 얼굴과 카드 두 장이 두꺼워져 차례로 놓이고, 막대가 올라온다. 키보드의 도각도각이 그대로 작아진다 */
      screen: [[0.3, 0.3, 0.92, -0.15], [0.46, 0.3, 1, 0.12], [0.6, 0.3, 1.08, -0.05], [0.7, 0.13, 1.16, -0.2], [0.78, 0.1, 1.2, 0], [0.86, 0.075, 1.24, 0.2]].map(([v, gain, rate, pan]) => [v, (wait) => play('thock', { gain, rate, pan, wait, wet: 0.06 })]),
      /* 4번: 부품이 갈라질 때마다 저의 재질로 딸깍 소리가 난다. 부품 아홉, 줄지어 나오는 컵 다섯, 치수선 둘, 끝에 모두가 척 맞물린다. 숫자는 그림이 펼쳐진 만큼(0~1) */
      parts: [0.1, 0.145, 0.19, 0.235, 0.28, 0.325, 0.37, 0.415, 0.46, 0.5, 0.57, 0.64, 0.71, 0.78, 0.82, 0.88, 0.95].map((v, i) => [v, (wait) => play(`part-${i}`, { gain: 1, wait })])
    },

    /* full: 가장 세게 문지른 때의 빠르기. 유리와 흙은 1초에 화면 너비의 몇 배, 젓기는 물 반지름의 몇 배, 연필은 종이 너비의 몇 배, 손잡이는 내려간 정도, 물레는 바퀴 수 */
    flows: {
      /* 1번 유리 조각: 깨진 유리의 실제 녹음. 손이 빠르면 조각이 많이, 세게 부딪힌다. 큰 것 하나에 작은 것 여럿이 뒤따른다 */
      glass: { full: 0.8, loops: [['scrape', 0.34, [2400, 6000], [0.86, 0.96], 0.06]], grain: clatter([['chunk', 5], ['chip', 2], ['splint', 1]], 10, 0.33) },
      /* 2번 흙: 빠르기는 그릇이 1초에 자라는 만큼. 젖은 흙이 밀리는 소리가 밑에 깔리고, 모양이 바뀌는 만큼 꾸욱 눌린다 */
      clay: { full: 0.5, loops: [['slip', 0.25, [500, 1700], [0.86, 1.04], 0.05, -500]], grain: mold },
      /* 3번 젓기: 물과 유리잔 울림 */
      stir: { full: 5, loops: [['water-loop', 0.19, [1100, 3400], [0.86, 1.08], 0.07], ['sing', 0.16, [2400, 5200], [note(75) / 739.4, note(75) / 739.4], 0.4]], grain: stir('clink', 0.72) },
      /* 4번: 연필이 종이를 긋는 소리. 화면의 연필이 움직이는 동안에만 */
      pencil: { full: 1.4, loops: [['pencil-loop', 0.2, [2600, 6500], [0.86, 1.06], 0.03]] },
      /* 5번 손잡이: 빠르기는 1초에 내려간 정도. 내려가는 동안 전동차가 달리는 실제 녹음이 차올랐다가 멈추면 잦아든다 */
      strap: { full: 3, loops: [['rail', 0.5, [1500, 5200], [0.94, 1.02], 0.05]], grain: ride },
      /* 처음 들어왔을 때 손잡이가 앞뒤로 흔들리는 빠르기(1초에 몇 도). 한 번 지날 때마다 레일 이음새를 덜컹 넘는다 */
      sway: { full: 46, loops: [['rail', 0.42, [1400, 4200], [0.94, 0.98], 0.12]], grain: sway },
      /* 6번 ㅇ: 카드에 닿아 1초에 구른 각도 */
      roll: { full: 13, loops: [['wheel', 0.3, [500, 1900], [0.84, 1.12], 0.04]], grain: (v, dt, pan, state, turn) => beat(state, turn, 7, () => play('thock', { gain: 0.05 + 0.05 * v, rate: between(1.15, 1.3), pan, wet: 0.04 })) },
      /* 8번 → 9번: 1초에 물러나는 길이(온 길이 1). 기억 속에서는 먹먹하고, 밖에 가까울수록 트인다 */
      out: { full: 1.5, hold: 0.25, loops: [['tunnel', 0.24, [260, 1100], [0.84, 1.1], 0.14, 4600]], grain: leave },
      /* 7번 새벽: 돌리는 동안 현악이 천천히 밝아 온다. 하프는 어쩌다 한 음 */
      world: {
        full: 1.3,
        loops: [['dawn', 0.4, [450, 1500], [1, 1], 0.45, 3600]],
        grain: (v, dt, pan, state) => beat(state, v * dt, 1.8, () => ring('harp', HARP[clamp(Math.round(4 + state.far * 7) + pick(3) - 1, 0, 14)], { gain: 0.07, pan: near(pan, 0.3), far: 1.4 }))
      }
    }
  });
})();
