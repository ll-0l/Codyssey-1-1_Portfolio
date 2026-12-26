/* 소리: 배경음악과 카세트 노래.
   방문자의 첫 click이나 키 → store의 on → 배경음악이 서서히 들어온다(브라우저는 그 전의 소리를 막는다).
   소리 단추 click → on이 바뀜 → 모두 끄거나 다시 켠다. 끈 것은 다음에 와도 지킨다.
   카세트 play(id) → store의 song이 바뀜 → 배경음악은 비켜서고 그 노래가 나옴. 빼면 배경음악이 멈췄던 자리부터 이어진다.
   곡마다 다 풀어 둔 소리를 그때그때 새 줄(voice)로 틀어, 빨리 바꿔도 앞 곡의 멈춤이 뒤 곡에 닿지 않는다 */
(() => {
  'use strict';
  const KEY = 'site-music';
  const BGM = 'bgm';
  const LEVEL = { bgm: 0.55, song: 0.9 };
  const RATE = 32000;                     // 풀어 둔 소리의 촘촘함. 곡에 16kHz 위가 거의 없어 자리를 3분의 1 아낀다
  const store = Site.createStore({ on: false, song: '', hush: false, taping: false });
  /* 지금 들려야 할 것 하나: 노래 > 배경음악 > 없음 */
  const heard = ({ on, song, hush, taping }) => (taping ? '' : song && !hush ? song : on ? BGM : '');
  let context = null;
  let now = '';                           // 들려야 할 곡
  let voice = null;                       // 지금 나오는 줄
  let rest = 0;                           // 배경음악이 멈춘 자리(초)

  /* 누른 순간에 불러야 한다. 사파리는 다른 탭이나 전화 뒤에 멎은 채로 두기도 해서 누를 때마다 살핀다 */
  const wake = () => {
    if (!context) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return false;
      context = new Context();
    }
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
  const unroll = async (id) => {
    const data = await pull(id);
    try {
      return await new OfflineAudioContext(2, 1, RATE).decodeAudioData(data.slice(0));
    } catch {
      return context.decodeAudioData(data.slice(0));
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

  /* ---------- 줄 하나: source → 들어오는 gain → 나가는 gain → 스피커 ---------- */
  const start = (id, buffer) => {
    const source = context.createBufferSource();
    const rise = context.createGain();
    const fall = context.createGain();
    const at = context.currentTime;
    const from = id === BGM ? rest : 0;
    source.buffer = buffer;
    source.loop = true;
    source.connect(rise).connect(fall).connect(context.destination);
    rise.gain.setValueAtTime(0, at);
    rise.gain.linearRampToValueAtTime(id === BGM ? LEVEL.bgm : LEVEL.song, at + (id === BGM ? 2.4 : 0.25));
    if (id !== BGM && !Site.isCalm()) {   // 릴이 서서히 돌기 시작하는 소리
      source.playbackRate.setValueAtTime(0.6, at);
      source.playbackRate.linearRampToValueAtTime(1, at + 0.45);
    }
    source.start(at, from);
    voice = { id, source, fall, at, from, long: buffer.duration };
  };
  const retire = () => {
    if (!voice) return;
    const { id, source, fall, at, from, long } = voice;
    const end = context.currentTime;
    voice = null;
    if (id === BGM) rest = (from + end - at) % long;
    else {                                // 릴이 서서히 멎는 소리
      source.playbackRate.cancelScheduledValues(end);
      source.playbackRate.setValueAtTime(1, end);
      source.playbackRate.linearRampToValueAtTime(0.45, end + 0.5);
    }
    fall.gain.setValueAtTime(1, end);
    fall.gain.linearRampToValueAtTime(0, end + 0.55);
    source.stop(end + 0.6);
  };

  /* ---------- 상태 → 소리와 단추 ---------- */
  const render = (state, before) => {
    const next = heard(state);
    document.querySelectorAll('[data-sound-toggle]').forEach((button) => button.setAttribute('aria-pressed', String(Boolean(next || state.taping))));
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
      store.set(next === BGM ? { on: false } : { song: '' });
      if (next !== BGM) Site.tell('sound', { on: store.state.on, song: '', failed: next });
    });
  };
  store.subscribe(render);

  /* 들리는 동안 누르면 모두 끄고, 조용할 때 누르면 켠다. 카세트가 돌고 있었으면 그 노래가 돌아온다 */
  const toggle = () => {
    if (!wake()) return;
    const { on, taping } = store.state;
    const quiet = taping ? !on : !heard(store.state);   // 영상에 담는 동안에는 다 담은 뒤의 배경음악을 켜고 끈다
    Site.keep.write(KEY, quiet ? 'on' : 'off');
    store.set({ on: quiet, hush: !quiet });
  };
  document.addEventListener('click', ({ target }) => {
    if (target.closest('[data-sound-toggle]')) toggle();
  });

  /* 어디든 처음 누른 순간에 시작한다. 지난번에 껐으면 조용히 둔다. 그 뒤로는 누를 때마다 멎어 있지 않은지만 본다 */
  let waiting = Site.keep.read(KEY) !== 'off';
  const touch = ({ target }) => {
    if (navigator.userActivation && !navigator.userActivation.isActive) return;
    const own = target.closest?.('[data-sound-toggle]');
    if (waiting) {
      waiting = false;
      if (!own && wake()) store.set({ on: true });
    } else if (context && context.state !== 'running') wake();
  };
  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach((name) => addEventListener(name, touch, { capture: true, passive: true }));

  /* 다른 탭으로 가면 쉬고, 돌아오면 이어서 나온다 */
  document.addEventListener('visibilitychange', () => {
    if (!context) return;
    if (document.hidden) context.suspend().catch(() => {});
    else wake();
  });

  Site.music = {
    get song() { return now === BGM ? '' : now; },
    get on() { return store.state.on; },
    toggle,
    /* 노래를 미리 받아 둔다. 데이터를 아끼는 방문자에게는 하지 않는다 */
    async stock(ids) {
      if (navigator.connection?.saveData) return;
      for (const id of ids) await pull(id).catch(() => {});
    },
    /* 조금 뒤에 틀 노래를 누른 순간에 풀어 둔다 */
    ready(id) { if (wake()) tape(id).catch(() => {}); },
    play(id) { if (wake()) store.set({ song: id, hush: false }); },
    /* 떠났다 돌아왔을 때 다시 튼다. 그 사이 소리를 껐으면 조용한 채로 둔다 */
    back(id) { if (wake()) store.set({ song: id }); },
    stop() { store.set({ song: '' }); },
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
