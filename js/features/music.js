/* 소리: 배경음악과 카세트 노래.
   방문자의 첫 click이나 키 → store의 on → 배경음악이 서서히 들어온다(브라우저는 거의 늘 그 전의 소리를 막는다).
   소리 단추 click → on이 바뀜 → 모두 끄거나 다시 켠다. 끈 것은 다음에 와도 지킨다.
   플레이어의 재생 단추 press(id) → 멈춘 자리부터 노래. 정지 단추 hold() → 배경음악도 없이 조용함.
   카세트 play(id) → store의 song이 바뀜 → 배경음악은 비켜서고 그 노래가 나옴. 빼면 배경음악이 멈췄던 자리부터 이어진다.
   카세트를 플레이어에 넣을 때 ready(id) → cue가 켜져 조용해지고 소리 길(context)을 새로 연다 → 다 들어가면 back(id) → 고른 노래.
   곡마다 다 풀어 둔 소리를 그때그때 새 줄(voice)로 틀어, 빨리 바꿔도 앞 곡의 멈춤이 뒤 곡에 닿지 않는다 */
(() => {
  'use strict';
  const KEY = 'site-music';
  const BGM = 'bgm';
  const LEVEL = { bgm: 0.55, song: 0.9 };
  const DIP = 0.9;                        // 만지는 소리가 나는 동안의 배경음악. 아주 살짝만 줄인다
  const LAP = 20 * 4 * 60 / 54;           // 배경음악 한 바퀴(초): 스무 마디, 네 박자, 1분에 54박
  const RATE = 32000;                     // 풀어 둔 소리의 촘촘함. 곡에 16kHz 위가 거의 없어 자리를 3분의 1 아낀다
  const store = Site.createStore({ on: false, song: '', hush: false, taping: false, cue: false, held: false, deck: '' });
  /* 지금 들려야 할 것 하나: 튼 노래 > 꾸미고 있는 카세트의 노래 > 배경음악 > 없음. 소리를 끈 방문자에게는 직접 튼 노래만 들린다 */
  const heard = ({ on, song, hush, taping, cue, held, deck }) => (taping || cue || held ? '' : song && !hush ? song : on ? deck || BGM : '');
  let context = null;
  let now = '';                           // 들려야 할 곡
  let voice = null;                       // 지금 나오는 줄
  let rest = 0;                           // 배경음악이 멈춘 자리(초)
  let spot = null;                        // 길을 새로 열 때 이어서 틀 노래와 자리
  let worn = false;                       // 소리 길을 믿기 어려워 다음에 누를 때 새로 연다
  let tries = 0;                          // 멎은 노래를 스스로 다시 틀어 본 횟수
  let missed = false;                     // 배경음악을 받지 못했다. 소리는 켜 둔 채 다음에 누를 때 다시 받는다

  /* 소리 길을 연다. 소리 없는 1초를 계속 돌려, 노래를 조금 뒤에 틀어도 길이 닫히지 않게 한다 */
  const open = () => {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return null;
    const road = new Context();
    const hum = road.createBufferSource();
    hum.buffer = road.createBuffer(1, road.sampleRate, road.sampleRate);
    hum.loop = true;
    hum.connect(road.destination);
    hum.start();
    road.addEventListener('statechange', () => {   // 브라우저가 혼자 멈췄으면 다시 연다
      if (road === context && !document.hidden && !['running', 'closed'].includes(road.state)) road.resume().catch(() => {});
    });
    return road;
  };
  /* 누른 순간에 불러야 한다. 사파리는 다른 탭이나 전화 뒤에 멎은 채로 두기도 해서 누를 때마다 살핀다 */
  const wake = () => {
    context ??= open();
    if (!context) return false;
    if (context.state !== 'running') context.resume().catch(() => {});
    return true;
  };

  /* ---------- 파일 → 풀어 둔 소리 ---------- */
  const files = new Map();                // 받아 둔 mp3
  const tapes = new Map();                // 풀어 둔 소리. 배경음악과 마지막 노래만 남긴다
  const pull = (id) => {
    if (!files.has(id)) {
      const job = fetch(id === BGM ? 'audio/bgm.mp3' : `audio/song-${id}.mp3`).then((answer) => {
        if (!answer.ok) throw new Error(`${id} ${answer.status}`);
        return answer.arrayBuffer();
      });
      files.set(id, job);
      job.catch(() => files.delete(id));  // 다음에 누르면 다시 받는다
    }
    return files.get(id);
  };
  /* 푸는 일이 답 없이 멎기도 한다. 기다리다 넘으면 실패로 치고 다른 길로 푼다 */
  const within = (job, ms) => Promise.race([job, new Promise((_, no) => { setTimeout(() => no(new Error('소리를 푸는 일이 멎음')), ms); })]);
  /* 배경음악의 끝 8초는 울림이 잦아드는 곳이다. 그대로 되풀이하면 한 바퀴마다 소리가 빈다.
     잦아드는 끝에 곡의 처음을 겹쳐 섞어 두고, 다음 바퀴는 그 처음의 바로 뒤로 이어 간다 */
  const lap = (id, buffer) => {
    if (id !== BGM || buffer.duration <= LAP) return buffer;
    const seam = Math.round(LAP * buffer.sampleRate);
    for (let side = 0; side < buffer.numberOfChannels; side += 1) {
      const sound = buffer.getChannelData(side);
      for (let i = seam; i < sound.length; i += 1) sound[i] += sound[i - seam];
    }
    return buffer;
  };
  const unroll = async (id) => lap(id, await decode(await pull(id)));
  const decode = async (data) => {
    try {
      return await within(new OfflineAudioContext(2, 1, RATE).decodeAudioData(data.slice(0)), 5000);
    } catch (error) {
      if (!context) throw error;          // 아직 누르기 전이면 누를 때 다시 푼다
      return within(context.decodeAudioData(data.slice(0)), 10000);
    }
  };
  const tape = (id) => {
    if (!tapes.has(id)) {
      [...tapes.keys()].forEach((old) => { if (old !== BGM && id !== BGM) tapes.delete(old); });
      const job = unroll(id);
      tapes.set(id, job);
      job.catch(() => tapes.delete(id));
    }
    return tapes.get(id);
  };

  /* ---------- 줄 하나: source → 들어오는 gain → 비켜서는 gain → 나가는 gain → 스피커 ---------- */
  const start = (id, buffer) => {
    const source = context.createBufferSource();
    const rise = context.createGain();
    const dip = context.createGain();
    const fall = context.createGain();
    const at = context.currentTime;
    const from = id === BGM ? rest : spot?.id === id ? spot.from : 0;
    spot = null;
    source.buffer = buffer;
    source.loop = true;
    if (id === BGM && buffer.duration > LAP) [source.loopStart, source.loopEnd] = [buffer.duration - LAP, buffer.duration];
    source.connect(rise).connect(dip).connect(fall).connect(context.destination);
    rise.gain.setValueAtTime(0, at);
    rise.gain.linearRampToValueAtTime(id === BGM ? LEVEL.bgm : LEVEL.song, at + (id === BGM ? 2.4 : 0.25));
    if (id !== BGM && !Site.isCalm()) {   // 릴이 서서히 돌기 시작하는 소리
      source.playbackRate.setValueAtTime(0.6, at);
      source.playbackRate.linearRampToValueAtTime(1, at + 0.45);
    }
    source.start(at, from);
    voice = { id, source, dip, fall, at, from, long: buffer.duration };
    watch(voice);
  };
  const retire = () => {
    if (!voice) return;
    const { id, source, fall, at, from, long } = voice;
    const end = context.currentTime;
    voice = null;
    if (id === BGM) {
      const gone = from + end - at;
      rest = gone < long ? gone : gone - (Math.floor((gone - long) / LAP) + 1) * LAP;
    }
    else {                                // 릴이 서서히 멎는 소리
      source.playbackRate.cancelScheduledValues(end);
      source.playbackRate.setValueAtTime(1, end);
      source.playbackRate.linearRampToValueAtTime(0.45, end + 0.5);
    }
    fall.gain.setValueAtTime(1, end);
    fall.gain.linearRampToValueAtTime(0, end + 0.55);
    source.stop(end + 0.6);
  };
  /* 틀었는데 시간이 흐르지 않으면 소리가 안 나는 것이다. 길을 새로 열어 두 번까지 다시 틀고, 그래도 안 되면 다음에 누를 때 튼다.
     무선 이어폰처럼 스피커가 늦게 열리는 동안에는 새로 열지 않고 기다린다. 그때 새로 열면 처음부터 다시 기다리게 된다 */
  const watch = (mine, left = 5, seen = false) => {
    setTimeout(() => {
      if (voice !== mine || document.hidden) return;
      const running = context.state === 'running';
      if (running && context.currentTime > mine.at + 0.2) {
        tries = 0;
        return;
      }
      if (left && !(running && seen)) {
        watch(mine, left - 1, running);
        return;
      }
      worn = true;
      if (tries >= 2) return;
      tries += 1;
      renew();
    }, 900);
  };
  /* 잘 나오다가 도중에 멎기도 한다. 그때도 길은 열려 있다고 하니, 2초마다 시간이 흘렀는지 견주어 보고 멎었으면 이어서 다시 튼다 */
  let beat = null;
  setInterval(() => {
    const last = beat;
    beat = voice && !document.hidden ? { voice, time: context.currentTime } : null;
    if (!beat || last?.voice !== voice || last.time < voice.at + 0.2 || beat.time - last.time > 0.1) return;
    worn = true;                          // 누르지 않아 못 트는 브라우저에서는 다음에 누를 때 튼다
    if (tries >= 2) return;
    tries += 1;
    renew();
  }, 2000);
  /* 소리 길을 새로 열고, 들려야 할 것을 거기서 다시 튼다. 노래는 나오던 자리(mark)부터 이어진다 */
  const mark = () => {
    if (voice && voice.id !== BGM) spot = { id: voice.id, from: (voice.from + context.currentTime - voice.at) % voice.long };
  };
  const renew = () => {
    const old = context;
    mark();
    retire();
    context = null;
    if (!wake()) return false;
    worn = false;
    if (old) setTimeout(() => old.close().catch(() => {}), 700);   // 앞 소리가 사그라진 뒤에 닫는다
    now = '';
    render(store.state, store.state);
    return true;
  };

  /* ---------- 상태 → 소리와 단추 ---------- */
  const render = (state, before) => {
    const next = heard(state);
    document.querySelectorAll('[data-sound-toggle]').forEach((button) => button.setAttribute('aria-pressed', String(Boolean(next || state.taping || (state.cue && !state.hush)))));
    if (!before || !context || next === now) return;
    now = next;
    retire();
    Site.tell('sound', { on: state.on, song: next === BGM ? '' : next });
    if (!next) return;
    tape(next).then((buffer) => {
      if (now === next && !voice) start(next, buffer);    // 받는 사이에 다른 곡으로 바뀌었으면 틀지 않는다
    }).catch((error) => {
      console.warn('소리를 틀지 못했어요:', error.message);
      if (now !== next) return;
      if (next === BGM) {                 // 끄지 않는다. 끄면 만지는 소리까지 함께 사라진 채 돌아오지 않는다
        missed = true;
        now = '';
        return;
      }
      store.set({ song: '', deck: '' });
      Site.tell('sound', { on: store.state.on, song: '', failed: next });
    });
  };
  store.subscribe(render);

  /* 들리는 동안 누르면 모두 끄고, 조용할 때 누르면 켠다. 카세트가 돌고 있었으면 그 노래가 돌아온다 */
  const toggle = () => {
    if (!wake()) return;
    const { on, taping, cue, hush } = store.state;
    const quiet = taping ? !on : cue ? hush : !heard(store.state);   // 영상에 담는 동안에는 다 담은 뒤의 배경음악을, 카세트가 들어가는 동안에는 곧 나올 노래를 켜고 끈다
    Site.keep.write(KEY, quiet ? 'on' : 'off');
    store.set({ on: quiet, hush: !quiet, held: false });
  };
  document.addEventListener('click', ({ target }) => {
    if (target.closest('[data-sound-toggle]')) toggle();
  });

  /* 어디든 처음 누른 순간에 시작한다. 지난번에 껐으면 조용히 둔다. 그 뒤로는 누를 때마다 멎어 있지 않은지만 본다 */
  let waiting = Site.keep.read(KEY) !== 'off';
  /* 첫 누름에서 바로 깔리도록 배경음악을 한가할 때 미리 받아 풀어 둔다. 소리를 끈 방문자와 데이터를 아끼는 방문자에게는 하지 않는다 */
  if (waiting && !navigator.connection?.saveData) addEventListener('load', () => setTimeout(() => tape(BGM).catch(() => {}), 1500), { once: true });
  /* 누르기 전에도 소리를 허락하는 브라우저(자주 온 방문자, 자동 재생을 켜 둔 방문자)에서는 유리가 덮인 첫 화면부터 깔린다.
     소리 없는 짧은 소리를 틀어 물어보고, 막혀 있으면 첫 누름을 기다린다 */
  const HUSH = `data:audio/wav;base64,UklGRsQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0Ya${'A'.repeat(218)}`;   // 소리 없는 0.01초
  const early = async () => {
    try {
      await new Audio(HUSH).play();       // 막혀 있으면 여기서 그만둔다
    } catch {
      return;
    }
    if (!waiting || document.hidden || !wake()) return;
    await within(context.resume(), 1500).catch(() => {});
    if (!waiting || context.state !== 'running') return;
    waiting = false;
    store.set({ on: true });
  };
  if (waiting) addEventListener('load', early, { once: true });
  const touch = ({ target, key, metaKey, ctrlKey }) => {
    if (key && (metaKey || ctrlKey || ['Meta', 'Control', 'Alt', 'Shift', 'Escape'].includes(key))) return;   // 새로고침이나 화면 사진 단축키는 누른 것으로 치지 않는다
    if (navigator.userActivation && !navigator.userActivation.isActive) return;
    if (key && waiting && document.documentElement.classList.contains('sound-asking')) return;   // 묻고 있는 동안 Tab으로 YES, NO를 고르러 가는 것은 대답이 아니다
    if (target.closest?.('[data-sound-key]')) return;   // 플레이어의 단추와 노래 단추는 스스로 소리를 켜고 끈다
    const own = target.closest?.('[data-sound-toggle]');
    if (waiting) {
      waiting = false;
      if (!own && wake()) store.set({ on: true });
    } else if (worn && !store.state.taping) {
      tries = 0;
      renew();
    } else {
      if (context && context.state !== 'running') wake();
      if (missed && !own) {
        missed = false;
        render(store.state, store.state);
      }
    }
  };
  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach((name) => addEventListener(name, touch, { capture: true, passive: true }));

  /* 다른 탭으로 가면 쉬고, 돌아오면 이어서 나온다 */
  document.addEventListener('visibilitychange', () => {
    if (!context) return;
    if (document.hidden) context.suspend().catch(() => {});
    else {                                // 멈추는 중이라 아직 running으로 보일 수 있어 묻지 않고 연다
      context.resume().catch(() => {});
      worn = true;                        // 사파리는 돌아온 뒤 running인데 조용할 때가 있어, 다음에 누를 때 새로 연다
    }
  });

  /* 누른 순간에 소리 길을 새로 연다. 틀 때까지 배경음악은 비켜서 있다 */
  const fresh = () => {
    store.set({ song: '', cue: true, held: false, hush: false });
    tries = 0;
    return store.state.taping ? wake() : renew();
  };

  Site.music = {
    get song() { return now === BGM ? '' : now; },
    get on() { return store.state.on; },
    /* 아직 첫 누름을 기다리는지, 그리고 "소리를 켤까요?"(js/features/sound-ask.js)에 누른 대답 */
    get waiting() { return waiting; },
    answer(yes) {
      if (yes && !wake()) return;
      waiting = false;
      Site.keep.write(KEY, yes ? 'on' : 'off');
      store.set({ on: yes, hush: !yes, held: false });
    },
    /* 카세트 노래가 정말 스피커로 나가고 있는지 */
    get sounding() { return Boolean(now && now !== BGM && context?.state === 'running' && !(worn && tries >= 2)); },
    toggle,
    /* 만지는 소리(js/sound/feel.js)가 나는 동안 배경음악이 살짝 비켜섰다가 hold(초) 뒤에 돌아온다 */
    ease(hold) {
      if (voice?.id !== BGM) return;
      const { gain } = voice.dip;
      const at = context.currentTime;
      gain.cancelScheduledValues(at);
      gain.setTargetAtTime(DIP, at, 0.12);
      gain.setTargetAtTime(1, at + hold, 0.8);
    },
    /* 노래를 미리 받아 둔다. 데이터를 아끼는 방문자에게는 하지 않는다 */
    async stock(ids) {
      if (navigator.connection?.saveData) return;
      for (const id of ids) await pull(id).catch(() => {});
    },
    /* 카세트가 들어가는 동안 노래를 준비한다. 새로 넣으면 늘 처음부터 */
    ready(id) {
      if (!fresh()) return;
      spot = null;
      tape(id).catch(() => {});
    },
    /* 플레이어의 재생 단추와 정지 단추. 멈춘 자리부터 이어진다 */
    press(id) { if (fresh()) store.set({ song: id, cue: false }); },
    hold() {
      mark();
      store.set({ song: '', cue: false, held: true });
    },
    play(id) { if (worn && !store.state.taping ? renew() : wake()) store.set({ song: id, cue: false, held: false, hush: false }); },
    /* 준비한 노래를 틀거나, 떠났다 돌아왔을 때 다시 튼다. 그 사이 소리를 껐으면 조용한 채로 둔다 */
    back(id) { if (wake()) store.set({ song: id, cue: false, held: false }); },
    /* 꾸미고 있는 카세트의 노래. 배경음악이 켜져 있으면 그 자리에 대신 나온다. ''이면 배경음악으로 돌아간다 */
    deck(id) { store.set({ deck: id }); },
    stop() {
      spot = null;
      store.set({ song: '', cue: false, held: false });
    },
    /* 영상에 담을 소리. 스피커로 나가는 것과 같은 노래를 정한 자리부터 처음과 끝을 다듬어 흘려보낸다 */
    async tap(id, from, seconds) {
      if (!wake()) throw new Error('소리를 쓸 수 없는 브라우저');
      store.set({ song: '', taping: true });
      try {
        const source = context.createBufferSource();
        source.buffer = await tape(id);
        const gain = context.createGain();
        const out = context.createMediaStreamDestination();
        source.connect(gain);
        gain.connect(out);
        gain.connect(context.destination);
        return {
          track: out.stream.getAudioTracks()[0],
          begin() {
            const at = context.currentTime;
            gain.gain.setValueAtTime(0, at);
            gain.gain.linearRampToValueAtTime(LEVEL.song, at + 0.25);
            gain.gain.setValueAtTime(LEVEL.song, at + seconds - 1.6);
            gain.gain.linearRampToValueAtTime(0, at + seconds - 0.05);
            source.start(at, from, seconds + 0.5);
          },
          end() {
            try { source.stop(); } catch { /* 시작하기 전에 그만둔 것 */ }
            gain.disconnect();
            worn = true;                  // 녹음에 쓴 길은 브라우저에 따라 조용해질 수 있어 다시 쓰지 않는다
            store.set({ taping: false });
          }
        };
      } catch (error) {
        store.set({ taping: false });
        throw error;
      }
    }
  };
})();
