/* 10번의 빈 배경. 여기를 누르면 보던 작품에서 바로 11번으로 넘어간다(js/core/tap.js).
   렌즈와 필름은 끌거나 쓸어 넘기는 자리이고, 글자와 버튼은 제 할 일이 있다. 그 둘레까지 빼고 남은 책상이 빈 배경이다 */
(() => {
  'use strict';
  const { reel } = Site;
  const root = document.querySelector('.reel');
  const stage = root?.querySelector('.reel-stage');
  if (!stage || !reel) return;
  const ROOM = 12;                      // 렌즈, 필름, 글자, 버튼에서 이만큼 떨어져야 빈 곳(px)
  const RIM = 1.02;                     // 렌즈의 톱니 테까지: 유리 반지름의 배수
  const NAME = { wide: 1.13, high: 1.55 };   // 세로 화면에서 렌즈 위의 칩과 이름이 차지하는 반너비와 높이: 렌즈 반지름의 배수
  const words = [...root.querySelectorAll('.reel-chips, .reel-name h3, .reel-line')];      // 가로 화면의 글자. 세로 화면의 글자는 필름에 찍혀 있다
  const things = [...root.querySelectorAll('.reel-title, .ui-pills, .reel-view'), ...document.querySelectorAll('header a, header button, [data-top]')];

  const near = (el, x, y) => {
    const { left, right, top, bottom, width } = el.getBoundingClientRect();
    return width > 1 && x > left - ROOM && x < right + ROOM && y > top - ROOM && y < bottom + ROOM;
  };
  reel.blank = ({ target, clientX, clientY }) => {
    if (!stage.contains(target) || target.closest('.reel-ring, .reel-filter, .reel-sheet')) return false;
    const box = stage.getBoundingClientRect();
    const { x, y, r } = reel.place();
    const [far, low] = [Math.abs(clientX - box.left - x), clientY - box.top - y];
    if (Math.hypot(far, low) < r * RIM + ROOM) return false;
    if ((reel.tall ? far : Math.abs(low)) < reel.band + ROOM) return false;
    if (reel.tall && far < r * NAME.wide && low < 0 && low > -r * NAME.high - ROOM) return false;
    return !(reel.tall ? things : [...things, ...words]).some((el) => near(el, clientX, clientY));
  };
})();
