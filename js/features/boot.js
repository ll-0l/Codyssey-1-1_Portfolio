/* 로딩 화면의 움직임. 얼마나 받았는지(0~1)를 상태로 두고, 그만큼만 녹은 유리를 붓게 한다(boot-pour.js).
   준비가 끝나면 남은 유리를 마저 붓고 식힌 뒤 걷고 site:lift를 알린다. 첫 화면(01-welcome/main.js)이 그 자리에서 카메라를 이어받는다.
   무엇을 기다리는지는 boot-watch.js가 안다 */
(() => {
  'use strict';
  const MOST = 3200;                      // 남은 유리를 붓고 식히는 데 쓰는 시간의 끝. 보통은 2.3초쯤
  const HURRY = 4;                        // 누르거나 굴리면 이만큼 빨리
  const LIFT = 200;                       // 걷히는 시간. boot.css의 done 규칙과 같게
  const pictures = (el) => [...getComputedStyle(el).backgroundImage.matchAll(/url\("(.*?)"\)/g)].map(([, url]) => url);
  const load = (url) => new Promise((done, fail) => {
    const img = new Image();
    img.addEventListener('load', () => done(img));
    img.addEventListener('error', fail);
    img.src = url;
  });

  const open = (el) => {
    let over = false;
    const store = Site.createStore({ part: 0, lit: false, done: false });
    let pour = null;
    store.subscribe(({ part, lit, done }) => {
      pour?.want(part);
      el.classList.toggle('lit', lit);
      el.classList.toggle('done', done);
    });
    /* 고리와 홈이 든 그림을 다 받은 뒤에 꺼낸다. 실패하면 종이만 보인다 */
    const glass = el.querySelector('.glass');
    const canvas = el.querySelector('.melt');
    const seat = () => {
      const { x, y, r } = boot.ring();
      const { left, top } = canvas.getBoundingClientRect();
      return { x: x - left, y: y - top, r };
    };
    load(pictures(glass)[0]).then(async (sheet) => {
      if (over) return;
      store.set({ lit: true });           // 종이의 홈이 먼저 보인다
      if (!Site.isCalm()) {
        try { pour = Site.pour.create(canvas, [sheet, await load(canvas.dataset.melt)], seat, Site.theme.dark); } catch { /* 못 그리면 다 채워진 고리를 보인다 */ }
      }
      if (!pour) el.classList.add('still');
      else if (!over) {
        pour.want(store.state.part);
        requestAnimationFrame(run);
      }
    }).catch(() => {});

    /* 붓기. 장 사이가 길어도 흐름은 잘게 나누어 셈한다 */
    let last = 0;
    let rush = 1;
    let cold = null;                      // 다 식으면 부를 것
    const run = (at) => {
      if (!pour) return;
      let time = Math.min(Math.max(at - (last || at), 4), 500) * rush / 1000;
      last = at;
      let end = false;
      for (; time > 0 && !end; time -= 1 / 60) end = pour.step(Math.min(time, 1 / 60), Boolean(cold));
      pour.draw();
      el.style.setProperty('--bare', pour.bare.toFixed(3));
      if (end) cold();
      else requestAnimationFrame(run);
    };
    const hurry = () => { rush = HURRY; };
    const pourOut = () => new Promise((done) => {
      cold = done;
      ['pointerdown', 'wheel', 'keydown'].forEach((name) => addEventListener(name, hurry, { once: true, passive: true }));
      setTimeout(done, MOST);
    });

    const lift = (film) => {
      Site.boot.now = null;
      store.set({ done: true });
      document.dispatchEvent(new CustomEvent('site:lift', { detail: { film } }));
      setTimeout(() => {
        el.remove();
        pour?.end();
        pour = null;
      }, LIFT);
    };
    const boot = {
      el,
      /* 뒤로 가지 않는다. 받을 것이 늘어도 그림이 거꾸로 움직이지 않게 */
      set: (part) => { if (!over) store.set({ part: Math.max(store.state.part, Math.min(part, 1)) }); },
      /* plain이면 여는 장면 없이 종이만 걷는다 */
      finish: async (plain = false) => {
        if (over) return;
        over = true;
        const film = !plain && store.state.lit && document.documentElement.classList.contains('opening');      // 첫 화면이 밑에서 기다리고 있을 때만
        if (film) {
          store.set({ part: 1 });
          el.classList.toggle('keeps', Boolean(Site.boot.wanted?.()));
          if (pour) await pourOut();
          else el.classList.add('still');  // 녹은 유리 그림이 아직 오지 않았다
          if (rush === 1) await Site.boot.ask?.(el, boot.ring);      // 소리를 열 click을 잠깐 띄운다(boot-tap.js)
        }
        lift(film);
      },
      /* 유리 ㅇ의 가운데와 반지름 (화면의 px) */
      ring: () => {
        const { left, top, width, height } = glass.getBoundingClientRect();
        return { x: left + width / 2, y: top + height / 2, r: width / 2.082 };
      },
      /* 지금 깔린 빈 종이: 솜결 한 칸과 종이 색 그림 */
      paper: async () => {
        try {
          const [fleck, ground] = await Promise.all(pictures(el.querySelector('.ground')).map(load));
          return ground ? { fleck, ground, wide: 280 } : null;
        } catch { return null; }
      }
    };
    Site.boot.now = boot;
    return boot;
  };
  Site.boot = { open, now: null };
})();
