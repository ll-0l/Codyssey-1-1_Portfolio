/* 키보드 소리. 소리는 js/sound/feel.js가 틀고, 여기서는 어느 키가 언제 눌리고 떼였는지만 이어 준다.
   휴대폰이 살아나 문장이 나온 뒤에는 만지는 소리를 내지 않는다. 완성되는 순간의 소리는 js/sound/hands.js가 맡는다 */
(() => {
  'use strict';
  const scene = document.getElementById('scene-6');
  const hit = (name, how) => { if (scene.dataset.told !== 'yes') Site.feel?.hit(name, how); };
  let last = 1;                           // 마지막으로 누른 키. 떼는 소리는 같은 키의 것으로
  let fell = 0;                           // 바로 앞에 부딪는 소리를 낸 때

  Site.six.Click = {
    down(i) { last = i; hit('key', { i }); },
    up() { hit('key', { i: last, way: 'up' }); },
    /* 떨어진 글자가 휴대폰에 세게 부딪을 때만. 쌓이며 잘게 떨리는 것까지 내면 키 소리를 가린다 */
    knock(power) {
      const now = performance.now();
      if (power < 80 || now - fell < 180) return;
      fell = now;
      hit('land', { power });
    }
  };
})();
