/* 연락 폼.
   input, blur → 값과 오류 상태가 바뀜 → 칸 바로 아래에 오류 문구가 생기거나 사라짐.
   submit → 기본 동작을 막고 세 칸을 모두 확인 → 맞으면 보내고 성공 문구, 틀리면 첫 번째 틀린 칸으로 간다.
   보낸 뒤에는 칸이 물러나고 문구만 남는다. "다시 쓰기"를 누르면 적은 그대로 돌아온다 */
(() => {
  'use strict';
  const TO = 'yr77angel@gmail.com';
  const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/;

  /* 칸마다 규칙 하나. 괜찮으면 빈 글자, 아니면 보여 줄 문구를 돌려준다 */
  const RULES = {
    name: (value) => (value ? '' : '이름이 비어 있어요.'),
    email: (value) => (!value ? '이메일이 비어 있어요.' : EMAIL.test(value) ? '' : '이메일 주소가 맞는지 확인해 주세요.'),
    message: (value) => (value ? '' : '메시지가 비어 있어요.')
  };
  const FIELDS = Object.keys(RULES);

  /* { name, email, message } → { name: '오류 문구', ... }. 틀린 칸만 들어 있다 */
  const validate = (values) => Object.fromEntries(
    FIELDS.map((field) => [field, RULES[field](String(values[field] ?? '').trim())]).filter(([, text]) => text)
  );

  /* 방문자의 메일 앱을 여는 주소. 줄바꿈은 메일 규격대로 \r\n으로 바꾼다 */
  const mailLink = ({ name, email, message }, subject = '{name}님의 메시지') => {
    const title = subject.replaceAll('{name}', name).replace(/[\r\n]+/g, ' ');
    const body = `${message}\n\n${name}\n${email}`.replace(/\r?\n/g, '\r\n');
    return `mailto:${TO}?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
  };

  /* 보내는 방법. 끝나면 보여 줄 큰 문구(title)와 작은 문구(text)를 돌려준다. 기본은 메일 앱이고, form에 data-endpoint(예: Formspree 주소)가 있으면 그 주소로 바로 보낸다 */
  const ways = {
    mail(values, { subject }) {
      const link = document.createElement('a');
      link.href = mailLink(values, subject);
      link.click();
      return { title: `고마워요, ${values.name}님!`, text: `메일 앱에 내용을 옮겼어요. 앱이 열리지 않으면 ${TO}로 보내 주세요.` };
    },
    async endpoint(values, { endpoint }) {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(values),
        signal: AbortSignal.timeout(15000)
      });
      if (!response.ok) throw new Error(`전송 ${response.status}`);
      return { title: `고마워요, ${values.name}님!`, text: '메시지가 잘 도착했어요.' };
    }
  };

  const mount = (form) => {
    const inputs = Object.fromEntries(FIELDS.map((field) => [field, form.elements.namedItem(field)]));
    if (!FIELDS.every((field) => inputs[field])) { console.warn('연락 폼에 name, email, message 칸이 모두 있어야 해요.'); return; }
    const button = form.querySelector('[type="submit"]');
    const icon = button?.querySelector('.ui-icon');
    form.noValidate = true;                   // 브라우저 말풍선 대신 칸 아래의 문구를 쓴다

    /* 오류 문구와 결과 문구의 자리. HTML에 있으면 쓰고, 없으면 만든다 */
    const spots = Object.fromEntries(FIELDS.map((field) => {
      const input = inputs[field];
      const spot = form.querySelector(`[data-error-for="${field}"]`) ?? document.createElement('span');
      if (!spot.isConnected) input.insertAdjacentElement('afterend', spot);
      spot.dataset.errorFor = field;
      spot.classList.add('field-error');
      spot.id ||= `${input.id || field}-error`;
      return [field, spot];
    }));
    const result = form.querySelector('[data-form-status]') ?? form.appendChild(document.createElement('p'));
    result.classList.add('form-status');
    result.setAttribute('role', 'status');
    result.tabIndex = -1;
    const again = document.createElement('button');
    again.type = 'button';
    again.className = 'ui-btn small form-again';
    again.innerHTML = '<i class="ui-icon i-left" aria-hidden="true"></i>다시 쓰기';
    result.insertAdjacentElement('afterend', again);

    const readValues = () => Object.fromEntries(FIELDS.map((field) => [field, inputs[field].value.trim()]));
    const store = Site.createStore({ values: readValues(), touched: [], status: 'idle', told: null });
    /* 아직 만지지 않은 칸은 틀렸다고 하지 않는다 */
    const shownErrors = ({ values, touched }) => Object.fromEntries(Object.entries(validate(values)).filter(([field]) => touched.includes(field)));

    store.subscribe((state) => {
      const errors = shownErrors(state);
      FIELDS.forEach((field) => {
        const { [field]: text = '' } = errors;
        const input = inputs[field];
        spots[field].textContent = text;
        input.setAttribute('aria-invalid', String(Boolean(text)));
        if (text) input.setAttribute('aria-describedby', spots[field].id);
        else input.removeAttribute('aria-describedby');
      });
      const { status, told } = state;
      form.dataset.state = status;
      const { title = '', text = '' } = told ?? {};
      const head = document.createElement('strong');
      head.textContent = title;
      result.replaceChildren(...(title ? [head] : []), ...(text ? [text] : []));
      if (button) {
        button.setAttribute('aria-busy', String(status === 'sending'));
        button.disabled = status === 'sending';
        icon?.classList.toggle('i-reel', status === 'sending');   // 보내는 동안 테이프가 돈다
      }
      if (told) form.scrollTop = status === 'sent' ? 0 : form.scrollHeight;   // 폼만 스크롤되는 짧은 화면에서도 결과 문구가 보이게
    });

    const touch = (field) => [...new Set([...store.state.touched, field])];
    form.addEventListener('input', ({ target }) => {
      if (FIELDS.includes(target.name)) store.set({ values: readValues(), status: 'idle', told: null });
    });
    /* 빈칸을 그냥 지나칠 때는 조용히 있고, 뭔가 적은 칸만 확인한다.
       보내기 버튼을 누르느라 떠난 때는 넘어간다. 여기서 오류 줄이 생기면 버튼이 밀려 누른 것이 헛손질이 되고, 확인은 submit이 한꺼번에 한다 */
    if (button) button.tabIndex = 0;          // 누를 때 초점을 받아야 relatedTarget에 잡힌다
    form.addEventListener('focusout', ({ target, relatedTarget }) => {
      if (relatedTarget && relatedTarget === button) return;
      if (FIELDS.includes(target.name) && target.value.trim()) store.set({ values: readValues(), touched: touch(target.name) });
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (store.state.status === 'sending') return;
      const values = readValues();
      store.set({ values, touched: [...FIELDS], status: 'idle', told: null });
      const [firstWrong] = Object.keys(validate(values));
      if (firstWrong) { inputs[firstWrong].focus(); return; }

      store.set({ status: 'sending' });
      const { endpoint, subject } = form.dataset;
      try {
        const told = await ways[endpoint ? 'endpoint' : 'mail'](values, { endpoint, subject });
        if (endpoint) form.reset();           // 메일 앱이 안 열릴 수 있으니, 바로 보냈을 때만 비운다
        store.set({ status: 'sent', told, ...(endpoint ? { values: readValues(), touched: [] } : {}) });
        result.focus({ preventScroll: true });   // 누른 버튼이 사라져도 키보드의 자리를 잃지 않게
      } catch (error) {
        console.warn('보내지 못했어요:', error.message);
        store.set({ status: 'failed', told: { text: `보내지 못했어요. ${TO}로 보내 주시면 닿아요.` } });
      }
    });
    again.addEventListener('click', () => {
      store.set({ status: 'idle', told: null });
      inputs.message.focus({ preventScroll: true });
    });
  };
  document.querySelectorAll('form[data-contact-form]').forEach(mount);

  /* 주소 복사: <button data-copy="주소">, 결과는 [data-copy-status]에 적는다. 복사되면 아이콘이 체크로 바뀐다 */
  document.addEventListener('click', async ({ target }) => {
    const button = target.closest('[data-copy]');
    if (!button) return;
    const { copy } = button.dataset;
    const spot = document.querySelector('[data-copy-status]');
    let told = '주소를 복사했어요.';
    let done = true;
    try { await navigator.clipboard.writeText(copy); } catch { done = false; told = `복사하지 못했어요. 주소는 ${copy}예요.`; }
    const icon = button.querySelector('.ui-icon');
    icon?.classList.toggle('i-check', done);
    icon?.classList.toggle('i-copy', !done);
    if (spot) spot.textContent = told;
  });

  Site.contact = { TO, RULES, validate, mailLink };
})();
