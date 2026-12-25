/* 유리 그리기: 배경 그림을 유리 조각마다 굴절시켜 그린다 (WebGL2, 외부 라이브러리 없음) */
(() => {
  'use strict';
  const Glass = (() => {
    const VS = `#version 300 es
    layout(location=0) in vec2 q;            // 사각형 꼭짓점
    layout(location=1) in vec4 a;            // 중심 x, y, 반너비, 반높이
    layout(location=2) in vec4 b;            // 회전, 기울기 x, y, 투명도
    uniform vec2 size; uniform vec2 shift; uniform float grow;
    out vec2 p; out vec2 w; flat out vec4 A; flat out vec4 B;
    void main(){
      p = q*(a.zw + grow); float c=cos(b.x), s=sin(b.x);
      w = a.xy + shift + mat2(c,s,-s,c)*p; A=a; B=b;
      gl_Position = vec4(w/size*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`;
    const FILM = `
    // 필름: 종이 그림에 구운 것과 같은 고운 알갱이. 화면에 고정돼 유리와 빛이 종이와 한 장의 사진으로 보인다
    float h1(vec2 v){ vec3 q=fract(vec3(v.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    float grain(vec2 v){ v/=size.x>800.?1.25:size.x/560.; vec2 i=floor(v), f=fract(v); f*=f*(3.-2.*f);
      return (mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y)-.5)*3.6; }
    vec3 lit(vec3 c, vec3 add){ return 1.-(1.-c)*(1.-clamp(add,0.,.92)); }          // 빛은 겹쳐 인화하듯 더해 하얗게 타지 않는다
    const vec3 HALO=vec3(1.,.50,.23);                                               // 밝은 빛 둘레의 붉은 번짐`;
    const COMMON = `#version 300 es
    precision highp float;
    in vec2 p; in vec2 w; flat in vec4 A; flat in vec4 B; out vec4 o;
    uniform sampler2D tex; uniform vec2 size; uniform vec3 view; uniform float power; uniform float px; uniform vec2 light; uniform vec2 sun; uniform vec3 tint;   // sun: 빛이 오는 쪽, tint: 빛의 색
    // 모서리가 둥근 다이아몬드까지의 거리 (안쪽이 음수)
    float sd(vec2 v){ vec2 h=A.zw; float r=min(min(h.x,h.y)*.2,size.x*.012); vec2 e=h-r*1.41; v=abs(v);
      float k=clamp((e.x*(e.x-v.x)+e.y*v.y)/dot(e,e),0.,1.); vec2 c=vec2(e.x*(1.-k),e.y*k);
      return length(v-c)*sign(v.x*e.y+v.y*e.x-e.x*e.y)-r; }` + FILM;
    const FS = COMMON + `
    void main(){
      float d=sd(p); float cover=smoothstep(1.3*px,-1.3*px,d); if(cover<=0.) discard;
      float s2=pow(min(A.z,A.w)*.15,2.);               // 모서리에서 꺾이지 않고 이어지는 기울기
      vec2 g=p/sqrt(p*p+s2)/A.zw, n=g/max(length(g),1e-5);
      n*=smoothstep(0.,.5,length(g*A.zw)); float m=min(A.z,A.w), rim=m*.34, t=clamp(-d/rim,0.,1.);
      float bend=pow(1.-t,2.4);
      float cs=cos(B.x), sn=sin(B.x); mat2 R=mat2(cs,sn,-sn,cs);
      vec2 inner=R*(p*-.05)+B.yz*m;                       // 평평한 면: 조각마다 조금씩 어긋난 이음새
      vec2 edge=R*(-n)*bend*m*1.15;                       // 비스듬한 면: 안쪽을 끌어와 뒤집어 보인다
      vec3 c; vec2 u;
      for(int i=0;i<3;i++){ float f=1.+(float(i)-1.)*.075;  // 색이 가장자리에서만 갈라진다
        u=((w+(inner+edge*f)*power)*view.z+view.xy)/size; c[i]=texture(tex,u,.35+1.5*bend)[i]; }
      // 둘레의 빛: 종이가 밝은 곳에서는 밝게, 그늘에서는 어둡게 빛난다
      vec3 around=textureLod(tex,(w*view.z+view.xy)/size,6.).rgb; float amb=clamp(dot(around,vec3(.3,.5,.2))*1.15,.55,1.); vec3 beam=mix(tint,around/max(max(around.r,around.g),around.b),.2);
      vec2 L=normalize(sun); float side=dot(R*n,L);
      float e=abs(d+2.4*px)/px, line=exp(-e*e*.22), soft=exp(-e*.20);
      c=lit(c,(beam*line*(.12+.66*max(side,0.))+HALO*soft*.12*max(side,0.))*amb);
      c=mix(c,c*vec3(.60,.54,.88),(line*.55+soft*.20)*max(-side,0.));
      c*=1.-.05*bend*max(-side,0.);
      c=mix(c,around,.05);
      // 빛: 창에서 온 빛이 면을 가로지르는 띠, 비스듬한 면이 빛을 마주할 때의 반짝임
      vec2 to=(light-A.xy)/size.x; vec2 dir=normalize(to+1e-4); float near=exp(-dot(to,to)*3.2);
      float at=dot(R*p,dir)/m + dot(B.yz,dir)*7. - .15, band=smoothstep(.34,.20,abs(at))*.6+smoothstep(.10,.05,abs(at-.52))*.5;
      vec3 add=beam*band*(1.-bend)*(.10+.42*near);
      float face=max(dot(R*n,dir),0.); float hot=pow(face,5.)*bend; add+=(beam*hot+HALO*pow(face,2.)*bend*.16)*(.16+.80*near);
      add+=mix(vec3(.55,.30,1.),around,.35)*pow(max(-dot(R*n,dir),0.),3.)*bend*(.03+.10*near);   // 반대쪽 안벽에 맺히는 보랏빛
      c=lit(c,add*amb); float lum=dot(c,vec3(.3,.59,.11)); c+=grain(w)*.0092*(.5+2.*lum*(1.-lum));
      o=vec4(clamp(c,0.,1.),1.)*cover*B.w;
    }`;
    const SH = COMMON + `
    void main(){ float d=sd(p); float z=size.x>800.?1.:size.x/700.; float a=(smoothstep(11.*z,-9.*z,d)*.075+smoothstep(24.*z,-20.*z,d)*.045)*(1.+grain(w)*.07)*B.w; 
      // 조각을 통과해 그림자 안쪽에 모이는 빛
      vec2 h=normalize(p/A.zw+1e-4); float cs=cos(B.x), sn=sin(B.x); float s=max(dot(mat2(cs,sn,-sn,cs)*h,normalize(-sun)),0.);
      float glow=smoothstep(-min(A.z,A.w)*.5,0.,d)*smoothstep(3.*px,-2.*px,d)*s*s*.10*B.w;
      vec3 under=textureLod(tex,(w*view.z+view.xy)/size,5.).rgb;             // 그림자 색은 그 자리 종이색에서 나온다
      o=vec4(under*vec3(.30,.26,.58)*a+mix(tint,under,.4)*glow*(1.+grain(w)*.12),a); }`;
    const BG = `#version 300 es
    precision highp float; in vec2 w; uniform sampler2D tex; uniform vec2 size; uniform vec3 view; uniform vec2 sun; uniform vec3 tint; out vec4 o;
    uniform vec4 ring[2]; uniform vec4 hole[2]; uniform vec4 gleam;    // 고리마다 중심과 반지름, 구멍 중심과 반지름, 빛이 간 정도와 세기
  ` + FILM + `
    const vec3 INK[2]=vec3[2](vec3(.46,.26,1.),vec3(1.,.36,.12));
    // 고리 하나를 지나는 빛
    vec3 pass(vec3 c, vec2 P, vec4 g, vec4 h, vec3 ink, float t, float pw){
      vec2 v=P-g.xy, k=P-h.xy; float d=length(v), e=length(k), R=g.z, r=h.z; if(pw<=0.||d>R*2.2) return c;
      vec2 S=normalize(sun);
      float glass=smoothstep(r-.03*R,r+.07*R,e)*smoothstep(R*1.01,R*.95,d);
      float a=acos(clamp(dot(normalize(v/R+k/r),S),-1.,1.));            // 빛이 들어온 쪽에서 벌어진 각도
      float run=smoothstep(0.,.62,t)*3.5-.2, back=run-a;                // 양쪽으로 갈라져 돌아가는 빛의 머리와 꼬리
      float w=smoothstep(-.7,.12,back)*exp(-max(back,0.)*1.5)*smoothstep(0.,.08,t)*smoothstep(.86,.5,t);
      float q=(e-r)/max(e-r+R-d,1e-3);                                  // 유리 안쪽 벽 0, 바깥 벽 1
      float line=exp(-pow((q-.42)/.13,2.))+.45*exp(-pow((q-.84)/.07,2.));
      float bloom=smoothstep(.40,.66,t)*smoothstep(1.,.66,t), L=dot(c,vec3(.3,.5,.2));
      vec3 add=glass*pw*(w*(ink*(.16+.5*L)+mix(tint,HALO,.18)*line*(.16+.45*L)*(1.-.45*L)+c*.26)+bloom*c*.22);
      float far=max(dot(normalize(v),-S),0.);                           // 반대편 종이에 모이는 빛
      vec3 paper=textureLod(tex,P/size,1.).rgb/max(textureLod(tex,P/size,5.).rgb,.05);   // 종이의 결을 타고 번진다
      add+=pw*bloom*mix(ink,tint,.25)*clamp(paper,.7,1.3)*(smoothstep(R*.97,R*1.04,d)*exp(-max(d-R,0.)/(R*.32))*far*far*.34
        +smoothstep(r,r*.8,e)*smoothstep(-.6,1.,dot(k,-S)/r)*.20);
      return lit(c,add*1.65*(1.+grain(P)*.10));
    }
    void main(){ vec2 P=w*view.z+view.xy; vec3 c=texture(tex,P/size).rgb;
      c=pass(c,P,ring[0],hole[0],INK[0],gleam.x,gleam.y); c=pass(c,P,ring[1],hole[1],INK[1],gleam.z,gleam.w);
      o=vec4(c,1.); }`;

    function program(gl, vs, fs) {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      const at = new Map();
      return { p, u: (name) => { if (!at.has(name)) at.set(name, gl.getUniformLocation(p, name)); return at.get(name); } };
    }

    function create(canvas) {
      const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
      if (!gl) return null;
      const pBack = program(gl, VS, BG), pShade = program(gl, VS, SH), pGlass = program(gl, VS, FS);
      const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst);
      for (const k of [1, 2]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 4, gl.FLOAT, false, 32, (k - 1) * 16); gl.vertexAttribDivisor(k, 1); }
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      let size = [1600, 1000], power = 1, view = [0, 0, 1], lamp = { at: [1300, -100], sun: [.55, -.83], tint: [1, 1, 1] };
      const use = (q, shift, grow) => {
        gl.useProgram(q.p); gl.uniform2fv(q.u('size'), size); gl.uniform2fv(q.u('shift'), shift); gl.uniform1f(q.u('grow'), grow);
        gl.uniform1f(q.u('px'), size[0] / canvas.width); gl.uniform1f(q.u('power'), power); gl.uniform3fv(q.u('view'), view); gl.uniform2fv(q.u('light'), lamp.at); gl.uniform2fv(q.u('sun'), lamp.sun); gl.uniform3fv(q.u('tint'), lamp.tint);
      };
      return {
        scene(img, s, pw) { size = s; power = pw; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); },
        draw(data, count, v, light, rings, gleam) {
          view = v; lamp = { at: light.at, sun: light.sun, tint: light.tint };
          const r = Math.min(devicePixelRatio || 1, 2), W = Math.round(canvas.clientWidth * r), H = Math.round(canvas.clientHeight * r);
          if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
          gl.viewport(0, 0, W, H);
          const back = new Float32Array([size[0] / 2, size[1] / 2, size[0] / 2, size[1] / 2, 0, 0, 0, 1]);
          gl.bufferData(gl.ARRAY_BUFFER, back, gl.DYNAMIC_DRAW); use(pBack, [0, 0], 0);
          gl.uniform4fv(pBack.u('ring'), rings.flatMap((g) => [...g.at, 0])); gl.uniform4fv(pBack.u('hole'), rings.flatMap((g) => [...g.hole, 0])); gl.uniform4fv(pBack.u('gleam'), gleam || [0, 0, 0, 0]);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
          gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); const k = size[0] / (size[0] > 800 ? 1600 : 700);
          use(pShade, lamp.sun.map((q) => -8.6 * k * q), 24);   // 그림자는 빛의 반대쪽으로
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
          use(pGlass, [0, 0], 2); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
        }
      };
    }
    return { create };
  })();
  Site.welcome.Glass = Glass;
})();
