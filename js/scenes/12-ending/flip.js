/* 11번에서 12번으로 넘어가는 한 화면. 스크롤 → 진행률 t(0~1) → 화면.
   책상에 놓인 저장소 카세트가 들려 뒤집히고, 그 뒷면이 방문자의 투명 카세트다. 그동안 고개가 들리며 먼 책상 끝이 내려오고 하늘이 따라 내려온다.
   두 장면이 겹쳐 붙어 있는 일은 css/scenes/12-flip.css가 한다. 여기서 바꾸는 값은 transform과 opacity뿐이다 */
Site.ending.FLIP = (() => {
  'use strict';
  const { CASSETTE } = Site.ending;
  const page = document.documentElement;
  const room = document.getElementById('contact');
  const desk = document.getElementById('scene-11');
  const area = desk.querySelector('.repos-area');
  const calm = Site.calm;
  const BODY = { left: 0.0361, top: 0.0474, wide: 0.9279, high: 0.9051 };   // 투명 카세트 그림에서 몸통이 차지하는 자리
  const DOWN = 0.24;                                                        // 카세트가 화면 위로 지나가 버렸을 때, 뒤집히기 전에 내려오는 데 쓰는 만큼
  const DEEP = 0.105;                                                       // 두께: 너비의 배수

  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ease = (from, to, t) => { const x = clamp((t - from) / (to - from)); return x * x * x * (x * (6 * x - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const make = (tag, name) => Object.assign(document.createElement(tag), { className: name });

  /* ---------- 놓일 것들 ---------- */
  const floor = Object.assign(make('div', ''), { id: 'end-floor' });
  const plane = make('b', '');                                              // 책상 바닥 그림
  const pool = make('i', '');                                               // 책상에 떨어진 둥근 빛
  floor.append(plane, pool);
  const flip = Object.assign(make('div', ''), { id: 'end-flip' });
  const [cast, foot] = ['flip-cast', 'flip-foot'].map((name) => make('canvas', name));
  const [cam, tape, film, sheet] = ['flip-cam', 'flip-tape', 'flip-film', 'flip-flat'].map((name) => make('div', name));
  const face = (side) => {
    const el = make('div', `flip-face ${side}`);
    const [gleam, dim] = ['gleam', 'dim'].map((name) => make('i', name));
    el.append(dim, gleam);
    return { el, gleam, dim };
  };
  const front = face('front');
  const back = face('back');
  const copy = document.createElement('canvas');
  back.el.prepend(copy);
  tape.append(front.el, back.el);
  cam.append(tape);
  flip.append(cast, foot, cam, sheet, film);
  [floor, flip].forEach((el) => { el.setAttribute('aria-hidden', 'true'); el.inert = true; });
  document.getElementById('end-sky').after(floor);
  document.getElementById('end-desk').after(flip);

  let whole = 0;                        // 진행률
  let at = null;                        // 이음이 시작될 때 잰 자리. null이면 다시 잰다
  let shot = false;                     // 12번 카세트를 찍어 두었나

  /* ---------- 재기 ---------- */
  const boxOf = (el) => {
    const home = room.getBoundingClientRect();
    const { left, top, width, height } = el.getBoundingClientRect();
    return { x: left - home.left + width / 2, y: top - home.top + height / 2, w: width, h: height };
  };
  /* 보던 카세트가 있으면 그 모습 그대로, 목록이나 안내가 떠 있으면 빈 카세트로 */
  const cover = (start) => {
    front.el.querySelector('.repos')?.remove();
    const holder = make('div', 'repos');
    const deck = desk.querySelector('.deck3d');
    if (start.seen) {
      const player = make('div', 'player');
      player.append(deck.cloneNode(true));
      holder.append(player);
    } else holder.innerHTML = Site.repoCard?.shell(null) ?? '';   // 카세트를 그리는 파일을 못 받았어도 넘어가기는 한다
    holder.dataset.state = 'success';
    holder.style.width = `${start.w}px`;
    holder.style.height = `${start.h}px`;
    holder.style.transform = `scale(${at.w / start.w},${at.h / start.h})`;
    front.el.prepend(holder);
    sheet.replaceChildren(...(at.drop ? [holder.cloneNode(true)] : []));
  };
  /* 두께: 둥근 모서리를 따라 가는 판을 이어 붙인다. 앞쪽 반은 크림색 몸통, 뒤쪽 반은 투명한 몸통 */
  const wall = (dark) => {
    tape.querySelectorAll(':scope > i').forEach((el) => el.remove());
    const { w, h } = at;
    const R = w * 0.031;
    const path = [[w - R, R, -90], [w - R, h - R, 0], [R, h - R, 90], [R, R, 180]].flatMap(([cx, cy, from]) => [0, 1, 2, 3].map((step) => {
      const angle = (from + step * 30) * Math.PI / 180;
      return [cx + R * Math.cos(angle), cy + R * Math.sin(angle)];
    }));
    const cream = dark ? [150, 132, 146] : [240, 228, 206];
    const glass = dark ? '176,156,232' : '222,208,255';
    path.forEach(([x0, y0], index) => {
      const [x1, y1] = path[(index + 1) % path.length];
      const long = Math.hypot(x1 - x0, y1 - y0) + 1;
      const turn = Math.atan2(y1 - y0, x1 - x0);
      const lit = clamp(0.6 + 0.315 * Math.cos(turn));                      // 위를 보는 면일수록 밝다
      const tone = (k) => `rgb(${cream.map((v, i) => Math.round(v * mix([0.6, 0.48, 0.55][i], 1, lit) * k))})`;
      const slab = document.createElement('i');
      Object.assign(slab.style, {
        width: `${long}px`,
        left: `${(x0 + x1 - long) / 2}px`,
        top: `${(y0 + y1 - at.deep) / 2}px`,
        transform: `rotateZ(${turn}rad) rotateX(-90deg)`,
        background: `linear-gradient(${tone(0.8)} 0,${tone(1)} 5%,${tone(1)} 43%,${tone(0.55)} 46%,${tone(0.42)} 48.5%,rgba(255,255,255,.72) 50%,rgba(${glass},${(0.3 + 0.3 * lit).toFixed(2)}) 54%,rgba(${glass},.24) 90%,rgba(255,255,255,.7) 98%)`
      });
      tape.prepend(slab);
    });
  };
  /* 번진 그림자는 한 번만 칠해 둔다. filter로 두면 움직이는 내내 다시 번지게 된다. 절반 크기로 칠해도 번진 그림이라 티가 나지 않는다 */
  const shade = (el, { w, h, soft, color }) => {
    const gap = soft * 3;
    const [wide, high] = [w + gap * 2, h + gap * 2];
    el.width = Math.ceil(wide / 2);
    el.height = Math.ceil(high / 2);
    Object.assign(el.style, { width: `${wide}px`, height: `${high}px`, left: `${-gap}px`, top: `${-gap}px` });
    const pen = el.getContext('2d');
    pen.scale(el.width / wide, el.height / high);
    /* 도형은 화면 밖에 두고 그림자만 안으로 떨어뜨린다. 그림자의 거리와 번짐은 캔버스 화소로 센다 */
    Object.assign(pen, { fillStyle: color, shadowColor: color, shadowBlur: soft, shadowOffsetX: el.width * 2 });
    pen.fillRect(gap - wide * 2, gap, w, h);
  };
  /* 12번 카세트는 WebGL이라 방금 그린 한 장을 찍어 둔다. 이음 동안에는 다시 그리지 않아 가볍다 */
  const snap = () => {
    CASSETTE.tick(0.016);
    const { canvas } = CASSETTE;
    copy.width = Math.min(canvas.width, 1080);
    copy.height = Math.round(copy.width * canvas.height / canvas.width);
    copy.getContext('2d').drawImage(canvas, 0, 0, copy.width, copy.height);
    shot = CASSETTE.ready;
  };
  const read = () => {
    const dark = Site.theme.dark;
    const deck = desk.querySelector('.deck3d');
    const seen = Boolean(deck?.offsetWidth) && desk.querySelector('.repos')?.dataset.state === 'success';
    const wide = flip.offsetWidth;
    const high = flip.offsetHeight;
    const cv = boxOf(document.getElementById('end-cv'));
    const end = { x: cv.x + (BODY.left + BODY.wide / 2 - 0.5) * cv.w, y: cv.y + (BODY.top + BODY.high / 2 - 0.5) * cv.h, w: cv.w * BODY.wide, h: cv.h * BODY.high };
    const start = seen ? { ...boxOf(deck), seen } : { x: wide / 2, y: high * 0.42, w: end.w, h: end.h, seen };
    /* 화면이 낮아(눕힌 휴대폰) 카세트가 위로 지나가 버렸으면, 보이는 데까지 내려온 다음 거기서 뒤집힌다 */
    const drop = start.y - start.h / 2 < 0 ? Math.min(high * 0.5, start.h / 2 + 72) - start.y : 0;
    start.y += drop;
    const w = Math.max(start.w, end.w);
    const made = room.classList.contains('made') ? parseFloat(getComputedStyle(room).getPropertyValue('--dy')) || 0 : 0;
    at = { start, end, drop, wide, high, made, edge: document.getElementById('end-desk').offsetTop + made, w, h: w * end.h / end.w, deep: w * DEEP };
    const { x, y } = start;
    const size = start.w * 0.9;

    plane.style.backgroundImage = `url("images/12-ending/flip-${wide / high < 0.8 ? 'tall' : 'wide'}-${dark ? 'night' : 'day'}.webp")`;
    floor.style.perspective = `${high * 1.3}px`;
    cam.style.perspective = `${wide * (wide < 600 ? 3.4 : 1.9)}px`;
    const spot = { x: x + start.w * 0.36, y: y - start.h / 2 + start.w * 0.13 };
    Object.assign(pool.style, { width: `${size}px`, height: `${size}px`, left: `${spot.x - size / 2}px`, top: `${spot.y - size / 2}px`, transformOrigin: `${wide / 2 - spot.x + size / 2}px ${high - spot.y + size / 2}px` });
    pool.hidden = !seen;
    Object.assign(sheet.style, { width: `${w}px`, height: `${at.h}px` });
    Object.assign(tape.style, { width: `${w}px`, height: `${at.h}px`, left: `${-w / 2}px`, top: `${-at.h / 2}px` });
    tape.style.setProperty('--thick', `${at.deep}px`);
    shade(cast, { w: start.w, h: start.h, soft: start.w * 0.045, color: dark ? '#1b0c28' : '#7a3558' });
    shade(foot, { w: end.w, h: end.h * 0.09, soft: 9, color: dark ? '#1b0c28' : '#6a2560' });
    cover(start);
    wall(dark);
    if (!shot) snap();
  };

  /* ---------- 그리기 ---------- */
  const draw = () => {
    if (!at) read();
    const { start, end, drop, wide, high, edge, made } = at;
    room.style.setProperty('--come', Math.max(ease(0, 0.09, whole), 0.001).toFixed(3));
    const t = drop ? clamp((whole - DOWN) / (1 - DOWN)) : whole;             // 내려오는 동안에는 납작한 사본만 움직이고, 뒤집기는 그 뒤에 시작한다
    const away = drop * (1 - ease(0, DOWN, whole));
    sheet.hidden = !away;
    cam.hidden = Boolean(away);
    if (away) sheet.style.transform = `translate(${start.x - start.w / 2}px,${start.y - away - start.h / 2}px) scale(${start.w / at.w},${start.h / at.h})`;
    const near = high * 1.3;
    const long = high * 3;
    /* 고개 들기: 먼 끝이 수평선에 닿는 기울기를 찾는다 */
    const far = (angle) => near * long * Math.cos(angle) / (near + long * Math.sin(angle));
    let low = 0;
    let top = 1.55;
    for (let i = 0; i < 22; i += 1) { const half = (low + top) / 2; if (far(half) > high - edge) low = half; else top = half; }
    const lean = low * ease(0.06, 0.8, t);
    plane.style.transform = pool.style.transform = `rotateX(${lean}rad)`;
    room.style.setProperty('--fall', `${high - far(lean) - edge + made}px`);

    /* 카세트: 들리고, 뒤집히고, 선다 */
    const go = ease(0.1, 0.86, t);
    const spin = ease(0.14, 0.82, t);
    const up = Math.sin(Math.PI * clamp((t - 0.05) / 0.83));
    const w = mix(start.w, end.w, go);
    const x = mix(start.x, end.x, go);
    const y = mix(start.y, end.y, go) - up * high * 0.035;
    const flat = Math.abs(Math.cos(Math.PI * spin));                        // 1이면 정면, 0이면 옆
    cam.style.perspectiveOrigin = `${x}px ${y}px`;
    tape.style.transform = `translate3d(${x}px,${y}px,${w * (up * 0.1 - DEEP / 2)}px) rotateX(${-13 * up}deg) rotateZ(${5 * Math.sin(Math.PI * 2 * spin) * up}deg) rotateY(${-180 * spin}deg) scale3d(${w / at.w},${mix(start.h, end.h, go) / at.h},${w / at.w})`;

    /* 빛: 도는 동안 면을 훑는 넓은 빛, 비스듬할 때의 그늘 */
    const shine = ({ gleam, dim }, on, way, shade) => {
      gleam.style.opacity = on;
      gleam.style.transform = `translateX(${way}%)`;
      dim.style.opacity = shade * (1 - clamp(flat * 1.3));
    };
    shine(front, ease(0.14, 0.34, t), mix(145, -110, ease(0.14, 0.48, t)), 0.4);
    shine(back, ease(0.48, 0.6, t) * (1 - ease(0.84, 0.95, t)), mix(145, -110, ease(0.5, 0.93, t)), 0.26);

    /* 그림자: 처음엔 11번의 비스듬한 그림자, 들리면 멀어지고, 서면 바닥에 닿는 그늘 */
    const lift = ease(0.04, 0.5, t);
    cast.style.opacity = 0.9 * (1 - ease(0.14, 0.55, t));
    cast.style.transform = `translate(${start.x - start.w / 2 + start.w * (0.04 + lift * 0.1)}px,${start.y - away - start.h / 2 + start.h * (0.075 + lift * 0.62)}px) scale(${mix(1, Math.max(0.25, flat), ease(0.14, 0.4, t)) * mix(1, 1.12, lift)},${mix(0.985, 0.5, lift)})`;
    const land = ease(0.55, 0.9, t);
    foot.style.opacity = Math.max(0.55 * land, 0.001);
    foot.style.transform = `translate(${end.x - end.w * 0.53}px,${end.y - end.h / 2 + end.h * mix(1.12, 0.965, land)}px) scaleX(${mix(0.5, 1, land)})`;

    Object.entries({ '--land': ease(0.62, 0.82, t), '--late': ease(0.9, 1, t) })
      .forEach(([name, value]) => room.style.setProperty(name, Math.max(value, 0.001).toFixed(3)));
  };

  /* ---------- 진행 ---------- */
  const on = () => page.classList.contains('flips');
  const step = (now) => {
    if (!on()) return;
    whole = now.in > 0.997 ? 1 : now.in < 0.003 ? 0 : now.in;   // 화면 높이가 소수라 양쪽 끝에 서도 0과 1에서 조금 어긋날 때가 있다
    const turning = whole > 0 && whole < 1;
    room.classList.toggle('later', whole <= 0);
    room.classList.toggle('turning', turning);
    if (turning) draw();
    else at = null;                     // 다음 이음에서는 그때의 모습으로 다시 시작한다
    if (whole >= 1) shot = false;           // 방문자가 카세트를 새로 꾸밀 수 있다
  };
  const again = () => { at = null; shot = false; if (whole > 0 && whole < 1 && on()) draw(); };
  const settle = () => {
    const wanted = !calm.matches && room.classList.contains('live');
    page.classList.toggle('flips', wanted);
    if (wanted) room.dataset.rest = '';
    else {
      delete room.dataset.rest;
      room.classList.remove('later', 'turning');
    }
    Site.stage.measure();
  };

  const start = () => {
    settle();
    calm.addEventListener('change', settle);
    new ResizeObserver(() => { desk.style.setProperty('--tall', `${area.offsetHeight}px`); }).observe(area);
    Site.stage.size(again);
    document.addEventListener('site:theme', () => requestAnimationFrame(again));
    Site.stage.near(room, () => ['day', 'night'].forEach((time) => { new Image().src = `images/12-ending/flip-${innerWidth / innerHeight < 0.8 ? 'tall' : 'wide'}-${time}.webp`; }));
    Site.stage.add(room, step);
    /* 11번을 보는 동안 미리 한 장 찍어 두면 이음이 끊기지 않고 시작한다 */
    const early = () => { if (on() && whole < 1 && !shot) snap(); };   // 넘어가는 도중에 준비되면 그때라도 채운다
    new IntersectionObserver((seen) => { if (seen.at(-1).isIntersecting) Site.turn().then(early); }).observe(room);
    room.addEventListener('site:cassette', early);
    /* 키보드로 아직 오지 않은 12번의 단추에 닿으면 12번으로 간다 */
    room.addEventListener('focusin', ({ target }) => { if (on() && whole < 1 && target !== room && target.matches(':focus-visible')) Site.stage.go(room); });
  };
  return { start, settle, get turning() { return on() && whole < 1; } };
})();
