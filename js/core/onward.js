/* 아래로 이어진다는 표시: 화면 맨 아래에서 둥둥 떠 있는, 이름의 유리 ㅇ 하나가 세 자리를 내려가며 남기는 잔상과 "Scroll or Click"(손가락으로 쓰는 기기는 Tap).
   ㅇ이 위에서 아래로 세 번 내려가면 사라지고, 화면이 멈춰 있으면 곧 다시 나타난다(마우스를 움직이는 것은 상관없다). 스크롤하거나 만지면 바로 물러난다.
   나오는 때는 눌러서도 넘어갈 수 있는 때와 같다(js/core/tap.js의 Site.tap): 1번은 인사가 나온 뒤, 2~8번은 만지기가 끝나 문장이 나온 뒤, 9번은 역량 글이 나온 뒤, 10번은 마지막 작품, 11번은 다 들어온 뒤.
   색과 자리는 css/lead.css가 장면마다 정한다 */
(() => {
  'use strict';
  const STILL = 0.9;                     // 화면이 이만큼(초) 멈춰 있으면 나타난다
  const FLOW = 5.4;                      // ㅇ이 세 번 내려가는 시간(초). css/lead.css의 1.8초 × 3
  const REST = 1.2;                      // 옅어지기 시작해서 다시 나타날 때까지(초). LEAVE보다 조금만 길어, 비어 있는 동안이 짧다
  const RISE = 7;                        // 둥둥 떠오르는 높이(px). css/lead.css의 onward-float와 맞춘다
  const CLEAR = { 9: 8, 11: 11 };        // 표시가 떠올랐을 때에도 글과 물건에서 더 떨어질 거리(px). 9번은 도구 이름, 11번은 "모두 보기" 버튼 바로 밑이라 붙어 보이지 않게
  const SETTLE = 0.2;                    // 9번의 글은 나온 뒤에도 아래로 조금 내려와 앉는다. 이만큼(초) 사이에 움직이지 않았을 때 자리를 잰다
  const LOOKS = 10;                      // 느린 기기에서 글이 오래 내려와도 이만큼 보았으면 더 기다리지 않는다(2초)
  const FIT = 1200;                      // 창 크기가 바뀐 뒤 이만큼(ms)은 자리를 계속 다시 잰다
  const LEAVE = 0.9;                     // 옅어지는 시간(초). css/lead.css와 맞춘다
  const LINE = '.line > *';
  /* 표시 가까이 내려올 수 있는 글과 물건. 글은 줄의 상자가 아니라 글자만큼만 잰다 */
  const TEXTS = { 1: '.hello > *', 2: LINE, 3: LINE, 4: LINE, 5: LINE, 6: LINE, 7: LINE, 8: '.stage p', 9: '#nine-skill :is(h2, h3, p)', 10: '.reel-line', 11: '.about, .meta, .notice-text' };
  const THINGS = { 1: '.half-moon', 10: '.reel-filter :is(.ui-pills, button), .reel-ring b', 11: '.deck3d, .turn, .every, .retry, .tape' };
  const WIDE = { 6: '#six-phone, #six-keys button' };      // 넓은 화면에서만 더 보는 것
  const UP = '[data-top]';               // 오른쪽 아래의 Home 버튼. 없는 판도 있다
  const MENU = '[data-nav-toggle]';
  /* 넓은 화면에서 Home 옆이 그림을 가리는 장면은 가장 가까운 빈 구름에 앉는다(너비의 비율): 2번은 스펀지, 3번은 접시와 숟가락, 7번은 물레의 통이 거기 있다 */
  const CLOUD = { 2: 0.21, 3: 0.36, 7: 0.21 };
  /* 컴퓨터의 좁은 창은 세로 그림이라 물건의 자리가 다르다. 2번과 7번은 아래가 모두 물레라 오른쪽 제자리에 밝은 글자로, 3번은 컵의 왼쪽, 4번은 컵 왼쪽의 종이 */
  const NARROW = { 3: 0.3, 4: 0.24 };
  const NARROW6 = 0.17;
  const SLIM = { 3: 0.47, 4: 0.24 };     // 더 좁은 창(4:5보다)은 그림이 또 달라 3번은 그릇과 접시 사이
  const TUB = [0.247, 0.1];              // 2번 물레의 통은 창이 길쭉할수록 왼쪽으로 넓어진다. 글자의 오른쪽 끝이 너비의 이 비율을 넘지 않게(4:3일 때의 값, 가로세로비 1마다 느는 값)
  const PHONE = 600;                     // 세워 든 화면이 이보다 좁으면(px) 휴대폰. 모든 장면의 표시가 맨 아래 가운데에 같은 크기로 앉는다
  const FIXED = ['4', '6', '10'];        // 휴대폰에서 그림이나 물건 위라도 비키지 않는 장면
  const LOW = 680;                       // 이보다 낮은 창(px)의 2번은 돌과 통 사이가, 4번은 컵 손잡이 아래가 좁아 작은 글자로
  const LEFT9 = 0.14;                    // 9번의 글이 Home 옆까지 길게 온 창에서는 왼쪽 빈 종이에
  const LEFT11 = 0.13;                   // 11번도 작은 글자로도 오른쪽에 못 앉을 때만
  const CHIP = 18;                       // 1번에 남은 유리 조각과 떨어질 거리(px)
  const CLOUD6 = 0.21;                   // 6번은 휴대폰이 Home 가까이까지 오는 창에서만. 키보드에 닿으면 더 왼쪽으로
  const BESIDE = 0.86;                   // 넓은 화면에서 앉는 자리(화면 너비의 비율). 창이 좁으면 Home 버튼에서 떨어질 만큼 당겨 앉는다
  /* 제자리가 막혔을 때 앉는 빈 곳 */
  const FLAT = { 1: '22%', 8: '75%', 9: '72%', 11: '8.5%' }; // 눕힌 휴대폰에서는. 8번은 전구와 맨 위로 버튼 사이
  const EDGE = 10;                       // 화면 옆에서 떨어질 거리(px)
  const NEXT = 20;                       // 오른쪽 아래에서 Home 버튼과 떨어질 거리(px)
  const SNUG = 14;                       // 왼쪽이 막혀 있으면 Home 버튼에 이만큼까지 다가간다(px)
  const BEZEL6 = 8;                      // 6번 휴대폰 그림의 테 두께(px)
  const APART6 = 26;                     // 6번의 왼쪽 구름에 앉을 때 키보드에서 떨어질 거리(px)
  const ROOM = { wide: 52, tight: 74, mini: 44, bare: 26 };  // 세로 화면의 10번에서 컴퓨터의 큰 글자, ㅇ까지, 작은 ㅇ까지, ㅇ이 글자 옆에 앉는 데 드는 높이(px)
  const RIM = 1.17;                      // 10번 돋보기의 테까지: 렌즈 반지름의 배수
  const FILM = 0.75;                     // 세로 필름의 반 너비: 렌즈 반지름의 배수
  const RIM_O = 1.15;                    // 유리 ㅇ은 테에 이만큼까지 다가간다
  const SHADE = { flat: 150, wide: 0.21 };   // 9번은 글의 왼쪽 이만큼에 그림자로 비친 "Ryeong's Skills"가 있다. 눕힌 휴대폰은 px, 넓은 화면은 너비의 비율
  const page = document.documentElement;
  const main = document.querySelector('main');
  if (!main || !Site.stage) return;
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  const upright = matchMedia('(max-aspect-ratio: 1/1)');
  const slim = matchMedia('(max-aspect-ratio: 4/5)');
  const flat = matchMedia('(max-height: 480px) and (min-aspect-ratio: 5/4)');

  const mark = Object.assign(document.createElement('p'), { className: 'onward' });
  const words = document.createElement('span');
  const dots = document.createElement('i');
  dots.append(...[0, 1, 2].map(() => document.createElement('b')));
  mark.append(dots, words);
  mark.setAttribute('aria-hidden', 'true');
  document.body.append(mark);
  const name = () => { words.textContent = `Scroll or ${mouse.matches ? 'Click' : 'Tap'}`; };
  mouse.addEventListener('change', name);
  name();

  let wait = 0;
  let clear = 0;
  let shown = false;
  let fitted = -FIT;                     // 창 크기가 마지막으로 바뀐 때(ms)
  const free = () => !main.inert && !document.hidden && !Site.stage.going && !page.classList.contains('riding') && !Site.pause.early;
  const hide = () => {
    if (!shown) return;
    shown = false;
    mark.classList.remove('on');
    clearTimeout(clear);
    clear = setTimeout(() => mark.classList.remove('flow'), LEAVE * 1000);
  };
  const rects = (scene) => {
    const all = (names) => (names ? [...document.querySelectorAll(`[data-scene="${scene}"] :is(${names})`)].filter((el) => getComputedStyle(el).visibility !== 'hidden') : []);
    const beside = scene !== '9' || upright.matches ? 0 : flat.matches ? SHADE.flat : SHADE.wide * innerWidth;
    const text = (el) => {
      const at = document.createRange();
      at.selectNodeContents(el);
      const { left, right, top, bottom, width, height } = at.getBoundingClientRect();
      return { left: left - beside, right, top, bottom, width, height };
    };
    const more = scene === '9' ? [Site.nine?.label?.()] : [];     // 그림자 글자는 캔버스에 있어 9번이 자리를 알려 준다
    if (scene === '1' && mark.classList.contains('aside')) more.push(...(Site.welcome?.bits ?? []));      // 유리 조각도 캔버스에 있다
    const up = document.querySelector(UP);
    if (up && (scene === '6' ? getComputedStyle(up).visibility !== 'hidden' : !upright.matches || mouse.matches)) more.push(up.getBoundingClientRect());      // 세로 화면의 6번에는 Home이 나오지 않는다
    const things = mark.classList.contains('aside') ? WIDE[scene] ?? THINGS[scene] : THINGS[scene];
    return [...all(TEXTS[scene]).map(text), ...all(things).map((el) => el.getBoundingClientRect()), ...more].filter((box) => box?.width && box.height);
  };
  const phone = () => upright.matches && innerWidth < PHONE && !mouse.matches;
  const fixed = (scene) => phone() && FIXED.includes(scene);
  const crowded = (scene, rise = 0) => {
    if (fixed(scene)) return false;
    const line = words.getBoundingClientRect();
    const box = dots.offsetHeight ? dots.getBoundingClientRect() : line;
    if (scene === '10' && mark.matches('.aside:not(.mini)')) {      // 돋보기는 둥글어서 상자가 아니라 테까지의 거리로 본다. 필름 위에 앉는 작은 ㅇ(.mini)은 under가 이미 쟀다
      const { x, y, r } = Site.reel.place();
      const from = Math.hypot(x - Math.min(line.right, Math.max(line.left, x)), y - Math.min(line.bottom, Math.max(line.top - rise, y)));
      const half = box.width / 2;        // 맨 위 ㅇ은 둥글어서 가운데까지의 거리에서 반지름을 뺀다
      const ring = Math.hypot(x - box.left - half, y - box.top - half + rise) - half;
      if (from < r * RIM || ring < r * RIM_O) return true;
      if (upright.matches && line.left < x + r * FILM + 4) return true;      // 세로로 내려온 필름과 거기 찍힌 글을 비킨다
    }
    /* 유리 ㅇ은 글자보다 좁고 높다. 글자와 ㅇ을 따로 재야 옆에 빈 곳이 있는데도 비키지 않는다 */
    const parts = box !== line ? [box, line] : [line];
    return rects(scene).some(({ left, right, top, bottom }) => parts.some((part) => left < part.right + 8 && right > part.left - 8 && bottom > part.top + 3 - rise - (CLEAR[scene] ?? 0) && top < part.bottom - 2));
  };
  /* 세로 화면의 10번은 소개 글이 필름에 찍혀 있어 상자로 잴 수 없다. 렌즈의 자리로 글의 아랫줄을 셈해 거르기 버튼까지 남은 높이(px)를 구한다 */
  const under = (pills) => {
    const reel = document.getElementById('scene-10');
    const [y, r] = ['y', 'r'].map((name) => parseFloat(getComputedStyle(reel).getPropertyValue(`--lens-${name}`)));
    const rows = reel.querySelector('.reel-line').textContent.length > 20 ? 1 : 0;       // 이보다 긴 글은 필름에서 두 줄이 된다
    return pills.top - (y + r * (1.2 + 0.11 * rows));
  };
  /* 세로 화면과 눕힌 휴대폰의 10번은 맨 아래의 거르기 버튼 바로 위에, 넓은 화면의 6번은 키보드의 오른쪽 끝 옆에 앉는다. 그 밖의 자리는 css/lead.css가 정한다 */
  const place = (scene, pills) => {
    const put = (name, value) => (value === null ? mark.style.removeProperty(name) : mark.style.setProperty(name, `${Math.round(value)}px`));
    const keys = scene === '6' && !upright.matches && !flat.matches ? [...document.querySelectorAll('#six-keys button')].map((el) => el.getBoundingClientRect()) : [];
    const last = keys.sort((a, b) => b.right - a.right)[0];
    put('--low', pills ? innerHeight - pills.top : null);
    put('--mid', pills && !upright.matches ? parseFloat(getComputedStyle(document.getElementById('scene-10')).getPropertyValue('--lens-x')) || pills.left + pills.width / 2 : last?.width ? last.right + last.width * 0.2 + words.offsetWidth / 2 + 8 : null);
  };
  /* 넓은 화면은 모든 장면이 같은 자리다: 오른손에 가까운 오른쪽 아래, Home의 왼쪽. 그 자리가 그림을 가리는 장면만 CLOUD의 빈 구름으로 간다.
     큰 글자로 앉을 자리를 모두 본 뒤에야 작은 글자로 앉는다. Home이 없는 판은 머리글의 메뉴 버튼과 오른쪽 끝을 맞춘다. [글자 크기, 가운데 자리]를 앉아 볼 순서대로 돌려준다 */
  const wide = (scene) => {
    const up = document.querySelector(UP)?.getBoundingClientRect();
    const edge = document.querySelector(MENU)?.getBoundingClientRect().right ?? innerWidth;
    const end = up?.width ? up.left : edge + NEXT;
    const left6 = () => Math.min(...[...document.querySelectorAll('#six-keys button')].map((el) => el.getBoundingClientRect().left));
    const spots = () => {
      const half = words.offsetWidth / 2;
      if (upright.matches) {
        const mid = (slim.matches ? SLIM : NARROW)[scene];
        if (mid) return [innerWidth * mid];
        const right = [Math.min(innerWidth * BESIDE, end - NEXT - half), (up?.width ? end - SNUG : edge) - half];
        const cloud = scene === '6' ? Math.min(innerWidth * NARROW6, left6() - APART6 - half) : 0;      // 휴대폰 그림이 오른쪽 아래까지 차서 자판 왼쪽의 구름에
        return cloud > half + EDGE ? [cloud, ...right] : right;
      }
      if (scene === '2') return [Math.min(innerWidth * CLOUD[2], innerWidth * (TUB[0] + TUB[1] * (innerWidth / innerHeight - 4 / 3)) - half)];
      if (CLOUD[scene]) return [innerWidth * CLOUD[scene]];
      const mids = [Math.min(innerWidth * BESIDE, end - NEXT - half), (up?.width ? end - SNUG : edge) - half];
      if (scene === '1') {                 // 낮은 창에서는 오른쪽 아래의 조각이 여기까지 내려온다. 그 왼쪽으로
        const near = (Site.welcome?.bits ?? []).filter(({ left, right, bottom }) => left < mids[1] + half && right > mids[0] - half && bottom > innerHeight * 0.8);
        return near.length ? [...mids, Math.min(...near.map(({ left }) => left)) - CHIP - half] : mids;
      }
      if (scene === '9') return [...mids, innerWidth * LEFT9];
      if (scene !== '6') return mids;
      return [...mids, Math.min(innerWidth * CLOUD6, left6() - APART6 - half)];
    };
    const seats = spots().map((mid) => ['', mid]);
    mark.classList.add('tight');
    seats.push(...spots().map((mid) => ['tight', mid]));
    mark.classList.remove('tight');
    if (upright.matches && scene !== '10') ['tight mini', 'tight bare'].forEach((size) => seats.push(...seats.slice(-2).map(([, mid]) => [size, mid])));      // 글이 맨 아래까지 오면 ㅇ을 줄이거나 글자 옆에 둔다
    if (scene === '11') seats.push(['', innerWidth * LEFT11], ['tight', innerWidth * LEFT11]);      // 설명 글이 Home 옆까지 길면 왼쪽 빈 책상에
    if ((scene === '2' || scene === '4') && innerHeight < LOW) seats.reverse();
    return seats.map(([size, mid]) => [size, `${Math.round(mid)}px`]);
  };
  /* 자리를 차례로 앉아 보고, 아무것에도 닿지 않는 첫 자리에 앉는다 */
  const sit = (seats, scene, wear) => seats.some(([size, mid]) => {
    wear(size);
    mark.style.setProperty('--mid', mid);
    const { left, width } = words.getBoundingClientRect();
    if (left < EDGE) mark.style.setProperty('--mid', `${Math.ceil(EDGE + width / 2)}px`);
    return !crowded(scene, RISE);
  });
  /* 세로 화면의 6번은 자판과 휴대폰 그림이 맨 아래까지 찬다. 휴대폰 오른쪽의 구름에 세 줄로 쌓아 앉고(.stack),
     화면이 길어 그 구름이 좁으면 휴대폰 그림 안, 스위치 밑에 앉는다 */
  const phone6 = (wear) => {
    const { left, right, bottom, width } = document.getElementById('six-phone').getBoundingClientRect();
    if (!width) return false;
    const gap = innerWidth - right - BEZEL6;
    const fits = (aside, size) => {
      mark.classList.toggle('aside', aside);
      wear(size);
      return gap >= words.offsetWidth + (aside ? 16 : 4);
    };
    if ((mouse.matches && (fits(true, 'stack') || fits(true, 'tight stack'))) || fits(false, 'tight stack')) {
      mark.style.setProperty('--mid', `${Math.round(right + BEZEL6 + gap / 2)}px`);
      return true;
    }
    wear('tight bare');
    mark.style.setProperty('--mid', `${Math.round((left + right) / 2) + 10}px`);
    mark.style.setProperty('--low', `${Math.round(innerHeight - bottom) + 10}px`);
    return true;
  };
  /* 글이나 버튼에 닿으면 작게 줄이고, 옆의 빈 곳으로 비키고, 그래도 닿으면 ㅇ을 글자 왼쪽 옆으로 내리고(.bare), 그래도 닿으면 나오지 않는다. 눕힌 휴대폰의 11번은 카세트가 가운데 아래까지 차서 왼쪽에, 9번은 그림자가 왼쪽으로 기울면 오른쪽 빈 곳에, 눕힌 휴대폰의 1번은 인사 왼쪽에 앉는다 */
  const seat = (scene) => {
    const pills = (scene === '10' && document.querySelector('.reel-filter')?.getBoundingClientRect()) || null;
    const wear = (size) => ['tight', 'mini', 'short', 'bare', 'stack'].forEach((name) => mark.classList.toggle(name, size.split(' ').includes(name)));
    wear('');
    mark.classList.remove('aside');
    if (mouse.matches ? !flat.matches : !upright.matches && !flat.matches) {      // 넓은 화면과 컴퓨터의 좁은 창은 모두 오른쪽 아래, Home의 왼쪽이 먼저다. 막히면 아래의 옛 자리로 간다
      mark.classList.add('aside');
      place(scene, null);
      if (sit(wide(scene), scene, wear)) return true;
      const up = document.querySelector(UP)?.getBoundingClientRect();
      if (pills && up?.width) {          // 좁은 창의 10번은 맨 아래가 거르기로 꽉 찬다. Home 바로 위의 빈 책상에
        mark.style.setProperty('--low', `${Math.round(innerHeight - up.top)}px`);
        if (sit(['', 'tight'].map((size) => { wear(size); return [size, `${Math.round(Math.min(up.right, innerWidth - EDGE) - words.offsetWidth / 2)}px`]; }), scene, wear)) return true;
      }
      mark.classList.remove('aside');
      wear('');
    }
    place(scene, fixed(scene) ? null : pills);
    if (fixed(scene)) return true;
    if (pills && upright.matches) {
      const room = under(pills);
      if (mouse.matches && room >= ROOM.wide) { mark.classList.add('aside'); wear('tight mini'); return true; }
      wear(room < ROOM.mini ? 'tight bare' : room < ROOM.tight ? 'tight mini' : 'tight');
      return room > ROOM.bare;
    }
    if (scene === '6' && upright.matches && phone6(wear)) return true;
    if (scene === '8' && flat.matches) { wear('tight'); place(scene, pills); }
    const own = mark.style.getPropertyValue('--mid');
    const side = flat.matches ? FLAT[scene] : scene === '11' ? '13%' : null;
    const mids = side ? [own, side] : [own];
    const sizes = phone() ? ['', 'mini', 'mini short', 'tight', 'tight mini'] : mark.classList.contains('tight') ? ['tight', 'tight mini'] : ['', 'mini', 'tight', 'tight mini'];
    const seats = [...mids.flatMap((mid) => sizes.map((size) => [size, mid])), ...mids.map((mid) => ['tight bare', mid])];
    return sit(seats, scene, wear);
  };
  let seen = [];                         // 바로 앞에 잰 9번 글의 자리
  let looks = 0;
  const settled = () => {
    const now = [...document.querySelectorAll(TEXTS[9])].map((el) => el.getBoundingClientRect()).flatMap(({ left, top }) => [left, top]);
    const same = now.length === seen.length && now.every((spot, i) => Math.abs(spot - seen[i]) < 0.5);
    seen = now;
    return same;
  };
  const show = (scene) => {
    if (scene === '9' && !settled() && looks < LOOKS) { looks += 1; again(SETTLE); return; }
    looks = 0;
    clearTimeout(clear);
    mark.dataset.at = scene;
    if (!seat(scene)) { again(0.4); return; }
    mark.classList.remove('flow');
    mark.getBoundingClientRect();        // ㅇ의 움직임을 처음부터 다시
    shown = true;
    mark.classList.add('on', 'flow');
    clearTimeout(wait);
    const end = performance.now() + (FLOW + LEAVE * 0.5) * 1000;
    const watch = () => {                // 보이는 동안 장면이 바뀌면(필름이 흐르거나 메뉴가 열리면) 바로 물러난다
      if (performance.now() > end) { hide(); again(REST); return; }
      const here = free() && Site.tap?.open?.dataset.scene === scene;
      const fresh = performance.now() - fitted < FIT;                // 막 바뀐 창에서는 그림과 버튼이 늦게 자리를 잡기도 한다. 그동안은 다시 앉는다
      if (fresh ? !seat(scene) : !here || crowded(scene)) { touched(); return; }
      wait = setTimeout(watch, 200);
    };
    watch();
  };
  /* 멈춘 지 calm초가 지나면 나타난다. 아직 때가 아니면 조금 뒤에 다시 본다 */
  const again = (calm = STILL) => {
    clearTimeout(wait);
    wait = setTimeout(() => {
      const scene = free() ? Site.tap?.open : null;
      if (scene) show(scene.dataset.scene); else again(0.4);
    }, calm * 1000);
  };
  /* 10번의 마지막 작품에 막 멈춘 동안(Site.reel.caught)에는 남은 스크롤에 물러나지 않는다 */
  const SLIDES = ['scroll', 'wheel', 'touchmove', 'pointerup'];
  const touched = (event) => {
    if (Site.reel?.caught && SLIDES.includes(event?.type)) return;
    if (Site.stage.sizing && event?.type === 'scroll') return;      // 창 크기를 바꾸는 동안의 스크롤은 자리를 지키려고 브라우저와 stage.js가 옮긴 것이다
    hide();
    again();
  };
  document.addEventListener('site:last', () => again(0.2));     // 마지막 작품이 나오면 기다리지 않고 바로

  ['scroll', 'wheel', 'touchmove', 'pointerdown', 'pointerup', 'keydown'].forEach((type) => addEventListener(type, touched, { passive: true, capture: true }));
  /* 창 크기를 바꾸는 동안에도 사라지지 않고 바로 그 크기의 모양과 자리로 옮겨 앉는다. 앉을 곳이 없으면 물러난다 */
  Site.stage.size(() => {
    fitted = performance.now();
    requestAnimationFrame(() => {
      const kept = mark.classList.contains('flow') && seat(mark.dataset.at);         // 옅어지는 중이어도 옛 자리에 남지 않게
      if (!shown || !kept) touched();
    });
  });
  document.addEventListener('visibilitychange', touched);
  again();
})();
