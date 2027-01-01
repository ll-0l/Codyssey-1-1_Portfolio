/* 떠났다가 돌아오면 보던 자리 그대로, 새로고침하면 첫 화면부터.
   링크로 다른 탭에 다녀오거나, 뒤로 가기로 돌아오거나, 브라우저가 껐던 페이지를 저절로 다시 열었을 때 떠난 장면의 그 자리에 다시 선다.
   방문자가 새로고침을 누르면 1번 맨 위에서 다시 시작한다. 만진 장면도 모두 처음으로 돌아간다(완성한 상태는 저장하지 않는다).
   브라우저는 스크롤 값만 기억하는데, 장면의 길이는 그림이 준비되며 달라진다. 그래서 몇 번째 장면의 어디였는지로 적어 두고,
   길이가 다 정해질 때까지 맞춘다. 방문자가 손을 대면 바로 놓는다. stage.js보다 먼저 부른다 */
(() => {
  'use strict';
  const KEY = 'site-place';
  const FELL = 'site-place-fell';       // 페이지가 꺼졌다가 다시 열린 때
  const LOOP = 30 * 1000;               // 이 안에 또 꺼졌으면 그 장면이 이 기기에 버거운 것이다
  const VISIT = 30 * 60 * 1000;         // 이보다 오래 지나 다시 열렸으면 새로 온 것으로 본다(theme.js와 같다)
  const CALM = 1500;                    // 이만큼 자리가 달라지지 않으면 다 정해진 것(ms)
  const LONG = 15000;                   // 그래도 이보다 오래 붙잡지는 않는다
  const BACK = 700;                     // 다른 탭에서 돌아온 뒤 이만큼은 남아 있던 스크롤을 받지 않는다
  const HANDS = ['wheel', 'touchstart', 'pointerdown', 'keydown', 'popstate'];
  const main = document.querySelector('main');
  const rooms = [...document.querySelectorAll('[data-scene]')];
  const reel = document.getElementById('scene-10');

  /* data-rest가 있는 12번은 이음 동안 화면에 붙어 있어, main의 맨 아래가 제자리다(stage.js와 같다) */
  const topOf = (el) => {
    const { top, height } = el.getBoundingClientRect();
    return scrollY + ('rest' in el.dataset ? main.getBoundingClientRect().bottom - height : top);
  };
  const read = () => {
    const at = Math.max(0, rooms.findLastIndex((el) => topOf(el) <= scrollY + 2));
    return { at, gap: (scrollY - topOf(rooms[at])) / innerHeight, time: Date.now() };
  };
  const reach = ({ at, gap }) => Math.max(0, Math.round(topOf(rooms[at]) + gap * innerHeight));
  /* 움직였으면 true */
  const put = (place) => {
    const y = Math.min(reach(place), document.documentElement.scrollHeight - innerHeight);
    if (Math.abs(scrollY - y) < 2) return false;
    scrollTo({ top: y, behavior: 'instant' });
    return true;
  };

  /* ---------- 다른 탭에 다녀올 때 ---------- */
  let left = null;
  let clicked = null;                   // 바깥 링크를 누른 순간의 자리. 탭이 열리는 사이에도 스크롤은 미끄러진다
  document.addEventListener('click', ({ target }) => {
    if (target.closest('a[target="_blank"]')) clicked = read();
  }, { capture: true });
  const refuse = (event) => { if (event.cancelable) event.preventDefault(); };
  /* 그 자리에 세우고, 잠깐은 남은 스크롤이 와도 지킨다 */
  const hold = (place) => {
    const end = performance.now() + BACK;
    const stay = () => { if (!Site.stage.sizing) put(place); };     // 그사이 창 크기까지 바뀌었으면 stage.js가 맞춘다
    const free = () => {
      removeEventListener('wheel', refuse, { passive: false });
      ['scroll', 'resize'].forEach((name) => removeEventListener(name, stay));
      ['touchstart', 'pointerdown', 'keydown'].forEach((name) => removeEventListener(name, free));
    };
    stay();
    addEventListener('wheel', refuse, { passive: false });
    ['scroll', 'resize'].forEach((name) => addEventListener(name, stay, { passive: true }));
    ['touchstart', 'pointerdown', 'keydown'].forEach((name) => addEventListener(name, free, { passive: true }));
    setTimeout(free, end - performance.now());
  };
  const back = () => {
    if (!left) return;
    const place = left;
    left = null;
    hold(place);
    document.dispatchEvent(new CustomEvent('site:return'));
  };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { back(); return; }
    left = clicked && Date.now() - clicked.time < 2000 ? clicked : read();
    clicked = null;
  });

  /* ---------- 메뉴, 이름표, 반달로 옮긴 뒤의 뒤로 가기와 앞으로 가기 ----------
     브라우저에 맡기면 # 자리(12번은 제자리보다 한 화면 위)로 먼저 가고, 천천히 스크롤하며 지나는 10번에 붙잡힌다.
     그래서 기록마다 번호(step)와 떠난 자리(place)를 적어 두고 바로 그 자리에 세운다 */
  const write = (place) => Site.keep.write(KEY, JSON.stringify(place), 'sessionStorage');
  const save = (gone = false, stay = false) => write({ ...(left ?? read()), gone, stay });     // gone: 이 페이지를 떠나며 적은 것인가, stay: 돌아올 때 이 자리를 지킬 것인가
  const trail = new Map();              // 번호 → 떠난 자리. 페이지가 새로 열리면 비지만, 링크로 떠난 자리는 기록에도 남아 있다
  const mark = (more) => history.replaceState({ step: now, ...more }, '');
  let now = history.state?.step ?? 0;
  mark({ place: history.state?.place });
  /* 링크로 옮긴 바로 뒤에 부른다(features/scroll.js). from은 옮기기 전의 자리 */
  const step = (hash, from) => {
    history.scrollRestoration = 'manual';
    trail.set(now, from);
    mark({ place: from });
    now += 1;
    history.pushState({ step: now }, '', hash);
    save();
  };
  /* 화면만 돌아가고 초점이 떠나온 장면에 남으면, 다음 Tab에 화면이 그리로 되돌아간다. 초점도 다시 선 장면으로 옮긴다(features/scroll.js와 같다). 펼친 메뉴에 있는 초점은 둔다 */
  const focus = (room) => {
    if (Site.nav?.state.open) return;
    if (!room.matches('[tabindex]')) room.tabIndex = -1;
    room.focus({ preventScroll: true });
  };
  addEventListener('popstate', ({ state }) => {
    trail.set(now, read());
    history.scrollRestoration = 'manual';
    Site.pause.leave();                 // 붙잡고 있던 장면을 놓는다
    now = state?.step ?? now + 1;
    if (!state) { mark(); return; }     // 번호가 없으면 주소창에 #을 직접 적어 온 새 기록이다. 가는 것은 브라우저가 한다
    const place = trail.get(now) ?? state.place;
    const room = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    const seat = place ? rooms[place.at] : room;
    if (seat) focus(seat);              // 자리를 맞추기 전에. preventScroll을 모르는 브라우저가 화면을 밀어도 아래에서 바로잡는다
    if (place) hold(place);
    else if (room) Site.stage.go(room); // 새로 열린 뒤의 앞으로 가기. 떠난 자리를 모르니 메뉴를 누른 것처럼 간다
  });
  /* 코드가 페이지를 새로 부르기 바로 전에 부르면, 방문자의 새로고침과 달리 그 자리를 지킨다(features/repos-view.js의 다시 시도) */
  let stays = false;
  const stay = () => { stays = true; };
  Site.place = { read, step, stay };

  /* ---------- 새로고침, 다른 페이지에서 뒤로 가기, 꺼졌다가 저절로 다시 열림 ----------
     브라우저는 방문자가 누른 새로고침도, 메모리를 아끼려고 껐다가 저절로 다시 연 것도(사파리에서 잦다) 똑같이 reload라고 알린다.
     다른 점은 하나다. 새로고침은 떠난다는 알림(pagehide)이 먼저 오고, 꺼질 때는 오지 않는다. 그래서 알림을 받고 적은 자리에는 gone을 함께 적는다.
     꺼질 때는 적을 틈이 없으니 스크롤이 멈출 때마다 자리를 적어 둔다 */
  addEventListener('pagehide', () => save(true, stays));
  addEventListener('pageshow', ({ persisted }) => { if (persisted) save(); });      // 떠났던 페이지가 그대로 돌아왔다
  let still = 0;
  addEventListener('scroll', () => { clearTimeout(still); still = setTimeout(save, 400); }, { passive: true });
  const saved = () => {
    try { return JSON.parse(Site.keep.read(KEY, 'sessionStorage')); } catch { return null; }
  };
  const type = performance.getEntriesByType('navigation')[0]?.type;
  const place = type === 'navigate' ? null : saved();
  const plain = () => { if (location.hash) history.replaceState(history.state, '', location.pathname + location.search); };      // 메뉴로 갔던 장면이 아니라 우리가 정한 자리로
  let hands = false;
  HANDS.forEach((name) => addEventListener(name, () => { hands = true; }, { once: true, passive: true }));
  /* 열자마자 또 꺼지는 장면으로 자꾸 돌려보내면 방문자가 빠져나오지 못한다. 잇달아 꺼지면 첫 화면으로 보낸다 */
  const fell = place?.gone === false;
  const again = fell && Date.now() - Number(Site.keep.read(FELL, 'sessionStorage')) < LOOP;
  if (fell) Site.keep.write(FELL, Date.now(), 'sessionStorage');
  if (again || (type === 'reload' && !fell && !place?.stay)) {      // 방문자가 새로고침했거나 잇달아 꺼졌다
    const first = { at: 0, gap: 0, time: Date.now() };
    const top = () => { if (!hands) scrollTo({ top: 0, behavior: 'instant' }); };
    history.scrollRestoration = 'manual';    // 브라우저가 보던 자리로 되돌리지 않게
    write(first);
    mark({ place: first });
    plain();
    top();
    addEventListener('load', top, { once: true });
    return;
  }
  if (!place || !rooms[place.at] || Date.now() - place.time > VISIT) { history.scrollRestoration = 'auto'; return; }
  write({ ...place, gone: false, stay: false });
  mark({ place });                           // 여기서 뒤로 갔다가 앞으로 와도 이 자리로
  plain();
  if (!place.at && place.gap <= 0) return;   // 맨 위에서 떠났으면 맞출 것이 없다
  history.scrollRestoration = 'manual';      // 자리는 우리가 맞춘다
  let moved = performance.now();
  const begin = moved;
  /* 10번은 그림이 준비되면 길어진다. 그 아래에서는 준비될 때까지 기다린다 */
  const ready = () => document.readyState === 'complete' && (place.at < rooms.indexOf(reel) || reel.matches('.ready, .plain'));
  const settle = () => {
    const now = performance.now();
    const over = hands || now - begin > LONG;
    if (!over && (put(place) || !ready())) moved = now;
    if (!over && now - moved <= CALM) requestAnimationFrame(settle);
  };
  settle();
})();
