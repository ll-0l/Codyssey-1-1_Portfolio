/* Download: 누르면 JPG, PNG, GIF 가운데 고르는 창이 열리고, 고르면 그 자리에서 만들어 저장한다 */
(() => {
  'use strict';
  const { SAVE, SOUND } = Site.ending;
  const $ = (id) => document.getElementById(`end-${id}`);
  const button = $('save');
  const label = button.querySelector('span');
  const icon = button.querySelector('i');
  const box = $('kinds');
  const tiles = [...box.querySelectorAll('button')];
  const told = $('saved');
  let timer = 0;
  let busy = false;
  let turn = 0;

  const face = (text, name) => {
    label.textContent = text;
    icon.className = `ui-icon i-${name}`;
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

  /* ---------- 만들어서 저장하기 ---------- */
  Site.ending.keep = async (name, data) => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(data);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  };
  const take = async (kind) => {
    if (busy) return;
    busy = true;
    shut(true);
    SOUND.click();
    button.setAttribute('aria-busy', 'true');
    face('만드는 중', 'reel');
    told.className = 'end-off';
    told.textContent = `${kind.toUpperCase()} 그림을 만들고 있어요.`;
    let end = ['Download', 'download', ''];
    try {
      await new Promise((resolve) => setTimeout(resolve, 60));
      const data = await SAVE.make[kind]((part) => {
        label.textContent = `만드는 중 ${Math.round(part * 100)}%`;
      });
      await Site.ending.keep(`my-cassette.${kind}`, data);
      end = ['Download', 'check', `my-cassette.${kind} 그림을 저장했어요.`];
    } catch (error) {
      if (error?.code === 'declined') end[2] = '저장을 취소했어요.';
      else {
        console.warn('저장하지 못했어요:', error);
        end = ['다시 저장하기', 'download', '저장하지 못했어요. 한 번 더 눌러 주세요.'];
        told.className = 'end-note';
      }
    }
    button.removeAttribute('aria-busy');
    face(end[0], end[1]);
    told.textContent = end[2];
    busy = false;
    setTimeout(
      () => {
        if (busy) return;
        face('Download', 'download');
        told.className = 'end-off';
      },
      end[1] === 'check' || !end[2] ? 2600 : 6000
    );
  };

  button.addEventListener('click', () => {
    if (busy) return;
    SOUND.tick();
    if (box.hidden) open();
    else shut();
  });
  tiles.forEach((tile) => tile.addEventListener('click', () => take(tile.dataset.kind)));
  document.addEventListener('pointerdown', ({ target }) => {
    if (!box.contains(target) && !button.contains(target)) shut();
  });
  addEventListener('keydown', ({ key }) => {
    if (key === 'Escape' && !box.hidden) shut(true);
  });
  box.addEventListener('focusout', ({ relatedTarget: to }) => {
    if (to && !box.contains(to) && to !== button) shut();
  });
  $('insert').addEventListener('click', () => shut());
})();
