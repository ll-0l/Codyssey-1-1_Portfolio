/* 유리 그리기: 한 점을 맞아 깨진 판유리 너머로 배경 그림을 꺾어 보인다 (WebGL2, 외부 라이브러리 없음).
   판 한 장을 3D로 깨뜨려 미리 구운 그림(images/01-welcome/shards.webp)을 조각마다 제 자리에서 읽는다. 어디까지가 어느 조각인지는 cracks.webp가 알려 준다 */
(() => {
  'use strict';
  const Glass = (() => {
    const VS = `#version 300 es
    layout(location=0) in vec2 q;            // 사각형 꼭짓점
    layout(location=1) in vec4 a;            // 중심 x, y, 반너비, 반높이
    layout(location=2) in vec4 b;            // 회전, 기울기 x, y, 투명도
    layout(location=3) in vec4 k;            // 구운 판에서 조각의 중심 x, y와 반너비, 조각의 번호
    uniform vec2 size; uniform float grow;
    out vec2 p; out vec2 w; flat out vec4 A; flat out vec4 B; flat out vec4 home;
    void main(){
      p = q*(a.zw + grow); float c=cos(b.x), s=sin(b.x);
      w = a.xy + mat2(c,s,-s,c)*p; A=a; B=b; home=k;
      gl_Position = vec4(w/size*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`;
    const FILM = `
    // 필름: 종이 그림에 구운 것과 같은 고운 알갱이. 화면에 고정돼 유리와 빛이 종이와 한 장의 사진으로 보인다
    float h1(vec2 v){ vec3 q=fract(vec3(v.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    float grain(vec2 v){ v/=size.x>800.?1.25:size.x/560.; vec2 i=floor(v), f=fract(v); f*=f*(3.-2.*f);
      return (mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y)-.5)*3.6; }
    vec3 lit(vec3 c, vec3 add){ return 1.-(1.-c)*(1.-clamp(add,0.,.92)); }          // 빛은 겹쳐 인화하듯 더해 하얗게 타지 않는다
    const vec3 HALO=vec3(1.,.50,.23);                                               // 밝은 빛 둘레의 붉은 번짐
    // 여는 장면: 이름이 배어 나오기 전에는 앞의 ㅇ과 그 그림자만 남기고 빈 종이를 보인다
    uniform sampler2D paper; uniform sampler2D fleck; uniform float name; uniform vec4 heart; uniform float knit;
    vec3 veil(vec3 c, vec2 P){
      if(name>=1.) return c;
      vec2 v=(P-heart.xy)/heart.z, lean=vec2(-.46,.50); float k=clamp(dot(v,lean)/dot(lean,lean),0.,1.);
      float keep=smoothstep(1.14,1.03,length(v-lean*k))*smoothstep(1.17,1.03,v.y);  // 바로 아래에 글자의 획이 있다
      float far=length(v), front=mix(.6,11.,name*name), ink=smoothstep(front-2.6,front,far);
      vec3 q=texture(paper,P/size).rgb; float t=texture(fleck,P/knit).r;
      q=t<.5?q-(1.-2.*t)*q*(1.-q):q+(2.*t-1.)*(sqrt(q)-q);                          // CSS의 soft-light와 같은 식
      q*=mix(vec3(1.),vec3(.65,.58,.80)+(t-.5)*.55,smoothstep(1.06,.92,length(v-lean)));       // 획에 가려 있던 그림자의 끝
      return mix(q,c,max(keep,1.-ink)); }
    vec4 look(vec2 at, float bias){ return vec4(veil(texture(tex,at,bias).rgb,at*size),1.); }       // 바탕을 읽는 길은 이 둘뿐이다
    vec4 haze(vec2 at, float lod){ return vec4(veil(textureLod(tex,at,lod).rgb,at*size),1.); }`;
    const COMMON = `#version 300 es
    precision highp float; precision highp int;
    in vec2 p; in vec2 w; flat in vec4 A; flat in vec4 B; flat in vec4 home; out vec4 o;
    uniform sampler2D tex; uniform sampler2D mold; uniform sampler2D cracks; uniform vec2 size; uniform vec3 view; uniform float px; uniform vec2 light; uniform vec2 sun; uniform vec3 tint;   // sun: 빛이 오는 쪽, tint: 빛의 색
    uniform float dust;                                                             // 맞은 자리의 하얀 가루와 잔금(0~1)
    // 구운 판 여섯: 가로 어긋남, 세로 어긋남 / 지나온 빛, 하얀 가루와 잔금 / 낮에 비친 빛, 밤에 비친 빛
    const vec2 CELL=vec2(1155.,690.), FROM=vec2(40.,92.), HIT=vec2(842.,470.); const float DENSE=0.75987, SHARP=1.5;          // DENSE, SHARP: 판의 한 단위에 든 칸 수(구운 판, 번호 판)
    vec3 read(int sheet, vec2 u){ return textureLod(mold,(vec2(sheet%2,sheet/2)*CELL+clamp(u,vec2(1.),CELL-1.))/CELL/vec2(2.,3.),max(0.,log2(px*home.z/A.z*DENSE))).rgb; }
    float away(float v){ v=v*2.-1.; return sign(v)*v*v*200.; }
    float mine(ivec2 t){ if(any(lessThan(t,ivec2(0)))||any(greaterThanEqual(t,textureSize(cracks,0)))) return 0.; return step(abs(texelFetch(cracks,t,0).r*255.-home.w),.5); }      // 판 밖에는 조각이 없다
    vec4 rnd(float n){ return fract(sin(vec4(n,n+37.,n+71.,n+113.)*vec4(12.9898,78.233,39.425,93.989))*43758.5453); }` + FILM;
    /* 유리 조각: 넓은 면은 맑아서 뒤가 비치고, 두꺼운 옆면이 바탕을 멀리서 끌어와 날카로운 흰 선과 옅은 무지갯빛으로 갈라진다.
       alone은 이름이 드러난 뒤 혼자 남은 정도(B.w에서 1을 넘는 만큼) */
    const FS = COMMON + `
    void main(){
      float k=home.z/A.z; vec2 at=home.xy+p*k, u=(at-FROM)*DENSE, j=(at-FROM)*SHARP-.5, i=floor(j), f=j-i; ivec2 t=ivec2(i);          // k: 화면 단위를 판 단위로
      float cover=mix(mix(mine(t),mine(t+ivec2(1,0)),f.x),mix(mine(t+ivec2(0,1)),mine(t+ivec2(1,1)),f.x),f.y), e=clamp(px*k*SHARP*.5,.3,.5);
      cover=smoothstep(.5-e,.5+e,cover); if(cover<.01) discard;
      float alone=clamp(B.w-1.,0.,1.), night=step(sun.x,0.); float cs=cos(B.x), sn=sin(B.x); mat2 R=mat2(cs,sn,-sn,cs); vec4 z=rnd(home.w);
      vec2 bend=vec2(away(read(0,u).r),away(read(1,u).r)); float far=length(bend), side=smoothstep(12.,40.,far); vec2 go=R*bend/k;
      // 조각마다 바탕을 다른 자리, 각도, 크기로 끌어와 비춘다. 색은 비치지만 뒤의 이름은 뒤섞여 읽히지 않는다. 혼자 남은 조각은 바로 뒤를 비춘다
      float messy=1.-alone, turn=(z.x<.5?-1.:1.)*(.25+.9*z.y)*messy, zoom=mix(1.,.75+.75*z.z,messy), way=z.w*6.283;
      vec2 from=A.xy+mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*(w-A.xy)*zoom+(vec2(cos(way),.8*sin(way))*(100.+90.*z.y)*messy+B.yz*90.)/k;
      float lod=log2(max(px*view.z*zoom*float(textureSize(tex,0).x)/size.x,.01)); vec3 c;
      if(side<.002) c=haze(((from+go)*view.z+view.xy)/size,lod).rgb;
      else for(int i=0;i<3;i++){ float f=1.+(float(i)-1.)*.12*side; c[i]=haze(((from+go*f)*view.z+view.xy)/size,lod+.6*side)[i]; }
      vec3 around=haze((w*view.z+view.xy)/size,6.).rgb; float amb=clamp(dot(around,vec3(.3,.5,.2))*1.15,.45,1.);
      float thru=pow(min(read(2,u).r/.92,1.),1.2); c=c*thru+vec3(.15,.09,.36)*amb*(1.-thru);                         // 옆면이 빛을 잃은 자리도 검정이 아니라 짙은 보라로 남는다
      // 옆면의 옅은 무지갯빛: 꺾인 방향과 크기에 따라 분홍, 하늘, 연두로 돈다
      vec3 hue=.5+.5*cos(atan(bend.y,bend.x)*1.5+far/34.+vec3(0.,2.1,4.2)+B.y*30.); c=mix(c,(hue*.75+vec3(.25,.18,.36))*amb,side*(1.-.25*thru)*.30);
      // 넓은 면에 비친 빛: 몇 조각만 한쪽 끝이 밝고, 움직이면 함께 흐른다
      vec2 q=p*k/70.; float sheen=pow(clamp(.5+.5*dot(q,vec2(cos(z.x*6.283),sin(z.x*6.283)))+B.y*6.,0.,1.),1.6)*pow(z.z,2.2)*(1.-side);
      c=lit(c,mix(vec3(.86,.95,1.),vec3(1.,.90,.96),step(.5,z.y))*sheen*mix(.52,.20,night));
      vec3 shine=read(4+int(night),u); c=lit(c,shine*shine*mix(1.,.9,night)+(vec3(.60,.56,.98)*side*.30+vec3(.62,.56,.95)*(1.-side)*.06)*alone*night);
      // 맞은 자리: 잘게 부서진 유리는 빛을 흩어 하얗게 보인다
      float powder=read(3,u).r*dust*(1.-.85*alone); c=mix(c,mix(vec3(.96,.94,1.),vec3(.80,.78,.95),night),powder*(.94+grain(w)*.03));
      if(side>.002||alone>0.){ float lum=dot(c,vec3(.3,.59,.11)); c+=grain(w)*.0092*(.5+2.*lum*(1.-lum)); }
      o=vec4(clamp(c,0.,1.),1.)*cover*min(B.w,1.);
    }`;
    /* 조각이 종이에 드리운 그림자. 번호가 같은 자리를 여러 번 읽어 가장자리를 흐린다. 겹친 자리가 두 번 어두워지지 않게 더 어두운 쪽만 남긴다(MIN) */
    const SH = COMMON + `
    void main(){
      float k=home.z/A.z, alone=clamp(B.w-1.,0.,1.), night=step(sun.x,0.); vec2 L=normalize(sun); float cs=cos(B.x), sn=sin(B.x); mat2 R=mat2(cs,-sn,sn,cs); float s=0.;
      for(int i=0;i<12;i++){ float r=sqrt((float(i)+.5)/12.), g=float(i)*2.4; vec2 v=w-A.xy+(L*15.+vec2(cos(g),sin(g))*r*13.)/k;       // 해가 있는 쪽으로 거슬러 올라가 유리에 가렸는지 본다
        s+=mine(ivec2((home.xy+R*v*k-FROM)*SHARP)); }
      s*=1./12.; if(s<.02) discard;
      vec3 paper=look((w*view.z+view.xy)/size,0.).rgb, under=haze((w*view.z+view.xy)/size,4.).rgb;            // 그림자 색은 그 자리 종이색에서 나온다
      float a=s*s*(3.-2.*s)*mix(.42,.62,night)*(1.+grain(w)*.05)*min(B.w,1.); o=vec4(mix(vec3(1.),paper*(1.-a)+under*vec3(.45,.40,.66)*a,smoothstep(.02,.10,s)),1.); }`;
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
    void main(){ vec2 P=w*view.z+view.xy; vec3 c=look(P/size,0.).rgb;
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

    function create(canvas, mold, cracks) {
      const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
      if (!gl) return null;
      const pBack = program(gl, VS, BG), pShade = program(gl, VS, SH), pGlass = program(gl, VS, FS);
      const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst);
      for (const k of [1, 2]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 4, gl.FLOAT, false, 32, (k - 1) * 16); gl.vertexAttribDivisor(k, 1); }
      const kinds = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, kinds); gl.bufferData(gl.ARRAY_BUFFER, 16, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(3, 1); gl.bindBuffer(gl.ARRAY_BUFFER, inst);
      const load = (slot, inner, format, img, near) => {                           // 구운 그림을 제 자리에 올린다
        gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, inner, format, gl.UNSIGNED_BYTE, img);
        for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
        if (near) for (const way of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, way, gl.NEAREST);
        else { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 2); }
      };
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      load(3, gl.RGB8, gl.RGB, mold); load(4, gl.R8, gl.RED, cracks, true);         // 3번 자리: 구운 유리판, 4번 자리: 조각의 번호
      gl.activeTexture(gl.TEXTURE0);
      /* 여는 장면에만 쓰는 빈 종이(1번 자리)와 솜결(2번 자리). 다 쓰면 1화소로 줄인다 */
      const blank = [1, 2].map((unit) => {
        const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
        const wrap = unit === 1 ? gl.MIRRORED_REPEAT : gl.REPEAT;
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        return (img) => {
          gl.activeTexture(gl.TEXTURE0 + unit);
          if (img) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
          else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128]));
          gl.activeTexture(gl.TEXTURE0);
        };
      });
      blank.forEach((fill) => fill(null));
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      let name = 1, spot = [0, 0, 1, 0], knit = 280;
      let size = [1600, 1000], view = [0, 0, 1], lamp = { at: [1300, -100], sun: [.55, -.83], tint: [1, 1, 1] };
      let dust = 1;
      const use = (q, grow = 0) => {
        gl.useProgram(q.p); gl.uniform2fv(q.u('size'), size); gl.uniform1f(q.u('grow'), grow); gl.uniform1f(q.u('dust'), dust);
        gl.uniform1f(q.u('px'), size[0] / canvas.width); gl.uniform1i(q.u('mold'), 3); gl.uniform1i(q.u('cracks'), 4); gl.uniform3fv(q.u('view'), view); gl.uniform2fv(q.u('light'), lamp.at); gl.uniform2fv(q.u('sun'), lamp.sun); gl.uniform3fv(q.u('tint'), lamp.tint);
        gl.uniform1i(q.u('paper'), 1); gl.uniform1i(q.u('fleck'), 2); gl.uniform1f(q.u('name'), name); gl.uniform4fv(q.u('heart'), spot); gl.uniform1f(q.u('knit'), knit);
      };
      let last = 0, pace = 16, run = 0, fine = 1, still = true;                    // 한 장에 걸리는 시간과 그에 맞춘 고움
      return {
        /* 빈 종이와 솜결 그림, 솜결 한 칸의 크기(그림의 좌표). 비우려면 인수 없이 부른다 */
        sheet(ground = null, fleck = null, wide = 280) { blank[0](ground); blank[1](fleck); knit = wide; },
        /* 이름이 드러난 정도(0~1)와 앞의 ㅇ 자리 */
        reveal(value, at) { name = value; if (at) spot = [...at, 0]; },
        scene(img, s) { size = s; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); },
        shapes(list) { gl.bindBuffer(gl.ARRAY_BUFFER, kinds); gl.bufferData(gl.ARRAY_BUFFER, list, gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, inst); },   // 조각마다 판에서의 자리와 번호
        set dust(value) { dust = value; },                                       // 맞은 자리의 하얀 가루와 잔금을 켜고 끈다(0~1)
        rest(on) { const again = on && !still && fine < 1; still = on; return again; },                 // 멈췄는지 알린다. 곱게 한 장 더 그려야 하면 true
        draw(data, count, v, light, rings, gleam) {
          view = v; lamp = { at: light.at, sun: light.sun, tint: light.tint };
          const t = performance.now(), gap = t - last; last = t;
          if (gap < 250) { pace += (gap - pace) * .2; if (++run > 6 && pace > 25 && fine > .5) { fine = Math.max(.5, fine * .8); run = 0; } } else { pace = 16; run = 0; }
          const r = Math.min(devicePixelRatio || 1, 2) * (still ? 1 : fine), W = Math.round(canvas.clientWidth * r), H = Math.round(canvas.clientHeight * r);
          if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
          gl.viewport(0, 0, W, H);
          const back = new Float32Array([size[0] / 2, size[1] / 2, size[0] / 2, size[1] / 2, 0, 0, 0, 1]);
          gl.bufferData(gl.ARRAY_BUFFER, back, gl.DYNAMIC_DRAW); use(pBack);
          gl.uniform4fv(pBack.u('ring'), rings.flatMap((g) => [...g.at, 0])); gl.uniform4fv(pBack.u('hole'), rings.flatMap((g) => [...g.hole, 0])); gl.uniform4fv(pBack.u('gleam'), gleam || [0, 0, 0, 0]);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
          gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
          const grow = 30 * size[0] / Math.max(...size) * .9;                       // 그림자가 조각 밖으로 번지는 만큼
          gl.blendEquation(gl.MIN); use(pShade, grow); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
          gl.blendEquation(gl.FUNC_ADD); use(pGlass); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
        }
      };
    }
    return { create };
  })();
  Site.welcome.Glass = Glass;
})();
