/* 5번: 지하철이 달리는 동안 창틀 그늘이 구름 위를 지나간다(12/25에 확정한 영상의 움직임). 때는 소리와 같다:
   들어와서 손잡이가 흔들릴 때(go('ride'))와 손잡이가 내려갈 때(go('pull')). 레일 이음새를 덜컹 넘을 때마다 창틀 하나가 손잡이 앞을 지난다.
   다 비춘 벽(open)을 창 모양(pass)으로만 남기고 그 뒤에 그늘진 벽(dark)을 깐다. 다 지나가면 원래 그림 위에서 스르르 걷힌다.
   그림과 값은 images/05-strap/의 {화면}-pass, {화면}-{낮밤}-open, -dark, -strap-dark와 layers.json의 train */
(() => {
  'use strict';
  const HOME = new URL('../../../images/05-strap/', document.currentScript.src);
  const fetchInk = (name) => Site.picture(new URL(`${name}.webp`, HOME).href, {});
  const JOINT = 0.75;                     // 덜컹이는 사이(초). 손잡이 흔들림의 반 박자(motion.js)
  /* count: 지나가는 창틀 수, speed: 1초에 지나는 창틀 수, start와 stop: 빨라지고 느려지는 정도 */
  const RUN = {
    ride: { count: 3, speed: 1 / JOINT, start: 2.96, stop: 1.5 },
    pull: { count: 1, speed: 2.6, start: 14, stop: 4 }
  };
  const WIDE = 1600;                      // 움직이는 동안은 이보다 촘촘히 그리지 않는다
  /* 모아 둔 장면은 멈추거나 떠날 때는 촘촘하고 달릴 때는 성기다. u(0~1)번째 장이 창틀 사이의 어디인지 */
  const placeOf = (u) => u - 0.8 * Math.sin(u * Math.PI * 2) / (Math.PI * 2);

  const create = (form, { box, size, train }) => {
    const page = document.documentElement;
    const canvas = Object.assign(document.createElement('canvas'), { className: 'strap-train' });
    box.querySelector('.strap-shade').before(canvas);
    const pen = canvas.getContext('2d');
    const spots = Array.from({ length: train.count + 1 }, (_, i) => placeOf(i / train.count));
    const dims = ['day', 'night'].map((time) => {
      const image = Object.assign(new Image(), { className: `${time} strap-dim`, alt: '그늘에 든 주황 손잡이', draggable: false });
      image.setAttribute('aria-hidden', 'true');
      box.querySelector('.strap-grip').before(image);
      return [time, image];
    });
    let ink = {};                         // 지금 쓰는 그림(open, dark, pass)
    let time = '';                        // 받았거나 받고 있는 낮밤
    let order = 0;                        // 몇 번째로 받는 중인지. 늦게 온 것은 버린다
    let run = null;
    let left = 0;                         // 멈출 때까지 지나갈 창틀 수
    let pace = 0;
    let gone = false;

    const drop = () => { Object.values(ink).forEach((one) => one.close()); ink = {}; };
    /* 지금 낮밤의 그림만 받아 둔다. 낮밤이 바뀌면 지나가던 것은 걷고, 다 오기 전에는 지나가지 않는다 */
    const load = async () => {
      const want = page.dataset.theme === 'dark' ? 'night' : 'day';
      if (gone || time === want) return;
      time = want;
      stop();
      drop();
      const mine = order += 1;
      const dim = dims.find(([name]) => name === want)[1];
      if (!dim.src) dim.src = new URL(`${form}-${want}-strap-dark.webp`, HOME).href;
      try {
        const [open, dark, pass] = await Promise.all([`${form}-${want}-open`, `${form}-${want}-dark`, `${form}-pass`].map(fetchInk));
        if (gone || mine !== order) [open, dark, pass].forEach((one) => one.close());
        else ink = { open, dark, pass };
      } catch (error) { if (mine === order) time = ''; console.error(error); }
    };

    /* 이웃한 두 장을 작은 종이에서 먼저 섞는다. 큰 그림을 그리는 횟수를 줄인다 */
    const [wide, tall] = train.cell;
    const small = Object.assign(document.createElement('canvas'), { width: wide, height: tall });
    const mix = small.getContext('2d');
    const cell = (index, strength) => {
      const at = index % train.count;     // 창틀이 한 칸 지나가면 처음과 같은 모습이다
      mix.globalAlpha = strength;
      mix.drawImage(ink.pass, at % train.cols * wide, Math.floor(at / train.cols) * tall, wide, tall, 0, 0, wide, tall);
    };
    const draw = () => {
      const W = Math.round(Math.min(WIDE, size[0], box.clientWidth * Math.min(2, devicePixelRatio)));
      const H = Math.round(W * size[1] / size[0]);
      if (!W || !ink.pass) return;
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      const place = left % 1;
      const low = Math.max(0, spots.findIndex((spot) => spot > place) - 1);
      const part = (place - spots[low]) / (spots[low + 1] - spots[low]);
      mix.globalCompositeOperation = 'copy';
      cell(low, 1 - part);
      mix.globalCompositeOperation = 'lighter';
      cell(low + 1, part);
      [['copy', small], ['source-in', ink.open], ['destination-over', ink.dark]].forEach(([how, image]) => {
        pen.globalCompositeOperation = how;
        pen.drawImage(image, 0, 0, W, H);
      });
      const light = train.glow[low] * (1 - part) + train.glow[(low + 1) % train.count] * part;
      dims.forEach(([, image]) => { image.style.opacity = (1 - light).toFixed(3); });
    };
    const stop = () => {
      if (!run) return;
      run = null;
      left = pace = 0;
      canvas.classList.remove('on');
      dims.forEach(([, image]) => { image.style.opacity = 0; });
    };
    return {
      load, stop,
      /* late: 이미 지난 시간(초). 그만큼 덜컹인 창틀은 빼고 달린다 */
      go(kind, late = 0) {
        if (!ink.pass) return false;
        const more = Math.max(1, RUN[kind].count - Math.round(late / JOINT));
        left = run ? left % 1 + (left % 1 > 0.4 ? 0 : 1) : more;     // 달리던 중이면 이어서 달린다
        run = RUN[kind];
        draw();
        canvas.classList.add('on');
        return true;
      },
      tick(gap) {
        if (!run) return;
        const brake = Math.sqrt(2 * run.stop * left);
        pace = Math.max(0.03, Math.min(run.speed, pace + run.start * gap, brake));
        left -= pace * gap;
        if (left <= 0.0005) stop();
        else draw();
      },
      free() { gone = true; stop(); drop(); canvas.width = canvas.height = 1; }
    };
  };

  Site.strap = { ...Site.strap, train: create };
})();
