/* ㅇ 통과: 바깥 장면의 ㅇ이 커지며 화면을 지나가고, 그 안에서 다음 장면이 가까워진다.
   그림 하나하나를 겹쳐 흐리는 대신 두 장면을 실제로 키우고 옮긴다.
   ㅇ은 { x, y, rx, ry, tilt }(화면 px, tilt는 라디안)로 적는다 */
(() => {
  'use strict';
  const POINTS = 72;
  const DEPTH = 256;                    // images/depth.png의 너비(px). css/stage.css의 .depth와 같은 값
  const RISE = 0.28;                    // 이음의 앞 28%는 ㅇ 안이 차오르는 데 쓴다
  const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);

  /* 기울어진 타원의 둘레를 다각형으로 */
  const outline = ({ x, y, rx, ry, tilt }) => {
    const cos = Math.cos(tilt);
    const sin = Math.sin(tilt);
    const points = [];
    for (let i = 0; i < POINTS; i += 1) {
      const angle = (i / POINTS) * Math.PI * 2;
      const a = Math.cos(angle) * rx;
      const b = Math.sin(angle) * ry;
      points.push(`${(x + a * cos - b * sin).toFixed(1)}px ${(y + a * sin + b * cos).toFixed(1)}px`);
    }
    return `polygon(${points.join(',')})`;
  };

  /* 타원이 화면의 네 귀까지 덮으려면 몇 배가 되어야 하나 */
  const cover = ({ rx, ry, tilt }, x, y, W, H) => {
    const cos = Math.cos(tilt);
    const sin = Math.sin(tilt);
    const corners = [[0, 0], [W, 0], [W, H], [0, H]];
    return Math.max(...corners.map(([cx, cy]) => {
      const dx = cx - x;
      const dy = cy - y;
      return Math.hypot((dx * cos + dy * sin) / rx, (dy * cos - dx * sin) / ry);
    })) * 1.04;
  };

  /* t: 0이면 바깥 장면만, 1이면 안쪽 장면만 보인다 */
  const draw = (outer, inner, from, to, t, W, H) => {
    const u = clamp((t - RISE) / (1 - RISE));
    const rise = smooth(clamp(t / RISE));
    const go = smooth(u);
    /* 납작하게 누운 ㅇ은 다가갈수록 눈앞에서 둥글게 선다 */
    const stand = mix(1, Math.min(from.rx / from.ry, 1.9), smooth(clamp(u * 1.6)));
    const centre = { x: mix(from.x, to.x, go), y: mix(from.y, to.y, go) };
    const most = cover({ ...from, ry: from.ry * Math.min(from.rx / from.ry, 1.9) }, to.x, to.y, W, H);
    const scale = Math.exp(Math.log(Math.max(most, 1.01)) * Math.pow(u, 1.15));

    /* 바깥 장면: 자기 ㅇ을 중심으로, ㅇ이 기운 방향에 맞춰 커진다 */
    const cos = Math.cos(from.tilt);
    const sin = Math.sin(from.tilt);
    const wide = scale;
    const high = scale * stand;
    const a = wide * cos * cos + high * sin * sin;
    const b = (wide - high) * sin * cos;
    const d = wide * sin * sin + high * cos * cos;
    outer.pane.style.transform = `matrix(${a.toFixed(5)},${b.toFixed(5)},${b.toFixed(5)},${d.toFixed(5)},${(centre.x - a * from.x - b * from.y).toFixed(2)},${(centre.y - b * from.x - d * from.y).toFixed(2)})`;

    outer.stage.style.clipPath = '';
    outer.depth.style.opacity = '';

    /* ㅇ의 안쪽: 아래에서 차올라 테두리까지 찬 다음, 바깥 ㅇ과 함께 커진다 */
    const hole = {
      x: centre.x,
      y: centre.y + (1 - rise) * from.ry * 0.62,
      rx: from.rx * mix(0.3, 1, rise) * wide,
      ry: from.ry * mix(0.12, 1, rise) * high,
      tilt: from.tilt
    };
    inner.stage.style.clipPath = u >= 1 ? '' : outline(hole);

    /* 안쪽 장면: 멀리 있다가 제 크기로. ㅇ 안이 비지 않을 만큼은 언제나 크다 */
    const reachX = Math.hypot(hole.rx * cos, hole.ry * sin);
    const reachY = Math.hypot(hole.rx * sin, hole.ry * cos);
    const need = Math.max(
      Math.min(hole.x, reachX) / to.x,
      Math.min(W - hole.x, reachX) / (W - to.x),
      Math.min(hole.y, reachY + Math.abs(hole.y - centre.y)) / to.y,
      Math.min(H - hole.y, reachY + Math.abs(hole.y - centre.y)) / (H - to.y)
    );
    const size = Math.max(mix(0.42, 1, smooth(clamp(u * 1.05))), need * 1.01 * mix(1, 1 / 1.01, u));
    inner.pane.style.transform = `translate(${(centre.x - size * to.x).toFixed(2)}px,${(centre.y - size * to.y).toFixed(2)}px) scale(${size.toFixed(5)})`;

    /* 그늘은 한 번 칠한 그림을 ㅇ에 맞춰 늘린다. 매번 새로 칠하지 않는다 */
    const { style } = inner.depth;
    const across = Math.max(1, reachX) * 2;
    const down = Math.max(1, reachY) * 2;
    style.transform = `translate(${(hole.x - across / 2).toFixed(1)}px,${(hole.y - down / 2).toFixed(1)}px) scale(${(across / DEPTH).toFixed(4)},${(down / DEPTH).toFixed(4)})`;
    style.opacity = (1 - smooth(clamp(u * 1.35))).toFixed(3);
    [outer, inner].forEach(({ stage }) => stage.classList.add('moving'));
  };

  const clear = ({ stage, pane, depth }) => {
    pane.style.transform = '';
    depth.style.opacity = '';
    stage.style.clipPath = '';
    stage.classList.remove('moving');
  };

  Site.portal = { draw, clear };
})();
