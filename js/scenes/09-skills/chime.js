/* 그림자의 끝이 다음 역량으로 넘어가는 바로 그때 소리를 한 번 낸다. 저절로 훑을 때도, 스크롤이나 손가락으로 넘길 때도 같다.
   그림자의 자리(shade.js의 step) → 반을 넘었나 → Site.feel.hit('skill'). 무슨 소리인지는 js/sound/score.js가 정한다.
   멀리 건너뛰며 지나가는 역량(다섯째에서 첫째로 돌아올 때)은 작게 이어진다 */
(() => {
  'use strict';
  const OVER = 0.4;                     // 두 역량의 한가운데(0.5)를 이만큼 안으로 들어와야 넘어간 것으로 친다. 가운데에서 떨려도 되풀이되지 않는다
  let sung = 0;                         // 마지막으로 소리 낸 역량. 0이면 아직 그림자가 짧다
  let swift = false;                    // 여러 역량을 건너뛰어 가는 중인가

  /* e: 지금 그림자, goal: 그림자가 가고 있는 역량, open: 화면이 다 들어와 있고 메뉴로 지나가는 길이 아닌가 */
  const chime = (e, goal, open) => {
    if (e.grow < 0.2) { sung = 0; swift = false; }
    if (!open || e.grow < 0.5 || e.near > OVER || e.n === sung) return;
    const first = !sung;
    if (!first && Math.abs(goal - sung) > 1) swift = true;
    const back = swift && (e.n !== goal || e.n < sung);
    sung = e.n;
    if (e.n === goal) swift = false;
    Site.feel.hit('skill', { i: e.n - 1, back });
  };

  Object.assign(Site.nine, { chime });
})();
