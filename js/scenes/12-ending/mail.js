/* 메일 창: 인사 화면에 들어오거나 플레이어에 카세트가 들어가면 저절로 열린다. 빈칸 확인과 보내기는 js/features/contact-form.js가 맡고, 여기서는 여닫기와 자리만 정한다 */
Site.ending.MAIL = (() => {
  'use strict';
  const { PALETTE, MAKE } = Site.ending;
  const ROOM = document.getElementById('contact');
  const $ = (id) => document.getElementById(`end-${id}`);
  const box = $('mail');
  const form = box.querySelector('form');

  let back = null;                        // 창을 닫으면 초점이 돌아갈 단추
  let shut = false;                       // 인사 화면에서 방문자가 접었나. 다음에 와도 접힌 채로 둔다
  let stood = 0;                          // 인사 화면에 선 지 얼마나 됐나(초)
  const WAIT = 1.5;                       // 인사말을 읽고 나서 뜬다
  const beside = matchMedia('(min-width: 1400px) and (min-height: 700px)');   // 카세트 옆에 펼쳐 놓을 자리가 있나. 없으면 화면 아래에서 머리만 내민다
  const folded = () => !box.hidden && box.classList.contains('fold');
  const greeting = () => ROOM.dataset.step === 'make' && !ROOM.classList.contains('made');
  /* 접힌 창에서는 닫기 단추가 메일 표시를 단 펼치기 단추가 된다 */
  const fold = (on) => {
    box.classList.toggle('fold', on);
    $('close').setAttribute('aria-label', on ? '메일 창 펼치기' : '창 닫기');
    $('close').firstElementChild.className = `ui-icon ${on ? 'i-mail' : 'i-close'}`;
  };

  const writing = () => form.dataset.state !== 'sent' && ['name', 'email', 'message'].some((field) => form.elements.namedItem(field).value.trim());

  /* 컴퓨터에서는 플레이어나 카세트 오른쪽, 휴대폰에서는 화면 아래 */
  const place = () => {
    if (box.hidden) return;
    if (ROOM.clientWidth <= 700 || !ROOM.classList.contains('live')) {
      box.style.left = box.style.top = '';
      return;
    }
    if (folded()) {
      box.style.left = `${beside.matches ? Math.min(ROOM.clientWidth - box.offsetWidth - 24, Site.ending.PLAYER.side) : (ROOM.clientWidth - box.offsetWidth) / 2}px`;
      box.style.top = '';
      return;
    }
    box.style.left = `${Math.min(ROOM.clientWidth - box.offsetWidth - 24, Site.ending.PLAYER.side)}px`;
    const roof = greeting() && beside.matches ? 68 : 16;   // 인사 화면에서는 이름표와 토글, 메뉴가 그대로 떠 있으니 그 아래에
    box.style.top = `${Math.max(roof, (ROOM.clientHeight - box.offsetHeight) / 2)}px`;
  };
  /* 방문자가 다른 장면으로 떠난 뒤라면 빈칸을 잡지 않는다. 잡으면 화면이 이리로 끌려온다 */
  const open = (near = true, from = $('write')) => {
    if (form.dataset.state === 'sent') form.querySelector('.form-again').click();   // 보내고 나서 다시 열면 인사 대신 다시 쓸 칸을 편다(js/features/contact-form.js)
    back = from;
    /* 창 위의 세 줄은 방문자가 고른 카세트의 색 */
    [MAKE.st.tape, MAKE.st.reel, MAKE.st.label].forEach((color, i) => box.style.setProperty(`--m${i + 1}`, PALETTE.hex(color)));
    fold(false);
    box.hidden = false;
    $('write').hidden = true;
    place();
    if (near && matchMedia('(hover: hover) and (pointer: fine)').matches) form.elements.namedItem('name').focus({ preventScroll: true });
  };
  const close = () => {
    if (!ROOM.classList.contains('live')) return;   // 카세트를 못 그린 화면에서는 이 창이 전부이니 닫지 않는다
    box.hidden = true;
    fold(false);
    $('write').hidden = false;
  };
  /* 메일 제목에 카세트의 문구를 넣는다 */
  const about = (text) => {
    form.dataset.subject = `{name}님의 카세트 "${text}"`;
  };

  /* 인사 화면에 서 있으면 저절로 뜬다. 초점과 자판은 건드리지 않는다. 다른 데로 가면 물러난다 */
  const appear = () => {
    if (beside.matches && !shut) {
      open(false, $('take'));
      return;
    }
    [MAKE.st.tape, MAKE.st.reel, MAKE.st.label].forEach((color, i) => box.style.setProperty(`--m${i + 1}`, PALETTE.hex(color)));
    fold(true);
    box.hidden = false;
    place();
  };
  const tick = (gap) => {
    if (!greeting()) { stood = 0; return; }
    if (!Site.ending.PLAYER.come) {
      stood = 0;
      if (folded() || (!box.hidden && !writing())) close();
      return;
    }
    if (!box.hidden || form.dataset.state === 'sent') return;
    stood += gap;
    if (stood > WAIT) appear();
  };
  /* 닫으면 다시 열 수 있는 단추로 초점을 돌려준다. 인사 화면에서는 사라지지 않고 아래로 접힌다 */
  const leave = () => {
    if (greeting() && form.dataset.state !== 'sent') {
      shut = true;
      fold(true);
      place();
      $('close').focus({ preventScroll: true });
      return;
    }
    close();
    back?.focus({ preventScroll: true });
  };
  box.addEventListener('click', ({ target }) => {
    if (folded()) {
      Site.ending.SOUND.click();
      shut = false;
      open(true, $('take'));
      /* 눕힌 휴대폰에서는 창이 화면보다 길다. 이름 칸부터 보이게, 위쪽 단추들 아래로 창의 윗변을 데려온다. 장면의 윗변을 넘어가면 앞 장면으로 돌아가니 거기까지만 */
      const roof = ROOM.getBoundingClientRect().top;
      const over = Math.max(roof, roof + box.offsetTop - 68);
      if (over < 0) scrollBy({ top: over, behavior: 'instant' });
    } else if (target.closest('#end-close')) leave();
  });
  beside.addEventListener('change', () => { if (greeting() && !box.hidden && !writing()) close(); });   // 창 크기가 바뀌면 맞는 모양으로 다시 뜬다
  $('write').addEventListener('click', () => {
    open();
    form.elements.namedItem('name').focus({ preventScroll: true });
  });
  addEventListener('keydown', (event) => {
    /* 카세트를 못 그려 창만 남은 화면에서는 다시 여는 단추가 없으니 닫지 않는다 */
    if (event.key !== 'Escape' || box.hidden || folded() || !ROOM.classList.contains('live')) return;
    if (document.body.dataset.section === ROOM.id) leave();
    else close();                           // 다른 장면을 보고 있으면 초점은 거기에 둔다
  });
  new ResizeObserver(place).observe(box); // 오류 문구나 보낸 뒤의 문구로 창이 길어지면 자리를 다시 잡는다
  return {
    open,
    close,
    /* 카세트 옆에 펼쳐 놓나. 그러면 카세트가 그 자리를 비워 준다(player.js의 fit) */
    get beside() { return beside.matches; },
    get shown() { return !box.hidden && !folded(); },
    /* 저절로 떠 있을 뿐 방문자가 아직 손대지 않았나. 그동안에는 "카세트 챙겨가기"로 빛이 계속 흐른다(lead.js) */
    get quiet() { return box.hidden || folded() || (!writing() && !box.contains(document.activeElement)); },
    tick,
    place,
    about,
    /* 적어 둔 글이 있고 아직 보내지 않았나 */
    get writing() { return writing(); }
  };
})();
