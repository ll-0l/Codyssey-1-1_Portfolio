/* 만진 만큼 넘어가는 연속 그림. 3번(저으면 재료가 빨려 들어가고 물건들이 솟아오른다)과 4번(컵이 부품으로 펼쳐진다)이 함께 쓴다.
   그림은 images/joins/<이름>-wide-night.bin처럼 여러 장을 묶은 파일이고, 받기와 풀기는 이음 그림과 같은 도구(js/core/film.js의 strip)를 쓴다.
   0번 장은 장면에 놓인 그림, 마지막 장은 완성된 그림(picture.done)과 같다. 묶음을 받지 못하면 완성된 그림이 서서히 떠오른다 */
(() => {
  'use strict';
  if (!Site.film) return;
  const { strip } = Site.film;
  const KINDS = ['wide-day', 'wide-night', 'tall-day', 'tall-night'];
  const PACE = { slow: 14, chase: 20 };   // 다음 장으로 넘어가는 빠르기(1초에 장 수). 뒤처지면 그만큼 서두른다
  const GLIDE = { slow: 6, chase: 9 };    // glide를 켠 장면에서 손이 넘기는 동안. 손이 띄엄띄엄 움직여도 장이 멈췄다 뛰지 않고 이어서 흐른다
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };

  /* view: 장면의 그림 상자, canvas: 그 위에 얹을 자리, set: 묶음 이름, middle: 여기까지는 손이 넘기고(far), 그 뒤는 마무리가 넘긴다(bloom), glide: 손이 넘기는 동안 흐르듯 따라간다 */
  const make = (view, canvas, { set, middle, glide = false }) => {
    const pen = canvas.getContext('2d');
    let drawn = '';                       // 지금 캔버스에 그려 둔 것
    let at = 0;                           // 지금 보이는 장. 넘어가는 짧은 동안에만 두 장이 섞이고, 멈추면 늘 한 장이라 물건이 겹쳐 보이지 않는다
    const name = () => {
      const art = getComputedStyle(view).getPropertyValue('--art').trim() === 'tall' ? 'tall' : 'wide';
      return `${set}-${art}-${Site.theme.dark ? 'night' : 'day'}`;
    };
    const pack = () => { const one = strip.get(name()); return one?.frames ? one : null; };
    const thrifty = () => Boolean(navigator.connection?.saveData);
    const done = () => [...view.querySelectorAll('.done')].find((one) => one.matches(Site.theme.dark ? '.night' : '.day'))?.querySelector('img');
    const finish = (on) => {
      const value = on.toFixed(3);
      view.querySelectorAll('.done').forEach((one) => { if (one.style.opacity !== value) one.style.opacity = value; });
    };

    /* 만진 만큼의 그림을 놓는다. 돌려주는 값은 물결 같은 것을 얹을 밑그림. null이면 장면에 놓인 그림이고, false면 두 그림이 섞이는 중이라 얹지 않는다 */
    const show = (far, bloom, dt) => {
      const reel = pack();
      const ready = done()?.complete && done().naturalWidth > 0;
      if (far <= 0 || (!middle && bloom <= 0)) { at = 0; canvas.hidden = true; finish(0); return null; }
      if (!reel) { canvas.hidden = true; finish(ease(bloom)); return bloom >= 1 && ready ? done() : false; }
      const last = reel.frames.length - 1;
      const goal = bloom > 0 ? middle + bloom * (last - middle) : Math.round(far * middle);
      const pace = glide && bloom <= 0 ? GLIDE : PACE;
      const step = Math.max(pace.slow, Math.abs(goal - at) * pace.chase) * dt;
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
      get at() { return at; },            // 지금 보이는 장
      load: () => (thrifty() ? null : strip.load(name())),
      /* 만질 준비가 되었나. 받지 못했거나 데이터를 아끼는 기기에서는 연속 그림 없이 시작한다 */
      ready: () => thrifty() || Boolean(pack() || strip.get(name())?.failed),
      /* 지금 쓸 묶음의 첫머리만 풀어 두고 나머지는 내려놓는다. use가 false면(멀어졌으면) 모두 내려놓는다 */
      keep: (use, far = 0) => strip.keep(set, KINDS, use ? name() : '', far >= 1)
    };
  };
  Site.unfold = { make };
})();
