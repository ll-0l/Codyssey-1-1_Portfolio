/* GitHub에서 저장소 목록을 가져온다. 화면은 모르고, 자료를 돌려주거나 오류를 던지기만 한다 */
(() => {
  'use strict';
  const USER = 'll-0l';
  const URL_HOME = `https://github.com/${USER}`;
  const URL_REPOS = `https://api.github.com/users/${USER}/repos`;
  const HIDE = 'portfolio-hidden';            // 이 토픽을 붙인 저장소는 목록에 넣지 않는다
  const FRESH = 10 * 60 * 1000;               // 10분 안의 새로고침은 받아 둔 목록을 쓴다 (인증 없는 요청은 한 시간에 60번)
  const BOX = 'github-repos';

  /* 받은 것 가운데 화면에 쓰는 것만 남긴다. 남의 저장소를 복사한 것(fork)은 뺀다 */
  const tidy = (list) => list
    .filter(({ fork, topics = [] }) => !fork && !topics.includes(HIDE))
    .map(({ id, name, description, language, stargazers_count: stars, pushed_at: pushedAt, html_url: url }) => ({
      id, name, description: description ?? '', language: language ?? '', stars, pushedAt, url
    }));

  const readBox = () => {
    try {
      const { time, repos } = JSON.parse(Site.keep.read(BOX, 'sessionStorage'));
      return Date.now() - time < FRESH && Array.isArray(repos) ? repos : null;
    } catch { return null; }
  };

  /* again: 받아 둔 목록이 있어도 새로 부른다 (다시 시도) */
  const fetchRepos = async ({ again = false } = {}) => {
    const kept = again ? null : readBox();
    if (kept) return kept;
    const response = await fetch(`${URL_REPOS}?sort=pushed&per_page=100`, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(10000)      // 10초 안에 답이 없으면 오류로 본다
    });
    /* 403(횟수 제한), 404, 500도 fetch는 성공으로 치므로 직접 확인해서 오류로 넘긴다 */
    if (!response.ok) throw new Error(`GitHub ${response.status}`);
    const repos = tidy(await response.json());
    Site.keep.write(BOX, JSON.stringify({ time: Date.now(), repos }), 'sessionStorage');
    return repos;
  };

  Site.github = { USER, URL_HOME, URL_REPOS, tidy, fetchRepos };
})();
