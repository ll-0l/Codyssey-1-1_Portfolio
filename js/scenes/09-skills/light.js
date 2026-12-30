/* 유리를 지난 빛을 종이에 그린다(WebGL 2, 외부 라이브러리 없음). 한 장면을 세 번에 나눠 만든다
   1) 두께: 지금 역량 모양의 유리가 얼마나 두꺼운지
   2) 빛줄기: 햇빛을 촘촘한 그물로 보고, 두께에 따라 꺾여 모이고 흩어진 만큼 밝기를 쌓는다(빨강, 초록, 파랑이 조금씩 다르게 꺾인다)
   3) 종이: 고리 뒤로 늘어진 그림자와 그 끝의 모양을 종이에 겹치고, 유리 고리를 올린다 */
(() => {
  'use strict';
  const { WORD, still, clamp, SHAPES, Skills } = Site.nine;

  const Light = (() => {
    const HN = 192, CN = 512, Q = 'layout(location=0) in vec2 a;', V = '#version 300 es\nprecision highp float;', F = '#version 300 es\nprecision highp float;precision highp sampler2DArray;out vec4 o;';
    const FULL = `${V}${Q}out vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0,1);}`;
    const THICK = `${F}in vec2 v;uniform sampler2DArray shapes;uniform vec3 mixT;uniform float grow,time;
      float S(float k,vec2 p,float b){return mix(texture(shapes,vec3(p,k)).r,texture(shapes,vec3(p,k+5.)).r,b)*1.5;}
      void main(){vec2 p=vec2(v.x,1.-v.y),q=(v-.5)*2.8;float f=mixT.z,m=sin(3.14159*f),u=1.-grow,b=clamp(max(m,u*1.6),0.,1.);
        float w=.10*m+.05*sin(3.14159*grow),k=smoothstep(0.,1.,grow),d=mix(length(q)-.92,length(q)-.66,k),z=mix(1.,.30,m*m)*k;
        float s=mix(d,mix(S(mixT.x,p,b),S(mixT.y,p,b),f)-w,z),n=mix(d,mix(S(mixT.x,p,1.),S(mixT.y,p,1.),f)-w,z);
        /* h는 불어 만든 유리처럼 둥근 두께(빛을 꺾는다), t는 색이 지나는 길이(가장자리까지 채운다) */
        float x=clamp(.05-n/.40,0.,1.),c=smoothstep(.015,-.13,s),h=(x*x*(3.-2.*x)*.92+.12)*c,t=smoothstep(.02,-.02,s)*(.55+.55*x);
        h*=1.+.07*sin(q.x*5.1+q.y*3.3+time*.35)*sin(q.y*6.7-q.x*2.1-time*.27)+.03*sin(q.x*13.+q.y*9.);o=vec4(h,t,0,1);}`;
    const RAY = `${V}${Q}uniform sampler2D thick;uniform float bend;out vec2 q;out float h;
      void main(){vec2 v=a*.5+.5,e=vec2(1.5/${HN}.,0);q=a*1.4;h=texture(thick,v).g;
        vec2 g=vec2(texture(thick,v+e).r-texture(thick,v-e).r,texture(thick,v+e.yx).r-texture(thick,v-e.yx).r)/(2.*e.x*2.8);
        float r=smoothstep(1.38,1.2,max(abs(q.x),abs(q.y)));gl_Position=vec4((q+g*bend*r)/1.4,0,1);}`;
    const GATHER = `${F}in vec2 q;in float h;uniform vec3 pick,soak;uniform float unit;
      void main(){vec2 x=dFdx(q),y=dFdy(q);float i=min(abs(x.x*y.y-x.y*y.x)/(unit*unit),9.);o=vec4(pick*i*exp(-soak*h)*mix(1.,.90,smoothstep(0.,.3,h)),1);}`;
    const PAPER = `${F}in vec2 v;uniform sampler2D paper,rings,paperN,ringsN,glowV,glowO,rays,thick,words;uniform float night,lod;uniform vec4 word;uniform vec3 wordT;uniform vec4 box;uniform vec2 size,screen;
      uniform vec3 R1,R2,H1,H2,C1,C2;uniform vec2 tip,tip2;uniform float shape,grow,far,seed;
      vec2 fold(vec2 u){vec2 w=vec2(.16);vec2 a=abs(mod(-u,2.*w)-w*0.);a=min(a,2.*w-a);vec2 b=mod(u-1.,2.*w);b=min(b,2.*w-b);return mix(mix(u,a,step(u,vec2(0))),1.-b,step(vec2(1),u));}
      vec3 row(sampler2D t,float r,vec2 k){vec3 c=texture(t,vec2(k.x,(r+k.y)/9.)).rgb;return c*c*4.;}
      /* 고리 뒤로 늘어진 그림자: 미리 계산한 빛의 길을 방향에 맞춰 돌려 쓰고, 길이만큼만 남긴다 */
    
      /* 밤의 유리는 속에서 빛난다. 둘레에 번지는 빛과, 그림자가 뻗는 쪽으로 새어 나가는 색 빛 */
      vec3 lamp(vec2 p,vec3 R,vec3 H,vec2 e,vec3 hue,float reach){vec2 z=(p-R.xy)/R.z,c=(e-R.xy)/R.z;float L=max(length(c),.02),q=length(z),h=length((p-H.xy)/H.z);vec2 d=c/L;float a=dot(z,d),s=length(z-d*clamp(a,0.,L))-1.;
        float ring_=exp(-max(q-1.,0.)/.16)*.55+exp(-max(q-1.,0.)/.5)*.16;if(h<1.)ring_=.12+.75*smoothstep(.55,1.,h);
        float beam=smoothstep(.10,-.45,s)*exp(-max(a-1.,0.)/max(L*reach,.35));return hue*(ring_*(.75+.45*max(dot(z/max(q,.01),d),0.))+beam*.42*step(1.,max(q,1.001*step(h,1.)))*step(1.,q));}
      vec3 trail(sampler2D t,vec2 p,vec3 R,vec3 H,vec2 e,float fade,vec3 warm){
        vec2 z=(p-R.xy)/R.z,c=(e-R.xy)/R.z;float L=max(length(c),.02);vec2 d=c/L,n=vec2(d.y,-d.x);float a=dot(z,d),b=dot(z,n);
        float far=max(L/4.2,1.),A=a>1.?1.+(a-1.)/far:a;vec2 k=vec2((A+1.2)/6.4,clamp((b+1.5)/3.,.02,.98));
        float g=clamp((degrees(atan(d.x,d.y))+52.)/13.,0.,8.),i=min(floor(g),7.);vec3 C=mix(row(t,i,k),row(t,i+1.,k),g-i);
        float s=length(z-d*clamp(a,0.,L))-1.,w=.018+.045*max(a,0.)/(1.+.12*max(a,0.)),in_=smoothstep(w,-w,s);
        /* 구멍 안은 해가 높을 때 앞쪽 벽의 그늘만 초승달로 지고, 해가 낮아질수록 차오른다 */
        vec2 u=(p-H.xy)/R.z;float hr=H.z/R.z,ub=dot(u,d),ut=ub+sqrt(max(ub*ub-dot(u,u)+hr*hr,0.));if(length(u)<hr)in_*=.62*smoothstep(L+.10,L-.06,ut);
        float keep=mix(1.,.22+.78*(1.-smoothstep(.15,.95,(a-.7)/max(L-1.7,.2))),fade);keep*=1.-fade*smoothstep(L-.9,L+.2,a);
        vec3 halo=max(C-1.,0.)*smoothstep(.7,0.,s)*.5*(1.-in_);
        /* 고리 바로 뒤에 모이는 밝은 빛 */
        float q=length(z),rim=smoothstep(.93,1.,q)*exp(-pow(max(q-1.,0.)/(.10+.10*min(L,1.6)),2.))*pow(max(dot(z/max(q,.01),d),0.),2.2)*(1.-.35*fade);
        return mix(vec3(1),C,in_*keep*smoothstep(-1.15,-.6,a))+halo*keep*step(0.,a)+warm*rim*in_;}
      /* 조각마다 스스로 고르는 흐림 단계는 네모의 경계에서 기기마다 달라 가는 줄이 생긴다. 단계를 직접 정한다 */
      vec3 blur(vec2 u,float r){vec3 c=textureLod(rays,u,lod+.7).rgb*.28;for(int i=0;i<8;i++){float a=float(i)*.7854;c+=textureLod(rays,u+vec2(cos(a),sin(a))*r*(i%2==0?1.:.55),lod+.7).rgb*.09;}return c;}
      vec4 ring(vec2 p,vec3 c,float i){vec2 u=(p-c.xy)/c.z;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return vec4(0);vec2 k=vec2((u.x*.996+.002+i)*.5,u.y);return mix(texture(rings,k),texture(ringsN,k),night);}
      vec3 glass(vec3 c,vec2 p,vec3 R,vec2 e){vec2 z=(p-R.xy)/R.z,d=normalize(e-R.xy);float k=dot(normalize(z+1e-4),d);return c*(1.+.20*pow(max(k,0.),3.)*smoothstep(.45,.95,length(z))-.07*pow(max(-k,0.),2.));}
      float rnd(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453);}
      vec3 leaf(vec2 u){return mix(textureLod(paper,u,0.).rgb,textureLod(paperN,u,0.).rgb,night);}
      vec3 tone(vec2 u){return mix(textureLod(paper,u,6.5).rgb,textureLod(paperN,u,6.5).rgb,night);}
      vec3 graft(vec2 u,vec2 q){q=fold(q);return leaf(q)*tone(u)/max(tone(q),.02);}
      vec3 beside(vec2 u,float dy){vec2 q=fold(u+vec2(0,dy));float x=u.x<.5?.07:.93;return leaf(q)*tone(vec2(x,u.y))/max(tone(vec2(x,q.y)),.02);}
      void main(){vec2 s=vec2(v.x,1.-v.y)*screen,p=(s-box.xy)/box.z;vec2 uv=fold(p/size);vec3 base=leaf(uv);
        /* 종이가 모자란 가장자리: 거울처럼 접힌 결이 무늬로 보이지 않게, 다른 자리의 결을 겹쳐 바른다 */
        vec2 e=p/size;float past=smoothstep(.97,1.01,e.y),out1=max(-e.x,e.x-1.);if(past>0.)base=mix(base,graft(uv,e-vec2(.05,.13)),past);
        if(out1>0.){base=mix(base,beside(uv,uv.y<.5?.17:-.17),smoothstep(0.,.05,out1));base=mix(base,beside(uv,uv.y<.5?.31:-.31),smoothstep(.12,.18,out1));}
        vec3 A=trail(glowV,p,R1,H1,tip,grow,vec3(1.25,.95,1.35)),B=trail(glowO,p,R2,H2,tip2,0.,vec3(1.5,.95,.85));
        vec2 g=(p-tip)/shape;float rim=smoothstep(1.36,1.2,max(abs(g.x),abs(g.y)));vec3 G=vec3(1);if(rim>0.)G=mix(G,blur(vec2(g.x,-g.y)/2.8+.5,.010+.02*(1.-grow)),rim);
        /* 필름처럼: 밝은 줄은 둘레로 붉게 번지고(hz), 빛이 닿은 자리에도 종이의 결과 필름 알갱이가 남는다(tooth) */
        vec3 hz=vec3(0);float tooth=1.;if(rim>0.){vec2 u=vec2(g.x,-g.y)/2.8+.5;hz=max((textureLod(rays,u,lod+3.).rgb+textureLod(rays,u,lod+4.2).rgb)*.5-1.02,0.)*rim*smoothstep(.3,1.,grow);
          vec2 r=vec2(3.2)/size;vec3 L=vec3(.3,.5,.2);float m=dot(leaf(uv+r*vec2(1,.3))+leaf(uv+r*vec2(-.3,1))+leaf(uv-r*vec2(1,.3))+leaf(uv-r*vec2(-.3,1)),L)*.25;tooth=clamp(dot(base,L)/max(m,.02),.6,1.5);}
      
        /* 길게 누운 그림자라서 모양은 고리 쪽으로 옅게 끌린다 */
        vec2 d=normalize(tip-R1.xy);float gap=max(length(tip-R1.xy)/shape-1.0,0.);vec3 T=vec3(0);float ws=0.;
        vec2 k0=p-R1.xy;float off=abs(k0.x*d.y-k0.y*d.x)/shape;if(grow>.02&&off<1.4)for(int i=0;i<14;i++){float t=(float(i)+rnd(gl_FragCoord.xy)*.7)/14.,w=pow(1.-t,1.3);vec2 k=g+d*t*gap;vec3 c=vec3(1);float e=smoothstep(1.34,1.16,max(abs(k.x),abs(k.y)));if(e>0.)c=mix(c,textureLod(rays,vec2(k.x,-k.y)/2.8+.5,2.2+t*1.6).rgb,e);T+=c*w;ws+=w;}
        G=min(G,9.)*mix(vec3(1),T/max(ws,.001),off<1.4&&grow>.02?.85:0.);G=mix(vec3(1),G,smoothstep(.02,.55,grow));vec3 sun=min(A*G*B,vec3(3.4));
        /* 그늘에도 하늘빛은 남아서 종이 결이 비쳐 보인다 */
        /* 낮: 그늘은 2~8번 구름의 그늘처럼 푸른 회보라 한 가지, 모인 빛은 크림색 햇빛. 유리의 색은 고리 가까이와 맺힌 모양(body)에만 옅게 남는다 */
        float on1=smoothstep(.3,1.,grow),bare=dot(sun,vec3(.34,.33,.33)),leafy=smoothstep(2.6,.9,length(g))*on1,body=rim>0.?smoothstep(0.,.22,textureLod(thick,vec2(g.x,-g.y)/2.8+.5,0.).g)*rim*on1:0.;
        float tint=max(.62*leafy,.85*max(exp(-max(length(p-R1.xy)/R1.z-1.,0.)*1.6),exp(-max(length(p-R2.xy)/R2.z-1.,0.)*1.6)));
        float a1=max(1.-dot(A,vec3(.3333)),0.),b1=max(1.-dot(B,vec3(.3333)),0.),coral=b1/(a1+b1+.02);vec3 sky=mix(mix(vec3(.60,.55,.77),vec3(.69,.545,.655),coral),vec3(.62,.53,.76),leafy),day=mix(vec3(bare),sun,tint),lit=sky+(1.-sky)*pow(min(day,1.),vec3(mix(2.6,1.35,smoothstep(.1,.9,far)))),over=max(day-1.+.12*body,0.);
        vec3 c=base*lit;c=mix(c,vec3(.66,.55,.86)*(.55+.45*min(bare,1.)),body*.42);c=1.-(1.-c)*exp(-over*mix(vec3(1.1,.78,.42),vec3(3.2,2.4,1.5),body));c=min(c,vec3(1.,.972,.905));
        c=1.-(1.-c)*exp(-hz*vec3(1.25,.66,.36));c*=pow(tooth,1.6*clamp(bare-1.,0.,1.)*rim);
        /* 모양 바로 아래에 비치는 글자. 유리 글자의 그림자처럼 속은 비치고, 빛이 빠져나가는 쪽 가장자리만 밝다 */
        float ink=0.,lip=0.;if(word.z>0.&&grow>.3){vec2 w=p-word.xy;w.x-=w.y*word.w;vec2 u=w/wordT.xy*.5+.5;if(all(greaterThan(u,vec2(.01)))&&all(lessThan(u,vec2(.99)))){
          vec2 o1=d*word.z*vec2(.5)/wordT.xy;float m=textureLod(words,u,wordT.z).r,far1=textureLod(words,u+o1*.09,wordT.z+.8).r,wide=textureLod(words,u+o1*.05,wordT.z+1.9).r,on=smoothstep(.35,1.,grow);
          lip=m*(1.-far1)*on;ink=max(m*.92-lip*.22,wide*.42)*on;}}
        c=mix(c,vec3(.22,.14,.46),ink*.94);c+=(1.-c)*lip*vec3(.30,.22,.14);
        if(night>0.){vec3 V=vec3(.52,.30,.98),O=vec3(1.,.42,.26);
          float t=0.;vec3 K=vec3(0);if(rim>0.){vec2 u=vec2(g.x,-g.y)/2.8+.5;t=textureLod(thick,u,0.).g*rim;K=blur(u,.014)*rim;}
          float on=smoothstep(.02,.55,grow);vec3 spill=max(sun-1.,0.);
          /* 밤에는 그늘을 짙게 깔지 않고, 유리를 지난 빛이 종이를 물들인다 */
          vec3 n=base*mix(vec3(1),min(sun,1.),.42),lum=lamp(p,R1,H1,tip,V,.55)+lamp(p,R2,H2,tip2,O,.5)+V*min(spill,2.)*.30;
          lum+=on*(V*t*.60+vec3(.80,.62,1.)*clamp(K-.70,0.,3.)*smoothstep(0.,.2,t)*.72);lum+=vec3(.80,.62,1.)*(ink*.62+lip*.55);lum=(lum+hz*vec3(.95,.46,.85))*mix(1.,pow(tooth,1.8),rim*.85);n=1.-(1.-n)*exp(-lum*1.15);c=mix(c,n,night);}
        vec4 a=ring(p,C1,0.),b=ring(p,C2,1.);c=mix(c,glass(a.rgb,p,R1,tip),a.a);c=mix(c,glass(b.rgb,p,R2,tip2),b.a);
        o=vec4(c+(rnd(gl_FragCoord.xy)-.5)/200.,1);}`;
    let cv, g, P = {}, quad, net, count, tex = {}, thick, cast, scene, b, W, H, ready = false, small = false, sharp = 2, wide = 0, tall = 0, sets = {}, dusk = 0, goal = 0, slow = .016, seen = 0, then = 0, spot = null;

    function program(vs, fs) {
      const p = g.createProgram();
      for (const [t, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); g.attachShader(p, x); }
      g.linkProgram(p); return { p, u: {} };
    }
    /* 셰이더가 다 만들어진 뒤에 값의 자리를 적어 둔다 */
    function spots({ p, u }) { for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name; u[n] = g.getUniformLocation(p, n); } }
    function clampTex(t) { g.texParameteri(t, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(t, g.TEXTURE_MAG_FILTER, g.LINEAR); g.texParameteri(t, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(t, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); }
    function target(n, mip) {
      const t = g.createTexture(), f = g.createFramebuffer(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16F, n, n, 0, g.RGBA, g.HALF_FLOAT, null); clampTex(g.TEXTURE_2D); if (mip) g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
      g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0);
      if (g.checkFramebufferStatus(g.FRAMEBUFFER) !== g.FRAMEBUFFER_COMPLETE) throw new Error('target'); return { t, f, n };
    }
    /* 두 모양 사이를 지날 때 유리가 녹은 듯 이어지도록 흐린 판도 함께 만든다 */
    function shapes() {
      const n = SHAPES.n, raw = Uint8Array.from(atob(SHAPES.data), c => c.charCodeAt(0)), src = new Int16Array(raw.buffer), all = new Float32Array(n * n * 10); for (let i = 0; i < src.length; i++) all[i] = src[i] / 32767;
      for (let k = 0; k < 5; k++) {
        let a = all.slice(k * n * n, (k + 1) * n * n), r = 5;
        for (let pass = 0; pass < 4; pass++) { const o = new Float32Array(n * n), flat = pass % 2; for (let i = 0; i < n; i++) {
          const at = m => (m = clamp(m, 0, n - 1), flat ? m * n + i : i * n + m); let t = 0; for (let d = -r; d <= r; d++) t += a[at(d)];
          for (let j = 0; j < n; j++) { o[at(j)] = t / (2 * r + 1); t += a[at(j + r + 1)] - a[at(j - r)]; }   // 옆 칸으로 옮기며 들어온 값은 더하고 나간 값은 뺀다
        } a = o; }
        all.set(a, (k + 5) * n * n);
      }
      const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D_ARRAY, t); g.texImage3D(g.TEXTURE_2D_ARRAY, 0, g.R16F, n, n, 10, 0, g.RED, g.FLOAT, all); clampTex(g.TEXTURE_2D_ARRAY); return t;
    }
    function grid(n) {
      const v = new Float32Array((n + 1) * (n + 1) * 2), e = new Uint32Array(n * n * 6); let i = 0;
      for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) { v[i++] = x / n * 2 - 1; v[i++] = y / n * 2 - 1; }
      i = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = y * (n + 1) + x, c = a + n + 1; e[i++] = a; e[i++] = a + 1; e[i++] = c; e[i++] = c; e[i++] = a + 1; e[i++] = c + 1; }
      return mesh(v, e);
    }
    function mesh(v, e) {
      const a = g.createVertexArray(); g.bindVertexArray(a); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, v, g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
      if (e) { g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, e, g.STATIC_DRAW); count = e.length; } return a;
    }
    async function init(c) {
      cv = c; g = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); if (!g) return false;
      if (!g.getExtension('EXT_color_buffer_float') && !g.getExtension('EXT_color_buffer_half_float')) return false;
      small = matchMedia('(pointer: coarse)').matches;
      try { await setup(); } catch (e) { console.warn(e); return false; }
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; }); cv.addEventListener('webglcontextrestored', () => { setup().then(() => { const k = scene; scene = null; return load(k, goal > 0); }).catch(e => console.warn(e)); });
      return true;
    }
    async function setup() {
      g.getExtension('EXT_color_buffer_float') || g.getExtension('EXT_color_buffer_half_float');   // 그래픽이 꺼졌다 돌아오면 다시 청해야 한다
      P = { thick: program(FULL, THICK), ray: program(RAY, GATHER), paper: program(FULL, PAPER) }; const all = Object.values(P); await Site.linked(g, ...all.map(x => x.p)); all.forEach(spots); await Site.turn();
      quad = mesh(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])); net = grid(small ? 180 : 240);
      tex = { shapes: shapes(), words: words() }; thick = target(HN); cast = target(CN, true);
    }
    /* "Ryeong's Skills"를 흑백 그림으로 한 번 그려 두고, 흐린 단계까지 만들어 그림자처럼 쓴다.
       글꼴 이름을 못 읽으면 캔버스가 말없이 10px로 그려 글씨가 콩알만 해진다. 그래서 늘 128px 글꼴을 먼저 정해 두고, 잰 너비가 모자라면 그만큼 키운다 */
    function words() {
      const t = g.createTexture(), F = 128;
      const paint = () => {
        const font = `700 ${F}px ${getComputedStyle(document.documentElement).getPropertyValue('--font').trim() || 'sans-serif'}`;
        const pen = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.font = `700 ${F}px sans-serif`; x.font = font; return x; };
        const drawn = pen(1, 1).measureText(WORD).width, grow = drawn > F * 5 ? 1 : F * 7.3 / drawn, x = pen(Math.ceil(drawn * grow) + 96, 224), c = x.canvas;
        x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.translate(48, 112 + F * .30); x.scale(grow, grow); x.fillText(WORD, 0, 0); wide = c.width / F; tall = c.height / F;
        g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, c); clampTex(g.TEXTURE_2D); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
        return font;
      };
      const again = () => document.fonts.load(paint(), WORD).then(paint).catch(() => {});
      again(); if (document.readyState !== 'complete') addEventListener('load', again, { once: true }); return t;
    }
    async function picture(src) {
      const i = await Site.picture(src); await Site.turn(); const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, i); clampTex(g.TEXTURE_2D); if (/paper/.test(src)) { g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); } i.close(); return t;
    }
    /* 낮과 밤은 같은 자리에서 찍은 두 그림. 밤 그림은 처음 필요할 때 받는다 */
    async function load(k, dark) {
      if (scene !== k) { scene = k; sets = {}; ready = false; }
      const mine = sets, home = tex, when = dark ? 'night' : 'day', mark = dark ? 'n' : ''; goal = +dark;
      if (!home.glowV) [home.glowV, home.glowO] = await Promise.all(['glow-v', 'glow-o'].map(x => picture(`images/09-skills/${x}.webp`)));
      if (!mine[when]) mine[when] = await Promise.all(['paper', 'rings'].map(x => picture(`images/09-skills/${k}${mark}-${x}.webp`)));
      if (mine !== sets || home !== tex) return; if (!ready) { dusk = goal; ready = true; }
    }
    /* 쉬는 사이에 낮밤이 바뀌었으면 서서히 바꾸지 않고 바로 맞춘다. 바뀐 것이 있으면 true */
    function settle() { if (!ready || dusk === goal || !sets[goal ? 'night' : 'day']) return false; dusk = goal; return true; }
    function resize(box, w, h) { b = box; W = w; H = h; const d = Math.min(devicePixelRatio || 1, sharp); cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    /* 느린 기기에서는 그림을 조금 작게 그려 움직임을 부드럽게 지킨다 */
    function pace(now) { if (then && now - then < .25) { slow += (now - then - slow) * .05; if (++seen > 60 && slow > .026 && sharp > 1) { sharp = Math.max(1, sharp - .35); seen = 0; slow = .016; resize(b, W, H); } } then = now; }
    function bind(p, list) { g.useProgram(p.p); list.forEach(([n, t, kind], i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(kind || g.TEXTURE_2D, t); g.uniform1i(p.u[n], i); }); return p.u; }
    /* 그림자의 끝이 x, y일 때 그림자 글자가 놓이는 상자: 왼쪽, 위, 오른쪽, 아래. 화면 옆으로는 나가지 않는다 */
    function lay(s, x, y) { const z = s.word.size, half = (wide - .75) * z / 2, wx = clamp(x, s.word.side + half, s.w - s.word.side - half), wy = y + s.shadow.r + s.word.gap + .42 * z; return [wx - half, wy - .6 * z, wx + half, wy + .5 * z]; }
    function draw(s, e, time) {
      if (!ready || !b) return; const gap = time - then; pace(time); if (sets[goal ? 'night' : 'day']) dusk = still.matches ? goal : clamp(dusk + Math.sign(goal - dusk) * Math.min(gap, .05) / .6, 0, 1);
      const day = sets.day || sets.night, night = sets.night || sets.day;
      const [r1, r2] = s.rings, i = Math.min(Math.floor(e.t), 4), f = e.t - i;
      if (e.grow > .01) {
        let u = bind(P.thick, [['shapes', tex.shapes, g.TEXTURE_2D_ARRAY]]); g.bindFramebuffer(g.FRAMEBUFFER, thick.f); g.viewport(0, 0, HN, HN); g.disable(g.BLEND); g.uniform3f(u.mixT, i - 1, Math.min(i, 4), f); g.uniform1f(u.grow, e.grow); g.uniform1f(u.time, time); g.bindVertexArray(quad); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
        u = bind(P.ray, [['thick', thick.t]]); g.bindFramebuffer(g.FRAMEBUFFER, cast.f); g.viewport(0, 0, CN, CN); g.clearColor(0, 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.uniform1f(u.unit, 2.8 / CN); g.uniform3f(u.soak, .55, 1.25, .06); g.bindVertexArray(net);
        [.94, 1, 1.07].forEach((k, c) => { g.uniform3f(u.pick, +(c === 0), +(c === 1), +(c === 2)); g.uniform1f(u.bend, .026 * k); g.drawElements(g.TRIANGLES, count, g.UNSIGNED_INT, 0); }); g.disable(g.BLEND); g.bindTexture(g.TEXTURE_2D, cast.t); g.generateMipmap(g.TEXTURE_2D);
      }
      const u = bind(P.paper, [['paper', day[0]], ['rings', day[1]], ['paperN', night[0]], ['ringsN', night[1]], ['thick', thick.t], ['glowV', tex.glowV], ['glowO', tex.glowO], ['rays', cast.t], ['words', tex.words]]), d = cv.width / W; g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, cv.width, cv.height);
      /* 주황 고리의 그림자는 같은 해를 받아 같은 쪽으로, 글을 덮지 않을 만큼만 자란다 */
      const dx = (e.x - r1[0]) / e.L, dy = (e.y - r1[1]) / e.L, l2 = r2[2] * Math.min(.53 + (s.w > s.h ? .26 : .1) * clamp((e.L / r1[2] - .53) / 2, 0, 1), 1);
      g.uniform4f(u.box, b.x, b.y, b.k, d); g.uniform2f(u.size, s.w, s.h); g.uniform2f(u.screen, W, H); g.uniform3f(u.R1, r1[0], r1[1], r1[2]); g.uniform3f(u.R2, r2[0], r2[1], r2[2]); g.uniform3f(u.C1, r1[6], r1[7], r1[8]); g.uniform3f(u.C2, r2[6], r2[7], r2[8]);
      g.uniform3f(u.H1, r1[3], r1[4], r1[5]); g.uniform3f(u.H2, r2[3], r2[4], r2[5]); g.uniform2f(u.tip, e.x, e.y); g.uniform2f(u.tip2, r2[0] + dx * l2, r2[1] + dy * l2); g.uniform1f(u.shape, r1[2] + (s.shadow.r - r1[2]) * e.grow); g.uniform1f(u.grow, e.grow); g.uniform1f(u.seed, time % 1);
      const z = s.word.size, px = b.k * d; spot = lay(s, e.x, e.y); g.uniform4f(u.word, (spot[0] + spot[2]) / 2, spot[1] + .6 * z, wide ? z : 0, clamp(dx / dy, -1, 1) * .3); g.uniform3f(u.wordT, wide * z / 2, tall * z / 2, Math.max(0, Math.log2(128 / (z * px)))); g.uniform1f(u.lod, Math.max(0, Math.log2(CN / (2.8 * s.shadow.r * px))));
      g.uniform1f(u.night, dusk); g.bindVertexArray(quad); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    }
    return { init, load, settle, resize, draw, lay, flush: () => g.flush(), get ready() { return ready; }, get right() { return ready && Boolean(sets[goal ? 'night' : 'day']); }, get word() { return wide ? spot : null; } };
  })();

  Object.assign(Site.nine, { Light });
})();
