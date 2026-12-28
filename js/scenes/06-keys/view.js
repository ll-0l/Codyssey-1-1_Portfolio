/* 3D로 그린 그림 위에 아이맥 화면, 휴대폰 화면, 키캡 자리를 맞춰 얹는다. 값은 그림 안에서 0~1.
   phone, code: 화면 네 귀(왼위, 오위, 오아래, 왼아래)  eye: 휴대폰에서 본 카메라 쪽(오른, 위, 앞)
   ring: ㅇ 키캡에 새겨진 ㅇ의 중심과 안쪽 반지름
   press, hover: 눌린 그림과 마우스를 올린 그림에서 키마다 보이는 띠(그림의 픽셀. 휴대폰은 세로, 컴퓨터는 가로) */
(() => {
  'use strict';
  Site.six = {};
  const six = Site.six;   // 뒤에 부르는 파일의 것은 쓸 때 찾는다

  const VIEWS = {
    p: { w: 1350, h: 1800, ratio: 2.1835, phone: [[0.46242526, 0.4865413], [0.7579598000000001, 0.4865413], [0.7579598000000001, 0.97037906], [0.46242526, 0.97037906]], code: [[0.24881340000000002, 0.29340598], [0.7511866, 0.29340598], [0.7511866, 0.50528324], [0.24881340000000002, 0.50528324]], keys: [[0.27869, 0.61347, 0.41456, 0.73173], [0.27711, 0.71765, 0.41396, 0.83626], [0.27551, 0.82331, 0.41336, 0.94228]], ring: [[0.34401, 0.8717], 0.0206], eye: [-0.2717, 0.326, 0.9055], tray: [0.27149, 0.60133, 0.41849, 0.94622],
      press: { size: 776, full: 807, at: [0, 15, 31], band: [[0, 294], [287, 531], [523, 776]], join: [0, 289, 527] }, hover: { size: 776, full: 776, at: [0, 0, 0], band: [[0, 287], [287, 525], [525, 776]], join: [0, 287, 525] } },
    d: { w: 1760, h: 1000, ratio: 2.1835, phone: [[0.6118764, 0.37055222], [0.7612913, 0.37055222], [0.7612913, 0.9447629], [0.6118764, 0.9447629]], code: [[0.23513768000000002, 0.37478454], [0.5526394800000001, 0.37478454], [0.5526394800000001, 0.6891121], [0.23513768000000002, 0.6891121]], keys: [[0.31232, 0.84101, 0.36429, 0.94756], [0.36803, 0.84101, 0.41922, 0.94756], [0.42374, 0.84101, 0.47416, 0.94756]], ring: [[0.4487, 0.87684], 0.0077], eye: [-0.2717, 0.326, 0.9055], tray: [0.30818, 0.8288, 0.47818, 0.9512],
      press: { size: 374, full: 412, at: [0, 21, 38], band: [[0, 137], [124, 254], [245, 374]], join: [0, 129, 250] }, hover: { size: 374, full: 374, at: [0, 0, 0], band: [[0, 127], [127, 250], [250, 374]], join: [0, 127, 250] } }
  };
  const LETTERS = ['ㅁ', 'ㅅ', 'ㅇ'];
  const calm = Site.calm;
  const SWELL = 1.016;   // 그림판이 커져 있는 배율. 커서를 따라 움직여도 가장자리가 드러나지 않게 한다
  const View = (() => {
    const $ = id => document.getElementById(`six-${id}`);
    const AIR = { x: 0, y: 0, w: 1, h: 1 };   /* 글자가 떨어지는 공중. 넘친 글자가 잘리지 않게 창 전체를 덮는다 */
    let opened = false, key, view, unit, M, dark = false, on1 = false;   /* 밤 그림은 앞에 n이 붙는다 */
    const pic = n => `images/06-keys/${dark ? 'n' : ''}${key}${n}.webp`;
    function put(el, r) { el.style.left = `${r[0] * 100}%`; el.style.top = `${r[1] * 100}%`; el.style.width = `${(r[2] - r[0]) * 100}%`; el.style.height = `${(r[3] - r[1]) * 100}%`; }
    /* w x h 네모를 네 점 위에 원근까지 맞춰 눕히는 행렬 */
    function plane(w, h, Q) {
      const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = Q, dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3;
      const D = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / D, k = (dx1 * sy - sx * dy1) / D;
      return [(x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w, (x3 - x0 + k * x3) / h, (y3 - y0 + k * y3) / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1];
    }
    const css = m => `matrix3d(${m.map(v => v.toFixed(8)).join(',')})`;
    const lay = (el, w, h, m, x = 0, y = 0) => Object.assign(el.style, { width: `${w}px`, height: `${h}px`, transform: `${css(m)} translate(${x}px,${y}px)` });
    /* 화면의 한 점이 휴대폰 평면의 어디인지(가로 100 기준) */
    function toPhone(cx, cy) {
      const r = $('plate').getBoundingClientRect(), z = r.width / $('plate').offsetWidth; return flat((cx - r.left) / z, (cy - r.top) / z);
    }
    function flat(X, Y) {
      const a = M[0] - M[3] * X, b = M[4] - M[7] * X, c = X - M[12], d = M[1] - M[3] * Y, e = M[5] - M[7] * Y, f = Y - M[13], D = a * e - b * d;
      return [(c * e - b * f) / D / unit, (a * f - c * d) / D / unit];
    }
    /* 눌린 키캡과 마우스를 올린 키캡: 키캡 둘레(tray)에 겹쳐 놓고 그 키의 띠(band)만 보인다. 띠의 끝은 키 사이의 어두운 틈이다.
       눌린 그림은 키를 하나씩만 누른 세 장을 이어 붙인 것이라, 띠마다 그림 속 자리가 at만큼 밀려 있다.
       바로 앞의 키도 함께 눌려 있으면 앞 키의 끝을 덮지 않게 join부터 보인다(css의 --cut, --join) */
    const cut = (n, v) => LETTERS.map((letter, i) => {
      const im = new Image(), box = [...v.tray], { size, full, at, band, join } = n === '1' ? v.press : v.hover, axis = key === 'p' ? 1 : 0, step = (box[axis + 2] - box[axis]) / size;
      const inset = from => { const a = (from + at[i]) / full * 100, b = 100 - (band[i][1] + at[i]) / full * 100; return axis ? `inset(${a}% 0 ${b}%)` : `inset(0 ${b}% 0 ${a}%)`; };
      box[axis] -= at[i] * step; box[axis + 2] = box[axis] + full * step;
      im.alt = `${letter} 키캡`; im.fetchPriority = 'low'; im.src = pic(n); put(im, box);
      im.style.setProperty('--cut', inset(band[i][0])); im.style.setProperty('--join', inset(join[i])); return im;
    });
    function layout() {
      const st = $('stage'), W = st.clientWidth, H = st.clientHeight, k = W / H < 4 / 3 ? 'p' : 'd', v = view = VIEWS[k];
      /* 그림은 높이에 맞추고, 남는 옆은 가장자리 색을 이어 채운다 */
      const s = H / v.h, pw = v.w * s, ph = v.h * s;
      const gap = W - pw, wide = gap > -40, left = wide ? gap + 20 : gap / 2, side = wide ? Math.max(0, Math.ceil(left) + 30) : 0;   /* 아주 넓은 화면은 해와 달이 오른쪽 끝에 걸리도록 오른쪽에 맞춘다 */
      Object.assign($('plate').style, { width: `${pw}px`, height: `${ph}px`, left: `${left}px`, top: `${(H - ph) / 2}px` });
      v.film = 256 * s; $('plate').style.setProperty('--film', `${v.film}px`);   /* 화면 속에도 하늘과 같은 크기의 필름 알갱이를 얹는다 */
      /* 남는 왼쪽은 그림의 왼쪽 끝 구름을 거울처럼 이어 붙인다 */
      Object.assign($('side0').style, { display: side ? 'block' : 'none', left: `${-side}px`, width: `${side + 1}px`, background: `url(images/06-keys/${dark ? 'n' : ''}${k}l.webp) right / auto 100% repeat-x` });
      if (k + dark !== st.dataset.set) {
        key = k; st.dataset.view = k; st.dataset.set = k + dark; 
        $('up').fetchPriority = 'high'; $('up').src = pic('0'); 
        for (const n of ['webkitMaskImage', 'maskImage']) $('lap').style[n] = `url(images/06-keys/${k}m.png)`;
        /* 첫 그림이 뜬 다음에 나머지를 받는다 */
        const set = st.dataset.set; $('up').decode().catch(() => 0).then(() => { if (set !== st.dataset.set) return; opened = true; $('downs').replaceChildren(...cut('1', v)); $('hovers').replaceChildren(...(matchMedia('(hover: hover)').matches ? cut('h', v) : [])); $('lit').src = pic('s0'); solved(on1); });
      }
      const px = Q => Q.map(q => [q[0] * pw, q[1] * ph]), len = Q => Math.hypot(Q[1][0] - Q[0][0], Q[1][1] - Q[0][1]);
      const A = px(v.phone), B = px(v.code), a = Math.round(len(A)), b = Math.round(len(B)), h = Math.round(a * v.ratio), bh = Math.round(b * .5625);
      const x0 = Math.floor(Math.min(...B.map(q => q[0]))) - 2, y0 = Math.floor(Math.min(...B.map(q => q[1]))) - 2;
      unit = a / 100; M = plane(a, h, A); lay($('phone'), a, h, M); lay($('skin'), a, h, M); lay($('mac'), b, bh, plane(b, bh, B.map(q => [q[0] - x0, q[1] - y0])));
      /* 물건에 가려지는 부분을 오리는 일은 아이맥 화면 둘레에서만 한다 */
      Object.assign($('lap').style, { left: `${x0}px`, top: `${y0}px`, width: `${Math.ceil(Math.max(...B.map(q => q[0]))) + 2 - x0}px`, height: `${Math.ceil(Math.max(...B.map(q => q[1]))) + 2 - y0}px` });
      for (const n of ['webkitMask', 'mask']) { $('lap').style[`${n}Size`] = `${pw}px ${ph}px`; $('lap').style[`${n}Position`] = `${-x0}px ${-y0}px`; }
      const C = [[0, 0], [W, 0], [W, H], [0, H]].map(q => flat(q[0] - left, q[1] - (H - ph) / 2)), xs = C.map(q => q[0]), ys = C.map(q => q[1]);
      AIR.x = Math.min(...xs) - 4; AIR.y = Math.min(...ys) - 4; AIR.w = Math.max(...xs) + 4 - AIR.x; AIR.h = Math.max(...ys) + 4 - AIR.y;
      lay($('air'), AIR.w * unit, AIR.h * unit, M, AIR.x * unit, AIR.y * unit);
      lay($('flip'), 74 * unit, 34 * unit, M, 13 * unit, (six.TOGGLE.y - 17) * unit);
      /* 편집기 글자가 작아질 크기면 파일 목록을 접고 코드를 키운다 */
      const slim = k === 'p' || b < 500; st.classList.toggle('slim', slim); $('mac').style.fontSize = `${b * (k === 'p' ? .0436 : slim ? .041 : .0283)}px`;
      /* 화소 한 칸은 기기 픽셀에 딱 맞춰야 물결무늬가 생기지 않는다 */
      const q = devicePixelRatio || 1; $('mac').style.setProperty('--cell', `${Math.max(3, Math.round(b / 190 * q)) / q}px`);
      return v;
    }
    /* 스위치를 끄면 화면에서 번지던 빛도 꺼진다 */
    let lampOn = true; const lamp = on => { lampOn = on; $('lit').classList.toggle('on', on && on1); };
    /* 정답을 맞힌 뒤에는 ㅇ 키캡에 불이 들어오고 화면 빛이 책상에 번진다 */
    function solved(on) { on1 = on; if (!opened) return; const n = on ? 's' : ''; lamp(lampOn); $('gloss').src = pic('g' + n); for (const [id, q] of [['downs', '1'], ['hovers', 'h']]) [...$(id).children].forEach(im => { im.src = pic(n + q); }); }
    const turn = (id, i, on) => { const im = $(id).children[i]; if (im) im.classList.toggle('on', on); };
    /* 낮과 밤을 바꾼다. 새 그림을 다 받은 뒤에 한 번에 갈아 끼운다 */
    async function night(v) {
      const was = dark; dark = v;
      if (key && was !== v) { const a = ['0', 's0', on1 ? 'gs' : 'g'].map(pic); dark = was; await Promise.all(a.map(u => { const im = new Image(); im.src = u; return im.decode().catch(() => 0); })); dark = v; }
    }
    /* ㅇ이 화면 어디에 있나(앞뒤 장면과 잇는 자리). 'knob'은 휴대폰 스위치에 앉은 ㅇ의 안쪽 구멍, 아니면 ㅇ 키캡 */
  function ring(which) {
    const p = $('plate'), knob = { d: [[.7189, .882], .0081], p: [[.6735, .9167], .0161] }[key], [c, r] = which === 'knob' ? knob : view.ring, wide = p.offsetWidth;
    const grown = calm.matches ? 1 : SWELL, out = at => .5 + (at - .5) * grown;   /* 그림판이 가운데에서 커진 만큼 ㅇ도 바깥에 있다 */
    return { x: p.offsetLeft + out(c[0]) * wide, y: p.offsetTop + out(c[1]) * p.offsetHeight, rx: r * wide * grown, ry: r * wide * grown, tilt: 0 };
  }
  /* 이음 그림(js/core/film.js)이 놓일 자리. 높이와 가운데가 물건 그림과 같고, 남는 옆은 film.js가 채운다. kind는 그림 모양(shape)이고, 지금 놓인 물건 그림과 맞지 않으면 null */
  const RATIO = { tall: 780 / 1688, sq: 4 / 3, wide: 1.6 };
  /* 휴대폰보다 넓은 세로 화면(태블릿, 정사각형에 가까운 창)은 물건 배치는 세로 그대로이고 옆이 넓은 묶음(sq)을 쓴다 */
  function shape() {
    const { clientWidth: W, clientHeight: h } = $('stage');
    return W / h >= 4 / 3 ? 'wide' : W > h * RATIO.tall * 1.3 ? 'sq' : 'tall';
  }
  function film(kind) {
    const h = $('stage').clientHeight, p = $('plate'), w = h * RATIO[kind];
    return (kind === 'wide') === (key === 'p') ? null : { x: p.offsetLeft + (p.offsetWidth - w) / 2, y: p.offsetTop, w, h };
  }
  return { AIR, SWELL, night, ring, film, shape, dark: () => dark, layout, solved, lamp, put, toPhone, press: (i, on) => turn('downs', i, on), hover: (i, on) => turn('hovers', i, on), get: () => view, name: () => key };
  })();

  Object.assign(Site.six, { VIEWS, LETTERS, calm, View });
})();
