/* 다 끝난 장면을 한 번 누르면 다음 장면으로 넘어간다. 1번부터 8번까지, 10번, 11번이 같은 규칙을 따른다(9번의 누르기는 js/scenes/09-skills/main.js가 맡는다).
   1번은 유리가 걷히고 인사를 읽을 만큼 지난 뒤부터다(Site.welcome.read). 유리를 걷는 누름은 넘어가는 누름으로 치지 않는다.
   만지는 장면에서 눌러도 되는 때는 스크롤을 놓아주는 때와 같다: 문장이 나와 읽을 만큼 지났고, 그림도 다 완성된 뒤(Site.pause.done).
   눌러서 넘어갈 수 있는 장면은 Site.tap.open으로 알린다. 아래로 이어진다는 표시(js/core/onward.js)가 이때 나온다.
   10번은 어느 작품을 보고 있든 누르면 11번으로 간다. 눌러도 되는 자리는 js/scenes/10-works/blank.js가 정하고, 마지막 작품에서는 렌즈를 눌러도 간다. 표시는 마지막 작품에서만 나온다(show).
   움직임 줄이기에서는 장면이 붙지 않고 차례로 놓이며 그림과 글이 처음부터 다 있다. 장면이 제자리에 서 있으면 되고, 누르면 다음 장면으로 바로 간다.
   그 전에 댄 손, 끌거나 쓴 손, 오래 누른 손, 미끄러지던 화면을 세운 손은 누르기로 치지 않는다. 버튼과 링크는 제 할 일을 한다 */
