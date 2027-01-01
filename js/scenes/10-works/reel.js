/* 10번 만든 것들.
   3D로 미리 그린 빛(그림자, 반사, 렌즈 굴절) 위에 진짜 작품 그림을 올려 필름이 흐르게 한다.
   pos: 지금 돋보기 아래에 있는 필름 칸 번호(소수까지) = base(끌기, 저절로 흐르기, 거르기) + gone(스크롤이 넘긴 칸 수)
   한 번 넘길 때 작품 하나씩, 언제나 렌즈 정중앙에서 멈춘다. 저절로 흐르거나 끌어서 옮긴 작품도, 멈추면 스크롤을 그 작품의 자리로 맞춘다(align)
   마지막 작품에 멈추면 site:last로 알린다. 거기서 더 밀거나 누르면 다음 장면으로 나간다
   작품마다 걸리는 자리가 있다. 조금 밀면 필름이 살짝 끌려오다 버티고(bend), 정한 길이(NEED)만큼 밀어야 다음 작품으로 넘어간다 */
(() => {
  'use strict';
  const root = document.querySelector('.reel');
  if (!root) return;
  const stage = root.querySelector('.reel-stage'), canvas = root.querySelector('.reel-canvas'), head = root.querySelector('.reel-title'), text = root.querySelector('.reel-text');
  const list = root.querySelector('.reel-list'), words = root.querySelectorAll('.reel-words'), filter = root.querySelector('.reel-filter');
  const page = document.documentElement, calm = Site.calm;
  const upright = () => innerWidth <= innerHeight;   // 세로 화면인가. matchMedia는 창 크기가 바뀐 것을 사파리에서 한 박자 늦게 알아, 길이를 잘못 잰다
  const HOME = new URL('../../../images/10-works/', document.currentScript.src).href;
  const mod = (a, n) => ((a % n) + n) % n, clamp = (v, a, b) => Math.min(Math.max(v, a), b), ease = (t) => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

  /* 필름의 치수(mm). 3D 장면과 같은 값 */
  const WIDE = { key: 'w', half: [1000, 600], r: 370, pitch: 42.15, pic: [19.758, 11.503], edge: 14.05, far: [1.02, 1.62], mag: 1.43, eye: [.5, .49349, .22004, .35883] };
  const TALL = { key: 't', half: [310, 560], r: 158, pitch: 83.7, pic: [22.4, 14.933], edge: 27, far: [1.12, 2.1], mag: 1.2, eye: [.5, .49703, .30417, .16476] };
  const PER = 29.4, BIG = 1.4;            // r은 29.4mm가 화면에서 차지하는 길이. 돋보기의 반지름은 그 1.4배
  const NOTE = [49.38, 5.58], CUT = 544, BEAM = 500;   // 세로 화면의 글자 그림(1024x768): BEAM은 이름의 밑줄, CUT 아래는 설명. NOTE는 설명이 칸 가운데에서 떨어진 거리와 반높이(mm)
  let works = [], old = [], now = [], cut = 0, form = WIDE, pos = 0, speed = 0, glide = null, shown = -1, kind = 'all';
  let held = null, still = false, lens = { x: 0, y: 0, z: 1, to: 1 }, hover = -99, night = 0, slip = 0, visible = true, last = 0, dirty = true;
  let base = 0, gone = 0, rest = 0, finger = false, trip = null, bend = 0;   // rest: 가만히 있은 시간(초), trip: 스크롤로 가는 중인 칸, bend: 넘어가기 전에 필름이 끌려온 만큼(칸)

  /* ---------- 그리기 (WebGL 2) ---------- */
  const { VS, FS } = Site.reel;

  let gl, prog, U = {}, tex = {}, artReady = false, pictures = null, awake = false;
  const start = async () => {
    gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    const make = (type, code) => { const x = gl.createShader(type); gl.shaderSource(x, code); gl.compileShader(x); return x; };
    prog = gl.createProgram(); gl.attachShader(prog, make(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(prog, 0, 'p'); gl.linkProgram(prog);
    await Site.linked(gl, prog);
    gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    U = new Proxy({}, { get: (box, name) => box[name] ??= gl.getUniformLocation(prog, name) });
    ['dk', 'ds', 'dd', 'nk', 'ns', 'nd', 'mu', 'mv', 'art', 'cap'].forEach((name, i) => gl.uniform1i(gl.getUniformLocation(prog, name), i));
    Site.warm(gl, 8, 2);
    return true;
  };
  const flat = (im, exact) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im);
    if (!exact) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, exact ? gl.NEAREST : gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, exact ? gl.NEAREST : gl.LINEAR);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((q) => gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE)); return t;
  };
  let wait = {};
  /* 그림 파일. 첫 화면이 열리고 한가해지면 미리 받아 둔다(early). "작업 바로보기"나 메뉴로 멀리서 곧장 와도 렌즈가 비어 있지 않게 */
  const files = new Map();
  const file = (src, priority = 'high') => {
    if (!files.has(src)) files.set(src, fetch(src, { priority }).then((answer) => { if (!answer.ok) throw new Error(src); return answer.blob(); }).catch((error) => { files.delete(src); throw error; }));
    return files.get(src);
  };
  const plates = (shape, time) => (time === 'uv' ? ['u', 'v'] : ['k', 's', 'd'].map((n) => `${time}-${n}`)).map((n) => [n, `${HOME}${shape}-${n}.${time === 'uv' ? 'png' : 'webp'}`]);
  const early = async () => {
    if (navigator.connection?.saveData) return;
    const list = [...['uv', isDark() ? 'night' : 'day'].flatMap((time) => plates(form.key, time).map(([, src]) => src)), ...works.map((w) => w.lens)];
    for (const src of list) await file(src, 'low').catch(() => {});       // 한 장씩. 지금 보는 장면이 받는 것을 막지 않는다
  };
  /* 필요한 그림만 받는다: 지금 화면 모양과 지금 낮밤 */
  const need = (shape, time) => wait[shape + time] ??= (async () => {
    const names = plates(shape, time);
    const got = await Promise.all(names.map(async ([, src]) => Site.picture(await file(src))));
    for (const [i, [n]] of names.entries()) { await Site.turn(); if (awake) tex[`${shape}-${n}`] = flat(got[i], time === 'uv'); got[i].close(); }   // 받는 동안 멀어졌으면 올리지 않는다
  })();
  const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const fit = (im, w, h) => { if (im.width === w && im.height === h) return im; const c = sheet(w, h), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, h); return c; };
  /* 세로 필름에 찍히는 글자: 위 288줄은 칩과 이름, 아래 224줄은 설명. 필름과 함께 흐른다 */
  const TITLE = '"Hakgyoansim Mulgyeol"', PLAIN = '"NanumSquareRound"';
  const TAGS = { 'Service': 'service', 'UX/UI': 'uxui', 'Team project': 'team', 'Personal project': 'personal' };
  const FINE = 2.9;   // FINE: 화면 1px이 글자 그림에서 차지하는 점의 수
  const chips = (x, names, mid, y) => {        // 필름에 찍힌 칩. HTML 칩(.ui-tag)과 같은 모양(tag.js)
    const gap = 6 * FINE, size = names.map((n) => TAG.width(x, n, FINE)); let at = mid - (size.reduce((a, b) => a + b, 0) + gap * (names.length - 1)) / 2;
    names.forEach((n) => { at += TAG.draw(x, { kind: TAGS[n], text: n, x: at, y, night: isDark(), scale: FINE, light: 'left' }) + gap; });
  };
  /* 이름을 한 줄로 둘지 두 줄로 나눌지: 나눠서 뚜렷이 커질 때만 나눈다. em은 가장 긴 줄의 길이(글자 크기의 배수) */
  const ruler = sheet(1, 1).getContext('2d');
  const cutName = (name, big, room) => {
    ruler.font = `400 100px ${TITLE}, sans-serif`; ruler.letterSpacing = '-2px';
    const em = (lines) => Math.max(...lines.map((q) => ruler.measureText(q).width / 100)), bits = name.split(' ');
    let best = [name]; for (let n = 1; n < bits.length; n++) { const two = [bits.slice(0, n).join(' '), bits.slice(n).join(' ')]; if (Math.min(big, room / em(two)) > Math.min(big, room / em(best)) * 1.12) best = two; }
    return { lines: best, em: em(best) };
  };
  let noted = null, noting = 0;
  const needNotes = async (order = works.keys(), first) => {   // 낮밤이 바뀌면 칩의 색도 바뀌므로 다시 부른다. first: 첫 작품의 글자가 되면 부른다
    const W = 1024, H = 768, all = works.map((w) => w.name + w.line + w.chips.join('')).join('');
    await Promise.all([`400 40px ${TITLE}`, `500 40px ${PLAIN}`, `600 40px ${PLAIN}`, `600 40px ${PLAIN}`].map((q) => document.fonts.load(q, all))).catch(() => {});
    settleText(); const mine = ++noting;
    if (!awake) return;
    gl.activeTexture(gl.TEXTURE9); if (!noted) { noted = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, noted); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 11, gl.RGBA8, W, H, works.length); }
    for (const i of order) {
      const w = works[i]; await Site.turn(); if (mine !== noting || !noted) return;     // 한 화면에 한 작품씩. 그사이 다시 불렸거나 멀어졌으면 그만둔다
      const c = sheet(W, H), x = c.getContext('2d'), put = (text, y, face, size, color) => { x.font = `${face.replace('*', size + 'px')}, sans-serif`; const wide = x.measureText(text).width; if (wide > W - 24) x.font = `${face.replace('*', size * (W - 24) / wide + 'px')}, sans-serif`; x.fillStyle = color; x.fillText(text, W / 2, y); };
      x.textAlign = 'center'; x.textBaseline = 'alphabetic';
      /* 이름은 언제나 한 줄. 필름보다 넓으면 책상까지 빛으로 비친다 */
      const face = (n) => `400 ${n}px ${TITLE}, sans-serif`; x.font = face(100); x.letterSpacing = '-2px'; const big = Math.min(118, 930 / (x.measureText(w.name).width / 100));
      x.font = face(big); x.letterSpacing = `${-.02 * big}px`; x.fillStyle = '#fff1dc'; x.fillText(w.name, W / 2, BEAM); x.letterSpacing = '0px';
      chips(x, w.chips, W / 2, BEAM - big * .8 - 26 - 24 * FINE);
      x.font = `500 67px ${PLAIN}, sans-serif`; const part = w.line.split(' '), size = (a) => x.measureText(a.join(' ')).width; let rows = [w.line];
      if (size(part) > W - 24) { const cuts = part.map((_, n) => [n, n ? Math.max(size(part.slice(0, n)), size(part.slice(n))) : 1e9]), best = Math.min(...cuts.map((c) => c[1])), [at] = cuts.filter((c) => c[1] < best * 1.14).at(-1); rows = [part.slice(0, at).join(' '), part.slice(at).join(' ')]; }
      rows.forEach((row, n) => put(row, CUT + 82 + n * 92, `500 * ${PLAIN}`, 67, '#fff1dc'));
      gl.activeTexture(gl.TEXTURE9); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, W, H, 1, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); Site.empty(c);
      if (first) { gl.generateMipmap(gl.TEXTURE_2D_ARRAY); first(); first = null; }
    }
    gl.activeTexture(gl.TEXTURE9); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((q) => gl.texParameteri(gl.TEXTURE_2D_ARRAY, q, gl.CLAMP_TO_EDGE));
  };
  const needArt = async () => {
    const W = 1800, H = 1800;
    if (!awake || pictures) return;
    const t = pictures = gl.createTexture();
    gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 11, gl.RGBA8, W, H, works.length);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((q) => gl.texParameteri(gl.TEXTURE_2D_ARRAY, q, gl.CLAMP_TO_EDGE)); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const fine = gl.getExtension('EXT_texture_filter_anisotropic'); if (fine) gl.texParameterf(gl.TEXTURE_2D_ARRAY, fine.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    /* 보일 작품부터 한 장씩 풀어 올린다. 첫 장이 되면 바로 보이고 나머지는 뒤에서 채운다. 여섯 장을 다 기다리면 멀리서 곧장 왔을 때 렌즈가 한참 비고, 한꺼번에 올리면 스크롤이 멈춘다 */
    const at = Math.max(shown, 0), order = [...new Set([at, at + 1, at - 1, ...works.keys()].map((i) => mod(i, works.length)))], open = () => { if (pictures === t) artReady = dirty = true; };
    order.forEach((i) => file(works[i].lens).catch(() => {}));
    let notes;
    for (const [n, i] of order.entries()) {
      const im = await Site.picture(await file(works[i].lens)); await Site.turn(); if (pictures !== t) return im.close();
      gl.activeTexture(gl.TEXTURE8); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, W, H, 1, gl.RGBA, gl.UNSIGNED_BYTE, fit(im, W, H)); im.close();
      if (n && n !== 2 && n < order.length - 1) continue;
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY); dirty = true;
      if (!n) { notes = needNotes(order, open); if (form === WIDE) open(); }     // 가로 화면의 글자는 HTML이라 글자 그림을 기다리지 않는다
    }
    await notes; dirty = true;
  };
  /* 그림은 가까이 있는 동안만 그래픽 메모리에 둔다. 휴대폰에서 이 장면의 그림이 200MB쯤이라, 지나온 뒤에도 들고 있으면 다른 장면까지 느려진다 */
  let rush = false;                      // 멀리서 곧장 오는 중. 이때와 이미 보일 때는 스크롤이 쉬기를 기다리지 않는다
  const urgent = () => visible || rush;
  const prepare = async () => { if (awake) return; awake = true; await Site.lull(urgent); await Promise.all([needArt(), fetchPlates()]); dirty = true; };
  const release = () => {
    if (!awake) return;
    awake = artReady = false; wait = {};
    [...Object.values(tex), pictures, noted].forEach((t) => gl.deleteTexture(t));
    tex = {}; pictures = noted = null; canvas.width = canvas.height = 1; root.classList.remove('ready');
  };
  const has = (time) => ['k', 's', 'd'].every((n) => tex[`${form.key}-${time}-${n}`]);
  const place = () => {                    // 돋보기의 자리와 크기 (CSS 픽셀)
    const w = stage.clientWidth, h = stage.clientHeight;
    if (form === TALL) {                   // 위로는 필름에 찍힌 칩이 제목에 닿지 않고, 아래로는 설명이 거르기 단추에 닿지 않는 만큼 크게
      const top = head.offsetTop + head.offsetHeight + 10, room = filter.offsetTop - 26 - top, up = 1.61, down = (NOTE[0] + NOTE[1]) / (PER * BIG);
      const r = Math.max(Math.min(.53 * w, room / (up + down)), 90); return { x: w / 2, y: top + r * up + Math.max(room - r * (up + down), 0) * .15, s: r / (158 * BIG), r };
    }
    /* 렌즈 밑에 거르기가 들어갈 높이를 남기고, 유리의 위쪽 끝이 화면 안에 들어오는 만큼 크게.
       왼쪽 아래의 글자가 숨 쉬도록 가운데보다 조금 오른쪽에 두고, 네모에 가까운 화면일수록 더 비켜난다 */
    const side = text.offsetLeft + 112, floor = filter.offsetTop - 12, most = Math.min((floor - .03 * h) / 1.865, (w / 2 - side - 24) / .9);
    const shift = w * (.04 + Math.max(1.5 - w / h, 0) * .25), s = Math.max(most / (370 * BIG), (w / 2 + shift) / 1500), r = 370 * BIG * s;
    return { x: w / 2 + Math.max(Math.min(shift, w / 2 - r - 12), 0), y: floor - 1.025 * r, s, r };
  };
  /* 가로 화면의 이름과 설명: 높이 y에서 왼쪽 선부터 렌즈까지 비어 있는 너비를 재서, 긴 이름도 렌즈에 닿지 않게 한다. 납작한 화면에서는 거르기에도 닿지 않게(high: 두 줄일 때의 높이) */
  const settleText = () => {
    if (form === TALL || shown < 0 || root.classList.contains('plain')) return;
    const p = place(), h3 = text.querySelector('h3'), line = text.querySelector('.reel-card');
    const pills = filter.getBoundingClientRect().left - stage.getBoundingClientRect().left - 14;
    const room = (el, high) => { let y = 0; for (; el && el !== stage; el = el.offsetParent) y += el.offsetTop; return Math.min(p.x - Math.sqrt(Math.max((p.r * 1.03) ** 2 - (y - p.y) ** 2, 0)) - 26, y + high > filter.offsetTop ? pills : Infinity) - text.offsetLeft; };
    h3.style.removeProperty('--name'); const big = parseFloat(getComputedStyle(h3).fontSize), wide = room(h3, 2.2 * big), fit = cutName(works[shown].name, big, wide);
    h3.textContent = fit.lines.join('\n'); h3.style.setProperty('--name', `${Math.min(big, wide / fit.em).toFixed(1)}px`);
    line.style.setProperty('--line', `${Math.max(room(line, 54), 150).toFixed(0)}px`);
  };
  const step = () => form.pitch * form.r / PER * place().s;   // 필름 한 칸이 화면에서 차지하는 길이
  const draw = (part = 1, bare = false) => {  // part: 선명함(1이면 화면의 점 그대로), bare: 필름에 비친 이름 없이
    const dark = isDark(), time = night > .5 ? 'night' : 'day';
    if (!gl || !artReady || !tex[`${form.key}-u`] || !(has('day') || has('night')) || !(fits() || root.classList.contains('ready'))) return;
    const ratio = Math.min(devicePixelRatio || 1, 3, Math.sqrt(6.2e6 / (stage.clientWidth * stage.clientHeight))) * part, w = Math.round(stage.clientWidth * ratio), h = Math.round(stage.clientHeight * ratio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h); const p = place(), day = has('day') ? 'day' : 'night', eve = has('night') ? 'night' : 'day';
    [`${day}-k`, `${day}-s`, `${day}-d`, `${eve}-k`, `${eve}-s`, `${eve}-d`, 'u', 'v'].forEach((n, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[`${form.key}-${n}`]); });
    const at = pos + slip + bend, base = Math.round(at);
    gl.uniform2f(U.view, w, h); gl.uniform2f(U.mid, p.x * ratio, p.y * ratio); gl.uniform1f(U.s, p.s * ratio); gl.uniform2fv(U.halfs, form.half); gl.uniform2fv(U.pic, form.pic);
    gl.uniform1f(U.mag, form.mag); gl.uniform4fv(U.eye, form.eye); gl.uniform2fv(U.note, NOTE); gl.uniform4f(U.soft, form.r * BIG * form.far[0], form.r * BIG * form.far[1], 2.3, form.r * BIG);
    gl.uniform4f(U.beam, bare ? -1e5 : (p.y - p.r - Math.max(23, .14 * p.r)) * ratio, .98 * Math.min(stage.clientWidth, 2.3 * p.r) * ratio, step() * ratio, BEAM / 768); gl.uniform1f(U.pitch, form.pitch); gl.uniform1f(U.edge, form.edge); gl.uniform1f(U.pos, at); gl.uniform1i(U.tall, form === TALL); gl.uniform3f(U.lens, lens.x, lens.y, lens.z);
    gl.uniform1f(U.night, night); gl.uniform1f(U.hot, hover);
    gl.uniform1iv(U.order, Array.from({ length: 12 }, (_, i) => at_(base + i - 6)));
    gl.drawArrays(gl.TRIANGLES, 0, 3); root.classList.add('ready');
  };

  Site.reel.shoot = (bare) => { bend = 0; fresh(); draw(1, bare); return canvas; };   // 옆 장면으로 넘어가는 전환이 지금 렌즈에 보이는 작품을 찍어 쓴다. 이름 없이(bare) 찍었으면 바로 한 번 더 찍어 되돌릴 것

  /* ---------- 필름의 순서 ---------- */
  const at_ = (k) => form === TALL ? now[mod(k, now.length)] : (k >= cut ? now[mod(k - cut, now.length)] : old[mod(k, old.length)]);
  const isDark = () => document.documentElement.dataset.theme === 'dark';
  const tell = () => {                     // 가운데 온 작품의 이름을 바꾼다
    const id = at_(form === TALL ? clamp(Math.round(pos), 0, now.length - 1) : Math.round(pos));
    if (id === shown) return;
    const first = shown < 0, w = works[id]; shown = id; report();
    const put = () => { root.querySelector('.reel-name h3').textContent = w.name; root.querySelector('.reel-line').textContent = w.line; root.querySelector('.reel-chips').replaceChildren(...w.chips.map((c) => { const b = document.createElement('li'); b.className = 'ui-tag'; b.dataset.kind = TAGS[c]; b.textContent = c; return b; })); settleText(); words.forEach((b) => b.classList.remove('away')); };
    list.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-current', String(i === id)));
    if (first || calm.matches) return put();
    words.forEach((b) => { b.style.setProperty('--way', speed < 0 ? -1 : 1); b.classList.add('away'); }); clearTimeout(tell.timer); tell.timer = setTimeout(put, 200);
  };
  const report = () => Site.tell('reel');   // 보이는 작품이나 렌즈의 자리가 바뀌었다(ring.js, sheet.js)
  const goTo = (to, time = 900) => {
    if (form === TALL) return ride(to);
    rest = 0; if (calm.matches) { base = to - gone; pos = to; dirty = true; return; }
    glide = { from: base, to: to - gone, t: 0, time };
  };
  /* ---------- 한 번에 한 작품씩 ---------- */
  const top = () => root.getBoundingClientRect().top + scrollY, count = () => now.length - 1, slide = (y, skip) => { if (!Site.wind?.ride(y, skip) && !Site.pull?.ride(y)) scrollTo({ top: y, behavior: calm.matches ? 'instant' : 'smooth' }); };   // 11번과 9번으로 넘어가는 동안은 wind.js와 pull.js가 천천히 넘긴다
  const lead = () => Site.pull?.lead || innerHeight;   // 9번과 이어지는 길이
  const pinned = () => scrollY > top() - 2 && scrollY < top() + count() * step() + 2;   // 돋보기가 화면에 꽉 차 있는 동안
  const end = () => top() + root.offsetHeight, near = () => scrollY > top() - lead() + 2 && scrollY < end() + 2;   // 옆 장면과 반씩 걸쳐 있는 동안까지
  const out = (way) => clamp(way > 0 ? end() : top() - lead(), 0, document.documentElement.scrollHeight - innerHeight);
  const ride = (to, time = TRIP) => {
    letOff(); auto = to === 0;
    if (!bend && Math.abs(scrollY - top() - to * step()) < 2) { trip = null; return; }     // 이미 그 자리
    if (calm.matches || !pinned()) { trip = { to, until: performance.now() + 900 }; bend = 0; slide(top() + to * step()); return; }
    const from = gone + bend;              // 끌려온 자리에서 이어서 떠난다. bend는 첫 걸음(carry)이 스크롤로 바꿔 놓을 때 없앤다. 먼저 없애면 필름이 한 장 동안 앞 자리로 튀어 깜빡인다
    trip = { to, until: Infinity, from, t: 0, time: time * Math.sqrt(Math.max(Math.abs(to - from), .4)), y: null }; stir();
  };
  /* ---------- 작품마다 걸리는 자리 ---------- */
  const NEED = 60;                         // 이만큼 밀면 다음 작품으로 넘어간다(px). 마우스 휠로 한 칸. 훅훅 지나가지 않게 하는 것은 HOLD와 TRIP이다
  const TICK = 80, MOST = 140;             // 휠 신호 하나를 적어도, 많아도 이만큼으로 센다. 한 칸이 아주 작은 마우스와, 버벅여 하나로 합쳐진 신호 때문이다
  const LEAN = .15, NUDGE = .045;          // 버티는 동안 필름이 끌려오는 길이(칸). NUDGE는 옆 장면으로 나갈 때
  const TUG = 120;                         // 아무리 세게 밀어도 이만큼은 버틴다(ms)
  const TRIP = 900;                        // 한 작품을 넘기는 시간(ms)
  const HOLD = 500, TAIL = 1500;           // 막 멈춘 작품에서 새로 민 것도 세지 않는 시간, 앞 손짓의 남은 미끄러짐을 세지 않는 시간(ms)
  const LAPSE = 1100;                      // 덜 밀고 이만큼 쉬면 제자리로 돌아온다(ms)
  const load = { way: 0, sum: 0, x: 0, flat: false, open: false, last: 0 };   // x: 끌려온 정도(0~1), open: 멈춘 뒤 새로 민 손짓이 있었나
  let stopped = -1e4, came = 0, was = scrollY, stirring = 0;                   // 마지막으로 스크롤된 때와 그 방향
  const FRESH = 1100;                      // 마지막 작품에 막 멈췄다고 치는 시간(ms). 남은 미끄러짐이 맨 아래 안내를 지우지 않게 한다
  let auto = true, rested = -1, caught = 0, quiet = false, listing = false;   // auto: 가만히 두면 흐르나, rested: 멈춰 선 작품, caught: 마지막 작품에 막 멈췄다고 치는 때까지, quiet: 다음 scroll은 자리만 맞춘 것, listing: 목록을 보는 중(sheet.js)
  /* 빈 배경을 눌러 11번으로 떠날 때(leave) 스크롤은 마지막 자리로 옮기되 필름은 보던 작품에 둔다. 되돌아와 멈추면(land) 스크롤도 그 작품의 자리로 옮긴다 */
  const SETTLE = 700;                      // 10번에 들어와 이만큼은 누르기로 치지 않는다(ms). 9번이나 11번에서 톡톡 누른 손이 여기를 건너뛰지 않게
  let left = -1, leaving = 0, since = 0, after = false;   // left: 떠날 때 보던 작품의 차례, leaving: 떠난 때, since: 10번에 들어와 선 때, after: 움직이던 필름이 멈추면 떠난다
  const stay = () => (left < 0 || gone < count() - .001 ? 0 : left - count());
  const letOff = () => { load.way = load.sum = load.x = 0; };
  const busy = () => Boolean(trip) && performance.now() < trip.until;   // 다음 작품으로 가는 중
  const there = () => Math.abs(gone - Math.round(gone)) < .02;   // 작품에 딱 서 있나
  const atLast = () => Math.abs(scrollY - top() - count() * step()) < 3;
  const over = (way) => { const to = Math.round((scrollY - top()) / step()) + way; return to >= 0 && to <= count(); };   // 그쪽에 작품이 더 있나
  const lean = (way, size, flat, fresh) => {
    const now = performance.now(), back = !flat && way === -came;              // 되돌아가는 것은 기다리게 하지 않는다
    if (way !== load.way || flat !== load.flat) Object.assign(load, { way, flat, sum: 0, x: 0 });
    if (Site.push.isNew()) load.open = true;
    if (!back && (busy() || (flat && glide) || now - stopped < HOLD || (!load.open && now - stopped < TAIL))) return;
    load.sum += clamp(size, fresh ? TICK : 0, MOST); load.last = now; rest = 0; stir();
  };
  /* 휠과 트랙패드로 한 번 밀 때마다(js/core/push.js). 넘어가는 중이거나 막 멈춘 동안 민 것도 버리지 않는다. 하나만 기억했다가 다 넘어가면 이어서 넘긴다.
     맨 끝 작품에서 나가는 것은 기억하지 않는다 */
  let saved = 0;
  const shove = (way) => { Object.assign(load, { way, flat: false, sum: NEED, x: load.way === way ? load.x : 0, open: true, last: performance.now() }); rest = 0; stir(); };
  Site.push.stroke((way) => {
    if (!works.length || listing || push.leave || Site.push.spill || !pinned() || !over(way) || page.classList.contains('riding') || root.classList.contains('plain')) return false;
    if (busy()) { saved = trip.until === Infinity && Math.sign(trip.to - trip.from) === way && trip.to + way >= 0 && trip.to + way <= count() ? way : 0; return true; }
    if (load.way !== way || load.sum < NEED) shove(way);
    return true;
  });
  const go = () => {
    const { way, flat } = load;
    if (listing) { load.open = false; letOff(); depart(way); return; }
    if (!flat) { load.open = false; came = way; turn(way); letOff(); return; }     // 이제 이쪽으로 가는 중이다. 이어 오는 미끄러짐을 되돌아가는 손짓으로 쳐서 한 작품 더 가지 않게
    stopped = performance.now() + TRIP; load.open = false; base += bend; bend = 0; letOff(); goTo(Math.round(pos) + way, TRIP);
  };
  const flow = (x) => .9 * x * (1 - x) ** 2 + x * x * (3 - 2 * x);
  /* follow가 스크롤을 칸으로 바꾸는 셈을 거꾸로 한 것: 필름이 g칸에 있으려면 스크롤은 몇 칸이어야 하나 */
  const undo = (g) => { const k = Math.floor(g + 1e-6), v = clamp(g - k, 0, 1); return v < 1e-4 ? k : k + .06 + .88 * (.5 - Math.sin(Math.asin(1 - 2 * v) / 3)); };
  const carry = (ms) => {
    if (Site.stage.going || (trip.y !== null && !Site.stage.sizing && Math.abs(scrollY - trip.y) > 3)) { trip = null; saved = 0; return; }   // 메뉴나 스크롤 막대가 옮겼다
    trip.t = Math.min(trip.t + ms / trip.time, 1);
    scrollTo({ top: top() + (trip.t === 1 ? trip.to : undo(trip.from + (trip.to - trip.from) * flow(trip.t))) * step(), behavior: 'instant' });
    bend = 0; follow();                    // scroll 신호는 다음 장에야 온다. 기다리지 않고 필름을 바로 맞춘다
    trip.y = scrollY; if (trip.t === 1) trip = null;
  };
  const stir = (time) => {                 // 버티고, 넘기고, 되돌아오는 동안만 돈다
    if (time === undefined) { if (!stirring) { stir.last = performance.now(); stirring = requestAnimationFrame(stir); } return; }
    const gap = time - stir.last, ms = clamp(gap, 4, 140), { way, sum, flat } = load; stir.last = time;
    if (trip?.until === Infinity) carry(ms);
    if (saved && !trip) { const to = saved; saved = 0; if (pinned() && there() && over(to)) { shove(to); stirring = requestAnimationFrame(stir); return; } }
    if (sum) load.x = Math.min(load.x + Math.max(gap, ms) / TUG, sum / NEED, 1);     // 느린 기기는 한 장면이 길다. 이미 다 민 것을 먼저 센다
    if (sum && load.x < 1 && performance.now() - load.last > LAPSE) letOff();
    if (load.sum) {
      if (!busy()) { const far = flat || over(way) ? LEAN * (1 - (1 - load.x) ** 2) : NUDGE * Math.sin(Math.PI * load.x); bend = calm.matches || listing ? 0 : way * far; }
      if (load.x === 1) go();
    } else if (!drag?.lean) { bend *= Math.exp(-ms / 110); if (Math.abs(bend) < 5e-4) bend = 0; }
    if (!calm.matches) dirty = true;         // 움직임을 줄인 기기는 필름이 끌려오지 않으니 다시 그릴 것이 없다
    stirring = trip?.until === Infinity || load.sum || bend ? requestAnimationFrame(stir) : 0;
  };
  addEventListener('click', ({ target }) => { if (!target.closest?.('a, button')) return; after = false; saved = 0; if (trip?.until === Infinity) trip = null; }, { capture: true });   // 메뉴와 버튼이 옮기는 스크롤을 붙잡지 않는다. 필름은 settle이 가까운 작품에 세운다
  /* 손가락이 직접 끌고 가는 스크롤은 막 멈춘 것으로 치지 않는다. 치면 9번과 11번 쪽으로 쓸 때 끌고 간 만큼이 0이 되어, 놓는 순간 되돌아온다 */
  const dragged = () => Boolean(drag?.on) && trip?.until !== Infinity;
  addEventListener('scroll', () => { if (dragged()) { was = scrollY; return; } if (quiet) { quiet = false; stopped = performance.now(); was = scrollY; return; } stopped = performance.now(); came = Math.sign(trip?.until === Infinity ? trip.to - trip.from : scrollY - was) || came; was = scrollY; if (!load.sum) load.open = false; }, { passive: true });   // 돌아선 바로 뒤에 앞쪽으로 가던 스크롤이 늦게 와도 넘기는 쪽을 가는 쪽으로 친다
  /* 휠과 트랙패드: 손짓 한 번에 한 작품. 트랙패드의 남은 미끄러짐은 세지 않는다 */
  const push = { time: 0, size: 0, from: 0, out: false, leave: false };
  const turn = (way, skip) => {            // 앞뒤 작품으로. 끝에서는 옆 장면으로. 갈 곳이 없으면 false
    after = false;
    if (glide && form === WIDE && pinned()) { if (way < 0) goTo(Math.round(glide.from + gone)); return true; }   // 저절로 흐르던 중이면 그 걸음으로 친다
    if (!pinned() && !(trip && performance.now() < trip.until)) {
      const low = scrollY < top(); if (low === way > 0) { ride(low ? 0 : count()); return true; }
    }
    const from = trip && performance.now() < trip.until ? trip.to : Math.round((scrollY - top()) / step()), to = from + way;
    if (to >= 0 && to <= count()) { ride(to); return true; }
    if (to > count() && busy()) return true;
    const y = out(way);
    if ((y - scrollY) * way < 2) return false;
    trip = null; push.leave = true; slide(y, skip); return true;
  };
  const jump = (i) => { const y = top() + i * step(); quiet = Math.abs(scrollY - y) > .5; if (quiet) scrollTo({ top: y, behavior: 'instant' }); follow(); };
  const align = () => {                    // 가로에서 저절로 흐르거나 끌어서 온 작품을 스크롤의 자리로 바꾼다. 보이는 그림은 그대로다
    if (!base && !cut) return;
    const i = mod(Math.round(pos) - cut, now.length); cut = 0; old = now; base = 0; hover = -99; jump(i);
  };
  const land = () => {                     // 멈춰 섰나. 마지막 작품에 새로 왔으면 알린다
    if (scrollY >= end() - 2 || scrollY < top() - 2) { rested = -1; return; }
    if (!pinned() || busy() || glide || held || pull || bend || load.sum || drag?.on || finger || Math.abs(pos - Math.round(pos)) > .02) return;
    if (left >= 0) {                       // 11번에서 되돌아왔다
      if (page.classList.contains('riding') || Site.stage.going || Site.stage.sizing || performance.now() - leaving < 1200) return;
      const to = left, here = atLast(); left = -1; if (here) jump(to); else follow();
    }
    if (form === WIDE) align();
    const i = Math.round(gone), from = rested;
    if (i === from) return;
    if (from < 0) since = performance.now();
    rested = i; if (!i) auto = true;
    if (from >= 0 && i === count() && i && !listing) { caught = performance.now() + FRESH; Site.tell('last'); }
  };
  /* 목록에서 옆 장면으로: 필름을 그쪽 끝 작품에 맞춰 놓고 나간다 */
  const depart = (way) => { Site.tell('reel-leave'); left = -1; glide = null; base = 0; cut = 0; old = now; jump(way > 0 ? count() : 0); rested = way > 0 ? count() : 0; push.leave = true; slide(out(way)); };
  /* 보던 작품에서 곧장 11번으로. 저절로 흐르거나 작품을 넘기던 중이면 가던 작품까지 서둘러 마저 간 뒤에(after) */
  const EARLY = .14;                       // 눌러서 떠나면 이음의 처음 이만큼은 지나간 것으로 친다. 거기까지는 그림이 멈춰 있어, 눌러도 0.3초쯤 아무 일이 없는 듯 보인다
  const leave = () => {
    if (glide) { glide = { from: base, to: glide.to, t: 0, time: 400 }; after = true; return; }
    if (busy() || !there()) { if (trip) trip.time = Math.min(trip.time, 400); after = true; return; }
    letOff(); bend = 0; if (form === WIDE) align();
    const i = Math.round(gone);
    if (i < count()) { left = i; leaving = performance.now(); rested = -1; jump(count()); }
    turn(1, EARLY);
  };
  /* 손가락: 쓸기 한 번에 한 자리. 브라우저에 맡기면 손을 뗀 뒤의 미끄러짐이 11번까지 지나치므로, 돋보기에서는 화면이 손가락을 직접 따라가고 놓으면 다음 자리로 넘긴다.
     작품 사이에서는 스크롤은 그대로 두고 필름만 손가락에 끌려오며 버틴다 */
  const FLICK = .07, PULL = .15, SOFT = .3, PAUSE = 350;   // 넘어가려면 휙 쓸 때, 천천히 밀 때 움직여야 하는 길이(화면 높이의 몇 배). 필름이 끌려오는 끝(칸). 막 멈춘 작품에서 쉬는 시간(ms)
  let drag = null;                         // { x, y, from, seats, on, last, time, speed, went, lean }. went: 손가락이 끌고 간 만큼, lean: 필름만 끌려오는 중인가
  const grab = ({ touches, target, timeStamp }) => {
    drag = null;
    if (touches.length !== 1 || !works.length || root.classList.contains('plain') || !target.closest?.('.reel, #scene-11') || (form === WIDE && target.closest('.reel-ring'))) return;
    if (scrollY < top() - 2 || scrollY > end() + 2) return;
    const [{ clientX: x, clientY: y }] = touches;
    drag = { x, y, list: listing, inner: listing && Boolean(target.closest('.reel-list')), from: scrollY, on: false, last: y, time: timeStamp, speed: 0, went: 0, seats: [out(-1), ...now.map((_, i) => top() + i * step()), end()] };
  };
  const SHAKE = 16;                        // 이만큼까지는 누르다 흔들린 손(px). js/core/tap.js의 EASY와 같다
  const track = (e) => {
    if (!drag) return;
    const [{ clientX: x, clientY: y }] = e.touches, { from, seats } = drag, moved = drag.y - y;
    if (!drag.on) {
      if (Math.max(Math.abs(moved), Math.abs(x - drag.x)) < 3) return;
      const away = moved > 0 && from > seats.at(-1) - 3;   // 11번에서 아래로 가는 것은 12번의 일이라 브라우저에 맡긴다
      if (Site.pause.on) return;           // 옆 장면에서 막 와서 붙잡혀 있다(js/core/pause.js)
      if (drag.inner && (moved > 0 ? list.scrollTop + list.clientHeight < list.scrollHeight - 1 : list.scrollTop > 0)) { drag = null; return; }   // 긴 목록은 안에서 먼저 스크롤되고, 끝에서 더 쓸면 옆 장면으로
      if (away || Math.abs(x - drag.x) > Math.abs(moved) || e.touches.length > 1 || !e.cancelable) { drag = null; return; }
      drag.on = true;
    }
    if (e.cancelable) e.preventDefault();
    if (drag.list) { const dt = Math.max(1, e.timeStamp - drag.time); drag.speed += ((drag.last - y) / dt - drag.speed) * Math.min(1, dt / 40); Object.assign(drag, { last: y, time: e.timeStamp, went: moved, lean: true }); return; }
    if (trip?.until === Infinity || (Math.sign(moved) === came && performance.now() - stopped < PAUSE)) {   // 넘기는 중이거나 막 멈췄다. 여기까지 민 것은 세지 않는다
      Object.assign(drag, { y, from: scrollY, last: y, time: e.timeStamp, speed: 0, went: 0 }); return;
    }
    const dt = Math.max(1, e.timeStamp - drag.time); drag.speed += ((drag.last - y) / dt - drag.speed) * Math.min(1, dt / 40); drag.last = y; drag.time = e.timeStamp;
    drag.went = clamp(from + moved, seats.findLast((s) => s < from - 3) ?? from, seats.find((s) => s > from + 3) ?? from) - from;
    const home = seats.findIndex((s) => Math.abs(s - from) <= 3), next = home + Math.sign(moved);
    drag.lean = home > 0 && home < seats.length - 1 && next > 0;        // 마지막 작품도 다른 작품만큼 버틴 뒤에 11번으로 간다
    if (drag.lean) { drag.went = moved; letOff(); bend = calm.matches ? 0 : Math.sign(moved) * SOFT * (1 - Math.exp(-Math.abs(moved) / (SOFT * step()))); dirty = true; }
    else if (bend) { bend = 0; dirty = true; }
    const shake = home > 0 ? clamp(drag.went, -SHAKE, SHAKE) : 0;       // 옆 장면 쪽으로도 여기까지는 화면을 옮기지 않는다. 옮기면 흔들리며 누른 손이 누르기가 되지 못한다
    scrollTo({ top: drag.lean ? from : from + drag.went - shake, behavior: 'instant' });
  };
  /* 휙 쓸었거나 60px 넘게 밀었으면 그쪽 자리로, 아니면 있던 자리로.
     손을 떼는 순간 pause.js가 전환을 보여 주려고 스크롤을 되돌려 놓을 수 있어, scrollY가 아니라 손가락이 끌고 간 만큼으로 센다 */
  const letGo = (e) => {
    if (!drag?.on) { drag = null; return; }
    const { from, seats, speed, time, went: moved, lean: soft, list: listed } = drag, fast = e.timeStamp - time < 90 && Math.abs(speed) > .25; drag = null;
    const least = soft ? innerHeight * (fast ? FLICK : PULL) : fast ? SHAKE : 60;
    const way = Math.abs(moved) <= least || (fast && speed * moved <= 0) ? 0 : Math.sign(moved);
    if (soft && !way) return stir();       // 덜 밀었으면 제자리로 돌아온다
    if (way) after = false;
    if (listed) return depart(way);
    if (!moved) return;                    // 넘기는 중에 쓴 것은 세지 않는다
    const home = seats.findIndex((s) => Math.abs(s - from) <= 3);
    const to = way > 0 ? seats.findIndex((s) => s > from + 3) : way < 0 ? seats.findLastIndex((s) => s < from - 3) : home;
    if (to > 0 && to < seats.length - 1) ride(to - 1); else if (to >= 0) slide(seats[to]);
  };
  /* 옆 장면에서 쓸어 들어오면 첫 자리까지만: 9번에서 내려오면 첫 작품, 12번에서 올라오면 11번. 남은 미끄러짐이 그 너머로 가면 되돌린다 */
  let wall = 0;                            // 1: 내려오는 중, -1: 올라오는 중
  const bar = () => { if (!wall || Site.stage.going) return; const y = wall > 0 ? top() : end(); if ((scrollY - y) * wall > 1) scrollTo({ top: y, behavior: 'instant' }); };
  const lower = () => { clearTimeout(lower.timer); if (wall) lower.timer = setTimeout(() => { if (finger) lower(); else wall = 0; }, 1000); };   // 1초 동안 조용하면 치운다
  let refit = false;                       // 창 크기가 바뀐 뒤인가
  const settle = () => {                   // 스크롤 막대를 끌다 놓는 것처럼 어중간하게 멈추면 가까운 작품으로
    refit ||= Site.stage.sizing;
    if (Site.stage.going || Site.stage.sizing || page.classList.contains('riding')) return later();     // 메뉴로 지나가거나 창 크기가 막 바뀌었거나 이음을 넘기는 중(js/core/ride.js)에는 붙잡지 않는다
    const forced = refit; refit = false;
    if (finger || !works.length || !near() || Math.abs(scrollY - end()) < 2) return;   // 다음 장면에 딱 맞게 섰으면 그대로 둔다
    if (!pinned()) {                       // 가던 쪽으로 마저 간다. 창 크기 때문에 밀린 것이면 가까운 쪽으로 돌아간다
      const [back, on] = scrollY < top() ? [out(-1), top()] : [top() + count() * step(), out(1)], y = (forced ? on - scrollY < scrollY - back : Site.push.heading > 0) ? on : back;
      if (Math.abs(y - scrollY) > 2) slide(y); return;
    }
    const at = (scrollY - top()) / step(); if (Math.abs(at - Math.round(at)) * step() > 1.5) ride(clamp(Math.round(at), 0, count()));
  };
  const wheel = (e) => {
    if (e.ctrlKey || !works.length || root.classList.contains('plain')) return;
    const flat = Math.abs(e.deltaX) > Math.abs(e.deltaY), d = (flat ? e.deltaX : e.deltaY) * (e.deltaMode ? 40 : 1), size = Math.abs(d), t = e.timeStamp;
    if (!d || (flat && form === TALL)) return;
    if (listing && near()) {               // 목록: 안에서 더 스크롤될 데가 있으면 맡기고, 없으면 옆 장면으로
      const inner = e.target.closest?.('.reel-list'), more = inner && (d > 0 ? inner.scrollTop + inner.clientHeight < inner.scrollHeight - 1 : inner.scrollTop > 0);
      if (flat || more) return;
      e.preventDefault(); lean(Math.sign(d), size, false, t - push.time > 140); push.time = t; return;
    }
    if (Site.push.spill) { push.time = t; push.size = size; push.out = false; if (e.cancelable) e.preventDefault(); return; }     // "작업 바로보기"를 누르기 전에 굴린 휠이 도착한 뒤에도 남아 오면 작품을 넘기지 않는다
    if (push.leave && !flat) { if (t - push.time < 140) { push.time = t; return e.preventDefault(); } push.leave = false; }
    if (!flat && !near()) { push.time = t; push.size = size; push.out = true; return; }
    const fresh = t - push.time > 140, notch = size >= 40 && (e.deltaMode || Math.abs(e.wheelDeltaY || e.wheelDeltaX) % 120 === 0), again = t - push.from > 620 && (notch || size > push.size * 1.3 + 8);
    push.time = t; push.size = size;
    if (push.out && !flat && !fresh && !pinned()) { push.out = false; push.from = t; e.preventDefault(); turn(Math.sign(d)); return; }   // 옆 장면에서 미끄러져 들어오면 첫 작품(위로 올 때는 마지막 작품)에서 멈춘다
    push.out = false;
    if (flat || pinned()) { e.preventDefault(); if (!page.classList.contains('riding')) lean(Math.sign(d), size, flat, fresh); return; }
    if (!fresh && !again) return e.preventDefault();
    if (fresh && t - push.from < 260) return e.preventDefault();
    push.from = t;
    if (turn(Math.sign(d))) e.preventDefault();
  };
  const pick = (next) => {
    const only = works.map((w, i) => i).filter((i) => next === 'all' || works[i].kind === next);
    if (next === kind || !only.length) return;
    kind = next; left = -1; after = false;
    filter.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.kind === kind)));
    [...list.children].forEach((item, i) => { item.hidden = !only.includes(i); });
    if (root.classList.contains('plain')) return;      // 3D를 못 그리는 기기는 목록만 거른다
    if (form === TALL) {                   // 세로: 필름이 위로 빠지고, 새 필름이 아래에서 올라온다
      const swap = () => { now = only; measure(); scrollTo({ top: top(), behavior: 'instant' }); follow(); };
      if (calm.matches) return swap();
      pull = { t: 0, swap }; return;
    }
    if (glide) { base = glide.to; glide = null; } pos = base + gone;
    const front = Math.round(pos) + 3;     // 가로: 저만치 앞에 새 필름을 이어 붙이고 거기까지 감는다
    old = Array.from({ length: 12 }, (_, i) => at_(front - 12 + i)); const shift = front - 12;
    pos -= shift; cut = 12; now = only; measure();
    if (scrollY > top()) scrollTo({ top: top(), behavior: 'instant' }); follow(); base = front - 3 - shift - gone; trip = null; goTo(cut + 2 + mod(-2, now.length), 1500);
  };
  let pull = null;

  /* ---------- 움직임 ---------- */
  let turning = false;
  const pace = { part: 1, gap: 16, count: 0, soft: false, at: 0 };   // 느린 기기에서는 필름이 흐르는 동안만 덜 촘촘히 그리고, 멈추면 다시 또렷하게 그린다
  /* 쉬는 사이에 낮밤이 바뀌었으면 화면에 나오기 전에 그 모습으로 다시 그려 둔다. 서서히 바뀌는 것은 보고 있을 때만.
     새 그림을 받는 동안에는 캔버스를 감춰(ready를 떼고) 바뀌기 전 모습이 비치지 않게 한다 */
  const watched = () => turning && root.classList.contains('ready');
  const fits = () => has(isDark() ? 'night' : 'day');
  const fresh = () => { const goal = isDark() ? 1 : 0; if (watched() || night === goal) return; if (!fits()) { root.classList.remove('ready'); return; } night = goal; draw(); };
  const wake = () => { if (turning || !gl) return; fresh(); turning = true; last = performance.now(); requestAnimationFrame(frame); };
  const frame = (time) => {
    turning = visible && !document.hidden;   // 화면에 없을 때는 고리를 멈춘다. 다시 보이면 wake가 돌린다
    if (!turning) return;
    requestAnimationFrame(frame);
    const gap = Math.max(4, time - last), dt = Math.min(gap / 1000, .05); last = time;   // 막 깨어난 첫 장은 거꾸로 셈될 수 있다
    const goal = isDark() ? 1 : 0;
    if (night !== goal && has(goal ? 'night' : 'day')) { night = calm.matches ? goal : clamp(night + Math.sign(goal - night) * dt / .7, 0, 1); dirty = true; }
    if (form === WIDE) {
      const before = pos;
      if (glide) { glide.t = Math.min(glide.t + dt * 1000 / glide.time, 1); base = glide.from + (glide.to - glide.from) * ease(glide.t); if (glide.t === 1) glide = null; }
      else if (!held && !calm.matches && !still && !listing && auto && rested >= 0 && rested < count() && pinned() && !busy()) { rest += dt; if (rest > 3.4) goTo(Math.round(pos) + 1, 1500); }   // 가만히 두면 한 작품씩 흘러가 멈춘다. 마지막 작품에서는 더 가지 않는다
      else rest = 0;
      pos = base + gone + stay(); if (Math.abs(pos - before) > 1e-5) { speed = pos - before; dirty = true; }
    } else if (pull) {
      pull.t += dt / .42;
      if (pull.t < 1) slip = pull.t ** 3 * 5; else { if (pull.swap) { pull.swap(); pull.swap = null; } slip = -5 * (1 - Math.min(pull.t - 1, 1)) ** 3; if (pull.t >= 2) { pull = null; slip = 0; } }
      dirty = true;
    }
    if (works.length) land();
    if (after && !glide && !busy() && there()) { after = false; if (!held && !listing && pinned()) leave(); }
    if (Math.abs(lens.z - lens.to) > .001) { lens.z += (lens.to - lens.z) * Math.min(dt * 7, 1); dirty = true; }
    if (dirty) {
      dirty = false; pace.at = time; pace.count += 1;
      if (pace.count > 1) pace.gap += (gap - pace.gap) * .15;
      if (pace.count > 8 && pace.gap > 26) pace.part = .62;
      pace.soft = pace.part < 1; tell(); draw(pace.part);
    } else {
      pace.count = 0;
      if (pace.soft && time - pace.at > 140) { pace.soft = false; draw(); }
    }
  };
  const follow = () => {                   // 스크롤이 필름을 움직인다
    root.style.setProperty('--leave', clamp((scrollY - end() + innerHeight) / (innerHeight * .22), 0, 1).toFixed(3));   // 아래 책상 속으로 가라앉는 정도
    if (!works.length) return;
    const run = clamp(scrollY - top(), 0, count() * step()), next = run / step(), k = Math.floor(next + 1e-6), f = clamp((next - k - .06) / .88, 0, 1), was = pos;
    gone = k + f * f * (3 - 2 * f); pos = (form === TALL ? 0 : base) + gone + stay(); if (Math.abs(pos - was) > 1e-5) speed = pos - was; rest = 0;
    dirty = true;
  };
  let kept = -1;                           // 가로에서 저절로 흐른 필름의 작품. 세로에서는 스크롤만 필름을 움직이니, 보던 작품의 자리로 스크롤을 옮긴다
  const seat = (y) => {
    const to = kept; kept = -1;
    return to < 0 || form === WIDE || y < top() - 2 || y > top() + count() * step() + 2 ? y : top() + to * step();
  };
  const measure = () => {
    const next = upright() ? TALL : WIDE;
    if (next !== form) { kept = base ? now.indexOf(at_(Math.round(pos))) : -1; form = next; glide = null; hover = -99; lens.to = lens.z = 1; old = now; cut = 0; base = 0; }
    const size = step(); root.style.setProperty('--step', `${size}px`); root.style.setProperty('--run', `${count() * size}px`);
    const p = place(); [['x', p.x], ['y', p.y], ['r', p.r]].forEach(([k, v]) => page.style.setProperty(`--lens-${k}`, `${v.toFixed(1)}px`));
    settleText(); fetchPlates(); follow(); report(); dirty = true;
  };
  /* 3D를 못 그리면 돋보기 대신 짧은 목록을 보인다. 이미 아래 장면에 가 있었으면 10번의 길이가 달라져도 그 장면에 그대로 선다 */
  const asList = (on = true) => {
    const change = () => root.classList.toggle('plain', on);
    if (root.getBoundingClientRect().bottom <= 1) Site.stage.keep(change); else change();
  };
  const fetchPlates = async () => {
    if (!awake) return;                    // 가까이 가기 전에는 그림을 받지 않는다
    const key = form.key;
    try { await Promise.all([need(key, 'uv'), need(key, isDark() ? 'night' : 'day')]); if (night === 0 && isDark() && !has('day')) night = 1; fresh(); dirty = true; } catch { asList(); }
  };

  /* ---------- 손과 마우스 ---------- */
  const spot = (e) => { const b = stage.getBoundingClientRect(), p = place(), x = e.clientX - b.left - p.x, y = e.clientY - b.top - p.y; return { x, y, p, inLens: Math.hypot(x, y) < p.r * .85, onFilm: Math.abs(y) < form.edge * form.r / PER * p.s, k: Math.round(pos + x / step()) }; };
  canvas.addEventListener('pointerdown', (e) => {
    if (form === TALL || e.button) return;
    canvas.setPointerCapture(e.pointerId); after = false; held = { x: e.clientX, from: e.clientX, high: e.clientY, time: e.timeStamp }; if (glide) base = pos - gone; glide = null; speed = 0; held.start = Math.round(pos); hover = -99; lens.to = 1; root.classList.add('held');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (form === TALL) return;
    if (held) { const d = -(e.clientX - held.x) / step(), dt = Math.max(e.timeStamp - held.time, 1) / 1000; base += d; held.push = (held.push || 0) * .6 + clamp(d / dt, -9, 9) * .4; held.x = e.clientX; held.time = e.timeStamp; dirty = true; return; }
    if (e.pointerType === 'touch') return;
    const q = spot(e); still = q.onFilm || q.inLens; lens.to = q.inLens ? 1.5 : 1; const h = !q.inLens && q.onFilm && Math.abs(q.x) > q.p.r ? q.k : -99;
    if (q.inLens) { const m = 25.1 / (q.p.r * .85); lens.x = q.x * m; lens.y = -q.y * m; dirty = true; }
    if (h !== hover) { hover = h; dirty = true; }
  });
  const drop = (e) => {
    if (!held) return;
    const tap = Math.abs(e.clientX - held.from) < 6, q = spot(e), { start, high, push: fling = 0 } = held, at = base + gone; held = null; root.classList.remove('held');
    if (tap && q.onFilm && !q.inLens && Math.abs(e.clientY - high) < 10) return goTo(q.k);   // 위아래로 쓸다가 필름 위에서 뗀 손은 필름을 누른 것이 아니다
    if (tap && Math.abs(at - Math.round(at)) < .02) { base = Math.round(at) - gone; dirty = true; return; }   // 이미 가운데 있으면 다시 굴리지 않는다
    goTo(tap ? Math.round(at) : clamp(Math.round(at + clamp(fling * .22, -.7, .7)), Math.min(start - 1, Math.round(at)), Math.max(start + 1, Math.round(at))), 520);   // 놓으면 가까운 작품이 가운데로
  };
  canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
  canvas.addEventListener('pointerleave', () => { still = document.activeElement === canvas && canvas.matches(':focus-visible'); hover = -99; lens.to = 1; dirty = true; });
  root.addEventListener('wheel', wheel, { passive: false });
  /* 마지막 작품에 멈춰 있나. 이때 누르면 11번으로 간다(js/core/tap.js). 가로에서 필름을 누르는 것은 그 작품을 가운데로 데려오는 일이라 뺀다 */
  Object.defineProperty(Site.reel, 'last', { get: () => artReady && has(isDark() ? 'night' : 'day') && !root.classList.contains('plain') && !held && !glide && !pull && !listing && !busy() && atLast() });
  /* 어느 작품이든 보고 있나. 필름이 저절로 흐르거나 다음 작품으로 가는 중이어도 된다. 이때 누르면 11번으로 간다(js/core/tap.js, 누를 자리는 blank.js) */
  Object.defineProperty(Site.reel, 'ready', { get: () => artReady && has(isDark() ? 'night' : 'day') && !root.classList.contains('plain') && !held && !pull && !listing && left < 0
    && rested >= 0 && performance.now() - since > SETTLE && pinned() });
  Object.defineProperty(Site.reel, 'band', { get: () => form.edge * form.r / PER * place().s });   // 필름의 반너비(px)
  Object.assign(Site.reel, { next: () => turn(1, EARLY), leave, owns: (e) => { if (e.target.closest?.('.reel-ring')) return true; if (form === TALL || e.target !== canvas) return false; const q = spot(e); return q.onFilm && !q.inLens; } });
  /* ring.js와 sheet.js가 쓴다. at: 지금 작품의 차례, reach: 그 차례의 작품으로, show: 작품 번호로 */
  Object.defineProperties(Site.reel, {
    at: { get: () => Math.max(now.indexOf(shown), 0) }, count: { get: () => now.length }, tall: { get: () => form === TALL }, name: { get: () => works[shown]?.name ?? '' },
    caught: { get: () => performance.now() < caught }, busy: { get: () => busy() || Boolean(glide || pull) },
    listing: { get: () => listing, set: (on) => { listing = on; rest = 0; letOff(); stir(); } }
  });
  Object.assign(Site.reel, { place, reach: (i, time) => { after = false; if (glide) { pos = glide.to + gone; base = glide.to; glide = null; } if (form === WIDE) align(); ride(clamp(i, 0, count()), time); }, depart: (way) => depart(way) });
  Site.reel.wheel = wheel;                 // 9번에서 넘어오는 동안은 9번 위의 휠도 같은 규칙을 따른다(pull.js)
  addEventListener('touchstart', (e) => { finger = true; saved = 0; if (trip?.until !== Infinity) trip = null; grab(e); wall = !works.length || root.classList.contains('plain') ? 0 : scrollY < top() - 2 ? 1 : scrollY > end() + 2 ? -1 : 0; }, { passive: true });
  [root, document.getElementById('scene-11')].forEach((el) => el?.addEventListener('touchmove', track, { passive: false }));
  ['touchend', 'touchcancel'].forEach((n) => addEventListener(n, (e) => { finger = e.touches.length > 0; later();
    if (drag?.on) return letGo(e);
    if (!finger && near() && !pinned() && (Site.push.heading > 0 ? scrollY > top() + count() * step() + 60 : scrollY < top() - 60)) settle(); }, { passive: true }));
  const later = () => { clearTimeout(later.timer); later.timer = setTimeout(() => {
    if (!finger && trip && performance.now() < trip.until && Math.abs(scrollY - top() - trip.to * step()) > 2) return later();   // 화면이 잠깐 굳어 아직 떠나지 못했을 때 되돌리지 않는다
    settle();
  }, 170); };
  addEventListener('scroll', () => { bar(); lower(); later(); }, { passive: true }); ['wheel', 'keydown', 'click'].forEach((n) => addEventListener(n, () => { wall = 0; }, { passive: true, capture: true }));
  addEventListener('keydown', (e) => {     // 화살표, 스페이스, 페이지 키도 한 작품씩
    const way = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, ' ': e.shiftKey ? -1 : 1 }[e.key];
    if (!way || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || !works.length || !near() || root.classList.contains('plain')) return;
    if (e.target.closest?.('input,textarea,select,[contenteditable]') || (e.key === ' ' && e.target.closest?.('button,a'))) return;
    if (pinned() && e.repeat && (busy() || performance.now() - stopped < HOLD)) return e.preventDefault();   // 누르고 있어도 작품마다 멈춘다
    if (listing) { if (e.target.closest?.('.reel-list') && list.scrollHeight > list.clientHeight + 2) return; e.preventDefault(); depart(way); return; }
    if (turn(way)) e.preventDefault();
  });
  canvas.addEventListener('keydown', (e) => {
    const way = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!way) return;
    e.preventDefault(); if (form === TALL) turn(way); else goTo(Math.round(glide ? glide.to + gone : pos) + way, 650);
  });
  canvas.addEventListener('focus', () => { still = canvas.matches(':focus-visible'); }); canvas.addEventListener('blur', () => { still = false; });
  document.addEventListener('site:works', ({ detail }) => { if (works.length) pick(detail.kind); });   // 거르기 버튼은 js/features/works.js가 맡는다

  /* 저절로 흐르던 중에 메뉴로 떠났으면 그 걸음은 버린다. 남겨 두면 다시 왔을 때 필름이 마저 흘러 다른 작품에 선다. 화면 밖에서는 스크롤만이 필름의 자리다 */
  const empty = () => { if (form === TALL || !(glide || base || cut)) return; glide = null; base = cut = 0; old = now; hover = -99; rested = -1; follow(); };
  /* 메모리가 모자라면 브라우저가 그래픽을 거두어 갔다가 돌려준다. 돌아오면 처음부터 다시 준비하고, 끝내 안 돌아오면 목록을 보인다 */
  let late = 0;
  const lost = (e) => { e.preventDefault(); artReady = false; root.classList.remove('ready'); clearTimeout(late); late = setTimeout(() => asList(), 4000); };
  const back = async () => {
    const near = awake; clearTimeout(late); awake = false; tex = {}; wait = {}; pictures = noted = null;
    try { await start(); if (near) await prepare(); asList(false); measure(); dirty = true; if (visible) wake(); } catch (error) { console.warn('돋보기 대신 목록으로 보여요:', error.message); asList(); }
  };

  /* ---------- 시작 ---------- */
  /* 목록: 필름을 펼친 인화지(sheet.js가 열고 닫는다). 닫혀 있을 때는 화면 낭독기와 탭 키가 쓴다 */
  const build = () => {
    const word = (name, text, tag = 'span') => Object.assign(document.createElement(tag), { className: name, textContent: text });
    list.replaceChildren(...works.map((w, i) => {
      const li = document.createElement('li'), b = document.createElement('button'), im = new Image(), info = word('card-info', ''), tags = word('card-tags', '');
      b.type = 'button'; im.alt = w.alt; im.loading = 'lazy'; im.width = 1500; im.height = 1000; im.src = w.lens;
      tags.append(...w.chips.map((c) => { const tag = word('ui-tag', c); tag.dataset.kind = TAGS[c]; return tag; }));
      info.append(word('card-kind', w.chips.join(', ')), tags, word('card-name', w.name, 'strong'), word('card-line', w.line)); b.append(im, info);
      b.addEventListener('click', () => { const to = now.indexOf(i); if (to < 0) return; Site.tell('reel-leave'); Site.reel.reach(to); });
      li.append(b); return li;
    }));
  };
  (async () => {
    try {
      works = (await Site.works.ready).map((w) => ({ ...w, lens: `${HOME}lens-${w.id}.webp` })); if (!works.length) throw new Error('작품 자료가 없습니다');
      now = old = works.map((w, i) => i); build();
      form = upright() ? TALL : WIDE; night = isDark() ? 1 : 0;
      new ResizeObserver(measure).observe(stage); Site.stage.size(measure, seat); addEventListener('scroll', follow, { passive: true });   // 창 크기가 바뀌면 길이를 먼저 고치고, 보던 작품의 자리는 js/core/stage.js가 지킨다
      new MutationObserver(() => { fresh(); fetchPlates(); if (artReady) needNotes().then(() => { dirty = true; }); dirty = true; }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      new IntersectionObserver((seen) => { visible = seen.at(-1).isIntersecting; dirty = true; if (visible) wake(); else empty(); }).observe(stage);
      document.addEventListener('visibilitychange', () => { if (visible) wake(); });
      canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', back);
      measure();                           // 길이부터 정해 두어야 아래 장면의 자리가 나중에 밀리지 않는다
      const idle = () => { if (document.querySelector('[data-boot]') || page.classList.contains('opening')) setTimeout(idle, 500); else setTimeout(early, 1500); }; idle();
      /* 준비는 두 번에 나눈다. 셰이더는 8번에 서 있을 때, 그림은 9번에 닿을 때(9번은 누르면 바로 넘어온다). 둘 다 스크롤이 쉬는 틈에 해서 장면이 넘어가는 도중에 화면이 멎지 않게 한다 */
      const SHADER = 900, EARLY = 440;   // 화면 높이의 %
      const come = (before) => new Promise((close) => {
        Site.stage.near(root, close, before);
        document.addEventListener('click', ({ target }) => { if (target.closest?.('a[href="#projects"]')) { rush = true; close(); } });   // 멀리서 곧장 오면 떠날 때 바로 시작한다
      });
      const [far, near] = [come(SHADER), come(EARLY)];
      await far; await Site.lull(urgent);
      if (!await start()) throw new Error('webgl2');
      if (visible) wake();               // 이미 와 있으면 되는 대로 바로 보인다
      await near; await prepare(); rush = false; wake();
      Site.stage.far(root, release, () => prepare().catch(() => asList()), EARLY);
    } catch (error) { console.warn('돋보기 대신 목록으로 보여요:', error.message); asList(); }
  })();
})();
