/* 카세트 합성: 3D로 받은 빛(색 자리마다 따로 찍은 그림)에 고른 색을 곱해 실시간으로 그린다.
   out = 바탕 + 테이프빛*테이프색 + 릴빛*릴색 + 라벨빛*라벨그림, 그다음 투명 몸통의 색을 지나온 두께만큼 곱한다 */
Site.ending.CASSETTE = (() => {
  'use strict';
  const { PALETTE, LABEL } = Site.ending;
  const FW = 108,
    FH = 70.4,
    VS = 'attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p*2.-1.,0.,1.);}';
  const FS = `precision highp float;varying vec2 v;uniform sampler2D B,C,E,A,P;uniform vec3 ct,cr,cs,bg;uniform float sp,rt,sc,gr;uniform vec2 tl;uniform vec3 lt,rim,bed;uniform float nt,up,lg;
  vec3 dec(vec3 c){return pow(c,vec3(2.2))*sc;} vec3 lin(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
  vec3 tone(vec3 c){float s=.76,x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float k=max(c.r,max(c.g,c.b));if(k<s)return c;float d=1.-s,n=1.-d*d/(k+d-s);c*=n/k;float g=1.-1./(.15*(k-n)+1.);return mix(c,vec3(n),g);}
  vec3 enc(vec3 c){c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
  float rnd(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  vec3 part(float i,vec2 q){return texture2D(C,vec2(q.x,(q.y+2.-i)/3.)).rgb;}
  void main(){vec2 m=(v-.5)*vec2(${FW}.,${FH}),u=v;
    for(int i=0;i<2;i++){vec2 c=vec2(i==0?-21.25:21.25,-1.2),q=m-c;float r=length(q);if(r<10.35){float a=sp*(i==0?1.:rt),s=sin(a),k=cos(a);q=vec2(k*q.x+s*q.y,-s*q.x+k*q.y);u=(c+q)/vec2(${FW}.,${FH})+.5;}}
    vec3 b=dec(texture2D(B,u).rgb),q=vec3(dec(part(0.,u)).r,dec(part(1.,u)).r,dec(part(2.,v)).r);/* 릴 한가운데 구멍은 여섯 톱니까지 함께 돈다. 껍질의 두께와 비침은 제자리 */ vec2 hub=vec2(abs(m.x)-21.25,m.y+1.2);hub.x*=sign(m.x);float hr=length(hub);vec2 h=hr<6.2?u:v;float d=texture2D(E,vec2(h.x,h.y*.5+.5)).r*4.6,see=pow(texture2D(E,vec2(h.x,h.y*.5)).r,2.2);
    vec2 e=abs(m)-vec2(50.35,32.05)+4.4;float sd=length(max(e,0.))+min(max(e.x,e.y),0.)-4.4;
    /* 뚫린 구멍에는 아무것도 얹지 않고, 껍질의 바깥 테두리는 끝까지 플라스틱으로 채운다 */ float edge=smoothstep(-1.2,-.5,sd),open=smoothstep(.93,.995,see)*(1.-edge);see=min(see,1.-.2*edge);
    /* 릴 한가운데도 몸통과 같은 투명 플라스틱이 덮는다. 톱니는 그 아래에서 돌고, 덮개와 거기 맺힌 빛은 제자리 */ float cap=1.-smoothstep(6.9,7.15,hr),cx=1.-2.*up;vec2 cn=hub/7.;float face=dot(cn,vec2(.707*cx,.707)),slide=dot(cn,vec2(.8*cx,-.6))+dot(tl,vec2(.5,.35));
    open*=1.-cap;d=max(d,cap*(.72+.5*smoothstep(4.6,6.9,hr)));see*=1.-cap*.30;
    b+=cap*(vec3(.040,.032,.046)+vec3(.30,.27,.30)*exp(-pow((hr-6.35)/.30,2.))*pow(max(face,0.),1.6)+vec3(.10,.09,.11)*exp(-pow((hr-6.35)/.34,2.))*max(-face,0.)+vec3(.115,.105,.12)*(smoothstep(-.42,-.36,slide)-smoothstep(.06,.12,slide)+.6*smoothstep(.22,.27,slide)-.6*smoothstep(.36,.41,slide))*(1.-smoothstep(5.5,6.1,hr)));
    vec2 a=(m-vec2(-40.8,10.7))/vec2(81.6,16.6);vec3 art=lin(texture2D(A,clamp(a,0.,1.)).rgb);
    /* 라벨은 껍질 겉면에 붙은 종이다. 껍질의 선과 창틀, 반사는 라벨 밑으로 지나가고, 가장자리에는 종이 두께가, 둘레에는 껍질에 떨어진 얇은 그림자가 있다 */ vec2 lq=abs(m-vec2(0.,19.))-vec2(39.1,6.6);float ld=length(max(lq,0.))+min(max(lq.x,lq.y),0.)-1.7,il=1.-smoothstep(-.05,.05,ld);vec2 sq=abs(m-vec2(-.30*cx,18.62))-vec2(39.1,6.6);float drop=(1.-smoothstep(-.35,.75,length(max(sq,0.))+min(max(sq.x,sq.y),0.)-1.7))*(1.-il);
    float ll=clamp(.5+.010*(m.y-19.)-.0085*m.x,0.,1.);b=mix(b,vec3(.014+.034*ll),il);d*=1.-il;see*=(1.-il)*(1.-.42*drop);open*=1.-il;q=mix(q,vec3(0.,0.,1.2+.66*ll),il);
    /* 투명한 껍질의 반사광에 도는 오로라빛: 기울이면 흘러간다 */ vec3 ir=.5+.5*cos(6.2832*(vec3(.02,.36,.68)+dot(v,vec2(1.25,.8))+.12*sin(v.y*7.+tl.x*3.)+dot(tl,vec2(.9,.6))));ir*=1./max(.25,dot(ir,vec3(.3,.5,.2)));float cl=1.-smoothstep(.05,.30,max(b.r,max(b.g,b.b))-min(b.r,min(b.g,b.b)));/* 나사 다섯 개는 껍질 위로 드러난 쇠붙이다. 껍질의 오로라빛과 비침, 햇살의 번짐이 얹히지 않는다 */ vec2 bp=abs(m.x)<9.?m-vec2(0.,-21.6):vec2(abs(m.x)-45.2,abs(m.y)-27.15);float bolt=1.-smoothstep(1.98,2.12,length(bp));cl*=(1.-bolt)*(1.-il);see*=1.-bolt;b=mix(b,b*vec3(1.02,1.05,1.08),bolt);b=mix(b,b*ir,.42*cl);
    vec3 td=pow(cs,vec3(d)),o=(b*.92+q.x*ct*.80+q.y*cr*.74)*td;float mn=dot(td,vec3(.3333));/* 색 플라스틱: 뒤의 하늘을 물들이고, 머금은 빛을 제 색으로 내놓는다 */ o+=see*max(td-mn,0.)*bg*1.4+see*(1.-mn)*cs*.8;see*=mn;o+=q.z*il*art*.58;o*=1.-.46*drop;/* 종이 가장자리: 빛을 받는 쪽은 밝고 반대쪽은 어둡다 */ float lip=il*smoothstep(-.20,-.04,ld),lf=dot(normalize(max(lq,0.)*sign(m-vec2(0.,19.))+vec2(1e-4)),vec2(.6*cx,.8));o*=1.+lip*lf*.34;
    /* 마법의 빛이 지나갈 때만 두 릴 사이에 잠깐 떠오르는 작은 ㅇ. 저장하는 그림에는 넣지 않는다 */ float lr=length(m-vec2(0.,-1.2));o+=lg*vec3(1.,.62,.24)*(1.5*exp(-pow((lr-1.7)/.42,2.))+.34*exp(-lr/3.4))*(1.-il);
    float w=texture2D(P,v).a*(1.-il);o=mix(o,vec3(.80,.78,.84),w*.72);
    /* 하늘의 해(밤에는 달)가 오른쪽 위에서 껍질을 타고 들어오고, 아래에는 책상 빛이 되비친다 */ float sx=1.-2.*up;/* up=1: 세워서 저장할 때도 빛은 그림의 오른쪽 위에서 */ float hi=smoothstep(-.55,1.,dot(m/vec2(50.,32.),vec2(.62*sx,.62)));hi=mix(hi,.6,bolt);o*=.92+.18*hi;o=tone(o*lt);
    o+=rim*(exp(sd*1.25)*hi*.80+exp(-length(m-vec2(58.*sx,38.))/22.)*.20)*(1.-il*.85)*(1.-bolt);o+=bed*exp(-mix(m.y+33.,52.-m.x,up)/6.)*.24*(1.-bolt);
    /* 배경과 같은 필름: 옅은 S자, 떠오른 검정, 크림빛 흰색, 밝은 곳의 옅은 채도 */ o=enc(o);o=mix(o,o*o*(3.-2.*o),.16);vec3 lo=mix(vec3(.040,.032,.060),vec3(.022,.024,.045),nt);o=lo+o*(vec3(1.,.982,.940)-lo);float g=dot(o,vec3(.3,.59,.11));o=vec3(g)+(o-g)*(1.-.20*clamp((g-.55)/.45,0.,1.));
    o+=(rnd(floor(gl_FragCoord.xy)+.5)-.5)*gr;
    float al=1.-smoothstep(-.06,.08,sd);
    /* 색이 불투명도보다 밝으면 기기마다 다르게 그려져 가장자리가 계단처럼 깨진다. 늘 불투명도 안에 둔다 */ o*=1.-open;float th=max(1.-see*(1.-w*.72),min(1.,max(o.r,max(o.g,o.b))));th*=1.-open*(1.-w*.72);
    gl_FragColor=vec4(min(o,vec3(th))*al,th*al);}`;
  const cv = document.createElement('canvas');
  const gl = cv.getContext('webgl', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
  let U = {},
    ready = false,
    dirty = true,
    last = null,
    spin = 0;
  const sh = (t, s) => {
    const o = gl.createShader(t);
    gl.shaderSource(o, s);
    gl.compileShader(o);
    return o;
  };
  const tex = (i, src) => {
    const t = U['t' + i] || gl.createTexture();
    U['t' + i] = t;
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]
    ].forEach(([k, x]) => gl.texParameteri(gl.TEXTURE_2D, k, x));
  };
  /* 그림은 fetch로 받아야 색을 읽고 저장할 수 있다 */
  const pull = async (n) => {
    const r = await fetch(`images/12-ending/${n}.webp`),
      b = await r.blob(),
      i = await createImageBitmap(b, { colorSpaceConversion: 'none' }),
      c = document.createElement('canvas');
    c.width = i.width;
    c.height = i.height;
    c.getContext('2d').drawImage(i, 0, 0);
    return c;
  };
  const load = async () => {
    if (!gl) throw new Error('webgl');
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    await Site.linked(gl, pr);
    gl.useProgram(pr);
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, 'p');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    ['B', 'C', 'E', 'A', 'P'].forEach((n, i) => gl.uniform1i(gl.getUniformLocation(pr, n), i));
    ['ct', 'cr', 'cs', 'bg', 'sp', 'rt', 'sc', 'gr', 'tl', 'lt', 'rim', 'bed', 'nt', 'up', 'lg'].forEach((n) => {
      U[n] = gl.getUniformLocation(pr, n);
    });
    Site.warm(gl, 5);
    gl.uniform1f(U.sc, SCALE);
    const im = await Promise.all(['base', 'parts', 'glass'].map(pull));
    for (const [i, x] of im.entries()) {
      await Site.turn();
      tex(i, x);
    }
    await document.fonts.load('500 20px "IBM Plex Mono"');
    await document.fonts.load('700 20px "NanumSquareRound"', 'A');
    tex(4, LABEL.shell());
    ready = true;
  };
  /* 메모리가 모자라면 브라우저가 그래픽을 거두어 갔다가 돌려준다. 그동안은 하얀 네모가 보이지 않게 감추고, 돌아오면 꾸민 그대로 다시 그린다 */
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ready = false; cv.style.visibility = 'hidden'; });
  cv.addEventListener('webglcontextrestored', async () => {
    U = {};
    try {
      await load();
      if (last) paint(last);
      cv.style.visibility = '';
    } catch (error) { console.warn('카세트를 다시 그리지 못했어요:', error.message); }
  });
  const SCALE = 2.0;
  let SKY = [0.34, 0.46, 0.6],
    LT = [1.12, 1.05, 0.95],
    NT = 0; /* 몸통 너머로 비치는 하늘의 평균색 */
  const size = (w) => {
    const W = Math.round(Math.min(1620, w)),
      H = Math.round((W * FH) / FW);
    if (cv.width !== W) {
      cv.width = W;
      cv.height = H;
      dirty = true;
    }
  };
  /* 색은 단번에 바뀌지 않고 물들듯 옮겨 간다 */
  let now = null,
    goal = null;
  const aim = (st) => {
    goal = [PALETTE.lin(PALETTE.hex(st.tape)), PALETTE.lin(PALETTE.hex(st.reel)), PALETTE.lin(PALETTE.glass(st.shell))];
    if (!now) now = goal.map((x) => [...x]);
    dirty = true;
  };
  const paint = (st) => {
    last = st;
    aim(st);
    LABEL.draw(st);
    tex(3, LABEL.canvas);
    dirty = true;
  };
  const draw = (grain = 0.022, sp = spin, rt = 1.16, up = 0, keep = false) => {
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform3fv(U.ct, now[0]);
    gl.uniform3fv(U.cr, now[1]);
    gl.uniform3fv(U.cs, now[2]);
    gl.uniform1f(U.sp, sp);
    gl.uniform1f(U.rt, rt);
    gl.uniform1f(U.gr, grain);
    gl.uniform3fv(U.bg, SKY);
    gl.uniform3fv(U.lt, LT);
    gl.uniform1f(U.nt, NT);
    gl.uniform1f(U.up, up);
    gl.uniform1f(U.lg, keep ? 0 : glow);
    gl.uniform3fv(U.rim, NT ? [0.5, 0.33, 0.16] : [0.95, 0.8, 0.56]);
    gl.uniform3fv(U.bed, NT ? [0.1, 0.02, 0.05] : [0.42, 0.13, 0.18]);
    gl.uniform2f(U.tl, tilt[0], tilt[1]);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  let filming = false,
    vel = 0,
    want = 0,
    clock = 0;
  const tilt = [0, 0],
    lean = [0, 0];
  /* 마법의 빛이 카세트 한가운데를 지나면 두 릴 사이가 잠깐 빛났다가 스르르 사라진다. 빛이 머물러 있어도 한 번뿐이고, 떠났다가 다시 와야 또 빛난다 */
  let glow = 0,
    rise = 0,
    inside = false;
  document.addEventListener('site:light', ({ detail }) => {
    if (detail.scene !== 12) return;
    const at = cv.getBoundingClientRect();
    const far = at.width ? Math.hypot(detail.x - at.left - at.width / 2, detail.y - at.top - at.height / 2) / at.width : 1;
    if (!inside && far < 0.16) rise = 0.5;
    inside = far < (inside ? 0.22 : 0.16);
  });
  const tick = (dt) => {
    if (!ready || !now || filming) return;
    vel += (want - vel) * Math.min(1, dt * (want ? 2.2 : 1.6));
    if (Math.abs(vel) > 0.01) {
      spin += vel * dt;
      dirty = true;
    }
    clock += dt;
    if (rise > 0) {
      rise -= dt;
      glow += (1 - glow) * Math.min(1, dt * 7);
    } else glow = glow < 0.004 ? 0 : glow * Math.exp(-dt * 2.2);
    [0, 1].forEach((i) => {
      const d = lean[i] + (i ? 0.1 : 0.16) * Math.sin(clock * (i ? 0.37 : 0.29)) - tilt[i];
      tilt[i] += d * Math.min(1, dt * 5);
    });
    dirty = true;
    let mv = 0;
    now.forEach((c, i) =>
      c.forEach((x, k) => {
        const d = goal[i][k] - x;
        mv += Math.abs(d);
        c[k] = Math.abs(d) < 0.002 ? goal[i][k] : x + d * Math.min(1, dt * 9);
      })
    );
    if (mv > 0) dirty = true;
    if (dirty) {
      draw();
      dirty = false;
    }
  };
  /* 저장용: 화면의 카세트는 그대로 두고, 바라는 크기와 릴의 각도들로 여러 장을 한 번에 뜬다 */
  const stills = (wide, list, grain = 0, up = 0) => {
    const w = cv.width,
      h = cv.height,
      tall = Math.round((wide * FH) / FW);
    now = goal.map((x) => [...x]);
    cv.width = wide;
    cv.height = tall;
    const all = list.map((at) => {
      const c = document.createElement('canvas');
      c.width = wide;
      c.height = tall;
      draw(grain, at, 1, up, true);
      c.getContext('2d').drawImage(cv, 0, 0);
      return c;
    });
    cv.width = w;
    cv.height = h;
    draw();
    return all;
  };
  /* 영상용: 바라는 각도로 한 장 그려 넘겨주고, 화면의 카세트도 같은 각도로 돌려 둔다 */
  const film = (at, give) => {
    filming = at !== null;
    glow = rise = 0;
    if (!filming) {
      vel = -2.4;                         // 담기를 마치면 서서히 멎는다
      dirty = true;
      return;
    }
    now = goal.map((x) => [...x]);
    spin = at;
    draw(0.03, at, 1, 1, true);
    give(cv);
    draw();
  };
  const shot = (up) => stills(1620, [spin], 0.03, up ? 1 : 0)[0];
  return {
    canvas: cv,
    get ready() {
      return ready && Boolean(now);
    },
    load,
    size,
    paint,
    tick,
    shot,
    stills,
    film,
    turn: (a) => {
      spin += a;
      dirty = true;
    },
    kick: (v) => {
      vel += v;
    },
    tip: (x, y) => {
      lean[0] = x;
      lean[1] = y;
    },
    play: (on) => {
      want = on ? -2.4 : 0;
    },
    mood: (night) => {
      NT = night ? 1 : 0;
      SKY = night ? [0.012, 0.03, 0.11] : [0.34, 0.46, 0.6];
      LT = night ? [1.02, 0.74, 0.5] : [1.12, 1.05, 0.95];
      dirty = true;
    },
    get angle() {
      return spin;
    },
    FW,
    FH,
    get ready() {
      return ready;
    }
  };
})();
