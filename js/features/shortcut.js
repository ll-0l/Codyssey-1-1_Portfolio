/* 작업 바로보기 유리(css/features/shortcut.css): 지금 어느 장면에 있는지 알려 주어, 그 장면의 풍경이 유리 옆면에 비치게 한다.
   유리 두 장(.wall)이 번갈아 떠오르며 넘어간다. 장면이 넘어가는 동안에는 물러나 있다가(.away) 다음 장면이 자리를 잡으면 나온다. 스크립트가 없거나 무대가 없어도 맑은 유리로 서 있고 링크는 그대로 된다 */
(() => {
  'use strict';
  const HALF = 0.5;                      // 다음 장면이 이만큼 들어오면 유리도 바뀌기 시작한다
  const SEATED = 0.985;                  // 이만큼 들어와 있어야 자리를 잡은 것으로 본다. 1이 아닌 것은 휴대폰의 높이가 소수라 끝에서 몇 px 모자랄 수 있어서
  const link = document.querySelector('.shortcut');
  if (!link || !Site.stage) return;
  const walls = [...link.querySelectorAll('.wall')];
  const show = (scene) => {
    if (link.dataset.at === scene) return;
    link.dataset.at = scene;
    if (walls[0].dataset.pane === scene) return;
    walls.reverse();                     // 쉬던 유리가 새 장면을 받아 앞으로 나온다
    walls[0].dataset.pane = scene;
    walls.forEach((wall, i) => wall.classList.toggle('on', i === 0));
  };
  /* 8번은 전구가 켜지면 낮의 구름이 하얘져, 글자를 어둡게 바꾸라고 알린다 */
  const lamp = document.getElementById('scene-8');
  if (lamp) new MutationObserver(() => link.classList.toggle('lamp-on', lamp.dataset.told === 'yes')).observe(lamp, { attributes: true, attributeFilter: ['data-told'] });
  /* 자리를 잡고 서 있는 장면이 하나도 없으면 넘어가는 중이다. 9번은 머무는 끝(Site.pull.share)부터 종이가 움직인다. 움직임을 줄인 기기에서는 화면이 훅 이동하지 않으니 그대로 둔다 */
  const seated = new Set();
  const settled = (now, n) => now.active && now.in >= SEATED && now.out <= 1 - SEATED && !(n === '9' && now.hold > (Site.pull?.share ?? 1));
  const tell = () => link.classList.toggle('away', !Site.calm.matches && !seated.size);
  /* 누르고 있는 동안(.held)에는 비켜나도 손을 뗀 것이 이 링크의 것이 되게 한다. 톡 건드린 것은 손을 뗀 바로 뒤에 눌린 것으로 온다 */
  let held = 0;
  link.addEventListener('pointerdown', () => { clearTimeout(held); held = 0; link.classList.add('held'); });
  ['pointerup', 'pointercancel'].forEach((name) => addEventListener(name, () => { if (!held && link.classList.contains('held')) held = setTimeout(() => { held = 0; link.classList.remove('held'); }, 300); }));
  Site.calm.addEventListener('change', tell);
  [2, 3, 4, 5, 6, 7, 8, 9].map((n) => document.querySelector(`.scene[data-scene="${n}"]`)).filter(Boolean).forEach((el) => {
    const { scene } = el.dataset;
    Site.stage.add(el, (now) => {
      if (now.in >= HALF && now.out < HALF) show(scene);
      if (settled(now, scene)) seated.add(scene); else seated.delete(scene);
      tell();
    });
  });
})();
