/* 그림을 그리는 곳. 3D로 미리 렌더링한 성장 과정을 쌓아 두고,
   자리마다 자란 만큼의 그림을 골라 이어 붙인다(WebGL2, 외부 라이브러리 없음). */
(() => {
  'use strict';
  const { growth: Growth, ripple: Ripple } = Site.seven;
  const ROOT = 'images/07-world/live';
  const VS = `#version 300 es
in vec2 p;out vec2 q;void main(){q=p*.5+.5;gl_Position=vec4(p,0,1);}`;
  const FS = `#version 300 es
precision highp float;precision highp sampler2DArray;
in vec2 q;out vec4 o;
uniform vec4 fit;                       // 화면 좌표를 그림 좌표로
uniform sampler2DArray growD,spinD,millD,growN,spinN,millN,pour;  // D: 낮, N: 밤. pour: 떨어지는 물, 앞 절반은 낮이고 뒤 절반은 밤
uniform sampler2D baseD,fullD,balloonD,baseN,fullN,balloonN,field,wave,mask;
uniform vec4 crop,vane,fall,pond,hand,b0,b1,world;uniform vec2 ring,look;uniform vec3 hoop;
uniform mat3 plate;uniform vec4 veil;     // 그림 좌표를 물레 판 위의 자리로, 판이 보이는 자리 그림의 네모
uniform float frames,turns,mills,pours,flow,turn,spun,muddy,wind,time,dark,sweep,rise,glow,bud,clay,ratio;

float inside(vec2 u,vec4 r,float f){vec2 a=smoothstep(r.xy,r.xy+f,u)*smoothstep(r.zw,r.zw-f,u);return a.x*a.y;}
// 자라는 그림의 네모: 행성 아래쪽에서는 좌우를 넓게 풀어 그림자가 끊겨 보이지 않게 한다
float framed(vec2 u){float f=.012+(ratio>1.?.045:.11)*smoothstep(.5,.8,(u.y-world.y)/world.w);vec2 a=smoothstep(crop.xy,crop.xy+vec2(f,.012),u)*smoothstep(crop.zw,crop.zw-vec2(f,.012),u);return a.x*a.y;}
vec3 layers(sampler2DArray s,vec2 u,float f,float n){float a=floor(f);return mix(texture(s,vec3(u,mod(a,n))).rgb,texture(s,vec3(u,mod(a+1.,n))).rgb,f-a);}
// 떨어지는 물: 한 바퀴에 이어지는 낱장을 겹쳐 흘린다
vec3 stream(vec3 k,vec2 u,float s,float half_){
  float m=inside(u,fall,.014)*s;if(m<=0.)return k;
  vec2 g=(u-fall.xy)/(fall.zw-fall.xy);float a=floor(flow);
  return mix(k,mix(texture(pour,vec3(g,mod(a,pours)+half_)).rgb,texture(pour,vec3(g,mod(a+1.,pours)+half_)).rgb,flow-a),m);
}
// 열기구: 따로 그린 그림(왼쪽 반은 색, 오른쪽 반은 알파)을 아래에서 띄워 올린다
vec3 lift(vec3 k,sampler2D s,vec2 u,vec4 r,float i){
  u.y-=(1.-rise)*.07+.0035*sin(time*(.8-.15*i)+i*2.);vec2 g=(u-r.xy)/(r.zw-r.xy);
  if(rise<=0.||g.x<0.||g.x>1.||g.y<0.||g.y>1.)return k;
  vec2 c=vec2(clamp(g.x,.01,.99)*.5,(clamp(g.y,.01,.99)+i)*.5);
  return mix(k,texture(s,c).rgb,texture(s,c+vec2(.5,0.)).r*smoothstep(0.,.5,rise));
}

// 하늘로 솟은 집과 탑은 발밑의 땅이 자란 만큼 함께 자란다
vec2 foot(vec2 u){vec2 p=(u-world.xy)/world.zw;float l=max(length(p),.001),c=mix(.85,.5,clamp(-p.y/l,0.,1.));return world.xy+p*min(1.,c/l)*world.zw;}

// 처음에는 그릇이 통째로 부풀어 떠오르고(clay), 떠오른 뒤에는 손이 닿은 자리부터 마을이 자란다(field). bud: 손 밑이 살짝 먼저 부푼다
const float LUMP=.36;
float grown(vec2 u){vec2 b=(u-hand.xy)*vec2(ratio,1.);return min(1.,LUMP*clay+(1.-LUMP)*texture(field,foot(u)).r+bud*exp(-dot(b,b)/(hand.z*hand.z*3.)));}

vec3 sceneD(vec2 u){
  float t=grown(u),live=0.;vec2 b=(u-hand.xy)*vec2(ratio,1.);
  vec3 k=texture(baseD,u).rgb;
  float c=framed(u);
  if(c>0.){
    vec2 g=(u-crop.xy)/(crop.zw-crop.xy);
    vec3 a=layers(growD,g,min(t*(frames-1.),frames-1.001),frames);
    a=mix(layers(spinD,g,fract(turn)*turns,turns),a,smoothstep(0.,.05,t));
    live=c*smoothstep(.05,.25,length(a-k));k=mix(k,a,c);
  }
  // 고리는 한 바퀴 그려지며 나타난다
  vec3 d=texture(fullD,u).rgb;
  vec2 v=(u-ring)*vec2(ratio,1.7);float an=fract(atan(v.x,v.y)/6.28319+.08),f=sweep*1.08-an;
  float s=smoothstep(0.,.05,f);
  float edge=exp(-f*f/.0006)*smoothstep(0.,.08,sweep)*(1.-smoothstep(.94,1.,sweep));
  vec2 h=(u-ring)*vec2(ratio,1.);float on=sqrt(hoop.x*h.x*h.x+2.*hoop.y*h.x*h.y+hoop.z*h.y*h.y); // 고리 띠 위에서만 1에 가깝다
  float line=smoothstep(.03,.2,length(d-k))*smoothstep(.74,.80,on)*smoothstep(1.06,1.01,on);
  k=mix(k,d,s);k+=line*edge*vec3(1.,.74,.40)*.42;
  float m=inside(u,vane,.006)*s;
  if(m>0.)k=mix(k,layers(millD,(u-vane.xy)/(vane.zw-vane.xy),wind,mills),m);
  k=stream(k,u,s,0.);
  k=lift(lift(k,balloonD,u,b0,0.),balloonD,u,b1,1.);
  // 다 자란 마을의 창과 전구에 불이 들어온다. 손이 머문 곳은 더 환하다
  float g=texture(mask,u).b*smoothstep(.93,1.,t);
  k+=vec3(1.,.60,.24)*g*(glow*.75+hand.w*exp(-dot(b,b)/(hand.z*hand.z))*1.1);
  return k*(1.+.08*sin(3.14159*t)*live);
}
vec3 sceneN(vec2 u){
  float t=grown(u),live=0.;vec2 b=(u-hand.xy)*vec2(ratio,1.);
  vec3 k=texture(baseN,u).rgb;
  float c=framed(u);
  if(c>0.){
    vec2 g=(u-crop.xy)/(crop.zw-crop.xy);
    vec3 a=layers(growN,g,min(t*(frames-1.),frames-1.001),frames);
    a=mix(layers(spinN,g,fract(turn)*turns,turns),a,smoothstep(0.,.05,t));
    live=c*smoothstep(.05,.25,length(a-k));k=mix(k,a,c);
  }
  // 고리는 한 바퀴 그려지며 나타난다
  vec3 d=texture(fullN,u).rgb;
  vec2 v=(u-ring)*vec2(ratio,1.7);float an=fract(atan(v.x,v.y)/6.28319+.08),f=sweep*1.08-an;
  float s=smoothstep(0.,.05,f);
  float edge=exp(-f*f/.0006)*smoothstep(0.,.08,sweep)*(1.-smoothstep(.94,1.,sweep));
  vec2 h=(u-ring)*vec2(ratio,1.);float on=sqrt(hoop.x*h.x*h.x+2.*hoop.y*h.x*h.y+hoop.z*h.y*h.y); // 고리 띠 위에서만 1에 가깝다
  float line=smoothstep(.03,.2,length(d-k))*smoothstep(.74,.80,on)*smoothstep(1.06,1.01,on);
  k=mix(k,d,s);k+=line*edge*vec3(1.,.74,.40)*.42;
  float m=inside(u,vane,.006)*s;
  if(m>0.)k=mix(k,layers(millN,(u-vane.xy)/(vane.zw-vane.xy),wind,mills),m);
  k=stream(k,u,s,pours);
  k=lift(lift(k,balloonN,u,b0,0.),balloonN,u,b1,1.);
  // 다 자란 마을의 창과 전구에 불이 들어온다. 손이 머문 곳은 더 환하다
  float g=texture(mask,u).b*smoothstep(.93,1.,t);
  k+=vec3(1.,.60,.24)*g*(glow*.35+hand.w*exp(-dot(b,b)/(hand.z*hand.z))*1.1);
  return k*(1.+.08*sin(3.14159*t)*live);
}
vec3 scene(vec2 u){if(dark<=0.)return sceneD(u);if(dark>=1.)return sceneN(u);return mix(sceneD(u),sceneN(u),dark);}
// 물레 판에 휘감긴 젖은 흙 자국. 판과 함께 돌고(spun), 그릇과 행성과 방울 뒤로 가려진다
float seen(float n,vec2 g){float r=floor(n/3.);return texture(pour,vec3(g.x,(r+clamp(g.y,.006,.994))*.25,pours*2.))[int(n-r*3.+.5)];}
vec3 wheel(vec3 k,vec2 u,float t){
  vec3 h=plate*vec3(u,1.);vec2 p=h.xy/h.z;float r=length(p);if(r>=1.||u.y<veil.y)return k;
  vec2 g=(u-veil.xy)/(veil.zw-veil.xy);float f=t*(frames-1.),c=min(f<9.?f:f<12.?6.+f/3.:10.+smoothstep(16.,20.,f),10.999),a=floor(c);
  float v=mix(seen(a,g),seen(a+1.,g),c-a);
  vec2 w=(u-ring)*vec2(ratio,1.7);v=mix(v,texture(mask,u).r,smoothstep(0.,.05,sweep*1.08-fract(atan(w.x,w.y)/6.28319+.08)));
  if(v<.01)return k;
  vec2 m=texture(pour,vec3(mix(.003,.997,fract(atan(p.y,p.x)/6.28319-spun)),r,pours*2.+1.)).rg*v*muddy;
  float l=dot(k,vec3(.3,.55,.15));
  vec3 slip=mix(vec3(.93,.60,.44)*(.40+1.05*l),vec3(.86,.47,.29)*(.30+1.6*l),dark),foam=mix(vec3(1.,.96,.90)*(.42+.85*l),vec3(1.,.80,.58)*(.42+1.7*l),dark);
  return mix(mix(k,slip,m.r*.80),foam,m.g*.70);
}
void main(){
  vec2 u=fit.xy+vec2(q.x,1.-q.y)*fit.zw;
  // 가까운 것일수록 손을 따라 더 움직여서 깊이가 생긴다
  vec2 z=(u-ring)*vec2(ratio,1.);u-=look*(.0016+.0052*exp(-dot(z,z)*9.));
  u=clamp(u,vec2(.001),vec2(.999));
  vec2 m=texture(mask,u).rg;float t=grown(u);vec2 c=(u-pond.xy)/pond.zw;float shine=0.;
  if(m.r>.02&&dot(c,c)<1.){vec2 g=c*.5+.5;float e=1./96.;vec2 s=vec2(texture(wave,g+vec2(e,0)).r-texture(wave,g-vec2(e,0)).r,texture(wave,g+vec2(0,e)).r-texture(wave,g-vec2(0,e)).r);u+=s*vec2(.30,.70)*pond.zw*m.r;shine=max(0.,s.y)*m.r*mix(.8,.4,dark);}
  vec3 k;
  if(m.g>.05&&t>.9&&sweep<1.){ // 고리가 그려지기 전의 폭포: 두 번 겹쳐 흘려서 끊기지 않게
    float a=fract(time*.75),b=fract(a+.5);vec2 l=vec2(.0,.034);
    vec2 u1=u-l*a,u2=u-l*b;u1=mix(u,u1,step(.5,texture(mask,u1).g));u2=mix(u,u2,step(.5,texture(mask,u2).g));
    k=mix(scene(u),mix(scene(u1),scene(u2),abs(a*2.-1.)),m.g*.9);
  }else k=scene(u);
  k=wheel(k,u,t);
  o=vec4(k+shine*mix(vec3(1.,.97,.9),vec3(1.,.8,.5),dark),1);
}`;
  let gl, prog, loc = {}, tex = {}, canvas, now = '';
  const UNIT = Object.fromEntries(['growD', 'spinD', 'millD', 'baseD', 'fullD', 'balloonD', 'growN', 'spinN', 'millN', 'baseN', 'fullN', 'balloonN', 'field', 'wave', 'mask', 'pour'].map((n, i) => [n, i]));
  const api = { dark: 0, turn: 0, wind: 0, time: 0, flow: 0, spun: 0, muddy: 1, sweep: 0, rise: 0, glow: 0, bud: 0, clay: 0, look: [0, 0], hand: [0, 0, .1, 0], loaded: { D: false, N: false }, ready: { D: false, N: false } };

  function shader(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  function make(target) {
    const t = gl.createTexture(); gl.bindTexture(target, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(target, k, v);
    return t;
  }
  const use = name => { gl.activeTexture(gl.TEXTURE0 + UNIT[name]); if (tex[name]) gl.deleteTexture(tex[name]); };
  /* 받은 파일은 압축된 채로 들고 있다가 쓸 때 푼다. 낮밤을 여러 번 바꿔도 다시 받지 않는다 */
  const files = new Map();
  const file = url => {
    if (!files.has(url)) files.set(url, fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.blob(); }).catch(e => { files.delete(url); throw e; }));
    return files.get(url);
  };
  const bitmap = async url => createImageBitmap(await file(url));
  const frame = () => new Promise(done => { const t = setTimeout(done, 60); requestAnimationFrame(() => { clearTimeout(t); done(); }); });
  const LAYERS = /grow|spin|mill|pour/;
  /* 아직 받지 않았거나 놓아준 칸에는 1x1 빈 그림을 둔다 */
  function blank(name) {
    const target = LAYERS.test(name) ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D; use(name); tex[name] = make(target);
    if (target === gl.TEXTURE_2D) gl.texStorage2D(target, 1, gl.RGBA8, 1, 1); else gl.texStorage3D(target, 1, gl.RGBA8, 1, 1, 1);
  }

  api.init = async el => {
    canvas = el; gl = el.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    prog = gl.createProgram(); gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); await Site.linked(gl, prog); gl.useProgram(prog);
    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(prog, i).name; loc[a] = gl.getUniformLocation(prog, a); }
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    for (const [k, i] of Object.entries(UNIT)) { gl.uniform1i(loc[k], i); blank(k); }
    /* 처음 그릴 때 드는 준비를 멀리 있을 때 한 점만 그려 미리 끝낸다 */
    gl.viewport(0, 0, 1, 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  };

  /* 바둑판 한 장으로 모은 낱장들을 칸마다 잘라 겹겹이 쌓는다 */
  const COLS = { grow: 8, spin: 4, mill: 4, pour: 8 };
  async function stack(kind, t, dir, count) {
    const k = now, shared = kind === 'pour', name = shared ? kind : kind + t, first = shared && t === 'N' ? count : 0;
    const sheet = await bitmap(`${dir}/${kind}.webp`), cols = COLS[kind], w = sheet.width / cols, h = sheet.height / (count / cols);
    if (now === k && !shared) { use(name); tex[name] = make(gl.TEXTURE_2D_ARRAY); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, w, h, count); }
    /* 한 번에 다 올리면 스크롤이 멈칫하므로 화면 한 번에 네 장씩 나눠 올린다 */
    for (let i = 0; i < count && now === k; i += 4) {
      const cells = await Promise.all(Array.from({ length: Math.min(4, count - i) }, (_, n) => createImageBitmap(sheet, (i + n) % cols * w, Math.floor((i + n) / cols) * h, w, h)));
      await frame();
      if (now === k) { gl.activeTexture(gl.TEXTURE0 + UNIT[name]); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex[name]); }
      cells.forEach((b, n) => { if (now === k) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, first + i + n, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); b.close(); });
    }
    sheet.close();
  }
  /* 떨어지는 물의 묶음 끝에 두 장을 더 둔다: 물레 판이 보이는 자리, 판에 휘감긴 흙 자국 */
  async function plate(url, pours) {
    const k = now, b = await bitmap(url); if (now !== k) { b.close(); return; }
    const w = b.width, h = b.height / 2; use('pour'); tex.pour = make(gl.TEXTURE_2D_ARRAY); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, w, h, pours * 2 + 2);
    const two = await Promise.all([0, 1].map(i => createImageBitmap(b, 0, i * h, w, h))); b.close();
    gl.activeTexture(gl.TEXTURE0 + UNIT.pour); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex.pour);
    two.forEach((c, i) => { gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, pours * 2 + i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, c); c.close(); });
  }
  async function flat(name, url) { const k = now, b = await bitmap(url); if (now !== k) { b.close(); return; } use(name); tex[name] = make(gl.TEXTURE_2D); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b); b.close(); }
  function floats(name, w, h, data) {
    if (!tex[name] || tex[name].w !== w || tex[name].h !== h) { use(name); tex[name] = make(gl.TEXTURE_2D); tex[name].w = w; tex[name].h = h; }
    gl.activeTexture(gl.TEXTURE0 + UNIT[name]); gl.bindTexture(gl.TEXTURE_2D, tex[name]); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, h, 0, gl.RED, gl.FLOAT, data);
  }

  /* 화면 비율이 바뀌면 자리 값과 공통 그림을 다시 받는다 */
  const busy = { D: null, N: null }, folder = t => `${ROOT}/${now}/${t === 'D' ? 'day' : 'night'}`;
  api.open = async (k, s) => {
    now = k; for (const t of 'DN') { api.ready[t] = api.loaded[t] = false; busy[t] = null; }
    for (const n of ['frames', 'turns', 'mills', 'pours', 'ratio']) gl.uniform1f(loc[n], s[n]);
    gl.uniform4f(loc.crop, ...s.crop); gl.uniform4f(loc.vane, ...s.mill); gl.uniform4f(loc.fall, ...s.fall); gl.uniform4f(loc.pond, ...s.pond); gl.uniform4f(loc.world, ...s.world); gl.uniform2f(loc.ring, ...s.ring); gl.uniform3f(loc.hoop, ...s.hoop); gl.uniform4f(loc.b0, ...s.balloons[0]); gl.uniform4f(loc.b1, ...s.balloons[1]);
    gl.uniform4f(loc.veil, ...s.veil); gl.uniformMatrix3fv(loc.plate, false, s.plate);
    await Promise.all([flat('mask', `${ROOT}/${k}/mask.webp`), plate(`${ROOT}/${k}/plate.webp`, s.pours)]);
  };
  /* t: D 낮, N 밤. 첫 화면에 필요한 하늘과 도는 흙부터 받아 보여 주고, 자라는 그림은 이어서 받는다 */
  api.load = (s, t) => { busy[t] = busy[t] || bring(s, t).finally(() => { busy[t] = null; }); return busy[t]; };
  async function bring(s, t) {
    const k = now, dir = folder(t);
    await Promise.all([flat('base' + t, `${dir}/base.webp`), stack('spin', t, dir, s.turns)]); if (now !== k) return; api.ready[t] = true;
    await Promise.all([flat('full' + t, `${dir}/bare.webp`), flat('balloon' + t, `${dir}/balloon.webp`)]);
    for (const [kind, count] of [['grow', s.frames], ['mill', s.mills], ['pour', s.pours]]) await stack(kind, t, dir, count);
    if (now === k) api.loaded[t] = true;
  }
  /* 반대쪽(낮이면 밤) 그림은 파일만 받아 두고, 바꿀 때 그래픽 메모리에 올린다 */
  api.fetch = t => Promise.all(['base', 'spin', 'bare', 'balloon', 'grow', 'mill', 'pour'].map(n => file(`${folder(t)}/${n}.webp`)));
  /* 다 바뀐 뒤에는 쓰지 않는 쪽을 놓아준다 */
  api.free = t => { api.ready[t] = api.loaded[t] = false; for (const n of ['base', 'full', 'balloon', 'grow', 'spin', 'mill']) blank(n + t); };
  /* 멀어지면 모두 내려놓고 캔버스도 비운다. 받는 중이던 것은 now가 달라져 버려진다 */
  api.rest = () => {
    now = '';
    for (const t of 'DN') { api.ready[t] = api.loaded[t] = false; busy[t] = null; }
    for (const n of Object.keys(UNIT)) blank(n);
    canvas.width = canvas.height = 1;
  };
  /* box: 그림 상자의 자리(px). 화면 좌표를 그림 좌표로 바꾸는 값이 된다 */
  api.size = (el, W, H, box) => {
    const fit = [-box.x / box.w, -box.y / box.h, W / box.w, H / box.h];
    const d = Math.min(devicePixelRatio || 1, 2); canvas.width = Math.round(W * d); canvas.height = Math.round(H * d);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform4f(loc.fit, ...fit);
  };
  api.draw = () => {
    /* 처음 그릇은 하늘과 도는 그림만 있으면 그린다. 자란 모습은 나머지 그림까지 다 올라온 뒤에 그린다 */
    const has = api.sweep > 0 || Growth.whole > 0 || Growth.clay > 0 ? api.loaded : api.ready;
    if ((api.dark < 1 && !has.D) || (api.dark > 0 && !has.N)) return false;
    floats('field', Growth.w, Growth.h, Growth.data); floats('wave', Ripple.N, Ripple.N, Ripple.data);
    for (const n of ['dark', 'turn', 'spun', 'muddy', 'wind', 'time', 'flow', 'sweep', 'rise', 'glow', 'bud', 'clay']) gl.uniform1f(loc[n], api[n]);
    gl.uniform2f(loc.look, ...api.look); gl.uniform4f(loc.hand, ...api.hand);
    gl.drawArrays(gl.TRIANGLES, 0, 3); return true;
  };
  Site.seven.stage = api;
})();
