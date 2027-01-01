/* 첫 화면으로 돌아오면 이야기를 처음부터 다시 만질 수 있게 한다. 이야기를 보러 떠났던 방문자가 맨 위로 버튼, 이름표, 스크롤, 키보드
   어느 길로든 1번에 다시 서면 site:restart를 한 번 알린다. 만지는 장면(2~8번)과 안내 문구(lead.js)가 이것을 듣고 저마다 만지기 전으로 돌아간다.
   2번에서 한 번 밀어 올리면 이름이 드러나 있는 1번의 끝자리에 선다. 이것도 돌아온 것이다. 거기서 더 올라가 맨 위에 서면 site:top을 알리고, 1번의 유리 조각이 도로 모인다.
   그 밖의 장면으로 되돌아간 때는(메뉴의 About Ryeong도) 알리지 않는다. 완성한 장면은 완성된 채다(js/core/made.js). 12번에서 꾸민 카세트, 낮과 밤, 음악도 그대로 둔다 */
(() => {
  'use strict';
  const STAND = 250;                    // 1번에 이만큼(ms) 서 있어야 돌아온 것으로 본다. 스치고 바로 내려가면 두고 간 그대로다
  const TOP = 0.02;                     // 머무는 길이의 이만큼 안이면 맨 위
  const first = document.getElementById('hero');
  if (!first || !Site.stage) return;
  const news = { restart: false, top: false };      // 1번이 다 지나가도록 떠났다 와서, 아직 알리지 않은 것
  let wait = 0;

  Site.stage.add(first, ({ hold, out, active }) => {
    clearTimeout(wait);
    if (!active) { news.restart = news.top = true; return; }
    if (out > 0) return;
    const due = hold <= TOP ? ['restart', 'top'] : ['restart'];
    wait = setTimeout(() => due.filter((name) => news[name]).forEach((name) => { news[name] = false; Site.tell(name); }), STAND);
  });
})();
