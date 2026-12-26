/* 모든 기능이 함께 쓰는 바탕.
   이벤트가 store.set()으로 상태를 바꾸면, 구독한 render가 새 상태를 받아 화면을 그린다 (이벤트 → 상태 → 화면) */
const Site = {
  /* 기준값. 바꾸면 README의 표도 함께 고친다 */
  limits: { navStuck: 60, topButton: 300, reveal: 0.2 },

  /* 상태 하나를 맡는 저장소. 값이 정말 달라졌을 때만 구독자를 부른다 */
  createStore(initial) {
    let state = { ...initial };
    const readers = new Set();
    return {
      get state() { return state; },
      set(patch) {
        const before = state;
        const changed = Object.keys(patch).some((key) => !Object.is(before[key], patch[key]));
        if (!changed) return;
        state = { ...before, ...patch };
        readers.forEach((read) => read(state, before));
      },
      subscribe(read) {
        readers.add(read);
        read(state, null);                    // 구독하자마자 지금 상태로 한 번 그린다
        return () => readers.delete(read);
      }
    };
  },

  /* 브라우저 저장소. 사생활 보호 모드처럼 막혀 있어도 화면은 멈추지 않는다 */
  keep: {
    read(key, area = 'localStorage') {
      try { return window[area].getItem(key); } catch { return null; }
    },
    write(key, value, area = 'localStorage') {
      try { window[area].setItem(key, value); return true; } catch { return false; }
    }
  },

  /* 바깥에서 온 글자를 innerHTML에 넣기 전에 태그로 읽히지 않게 바꾼다 */
  escapeHtml(text) {
    const marks = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(text ?? '').replace(/[&<>"']/g, (mark) => marks[mark]);
  },

  /* 다른 파일에 알리기: document에서 'site:이름'으로 듣는다 */
  tell(name, detail) {
    document.dispatchEvent(new CustomEvent(`site:${name}`, { detail }));
  },

  /* 장면으로 갈 때 멈출 자리(스크롤 값). 첫 장면은 문서의 맨 위다.
     이야기 장면은 앞뒤가 겹쳐 붙어 있어서, 뼈대(Site.stage)가 있으면 그쪽이 아는 자리를 쓴다 */
  topOf(node) {
    if (node === document.querySelector('main > section')) return 0;
    return Site.stage?.top?.(node) ?? node.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(node).scrollMarginTop) || 0);
  },

  /* 움직임을 줄여 보여 줄지. js/features/motion.js가 방문자의 뜻까지 셈한 것으로 바꿔 놓는다 */
  calm: matchMedia('(prefers-reduced-motion: reduce)'),
  isCalm() {
    return Site.calm.matches;
  },

  /* 목록이 바뀔 때, 남는 것은 옛 자리에서 새 자리로 미끄러지고 새로 온 것은 떠오른다 */
  slide(list, change) {
    const place = () => new Map([...list.children].map((node) => [node.dataset.key, node.getBoundingClientRect()]));
    const before = place();
    change();
    if (Site.isCalm()) return;
    const ease = 'cubic-bezier(.2,.75,.2,1)';
    place().forEach(({ left, top }, key) => {
      const node = [...list.children].find((child) => child.dataset.key === key);
      const old = before.get(key);
      const from = old ? { translate: `${old.left - left}px ${old.top - top}px` } : { opacity: 0, translate: '0 24px' };
      node.animate([from, { opacity: 1, translate: '0 0' }], { duration: 520, easing: ease });
    });
  }
};

/* 스크립트가 켜져 있을 때만 나타나기 효과를 숨겨 둔다. 꺼져 있으면 모든 글이 그대로 보인다 */
document.documentElement.classList.add('js');
