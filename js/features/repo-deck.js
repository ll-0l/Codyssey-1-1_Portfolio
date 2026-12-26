/* 하나씩 보기: 카세트의 뒷면에 다음 저장소를 끼워 두고 뒤집어 보여 준다. 뒤집는 동안 릴도 감긴다 */
(() => {
  'use strict';
  const EDGES = ['one', 'two', 'three', 'four', 'five', 'left', 'right', 'top', 'low'];
  const BODY = `
    <span class="cast"></span>
    <div class="box" data-side="front">
      ${EDGES.map((name) => `<i class="edge ${name}"></i>`).join('')}
      <div class="face front"></div><div class="face back"></div>
    </div>`;

  /* 뒤집히는 동안의 그림자. 카세트가 돈 각도만큼 좁아지고, 떠오른 만큼 빛의 반대쪽으로 멀어지며 조금 옅어진다.
     가운데에서도 끊기지 않게 여러 장면으로 나눈다 */
  const SHADOW = Array.from({ length: 13 }, (_, index) => {
    const part = index / 12;
    const lift = Math.sin(part * Math.PI);
    const far = 1 + 0.7 * lift;
    const wide = 0.34 + 0.66 * Math.abs(Math.cos(part * Math.PI));
    return { transform: `translate(calc(var(--cast-x)*${far.toFixed(3)}),calc(var(--cast-y)*${far.toFixed(3)})) scaleX(${wide.toFixed(3)})`, opacity: 1 - 0.22 * lift };
  });

  const mount = (root, liner) => {
    const { shell, words } = Site.repoCard;
    root.innerHTML = BODY;
    const box = root.querySelector('.box');
    const cast = root.querySelector('.cast');
    const faces = { front: root.querySelector('.front'), back: root.querySelector('.back') };
    let moving = [];
    let leaving = null;

    const fill = (side, repo) => {
      faces[side].innerHTML = shell(repo);
      faces[side].dataset.lang = repo?.language ?? '';
    };
    const stand = (side) => {
      box.dataset.side = side;                // CSS가 이 값으로 보일 면을 정한다
      Object.entries(faces).forEach(([name, face]) => { face.inert = name !== side; });
    };
    const write = (repo, order, way) => {
      leaving?.cancel();                      // 앞선 글이 나가는 중이었다면, 늦게 돌아와 새 글을 덮지 않게 멈춘다
      const put = () => {
        liner.innerHTML = repo ? `<span class="sr">${Site.escapeHtml(repo.name)}</span>${words(repo, order)}` : '';
      };
      if (!way || !liner.children.length || Site.isCalm()) { put(); return; }
      const seen = { opacity: 1, translate: '0 0' };
      leaving = liner.animate([seen, { opacity: 0, translate: `${way * -18}px 0` }], { duration: 200, easing: 'ease-in' });
      leaving.onfinish = () => {
        put();
        liner.animate([{ opacity: 0, translate: `${way * 18}px 0` }, seen], { duration: 420, easing: 'cubic-bezier(.2,.7,.2,1)' });
      };
    };
    const flip = (way) => {
      const from = box.dataset.side === 'front' ? 180 : 0;    // 이미 다음 면으로 섰으니, 떠나온 면의 각도에서 시작한다
      const to = from + way * 180;
      const time = { duration: 950, easing: 'cubic-bezier(.45,.05,.2,1)' };
      const pose = (angle, lift, lean) => ({ transform: `translateZ(calc(var(--deep)*-.5 + ${lift}cqi)) rotateX(${lean}deg) rotateY(${angle}deg)` });
      const wind = { duration: 1900, easing: 'cubic-bezier(.2,.5,.15,1)' };
      moving = [
        box.animate([pose(from, 0, 0), pose((from + to) / 2, 9, -9), pose(to, 0, 0)], time),
        cast.animate(SHADOW, time),
        ...[...root.querySelectorAll('.hub i:last-child')].map((reel) => reel.animate([{ '--spin': '0deg' }, { '--spin': `${way * -900}deg` }], wind))
      ];
    };

    /* way: 1이면 다음으로, -1이면 이전으로 뒤집고, 0이면 그 자리에서 바꾼다 */
    const show = (repo, { way = 0, order = '' } = {}) => {
      moving.forEach((animation) => animation.finish());
      moving = [];
      write(repo, order, way);
      if (!way || Site.isCalm()) { fill(box.dataset.side, repo); stand(box.dataset.side); return; }
      const next = box.dataset.side === 'front' ? 'back' : 'front';
      fill(next, repo);
      stand(next);
      flip(way);
    };
    stand('front');
    return { show };
  };

  Site.repoDeck = { mount };
})();
