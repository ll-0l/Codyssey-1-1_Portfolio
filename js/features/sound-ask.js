/* 첫 화면에 들어서면 윗줄의 소리 단추가 앞으로 훅 나와 "소리를 켤까요?" 하고 묻는다. 브라우저는 방문자가 한 번 누르기 전까지 소리를 막기 때문이다.
   아래의 YES나 앞으로 나온 단추를 누르면 그 누름에서 배경음악이 시작되고(js/features/music.js) 단추는 제자리로 돌아간다. NO를 누르면 조용히 돌아간다.
   대답하지 않고 스크롤하거나 Esc를 누르면 그냥 돌아가고, 다음에 어디든 누를 때 소리가 난다.
   벌써 소리가 나거나, 지난번에 껐거나, 첫 화면이 아니면 묻지 않는다 */
(() => {
  'use strict';
  const page = document.documentElement;
  const seat = document.querySelector('.site [data-sound-toggle]');
  const hero = document.getElementById('hero');
  if (!seat || !hero || !Site.music?.answer || !seat.animate) return;
  const REST = 650;                       // 윗줄이 나타나고 단추가 나오기까지
  const OUT = 900;                        // 나오는 시간
  const PRESS = 260;                      // 눌린 모습을 보이는 시간
  const HOME = 720;                       // 돌아가는 시간
  const STEPS = 28;                       // 길을 잘게 나눈 수
  let box = null;
  let busy = false;                       // 돌아가는 중

  const wanted = () => Site.music.waiting && !Site.music.on && !document.hidden && scrollY < innerHeight * 0.05 && !seat.closest('.site').classList.contains('open');
  const make = (tag, className, text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
  const button = (className, text) => {
    const el = make('button', className, text);
    el.type = 'button';
    el.dataset.soundKey = '';             // 여기서 누른 것은 music.js가 첫 누름으로 세지 않는다. 대답만 센다
    return el;
  };
  const mix = (a, b, t) => a + (b - a) * t;

  /* 윗줄의 자리(0)에서 화면 앞(1)까지의 길. 활처럼 휘어 오고, 크기가 커지며 다가온다 */
  const road = (disc, grow) => {
    const [from, to] = [seat.getBoundingClientRect(), disc.getBoundingClientRect()];
    const small = from.width / disc.offsetWidth;
    const [x, y] = [from.left + from.width / 2 - to.left - to.width / 2, from.top + from.height / 2 - to.top - to.height / 2];
    return Array.from({ length: STEPS + 1 }, (_, i) => {
      const { way, size, tilt } = grow(i / STEPS);
      const bow = Math.sin(Math.min(Math.max(way, 0), 1) * Math.PI);
      return { transform: `translate(${(x * (1 - way) + bow * x * 0.12).toFixed(2)}px, ${(y * (1 - way) + bow * innerHeight * 0.05).toFixed(2)}px) scale(${mix(small, 1, size).toFixed(4)}) rotate(${tilt.toFixed(2)}deg)` };
    });
  };
  /* 나올 때: 눈앞까지 훅 다가왔다가 제 크기로 가라앉는다 */
  const leap = (t) => {
    const swing = 1 - Math.exp(-4.8 * t) * Math.cos(8.8 * t);
    return { way: 1 - (1 - t) ** 4, size: swing + (1 - swing) * t ** 6, tilt: 9 * Math.exp(-5 * t) * Math.sin(8 * t) * (1 - t) };
  };
  /* 돌아갈 때: 살짝 머뭇하다가 속도가 붙고, 자리에 사뿐히 앉는다 */
  const back = (t) => {
    const e = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
    return { way: 1 - e, size: 1 - e, tilt: -7 * Math.sin(t * Math.PI) * (1 - t) };
  };

  const open = () => {
    box = make('div', 'sound-ask');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', '소리를 켤까요?');
    const veil = make('div', 'sound-veil');
    const disc = make('div', 'sound-disc');       // 눌러도 YES와 같다. 글자판과 화면 낭독기는 아래의 두 단추를 쓴다
    const answers = make('div', 'sound-answers');
    const yes = button('ui-btn first', 'YES');
    const no = button('ui-btn', 'NO');
    const wave = make('span', 'ui-wave');
    wave.setAttribute('aria-hidden', 'true');
    wave.append(...Array.from({ length: 4 }, () => make('i', '')));
    disc.append(wave, make('span', 'sound-words', '소리를 켤까요?'));
    [yes, no].forEach((answer) => { answer.lang = 'en'; });
    [veil, disc].forEach((part) => { part.dataset.soundKey = ''; });
    answers.append(yes, no);
    box.append(veil, disc, answers);
    document.body.prepend(box);           // 글자판으로 오는 방문자가 가장 먼저 만난다
    seat.classList.add('away');
    const calm = Site.isCalm();
    if (!calm) disc.animate(road(disc, leap), { duration: OUT, easing: 'linear' });
    requestAnimationFrame(() => requestAnimationFrame(() => box?.classList.add('on')));

    const off = new AbortController();
    const on = (target, names, act, how) => names.forEach((name) => target.addEventListener(name, act, { ...how, signal: off.signal }));
    const home = async (wait = 0) => {
      if (busy) return;
      busy = true;
      off.abort();
      await new Promise((done) => { setTimeout(done, calm ? 0 : wait); });
      box.classList.add('going');
      if (!calm) await disc.animate(road(disc, back), { duration: HOME, easing: 'linear', fill: 'forwards' }).finished.catch(() => {});
      seat.classList.remove('away');
      if (!calm) seat.animate([{ scale: 1.14 }, { scale: 0.95, offset: 0.45 }, { scale: 1 }], { duration: 340, easing: 'ease-out' });
      box.remove();
      box = null;
      page.classList.remove('sound-asking');   // 이제 유리의 click이 나온다
    };
    [yes, disc].forEach((part) => on(part, ['click'], () => {
      box.classList.add('yes');
      Site.music.answer(true);
      home(PRESS);
    }));
    on(no, ['click'], () => {
      Site.music.answer(false);
      home();
    });
    /* 바깥을 누르면 단추가 여기라고 한 번 통통 튄다 */
    on(veil, ['click'], () => { if (!calm) disc.animate([{ scale: 1 }, { scale: 1.07, offset: 0.35 }, { scale: 0.98, offset: 0.7 }, { scale: 1 }], { duration: 420, easing: 'ease-out' }); });
    on(document, ['site:sound'], () => home());   // 다른 단추를 눌러 소리가 났다
    on(window, ['scroll', 'wheel'], () => { if (scrollY > innerHeight * 0.05) home(); }, { passive: true });
    on(window, ['keydown'], ({ key }) => { if (key === 'Escape') home(); });
    on(window, ['resize'], () => disc.getAnimations().forEach((move) => move.finish()));
  };

  /* ---------- 때: 여는 장면이 끝나고 첫 화면이 선 뒤 ---------- */
  let asked = false;
  const look = () => {
    if (asked || Site.boot?.now || page.classList.contains('opening') || !hero.classList.contains('ready')) return;
    if (scrollY >= innerHeight * 0.05) return;       // 다른 장면의 주소로 들어왔다. 첫 화면 맨 위에 서면 그때 묻는다(아래의 site:top)
    asked = true;
    watch.disconnect();
    if (!wanted()) { page.classList.remove('sound-asking'); return; }
    page.classList.add('sound-asking');   // 유리의 click은 단추가 돌아간 뒤에 나온다(js/scenes/01-welcome/guide.js)
    setTimeout(() => {
      if (wanted()) open();
      else page.classList.remove('sound-asking');
    }, REST);
  };
  const watch = new MutationObserver(look);
  watch.observe(page, { attributes: true, attributeFilter: ['class'] });
  watch.observe(hero, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('site:lift', () => setTimeout(look));
  document.addEventListener('site:top', look);
  look();
})();
