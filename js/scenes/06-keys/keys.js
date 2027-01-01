/* 키캡 세 개와 진짜 키보드. 두벌식 자판에서 ㅁ은 A, ㅅ은 T, ㅇ은 D 자리.
   하나씩 눌러도 되고, 누른 채 훑어도 된다. 훑으면 지나는 키가 드르륵 눌렸다 올라오고, 손을 뗀 키의 글자가 쳐진다 */
(() => {
  'use strict';
  const { LETTERS, View, Click } = Site.six;

  const JAMO = { KeyQ: 'ㅂ', KeyW: 'ㅈ', KeyE: 'ㄷ', KeyR: 'ㄱ', KeyT: 'ㅅ', KeyA: 'ㅁ', KeyS: 'ㄴ', KeyD: 'ㅇ', KeyF: 'ㄹ', KeyG: 'ㅎ', KeyZ: 'ㅋ', KeyX: 'ㅌ', KeyC: 'ㅊ', KeyV: 'ㅍ', KeyY: 'ㅛ', KeyU: 'ㅕ', KeyI: 'ㅑ', KeyO: 'ㅐ', KeyP: 'ㅔ', KeyH: 'ㅗ', KeyJ: 'ㅓ', KeyK: 'ㅏ', KeyL: 'ㅣ', KeyB: 'ㅠ', KeyN: 'ㅜ', KeyM: 'ㅡ' };
  const FAR = 10;                                              // 누른 채 이만큼 움직이면 톡 누른 것이 아니다(px)
  const WIDE = .4;                                             // 훑는 손이 키 밖으로 이만큼 벗어나도 그 키를 누른 것(키 크기의 배수)
  /* 가려고 쓴 손. js/core/touch.js와 같은 셈: 가만히 있다가(ms) 짧고(ms) 곧게(px) 쓸고, 곧바로(ms) 또 대지 않았다.
     키를 차례로 누르는 방향이 아니면 느리게 쓸어도(slow) 가려는 것이다 */
  const FLICK = { time: 340, slow: 1500, long: 56, calm: 700, wait: 240 };
  const Keys = (() => {
    let root, send, peek, touched, close, leave, last = 0, open = false;   /* open: 이 장면이 화면에 있을 때만 키보드를 듣는다 */
    let hand = null, left = -1e4, sent = -1e4, going = 0;      /* hand: 지금 누르고 있는 손 { id, at: 누르고 있는 키, … }, left: 손을 뗀 때, sent: 훑어서 글자를 친 때 */
    const flash = (i, quiet) => { View.press(i, true); if (!quiet) Click.down(i); setTimeout(() => { if (hand?.at !== i) View.press(i, false); if (!quiet) Click.up(); }, 130); };
    const down = i => { View.press(i, true); Click.down(i); try { navigator.vibrate && navigator.vibrate(8); } catch (e) { /* 진동이 없는 기기 */ } };
    const up = i => setTimeout(() => { if (hand?.at !== i) View.press(i, false); Click.up(); }, 70);
    /* 손이 어느 키 위에 있나. 조금 벗어났으면 가장 가까운 키, 멀리 벗어났으면 -1 */
    function under(x, y) {
      let best = -1, near = .5 + WIDE;
      [...root.children].forEach((b, i) => { const r = b.getBoundingClientRect(), far = Math.max(Math.abs(x - (r.left + r.right) / 2) / r.width, Math.abs(y - (r.top + r.bottom) / 2) / r.height); if (far < near) { near = far; best = i; } });
      return best;
    }
    function start(e, i) {
      clearTimeout(going); if (e.button || hand) return; last = performance.now(); touched();
      hand = { id: e.pointerId, first: i, at: i, x: e.clientX, y: e.clientY, time: e.timeStamp, touch: e.pointerType !== 'mouse', calm: e.timeStamp - left > FLICK.calm, early: Site.pause.early, far: false }; down(i);
    }
    function move(e) {
      if (hand?.id !== e.pointerId) return; const { at, x, y } = hand, i = under(e.clientX, e.clientY); hand.far ||= Math.hypot(e.clientX - x, e.clientY - y) > FAR; if (hand.far) touched();
      if (i === at) return; hand.at = i; hand.slid = true; last = performance.now(); if (at >= 0) up(at); if (i >= 0) down(i); peek(LETTERS[i] || '');
    }
    function end(e, lost) {
      if (hand?.id !== e.pointerId) return; const { at, first, slid, far, touch, x, y, time, calm, early } = hand, dx = e.clientX - x, dy = e.clientY - y; hand = null; left = e.timeStamp;
      if (at >= 0) up(at); if (slid) peek(''); if (lost) return;
      /* 다른 장면으로 가려고 키 위를 휙 쓴 손. 아래로 훑어 ㅇ에서 뗀 것은 빛을 따라 한 것이다 */
      const swept = at === LETTERS.length - 1 && at !== first, box = root.lastChild.getBoundingClientRect(), along = dy > 0 && box.top > root.firstChild.getBoundingClientRect().bottom - box.height / 2;
      if (touch && calm && !swept && root.classList.contains('open') && left - time < (along ? FLICK.time : FLICK.slow) && Math.abs(dy) > FLICK.long && Math.abs(dy) > Math.abs(dx) * 2) { sent = performance.now(); going = setTimeout(() => { if (!leave(dy < 0 ? 1 : -1, early)) left = -1e4; }, FLICK.wait); return; }
      if (at >= 0 && (at !== first || (touch && far))) { sent = performance.now(); send(LETTERS[at]); }   /* 톡 누른 것은 아래의 click이 친다 */
    }
    /* type: 글자를 넣는다, look: 누르거나 마우스를 올린 글자를 빈칸에 흐리게 비춘다, touch: 방문자가 만졌다, near: 마우스를 키 위로 가져왔다
       flick(쪽, 붙잡힌 때였나): 가려고 쓸었다. 아래 장면 쪽이면 1, 위 장면 쪽이면 -1. 받아들이지 않으면 false */
    function init(el, { type, look, touch, near, flick }) {
      root = el; send = type; peek = look; touched = touch; close = near; leave = flick;
      root.replaceChildren(...LETTERS.map((ch, i) => {
        const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `${ch} 키`);
        b.addEventListener('pointerdown', e => start(e, i));
        b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { View.hover(i, true); peek(ch); close(); last = performance.now(); } });
        b.addEventListener('pointerleave', () => { View.hover(i, false); if (!hand) peek(''); });
        b.addEventListener('click', e => { if (performance.now() - sent < 400) return; if (!e.detail) flash(i); last = performance.now(); send(ch); });
        return b;
      }));
      addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', e => end(e)); addEventListener('pointercancel', e => end(e, true));
      root.addEventListener('touchmove', e => { if (e.cancelable && root.classList.contains('open')) e.preventDefault(); }, { passive: false });   /* touch-action을 모르는 브라우저 */
      addEventListener('keydown', e => {
        if (!open || e.target.closest('input, textarea') || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return; const ch = JAMO[e.code]; if (!ch) return;
        const i = LETTERS.indexOf(ch); if (i >= 0) flash(i); last = performance.now(); send(ch);
      });
    }
    const place = v => [...root.children].forEach((b, i) => View.put(b, v.keys[i]));
    /* 키 위에서 시작한 손짓에 화면이 따라 스크롤되지 않게 붙잡는다. ㅇ이 나올 때까지만(css의 .open) */
    const grab = on => { if (on !== root.classList.contains('open')) root.classList.toggle('open', on); };
    /* 스위치를 꺼 둔 채 아무도 안 누르면 키캡이 하나씩 저절로 눌렸다 올라온다 */
    function idle(now, on) { if (!last) last = now; if (on && now - last > 5000) { last = now - 1200; LETTERS.forEach((ch, i) => setTimeout(() => flash(i, true), i * 170)); } }
    const listen = on => { open = on; }, tap = ch => { const i = LETTERS.indexOf(ch); flash(i, true); send(ch); };
    const by = e => under(e.clientX, e.clientY) >= 0;      /* 키 위나 바로 옆인가(js/core/tap.js) */
  return { init, place, grab, idle, listen, tap, by };
  })();

  Object.assign(Site.six, { Keys });
})();
