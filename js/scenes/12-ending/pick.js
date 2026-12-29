/* Download: 누르면 JPG(배경까지), PNG(카세트만), MP4(노래가 나오는 영상) 가운데 고르는 창이 열린다.
   고르면 그 자리에서 만들고, 다 되면 완성된 모습 아래에 저장하기와 공유하기가 나온다 */
(() => {
  'use strict';
  const { SAVE, SOUND, VIDEO, MAKE: { st, wear } } = Site.ending;
  const $ = (id) => document.getElementById(`end-${id}`);
  const button = $('save');
  const label = button.querySelector('span');
  const icon = button.querySelector('i');
  const box = $('kinds');
  const made = $('made');
  const look = $('look');
  const share = $('share');
  const told = $('saved');
  /* 영상을 담지 못하는 브라우저에는 소리 없는 GIF를 대신 내놓는다 */
  if (!VIDEO.able) {
    const tile = box.querySelector('[data-kind="mp4"]');
    tile.dataset.kind = 'gif';
    tile.querySelector('b').textContent = 'GIF';
    tile.querySelector('span').textContent = '릴이 빙글빙글';
  }
  const tiles = [...box.querySelectorAll('button')];
  const MAKE = { ...SAVE.make, mp4: VIDEO.make };
  const NAME = { jpg: '그림', png: '그림', gif: '그림', mp4: '영상' };
  let timer = 0;
  let busy = false;
  let turn = 0;
  let file = null;
  let url = '';

  const face = (text, name) => {
    label.textContent = text;
    icon.className = `ui-icon i-${name}`;
  };
  const note = (text, show) => {
    told.className = show ? 'end-note' : 'end-off';
    told.textContent = text;
  };

  /* ---------- 고르는 창 ---------- */
  const shut = (focus) => {
    if (box.hidden) return;
    box.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    clearInterval(timer);
    if (focus) button.focus();
  };
  const open = async () => {
    turn += 1;
    const mine = turn;
    button.setAttribute('aria-expanded', 'true');
    box.hidden = false;
    if (button.matches(':focus-visible')) tiles[0].focus();
    const next = await SAVE.small(...tiles.map((tile) => tile.querySelector('canvas')));
    if (mine !== turn || box.hidden || Site.isCalm()) return;
    clearInterval(timer);
    timer = setInterval(next, 125);
  };

  /* ---------- 완성된 창 ---------- */
  const clear = (focus) => {
    if (made.hidden) return;
    made.hidden = true;
    look.replaceChildren();
    URL.revokeObjectURL(url);
    file = null;
    if (focus) button.focus();
  };
  const show = (kind, blob) => {
    const ext = kind === 'mp4' ? VIDEO.ext : kind;
    file = new File([blob], `my-cassette.${ext}`, { type: blob.type });
    url = URL.createObjectURL(blob);
    const view = document.createElement(kind === 'mp4' ? 'video' : 'img');
    if (kind === 'mp4') Object.assign(view, { muted: true, loop: true, playsInline: true, autoplay: !Site.isCalm() });
    else view.alt = '완성된 카세트 그림';
    view.src = url;
    look.replaceChildren(view);
    look.dataset.kind = kind;
    let can = false;
    try { can = Boolean(navigator.canShare?.({ files: [file] })); } catch { /* 파일을 공유하지 못하는 브라우저 */ }
    share.hidden = !can;
    made.hidden = false;
    $('keep').focus({ preventScroll: true });
  };

  /* 미리보기 페이지처럼 저장하는 법이 다른 곳에서는 이 함수만 바꾼다 */
  Site.ending.keep = async (name, data) => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(data);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  };

  /* ---------- 앱 안의 화면: 꾸민 카세트를 들고 인터넷 앱으로 ---------- */
  const leave = (kind) => {
    shut(true);
    SOUND.click();
    note(`${Site.carry.app} 안에서는 파일을 저장할 수 없어서 인터넷 앱으로 옮겨요.`, true);
    Site.carry.out({ ...st, kind });
    setTimeout(() => {                    // 아직 여기라면 앱이 막은 것이다. 주소에 카세트가 담겨 있어 메뉴로 옮겨도 따라간다
      if (document.hidden) note('');
      else note('옮겨지지 않으면 오른쪽 위 메뉴에서 ‘다른 브라우저로 열기’를 눌러 주세요.', true);
    }, 2500);
  };

  /* ---------- 만들기 ---------- */
  const take = async (kind) => {
    if (busy) return;
    if (Site.carry.inside) {
      leave(kind);
      return;
    }
    busy = true;
    shut(true);
    SOUND.click();
    button.setAttribute('aria-busy', 'true');
    button.parentElement.classList.add('making');
    const doing = kind === 'mp4' ? '노래 담는 중' : '만드는 중';
    face(doing, 'reel');
    note(kind === 'mp4' ? '노래와 함께 영상을 담고 있어요.' : `${kind.toUpperCase()} 그림을 만들고 있어요.`);
    try {
      await new Promise((resolve) => setTimeout(resolve, 60));
      const blob = await MAKE[kind]((part) => {
        label.textContent = `${doing} ${Math.round(part * 100)}%`;
      });
      show(kind, blob);
      note(`${NAME[kind]}이 완성됐어요.`);
    } catch (error) {
      console.warn('만들지 못했어요:', error);
      note(`${NAME[kind]}을 만들지 못했어요. 한 번 더 눌러 주세요.`, true);
      setTimeout(() => { if (!busy) note(''); }, 6000);
    }
    face('Download', 'download');
    button.removeAttribute('aria-busy');
    button.parentElement.classList.remove('making');
    busy = false;
  };

  button.addEventListener('click', () => {
    if (busy) return;
    SOUND.tick();
    clear();
    if (box.hidden) open();
    else shut();
  });
  tiles.forEach((tile) => tile.addEventListener('click', () => take(tile.dataset.kind)));
  $('keep').addEventListener('click', async () => {
    SOUND.click();
    try {
      await Site.ending.keep(file.name, file);
      note(`${file.name} 파일을 저장했어요.`);
    } catch (error) {
      if (error?.code !== 'declined') note('저장하지 못했어요. 한 번 더 눌러 주세요.', true);
    }
  });
  share.addEventListener('click', async () => {
    SOUND.click();
    try {
      await navigator.share({ files: [file], title: '내가 꾸민 카세트' });
    } catch (error) {
      if (error.name !== 'AbortError') note('공유하지 못했어요. 저장한 뒤 보내 주세요.', true);
    }
  });
  $('undo').addEventListener('click', () => clear(true));
  document.addEventListener('pointerdown', ({ target }) => {
    if (box.contains(target) || made.contains(target) || button.contains(target)) return;
    shut();
    clear();
  });
  addEventListener('keydown', ({ key }) => {
    if (key !== 'Escape') return;
    shut(true);
    clear(true);
  });
  box.addEventListener('focusout', ({ relatedTarget: to }) => {
    if (to && !box.contains(to) && to !== button) shut();
  });
  const fold = () => {
    shut();
    clear();
  };
  $('insert').addEventListener('click', fold);
  document.getElementById('contact').addEventListener('site:greet', fold);

  /* 앱 안의 화면에서 들고 온 카세트: 같은 모습으로 꾸미기를 열고, 고른 그림은 바로 만든다. 영상은 노래를 틀어야 해서 한 번 눌러야 한다 */
  const { kept } = Site.carry;
  if (kept) {
    wear(kept);
    document.getElementById('contact').addEventListener('site:cassette', () => {
      Site.ending.PLAYER.grow();
      if (Site.carry.inside) return;
      if (['jpg', 'png'].includes(kept.kind)) take(kept.kind);
      else {
        open();
        note('이제 저장할 수 있어요. MP4를 눌러 주세요.');
      }
    }, { once: true });
  }
})();
