/* 플레이어: 꾸민 카세트를 넣으면 문이 닫히고, 재생 단추가 눌리고, 릴이 돈다.
   재생 단추 click → .playing이 바뀜 → 릴, 숫자, 노래가 함께 멈추거나 이어진다. 정지 단추는 멈추기만 한다 */
Site.ending.PLAYER = (() => {
  'use strict';
  const { SOUND, CASSETTE, MAIL, MAKE } = Site.ending;
  const ROOM = document.getElementById('contact');
  const $ = (id) => document.getElementById(`end-${id}`),
    tape = $('tape'),
    A = $('deckB'),
    B = $('deckT'),
    axes = $('axes'),
    keys = $('keys'),
    still = Site.calm.matches;
  let u = 1,
    u0 = 1,
    k = 1,
    home = [0, 0],
    first = [0, 0],
    seat = [0, 0],
    deck = [0, 0],
    away = 0,
    seen = false,
    come = false,
    run = 0,
    n = 0,
    pose = { p: 0, x: 0, y: 0, s: 1, l: 3.4 };
  const wait = (ms) => new Promise((r) => setTimeout(r, still ? 0 : ms));
  /* 화면 크기에 맞춰 카세트와 플레이어의 자리를 잡는다 */
  const fit = () => {
    const W = ROOM.clientWidth,
      H = ROOM.clientHeight,
      head = 60,
      tall = W < 760,
      low = tall || H < 820,
      g = $('gift'),
      rise = MAKE.rise(),
      top = $('panel').offsetTop + rise.now - Math.max(low ? 26 : 36, rise.text + 14),   // 문구 칸이 있는 "글씨"가 가장 높다. 어느 탭에서 재도 같은 자리에 서게 미리 비워 둔다
      sky = 60 + (tall ? 16 : low ? 24 : 36),
      text = g.offsetTop + g.offsetHeight + (low ? 24 : 40);
    /* 꾸미는 동안의 크기: 메뉴 아래부터 조작판 위까지 크게 쓴다 */
    u = Math.min((W - 22) / 101, (top - sky) / 66, 11.6);
    home = [W / 2, Math.min(top - 33 * u, sky + (top - sky) * 0.62)];
    /* 처음 화면: 가로는 문구와 두 단추 사이에 작게 놓는다. 세로는 문구와 카세트를 한 묶음으로 가깝게 붙여 메뉴와 단추 사이에 두고, 해와 달은 문구 위 하늘에 띄운다 */
    const foot = home[1] + 33 * u,
      long = W < H,
      gap = W < 700 ? 34 : 52,
      room = $('start').offsetTop - 60 - g.offsetHeight - gap;
    u0 = Math.min(u * 0.82, long ? (room - 110) / 66 : (foot - text) / 66);
    if (MAIL.beside && !long) u0 = Math.min(u0, (W / 2 - 440) / 50.5);        // 오른쪽에 뜨는 메일 창이 카세트를 덮지 않게
    const say = 60 + (room - 66 * u0) * 0.39;
    first = [W / 2, long ? say + g.offsetHeight + gap + 33 * u0 : foot - 33 * u0];
    ROOM.classList.toggle('long', long);
    ROOM.style.setProperty('--say-y', Math.round(say) + 'px');
    const dy = first[1] + 33 * u0 - foot;
    /* 꺼내기와 메일 쓰기 단추는 플레이어 오른쪽에 놓고, 자리가 모자라면 플레이어를 줄여 그 아래에 놓는다 */
    k = Math.min((H - head - 24) / 182, 5.2);
    const under = tall || W - k * 139 < 376;
    const lane = W < 441 && document.querySelector('[data-top]') ? 44 : 0;     // 평가용의 맨 위로 버튼이 단추 바로 위에 설 자리(css/features/scroll.css)
    if (under) k = Math.min((W - 8) / 140, (H - head - 78 - lane) / 187, 5.2);
    deck = [tall ? W / 2 : Math.max(Math.min(W * 0.36, W - 468 - k * 67), k * 72 + 10), under ? k * 95 + head - 4 : head + (H - head) / 2 - 4];
    seat = [deck[0], deck[1] - 44 * k];
    away = H - deck[1] + k * 100;
    ROOM.style.setProperty('--edge', Math.round(first[1] + u0 * 23.5) + 'px');
    ROOM.style.setProperty('--dy', -dy + 'px');
    ROOM.style.setProperty('--u', u + 'px');
    ROOM.style.setProperty('--k', k + 'px');
    CASSETTE.size(u * 108 * Math.min(3, devicePixelRatio || 1));
    ROOM.style.setProperty('--ax', under ? `${deck[0]}px` : `${Math.min(W - 218, deck[0] + k * 67 + 250)}px`);
    place();
  };
  const place = () => {
    const made = ROOM.classList.contains('made'),
      [x, y] = pose.at === 'seat' ? seat : made ? home : first,
      s = pose.at === 'seat' ? k / u : made ? 1 : u0 / u,
      z = pose.at === 'seat' ? pose.up || 0 : 0;
    tape.style.transform = `translate(${x - u * 54}px,${y - u * 35.2 - z * k * 16}px) scale(${s * (1 + z * 0.1)})`;
    tape.style.setProperty('--lift', pose.at === 'seat' ? (z ? 9 * z : 0.25) : 3.4);
    [A, axes, B, keys].forEach((d) => {
      d.style.transform = `translate(${deck[0] - k * 70}px,${deck[1] - k * 95 + (pose.deck ? 0 : away)}px)`;
    });
  };
  const ease = (d, ms, c) => {
    [tape, A, axes, B, keys].forEach((e) => {
      e.style.transition = still ? 'none' : `transform ${ms}ms ${c}`;
    });
    d();
    place();
    return wait(ms);
  };
  /* 챙겨가기를 누르거나 카세트를 만지면 문구가 물러나고, 카세트가 커지고, 꾸미기 도구가 올라온다 */
  const ready = () => {
    const on = ROOM.dataset.step === 'make',
      made = ROOM.classList.contains('made');
    $('start').inert = !on || made;
    $('panel').inert = !on || !made;
  };
  const grow = async () => {
    if (ROOM.classList.contains('made') || ROOM.dataset.step !== 'make') return;
    const me = ++run;
    MAIL.close();
    ROOM.classList.add('made');
    MAKE.stock();
    ready();
    set();
    await ease(() => {}, 760, 'cubic-bezier(.3,1.25,.4,1)');
    if (me === run)
      [tape, A, axes, B, keys].forEach((e) => {
        e.style.transition = '';
      });
  };
  tape.addEventListener('click', grow);
  $('who').addEventListener('input', grow);
  $('take').addEventListener('click', () => {
    SOUND.click();
    grow();
    $('parts').querySelector('[aria-pressed=true]').focus({ preventScroll: true });
  });
  /* 릴과 숫자, 재생 단추의 눌린 모습은 .playing 하나를 따른다 */
  const reel = (on) => {
    ROOM.classList.toggle('playing', on);
    $('play').setAttribute('aria-pressed', on);
    CASSETTE.play(on);
  };
  const halt = () => {
    SOUND.click();
    reel(false);
    Site.music.hold();
  };
  $('play').addEventListener('click', () => {
    if (ROOM.classList.contains('playing') && Site.music.sounding) {
      halt();
      return;
    }
    SOUND.click();                        // 멈춰 있거나, 도는데 소리가 안 나고 있었으면 노래를 튼다
    reel(true);
    Site.music.press(MAKE.st.song);
  });
  $('stop').addEventListener('click', halt);
  const insert = async () => {
    const me = ++run;
    MAIL.close();
    ROOM.dataset.step = 'play';
    Site.music.deck('');
    $('tilt').style.transform = '';
    SOUND.click();
    ready();
    $('who').blur();
    CASSETTE.play(false);
    Site.music.ready(MAKE.st.song);
    await ease(
      () => {
        pose = { at: 'seat', up: 1, deck: true };
      },
      1050,
      'cubic-bezier(.55,.05,.2,1)'
    );
    if (me !== run) return;
    await ease(
      () => {
        pose.up = 0;
      },
      260,
      'cubic-bezier(.5,0,.9,.6)'
    );
    if (me !== run) return;
    SOUND.seat();
    ROOM.classList.add('seated');
    await wait(260);
    if (me !== run) return;
    ROOM.classList.add('shut');
    await wait(470);
    if (me !== run) return;
    SOUND.shut();
    await wait(420);
    if (me !== run) return;
    SOUND.click();
    n = 0;
    reel(true);
    keys.inert = false;
    if (come) Site.music.back(MAKE.st.song);
    await wait(1000);
    if (me !== run) return;
    MAIL.open(come);
    $('after').hidden = false;
  };
  const eject = async () => {
    const me = ++run;
    MAIL.close();
    $('after').hidden = true;
    SOUND.click();
    keys.inert = true;
    reel(false);
    Site.music.hold();
    await wait(220);
    if (me !== run) return;
    ROOM.classList.remove('shut');
    SOUND.shut();
    await wait(480);
    if (me !== run) return;
    ROOM.classList.remove('seated');
    await ease(
      () => {
        pose.up = 1;
      },
      260,
      'cubic-bezier(.1,.5,.4,1)'
    );
    if (me !== run) return;
    ROOM.dataset.step = 'make';
    ready();
    set();
    Site.music.stop();
    await ease(
      () => {
        pose = { at: 'home', deck: false };
      },
      900,
      'cubic-bezier(.55,.05,.2,1)'
    );
    if (me === run)
      [tape, A, axes, B, keys].forEach((e) => {
        e.style.transition = '';
      });
  };
  /* 12번에 다 왔는지(come). 11→12 이음 동안에는 12번이 벌써 11번 위에 겹쳐 있어, 카세트가 다 뒤집힌 뒤부터 온 것으로 본다.
     떠나면 노래는 멎고 배경음악으로 돌아간다. 카세트를 꽂아 둔 채 돌아오면 고른 노래가 다시 나오고, 정지해 두었으면 조용하다 */
  const look = () => {
    const near = seen && document.body.dataset.section === ROOM.id;
    const now = near && (come || !Site.ending.FLIP?.turning);
    if (now === come) return;
    come = now;
    if (!come) {
      set();
      Site.music.stop();
    } else if (ROOM.classList.contains('playing')) Site.music.back(MAKE.st.song);
    else if (!keys.inert) Site.music.hold();
    else set();
  };
  const here = (on) => {
    seen = on;
    look();
  };
  /* 꾸미기를 시작하기 전까지는 배경음악이 이어진다. 꾸미는 동안에는 골라 둔 노래가 그 자리에 나오고 릴이 돈다 */
  const set = () => Site.music.deck(come && ROOM.dataset.step === 'make' && ROOM.classList.contains('made') ? MAKE.st.song : '');
  /* 앞 장면으로 돌아가 서면 12번은 인사 화면으로 되돌려 둔다. 다시 내려오면 "끝까지 봐주셔서 감사해요!"부터 보인다.
     꾸민 색과 문구, 노래는 그대로다. 메일을 쓰던 중이면 플레이어와 메일 창을 그대로 둔다 */
  const greet = () => {
    const play = ROOM.dataset.step === 'play';
    if (MAIL.shown && MAIL.writing) return;
    MAIL.close();
    if (!play && !ROOM.classList.contains('made')) return;
    run += 1;                             // 하던 움직임이 있으면 거기서 그만둔다
    if (play) {
      $('after').hidden = true;
      keys.inert = true;
      reel(false);
      ROOM.classList.remove('seated', 'shut');
      ROOM.dataset.step = 'make';
    }
    ROOM.classList.remove('made');
    pose = { at: 'home', deck: false };
    [tape, A, axes, B, keys].forEach((e) => { e.style.transition = ''; });
    place();
    ready();
    MAKE.show('song');
    ROOM.dispatchEvent(new Event('site:greet'));   // 열어 둔 Download 창도 닫는다(pick.js)
  };
  /* 창 크기가 바뀌거나 스치듯 올라갔다 온 때에는 되돌리지 않게, 앞 장면에 잠깐 서 있는지 본다. 카세트가 뒤집히는 중이거나 저장하는 중이면 끝나기를 기다린다 */
  const AWAY = 150;
  let gone = 0;
  let met = false;                        // 12번에 와 본 적이 있나. 오기 전에 들고 온 카세트(carry.js)를 미리 펼쳐 둔 것은 건드리지 않는다
  const leave = () => {
    clearTimeout(gone);
    if (!met || document.body.dataset.section === ROOM.id) return;
    gone = setTimeout(() => {
      if (document.hidden || Site.stage.sizing || ROOM.classList.contains('turning') || $('acts').classList.contains('making')) leave();
      else greet();
    }, AWAY);
  };
  document.addEventListener('site:section', () => { met = met || come; look(); leave(); });   // js/features/nav.js가 지금 장면을 알려 준다
  /* 숫자와 축은 릴을 따라 돈다 */
  const tick = (dt) => {
    look();                               // 이음이 끝난 첫 장에서 12번에 온 것을 안다
    if (!ROOM.classList.contains('seated')) return;
    const a = (-CASSETTE.angle * 180) / Math.PI;
    $('axA').style.transform = `rotate(${a}deg)`;
    $('axB').style.transform = `rotate(${a * 1.16}deg)`;
    if (ROOM.classList.contains('playing')) {
      n += dt * 1.4;
      $('count').textContent = String(Math.floor(n) % 1000).padStart(3, '0');
    }
  };
  ['insert', 'go'].forEach((id) => $(id).addEventListener('click', insert));
  $('back').addEventListener('click', eject);
  let W0 = 0;
  addEventListener('resize', () => {
    if (innerWidth === W0 && /INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) return;
    W0 = innerWidth;
    fit();
    MAIL.place();
  });
  return {
    set,
    fit,
    grow,
    ready,
    here,
    tick,
    insert,
    eject,
    /* 12번에 다 와 있나 */
    get come() {
      return come;
    },
    /* 메일 창이 설 왼쪽 끝: 플레이어에 넣은 뒤에는 플레이어 옆, 그 전에는 카세트 옆 */
    get side() {
      if (ROOM.dataset.step === 'play') return deck[0] + k * 67 + 56;
      return ROOM.classList.contains('made') ? home[0] + u * 50.5 + 28 : first[0] + u0 * 50.5 + 28;
    }
  };
})();
