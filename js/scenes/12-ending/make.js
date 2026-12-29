/* 꾸미기: 라벨에 바로 문구를 쓰고, 카세트의 부품을 누르면 그 부품의 색을 고를 수 있다 */
Site.ending.MAKE = (() => {
  'use strict';
  const { PALETTE, SONGS, SOUND, LABEL, CASSETTE } = Site.ending;
  const ROOM = document.getElementById('contact');
  const $ = (id) => document.getElementById(`end-${id}`),
    who = $('who'),
    box = $('tape'),
    KEYS = ['tape', 'reel', 'label', 'shell', 'art', 'font', 'ink'];
  const st = { text: who.value, tape: 'candy', reel: 'lime', label: 'cream', shell: 'clear', art: 'ring', font: 'pen', ink: 'night', song: 'winter' };
  /* "글씨"에 놓는 문구 칸. 라벨에 바로 쓰는 것과 늘 같은 글을 보여 준다. 한 번만 만들어 두고 옮겨 놓아야 한글을 쓰다 끊기지 않는다 */
  const say = Object.assign(document.createElement('input'), { id: 'end-say', type: 'text', maxLength: who.maxLength, value: who.value, placeholder: '카세트에 쓸 문구', autocomplete: 'off', spellcheck: false, enterKeyHint: 'done' });
  say.setAttribute('aria-label', '카세트에 쓸 문구');
  say.setAttribute('autocapitalize', 'off');
  const write = (text) => {
    st.text = text;
    [who, say].forEach((field) => { if (field.value !== text) field.value = text; });
  };
  let part = 'song',
    turn = 0,
    tok = 0;
  /* 글씨체를 다 받은 뒤에 라벨을 그린다 */
  const paint = () => {
    const k = ++tok;
    Site.ending.MAIL.about(st.text);
    return LABEL.fonts(st).then(() => {
      if (k !== tok || !CASSETTE.ready) return;
      CASSETTE.paint(st);
      const m = LABEL.last,
        s = box.style;
      s.setProperty('--x0', m.x0 + 0.5);
      s.setProperty('--tw', m.w);
      s.setProperty('--fs', m.size);
      box.classList.toggle('tight', m.end + 9 > m.x0 + m.w);
      s.setProperty('--end', m.end);     // 글이 끝나는 자리. 깜박이는 커서와 연필이 그 뒤에 선다
      s.setProperty('--ink', PALETTE.hex(st.ink));
      who.style.fontFamily = m.font;
    });
  };
  /* 주소에 담아 온 모습을 입힌다. 주소는 누구나 고칠 수 있으니 목록에 있는 값과 색만 받는다 */
  const wear = (data) => {
    const color = (list) => (v) => Object.hasOwn(list, v) || /^#[0-9a-f]{6}$/i.test(v);
    const one = (list) => (v) => Object.hasOwn(list, v);
    const { C, SHELL, ART, FONT } = PALETTE;
    Object.entries({ tape: color(C), reel: color(C), label: color(C), ink: color(C), shell: color(SHELL), art: one(ART), font: one(FONT), song: one(SONGS) })
      .forEach(([k, fits]) => { if (fits(String(data[k]))) st[k] = String(data[k]); });
    if (typeof data.text === 'string') write(data.text.slice(0, who.maxLength));
    paint();
    opts();
  };
  const el = (t, c, f) => {
    const e = document.createElement(t);
    if (c) e.className = c;
    if (f) f(e);
    return e;
  };
  const set = (k, v) => {
    st[k] = v;
    SOUND.tick();
    paint();
    opts();
  };
  const press = (b, on) => b.setAttribute('aria-pressed', on);
  const swatch = (k, id, hex, name) =>
    el('button', 'ui-bead', (b) => {
      b.type = 'button';
      b.style.setProperty('--c', hex);
      b.setAttribute('aria-label', name);
      press(b, st[k] === id);
      b.addEventListener('click', () => set(k, id));
    });
  /* 목록에 없는 색은 직접 고른다 */
  const any = (k) =>
    el('label', 'ui-bead end-any', (l) => {
      const own = st[k][0] === '#';
      if (own) l.style.setProperty('--c', st[k]);
      l.setAttribute('aria-pressed', own);
      const i = el('input');
      i.type = 'color';
      i.setAttribute('aria-label', '다른 색');
      i.value = PALETTE.hex(st[k]);
      i.addEventListener('input', () => {
        st[k] = i.value;
        l.setAttribute('aria-pressed', true);
        paint();
      });
      l.append(i);
    });
  const colors = (k) =>
    el('div', 'end-row end-hue', (r) => {
      (k === 'shell'
        ? Object.entries(PALETTE.SHELL).map(([id, [h, n]]) => [id, h, n])
        : Object.entries(PALETTE.C).map(([id, h]) => [id, h, PALETTE.NAME[id]])
      ).forEach(([id, h, n]) => r.append(swatch(k, id, h, n)));
      r.append(any(k));
    });
  /* 노래: 고르면 그 자리에서 들려주고 릴이 돈다. 나오고 있는 노래를 누르면 멈춘다 */
  const listen = (id) => {
    const again = Site.music.song === id && Site.music.sounding;
    /* 문구를 손대지 않았으면 라벨도 고른 노래의 이름을 따라간다 */
    if (st.text === `${SONGS[st.song].name} 믹스`) {
      write(`${SONGS[id].name} 믹스`);
      paint();
    }
    st.song = id;
    SOUND.click();
    if (again) Site.music.hold();         // 멈추면 배경음악 없이 조용하다
    else Site.music.play(id);
    Site.music.deck(id);
    opts();
  };
  const songs = () => {
    const now = SONGS[st.song];
    return [
      el('div', 'end-row', (r) =>
        Object.entries(SONGS).forEach(([id, { name }]) =>
          r.append(
            el('button', 'ui-chip end-song', (b) => {
              b.type = 'button';
              b.dataset.song = id;
              b.dataset.soundKey = '';
              b.append(el('span', 'end-reel', (i) => i.setAttribute('aria-hidden', 'true')), name);
              press(b, st.song === id);
              b.classList.toggle('turning', Site.music.song === id);
              b.addEventListener('click', () => listen(id));
            })
          )
        )
      ),
      el('p', 'end-mood', (p) => {
        p.textContent = now.mood;
        p.setAttribute('role', 'status');
      })
    ];
  };
  document.addEventListener('site:sound', ({ detail }) => {
    if (ROOM.dataset.step === 'make') CASSETTE.play(Boolean(detail.song));
    $('opts').querySelectorAll('.end-song').forEach((b) => b.classList.toggle('turning', b.dataset.song === detail.song));
    if (detail.failed) $('opts').querySelector('.end-mood')?.replaceChildren('노래를 받지 못했어요. 한 번 더 눌러 주세요.');
  });
  const opts = () => {
    const o = $('opts'),
      f = document.activeElement && o.contains(document.activeElement) ? [...o.querySelectorAll('button,input')].indexOf(document.activeElement) : -1;
    o.textContent = '';
    if (part === 'song') o.append(...songs());
    if (part === 'text')
      o.append(
        el('div', 'end-words', (r) => r.append(el('i', 'end-nib', (i) => i.setAttribute('aria-hidden', 'true')), say)),
        el('div', 'end-row', (r) =>
          Object.entries(PALETTE.FONT).forEach(([id, [f2, k, n]]) =>
            r.append(
              el('button', 'ui-chip end-face', (b) => {
                b.type = 'button';
                b.textContent = id === 'script' || id === 'thin' ? 'Mix' : '믹스';
                b.style.fontFamily = f2;
                b.setAttribute('aria-label', n);
                press(b, st.font === id);
                b.addEventListener('click', () => set('font', id));
              })
            )
          )
        )
      );
    if (part === 'label')
      o.append(
        el('div', 'end-row', (r) =>
          Object.entries(PALETTE.ART).forEach(([id, n]) =>
            r.append(
              el('button', 'ui-chip', (b) => {
                b.type = 'button';
                b.textContent = n;
                press(b, st.art === id);
                b.addEventListener('click', () => set('art', id));
              })
            )
          )
        )
      );
    if (part !== 'song') o.append(colors(part === 'text' ? 'ink' : part));
    if (f >= 0) {
      const b = o.querySelectorAll('button,input')[f];
      if (b) b.focus();
    }
  };
  /* 노래 고르기가 보이면 네 곡을 미리 받아 누르자마자 나오게 한다. 꾸미기를 열기 전에는 받지 않는다 */
  const stock = () => {
    if (part === 'song' && ROOM.classList.contains('made')) Site.music.stock([st.song, ...Object.keys(SONGS)]);
  };
  const show = (p) => {
    part = p;
    stock();
    [...$('parts').children].forEach((b) => press(b, b.dataset.p === p));
    opts();
  };
  Object.entries(PALETTE.PART).forEach(([p, n]) =>
    $('parts').append(
      el('button', '', (b) => {
        b.type = 'button';
        b.dataset.p = p;
        b.textContent = n;
        b.addEventListener('click', () => {
          SOUND.tick();
          show(p);
        });
      })
    )
  );
  [who, say].forEach((field) => {
    field.addEventListener('input', () => {
      write(field.value);
      box.classList.add('written');       // 바꿀 수 있는 것을 알았으니 커서는 그만 깜박인다
      SOUND.tick();
      paint();
    });
    field.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) field.blur();
    });
  });
  who.addEventListener('focus', () => show('text'));
  $('mix').addEventListener('click', () => {
    turn = (turn + 1) % PALETTE.MIX.length;
    PALETTE.MIX[turn].forEach((v, i) => {
      st[KEYS[i]] = v;
    });
    SOUND.click();
    /* 주사위가 폴짝 뛰어 한 바퀴 구른다 */
    if (!Site.calm.matches)
      $('mix').firstElementChild.animate(
        [
          { transform: 'none' },
          { transform: 'translateY(-5px) rotate(200deg)', offset: 0.45 },
          { transform: 'translateY(0) rotate(368deg)', offset: 0.82 },
          { transform: 'rotate(360deg)' }
        ],
        { duration: 520, easing: 'cubic-bezier(0.3, 0.6, 0.4, 1)' }
      );
    CASSETTE.kick(9);
    paint();
    opts();
  });
  /* 카세트 만지기: 부품을 누르면 고르고, 릴은 손으로 돌린다 */
  const mm = (e) => {
    const r = box.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width - 0.5) * 108, (0.5 - (e.clientY - r.top) / r.height) * 70.4];
  };
  const hit = (x, y) => {
    const d = Math.min(...[-21.25, 21.25].map((c) => Math.hypot(x - c, y + 1.2)));
    return Math.abs(x) < 41 && y > 10.5 && y < 27.5
      ? 'label'
      : d < 10.6
        ? 'reel'
        : d < 22.4
          ? 'tape'
          : Math.abs(x) < 50.2 && Math.abs(y) < 32
            ? 'shell'
            : null;
  };
  let drag = null;
  const ang = (x, y, c) => Math.atan2(y + 1.2, x - c);
  box.addEventListener('pointerdown', (e) => {
    if (ROOM.dataset.step !== 'make' || e.target === who || (e.pointerType === 'touch' && !ROOM.classList.contains('made'))) return;
    const [x, y] = mm(e),
      h = hit(x, y);
    if (!h) return;
    who.blur();
    SOUND.click();
    if (ROOM.classList.contains('made')) show(h);         // 꾸미기를 여는 첫 누르기는 고르는 것이 아니다. 노래부터 보인다
    if (h === 'reel' || h === 'tape') {
      const c = x < 0 ? -21.25 : 21.25;
      drag = { c, a: ang(x, y, c) };
      box.setPointerCapture(e.pointerId);
    }
  });
  box.addEventListener('pointermove', (e) => {
    const [x, y] = mm(e);
    if (drag) {
      const a = ang(x, y, drag.c);
      let d = a - drag.a;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      drag.a = a;
      drag.v = d;
      CASSETTE.turn(d);
      return;
    }
    if (e.pointerType === 'mouse' && ROOM.dataset.step === 'make') {
      box.style.cursor = hit(x, y) ? 'pointer' : '';
      $('tilt').style.transform = `rotateX(${y * 0.14}deg) rotateY(${x * 0.11}deg)`;
      CASSETTE.tip(x / 70, y / 50);
    }
  });
  ['pointerup', 'pointercancel'].forEach((t) =>
    box.addEventListener(t, () => {
      if (drag && drag.v) CASSETTE.kick(Math.max(-14, Math.min(14, drag.v * 60)));
      drag = null;
    })
  );
  box.addEventListener('pointerleave', () => {
    $('tilt').style.transform = '';
    CASSETTE.tip(0, 0);
  });
  /* 카세트의 자리를 잡을 때 쓴다. 가장 낮은 "노래"보다 지금 탭(now)과 가장 높은 "글씨"(text)가 얼마나 더 높은가 */
  const rise = () => {
    const now = part;
    const tall = (name) => {
      part = name;
      opts();
      return $('opts').offsetHeight;
    };
    const [song, text, here] = ['song', 'text', now].map(tall);
    return { now: here - song, text: Math.max(0, text - song) };
  };
  return { st, paint, wear, show, opts, rise, stock };
})();
