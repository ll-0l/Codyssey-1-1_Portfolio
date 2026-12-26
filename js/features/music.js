/* 소리: 배경음악과 카세트 노래.
   단추 click → store의 on이 바뀜 → 배경음악이 서서히 들어오거나 물러남.
   카세트 play(id) → store의 song이 바뀜 → 배경음악은 비켜서고 그 노래가 나옴. 빼면 다시 배경음악.
   브라우저는 방문자가 누르기 전의 소리를 막으므로, 누르기 전에는 아무 소리도 내지 않고 파일도 받지 않는다 */
(() => {
  'use strict';
  const KEY = 'site-sound';
  const BGM = 'audio/bgm.mp3';
  const LEVEL = { bgm: 0.55, song: 0.9 };
  const store = Site.createStore({ on: false, song: '' });
  let context = null;
  let tapes = null;                       // { bgm, song }: 각각 { audio, gain }

  /* ---------- 소리의 길: audio → gain → 스피커 ---------- */
  const build = (src, loop) => {
    const audio = new Audio();
    audio.preload = 'none';
    audio.loop = loop;
    if (src) audio.src = src;
    audio.preservesPitch = false;         // 테이프처럼 느려지면 음도 함께 낮아진다
    const gain = context.createGain();
    gain.gain.value = 0;
    context.createMediaElementSource(audio).connect(gain).connect(context.destination);
    return { audio, gain, timer: 0 };
  };
  const wake = () => {
    if (!context) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return false;
      context = new Context();
      tapes = { bgm: build(BGM, true), song: build('', true) };
    }
    if (context.state !== 'running') context.resume();
    return true;
  };
  const fade = (tape, to, seconds) => {
    const now = context.currentTime;
    const { gain } = tape.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(to, now + seconds);
  };
  const start = (tape, level, seconds) => {
    clearTimeout(tape.timer);
    tape.audio.play().catch((error) => {
      if (error.name === 'AbortError') return;                        // 곧바로 다시 멈춘 것
      console.warn('소리를 틀지 못했어요:', error.message);
      store.set({ on: false, song: '' });
    });
    fade(tape, level, seconds);
  };
  const stop = (tape, seconds) => {
    clearTimeout(tape.timer);
    fade(tape, 0, seconds);
    tape.timer = setTimeout(() => tape.audio.pause(), seconds * 1000 + 60);
  };
  /* 릴이 서서히 돌기 시작하고 서서히 멎는 소리 */
  const reel = ({ audio }, from, to, seconds) => {
    const begin = performance.now();
    const step = () => {
      const p = Math.min(1, (performance.now() - begin) / (seconds * 1000));
      audio.playbackRate = from + (to - from) * p;
      if (p < 1 && !audio.paused) requestAnimationFrame(step);
    };
    step();
  };

  /* ---------- 상태 → 소리와 단추 ---------- */
  const render = ({ on, song }, before) => {
    const heard = on || Boolean(song);
    document.querySelectorAll('[data-sound-toggle]').forEach((button) => button.setAttribute('aria-pressed', String(heard)));
    if (!before || !context) return;
    if (song !== before.song) {
      if (song) {
        if (tapes.song.audio.dataset.song !== song) {
          tapes.song.audio.dataset.song = song;
          tapes.song.audio.src = `audio/song-${song}.mp3`;
        }
        tapes.song.audio.currentTime = 0;
        start(tapes.song, LEVEL.song, 0.25);
        reel(tapes.song, 0.6, 1, Site.isCalm() ? 0 : 0.45);
      } else {
        stop(tapes.song, 0.5);
        reel(tapes.song, 1, 0.45, 0.5);
      }
    }
    const back = on && !song;
    if (back !== (before.on && !before.song)) {
      if (back) start(tapes.bgm, LEVEL.bgm, 2.4);
      else stop(tapes.bgm, song ? 0.7 : 0.5);
    }
    Site.tell('sound', { on, song });
  };
  store.subscribe(render);

  /* 들리는 동안 누르면 모두 끄고, 조용할 때 누르면 배경음악을 켠다 */
  const toggle = () => {
    if (!wake()) return;
    const quiet = !store.state.on && !store.state.song;
    Site.keep.write(KEY, quiet ? 'on' : 'off');
    store.set({ on: quiet, song: '' });
  };
  document.addEventListener('click', ({ target }) => {
    if (target.closest('[data-sound-toggle]')) toggle();
  });

  /* 지난번에 켜 두었으면 처음 누르는 순간 다시 들려준다. 그 전에는 꺼진 것으로 보인다 */
  if (Site.keep.read(KEY) === 'on') {
    const first = ({ target }) => {
      removeEventListener('click', first, true);
      if (!target.closest?.('[data-sound-toggle]') && wake()) store.set({ on: true });
    };
    addEventListener('click', first, true);
  }

  /* 다른 탭으로 가면 쉬고, 돌아오면 이어서 나온다 */
  document.addEventListener('visibilitychange', () => {
    if (!context) return;
    const { on, song } = store.state;
    if (document.hidden) Object.values(tapes).forEach(({ audio }) => audio.pause());
    else if (song) tapes.song.audio.play().catch(() => {});
    else if (on) tapes.bgm.audio.play().catch(() => {});
  });

  Site.music = {
    get song() { return store.state.song; },
    get on() { return store.state.on; },
    toggle,
    /* 누른 순간에 불러 둔다. 조금 뒤에 틀 노래를 미리 받고, 사파리가 나중의 재생을 막지 않게 한다 */
    ready(id) {
      if (!wake() || store.state.song === id) return;
      const { audio } = tapes.song;
      audio.dataset.song = id;
      audio.src = `audio/song-${id}.mp3`;
      audio.play().then(() => { if (!store.state.song) audio.pause(); }, () => {});
    },
    play(id) { if (wake()) store.set({ song: id }); },
    stop() { store.set({ song: '' }); },
    /* 영상에 담을 소리. 스피커로 나가는 것과 같은 노래를 정한 자리부터 처음과 끝을 다듬어 흘려보낸다 */
    async tap(id, from, seconds) {
      if (!wake()) throw new Error('소리를 쓸 수 없는 브라우저');
      store.set({ song: '' });
      const data = await (await fetch(`audio/song-${id}.mp3`)).arrayBuffer();
      const buffer = await context.decodeAudioData(data);
      const source = context.createBufferSource();
      const gain = context.createGain();
      const out = context.createMediaStreamDestination();
      source.buffer = buffer;
      source.connect(gain);
      gain.connect(out);
      gain.connect(context.destination);
      stop(tapes.bgm, 0.2);
      return {
        track: out.stream.getAudioTracks()[0],
        begin() {
          const now = context.currentTime;
          gain.gain.setValueAtTime(0, now);
          gain.gain.linearRampToValueAtTime(LEVEL.song, now + 0.25);
          gain.gain.setValueAtTime(LEVEL.song, now + seconds - 1.6);
          gain.gain.linearRampToValueAtTime(0, now + seconds - 0.05);
          source.start(now, from, seconds + 0.5);
        },
        end() {
          try { source.stop(); } catch { /* 시작하기 전에 그만둔 것 */ }
          gain.disconnect();
          if (store.state.on && !store.state.song) start(tapes.bgm, LEVEL.bgm, 2.4);
        }
      };
    }
  };
})();
