/* 영상으로 가져가기: 하늘 앞에 세운 카세트의 릴이 돌고, 고른 노래가 나온다.
   캔버스와 노래를 브라우저의 MediaRecorder에 함께 흘려보내 담는다. 테이프에 녹음하듯 노래가 나오는 만큼 걸린다 */
Site.ending.VIDEO = (() => {
  'use strict';
  const { CASSETTE, MAKE, SAVE, SONGS } = Site.ending;
  const LONG = 15;                        // 초
  const [W, H] = [720, 1280];
  const TURN = -2.4;                      // 릴이 1초에 도는 각도(플레이어와 같다)
  /* 휴대폰 사진첩과 메신저에서 바로 열리는 mp4가 먼저, 안 되면 webm */
  const type = [
    'video/mp4;codecs=avc1.42E01F,mp4a.40.2',
    'video/mp4;codecs=avc1.4D401F,mp4a.40.2',
    'video/mp4;codecs=avc1.64001F,mp4a.40.2',
    'video/mp4;codecs=avc1.42E01F,opus',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm'
  ].find((name) => window.MediaRecorder?.isTypeSupported?.(name));
  const able = Boolean(type && HTMLCanvasElement.prototype.captureStream && (window.AudioContext || window.webkitAudioContext));

  const make = async (step) => {
    const id = MAKE.st.song;
    const sound = await Site.music.tap(id, SONGS[id].from, LONG);
    try {
      return await film(sound, step);
    } finally {
      sound.end();                        // 어디서 그만두더라도 소리를 돌려준다. 안 그러면 그 뒤로 노래가 나오지 않는다
    }
  };
  const film = async (sound, step) => {
    const board = document.createElement('canvas');
    board.width = W;
    board.height = H;
    const pen = board.getContext('2d', { alpha: false });
    const scene = await SAVE.scene();     // 하늘과 책상은 한 번만 그려 두고, 장마다 카세트만 다시 그린다
    const k = W / scene.width;
    const from = CASSETTE.angle;
    const draw = (seconds) => {
      pen.setTransform(k, 0, 0, k, 0, 0);
      pen.drawImage(scene.back, 0, 0);
      CASSETTE.film(from + seconds * TURN, (tape) => scene.stand(pen, tape));
      pen.drawImage(scene.light, 0, 0, scene.width, scene.height);
    };
    draw(0);
    const stream = board.captureStream(30);
    stream.addTrack(sound.track);
    const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 5e6, audioBitsPerSecond: 160e3 });
    const parts = [];
    recorder.addEventListener('dataavailable', ({ data }) => { if (data.size) parts.push(data); });
    const done = new Promise((resolve, reject) => {
      recorder.addEventListener('stop', resolve, { once: true });
      recorder.addEventListener('error', ({ error }) => reject(error ?? new Error('녹화가 멈춤')), { once: true });
    });
    let left = false;                     // 다른 탭으로 가면 그림이 멈추므로 담기를 그만둔다
    const leave = () => { if (document.hidden) left = true; };
    document.addEventListener('visibilitychange', leave);
    try {
      recorder.start();
      sound.begin();
      const begin = performance.now();
      await new Promise((resolve, reject) => {
        const tick = () => {
          const seconds = (performance.now() - begin) / 1000;
          if (left) return reject(new Error('화면을 떠남'));
          if (recorder.state === 'inactive') return reject(new Error('녹화가 멈춤'));
          draw(Math.min(seconds, LONG));
          step?.(Math.min(1, seconds / LONG));
          return seconds < LONG ? requestAnimationFrame(tick) : resolve();
        };
        /* 다른 탭으로 가면 그리기가 멈춰 tick이 다시 불리지 않으니, 떠난 순간에도 살핀다 */
        document.addEventListener('visibilitychange', () => { if (document.hidden) reject(new Error('화면을 떠남')); }, { once: true });
        requestAnimationFrame(tick);
      });
      recorder.stop();
      await done;
    } finally {
      document.removeEventListener('visibilitychange', leave);
      if (recorder.state !== 'inactive') recorder.stop();
      stream.getTracks().forEach((track) => track.stop());
      CASSETTE.film(null);
    }
    return new Blob(parts, { type: type.split(';')[0] });
  };

  return { able, make, ext: type?.startsWith('video/webm') ? 'webm' : 'mp4' };
})();
