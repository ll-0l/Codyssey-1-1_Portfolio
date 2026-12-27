/* 역량 이름과 도구는 index.html의 목록([data-skills])에서 읽는다. 더하거나 빼려면 그 목록만 고친다.
   순서는 그림자 모양(shapes.js)의 순서와 같아야 한다 */
(() => {
  'use strict';
  const { still, clamp, ease, band } = Site.nine;

  const SKILLS = [...document.querySelectorAll('[data-skills] > li')].map((item) => ({
  ko: item.querySelector('h3').textContent.trim(),
  tools: [...item.querySelectorAll('li')].map((tool) => tool.textContent.trim())
}));
  /* 역량 글은 그림자의 끝을 따라다니고, 아이콘이 물방울로 녹았다 맺히는 만큼 글자도 같이 녹았다 맺힌다.
     이름은 한 방울로 모였다가 다음 이름으로 풀려 나온다. 흐리게 한 뒤 #goo가 가장자리를 다시 모아 물방울처럼 보인다 */
  const Skills = (() => {
    const UP = 92;   // 화면 아래에서 맨 위로 단추의 윗선까지, 틈 12px과 함께
    let box, say, all, cut, depth = 1, base = 0, said = 0, wide = false, side = 0, W = 0;
    function init(el, live) {
      box = el; say = live; cut = document.getElementById('nine-cut');
      all = SKILLS.map(k => {
        const e = document.createElement('div'), h = document.createElement('h2'), s = document.createElement('span'), p = document.createElement('p');
        s.innerHTML = Site.escapeHtml(k.ko).replace(/[A-Za-z/]+/g, '<b class="en">$&</b>'); h.append(s); p.textContent = k.tools.map(x => x.replace(/ /g, '\u00a0')).join(', ');   // 도구 이름은 줄이 바뀌어도 한 덩어리로
        e.append(h, p); box.append(e); return { e, h, s, p, y: 0, on: null };
      });
    }
    /* 화면 좌우 여백은 5vw(휴대전화 6vw). 가로 화면에서는 모양의 오른쪽, 세로 화면에서는 그림자 글자의 아래가 글 자리다 */
    function place(scene, b, w, H) {
      W = w; base = b.y; wide = scene.w > scene.h; side = W * (W < 768 ? .06 : .05); box.classList.toggle('wide', wide);
      const q = scene.shadow, phone = W < 768, right = b.x + (q.x + q.half + q.r) * b.k + next(), floor = H - (phone ? 14 : H < 700 ? 28 : 40), mid = wide ? b.y + (q.y + band(scene) / 2) * b.k : 0;
      const top = b.y + (wide ? scene.under * b.k + 32 : (q.y + q.r + band(scene)) * b.k + (phone ? 28 : 32)); box.style.setProperty('--w', `${wide ? W - right - side : W - side * 2 - clear()}px`); box.style.setProperty('--clear', `${clear()}px`);
      for (const [i, k] of all.entries()) {
        k.e.classList.remove('two', 'slim');
        const two = phone && k.p.offsetHeight > parseFloat(getComputedStyle(k.p).fontSize) * 2; k.e.classList.toggle('two', two);   // 휴대전화에서 도구가 두 줄이면 조금 조인다
        const sit = () => { const h = k.e.offsetHeight + safe(); k.y = Math.min(Math.max(top - (two ? 9 : 0), mid - h / 2), floor - h); return k.y + k.e.offsetHeight; }, low = sit(), end = right - q.half * b.k * (all.length - 1 - i) / 2 + wideOf(k.p);
        if (wide && end > W - side - clear() && low > H - UP) { k.e.classList.add('slim'); sit(); }   // 맨 위로 단추에 닿는 줄만 더 일찍 접는다
        k.hw = k.h.offsetWidth; k.pw = k.p.offsetWidth; k.fs = parseFloat(getComputedStyle(k.h).fontSize);
      }
    }
    const next = () => W < 1024 ? 40 : 56, safe = () => parseFloat(getComputedStyle(box).paddingBottom) || 0;
    /* 오른쪽 아래의 맨 위로 단추를 비켜 서는 폭. 휴대전화에서는 글을 읽는 동안 단추가 숨는다(css/scenes/09-skills.css) */
    const clear = () => W < 768 ? 0 : 64;
    /* 글자가 실제로 차지하는 너비. 줄이 나뉘면 상자는 글자보다 넓다 */
    const wideOf = el => { const text = document.createRange(); text.selectNodeContents(el); return text.getBoundingClientRect().width; };
    /* 한 줄의 가운데를 그림자의 끝에 맞추되 화면 여백 안에 둔다 */
    const under = (x, w) => clamp(x, side + w / 2, Math.max(side + w / 2, W - side - clear() - w / 2)) - w / 2;
    function follow(e, scene, b) {
      const X = b.x + e.x * b.k, lift = (e.y - scene.shadow.y) * b.k + b.y - base, out = ease(.35, 1, e.grow), lean = clamp((e.x - scene.shadow.x) / scene.shadow.half / 2 + .5, 0, 1);   // 왼쪽 끝에서는 왼쪽 맞춤, 오른쪽 끝에서는 오른쪽 맞춤
      let melting = false, deep = 0;
      all.forEach((k, i) => {
        const near = still.matches ? +(e.n === i + 1 && e.grow > .5) : clamp(1 - Math.abs(e.t - i - 1), 0, 1) * out, on = near > .02;
        if (on !== k.on) { k.on = on; k.e.style.visibility = on ? 'visible' : 'hidden'; } if (!on) return;
        const x = X + scene.shadow.r * b.k + next(), melt = 1 - ease(.44, .97, near); if (melt) melting = true; deep = Math.max(deep, 1 - melt * 5);
        k.e.style.transform = `translate(${wide ? x : 0}px,${k.y + lift}px)`;
        const w = Math.max(k.hw, k.pw), left = wide ? 0 : under(X, w), hx = wide ? 0 : left + (w - k.hw) * lean, px = wide ? 0 : left + (w - k.pw) * lean;
        k.h.style.transform = `translateX(${hx}px)`; k.p.style.transform = `translateX(${px}px)`;
        /* 이름: 아이콘 아래(가로 화면은 아이콘 쪽)로 모여 한 방울이 된다 */
        const drop = k.fs * 1.5 / k.hw; k.s.style.transformOrigin = `${wide ? 0 : clamp(X - hx, 0, k.hw)}px 50%`; k.s.style.transform = melt ? `scale(${1 + (drop - 1) * melt},${1 - .12 * melt})` : '';
        k.h.style.filter = melt ? `blur(${(k.fs * .24 * Math.pow(melt, 1.5)).toFixed(2)}px) url(#nine-goo)` : ''; k.h.style.setProperty('--m', `${(melt * 100).toFixed(1)}%`); k.h.style.opacity = melt ? (1 - .45 * melt) * ease(.3, .54, near) : 1;
        k.p.style.filter = melt ? `blur(${(5 * melt).toFixed(2)}px)` : ''; k.p.style.opacity = 1 - ease(0, .75, melt);
      });
      /* 종이에 파인 깊이(css/features/letters.css). 녹기 시작하면 얕아지고, 맺히면 다시 파인다 */
      if (cut && deep !== depth) { depth = deep; cut.style.setProperty('--cut', deep.toFixed(2)); box.classList.toggle('flat', !deep); }
      const n = e.grow > .86 && e.near < .32 ? e.n : 0; if (n && n !== said) { said = n; say.textContent = `${SKILLS[n - 1].ko}. ${SKILLS[n - 1].tools.join(', ')}`; } box.dataset.n = melting ? 0 : n;
    }
    return { init, place, follow, get safe() { return safe(); }, name: n => SKILLS[n - 1].ko };
  })();

  Object.assign(Site.nine, { Skills });
})();
