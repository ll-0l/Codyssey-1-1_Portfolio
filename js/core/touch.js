/* 만지면 바뀌는 장면(2, 3, 4번)의 공통 순서. 손짓을 모아 0에서 1까지 자라게 하고, 다 자란 순간에 문장을 내보내고, 더 만지면 다음 장면으로 데려간다.
   만지지 않고 스크롤만 해도, 그냥 머물러도 같은 순서로 끝난다. 다 만들기 전에 위로 되돌아가면 처음 모습으로 풀리고, 다 만든 뒤에는 첫 화면으로 돌아갈 때까지 그대로 둔다(js/core/made.js).
   들어오면 안내 문구가 뜨고 빛 한 알이 세 번 문질러 보인다(js/core/finger.js). 마우스가 지나다니기만 하는 동안에는 시범이 이어진다.
   장면은 얼마나 자랐는지(far)만 받아 그린다. 쓰는 법: Site.touch(장면, { pad, ready, paint, ... }) */
(() => {
  'use strict';
  const calm = Site.calm;
  const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
  const near = (value, to, k) => value + (to - value) * Math.min(1, k);
  const ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
  const SCROLL = { from: 0.28, to: 0.86, early: 0.6 };   // 머무는 길이의 어디에서 어디까지 스크롤이 대신 키우나. 그 앞은 방문자가 만질 자리. 마무리가 있는 장면은 early까지 키워 마무리가 보일 때를 남긴다
  const FLICK = { time: 340, long: 56, calm: 0.7, wait: 240 };   // 가만히 있다가(초) 손가락으로 위아래로 한 번만 짧고 곧게 쓸면(ms, px) 다른 장면으로 가려는 것으로 본다. 곧바로(wait ms) 또 대면 문지르는 중이다
  const HOVER = 0.5;                         // 누르지 않고 마우스만 지나간 것은 절반만 친다. 다른 데로 가던 마우스가 장면을 끝내 버리지 않게
  const SLOP = 10;                           // 누른 채 이만큼 움직이면 누른 것이 아니라 문지른 것(px). js/core/tap.js와 같다
  const ALONE = 0.36;                        // 저절로 자라는 빠르기(1초에). 만지는 장면이 모두 같은 때에 끝난다
  const STOP = 1;                            // 위로 되돌아가다가 이만큼 서 있으면(초) 다시 온 것으로 본다. 시범도 저절로 자라는 것도 처음부터 다시 한다
  const { ENOUGH } = Site.finger;            // 따로 정하지 않은 장면은 손으로 이만큼 키웠으면 나머지는 스스로 마저 자란다. 끝까지 문지르느라 지치지 않게
  const REST = 1.2;                          // 그때 자라는 빠르기. 손으로 가장 빨리 키울 때의 배수
  const AGAIN = 2.5;                         // 만지다 멈춘 뒤 안내와 저절로 자라는 때를 다시 세기까지(초). 문구(js/core/lead.js)가 빛보다 먼저 다시 나오게
  const MINE = 0.85;                         // 누르지 않은 마우스는 pad 너비를 두 번 가까이 쉬지 않고 문질러야(HOVER로 절반만 친다) 만진 것으로 본다. 그 전에는 지나가는 중이라 시범을 거두지 않는다
  const FORGET = 0.25;                       // 그 길이를 잊는 빠르기(1초에)
  const SIDE = 40;                           // 막 들어왔을 때 댄 손가락은 앞 장면에서 이어 쓸던 중일 수 있다. 옆으로 이만큼 움직이거나(px)
  const LONG = 700;                          // 이만큼 대고 있어야(ms) 만진 것으로 본다. 7번(js/scenes/07-world/main.js)과 같다
  const UNDO = 5;                            // 다 만들기 전에 위로 떠날 때 처음으로 풀리는 빠르기(1초에)
  const FOLD = 3;                            // 그때 마무리(bloom)가 먼저 접히는 빠르기(1초에)
  const LAP = 0.7;                           // 물건 둘레를 한쪽으로 이만큼(바퀴) 돌았으면 한 바퀴 돌린 것이다. 그냥 지나가는 마우스는 한쪽으로 돌지 않으므로 누르지 않아도 친다
  const UNWIND = 0.5;                        // 돌다가 멈추면 돈 만큼을 잊는 빠르기(1초에 바퀴)
  const STROKE = { long: 0.055, turn: 0.04, rest: 0.6 };      // 이만큼(pad 너비의 배수) 가면 한 번 그은 것이고, 가장 멀리 간 데서 이만큼 되돌아오면 새로 긋는 것이다.
                                             // 누르지 않은 마우스도 그 자리 안에서 쉬지 않고(rest초) 되돌아오면 긋는 것으로 친다. 한쪽으로 지나가기만 하거나 들렀다 나간 것은 치지 않는다
  const grown = new Map();                   // 장면마다 방문자가 키워 놓은 만큼. js/core/lead.js가 문구를 거둘 때를 정한다
  const undos = new Map();                   // 장면마다 만들다 만 것을 푸는 일. 다 풀렸으면 false
  const READ = 1.6;                          // 문장이 나온 뒤 다음 장면으로 데려가기까지 적어도 기다리는 때(초)

  /* pad: 손이 닿는 자리(요소). ready(): 그릴 준비가 되었나. paint(far, dt, speed): 그리기. speed는 1초에 자라는 만큼
     reach: 다 자랄 때까지 문질러야 하는 길이(pad 너비의 배수), more: 다 자란 뒤 다음 장면으로 갈 때까지의 길이, fast: 손으로 가장 빨리 자라는 빠르기(1초), dive: 다음 장면까지 가는 시간(ms)
     path(어디쯤): 시범에서 손가락이 지나갈 길. 0에서 1까지를 pad 안의 점으로, trial: 시범에서 자라 보이는 만큼. 0이면 시범은 길만 보인다
     sink: 시범이나 지나가던 마우스로 자란 것이 도로 가라앉는 빠르기(1초). 적지 않으면 trial만큼
     enough: 손으로 이만큼 키웠으면 나머지는 스스로 마저 자란다. 적지 않으면 ENOUGH
     once: 누른 채 이만큼(reach와 같은 길이) 문지르면, strokes: 이만큼 여러 번 그으면, round: 이 둥근 길([가운데 x, y, 반지름 x, y], pad의 비율)을 한 바퀴 돌면 enough만큼 자라지 않았어도 나머지가 이어진다
     rush: 나머지가 스스로 자라는 빠르기(1초에). 적지 않으면 fast의 REST배
     after: 다 자란 뒤 저절로 이어지는 마무리의 길이(초). 그동안 bloom이 0에서 1로 가고 문장은 마무리가 끝나야 나온다. 적지 않으면 마무리가 없다
     press(점): 다 자란 뒤 그 자리를 누르면 다음 장면으로 가나
     move(점, 앞의 점, 상자, 시범인가): 손이 지나간 길을 문지른 길이로 바꾸는 셈. 적지 않으면 지나간 길이 그대로 */
  const touch = (el, { pad, ready, paint, reach = 5, more = 3, fast = 0.5, slow = 0.9, dive = 3600, move, press, path, trial = 0.3, sink = trial * 1.1, enough = ENOUGH, rush = fast * REST, after = 0, once = Infinity, strokes = Infinity, round }) => {
    const scenes = [...document.querySelectorAll('.scene')];
    const next = scenes[scenes.indexOf(el) + 1];
    const at = { x: 0, y: 0, down: false, seen: false, early: false, since: 0, side: 0, rise: 0 };   // 손의 자리. early: 막 들어왔을 때 댄 손가락, since: 댄 때, side와 rise: 그 뒤로 옆과 위아래로 움직인 길이(px)
    const rubs = () => !at.early || (at.side > SIDE && at.side * 2 > at.rise) || performance.now() - at.since > LONG;
    let now = { in: 0, hold: 0, out: 0, active: false };
    let far = 0;
    let bloom = 0;           // 다 자란 뒤의 마무리가 나아간 만큼(0에서 1). after를 적은 장면만
    let speed = 0;
    let hand = 0;            // 아직 쓰지 않은 문지른 길이
    let rub = 0;             // 손의 빠르기
    let extra = 0;           // 문장을 읽은 뒤에 더 문지른 길이
    let told = 0;            // 문장이 나온 뒤 지난 때(초)
    let idle = 0;            // 방문자가 제대로 만지지 않은 때(초)
    let held = 0;            // 방금까지 만졌으면 AGAIN. 그만큼 늦게 센다
    let busy = 0;            // 요즘 문지른 길이. 쉬면 줄어든다
    let mine = false;        // 지금 방문자가 제대로 만지고 있나
    let alone = false;
    let waited = false;      // 오래 기다려서 저절로 자라기 시작했나. 방문자가 만지면 다시 맡긴다
    let hurry = false;
    let led = false;         // 지금 손이 아니라 스크롤이나 시간이 키우고 있나
    let back = false;        // 위로 되돌아가는 중
    let gone = false;        // 떠나려고 만든 것을 푸는 중
    let stood = 0;           // 스크롤이 멈춘 뒤 지난 때(초)
    let frame = 0;
    let last = 0;
    if (calm.matches) return null;
    const finger = Site.finger(pad);
    let ghost = null;        // 시범을 보이는 빛의 자리
    let own = false;         // 지금 자란 것이 방문자의 손이나 스크롤로 자란 것인가. 아니면 시범이라 도로 돌아간다
    let lent = 0;            // 지금 자란 것 가운데 시범이 키워 보인 만큼
    let base = 0;            // 방문자가 만지기 시작했을 때의 lent. 방문자가 키운 것에서 뺀다
    let kept = 0;            // 그렇게 자란 만큼. 그 위에 시범이 키워 보인 것은 시범이 끝나면 여기까지 가라앉는다
    let plenty = false;      // 한 바퀴 돌렸거나 몇 번 그었다. 나머지는 스스로 마저 자란다
    let given = 0;           // 누른 채 문지른 길이
    let lap = 0;             // 둥근 길을 한쪽으로 돈 바퀴 수
    let still = 0;           // 손이 멈춘 뒤 지난 때(초)
    let lines = 0;           // 누르고 그은 횟수. 떼었다가 쉬고 다시 그어도 이어서 센다
    let passes = 0;          // 누르지 않고 쉬지 않고 그은 횟수. 쉬거나 나가면 잊는다
    let line = null;         // 지금 긋는 선: 시작한 점, 가장 멀리 간 점, 그 길이, 이미 쳤나
    const forget = () => { plenty = false; given = lap = lines = passes = 0; line = null; };
    const open = () => now.in === 1 && now.out === 0;
    const full = () => far >= 1 && (!after || bloom >= 1);
    const until = after ? SCROLL.early : SCROLL.to;
    const grips = () => open() && !(full() && told > READ);      // 여기 댄 손가락을 붙잡나. 다 만들고 문장을 읽은 뒤에는 놓아, 이 자리를 쓸어도 화면이 바로 따라온다

    const say = (on) => { el.dataset.told = on ? 'yes' : 'no'; };
    const tops = () => { const y = Site.stage.top(next); return [y - innerHeight * 3, y]; };
    const rider = Site.rider({ span: tops, time: dive * 2 });
    /* 다음 장면으로. 머무는 길이의 남은 자리는 화면이 바뀌지 않으니 건너뛴다 */
    const go = () => {
      if (rider.going || now.out > 0) return;
      extra = 0;
      const { height } = el.querySelector('.stage').getBoundingClientRect();
      const out = parseFloat(getComputedStyle(el).getPropertyValue('--out')) * height;
      const end = el.getBoundingClientRect().bottom + scrollY - height - out;
      if (scrollY < end) scrollTo({ top: end, behavior: 'instant' });
      rider.ride(Site.stage.top(next));
      wake();
    };

    /* 시범: 빛이 문지르는 동안 물건이 조금 자랐다가 돌아온다. 혼자 자랄 때도 빛이 함께 간다. 시범이 물건을 움직이고 있으면 true */
    const guide = (dt, want) => {
      const free = open() && !back && !mine && far < 1;
      const x = free && !alone && want < 0.02 ? finger.turn(idle - held) : 0;
      const before = ghost;
      ghost = x ? path(x, 0) : free && alone ? path(idle * 0.38 % 1, far) : null;
      finger.show(ghost, dt);
      if (x && before && rub < 0.02) move?.(ghost, before, pad.getBoundingClientRect(), true);
      if (x) { const to = Math.max(far, Math.min(trial * ease(x * 1.2), far + dt * trial * 1.2)); lent += to - far; far = to; }   // 도중에 손이 스쳐도 튀지 않게 조금씩 따라간다
      if (alone || want >= 0.02 || !free || rub >= 0.02) return false;
      if (!x || !trial) far = Math.max(own ? kept : 0, far - dt * sink);
      lent = Math.min(lent, far);
      return !own;
    };
    const made = () => Site.made(el);
    const grow = (dt) => {
      /* 완성한 장면은 어디를 다녀와도 완성된 채다 */
      if (made()) {
        far = kept = 1;
        bloom = after ? 1 : 0;
        rub = near(rub, hand / dt, dt * 12);
        speed = near(speed, Math.min(fast, rub / reach), dt * slow * 2.4);
        hand = busy = 0;
        own = true;
        mine = alone = waited = back = gone = led = false;
        finger.hide();
        return;
      }
      if (open() && !back && far < 1 && (given >= once || Math.max(lines, passes) >= strokes || Math.abs(lap) >= LAP)) plenty = mine = true;
      still = hand ? 0 : still + dt;
      if (!at.down && still > STROKE.rest) { passes = 0; line = null; }
      if (still > 0.35) lap = Math.sign(lap) * Math.max(0, Math.abs(lap) - dt * UNWIND);
      const rest = own && !back && (plenty || kept - base >= enough);
      const want = now.out > 0 || alone || rest ? 1 : back ? 0 : ease((now.hold - SCROLL.from) / (until - SCROLL.from));
      rub = near(rub, hand / dt, dt * 12);
      busy = clamp(busy + hand - dt * FORGET, 0, 1.2);
      if (at.down && hand > 0 || busy > MINE) mine = true;
      else if (busy === 0 && !at.down && (own || !plenty)) mine = false;      // 살살 그어 두 번을 채웠으면, 손이 멎기 전에 방문자의 것으로 적어 둔다
      if (mine) held = AGAIN;
      hand = 0;
      stood += dt;
      if (back && open() && stood > STOP) { back = false; idle = held = 0; own &&= far > 0; }
      const leave = gone || (back && now.hold < 0.02);
      if (leave || now.in < 0.98) forget();
      if (leave && bloom > 0 && now.in >= 0.98) { bloom = Math.max(0, bloom - dt * FOLD); speed = 0; own = false; finger.hide(); return; }      // 마무리부터 접고 나서 푼다
      if (leave && far > 0 && now.in >= 0.98) { speed = -2.2; far = kept = Math.max(0, far - dt * UNDO); own = false; finger.hide(); return; }
      if (leave || now.in < 0.98) { far = speed = kept = lent = bloom = 0; own = gone = false; if (now.in === 1) back = false; finger.hide(); return; }
      if (guide(dt, want)) { speed = 0; return; }
      if (back && bloom > 0 && now.hold <= 0.3) { bloom = Math.max(0, bloom - dt * 1.6); return; }   // 되돌아갈 때는 마무리부터 거둔다
      if (back) { speed = -2.2; far = Math.max(now.hold > 0.3 ? far : 0, far + speed * dt); if (now.hold > 0.3) speed = 0; kept = Math.min(kept, far); base = Math.min(base, kept); return; }
      const pull = want > far + 0.002 ? clamp((want - far) * 5, 0.12, now.out > 0 ? 4 : hurry ? 0.9 : alone ? ALONE : rest ? rush : fast * 1.6) : 0;
      const to = Math.max(Math.min(fast, rub / reach), pull);
      led = pull > 0 && pull >= rub / reach;
      speed = near(speed, to, dt * (to > speed ? 7 : slow * 2.4));
      if (!own) base = pull ? 0 : lent;
      else if ((mine || pull) && far > kept) base += far - kept;      // 쉬는 사이에 시범이 더 키워 보인 것도 뺀다
      far = Math.min(1, far + speed * dt);
      if (mine || pull) { own = true; kept = far; }
      if (after && far >= 1) bloom = Math.min(1, bloom + dt * (now.out > 0 ? 4 : (hurry ? 1.6 : 1) / after));
    };
    const seen = () => now.active && now.in > 0 && now.out < 1;
    const tick = (stamp) => {
      const dt = Math.min(0.05, Math.max(0.004, (stamp - last) / 1000 || 0.016));   // 막 깨어난 첫 장은 거꾸로 셈될 수 있다
      last = stamp;
      const before = far;
      if (ready()) {
        grow(dt);
        const done = full();
        if (done && el.dataset.told !== 'yes') { say(true); told = extra = 0; }
        if (!done && (far < 0.9 || (after && bloom < 0.9)) && (el.dataset.told ? el.dataset.told === 'yes' : now.in < 0.9)) say(false);
        told += done ? dt : 0;
        idle = now.in === 1 && !mine ? idle + dt : 0;
        if (mine && waited && !plenty && kept - base < enough) alone = waited = false;
        if (idle - held > Site.finger.ALONE && !done && !back && !alone) alone = waited = true;
        el.classList.toggle('touched', far > 0.01);
        el.classList.toggle('handled', (at.down && !Site.made.kept(el)) || (mine && !done));   // 지금 문지르는 중. 마법의 빛이 ㅇ을 거두어 물건을 보인다
        paint(far, dt, speed, { idle, before, rub: ghost && !alone ? 0.6 : rub, demo: Boolean(ghost) && !alone, led, at, told: done ? told : 0, now, bloom });
        if (done && extra > more) go();
        pad.classList.toggle('open', grips());
        if (far !== before || (bloom > 0 && bloom < 1)) Site.stage.redraw();
      }
      const riding = rider.step();                   // 도착한 자리를 지키는 동안에도 끝까지 셈한다. 도중에 멎으면 나중에 되돌아왔을 때 그 자리로 끌려간다
      frame = seen() || riding ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => {
      if (frame || !(seen() || rider.going)) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };

    let late = 0;
    Site.stage.add(el, (state) => {
      const before = now;
      now = state;
      if (state.hold !== before.hold || state.in !== before.in || state.out !== before.out) stood = 0;
      pad.classList.toggle('open', grips());         // 이때만 손가락을 붙잡는다. 넘어가는 도중에는 이 자리를 쓸어도 스크롤된다
      if (!open()) finger.hide();
      if (state.out > 0 || state.hold > before.hold) back = false;
      else if (!Site.stage.sizing && (state.in < before.in || state.hold < before.hold - 0.0005)) { back = true; alone = waited = false; }   // 창 크기가 바뀌며 달라진 것은 되돌아간 것이 아니다
      if (state.in < 1) { hurry = alone = waited = false; held = 0; }
      /* 그림이 늦게 오면 문장을 오래 숨기지 않는다 */
      if (state.in > 0 && !el.dataset.told && !late) {
        if (!ready()) late = setTimeout(() => { if (!ready()) delete el.dataset.told; }, 4000);
        say(false);
      }
      wake();
    });
    document.addEventListener('site:pause', ({ detail }) => { if (detail.n === Number(el.dataset.scene)) { hurry = true; wake(); } });
    /* 첫 화면으로 돌아갔다(js/core/restart.js). 다음에 어느 길로 오든 만지기 전이다. 그림도 한참 지난 것으로 한 번 그려 남은 움직임을 가라앉힌다 */
    document.addEventListener('site:restart', () => {
      const before = far;
      far = bloom = kept = base = lent = speed = hand = rub = extra = told = idle = held = busy = 0;
      mine = alone = waited = hurry = led = back = gone = own = false;
      forget();
      ghost = null;
      finger.hide();
      el.classList.remove('touched', 'handled');
      if (el.dataset.told) say(false);
      if (before && ready()) paint(0, 9, 0, { idle, before, rub, demo: false, led, at, told, now, bloom });
    });

    /* ---------- 손 ---------- */
    /* 돈 만큼과 그은 횟수를 센다 */
    const count = (x, y, step, tall) => {
      if (round) {
        const [cx, cy, rx, ry] = round;
        const [p, q] = [[(x - cx) / rx, (y - cy) / ry], [(at.x - cx) / rx, (at.y - cy) / ry]];
        const way = Math.atan2(p[1] * q[0] - p[0] * q[1], p[0] * q[0] + p[1] * q[1]);
        if (Math.min(Math.hypot(...p), Math.hypot(...q)) > 0.3 && Math.abs(way) < 2.4) lap += way / (2 * Math.PI);
      }
      if (at.down) given += step;
      const long = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * tall);
      line ??= { from: [at.x, at.y], end: [at.x, at.y], far: 0, told: false };
      const gone1 = long([x, y], line.from);
      if (gone1 > line.far) Object.assign(line, { end: [x, y], far: gone1 });
      else if (long([x, y], line.end) > STROKE.turn) line = { from: line.end, end: [x, y], far: long([x, y], line.end), told: false };
      if (!line.told && line.far > STROKE.long) { line.told = true; if (at.down) lines += 1; else passes += 1; }
    };
    const point = (event) => {
      const box = pad.getBoundingClientRect();
      const [x, y] = [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height];
      if (at.seen) {
        at.side += Math.abs(x - at.x) * box.width;
        at.rise += Math.abs(y - at.y) * box.height;
      }
      if (at.seen && rubs() && !Site.made.kept(el)) {
        const long = move ? move([x, y], [at.x, at.y], box) : Math.hypot(x - at.x, (y - at.y) * box.height / box.width);
        const step = Math.min(0.6, long) * (at.down ? 1 : HOVER);
        hand += step;
        count(x, y, step, box.height / box.width);
        if (told > READ) extra += step;               // 저절로 마저 완성되는 동안 이어지던 손짓은 넘어가려는 것이 아니다
        if (step > 0.004) back = false;
      }
      Object.assign(at, { x, y, seen: true });
    };
    pad.addEventListener('pointermove', (event) => { if (event.pointerType === 'mouse' || at.down) point(event); wake(); });
    pad.addEventListener('pointerdown', (event) => { line = null; Object.assign(at, { down: true, seen: false, early: event.pointerType !== 'mouse' && Site.pause.early, since: performance.now(), side: 0, rise: 0 }); point(event); wake(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((name) => pad.addEventListener(name, () => {
      passes = 0; line = null;                       // 뗀 뒤나 나간 뒤의 마우스는 새로 긋는 것이다
      at.down = at.seen = false;
    }));
    /* 손가락: 만지는 자리에서 시작한 손짓에는 화면이 따라 움직이지 않는다(css/touch.css의 touch-action). 자리 밖을 쓸면 늘 스크롤된다.
       그래도 갇히지 않게, 만지작거리던 중이 아닐 때 위아래로 한 번 짧고 곧게 쓸면 가려는 쪽으로 보내 준다. 문장을 읽은 뒤에 댄 손가락은 스크롤에 맡긴다(grips, js/core/pause.js) */
    let from = null;
    let sent = 0;
    pad.addEventListener('touchstart', (event) => {
      clearTimeout(sent);
      const [t] = event.touches;
      from = grips() && event.touches.length === 1 ? { x: t.clientX, y: t.clientY, time: event.timeStamp, idle } : null;
    }, { passive: true });
    pad.addEventListener('touchmove', (event) => { if (from && event.cancelable) event.preventDefault(); }, { passive: false });   // touch-action을 모르는 브라우저
    pad.addEventListener('touchend', (event) => {
      const [t] = event.changedTouches;
      const over = full() && told > READ;                      // 문장을 읽은 뒤에는 천천히 쓸어도, 만지작거리던 중이어도 보내 준다
      if (!from || (!over && (event.timeStamp - from.time > FLICK.time || from.idle < FLICK.calm))) return;
      const [dx, dy] = [t.clientX - from.x, t.clientY - from.y];
      if (Math.abs(dy) < FLICK.long || Math.abs(dy) < Math.abs(dx) * 2) return;
      sent = setTimeout(() => {
        if (!open()) return;
        if (dy > 0) Site.pause.turn(-1);
        else if (full()) go();
        else { alone = hurry = true; waited = false; wake(); }
      }, over ? 0 : FLICK.wait);
    });
    /* 다 만든 뒤에 새로 짧게 누른 것만 넘어가려는 것이다. 마우스는 누른 채 문지르다 떼어도 click이 온다. 화면 낭독기의 누름(detail 0)은 손의 자리가 없다 */
    let fresh = null;
    const ripe = () => full() && told > 0.6;
    pad.addEventListener('pointerdown', ({ clientX, clientY }) => { fresh = ripe() ? [clientX, clientY] : null; });
    pad.addEventListener('click', ({ clientX, clientY, detail }) => {
      if (detail && !(fresh && Math.hypot(clientX - fresh[0], clientY - fresh[1]) < SLOP)) return;
      if (ripe() && press?.(at)) go();
    });
    /* 키보드: 엔터나 스페이스 한 번이면 스스로 다 자라고, 한 번 더 누르면 다음 장면으로 간다 */
    pad.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (full()) go(); else { alone = true; waited = false; }
      wake();
    });
    grown.set(el, () => (own ? kept - base : 0));
    undos.set(el, () => { gone = !made() && open() && far > 0 && ready(); if (gone) wake(); return gone; });
    return { go, get far() { return far; }, get bloom() { return bloom; } };
  };

  /* far: 키워 놓은 만큼. undo: 만들다 만 것을 처음으로 푼다. 아직 푸는 중이면 true(js/core/pause.js가 위로 떠나기 전에 기다린다) */
  Site.touch = Object.assign(touch, { far: (el) => grown.get(el)?.() ?? 0, undo: (el) => undos.get(el)?.() ?? false });
})();
