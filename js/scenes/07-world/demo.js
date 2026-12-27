/* 글자 없는 시범에서 빛이 지나가는 길. 세로 그림에서는 물레 판의 앞쪽 가장자리를 손으로 돌리듯 왼쪽에서 오른쪽으로 훑는다.
   가로 그림에서는 판의 앞쪽이 화면 아래로 잘려 그 길이 곧은 줄로 보이므로, 그릇 둘레를 크게 한 바퀴 넘게 돈다(orbit).
   자리는 그림 안의 비율(places.js의 pond). 빛의 모양은 js/core/finger.js, 물레를 미는 일은 main.js */
(() => {
  'use strict';
  const FROM = 200;                    // 시작하는 쪽(도). 오른쪽이 0, 앞이 90, 왼쪽이 180
  const TO = -20;
  const EDGE = 0.86;                   // 판의 가운데에서 얼마나 바깥을 지나나
  const LOW = 0.93;                    // 그림의 아래 끝에 잘리지 않게, 이보다 아래로는 가지 않는다
  const ROUND = 2;                     // 혼자 돌 때 한 번 훑고 돌아오는 시간(초)
  const SWEEP = 0.72;                  // 그 가운데 훑는 동안
  const LAP = { from: 200, to: -300, low: 0.6, over: 0.015, tall: 0.17, flat: 2.9, clear: 1.25 };   // 그릇 둘레를 도는 길. low: 판의 어디까지 내려오나(판 반지름의 배수), over: 그릇 입보다 얼마나 위로 지나나, tall: 적어도 이만큼 높게(그림 높이의 배수), flat: 높이의 몇 배까지 넓게, clear: 그릇보다 적어도 이만큼 넓게
  const ease = (t) => t * t * (3 - 2 * t);
  const even = (t) => t - 0.55 * Math.sin(2 * Math.PI * t) / (2 * Math.PI);      // 떠날 때와 설 때만 조금 느리게

  /* 빛을 그릴 자리: 물레 판 둘레만. 화면 전체에 그리면 느린 기기에서 물레가 끊긴다 */
  const pad = document.createElement('i');
  pad.id = 'seven-path';
  const seat = {};
  let orbit = null;                    // 그릇 둘레를 도는 길 (가운데 x, y, 반지름 x, y). 그림 안의 비율
  const around = (box, scene, floor) => {
    if (!scene.orbit) return null;
    const [, py, prx, pry] = scene.pond;
    const [x, , crx] = scene.clay;
    const [, my, , mry] = scene.mouth;
    const low = Math.min(py + pry * LAP.low, (floor - box.y) / box.h);
    const top = Math.min(my - mry - LAP.over, low - LAP.tall);
    const ry = (low - top) / 2;
    return [x, (low + top) / 2, Math.max(crx * LAP.clear, Math.min(prx, ry * LAP.flat * box.h / box.w)), ry];
  };

  Site.seven.demo = {
    pad,
    get orbit() { return orbit; },
    /* box: 그림이 화면에 놓인 자리, floor: 빛이 내려갈 수 있는 아래 끝. 납작한 창에서 판이 잘리면 보이는 흙 위를 지난다 */
    place(box, scene, floor) {
      orbit = around(box, scene, floor);
      const [x, y, rx, ry] = orbit ?? scene.pond;
      const top = Math.min(box.y + (y - ry) * box.h, floor - 60);
      const area = { left: box.x + (x - rx) * box.w, top, width: rx * 2 * box.w, height: box.y + (y + ry) * box.h - top };
      Object.entries(area).forEach(([name, value]) => { pad.style[name] = `${value}px`; });
      Object.assign(seat, area, { floor });
    },
    /* 그림 안의 자리를 pad 안의 비율로 */
    spot([u, v], box) {
      return [(box.x + u * box.w - seat.left) / seat.width, (Math.min(box.y + v * box.h, seat.floor) - seat.top) / seat.height];
    },
    /* t: 시범의 어디쯤(0~1) */
    path(t, scene, whole = true) {
      if (orbit) {
        const a = (whole ? LAP.from + (LAP.to - LAP.from) * even(t) : FROM + (TO - FROM) * ease(t)) * Math.PI / 180;
        return [orbit[0] + Math.cos(a) * orbit[2], orbit[1] + Math.sin(a) * orbit[3]];
      }
      const [x, y, rx, ry] = scene.pond;
      const angle = (FROM + (TO - FROM) * ease(t)) * Math.PI / 180;
      const top = y - ry * 0.35;       // 판의 앞쪽 절반만 지난다
      return [x + Math.cos(angle) * rx * EDGE, top + Math.sin(angle) * Math.min(ry * EDGE, LOW - top)];
    },
    /* 아무도 만지지 않아 물레가 저절로 도는 동안: 훑고, 떼고, 다시 훑는다 */
    round(seconds, scene) {
      const t = seconds % ROUND / ROUND / SWEEP;
      return t < 1 ? this.path(t, scene, false) : null;
    }
  };
})();
