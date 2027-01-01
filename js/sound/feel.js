/* 만질 때 나는 소리를 트는 곳. 재료는 녹음(audio/touch)이고, 무엇을 언제 얼마나 내는지는 score.js, 손의 움직임은 hands.js가 맡는다.
   소리 단추가 켜짐(site:sound) → 소리 길(context)을 연다 → 장면이 부른다.
   hit: 한 번 나는 소리. flow: 만지는 동안 이어지는 소리로, 손의 빠르기와 자리(왼쪽 -1, 오른쪽 1)를 따라간다. burst: 그림이 펼쳐진 만큼(0~1)을 따라간다.
   장면이 완성되면 still로 만지는 소리를 거둔다. 그 뒤로는 문질러도 나지 않고, 처음으로 돌아가면 다시 난다.
   소리를 끈 방문자에게는 아무것도 나지 않는다. 같은 소리도 여러 번 녹음한 것을 돌려 가며 틀어서, 기계처럼 똑같이 되풀이되지 않는다 */
(() => {
  'use strict';
  const FOLDER = 'audio/touch/';
  const KEY = 'site-music';                // js/features/music.js가 소리를 끈 것을 적어 두는 이름
  let ac = null;
  let air = null;                          // 작은 방의 울림으로 가는 길
  let sky = null;                          // 넓고 먼 울림으로 가는 길
  let worn = false;                        // 다른 탭에 다녀와 소리 길을 믿기 어렵다. 다음에 누를 때 새로 연다
  let list = null;                         // 녹음 이름표: 파일의 어디에 있는지, 높이가 얼마인지
  let job = null;
  const tapes = new Map();                 // 바로 틀 수 있는 소리
  const rooms = new Map();                 // 울림 방의 모양
  const live = new Map();                  // 지금 이어지는 소리
  const over = new Set();                  // 장면이 완성되어 더는 나지 않는 소리
  const book = { hits: {}, bursts: {}, flows: {}, levels: {} };      // score.js가 채운다
  let size = 1;                            // 지금 내는 소리에 곱할 크기. 장면마다 똑같이 들리게 맞춘 값(levels)
  const sized = (name, call) => { const before = size; size = book.levels[name] ?? 1; call(); size = before; };      // 소리 안에서 다른 소리를 부르기도 한다
  const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
  const pick = (n) => Math.floor(Math.random() * n);
  const between = (a, b) => a + Math.random() * (b - a);
  const note = (n) => 440 * 2 ** ((n - 69) / 12);        // 피아노 건반의 번호를 높이로
  const ready = () => Boolean(ac && ac.state === 'running' && Site.music?.on);
  let eased = 0;
  const ease = (hold = 0.5) => {                         // 만지는 동안 배경음악이 아주 살짝 비켜선다
    if (hold < 1 && ac.currentTime - eased < 0.1) return;
    eased = ac.currentTime;
    Site.music.ease?.(hold);
  };

  /* ---------- 녹음 받기: 미리 풀어 두어야 처음 만질 때부터 소리가 난다. 데이터를 아끼는 방문자에게는 받지 않는다 ---------- */
  const read = (name, how) => fetch(FOLDER + name).then((r) => { if (!r.ok) throw new Error(`${name} ${r.status}`); return r[how](); });
  /* mp3는 앞에 짧은 빈칸이 붙는다. 그만큼 건너뛰고 튼다 */
  const skip = (buffer) => { const x = buffer.getChannelData(0); let top = 0; for (let n = 0; n < x.length; n += 7) top = Math.max(top, Math.abs(x[n])); let n = 0; while (n < x.length && Math.abs(x[n]) < top * 0.02) n += 1; return Math.max(0, n / buffer.sampleRate - 0.001); };
  /* 푸는 곳(desk)은 하나를 나눠 쓴다. 답 없이 멎으면 버리고 소리 길(ac)에서 풀고, 아직 누르기 전이라 길이 없으면 누를 때 다시 한다 */
  let desk = null;
  let broken = false;
  const decode = (where, data) => new Promise((done, fail) => {
    setTimeout(() => fail(new Error('소리를 푸는 일이 멎음')), 4000);
    where.decodeAudioData(data.slice(0), done, (error) => fail(error ?? new Error('풀 수 없는 소리')))?.catch?.(() => {});
  });
  const unpack = async (id, data) => {
    if (tapes.has(id)) return;
    let buffer = null;
    if (!broken) {
      desk ??= new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 44100);
      buffer = await decode(desk, data).catch(() => { broken = true; });
    }
    buffer ??= ac && await decode(ac, data).catch((error) => console.warn(id, error.message));
    if (buffer) tapes.set(id, { buffer, from: skip(buffer) });
    else if (!ac) throw new Error('누르기 전에는 풀 수 없음');
  };
  const load = () => {
    if (navigator.connection?.saveData) return;
    job ??= Promise.all([read('list.json', 'json'), read('takes.bin', 'arrayBuffer')]).then(async ([all, data]) => {
      list = all;
      const todo = Object.entries(all).flatMap(([name, { at }]) => at.map(([from, long], i) => () => unpack(`${name}-${i}`, data.slice(from, from + long))));
      while (todo.length) await Promise.all(todo.splice(0, 8).map((go) => go()));      // 한꺼번에 풀면 화면이 끊긴다
    }).catch((error) => { console.warn('만지는 소리를 받지 못했어요:', error.message); job = null; });
  };

  /* ---------- 소리 길 ---------- */
  /* 울림 방. 길이, 잦아드는 때, 덜어 낼 낮은 소리, 첫 울림이 올 때까지(초). 넓은 방일수록 높은 소리가 먼저 잦아든다 */
  const room = (sec, fall, low, wait) => {
    const name = `${sec} ${ac.sampleRate}`;
    if (!rooms.has(name)) {
      const long = Math.round(ac.sampleRate * sec);
      const buffer = ac.createBuffer(2, long, ac.sampleRate);
      [0, 1].forEach((side) => {
        const out = buffer.getChannelData(side);
        let soft = 0;
        for (let n = Math.round(ac.sampleRate * wait); n < long; n += 1) { const t = n / ac.sampleRate; soft += (Math.random() * 2 - 1 - soft) * (0.12 + 0.43 * Math.exp(-t / fall * 0.8)); out[n] = soft * Math.exp(-t / fall) * Math.min(1, (t - wait) / (wait * 2)); }
      });
      rooms.set(name, buffer);
    }
    const node = ac.createConvolver();
    const cut = ac.createBiquadFilter();
    cut.type = 'highpass';
    cut.frequency.value = low;
    node.buffer = rooms.get(name);
    node.connect(cut).connect(ac.destination);
    return node;
  };
  /* 만지는 소리는 장면 사이에서 오래 쉰다. 그동안 브라우저가 길을 닫지 않게 소리 없는 1초를 계속 돌리고, 혼자 멈췄으면 다시 연다(배경음악의 길과 같다) */
  const keep = (road) => {
    const hum = road.createBufferSource();
    hum.buffer = road.createBuffer(1, road.sampleRate, road.sampleRate);
    hum.loop = true;
    hum.connect(road.destination);
    hum.start();
    road.addEventListener('statechange', () => {
      if (road === ac && Site.music?.on && !document.hidden && !['running', 'closed'].includes(road.state)) road.resume().catch(() => {});
    });
  };
  /* 열려 있다고 하면서 시간이 흐르지 않는 길은 멎은 것이다. 2초마다 앞의 시간과 견주어 보고, 멎었으면 다음에 누를 때 새로 연다 */
  let seen = null;
  setInterval(() => {
    const before = seen;
    seen = ready() && !document.hidden ? { road: ac, time: ac.currentTime } : null;
    if (seen && before?.road === ac && seen.time - before.time < 0.1) worn = true;
  }, 2000);
  /* 누른 순간에 불러야 한다. 브라우저는 방문자가 누르기 전의 소리를 막는다 */
  const wake = () => {
    if (worn && ac) { ac.close().catch(() => {}); ac = null; live.clear(); }
    worn = false;
    if (!ac) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      ac = new Context({ latencyHint: 'interactive' });
      air = room(0.9, 0.16, 350, 0.006);
      sky = room(3.2, 0.72, 260, 0.03);
      keep(ac);
      load();
    }
    if (ac.state !== 'running') ac.resume().catch(() => {});
  };
  const rest = () => { hush(); ac?.suspend().catch(() => {}); };
  document.addEventListener('site:sound', ({ detail }) => { if (detail.on) wake(); else rest(); });
  const touch = () => {
    if (!Site.music?.on || (navigator.userActivation && !navigator.userActivation.isActive)) return;
    if (worn || ac?.state !== 'running') wake();
    load();                                // 앞에서 받지 못했으면 다시. 받아 두었으면 아무 일도 하지 않는다
  };
  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach((name) => addEventListener(name, touch, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (!ac) return;
    if (document.hidden) rest(); else { worn = true; if (Site.music?.on) ac.resume().catch(() => {}); }
  });
  /* 첫 화면이 다 뜬 뒤 한가할 때 받아 둔다. 지난번에 소리를 끈 방문자에게는 켤 때 받는다 */
  if (Site.keep.read(KEY) !== 'off') addEventListener('load', () => setTimeout(load, 2500), { once: true });

  /* ---------- 한 번 틀기 ---------- */
  /* 전선과 전구처럼 숫자로 만드는 소리. 한 번 만들어 두고 다시 쓴다 */
  const made = (name, make) => {
    if (!tapes.has(name)) {
      const data = make();
      const buffer = ac.createBuffer(1, data.length, ac.sampleRate);
      buffer.copyToChannel(data, 0);
      tapes.set(name, { buffer, from: 0 });
    }
    return tapes.get(name);
  };
  const strike = (one, { gain = 1, pan = 0, rate = 1, wait = 0, wet = 0, sky: wide = 0, soft = 0, high = 0 } = {}) => {
    if (!one) return;
    const at = ac.currentTime + wait;
    const source = ac.createBufferSource();
    const loud = ac.createGain();
    source.buffer = one.buffer;
    source.playbackRate.value = rate;
    if (soft) { loud.gain.setValueAtTime(0, at); loud.gain.linearRampToValueAtTime(gain * size, at + soft); } else loud.gain.value = gain * size;
    let end = source;
    if (high) { const cut = ac.createBiquadFilter(); cut.type = 'lowpass'; cut.frequency.value = high; end = source.connect(cut); }
    end.connect(loud);
    if (ac.createStereoPanner) { const seat = ac.createStereoPanner(); seat.pan.value = clamp(pan, -1, 1); loud.connect(seat).connect(ac.destination); } else loud.connect(ac.destination);
    if (wet) { const way = ac.createGain(); way.gain.value = wet; loud.connect(way).connect(air); }
    if (wide) { const way = ac.createGain(); way.gain.value = wide; loud.connect(way).connect(sky); }
    source.start(at, one.from);
  };
  /* 여러 번 녹음한 것 가운데 하나. 바로 앞의 것은 다시 쓰지 않는다 */
  const before = {};
  const take = (name) => {
    const n = list?.[name]?.at.length;
    if (!n) return null;
    before[name] = ((before[name] ?? pick(n)) + 1 + (n > 2 ? pick(n - 1) : 0)) % n;
    return tapes.get(`${name}-${before[name]}`);
  };
  const play = (name, how) => strike(take(name), how);
  /* 높이가 있는 녹음을 원하는 음으로. 배경음악(솜구름)이 내림마장조라 그 안의 음만 쓴다 */
  const sing = (name, n, how) => strike(tapes.get(`${name}-0`), { ...how, rate: note(n) / (list?.[name]?.hz ?? note(n)) });

  /* ---------- 울림: 하프와 작은 종 ----------
     녹음을 배경음악과 같은 내림마장조로 맞춰 둔 것이다. 가까운 소리는 작게, 넓은 방에서 돌아오는 울림은 크게 섞어 멀리서 번지듯 들린다 */
  const ring = (group, n, { gain = 0.1, pan = 0, wait = 0, far = 1 } = {}) => {
    const i = list?.[group]?.notes.indexOf(n) ?? -1;
    if (i >= 0) strike(tapes.get(`${group}-${i}`), { gain, pan, wait, soft: 0.004, sky: far });
  };
  const END = 0.62;                        // 완성되는 순간의 크기. 배경음악 위로 살짝만 올라온다
  const run = (group, notes, gain, gap, { wait = 0, pan = 0, wide = 0.5, far = 1 } = {}) => notes.forEach((n, i) => ring(group, n, { gain: END * gain * (1 - i * 0.02), wait: wait + gap * i, pan: clamp(pan + wide * (i / Math.max(1, notes.length - 1) - 0.5) * 2, -1, 1), far }));
  /* 밀려왔다 물러가는 울림(halo: 문지른 유리잔, dawn: 현악) */
  const tide = (name, { gain = 0.2, up = 1, hold = 0.6, down = 2.4, wait = 0, from = 700, to = 4200 } = {}) => {
    const one = tapes.get(`${name}-0`);
    if (!one) return;
    const at = ac.currentTime + wait;
    const [source, cut, loud] = [ac.createBufferSource(), ac.createBiquadFilter(), ac.createGain()];
    around(source, one, name);
    cut.type = 'lowpass';
    cut.frequency.setValueAtTime(from, at);
    cut.frequency.exponentialRampToValueAtTime(to, at + up + hold * 0.5);
    cut.frequency.exponentialRampToValueAtTime(from, at + up + hold + down);
    loud.gain.setValueAtTime(0, at);
    loud.gain.linearRampToValueAtTime(gain * END * size, at + up);
    loud.gain.setValueAtTime(gain * END * size, at + up + hold);
    loud.gain.setTargetAtTime(0, at + up + hold, down / 3.5);
    source.connect(cut).connect(loud).connect(ac.destination);
    source.start(at, one.from + Math.random() * 8);
    source.stop(at + up + hold + down * 1.6);
  };
  const around = (source, one, name) => {
    const { loop, lead = 0 } = list[name];            // lead: 녹음의 맨 앞에서 이만큼(초) 들어간 곳부터 돈다. mp3의 맨 앞은 결이 조금 달라 이은 자리가 들릴 때가 있다
    source.buffer = one.buffer;
    source.loop = true;
    source.loopStart = one.from + lead;
    source.loopEnd = source.loopStart + (loop ?? one.buffer.duration - one.from - 0.03);
  };

  /* 소리를 냈거나 곧 낼 수 있으면 true. 브라우저가 아직 소리를 막고 있으면 false */
  const hit = (name, how = {}) => {
    if (!book.hits[name]) return false;
    /* 첫 누르기에 소리 길이 막 열리는 중이면 열리자마자 낸다. 무선 이어폰은 처음 열릴 때 1초쯤 걸려 그만큼 기다린다 */
    if (!ready()) {
      const asked = performance.now();
      if (!Site.music?.on || !ac || ac.state === 'closed' || document.hidden) return false;
      ac.resume().then(() => { if (ready() && performance.now() - asked < (ac.currentTime < 0.5 ? 1500 : 300)) hit(name, how); }).catch(() => {});
      return true;
    }
    ease(name.startsWith('done') ? 1.6 : 0.9);
    sized(name, () => book.hits[name](how));
    return true;
  };

  /* ---------- 펼쳐지는 순간 ----------
     시간이 아니라 펼쳐진 정도 v(0~1)를 따라간다. 그림이 v를 넘길 때 그 물건의 소리가 나므로, 빨리 펼치면 좌라락, 천천히 펼치면 하나씩 들린다 */
  const was = {};
  const burst = (name, v) => {
    const from = was[name] ?? 0;
    was[name] = v;
    if (v <= from || !ready() || !book.bursts[name] || over.has(name)) return;
    const due = book.bursts[name].filter(([at]) => at > from && at <= v);
    if (!due.length) return;
    ease(1.6);
    (due.length > 6 ? due.slice(-1) : due).forEach(([, call], i) => sized(name, () => call(i * 0.045)));      // 한꺼번에 건너뛰면 마지막 화음만
  };

  /* ---------- 만지는 동안 이어지는 소리 ----------
     loops: [녹음, 크기, 거르는 높이(느릴 때, 빠를 때), 도는 빠르기(느릴 때, 빠를 때), 차오르는 때(초)]
     hold: 그림이 늦어도 이만큼(초)은 끊지 않고 기다린다
     grain(v, dt, pan, state, turn): 하나씩 떨어지는 소리. turn은 그사이 손이 돈 바퀴 수 */
  const open = (name) => {
    const seat = ac.createStereoPanner?.();
    seat?.connect(ac.destination);
    const parts = book.flows[name].loops.map(([id, , [slow]]) => {
      const one = tapes.get(`${id}-0`);
      if (!one) return null;
      const source = ac.createBufferSource();
      const cut = ac.createBiquadFilter();
      const loud = ac.createGain();
      around(source, one, id);
      cut.type = 'lowpass';
      cut.frequency.value = slow;
      loud.gain.value = 0;
      source.connect(cut).connect(loud).connect(seat ?? ac.destination);
      source.start(0, one.from + Math.random() * (source.loopEnd - source.loopStart - 0.1));
      return { source, cut, loud };
    });
    const now = { seat, parts, state: {} };
    live.set(name, now);
    return now;
  };
  /* 장면이 그리는 때마다 부른다. 부르지 않으면 스스로 사그라진다. speed의 단위는 장면마다 다르고, score.js의 full이 가장 세게 문지른 때다.
     turn: 그사이 손이 돈 바퀴 수(적지 않으면 빠르기로 어림한다), far: 얼마나 자랐나(0~1) */
  const flow = (name, speed, pan = 0, { turn, far = 0 } = {}) => {
    if (!ready() || !book.flows[name] || over.has(name)) return;
    if (speed < 0.01 && !live.has(name)) return;
    const { seat, parts, state } = live.get(name) ?? open(name);
    const { loops, grain, full, hold = 0.12 } = book.flows[name];
    const at = ac.currentTime;
    const dt = clamp(at - (state.at ?? 0), 0.004, 0.05);
    state.v = (state.v ?? 0) + (clamp(speed / full, 0, 1.4) - (state.v ?? 0)) * Math.min(1, dt * 13);      // 손의 떨림을 고른다
    const v = clamp(state.v);
    Object.assign(state, { at, far });
    if (v > 0.05) ease();
    seat?.pan.setTargetAtTime(clamp(pan, -1, 1) * 0.6, at, 0.06);
    parts.forEach((part, i) => {
      if (!part) return;
      const [, gain, [slow, fast], [low, high], rise, open = 0] = loops[i];       // open: 다 자랐을 때 더 밝아지는 만큼
      const to = v < 0.015 ? 0 : (book.levels[name] ?? 1) * gain * (0.16 + 0.84 * v ** 1.25);
      const fall = Math.max(0.09, rise * 1.8);
      part.loud.gain.cancelScheduledValues(at);
      part.loud.gain.setTargetAtTime(to, at, to > 0 ? rise : fall);
      part.loud.gain.setTargetAtTime(0, at + hold, fall);          // 손이 멎었는데 다음 소식이 hold초 동안 없으면 저절로 잦아든다
      part.cut.frequency.setTargetAtTime(slow + (fast - slow) * v + open * far, at, 0.07);
      part.source.playbackRate.setTargetAtTime(low + (high - low) * v, at, 0.07);
    });
    if (v > 0.04 && grain) sized(name, () => grain(v, dt, pan, state, turn ?? v * dt * 1.6));
  };
  /* 장면을 떠나면 줄을 닫는다 */
  const close = (name) => {
    const on = live.get(name);
    if (!on) return;
    live.delete(name);
    on.parts.forEach((part) => part?.source.stop(ac.currentTime + 2.6));
    setTimeout(() => on.seat?.disconnect(), 2800);
  };
  const still = (name, on) => { if (on) { over.add(name); close(name); } else over.delete(name); };
  const hush = () => [...live.keys()].forEach(close);
  document.addEventListener('site:restart', hush);

  Site.feel = {
    hit, burst, flow, close, still,
    get context() { return ready() ? ac : null; },
    /* score.js가 소리를 적어 넣는다 */
    learn: (more) => Object.entries(more).forEach(([part, all]) => Object.assign(book[part], all)),
    kit: { play, strike, sing, made, ring, run, tide, note, pick, between, clamp, rate: () => ac.sampleRate }
  };
})();
