/* 첫 화면으로 돌아오면 이야기를 처음부터 다시 만질 수 있게 한다. 이야기를 보러 떠났던 방문자가 맨 위로 버튼, 이름표, 스크롤, 키보드
   어느 길로든 1번에 다시 서면 site:restart를 한 번 알린다. 메뉴의 About Ryeong으로 이야기의 첫 장면(2번)에 되돌아온 것도 같다.
   만지는 장면(1~8번)과 안내 문구(lead.js)가 이것을 듣고 저마다 만지기 전으로 돌아간다.
   스크롤로 앞 장면까지만 되돌아간 때는 알리지 않는다. 12번에서 꾸민 카세트, 낮과 밤, 음악도 그대로 둔다 */
(() => {
  'use strict';
  const STAND = 250;                    // 맨 위에 이만큼(ms) 서 있어야 돌아온 것으로 본다. 스치고 바로 내려가면 두고 간 그대로다
  const SETTLE = 800;                   // 2번으로 되돌아왔을 때는 물레가 제 모습으로 가라앉을 틈을 준다(ms)
  const TOP = 0.02;                     // 머무는 길이의 이만큼 안이면 맨 위
  const first = document.getElementById('hero');
  const story = document.getElementById('scene-2');
  if (!first || !story || !Site.stage) return;
  let away = false;                     // 1번이 다 지나가도록 떠난 적이 있나
  let asked = false;                    // 메뉴로 2번에 되돌아가는 중인가
  let passed = false;                   // 2번을 지나 더 내려가 있나
  let wait = 0;
  const soon = (time, done) => { wait = setTimeout(() => { done(); Site.tell('restart'); }, time); };

  Site.stage.add(first, ({ hold, out, active }) => {
    if (!active) { away = true; return; }
    clearTimeout(wait);
    if (away && out === 0 && hold <= TOP) soon(STAND, () => { away = false; });
  });
  Site.stage.add(story, ({ in: inside, out }) => {
    passed = inside === 1 && out > 0;
    if (inside < 1) return;             // 1번 쪽은 위에서 본다
    clearTimeout(wait);
    if (asked && out === 0) soon(SETTLE, () => { asked = false; });
  });
  document.addEventListener('click', ({ target }) => { if (target.closest?.('a[href="#about"]')) asked = passed; });
  ['wheel', 'touchstart', 'keydown'].forEach((name) => addEventListener(name, () => { asked = false; }, { passive: true }));   // 가는 길에 손을 대면 그냥 스크롤이다
})();
