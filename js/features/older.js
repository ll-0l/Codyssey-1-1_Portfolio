/* 2022년 가을보다 오래된 브라우저를 위한 채움. 새 브라우저에서는 아무 일도 하지 않는다.
   오래된 브라우저는 화면 높이(svh, lvh)와 상자 크기(cqw, cqh) 단위를 몰라 그 줄을 통째로 버린다. 그러면 장면의 높이가 0이 되어 1~9번이 사라진다.
   그래서 스타일 파일을 글자로 다시 받아, 아는 단위로 바꿔 끼운다. 장면 상자는 화면과 크기가 같아서 cqw는 vw와, cqh는 vh와 같다 */
(() => {
  'use strict';
  /* 없는 기능 */
  AbortSignal.timeout ??= (ms) => { const stop = new AbortController(); setTimeout(() => stop.abort(new DOMException('시간이 지남', 'TimeoutError')), ms); return stop.signal; };
  const add = (name, value) => { if (!Array.prototype[name]) Object.defineProperty(Array.prototype, name, { value, writable: true, configurable: true }); };
  add('at', function at(i) { return this[i < 0 ? this.length + i : i]; });
  add('findLastIndex', function findLastIndex(test) { for (let i = this.length - 1; i >= 0; i--) if (test(this[i], i, this)) return i; return -1; });
  add('findLast', function findLast(test) { return this[this.findLastIndex(test)]; });
  Object.hasOwn ??= (box, name) => Object.prototype.hasOwnProperty.call(box, name);
  CanvasRenderingContext2D.prototype.roundRect ??= function roundRect(x, y, w, h, r = 0) {
    this.moveTo(x + r, y);
    this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r);
    this.closePath();
  };

  /* 캔버스 글자의 자간. 사파리 18.3까지와 오래된 크롬에는 없어 10번의 작품 이름이 벌어진다. 글자를 하나씩 제자리에 놓아 같은 모양으로 그린다 */
  const ink = CanvasRenderingContext2D.prototype;
  if (!('letterSpacing' in ink)) {
    const { measureText, fillText } = ink;
    const gaps = new WeakMap();
    const gap = (pen) => parseFloat(gaps.get(pen)) || 0;
    Object.defineProperty(ink, 'letterSpacing', { configurable: true, get() { return gaps.get(this) ?? '0px'; }, set(value) { gaps.set(this, value); } });
    ink.measureText = function measure(text) {
      const size = measureText.call(this, text);
      return gap(this) ? Object.defineProperty(size, 'width', { value: size.width + gap(this) * [...text].length }) : size;
    };
    ink.fillText = function fill(text, x, y, ...rest) {
      if (!gap(this)) { fillText.call(this, text, x, y, ...rest); return; }
      const { textAlign } = this;
      const wide = (part) => measureText.call(this, part).width;
      const from = x - this.measureText(text).width * ({ center: .5, right: 1, end: 1 }[textAlign] ?? 0);
      this.textAlign = 'left';
      [...text].forEach((letter, i, all) => fillText.call(this, letter, from + wide(all.slice(0, i + 1).join('')) - wide(letter) + gap(this) * i, y));
      this.textAlign = textAlign;
    };
  }

  const knows = (name, value) => CSS.supports(name, value);
  const lacks = { units: !knows('height', '1lvh') || !knows('width', '1cqw'), move: !knows('translate', '0 0'), mix: !knows('color', 'color-mix(in srgb, red, blue)') };
  if (!Object.values(lacks).some(Boolean)) return;

  const rewrite = (text, base) => {
    let css = text.replace(/url\((['"]?)(?!data:|#)([^'")]+)\1\)/g, (all, mark, path) => `url("${new URL(path, base).href}")`);
    if (lacks.units) {
      css = css.replace(/([\d.])(?:s|l|d)vh\b/g, '$1vh').replace(/([\d.])cq(?:w|i)\b/g, '$1vw').replace(/([\d.])cqh\b/g, '$1vh').replace(/@container/g, '@media');
      css = css.replace(/container-type:\s*[\w-]*size/g, (all) => `contain: ${all.includes('inline') ? 'layout style' : 'layout size style'}`);     // 상자가 하던 가두기도 그대로
    }
    if (lacks.move) css = css.replace(/([{;\s])translate:\s*([^;}]+)/g, (all, before, value) => `${before}transform: ${value.trim() === 'none' ? 'none' : `translate(${value.trim().replace(/^(\S+)\s+(.+)$/, '$1, $2')})`}`);
    /* 두 색을 섞는 자리에는 더 많이 보이는 색 하나를 쓴다 */
    if (lacks.mix) css = css.replace(/color-mix\(in srgb,\s*(var\([^()]*\)|#\w+|currentColor)\s+(var\([^()]*\)|[\d.]+%),\s*(var\([^()]*\)|\w+)\)/gi, (all, one, much, two) => (much.startsWith('var') ? two : one));
    return css;
  };
  /* 이미 받아 둔 파일을 다시 읽는 것이라 잠깐이면 된다. 다음 스크립트가 장면의 크기를 재기 전에 끝나야 해서 기다리는 방식으로 읽는다 */
  document.querySelectorAll('link[rel="stylesheet"]').forEach((link) => {
    const ask = new XMLHttpRequest();
    ask.open('GET', link.href, false);
    try { ask.send(); } catch { return; }
    if (ask.status !== 200) return;
    const style = document.createElement('style');
    style.textContent = rewrite(ask.responseText, link.href);
    link.after(style);
    link.disabled = true;
  });
})();
