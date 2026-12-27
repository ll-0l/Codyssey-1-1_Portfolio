/* 3번 커피가 완성되는 연속 그림. 저은 만큼(0~1) 재료가 떠올라 컵으로 빨려 들어간다.
   그림은 images/joins/stir-wide-night.bin처럼 49장을 묶은 파일이고, 받기와 풀기는 이음 그림과 같은 도구(js/core/film.js의 strip)를 쓴다.
   0은 장면에 놓인 그림, 1은 완성된 그림(picture.done)과 똑같다. 묶음을 받지 못하면 완성된 그림이 서서히 떠오른다 */
(() => {
  'use strict';
  if (!Site.three || !Site.film) return;
  const { strip } = Site.film;
  const KINDS = ['wide-day', 'wide-night', 'tall-day', 'tall-night'];
  const PACE = { slow: 14, chase: 20 };   // 다음 장으로 넘어가는 빠르기(1초에 장 수). 뒤처지면 그만큼 서두른다
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };

  /* view: 장면의 그림 상자, canvas: 그 위에 얹을 자리 */
  const make = (view, canvas) => {
    const pen = canvas.getContext('2d');
    let drawn = '';                       // 지금 캔버스에 그려 둔 것
    let at = 0;                           // 지금 보이는 장. 넘어가는 짧은 동안에만 두 장이 섞이고, 멈추면 늘 한 장이라 물건이 겹쳐 보이지 않는다
    const name = () => {
      const art = getComputedStyle(view).getPropertyValue('--art').trim() === 'tall' ? 'tall' : 'wide';
      return `stir-${art}-${Site.theme.dark ? 'night' : 'day'}`;
    };
    const pack = () => { const one = strip.get(name()); return one?.frames ? one : null; };
    const thrifty = () => Boolean(navigator.connection?.saveData);
    const done = () => [...view.querySelectorAll('.done')].find((one) => one.matches(Site.theme.dark ? '.night' : '.day'))?.querySelector('img');
    const finish = (on) => {
      const value = on.toFixed(3);
      view.querySelectorAll('.done').forEach((one) => { if (one.style.opacity !== value) one.style.opacity = value; });
    };

    /* 저은 만큼의 그림을 놓는다. 돌려주는 값은 물결을 얹을 밑그림. null이면 장면에 놓인 그림이고, false면 두 그림이 섞이는 중이라 물결을 얹지 않는다 */
    const show = (far, dt) => {
      const reel = pack();
      const ready = done()?.complete && done().naturalWidth > 0;
      if (far <= 0) { at = 0; canvas.hidden = true; finish(0); return null; }
      if (!reel) { canvas.hidden = true; finish(ease(far)); return far >= 1 && ready ? done() : false; }
      const last = reel.frames.length - 1;
      const goal = Math.round(far * last);
      const step = Math.max(PACE.slow, Math.abs(goal - at) * PACE.chase) * dt;
      at = Math.abs(goal - at) <= step ? goal : at + Math.sign(goal - at) * step;
      const here = Math.floor(at);
      strip.open(reel, here);
      if (at === last && ready) { canvas.hidden = true; finish(1); return done(); }
      finish(0);
      const picture = strip.nearest(reel, here);
      if (!picture) return canvas.hidden ? null : canvas;   // 아직 푸는 중이면 앞서 그린 것을 그대로 둔다
      const next = picture === reel.frames[here].picture ? reel.frames[here + 1]?.picture : null;
      const over = next ? ease(at - here) : 0;
      const what = `${reel.name} ${reel.frames.findIndex((one) => one.picture === picture)} ${over.toFixed(2)}`;
      if (what !== drawn) {
        if (canvas.width !== picture.width || canvas.height !== picture.height) Object.assign(canvas, { width: picture.width, height: picture.height });
        pen.globalAlpha = 1;
        pen.drawImage(picture, 0, 0);
        if (over > 0) { pen.globalAlpha = over; pen.drawImage(next, 0, 0); }
        drawn = what;
      }
      canvas.hidden = false;
      return canvas;
    };
    return {
      show,
      load: () => (thrifty() ? null : strip.load(name())),
      /* 저을 준비가 되었나. 받지 못했거나 데이터를 아끼는 기기에서는 연속 그림 없이 시작한다 */
      ready: () => thrifty() || Boolean(pack() || strip.get(name())?.failed),
      /* 지금 쓸 묶음의 첫머리만 풀어 두고 나머지는 내려놓는다. use가 false면(멀어졌으면) 모두 내려놓는다 */
      keep: (use, far = 0) => strip.keep('stir', KINDS, use ? name() : '', far >= 1)
    };
  };
  Site.three.stir = { make };
})();
