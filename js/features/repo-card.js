/* 저장소 하나를 카세트 HTML로 바꾼다. 모양을 바꾸려면 이 파일과 css/features/repos.css만 갈아 끼우면 된다 */
(() => {
  'use strict';
  const { escapeHtml } = Site;
  /* 릴은 배경이 아니라 진짜 그림(img)으로 넣고 decoding="sync"를 적는다. 사파리는 큰 배경 그림을 나중에 풀어,
     카세트가 뒤집히며 크기가 바뀔 때마다 릴이 비었다가 나타날 수 있다. sync면 그림을 다 풀기 전에는 화면을 넘기지 않는다 */
  const REELS = { TypeScript: 'ts', JavaScript: 'js', Python: 'py', HTML: 'html', CSS: 'css' };
  const HOME = new URL('../../images/features/', document.currentScript.src).href;
  const reel = (language, time) => `${HOME}reel-${time}-${REELS[language] ?? 'etc'}.webp`;
  const time = () => (Site.theme?.dark ? 'night' : 'day');
  const SIDES = { l: '왼쪽', r: '오른쪽' };
  /* 꾸미는 그림이라 화면 낭독기가 저장소 이름을 읽을 때 섞이지 않게 묶음째 숨긴다 */
  const hubs = (language) => Object.entries(SIDES).map(([side, name]) => {
    const half = `<i><img src="${reel(language, time())}" alt="카세트 ${name} 릴" decoding="sync" draggable="false"></i>`;
    return `<span class="hub ${side}" aria-hidden="true">${half.repeat(2)}</span>`;
  }).join('');
  const LONG = 26;                            // 이름이 이보다 길면 라벨 글자를 줄인다

  const dateOf = (iso) => String(iso ?? '').slice(0, 10).replaceAll('-', '.');
  /* GitHub 주소만 링크로 쓴다 */
  const linkOf = (url) => (String(url).startsWith('https://github.com/') ? escapeHtml(url) : 'https://github.com/');

  /* 카세트 몸통. 이름은 라벨에 적는다. 불러오는 중에는 라벨이 빈 카세트 */
  const shell = (repo) => {
    if (!repo) return `<span class="shell" aria-hidden="true">${hubs()}</span>`;
    const { name, url, language } = repo;
    return `
      <a class="shell" href="${linkOf(url)}" target="_blank" rel="noopener">
        ${hubs(language)}<h4 class="label${name.length > LONG ? ' long' : ''}">${escapeHtml(name)}</h4>
      </a>`;
  };

  /* 설명, 언어, 별, 마지막으로 고친 날 */
  const words = ({ description, language, stars, pushedAt }, order = '') => `
    ${description ? `<p class="about">${escapeHtml(description)}</p>` : ''}
    <p class="meta">
      ${language ? `<span>${escapeHtml(language)}</span>` : ''}
      ${stars > 0 ? `<span aria-label="별 ${Number(stars)}개">★ ${Number(stars)}</span>` : ''}
      <time datetime="${escapeHtml(pushedAt)}">${escapeHtml(dateOf(pushedAt))}</time>
      ${order ? `<span class="order">${escapeHtml(order)}</span>` : ''}
    </p>`;

  /* 격자에 놓이는 카드 하나 */
  const card = (repo) => `
    <li class="tape" data-key="${escapeHtml(repo.name)}" data-lang="${escapeHtml(repo.language)}">
      <article>${shell(repo)}${words(repo)}</article>
    </li>`;

  /* 릴 그림을 미리 받아 둔다. 새 카세트가 돌아 나올 때 그림이 이미 있어야 릴이 비어 보이지 않는다.
     kept에 쥐고 있어야 브라우저가 기억을 비울 때도 남는다. 지금 화면(낮이나 밤)의 그림을 다 받으면 끝나고, 다른 쪽은 이어서 받는다 */
  const PATIENCE = 1500;                      // 느린 곳에서는 이만큼만 기다리고 목록부터 보여 준다
  const kept = new Map();
  const picture = (src) => {
    if (!kept.has(src)) kept.set(src, Object.assign(new Image(), { src }));
    return kept.get(src).decode().catch(() => kept.delete(src));
  };
  const keep = async (repos) => {
    const get = (part) => Promise.all([...new Set([`${HOME}tape-${part}.webp`, ...repos.map(({ language }) => reel(language, part))])].map(picture));
    const [now, other] = Site.theme?.dark ? ['night', 'day'] : ['day', 'night'];
    const seen = get(now);
    seen.then(() => get(other));
    await Promise.race([seen, new Promise((done) => { setTimeout(done, PATIENCE); })]);
  };

  /* 낮밤이 바뀌면 놓여 있는 릴의 그림도 바꾼다 */
  document.addEventListener('site:theme', () => {
    document.querySelectorAll('.hub img').forEach((img) => { img.src = img.src.replace(/reel-(day|night)-/, `reel-${time()}-`); });
  });

  Site.repoCard = { shell, words, card, dateOf, keep };
})();
