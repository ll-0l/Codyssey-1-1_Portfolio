/* 메일 창: 플레이어에 카세트가 들어가면 열린다. 빈칸 확인과 보내기는 js/features/contact-form.js가 맡고, 여기서는 여닫기와 자리만 정한다 */
Site.ending.MAIL = (() => {
  'use strict';
  const { PALETTE, MAKE } = Site.ending;
  const ROOM = document.getElementById('contact');
  const $ = (id) => document.getElementById(`end-${id}`);
  const box = $('mail');
  const form = box.querySelector('form');

  /* 컴퓨터에서는 플레이어 오른쪽, 휴대폰에서는 화면 아래 */
  const place = () => {
    if (box.hidden) return;
    if (ROOM.clientWidth <= 700 || !ROOM.classList.contains('live')) {
      box.style.left = box.style.top = '';
      return;
    }
    const { x, k } = Site.ending.PLAYER.box;
    box.style.left = `${Math.min(ROOM.clientWidth - box.offsetWidth - 24, x + k * 67 + 56)}px`;
    box.style.top = `${Math.max(16, (ROOM.clientHeight - box.offsetHeight) / 2)}px`;
  };
  /* 방문자가 다른 장면으로 떠난 뒤라면 빈칸을 잡지 않는다. 잡으면 화면이 이리로 끌려온다 */
  const open = (near = true) => {
    /* 창 위의 세 줄은 방문자가 고른 카세트의 색 */
    [MAKE.st.tape, MAKE.st.reel, MAKE.st.label].forEach((color, i) => box.style.setProperty(`--m${i + 1}`, PALETTE.hex(color)));
    box.hidden = false;
    $('write').hidden = true;
    place();
    if (near && matchMedia('(hover: hover) and (pointer: fine)').matches) form.elements.namedItem('name').focus({ preventScroll: true });
  };
  const close = () => {
    box.hidden = true;
    $('write').hidden = false;
  };
  /* 메일 제목에 카세트의 문구를 넣는다 */
  const about = (text) => {
    form.dataset.subject = `{name}님의 카세트 "${text}"`;
  };

  $('close').addEventListener('click', () => {
    close();
    $('write').focus();
  });
  $('write').addEventListener('click', () => {
    open();
    form.elements.namedItem('name').focus({ preventScroll: true });
  });
  addEventListener('keydown', ({ key }) => {
    if (key === 'Escape' && !box.hidden) close();
  });
  new ResizeObserver(place).observe(box); // 오류 문구나 보낸 뒤의 문구로 창이 길어지면 자리를 다시 잡는다
  return { open, close, place, about };
})();
