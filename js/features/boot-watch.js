/* 로딩 화면이 기다리는 것: 첫 화면을 그리는 데 필요한 파일과 유리의 준비.
   받은 크기를 세어 진행률로 넘기면 그만큼만 유리가 부어진다. 인터넷이 더디면 유리도 천천히, 빠르면 빨리 찬다.
   첫 화면이 준비되면(#hero.ready) 유리를 마저 붓고 여는 장면으로 넘긴다.
   걷히는 길은 넷이다: 준비됨 / 다른 구역으로 바로 들어옴 / 5초 동안 아무것도 못 받음 / 15초가 지남 */
(() => {
  'use strict';
  const LIMIT = 15000;                    // 이보다 오래 가리지 않는다. boot.css의 boot-late와 같게
  const STUCK = 5000;
  const TOTAL = 3.2e6;                   // 첫 화면이 준비될 때까지 받는 크기 (바이트, 압축을 푼 뒤). 어림이면 된다: 모자라거나 남으면 끝에서 맞춘다
  const el = document.querySelector('[data-boot]');
  const hero = document.getElementById('hero');
  if (!el || !hero) return;
  const boot = Site.boot.open(el);

  /* ---------- 받은 만큼 ---------- */
  const art = hero.querySelector(Site.theme.dark ? '.night img' : '.day img');      // 지금 보일 첫 화면 그림
  let got = 0;
  let speed = 0;                          // 1ms에 받는 크기
  let last = performance.now();           // 마지막으로 무엇인가 다 받은 때
  const count = (list) => {
    list.getEntries().forEach(({ decodedBodySize, responseEnd }) => {
      got += decodedBodySize;
      last = Math.max(last, responseEnd);
    });
    speed = got / last;
  };
  /* 큰 파일 하나를 받는 동안에도 멈춰 보이지 않게, 지금까지의 빠르기로 받고 있는 만큼을 어림한다 */
  const show = () => {
    const wait = performance.now() - last;
    if (watch && wait > STUCK) { lift(true); return; }
    boot.set(Math.min((got + 240000 * (1 - Math.exp(-wait * speed / 240000))) / TOTAL, .94));      // 나머지는 유리를 그릴 준비
  };
  const beat = setInterval(show, 100);
  let watch = null;
  try {
    watch = new PerformanceObserver(count);
    watch.observe({ type: 'resource', buffered: true });
  } catch { watch = null; /* 재지 못하는 브라우저에서는 준비될 때까지 가늘게 붓는다 */ }

  /* ---------- 걷기 ---------- */
  let seen = null;
  const lift = (plain) => {
    clearInterval(beat);
    watch?.disconnect();
    seen?.disconnect();
    clearTimeout(late);
    boot.finish(plain || Site.isCalm());
  };
  const late = setTimeout(() => lift(true), Math.max(0, LIMIT - performance.now()));
  const ready = () => {
    if (!hero.classList.contains('ready')) return;
    seen.disconnect();
    /* 유리의 첫 장이 그려진 다음 장에서 걷는다. 다른 탭에 가 있으면 화면이 멈춰 있으니 기다리지 않는다 */
    if (document.hidden) lift(true);
    else requestAnimationFrame(() => requestAnimationFrame(() => lift(false)));
  };
  seen = new MutationObserver(ready);
  art.addEventListener('error', () => lift(true), { once: true });      // 첫 화면 그림을 못 받으면 기다릴 것이 없다
  seen.observe(hero, { attributes: true, attributeFilter: ['class'] });
  ready();
  if (art.complete && !art.naturalWidth) lift(true);

  /* 메뉴 주소(#projects 등)로 들어왔거나 보던 자리로 돌아온 때는 첫 화면이 보이지 않으므로 종이만 걷는다 */
  const away = () => (location.hash && location.hash !== '#hero') || scrollY > innerHeight / 2;
  addEventListener('DOMContentLoaded', () => { if (away()) lift(true); });
})();
