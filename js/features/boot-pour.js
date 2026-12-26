/* 로딩 화면의 녹은 유리: 위에서 흘러내린 유리가 ㅇ 홈에 고이고, 식으면서 첫 화면의 보라 유리가 된다 (WebGL, 외부 라이브러리 없음).
   그림은 3D로 빛까지 계산해 구운 한 장(images/boot/melt.webp)에 있다: 차오르는 열두 모습, 식는 네 모습, 흘러내리는 줄기.
   여기서는 받은 만큼(0~1)에 맞는 두 모습을 골라 유리의 앞 끝을 맞춰 잇고, 줄기의 굵기를 받는 빠르기에 맞춘다 */
(() => {
  'use strict';
  const HOLE = [.148, .152, .555];                  // 가운데 구멍의 중심과 반지름 (고리 반지름이 1일 때, y는 위로)
  const POUR = 1.95;                                // 유리가 떨어지는 자리의 각도 (rad). 위쪽에서 조금 왼쪽
  const SHARE = .52;                                // 왼쪽 갈래로 흐르는 몫
  const FILLS = [.035, .09, .17, .26, .36, .46, .57, .67, .77, .87, .95, 1];      // 차오르는 모습마다 부은 양
  const TURN = Math.PI * 2;

  /* 이 각도에서 구멍의 가장자리까지 */
  const inner = (a) => {
    const [x, y, r] = HOLE;
    const along = x * Math.cos(a) + y * Math.sin(a);
    return along + Math.sqrt(along * along - x * x - y * y + r * r);
  };
  /* 부은 자리에서 한 바퀴 돌며 쌓이는 양. 넓은 곳은 깊기도 해서 폭의 제곱을 따른다 */
  const STEPS = 720;
  const sums = [0];
  for (let i = 1; i <= STEPS; i += 1) {
    const hole = inner(POUR + i / STEPS * TURN);
    sums.push(sums[i - 1] + (1 - hole) ** 2 * (1 + hole) / 2);
  }
  const reach = (part) => {                         // 양이 이만큼일 때 닿는 각도
    const want = part * sums[STEPS];
    const i = Math.max(sums.findIndex((sum) => sum >= want), 1);
    return (i - 1 + (want - sums[i - 1]) / (sums[i] - sums[i - 1])) / STEPS * TURN;
  };
  const fronts = (amount) => [reach(amount * SHARE), TURN - reach(1 - amount * (1 - SHARE))];     // 두 갈래의 끝

  const VS = `attribute vec2 q; void main(){ gl_Position=vec4(q,0.,1.); }`;
  const FS = `precision highp float;
  uniform vec2 view, land, tiles; uniform vec3 seat; uniform float now, cool, bare, flow, head, tail, turn, blend, grow, night; uniform vec4 pull; uniform sampler2D melt, sheet; uniform vec3 glow[16];
  const vec3 HOLE=vec3(.148,.152,.555); const float PI=3.14159265, POUR=1.95;
  float h1(vec2 v){ vec3 q=fract(vec3(v.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float noise(vec2 v){ vec2 i=floor(v), f=fract(v); f*=f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
  float inner(float a){ float l=dot(HOLE.xy,vec2(cos(a),sin(a))); return l+sqrt(l*l-dot(HOLE.xy,HOLE.xy)+HOLE.z*HOLE.z); }
  // 구운 그림의 한 칸. v는 고리의 가운데가 0, 반지름이 1
  vec4 tile(float n, vec2 v){ vec2 u=v/2.6*vec2(1.,-1.)+.5; if(any(lessThan(u,vec2(.004)))||any(greaterThan(u,vec2(.996)))) return vec4(0.); return texture2D(melt,(vec2(mod(n,4.),floor(n/4.))*480.+u*480.)/vec2(1984.,1920.)); }
  // 앞 끝이 지금 자리에 오도록 고리를 따라 늘인 자리. 벽과의 거리는 그대로 둔다
  vec2 along(float far, float R, float by){ float a=far<turn?min(far*by,turn):max(2.*PI-(2.*PI-far)*by,turn), i0=inner(POUR+far), i1=inner(POUR+a); a+=POUR; float r=R>1.?R:R<i0?R*i1/i0:i1+(R-i0)/(1.-i0)*(1.-i1); return vec2(cos(a),sin(a))*r; }
  vec4 over(vec4 o, vec4 c){ return c+o*(1.-c.a); }
  void main(){
    vec2 px=vec2(gl_FragCoord.x,view.y-gl_FragCoord.y), v=(px-seat.xy)/seat.z; v.y=-v.y; float e=1./seat.z, R=length(v);
    vec4 o=vec4(0.);
    // 종이에 멀리 번지는 뜨거운 빛. 솜털의 결을 타고 번진다
    float heat=0.; for(int i=0;i<16;i++){ vec2 d=v-glow[i].xy; heat+=glow[i].z/(dot(d,d)*1.5+.55); }
    float g=(1.-exp(-heat*.050*(.82+.36*noise(px/3.1)*noise(px/8.+9.))))*smoothstep(0.,1.6,min(min(px.x,view.x-px.x),view.y-px.y)*e);
    o=vec4(vec3(1.,.55,.28)*g*.62,g*mix(.42,.16,night));
    // 줄기의 그림자: 떨어진 자리에서 빛의 반대쪽으로 멀어지며 흐려진다
    vec2 q=v-land, dir=normalize(vec2(-.70,-.71)); float l=dot(q,dir), side=abs(dot(q,vec2(-dir.y,dir.x)));
    float shade=smoothstep(.05+l*.09,0.,side)*smoothstep(-.02,.10,l)*smoothstep(2.6,.3,l)*.17*step(head,.02)*smoothstep(0.,.9,tail); o=over(o,vec4(vec3(.34,.17,.36)*shade,shade));
    if(R<1.3){
      float far=mod(atan(v.y,v.x)-POUR,2.*PI), way=far<turn?0.:1., i0=inner(POUR+far), u=clamp((R-i0)/(1.-i0),0.,1.), d=length(q);
      // 느리게 흐르는 결: 부은 자리에서 멀어지는 쪽으로 조금씩 밀린다
      vec2 drift=vec2(noise(v*4.+vec2(now*.35,0.)),noise(v*4.+vec2(7.,now*.31)))-.5; vec2 at=land+(v+drift*.022*(1.-cool)-land)/grow;
      float R1=length(at), far1=mod(atan(at.y,at.x)-POUR,2.*PI);
      vec4 a=tile(tiles.x,along(far1,R1,way<.5?pull.x:pull.y)), b=tile(tiles.y,along(far1,R1,way<.5?pull.z:pull.w)), c=mix(a,b,blend);
      c.rgb*=1.+flow*(1.-cool)*(.06*sin(d*46.-now*9.)*exp(-d*d*30.)+.10*(noise(vec2(u*9.,min(far,2.*PI-far)*5.-now*1.1))-.5));
      if(c.a>0.){ float hit=exp(-d*d*26.)*(.35+.65*flow)*(1.-cool)*step(head,.001)*smoothstep(0.,.9,tail); c.rgb=mix(c.rgb,vec3(1.,.86,.45)*c.a,hit*.75); }      // 떨어지는 자리는 줄기만큼 뜨겁다
      // 식기: 얇은 가장자리와 좁은 쪽부터. 구워 둔 네 모습을 지나 첫 화면의 고리 그대로가 된다
      if(cool>0.){
        float rim=abs(2.*u-1.), late=(1.-rim*rim)*.45+(1.-i0)*.3+noise(v*3.)*.25, k=clamp(cool*1.18-late*.18,0.,1.)*5., n=floor(min(k,4.)), f=k-n; f=f*f*(3.-2.*f);
        vec2 s=(v*vec2(1.,-1.)/1.041*.5+.5)*vec2(470./880.,470./560.); vec4 ring=R<1.041?texture2D(sheet,s):vec4(0.);
        vec4 from=n<.5?c:tile(11.+n,v), to=n>3.5?ring:tile(12.+n,v); c=mix(from,to,f); }
      o=over(o,c*(1.-bare));                         // bare: 밑에서 첫 화면의 고리가 드러나는 만큼
    }
    // 흘러내리는 줄기: 카메라에 가까운 위쪽은 굵고 흐리게, 떨어질수록 가늘게
    float up=v.y-land.y, top=seat.y/seat.z-land.y, k=clamp(up/max(top,.1),0.,1.);
    float sway=(sin(now*1.7+up*.9)*.022+sin(now*2.9-up*1.7)*.009)*smoothstep(0.,1.1,up)+sin(now*9.)*.012*exp(-up*9.);
    float x=v.x-land.x-sway, thin=smoothstep(0.,1.3,tail-up);
    float r=(.050+.030*k+.060*k*k)*(.40+.75*flow)*(1.+.13*sin(up*2.7+now*4.6)*smoothstep(0.,.5,up)+.05*sin(up*6.3+now*8.))*thin+.045*exp(-up*up*70.)*thin*(.3+.7*flow);
    float blur=e*1.1+.030*k*k, on=smoothstep(-.03,.045,up)*step(up,tail);
    vec2 b=vec2(x,up-head-.10); b.y*=b.y>0.?.42:1.; float drop=head>.001?length(b)-.088*(1.+.3*k):9.;                    // 맨 앞의 방울. 위로 갈수록 뾰족하다
    float body=up>head+.06||head<.001?abs(x)-r:9., s=body; if(drop<9.){ float m=clamp(.5+.5*(body-drop)/.07,0.,1.); s=body>8.?drop:mix(body,drop,m)-.07*m*(1.-m); }
    float A=smoothstep(blur,-blur,s)*(head>.001?1.:on);
    float near=exp(-max(s,0.)*(9.-4.*k))*step(-.02,up-head)*smoothstep(-.1,.5,min(tail-up,1.))*(thin+.02)*.34; o=over(o,vec4(vec3(1.,.52,.24)*near,near*.75)*(1.-A)*(1.-smoothstep(.10,0.,up)));       // 줄기 둘레의 빛무리
    if(A>.002){
      float rr=mix(max(r,.004),.088,drop<body?1.:0.), z=clamp(x/rr,-.96,.96); vec2 s=vec2((1920.+32.+z*20.)/1984.,.002+.996*fract(-(up*(1.-.35*k)+now*3.2)/3.));
      float foot=smoothstep(.0,.20,up); vec3 c=mix(texture2D(melt,s).rgb,vec3(1.,.47,.13),pow(abs(z),3.)*.80*foot); c=mix(vec3(1.,.86,.45),c,.35+.65*foot);       // 가장자리는 식어서 주황, 닿는 자리에서는 고인 유리에 녹아든다
      o=over(o,vec4(c,1.)*A*(head>.001?1.:smoothstep(-.05,.10,up))); }
    float grain=(h1(px+floor(now*12.))-.5)*.035*o.a; gl_FragColor=vec4(clamp(o.rgb+grain,0.,1.),o.a);
  }`;

  const create = (canvas, [sheet, melt], ring, night) => {
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return null;
    const program = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(gl.getAttribLocation(program, 'q'), 2, gl.FLOAT, false, 0, 0);
    const spots = new Map();
    const at = (name) => {
      if (!spots.has(name)) spots.set(name, gl.getUniformLocation(program, name));
      return spots.get(name);
    };
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    [['melt', melt], ['sheet', sheet]].forEach(([name, image], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.uniform1i(at(name), unit);
    });

    const mid = (1 + inner(POUR)) / 2;
    const land = [Math.cos(POUR) * mid, Math.sin(POUR) * mid];
    gl.uniform2f(at('land'), ...land);
    gl.uniform1f(at('turn'), reach(SHARE));          // 두 갈래가 만나는 자리
    gl.uniform1f(at('night'), night ? 1 : 0);
    const glow = new Float32Array(16 * 3);
    const s = { now: 0, want: 0, amount: 0, rate: 0, head: 4, tail: 99, clear: 0 };      // head와 tail: 줄기의 앞과 끝이 바닥에서 떨어진 높이
    const tall = () => ring().y / ring().r - land[1] + .3;
    const ease = (t) => { const x = Math.min(Math.max(t, 0), 1); return x * x * (3 - 2 * x); };
    const cool = () => Math.min(s.clear / .82, 1);

    /* 한 걸음(초). closing이면 남은 유리를 마저 붓고, 줄기를 끊고, 식힌다. 다 식으면 true */
    const step = (dt, closing) => {
      s.now += dt;
      s.head = Math.max(s.head - dt * (3 + (4 - s.head) * 5), 0);
      if (s.head > 0) return false;
      const before = s.amount;
      const left = (closing ? 1 : s.want) - before;
      const speed = closing ? Math.max(left * 2.2, 1.1) : Math.min(Math.max(left * 2.2, .02), .8);
      s.amount = Math.min(before + speed * dt, closing ? 1 : .9);
      const rate = Math.max((s.amount - before) / dt / .7, before < 1 ? .22 : 0);       // 더디게 받을 때도 실처럼 가늘게 이어진다
      s.rate += (Math.min(rate, 1) - s.rate) * Math.min(dt * 6, 1);
      if (s.amount >= 1) s.tail = Math.min(s.tail, tall()) - dt * 6;
      if (s.tail < .6) s.clear = Math.min(s.clear + dt / 1.35, 1);
      return s.clear === 1;
    };
    const draw = () => {
      const { x, y, r } = ring();
      const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(1.8e6 / (canvas.clientWidth * canvas.clientHeight || 1)));   // 큰 화면에서도 가볍게
      const w = Math.round(canvas.clientWidth * scale);
      const h = Math.round(canvas.clientHeight * scale);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      /* 지금 양을 사이에 둔 두 모습과, 그 앞 끝을 지금 자리로 당기는 비율 */
      const amount = Math.max(s.amount, FILLS[1]);
      const next = Math.max(FILLS.findIndex((fill) => fill >= amount), 1);
      const [left, right] = fronts(amount);
      const pull = [next - 1, next].flatMap((n) => {
        const [l, r_] = fronts(FILLS[n]);
        return [l / left, r_ / right];
      });
      gl.uniform2f(at('tiles'), next - 1, next);
      gl.uniform4f(at('pull'), ...pull);
      gl.uniform1f(at('blend'), (amount - FILLS[next - 1]) / (FILLS[next] - FILLS[next - 1]));
      gl.uniform1f(at('grow'), Math.max(Math.cbrt(Math.min(s.amount / FILLS[1], 1)), .02));
      for (let i = 0; i < 16; i += 1) {
        const far = (i + .5) / 16 * TURN;
        const hole = inner(POUR + far);
        const m = (1 + hole) / 2;
        const wet = far < left || TURN - far < right ? 1 : 0;
        glow.set([Math.cos(POUR + far) * m, Math.sin(POUR + far) * m, wet * Math.min(s.amount * 8, 1) * (1 - hole) * 2 * (1 - cool()) ** 2], i * 3);
      }
      gl.uniform3fv(at('glow'), glow);
      gl.uniform2f(at('view'), w, h);
      gl.uniform3f(at('seat'), x * scale, y * scale, r * scale);
      ['now', 'head', 'tail'].forEach((k) => gl.uniform1f(at(k), s[k]));
      gl.uniform1f(at('cool'), cool());
      gl.uniform1f(at('bare'), ease((s.clear - .76) / .24));
      gl.uniform1f(at('flow'), s.rate);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    return {
      step,
      draw,
      state: s,
      get bare() { return ease(s.clear / .74); },       // 종이와 홈이 걷힌 만큼. 유리는 그 다음에 밑의 고리로 넘어간다
      want: (value) => { s.want = value; },
      end: () => gl.getExtension('WEBGL_lose_context')?.loseContext()
    };
  };
  Site.pour = { create };
})();
