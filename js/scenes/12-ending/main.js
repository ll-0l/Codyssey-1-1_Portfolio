/* 12번의 시작: 가까이 오면 그림을 받고, 화면에 보이는 동안만 카세트를 그린다 */
(() => {
  'use strict';
  const { CASSETTE, MAKE, PLAYER, MAIL, FLIP, LEAD } = Site.ending;
  const room = document.getElementById('contact');
  let last = 0;
  let frame = 0;

  /* 자바스크립트가 돌면 메일 창은 접어 두고 카세트부터 보여 준다 */
  room.classList.add('live');
  document.getElementById('end-mail').hidden = true;
  document.getElementById('end-cv').append(CASSETTE.canvas);
  MAKE.show('song');
  PLAYER.fit();
  PLAYER.ready();
  CASSETTE.mood(Site.theme.dark);
  document.addEventListener('site:theme', ({ detail }) => CASSETTE.mood(detail.dark));

  FLIP?.start();                          // 11→12 이음(flip.js)이 없는 판도 있다

  /* ---------- 그리기: 보이는 동안만 ---------- */
  const tick = (time) => {
    if (!room.classList.contains('live')) return;   // 카세트를 못 그리면 움직일 것도 없다
    const gap = Math.min(0.05, Math.max(0.004, (time - last) / 1000));   // 막 깨어난 첫 장은 거꾸로 셈될 수 있다
    last = time;
    if (!FLIP?.turning) {                 // 카세트가 뒤집혀 오는 동안에는 찍어 둔 그림이 대신한다
      CASSETTE.tick(gap);
      PLAYER.tick(gap);
      LEAD.tick(gap);
      MAIL.tick(gap);
    }
    frame = requestAnimationFrame(tick);
  };
  new IntersectionObserver((seen) => {   // 알림이 여러 개 한꺼번에 오면 마지막 것이 지금이다
    cancelAnimationFrame(frame);
    if (!seen.at(-1).isIntersecting) {
      PLAYER.here(false);
      return;
    }
    PLAYER.here(true);
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }).observe(room);

  /* ---------- 준비: 세 화면 앞에서 ---------- */
  Site.stage.near(room, async () => {
    room.classList.add('near');
    if (Site.music.on) Site.music.stock([MAKE.st.song]);   // 꾸미기를 누르면 바로 나올 노래
    room.querySelectorAll('img').forEach((image) => {
      image.loading = 'eager';
    });
    try {
      await Promise.all([CASSETTE.load(), document.fonts.ready]);
      await MAKE.paint();
      PLAYER.fit();
      room.dispatchEvent(new Event('site:cassette'));   // 카세트를 그릴 수 있게 되었다
    } catch (error) {
      /* WebGL이 없으면 문장과 메일 창만 남긴다 */
      console.warn('카세트를 그리지 못해 메일 창만 보여요:', error.message);
      room.classList.remove('live');
      FLIP?.settle();
      MAIL.open(false);                    // 아직 앞 장면을 보고 있을 때라 초점은 건드리지 않는다
    }
  });
})();
