/* 꾸민 카세트를 주소에 담아 옮기기.
   카카오톡처럼 앱 안에서 열린 화면은 웹에서 만든 파일(blob)을 받지 못한다. 그럴 때 꾸민 모습을 주소의 # 뒤에 적어 인터넷 앱에서 다시 연다.
   # 뒤의 글자는 서버로 가지 않으므로 방문자가 쓴 문구가 바깥에 남지 않는다.
   뼈대(js/core/stage.js)가 #contact를 보고 12번에서 시작하도록 그보다 먼저 읽는다 */
Site.carry = (() => {
  'use strict';
  const MARK = '#contact=';
  const agent = navigator.userAgent;
  const kakao = /KAKAOTALK/i.test(agent);
  const android = /Android/i.test(agent);
  const inside = kakao || (android && /; wv\)|NAVER\(inapp|Instagram|FBA[NV]|Line\//i.test(agent));

  const pack = (data) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(data)))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
  const unpack = (text) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (letter) => letter.charCodeAt(0))));

  /* 들고 온 것이 있으면 꺼내고, 주소는 #contact로 되돌린다 */
  let kept = null;
  if (location.hash.startsWith(MARK)) {
    try { kept = unpack(location.hash.slice(MARK.length)); } catch { /* 잘린 주소면 처음 모습으로 연다 */ }
    history.replaceState(null, '', '#contact');
  }

  return {
    /* 파일을 저장할 수 없는 앱 안의 화면인지와 그 앱의 이름 */
    inside,
    app: kakao ? '카카오톡' : '이 앱',
    kept,
    /* 누른 순간에 부른다. 지금 주소에도 적어 두어, 앱의 메뉴로 직접 옮겨도 꾸민 모습이 따라간다 */
    out(data) {
      history.replaceState(null, '', MARK + pack(data));
      const { href } = location;
      location.href = kakao
        ? `kakaotalk://web/openExternal?url=${encodeURIComponent(href)}`
        : `${href.replace(/^https?/, 'intent')}#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end`;
    }
  };
})();
