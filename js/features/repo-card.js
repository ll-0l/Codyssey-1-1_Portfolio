/* 저장소 하나를 카세트 HTML로 바꾼다. 모양을 바꾸려면 이 파일과 css/features/repos.css만 갈아 끼우면 된다 */
(() => {
  'use strict';
  const { escapeHtml } = Site;
  const HUBS = ['l', 'r'].map((side) => `<span class="hub ${side}"><i></i><i></i></span>`).join('');
  const LONG = 26;                            // 이름이 이보다 길면 라벨 글자를 줄인다

  const dateOf = (iso) => String(iso ?? '').slice(0, 10).replaceAll('-', '.');
  /* GitHub 주소만 링크로 쓴다 */
  const linkOf = (url) => (String(url).startsWith('https://github.com/') ? escapeHtml(url) : 'https://github.com/');

  /* 카세트 몸통. 이름은 라벨에 적는다. 불러오는 중에는 라벨이 빈 카세트 */
  const shell = (repo) => {
    if (!repo) return `<span class="shell" aria-hidden="true">${HUBS}</span>`;
    const { name, url } = repo;
    return `
      <a class="shell" href="${linkOf(url)}" target="_blank" rel="noopener">
        ${HUBS}<h3 class="label${name.length > LONG ? ' long' : ''}">${escapeHtml(name)}</h3>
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

  Site.repoCard = { shell, words, card, dateOf };
})();
