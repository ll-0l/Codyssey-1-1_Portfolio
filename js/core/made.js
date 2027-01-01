/* 한 번 완성한 장면(2~8번)은 완성된 채로 둔다. 다음 장면이나 앞 장면에 다녀와도 그림과 문장이 그대로이고, 안내도 시범도 다시 나오지 않는다.
   첫 화면으로 돌아갔을 때만(js/core/restart.js의 site:restart) 모두 만지기 전으로 돌아간다. 6번의 키보드만 완성된 뒤에도 계속 눌린다.
   장면에 data-made를 적는다. now: 막 완성했고 아직 떠나지 않았다, kept: 떠났다가 돌아왔다(떠나 있는 동안도). kept이면 만져지지 않는다.
   이음 그림에는 만들기 전 모습이 그려져 있어, 완성된 장면에 위에서 들어오거나 위로 나갈 때는 js/core/film.js가 마지막 장을 걷거나 덮어 잇는다 */
(() => {
  'use strict';
  const scenes = [...document.querySelectorAll('.scene[data-pause]')].map((el) => ({ el, here: false, below: false }));
  /* 장면에 서 있는데 문장이 나와 있으면 완성된 것이다. 메뉴로 지나가는 장면은 치지 않는다. 가는 중이면 그 장면에 서는지 기다렸다 본다 */
  const mark = (scene) => {
    const { el, here, below } = scene;
    clearTimeout(scene.wait);
    if (!here || el.dataset.told !== 'yes' || el.dataset.made) return;
    if (Site.stage.going) scene.wait = setTimeout(() => mark(scene), 150);
    else el.dataset.made = below ? 'kept' : 'now';
  };
  scenes.forEach((scene) => {
    const { el } = scene;
    Site.stage.add(el, (now) => {
      scene.here = now.active && now.in === 1 && now.out === 0;
      if (now.out > 0) scene.below = true; else if (now.in < 1) scene.below = false;      // 아래에서 돌아온 장면은 이미 지나온 것이다
      if (!scene.here && el.dataset.made) el.dataset.made = 'kept';
      mark(scene);
    });
    new MutationObserver(() => mark(scene)).observe(el, { attributes: true, attributeFilter: ['data-told'] });
  });
  document.addEventListener('site:restart', () => scenes.forEach(({ el }) => { delete el.dataset.made; }));

  /* Site.made(장면): 완성했나. Site.made.kept(장면): 완성하고 떠났다가 돌아왔나 */
  Site.made = Object.assign((el) => 'made' in el.dataset, { kept: (el) => el.dataset.made === 'kept' });
})();
