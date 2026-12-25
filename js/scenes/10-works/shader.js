/* 10번 돋보기의 셰이더(GLSL). 점 하나마다 책상, 필름, 렌즈 속 가운데 어디인지 보고 색을 정한다.
   미리 그려 둔 빛 그림(k 반사, s 필름에 닿는 빛, d 필름이 없을 때의 책상)에 작품 그림을 곱한다 */
(() => {
  'use strict';
  const VS = `#version 300 es
  in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
  const FS = `#version 300 es
  precision highp float;precision highp sampler2DArray;
  out vec4 o;
  uniform vec2 view,mid,halfs,pic;uniform float s,pitch,edge,pos,night,hot,mag;uniform vec2 note;uniform vec4 soft;uniform vec4 beam;   // beam: 이름의 밑줄 y, 글자 그림의 너비, 필름 한 칸(모두 화면의 점), 밑줄이 그림에서 차지하는 자리
  uniform bool tall;uniform vec3 lens;
  uniform int order[12];                  // 화면에 보이는 칸(가운데가 6번)의 작품
  uniform sampler2D dk,ds,dd,nk,ns,nd,mu,mv;uniform sampler2DArray art,cap;
  const float TOP=1.4;float ink=0.,bl=0.;   // bl: 가운데에서 멀어질수록 초점이 풀리는 정도(0~1)
  const vec2 RING[8]=vec2[8](vec2(.92,.38),vec2(.38,.92),vec2(-.38,.92),vec2(-.92,.38),vec2(-.92,-.38),vec2(-.38,-.92),vec2(.38,-.92),vec2(.92,-.38));
  vec3 lin(vec3 c){return pow(c,vec3(2.2));}
  vec4 cell(ivec2 q){q=clamp(q,ivec2(0),textureSize(mu,0)-1);vec4 a=texelFetch(mu,q,0)*255.,b=texelFetch(mv,q,0)*255.;return vec4((a.x*256.+a.y)/65535.,(b.x*256.+b.y)/65535.,a.z,1.);}
  vec3 place(vec2 uv){                    // 3D 장면에서 이 점에 비치는 필름의 자리
    vec2 t=uv*vec2(textureSize(mu,0))-.5;ivec2 i=ivec2(floor(t));vec2 f=t-floor(t);vec4 n=cell(ivec2(floor(t+.5)));if(n.z<1.)return vec3(0.);
    vec4 q[4];q[0]=cell(i);q[1]=cell(i+ivec2(1,0));q[2]=cell(i+ivec2(0,1));q[3]=cell(i+1);vec4 w=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y);
    vec3 a=vec3(0.);for(int k=0;k<4;k++)if(abs(q[k].z-n.z)<1.)a+=vec3(q[k].xy,1.)*w[k];return vec3(a.xy/max(a.z,1e-4),n.z>200.?2.:1.);}
  float box(vec2 p,vec2 h,float r){vec2 q=abs(p)-h+r;return length(max(q,0.))-r;}
  /* w: 필름 위의 자리(mm, 돋보기 가운데가 0). 돌려주는 값: 색, 필름이 있는 정도 */
  vec4 film(vec2 w,float px,vec3 rim,bool cutout){
    float a=tall?-w.y:w.x,b=tall?w.x:w.y,t=a+pos*pitch,k=floor(t/pitch+.5),f=t-k*pitch;vec2 c=tall?vec2(b,-f):vec2(f,b);
    vec2 full=cutout?vec2(pic.x):pic,sz=vec2(2.*pic.x),g=c/sz+.5;g.y=1.-g.y;vec2 gx=dFdx(w)/sz,gy=dFdy(w)/sz;gx.y=-gx.y;gy.y=-gy.y;   // 그림은 정사각형. 렌즈 밖 필름에는 가운데 칸만, 렌즈 속에는 작품의 배경까지 끝까지 보인다
    int i=clamp(int(k-floor(pos+.5))+6,0,11);float n=float(order[i]);vec3 im=vec3(0.);float soft1=max(px,cutout?0.:bl*2.6),m=smoothstep(0.,1.,.5-box(c,full,1.)/soft1);
    if(cutout){vec3 q=textureGrad(art,vec3(g,n),gx*.7,gy*.7).rgb;im=lin(clamp(q+(q-textureGrad(art,vec3(g,n),gx*3.,gy*3.).rgb)*.55,0.,1.));}   // 렌즈 속: 또렷하게
    else if(m>0.){                        // 렌즈 밖: 흑백으로 어둡게 가라앉고, 멀어질수록 흐려진다. 마우스를 올린 칸만 제 색
      vec2 rad=bl*1.35/sz;float w0=max(length(dFdx(w)),1e-5),big=max(2.6,bl*1./w0);im=vec3(0.);
      for(int e=0;e<8;e++)im+=lin(textureGrad(art,vec3(g+RING[e]*rad*(e%2==0?1.:.55),n),gx*big,gy*big).rgb)*.125;
      float g1=dot(im,vec3(.3,.5,.2));im=abs(k-hot)<.5?im:mix(vec3(g1)*.22,rim,.35);}
    vec3 col=mix(rim,im*(abs(k-hot)<.5?1.5:1.),m);
    ink=0.;
    if(tall&&!cutout&&a>0.){                 // 렌즈 아래의 설명. 필름에 찍혀 함께 흐른다
      float kc=floor((t-note.x)/pitch+.5),fc=t-note.x-kc*pitch;
      if(abs(b)<25.5&&abs(fc)<note.y){vec2 tz=vec2(1./51.,.291667/(2.*note.y)),q=vec2(b/51.+.5,.708333+(fc/(2.*note.y)+.5)*.291667);
        vec4 l=textureGrad(cap,vec3(q,float(order[clamp(int(kc-floor(pos+.5))+6,0,11)])),vec2(dFdx(w).x,-dFdx(w).y)*tz*.75,vec2(dFdy(w).x,-dFdy(w).y)*tz*.75);l*=1.-smoothstep(.12,.5,abs(kc-pos));ink=l.a;col=mix(col,lin(l.rgb/max(l.a,1e-3)),ink);}}
    if(cutout)return vec4(col,1.);
    float h=1e3;                          // 구멍
    if(tall){float y=mod(t+4.65,9.3)-4.65;h=box(vec2(abs(b)-(edge-2.1),y),vec2(.42,.95),.4);}
    else{float u=f+pitch*.5;h=min(box(vec2(u-2.415,abs(b)-12.82),vec2(1.625,.263),.26),1e3);for(int q=1;q<4;q++)h=min(h,box(vec2(u-(float(q)*10.01+1.361),abs(b)-12.82),vec2(.571,.263),.26));}
    float al=max(smoothstep(0.,1.,.5+h/max(px,bl*1.7)),ink);
    return vec4(col,al);}
  vec3 neutral(vec3 c){float x=min(c.r,min(c.g,c.b)),f=x<.08?x-6.25*x*x:.04;c-=f;float p=max(c.r,max(c.g,c.b));if(p<.76)return c;float n=1.-.0576/(p+.24-.76);c*=n/p;return mix(c,vec3(n),1.-1./(.15*(p-n)+1.));}
  float rnd(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  vec3 light(sampler2D K,sampler2D S,sampler2D D,vec2 uv,int zone,vec2 w,float px,vec3 rim,vec3 floorz,vec2 u){
    vec3 k,s,d;if(bl<.01){k=lin(texture(K,uv).rgb);s=lin(texture(S,uv).rgb);d=lin(texture(D,uv).rgb);}
    else{k=s=d=vec3(0.);float lod=bl*soft.z;for(int e=0;e<4;e++){vec2 q=uv+RING[e*2+(e>1?1:0)]*exp2(lod)*.75/vec2(textureSize(K,0));k+=lin(textureLod(K,q,lod).rgb)*.25;s+=lin(textureLod(S,q,lod).rgb)*.25;d+=lin(textureLod(D,q,lod).rgb)*.25;}}
    k*=TOP;s*=TOP;d*=TOP;
    if(zone==0){return k+s*.22;}
    vec4 f=film(w,px,rim,zone==2);bool dim=rim.b<lin(vec3(.26)).b;vec3 room=dim?vec3(.86,.79,.80):vec3(1.,.955,.89),lift=dim?vec3(.0055,.0025,.011):vec3(.010,.006,.012);
    if(zone==1){vec3 dk=d-k;if(tall&&w.y>0.)s=max(s,vec3(.62)*smoothstep(.45,.95,max(k.r,max(k.g,k.b))));if(tall&&w.y>0.)k=mix(k,k*.34/(1.+k*3.),smoothstep(43.,52.,w.y)*(1.-smoothstep(edge-1.2,edge-.7,abs(w.x))));s=mix(s,mix(vec3(.9),s,.25)*room,ink);k*=1.-.93*ink;s=mix(s,min(s,vec3(1.)),.8);return k+f.a*s*f.rgb+(1.-f.a)*dk;}
    s=mix(s,vec3(1.),.6*smoothstep(0.,.3,s.g));k=min(k*.8,vec3(.17));float rr=length(place(uv).xy-.5)*2.;s*=room*mix(1.,.62,smoothstep(.66,1.02,rr));k+=lift*(1.-.5*rr);   // 유리에 비친 빛은 작품을 가리지 않을 만큼만
    
    return k+s*f.rgb;}
  void main(){
    vec2 c=vec2(gl_FragCoord.x,view.y-gl_FragCoord.y),u=(c-mid)/s,uv=clamp(u/(2.*halfs)+.5,.0005,.9995);vec3 g=place(uv);int zone=int(g.z);if(zone!=2)bl=smoothstep(soft.x,soft.y,length(u));
    vec2 w=vec2(0.);
    if(zone==1){float al=g.x*300.-150.,ac=(g.y*2.-1.)*edge;w=tall?vec2(-ac,al):vec2(al,ac);}
    if(zone==2){w=(g.xy-.5)*50.2;w=(w-lens.xy)/lens.z+lens.xy;w/=mag;}
    float px=max(length(dFdx(w)),length(dFdy(w)))*1.1+1e-5;if(px>2.)px=.1;
    vec3 a=vec3(0.),rd=lin(vec3(.114,.102,.302)),rn=lin(vec3(.078,.071,.220));
    if(night<.999)a=light(dk,ds,dd,uv,zone,w,px,rd,lin(vec3(.863,.565,.612)),u);
    if(night>.001)a=mix(a,light(nk,ns,nd,uv,zone,w,px,rn,lin(vec3(.361,.208,.345)),u),night);
    if(tall&&zone!=2){                      // 렌즈가 키운 이름이 필름을 지나 책상까지 빛으로 비친다
      float out1=smoothstep(1.,1.035,length(u)/soft.w);
      for(int e=0;e<2;e++){float kk=floor(pos+.5)+float(e),gap=kk-pos,sc=mix(.42,1.,smoothstep(.34,.0,abs(gap)));vec2 siz=vec2(beam.y,beam.y*.75)*sc,q=vec2((c.x-mid.x)/siz.x+.5,beam.w+(c.y-beam.x-gap*beam.z)/siz.y);
        if(abs(q.x-.5)>.5||q.y<0.||q.y>.708)continue;float n=float(order[int(kk-floor(pos+.5))+6]),dim1=out1*(1.-.85*smoothstep(.12,.5,abs(gap)));vec2 gx=vec2(1./siz.x,0.),gy=vec2(0.,1./siz.y);
        vec4 l=textureGrad(cap,vec3(q,n),gx*.8,gy*.8)*dim1;float halo=0.;for(int j=0;j<8;j++)halo+=textureGrad(cap,vec3(q+RING[j]*.022*vec2(1.,1.333),n),gx*22.,gy*22.).a*.125;halo*=dim1;
        vec3 ink1=lin(l.rgb/max(l.a,1e-3)),lit=mix(vec3(1.22,1.06,.80),vec3(1.05,.77,.45),night);
        if(zone==1)a=mix(a*(1.-.5*halo)+lit*halo*.05,ink1*mix(vec3(1.,.955,.89),vec3(.93,.84,.80),night),l.a);
        else{float grey=dot(a,vec3(.3,.5,.2)),base=mix(.40,.045,night);a*=1.-halo*mix(.80,.45,night);a=mix(a+lit*halo*mix(.0,.03,night),lit*mix(.92,.72,night)*clamp(.75+.25*grey/base,.5,1.15),l.a);}}}
    float l=dot(a,vec3(.3,.5,.2));a=max(l+(a-l)*1.04,0.);a=zone==2?a:neutral(a);a=clamp(a,0.,1.);a=mix(a*12.92,1.055*pow(max(a,1e-5),vec3(1./2.4))-.055,step(.0031308,a));
    vec3 lo=mix(vec3(.040,.032,.060),vec3(.022,.024,.045),night);a=lo+(a*.84+.16*a*a*(3.-2.*a))*(vec3(1.,.982,.940)-lo);   // 공용 film.py와 같은 인화 곡선: 검정은 살짝 뜨고 밝은 곳은 크림빛
    float y=dot(a,vec3(.3,.59,.11));a=y+(a-y)*(1.02-.20*clamp((y-.62)/.38,0.,1.));vec2 v=c/view*2.-1.;a*=1.-.10*pow(clamp(dot(v,v)*.5,0.,1.),1.4);
    vec2 q=floor(c/max(1.,s*1.1));float n=rnd(q)+rnd(q+57.)-1.;a+=n*.022*(.5+2.*y*(1.-y));   // 옛 필름의 고운 알갱이. 책상, 필름, 렌즈 속이 같은 알갱이를 쓴다
    o=vec4(a,1.);}`;

  Site.reel = { VS, FS };
})();