(() => {
  'use strict';
  const SLOP = 10;                      // 누른 채 이만큼 움직이면 끌거나 쓴 것(px)
  const LONG = 600;                     // 이보다 오래 누르면 누르기가 아니다(ms)
  const EASY = { slop: 16, long: 900 }; // 10번을 누르는 손가락. 화면 어디를 눌러도 되고 다른 뜻이 없으니, 조금 흔들리거나 오래 눌러도 누른 것이다
  const SLID = 120;                     // 화면이 움직인 지 이만큼 안에 댄 손은 화면을 세운 것(ms)
  const TWICE = 500;                    // 유리를 걷는 누름 뒤 이만큼 안에 또 누른 것은 톡톡 누른 것이다(ms)
  const NEAR = 0.06;                    // 움직임 줄이기에서 제자리에 섰다고 보는 거리: 화면 높이의 배수
  const OWN = 'a, button, input, select, textarea, label, summary, .ui-pills';   // 거르기는 칸 사이를 눌러도 넘어가지 않는다
  /* 장면에서 만지던 물건은 버튼이어도, 할 일을 다 했으면 눌러서 넘어간다. 6번의 키캡은 완성된 뒤에도 계속 눌리니 넣지 않고, 키 사이나 바로 옆을 누른 것도 넘어가려는 것으로 치지 않는다(아래의 places) */
  const THING = '.touch-pad, .strap-grip, .plug';
  const { calm } = Site;
  const page = document.documentElement;
  const scenes = [...document.querySelectorAll('.scene[data-pause]')].map((el) => ({ el, here: false }));
  const first = { el: document.getElementById('hero'), here: false };
  let slid = -SLID;
  let press = null;                     // 지금 누르고 있는 손: { id, x, y, time, slop, long }
  let early = -TWICE;                   // 1번의 인사를 읽기 전에 마지막으로 누른 때(ms)

  [first, ...scenes].forEach((scene) => Site.stage.add(scene.el, (now) => {
    const here = now.active && now.in > 0.99 && now.out < 0.01;         // 스크롤 값은 1픽셀쯤 어긋나 설 수 있다
    if (scene.here && !here) page.classList.remove('tap-on');
    scene.here = here;
  }));
  const [skills, reel, desk, last] = ['skills', 'scene-10', 'scene-11', 'contact'].map((id) => document.getElementById(id));
  /* 11번에 다 들어와 있고 12번이 오기 전. 목록을 펼쳤으면 맨 아래까지 왔을 때만 */
  const seated = () => {
    if (!desk || !last) return false;
    const top = Site.stage.top(desk);
    const end = Math.max(top, Site.stage.top(last) - innerHeight);       // 긴 휴대폰에서 움직임을 줄이면 11번이 화면보다 짧다
    if (scrollY < top - 4 || scrollY > end + 4) return false;
    const every = desk.querySelector('[data-view="all"] .every');
    return !every || every.getBoundingClientRect().bottom < innerHeight - 40;
  };
  const all = [...document.querySelectorAll('main [data-scene]')];
  const on = (el) => { if (calm.matches) Site.stage.go(all[all.indexOf(el) + 1]); else Site.pause.turn(1); };
  const stands = ({ el, here }) => (calm.matches ? Math.abs(scrollY - Site.stage.top(el)) < innerHeight * NEAR : here);
  const ended = (scene) => stands(scene) && (calm.matches || Site.pause.done(scene.el));
  /* 납작한 화면의 11번은 "모두 보기"가 화면 아래에 걸린다. 그때는 먼저 그 버튼이 보이게 내려가고, 한 번 더 누르면 넘어간다 */
  const down = (el) => {
    const every = [...desk.querySelectorAll('.every')].find((el) => el.offsetWidth);
    const far = every ? Math.ceil(every.getBoundingClientRect().bottom + 24 - innerHeight) : 0;
    if (far > 0) scrollBy({ top: far, behavior: calm.matches ? 'auto' : 'smooth' }); else on(el);
  };
  const places = [
    { el: first.el, when: () => stands(first) && Site.welcome?.read, go: on, free: ({ timeStamp }) => timeStamp - early > TWICE },
    ...scenes.map((scene) => ({ el: scene.el, when: () => ended(scene), go: on, free: scene.el.id === 'scene-6' ? (event) => !Site.six?.Keys.by(event) : undefined })),
    { el: skills, when: () => page.classList.contains('skills-on') && Boolean(skills.querySelector('.met')) && !Site.pull?.going },
    { el: reel, easy: true, when: () => Boolean(Site.reel?.last || Site.reel?.ready), show: () => Site.reel.last, go: () => (Site.reel.last ? Site.reel.next() : Site.reel.leave()),
      free: (event) => (Site.reel.last ? !Site.reel.owns(event) : Site.reel.blank(event)) },
    { el: desk, when: seated, go: down, free: ({ target }) => !target.closest('.deck3d, .tape') }
  ];
  /* 지금 눌러서 넘어갈 수 있는 장면 */
  const open = () => (page.classList.contains('riding') ? undefined : places.find(({ when }) => when()));
  /* 여기를 눌러도 되나. 윗줄과 메뉴, 제 할 일이 있는 것은 빼고 */
  const free = (event, place = open()) => {
    if (!place?.go || !event.target.closest?.('main')) return false;
    const own = event.target.closest(OWN);
    return (!own || own.matches('#hero .cover') || (!calm.matches && own.matches(THING))) && (place.free?.(event) ?? true);
  };

  addEventListener('scroll', () => { slid = performance.now(); }, { passive: true });
  addEventListener('pointerdown', (event) => {
    const { pointerId: id, clientX: x, clientY: y, isPrimary, button, pointerType, timeStamp: time } = event;
    const place = open();
    const easy = pointerType !== 'mouse' && place?.easy;          // 10번은 코드가 필름을 옮긴다. 댄 손이 세우는 미끄러짐이 없다
    const stops = pointerType !== 'mouse' && !easy && performance.now() - slid < SLID;
    press = isPrimary && !button && !stops && free(event, place) ? { id, x, y, time, ...(easy ? EASY : { slop: SLOP, long: LONG }) } : null;
    if (!Site.welcome?.read) early = time;                   // 느린 기기는 두 번째 누름을 유리가 다 걷힌 뒤에야 알려 준다. 누른 때로 가린다
  }, { passive: true, capture: true });     // 장면이 손을 붙잡기(10번 필름) 전에 먼저 본다
  addEventListener('pointermove', (event) => {
    const { pointerId, clientX, clientY, pointerType, buttons } = event;
    if (press?.id === pointerId && Math.hypot(clientX - press.x, clientY - press.y) > press.slop) press = null;
    if (pointerType === 'mouse') page.classList.toggle('tap-on', !buttons && free(event));   // 마우스가 손 모양이 된다(css/stage.css)
  }, { passive: true });
  addEventListener('pointercancel', () => { press = null; }, { passive: true });
  addEventListener('pointerup', ({ pointerId, timeStamp }) => {
    const ok = press?.id === pointerId && timeStamp - press.time < press.long;
    press = null;
    if (ok) setTimeout(() => { const place = open(); place?.go?.(place.el); });   // 손을 뗀 일이 다 끝난 다음에
  }, { passive: true });

  Site.tap = {
    get open() {
      const place = open();
      return place && (place.show?.() ?? true) ? place.el : null;
    }
  };
})();
