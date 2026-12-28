/* 10번에서 톡 누르면 보던 작품에서 바로 11번으로 넘어가는 자리(js/core/tap.js).
   세로 화면은 렌즈와 필름이 거의 다 덮고, 거기는 쓸어 넘기기만 하는 자리다. 그래서 점과 버튼, 그 둘레만 빼고 어디든 된다.
   가로 화면은 렌즈와 필름을 끌고, 필름을 누르면 그 작품이 온다. 그래서 글자와 버튼까지 빼고 남은 책상만 된다. 손가락은 렌즈와 글자를 눌러도 된다 */
(() => {
  'use strict';
  const { reel } = Site;
  const root = document.querySelector('.reel');
  const stage = root?.querySelector('.reel-stage');
  if (!stage || !reel) return;
  const ROOM = 12;                      // 렌즈, 필름, 글자, 버튼에서 이만큼 떨어져야 빈 곳(px)
  const RIM = 1.02;                     // 렌즈의 톱니 테까지: 유리 반지름의 배수
  const words = [...root.querySelectorAll('.reel-chips, .reel-name h3, .reel-line')];      // 가로 화면의 글자
  const things = [...root.querySelectorAll('.reel-title, .ui-pills, .reel-view'), ...document.querySelectorAll('header a, header button, [data-top]')];

  const near = (el, x, y) => {
    const { left, right, top, bottom, width } = el.getBoundingClientRect();
    return width > 1 && x > left - ROOM && x < right + ROOM && y > top - ROOM && y < bottom + ROOM;
  };
  reel.blank = ({ target, clientX, clientY, pointerType }) => {
    if (!stage.contains(target) || target.closest('.reel-ring, .reel-filter, .reel-sheet')) return false;
    if (things.some((el) => near(el, clientX, clientY))) return false;
    if (reel.tall) return true;
    const touch = pointerType === 'touch';
    const box = stage.getBoundingClientRect();
    const { x, y, r } = reel.place();
    const low = clientY - box.top - y;
    if (Math.hypot(clientX - box.left - x, low) < r * RIM + ROOM) return touch;
    return Math.abs(low) >= reel.band + ROOM && (touch || !words.some((el) => near(el, clientX, clientY)));
  };
})();
