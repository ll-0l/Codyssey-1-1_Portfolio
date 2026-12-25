/* 분류 칩을 캔버스에 그린다. HTML 칩(.ui-tag)과 같은 책 표지 천이다. HTML 칩만 쓰는 화면은 부르지 않아도 된다
   TAG.draw(ctx, { kind: 'team', text: 'Team project', x, y, night: false, scale: 1, light: 'right' }) 는 칩의 너비를 돌려준다. x, y 는 왼쪽 위
   light 는 빛이 드는 쪽. 적지 않으면 <html data-light> 를 따른다 */
'use strict';
const TAG = (() => {
  const H = 24, PAD = 10, FONT = 12.5, RADIUS = 5, INK = '#272250', GOLD = '#f5cf98';
  const COLOR = {
    day: { service: '#b3c7d3', uxui: '#cab9d5', team: '#e4b874', personal: '#e3aca5' },
    night: { service: '#475382', uxui: '#5a4581', team: '#d49c5b', personal: '#7b4362' }
  };
  const font = (scale) => `600 ${FONT * scale}px NanumSquareRound, system-ui, sans-serif`;
  const inkOf = (kind, night) => (night && kind !== 'team' ? GOLD : INK);

  /* 천의 결 한 장. 가로실과 세로실이 1.55px 간격으로 엇갈린다. 배율마다 한 번만 만든다 */
  const weaves = new Map();
  function weave(scale) {
    const key = Math.round(scale * 4) / 4;
    if (weaves.has(key)) return weaves.get(key);
    const thread = Math.max(2, Math.round(1.55 * key)), size = thread * Math.ceil(96 / thread);
    const tile = document.createElement('canvas'), g = tile.getContext('2d'); tile.width = tile.height = size;
    const image = g.createImageData(size, size);
    let seed = 7;
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
      const wave = Math.sin(x / thread * Math.PI * 2) + Math.sin(y / thread * Math.PI * 2);
      const v = wave * .5 + (random() + random() - 1) * 1.1, i = (y * size + x) * 4;
      image.data.set(v > 0 ? [255, 246, 224] : [46, 22, 54], i); image.data[i + 3] = Math.min(255, Math.abs(v) * 24);
    }
    g.putImageData(image, 0, 0); weaves.set(key, tile); return tile;
  }

  function width(ctx, text, scale = 1) {
    ctx.save(); ctx.font = font(scale);
    const w = ctx.measureText(text).width + PAD * 2 * scale;
    ctx.restore(); return w;
  }

  function draw(ctx, { kind, text, x, y, night = false, scale = 1, light = document.documentElement.dataset.light || 'right' }) {
    const w = width(ctx, text, scale), h = H * scale, r = RADIUS * scale, away = light === 'left' ? 1 : -1;   // away: 그림자가 지는 쪽
    const box = (dx, dy, grow = 0) => { ctx.beginPath(); ctx.roundRect(x + dx - grow, y + dy - grow, w + grow * 2, h + grow * 2, r + grow); };
    ctx.save();
    /* 판 두께만큼 떨어지는 그림자. 검정을 쓰지 않는다 */
    ctx.save(); ctx.shadowColor = night ? 'rgba(6,3,32,.8)' : 'rgba(52,18,62,.62)'; ctx.shadowBlur = 2 * scale; ctx.shadowOffsetX = away * 2.4 * scale; ctx.shadowOffsetY = 2.6 * scale;
    box(0, 0); ctx.fillStyle = COLOR[night ? 'night' : 'day'][kind]; ctx.fill(); ctx.restore();
    ctx.save(); box(0, 0); ctx.clip();
    ctx.fillStyle = ctx.createPattern(weave(scale), 'repeat'); ctx.fillRect(x, y, w, h);
    /* 둥글린 모서리: 빛이 드는 쪽은 밝고 반대쪽은 그늘진다 */
    ctx.lineWidth = 2.2 * scale; ctx.filter = `blur(${.5 * scale}px)`;
    ctx.strokeStyle = night ? 'rgba(210,190,220,.34)' : 'rgba(255,248,226,.62)'; box(away * .9 * scale, .9 * scale, .6 * scale); ctx.stroke();
    ctx.strokeStyle = 'rgba(52,18,62,.34)'; box(-away * .9 * scale, -.9 * scale, .6 * scale); ctx.stroke();
    ctx.restore();
    /* 눌러 찍은 글자: 밝은 턱, 잉크 */
    ctx.font = font(scale); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const tx = x + PAD * scale, ty = y + h / 2 + .5 * scale;
    ctx.fillStyle = night && kind !== 'team' ? 'rgba(8,6,40,.7)' : 'rgba(255,248,226,.7)';
    ctx.fillText(text, tx + (night && kind !== 'team' ? -away : away) * .5 * scale, ty + (night && kind !== 'team' ? -.5 : .6) * scale);
    ctx.fillStyle = inkOf(kind, night); ctx.fillText(text, tx, ty);
    ctx.restore(); return w;
  }
  return { draw, width, COLOR, H };
})();
