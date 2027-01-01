/* 6번의 소리. 소리는 js/sound/feel.js가 틀고, 여기서는 그림에서 일어난 일만 이어 준다:
   키가 눌리고 떼임, 글자가 부딪힘, ㅇ이 구르는 빠르기, 스위치에 앉고 밀려가 멈춤, 화면이 켜진 정도.
   이 장면만은 완성된 뒤에도 계속 누를 수 있으니 소리도 계속 난다 */
(() => {
  'use strict';
  const hit = (name, how) => Site.feel?.hit(name, how);
  let last = 1;                           // 마지막으로 누른 키. 떼는 소리는 같은 키의 것으로
  let fell = 0;                           // 바로 앞에 부딪는 소리를 낸 때
  let was = { mode: '', rot: 0, on: 0 };  // 바로 앞 장의 ㅇ

  Site.six.Click = {
    down(i) { last = i; hit('key', { i }); },
    up() { hit('key', { i: last, way: 'up' }); },
    /* 떨어진 글자가 휴대폰에 세게 부딪을 때만. 쌓이며 잘게 떨리는 것까지 내면 키 소리를 가린다. 화면이 켜지며 바닥으로 빠지는 것(out)은 작게 */
    knock(power, out) {
      const now = performance.now();
      if (power < 80 || now - fell < 180) return;
      fell = now;
      hit('land', { power: out ? power * 0.4 : power });
    },
    /* ㅇ: 카드나 스위치에 닿아 도는 동안에만 구르는 소리. 공중에서는 조용하다 */
    ball(b, dt) {
      if (!b) { was.mode = ''; return; }
      const pan = (b.x - 50) / 110;
      const moved = Math.abs(b.rot - was.rot) / dt;
      const on = b.held || b.mode !== 'roll';
      if (was.mode && moved < 60) Site.feel?.flow('roll', on ? moved : 0, pan, { turn: on ? moved * dt / 6.283 : 0 });
      b.held = false;
      if (was.mode === 'roll' && b.mode !== 'roll') hit('seat', { pan });
      if (was.mode === 'knob' && b.on !== was.on && (b.on === 1 || b.on === 0)) hit('snap', { on: b.on === 1, pan });
      was = { mode: b.mode, rot: b.rot, on: b.on };
    },
    /* 화면이 켜진 정도(0~1). 카드가 두꺼워지며 제자리에 놓일 때마다 */
    screen: (v) => Site.feel?.burst('screen', v)
  };
})();
