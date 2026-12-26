/* 키캡 세 개와 진짜 키보드. 두벌식 자판에서 ㅁ은 A, ㅅ은 T, ㅇ은 D 자리 */
(() => {
  'use strict';
  const { LETTERS, View, Click } = Site.six;

  const JAMO = { KeyQ: 'ㅂ', KeyW: 'ㅈ', KeyE: 'ㄷ', KeyR: 'ㄱ', KeyT: 'ㅅ', KeyA: 'ㅁ', KeyS: 'ㄴ', KeyD: 'ㅇ', KeyF: 'ㄹ', KeyG: 'ㅎ', KeyZ: 'ㅋ', KeyX: 'ㅌ', KeyC: 'ㅊ', KeyV: 'ㅍ', KeyY: 'ㅛ', KeyU: 'ㅕ', KeyI: 'ㅑ', KeyO: 'ㅐ', KeyP: 'ㅔ', KeyH: 'ㅗ', KeyJ: 'ㅓ', KeyK: 'ㅏ', KeyL: 'ㅣ', KeyB: 'ㅠ', KeyN: 'ㅜ', KeyM: 'ㅡ' };
  const Keys = (() => {
    let root, send, peek, last = 0, open = false;   /* open: 이 장면이 화면에 있을 때만 키보드를 듣는다 */
    const flash = (i, quiet) => { View.press(i, true); if (!quiet) Click.down(i); setTimeout(() => { View.press(i, false); if (!quiet) Click.up(); }, 130); };
    /* type: 글자를 넣는다, look: 마우스를 올린 글자를 빈칸에 흐리게 비춘다 */
    function init(el, type, look) {
      root = el; send = type; peek = look;
      root.replaceChildren(...LETTERS.map((ch, i) => {
        const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `${ch} 키`); let held = false;
        const up = () => { if (!held) return; held = false; setTimeout(() => { View.press(i, false); Click.up(); }, 70); };
        b.addEventListener('pointerdown', () => { held = true; View.press(i, true); Click.down(i); last = performance.now(); try { navigator.vibrate && navigator.vibrate(8); } catch (e) { /* 진동이 없는 기기 */ } });
        b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
        b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { View.hover(i, true); peek(ch); last = performance.now(); } });
        b.addEventListener('pointerleave', () => { up(); View.hover(i, false); peek(''); });
        b.addEventListener('click', e => { if (!e.detail) flash(i); last = performance.now(); send(ch); });
        return b;
      }));
      addEventListener('keydown', e => {
        if (!open || e.target.closest('input, textarea') || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return; const ch = JAMO[e.code]; if (!ch) return;
        const i = LETTERS.indexOf(ch); if (i >= 0) flash(i); last = performance.now(); send(ch);
      });
    }
    const place = v => [...root.children].forEach((b, i) => View.put(b, v.keys[i]));
    /* 스위치를 꺼 둔 채 아무도 안 누르면 키캡이 하나씩 저절로 눌렸다 올라온다 */
    function idle(now, on) { if (!last) last = now; if (on && now - last > 5000) { last = now - 1200; LETTERS.forEach((ch, i) => setTimeout(() => flash(i, true), i * 170)); } }
    const listen = on => { open = on; }, tap = ch => { const i = LETTERS.indexOf(ch); flash(i, true); send(ch); };
  return { init, place, idle, listen, tap };
  })();

  Object.assign(Site.six, { Keys });
})();
