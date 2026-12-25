/* 5번의 겹 그림: 햇빛 받은 벽 위에 그늘을 그림자 모양만큼만 얹고, 그 위에 주황 손잡이를 단다.
   그림과 자리는 images/05-strap/layers.json이 정한다. 같은 이름의 파일로 바꾸면 코드는 그대로다 */
(() => {
  'use strict';
  const HOME = new URL('../../../images/05-strap/', document.currentScript.src);
  const url = (name) => new URL(name, HOME).href;
  const picture = async (name) => {
    const image = new Image();
    image.src = url(`${name}.webp`);
    await image.decode();
    return image;
  };
  let plan = null;                 // layers.json은 한 번만 읽는다
  const readPlan = () => {
    plan ??= fetch(url('layers.json')).then((answer) => {
      if (!answer.ok) throw new Error(`손잡이 자리 값 ${answer.status}`);
      return answer.json();
    });
    return plan;
  };

  /* 그림 하나를 view 안의 % 자리에 놓는다 */
  const seat = (node, [x, y, w, h], [W, H]) => {
    node.style.left = `${x / W * 100}%`;
    node.style.top = `${y / H * 100}%`;
    node.style.width = `${w / W * 100}%`;
    node.style.height = `${h / H * 100}%`;
    return node;
  };
  const make = (tag, className) => Object.assign(document.createElement(tag), { className });

  /* form: desktop 또는 phone */
  const build = async (form) => {
    const data = (await readPlan())[form];
    if (!data) return null;
    const get = async (names, how) => Object.fromEntries(await Promise.all(names.map(async (name) => [name, await how(`${form}-${name}`)])));
    const [art, ink] = await Promise.all([
      get(['day-sun', 'night-sun', 'day-strap', 'night-strap'], picture),
      /* 캔버스에 그리는 그림은 다른 일꾼이 미리 풀어 둔다. 그냥 두면 처음 그릴 때 스크롤을 멈추고 푼다 */
      get(['day-shade', 'night-shade', 'shadow', 'grab', 'wait'], (name) => Site.picture(url(`${name}.webp`), {}))
    ]);
    const { size, strap, ring } = data;

    const box = make('div', 'strap-live');
    const canvas = make('canvas', 'strap-shade');
    const hang = seat(make('div', 'strap-hang'), strap.box, size);
    const grip = make('button', 'strap-grip');
    ['day', 'night'].forEach((time) => {
      art[`${time}-sun`].className = time;
      art[`${time}-strap`].className = time;
      [[art[`${time}-sun`], '구름을 비추는 빛'], [art[`${time}-strap`], '주황 손잡이']].forEach(([image, alt]) => { image.alt = alt; image.setAttribute('aria-hidden', 'true'); image.draggable = false; });
      box.append(art[`${time}-sun`]);
      hang.append(art[`${time}-strap`]);
    });
    grip.type = 'button';
    grip.setAttribute('aria-label', '주황 손잡이');
    grip.setAttribute('aria-pressed', 'false');
    const [rx, ry, , outer] = ring;
    seat(grip, [rx - outer - strap.box[0], ry - outer - strap.box[1], outer * 2, outer * 2], strap.box.slice(2));
    hang.append(grip);
    box.append(canvas, hang);

    /* 그늘이 바뀌는 자리만 캔버스로 덮는다. 손잡이가 기울면 그림자도 옆으로 가니 그만큼 넉넉히 */
    const edge = 60;
    const sway = 180;
    const areas = [data.shadow.box, data.grab.box, data.wait.box];
    const left = Math.max(0, Math.min(...areas.map(([x]) => x)) - sway);
    const top = Math.max(0, Math.min(...areas.map(([, y]) => y)) - edge);
    const area = [left, top, Math.min(size[0], Math.max(...areas.map(([x, , w]) => x + w)) + sway) - left, Math.min(size[1], Math.max(...areas.map(([, y, , h]) => y + h)) + edge) - top];
    seat(canvas, area, size);
    const pen = canvas.getContext('2d');
    let drawn = '';

    const cell = (sheet, image, index, strength) => {
      const [w, h] = sheet.cell;
      const at = Math.max(0, Math.min(sheet.count - 1, index));
      pen.globalAlpha = strength;
      pen.drawImage(image, at % sheet.cols * w, Math.floor(at / sheet.cols) * h, w, h, ...sheet.box);
    };
    /* 손잡이가 흔들리면 벽의 그림자도 끈이 달린 데를 축으로 함께 기울고, 벽에서 멀어진 만큼 비껴 간다 */
    const axis = [data.shadow.box[0] + data.shadow.box[2] * 0.28, strap.box[1]];
    const lean = (roll, tilt) => new DOMMatrix().translate(axis[0] - tilt * 3.2, axis[1] + tilt * 1.4).rotate(roll).translate(-axis[0], -axis[1]);
    /* 기우는 것은 고리와 끈의 그림자뿐이다. 오른쪽 벽과 창틀의 그늘은 제자리에 남긴다 */
    const [bx, by, bw, bh] = data.shadow.box;
    const loose = new Path2D();
    const sill = by + bh * 0.09;
    loose.moveTo(bx - 9, by - 9);
    [[bx + bw * data.shadow.strap, by - 9], [bx + bw * data.shadow.strap, sill], [bx + bw * data.shadow.ring, sill], [bx + bw * data.shadow.ring, by + bh + 9], [bx - 9, by + bh + 9]].forEach((at) => loose.lineTo(...at));
    loose.closePath();
    const fixed = new Path2D(loose);
    fixed.rect(bx - 20, by - 20, bw + 40, bh + 40);
    const ringShadow = (at) => {
      const low = Math.floor(at);
      const part = at - low;
      cell(data.shadow, ink.shadow, low, 1 - part);
      if (part > 0.01) cell(data.shadow, ink.shadow, low + 1, part);
    };
    /* 손이 쥐는 자리. 그림 속 손은 고리가 곧게 내려올 때의 자리에 있어서, 고리가 기울거나 덜 내려왔으면 팔꿈치 아래를 축으로 그쪽까지 뻗는다 */
    const OPEN = 14;                       // 이 칸까지는 편 손
    const FIST = 19;                       // 이 칸부터는 쥔 손
    const [gx, gy] = data.grab.grip;
    const root = data.grab.box[1] + data.grab.box[3];
    const stretch = (index, at, swing, shut, reach) => {
      const last = data.grab.count - 1;
      const point = new DOMPoint(gx, gy - (1 - at / last) * strap.drop);
      const moved = point.matrixTransform(swing);
      const dx = (moved.x - point.x) * reach;
      const dy = (moved.y - point.y) * reach + (at - index) / last * strap.drop * shut;
      const arm = root - gy;
      pen.transform(1, 0, -dx / arm, 1 - dy / arm, dx * root / arm, dy * root / arm);
    };
    /* pull 0~1, roll과 tilt는 도, wait는 기다리는 손이 보이는 세기, shut은 쥔 정도, reach는 고리를 따라 팔을 뻗은 정도, time은 초 */
    const draw = ({ pull, roll, tilt, wait, shut, reach, time, dark }) => {
      const scale = Math.min(1, canvas.clientWidth * Math.min(2, devicePixelRatio) / area[2]);
      const [w, h] = [Math.round(area[2] * scale), Math.round(area[3] * scale)];
      const at = Math.max(0, Math.min(1, pull)) * (data.shadow.count - 1);
      const beat = Math.floor(time * data.wait.fps) % data.wait.count;
      const key = [w, h, dark, at.toFixed(2), roll.toFixed(2), tilt.toFixed(2), wait.toFixed(2), wait > 0 ? beat : 0, shut.toFixed(2), reach.toFixed(2)].join();
      if (key === drawn || !w) return;
      drawn = key;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      pen.setTransform(scale, 0, 0, scale, -area[0] * scale, -area[1] * scale);
      pen.globalCompositeOperation = 'copy';
      pen.globalAlpha = 0;
      pen.fillRect(...area);
      pen.globalCompositeOperation = 'lighter';
      const swing = lean(roll, tilt);
      if (Math.abs(roll) + Math.abs(tilt) < 0.02) ringShadow(at);
      else {
        pen.save();
        pen.clip(fixed, 'evenodd');
        ringShadow(at);
        pen.restore();
        pen.save();
        pen.transform(swing.a, swing.b, swing.c, swing.d, swing.e, swing.f);
        pen.clip(loose);
        ringShadow(at);
        pen.restore();
      }
      pen.globalCompositeOperation = 'source-over';
      if (wait < 1) {
        const index = Math.round(shut < 1 ? Math.min(at, OPEN) * (1 - shut) + (OPEN + (FIST - OPEN) * shut) * shut : Math.max(FIST, at));
        pen.save();
        stretch(index, at, swing, shut, reach);
        cell(data.grab, ink.grab, index, 1 - wait);
        pen.restore();
      }
      if (wait > 0) cell(data.wait, ink.wait, beat, wait);
      pen.globalAlpha = 1;
      pen.globalCompositeOperation = 'source-in';
      pen.drawImage(ink[dark ? 'night-shade' : 'day-shade'], 0, 0, ...size);
    };
    const hung = ({ pull, roll, tilt }) => {
      hang.style.transform = `translateY(${(pull * strap.drop / strap.box[3] * 100).toFixed(3)}%) perspective(${(box.clientWidth * 1.3).toFixed(0)}px) rotateX(${tilt.toFixed(3)}deg) rotate(${roll.toFixed(3)}deg)`;
    };
    const free = () => { box.remove(); canvas.width = canvas.height = 1; Object.values(ink).forEach((one) => one.close()); };
    return { box, grip, size, ring, drop: strap.drop, hinge: strap.box[1], draw, hung, free };
  };

  Site.strap = { ...Site.strap, build };
})();
