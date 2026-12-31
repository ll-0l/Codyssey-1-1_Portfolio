/* 확인용 화면. 주소 뒤에 ?check 를 붙여 열면, 이 기기에서 움직임과 만지기가 왜 되거나 안 되는지를 글자로 보여 준다.
   소리가 왜 안 나는지도 함께 보여 준다. 평소에는 아무 일도 하지 않는다. 알아낸 것은 화면에만 적고, 어디에도 저장하거나 보내지 않는다.
   다른 스크립트가 멈추는 까닭을 보려는 것이라 가장 먼저 읽히고, 아주 오래된 브라우저도 아는 문법만 쓴다 */
(function () {
  'use strict';
  if (!/[?&]check\b/.test(location.search)) return;
  const wrong = [];                     // 스크립트의 오류
  const lost = [];                      // 받지 못한 파일
  const short = function (url) { return String(url || '').split('?')[0].split('/').slice(-3).join('/'); };
  window.addEventListener('error', function (event) {
    const from = event.target;
    if (from && from !== window && from.tagName) lost.push(short(from.src || from.href || from.currentSrc));
    else wrong.push(event.message + ' (' + short(event.filename) + ' ' + event.lineno + '번째 줄)');
  }, true);
  window.addEventListener('unhandledrejection', function (event) { wrong.push(String(event.reason && event.reason.message || event.reason)); });

  /* 소리: 페이지가 연 소리 길을 모두 적어 두고, 소리 스크립트가 남긴 말도 받아 적는다 */
  const roads = [];
  const said = [];
  ['AudioContext', 'webkitAudioContext'].forEach(function (name) {
    const Real = window[name];
    if (!Real) return;
    window[name] = function (how) { const road = how ? new Real(how) : new Real(); roads.push(road); return road; };
    window[name].prototype = Real.prototype;
  });
  const warn = console.warn;
  console.warn = function () { said.push([].slice.call(arguments).join(' ')); warn.apply(console, arguments); };
  const muted = function () { try { return localStorage.getItem('site-music') === 'off'; } catch (error) { return false; } };

  const media = function (text) { return window.matchMedia(text).matches; };
  const supports = function (name, value) { return Boolean(window.CSS && CSS.supports && CSS.supports(name, value)); };
  const has3d = (function () { try { return Boolean(document.createElement('canvas').getContext('webgl2')); } catch (error) { return false; } })();
  const kept = (function () { try { localStorage.setItem('check', '1'); localStorage.removeItem('check'); return true; } catch (error) { return false; } })();
  const agent = navigator.userAgent;
  const pick = function (rule) { const found = agent.match(rule); return found ? found[1] : ''; };
  const yes = function (on) { return on ? '예' : '아니요'; };

  const look = function () {
    const page = document.documentElement;
    const calm = media('(prefers-reduced-motion: reduce)');
    const asked = typeof Site !== 'undefined' && Site.calm && calm && !Site.calm.matches;
    const staged = page.classList.contains('staged');
    const units = supports('height', '1lvh') && supports('width', '1cqw');
    const why = [];
    if (wrong.length) why.push('스크립트가 도중에 멈춤');
    if (lost.length) why.push('받지 못한 파일이 있음');
    if (calm && !asked) why.push('기기가 움직임을 줄여 달라고 함');
    if (!staged && !calm) why.push('장면을 움직이는 스크립트가 돌지 않음');
    if (!units) why.push('브라우저가 오래됨');
    return [
      ['까닭', why.join(', ') || '막는 것이 없음'],
      ['움직임 줄이기 신호', yes(calm)],
      ['움직임 켜기를 누름', yes(asked)],
      ['장면이 움직일 준비', yes(staged)],
      ['브라우저', (pick(/Chrome\/([\d.]+)/) ? '크롬 ' + pick(/Chrome\/([\d.]+)/) : 'iOS ' + pick(/OS ([\d_]+)/)) + (/; wv\)/.test(agent) ? ' (앱 안)' : '')],
      ['연 앱', /KAKAOTALK/i.test(agent) ? '카카오톡' : /SamsungBrowser/.test(agent) ? '삼성 인터넷 ' + pick(/SamsungBrowser\/([\d.]+)/) : '그 밖'],
      ['안드로이드', pick(/Android ([\d.]+)/) || '아님'],
      ['새 화면 단위', yes(units)],
      ['3D 그림', yes(has3d)],
      ['데이터 절약', yes(navigator.connection && navigator.connection.saveData)],
      ['기억하기', yes(kept)],
      ['소리', typeof Site !== 'undefined' && Site.music && Site.music.on ? '켜짐' : '꺼짐'],
      ['전에 소리를 꺼 둠', yes(muted())],
      ['화면을 한 번이라도 누름', navigator.userActivation ? yes(navigator.userActivation.hasBeenActive) : '알 수 없음'],
      ['소리 길', roads.map(function (road) { return road.state + ' ' + road.currentTime.toFixed(1) + '초'; }).join(', ') || '아직 없음'],
      ['소리가 남긴 말', said.slice(-4).join('\n') || '없음'],
      ['화면', window.innerWidth + ' x ' + window.innerHeight + ', ' + (window.devicePixelRatio || 1) + '배'],
      ['사이트 판', document.lastModified],
      ['오류 ' + wrong.length + '개', wrong.slice(0, 4).join('\n') || '없음'],
      ['못 받은 파일 ' + lost.length + '개', lost.slice(0, 5).join('\n') || '없음']
    ];
  };

  const paper = document.createElement('dl');
  paper.className = 'check';
  const draw = function () {
    paper.textContent = '';
    look().forEach(function (line) {
      ['dt', 'dd'].forEach(function (tag, i) {
        const cell = document.createElement(tag);
        cell.textContent = line[i];
        paper.appendChild(cell);
      });
    });
  };
  const open = function () {
    const style = document.createElement('link');
    style.rel = 'stylesheet';
    style.href = 'css/features/check.css';
    document.head.appendChild(style);
    document.body.appendChild(paper);
    draw();
    setInterval(draw, 1000);
  };
  if (document.body) open(); else document.addEventListener('DOMContentLoaded', open);
})();
