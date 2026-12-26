/* 마법의 그림. 외부 라이브러리 없이 WebGL2 셰이더 두 벌: 겉면(ㅇ 안의 다른 시간과 빛 한 알), 빛가루.
   깨어나는 방식(kind): 0 유리, 1 물레의 그릇, 2 잔, 3 도면의 선, 4 마을의 창문, 5 고리 조명 */
(() => {
  'use strict';
  const quad = `#version 300 es
in vec2 p; out vec2 v;
void main(){ v = vec2(p.x, 1. - p.y); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

  const space = `
uniform sampler2D map; uniform vec4 cam; uniform vec3 depth;
float near(vec2 q){ return texture(map, vec2(q.x, (q.y + 2.) / 3.)).r * (depth.z - depth.y) + depth.y; }
vec2 spot(vec3 P){ return vec2((P.x / -P.z - cam.z) / cam.x + .5, .5 - (P.y / -P.z - cam.w) / cam.y); }
vec3 place(vec2 q, float d){ return vec3((q.x - .5) * cam.x + cam.z, (.5 - q.y) * cam.y + cam.w, -1.) * depth.x / d; }`;

  const surface = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform sampler2D here, other, fine, trace;     // 지금 시간의 그림, ㅇ 안의 다른 시간의 그림, 촘촘한 거리, 깨어나는 자리(빨강: 어디, 초록: 언제)
uniform vec4 fit; uniform vec2 px;
uniform vec3 L, C, axis; uniform float R, wake, bloom, open, t, size, reach, dark, show;
uniform float loose;                               // 1이면 물건이 그림과 달라진 때(만져서 자란 뒤). ㅇ 안의 다른 시간만 남기고, 바깥에는 그림을 덮지 않는다
uniform int kind; uniform vec4 eyes[2]; uniform vec2 stir;   // eyes: 그림 없는 장면의 ㅇ(x, y, 반지름, 방식) stir: 깨어난 만큼
${space}
/* 촘촘한 거리: 두 칸에 나눠 담은 값을 둘레 네 점에서 읽어 고르게 잇는다 */
float exact(vec2 q, float d){
  if (kind == 0) return d;
  vec2 n = vec2(textureSize(fine, 0)), g = q * n - .5, f = fract(g); ivec2 b = ivec2(floor(g)); float sum = 0., all = 1e-5;
  for (int i = 0; i < 4; i++) { ivec2 c = ivec2(i & 1, i >> 1); vec2 h = texelFetch(fine, clamp(b + c, ivec2(0), ivec2(n) - 1), 0).rg * 255.;
    float z = (floor(h.r * .5 + .01) * 128. + floor(h.g * .5 + .01)) / 16383. * depth.z, w = (c.x == 1 ? f.x : 1. - f.x) * (c.y == 1 ? f.y : 1. - f.y) * exp(-abs(z - d) * 260.) + 1e-6; sum += z * w; all += w; }
  return sum / all;
}
vec3 lin(vec3 c){ return c * c; }
vec3 bend(vec2 q){ vec2 n = vec2(texture(map, vec2(q.x, q.y / 3.)).r, texture(map, vec2(q.x, (q.y + 1.) / 3.)).r) * 2. - 1.; return vec3(n, sqrt(max(.04, 1. - dot(n, n)))); }
vec3 prismatic(float r){ return exp(-pow((r - vec3(.985, .970, .950)) / .022, vec3(2.))) * vec3(1., .8, .95); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float noise(vec2 p){ vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
void main(){
  vec2 q = (v - .5) * fit.xy + fit.zw;
  vec3 base = texture(here, q).rgb;
  float d = near(q);
  vec2 s = (spot(L) - fit.zw) / fit.xy + .5;           // 빛의 화면 자리
  vec2 to = (v - s) * px / min(px.x, px.y);
  float far = length(to), a = atan(to.y, to.x);

  /* ㅇ: 안에서는 다른 시간이 흐른다 */
  float edge = open * (1. + .035 * sin(a * 3. + t * .9) + .022 * sin(a * 5. - t * 1.3));
  float grain = (noise(v * px / 2.2) - .5) * .006;
  float noon = kind == 0 ? 1. - dark : 0.;             // 첫 화면의 낮: 밝은 종이 위라 가장자리만 알갱이 없이 무르게. 속은 다른 장면처럼 밤 그대로
  float inside = 1. - smoothstep(edge * mix(.90, .82, noon), edge * 1.02 + .002, far + grain * (1. - noon));
  float rim = exp(-pow((far - edge * .97) / (.010 + .035 * open), 2.)) * step(.004, open);
  vec2 lens = q - to / px * min(px.x, px.y) * fit.xy * .10 * smoothstep(edge * .55, edge, far) * inside;
  vec3 then = texture(other, lens).rgb;
  vec3 D = mix(base, then, inside);

  /* 겉면에 내려앉는 빛 */
  float land = step(.02, d) * show * mix(1., inside, loose);
  vec3 warm = vec3(1., .66, .30), violet = vec3(.52, .30, 1.), pink = vec3(1., .38, .50);
  vec3 light = vec3(0.), drawn = vec3(0.);
  if (land > 0.) {
    vec3 P = place(q, max(exact(q, d), .02)), N = bend(q), l = L - P;
    float r = length(l), fall = 1. / (1. + pow(r / (reach * .42), 2.)); fall *= smoothstep(reach * 2.6, reach * .6, r);
    if (fall > .003) {
      float face = max(0., (dot(N, l) / r + .18) / 1.18), shade = 1.;
      for (int i = 1; i < 9; i++) {                    // 빛까지 가는 길이 막혔는지 본다
        vec3 S = P + l * (float(i) - .5 * hash(v * px)) / 9.5; float z = depth.x / max(near(spot(S)), .02), gap = -S.z - z;
        shade *= 1. - .30 * smoothstep(reach * .05, reach * .12, gap) * (1. - smoothstep(reach * .9, reach * 1.6, gap));
      }
      vec3 h = normalize(l / r + normalize(-P));
      float shine = pow(max(dot(N, h), 0.), 46.) * .8;
      /* 빛이 유리 ㅇ을 지나와서 닿는 곳마다 작은 ㅇ을 떨어뜨린다 */
      float side = length(l - N * dot(l, N)) / (reach * .40);
      side += .03 * sin(atan(l.y, l.x) * 4. + t * 1.4);
      vec3 ring = exp(-pow((side - vec3(.94, 1., 1.07)) / .055, vec3(2.))) * 1.5 + exp(-pow((side - vec3(.70, .74, .79)) / .10, vec3(2.))) * .35;
      vec3 tone = mix(warm, vec3(1., .86, .66), .5);
      light += (tone * face * 2.6 + shine * vec3(1., .9, .75) + ring * face * vec3(1.3, .9, 1.5)) * fall * shade * (.8 + .5 * wake);
    }
    /* 깨어난 ㅇ */
    vec3 A = P - C; float up = dot(A, axis); vec3 flat_ = A - axis * up; float rad = length(flat_) / R;
    if (kind == 0) {                                   // 유리: 속에서부터 빛난다
      float glass = smoothstep(depth.y + .0006, depth.y + (depth.z - depth.y) * .45, d);
      float flow = .55 + .45 * sin(atan(A.y, A.x) * 2. - t * 1.7);
      light += lin(texture(here, q).rgb) * glass * wake * flow * mix(6.5, 3., inside) * smoothstep(1.9, 1.2, rad);
      for (int i = 0; i < 2; i++) { float k = fract(t * .18 + float(i) / 2.), w = mix(1.3, 2.7, k); light += mix(violet, pink, k) * exp(-pow((rad - w) / .05, 2.)) * (1. - k) * wake * .22 * (1. - glass); }
    } else if (kind == 1 && rad < 1.06 && up < .06 && up > -.92) {   // 그릇의 손자국을 따라 감겨 오르는 빛
      float turn = atan(flat_.x, dot(flat_, cross(axis, vec3(1., 0., 0.)))) / 6.2832;
      float w = fract(up * 6. / .92 + turn - t * .30);
      float line = smoothstep(.0, .5, w) * smoothstep(1., .62, w), climb = smoothstep(0., .25, bloom * 1.5 - (up + .92) / .92 * .9);
      light += mix(pink, warm, smoothstep(-.9, 0., up)) * pow(line, 3.) * climb * wake * 1.5;
      light += warm * exp(-pow(up / .035, 2.)) * wake * smoothstep(.55, 1., bloom) * 2.2;
    } else if (kind == 1 || kind == 2) {               // 바닥 위로 번져 나가는 ㅇ. 잔에서는 테두리도 함께 데워진다
      if (rad < 2.45) for (int i = 0; i < 3; i++) { float k = fract(t * .16 + float(i) / 3.), w = mix(1., 2.4, k); light += mix(warm, violet, k) * exp(-pow((rad - w) / .045, 2.)) * (1. - k) * wake * mix(.9, .5, float(kind - 1)) * smoothstep(.5, .1, abs(up) - (kind == 2 ? 1.2 : 0.)); }
      if (kind == 2) light += warm * exp(-pow((rad - .97) / .06, 2.) - pow(up / .07, 2.)) * wake * 1.8;
    } else if (kind == 5) {                            // 고리 조명: 빛이 고리를 한 바퀴 돈다
      float turn = fract(atan(A.y, A.x) / 6.2832 - t * .22);
      light += mix(pink, warm, turn) * exp(-pow((rad - 1.) / .05, 2.)) * smoothstep(.35, .05, abs(up)) * (.25 + 1.9 * pow(turn, 5.)) * wake * 1.5;
    }
    if (kind == 3 || kind == 4) {                      // 도면의 선이 그려지고, 창문에 차례로 불이 켜진다
      vec2 k = texture(trace, q).rg;
      float on = smoothstep(k.g, k.g + .05, bloom * 1.06);
      if (kind == 4) light += vec3(1., .70, .30) * k.r * on * (2.6 + .5 * sin(t * 1.3 + k.g * 40.)) * smoothstep(0., .06, bloom);
      else drawn = mix(vec3(1., .62, .20), vec3(1., .80, .42), k.g) * k.r * (on * .72 * wake + 1.3 * exp(-pow((bloom * 1.06 - k.g) / .05, 2.))) * smoothstep(0., .06, bloom);   // 파란 선은 곱해서는 밝아지지 않아 금빛으로 물들인다
    }
  }
  float gain = mix(mix(.34, .75, dark), mix(mix(1.05, .62, noon), .42, dark), inside);   // 낮에는 여리게, 밤에는 또렷하게
  vec3 b2 = lin(D); float lit = max(b2.r, max(b2.g, b2.b)), most = max(light.r, max(light.g, light.b)) * gain;
  light *= gain * mix(1., .34, smoothstep(.35, .80, lit)) / (1. + most * .30);   // 이미 밝은 곳은 조금만 밝혀 하얗게 뭉개지지 않게
  vec3 sum = lin(D) * (1. + light) + light * light * .008;
  float top = max(sum.r, max(sum.g, sum.b)), room = max(.72, max(D.r, max(D.g, D.b)) * max(D.r, max(D.g, D.b)));
  if (top > room) sum = mix(sum, vec3(top), .25 * smoothstep(room, 3., top)) * (room + (1.03 - room) * (1. - exp(-(top - room) / .9))) / top;   // 하얗게 날아가지 않게
  D = sqrt(max(sum, 0.)); { float ink = max(drawn.r, max(drawn.g, drawn.b)); D = mix(D, drawn / max(ink, .001) * vec3(1., .96, .9) + .10 * max(0., ink - .8), clamp(ink, 0., .92)); }

  /* 빛 한 알: 아주 작은 ㅇ. 물건 뒤로 가면 가려진다 */
  float hide = mix(1., smoothstep(-.02, .06, -depth.x / -max(d, .02) + L.z + reach * .02), show * step(.02, d));
  float one = size / (cam.y * -L.z) / fit.y * px.y / min(px.x, px.y);
  vec2 e = mat2(cos(t * .7), -sin(t * .7), sin(t * .7), cos(t * .7)) * to; e.y /= .55 + .45 * abs(cos(t * 1.1));
  float ringy = exp(-pow((length(e) - one) / (one * .30), 2.)), halo = exp(-far / (one * 2.2)) * .55 + exp(-far / (one * 7.)) * .28;
  vec3 glow = mix(vec3(1., .84, .50), vec3(1., .93, .78), dark) * ringy * 1.5 + mix(warm, vec3(1., .8, .5), .5) * halo;
  glow *= hide * (.85 + .15 * sin(t * 2.3));
  /* ㅇ의 가장자리: 얇은 유리처럼 빛이 살짝 갈라진다 */
  float k = far / max(edge, .001), lip = (.45 + .55 * pow(.5 + .5 * sin(a - .9 + t * .15), 2.)) * smoothstep(.02, .06, open);
  vec3 prism = exp(-pow((k - vec3(.985, .965, .945)) / vec3(.030, .030, .034), vec3(2.))) * vec3(1., .82, .95);
  D = mix(D, 1. - (1. - D) * (1. - prism * .50), lip);
  D *= 1. - mix(.16, .06, noon) * exp(-pow((k - 1.035) / .035, 2.)) * lip;
  float cover = max(max(inside, smoothstep(1.13, 1.05, k) * step(.004, open) * (1. - loose)), min(1., dot(light + drawn, vec3(1.)) * 4.) * land);
  /* 그림 없이 빛만 얹는 장면: 렌즈는 속이 환해지고, 릴에는 빛이 감긴다 */
  for (int i = 0; i < 2; i++) if (eyes[i].z > 0. && stir[i] > .002) {
    vec2 z = (v - eyes[i].xy) * px / min(px.x, px.y) / eyes[i].z; float r = length(z), turn = atan(z.y, z.x) / 6.2832;
    if (eyes[i].w < 1.5) { float w = fract(turn - r * 3.2 + t * .24), ring = fract(turn + t * .24); glow += mix(warm, vec3(1., .85, .6), w) * pow(w, 4.) * (1. - smoothstep(.90, 1., w)) * smoothstep(1., .92, r) * smoothstep(.30, .40, r) * stir[i] * .75; glow += warm * exp(-pow((r - .97) / .05, 2.)) * (.25 + 1.1 * pow(ring, 6.) * (1. - smoothstep(.88, 1., ring))) * stir[i] * .5; }
    else { glow += vec3(1., .82, .56) * smoothstep(1., .2, r) * stir[i] * .16; float e = fract(turn - t * .10); glow += prismatic(r) * pow(e, 3.) * (1. - smoothstep(.90, 1., e)) * stir[i] * .8; }
  }
  vec3 src = (D - base * (1. - cover)) * show;
  cover *= show; glow *= 1. - .62 * clamp(D, 0., 1.) * land; src += glow; cover = max(cover, clamp(max(glow.r, glow.g) * mix(.95, .7, dark), 0., 1.));
  o = vec4(max(src, 0.), cover);
}`;

  const dustV = `#version 300 es
precision highp float;
in vec4 at; in vec2 look; out float a; out float mode; out float tint;
uniform vec4 fit; uniform vec2 px; uniform float show;
${space}
void main(){
  vec2 q = spot(at.xyz), s = (q - fit.zw) / fit.xy + .5; float d = near(clamp(q, .001, .999)), gap = depth.x / max(d, .02) + at.z;
  a = at.w * mix(1., smoothstep(-.03, .02, gap), show * step(.02, d)); mode = look.y; tint = fract(look.y * 7.3);
  gl_Position = vec4(s.x * 2. - 1., 1. - s.y * 2., 0., 1.);
  gl_PointSize = max(2., look.x / (cam.y * -at.z) / fit.y * px.y);
}`;
  const dustF = `#version 300 es
precision mediump float;
in float a; in float mode; in float tint; out vec4 o; uniform float dark;
void main(){
  vec2 p = gl_PointCoord * 2. - 1.; float r = length(p), v;
  if (mode > .84) v = exp(-pow((r - .55) / .13, 2.)) + .25 * exp(-r * r * 5.);                                    // 작은 ㅇ
  else if (mode > .72) v = exp(-abs(p.x) * 14.) * exp(-abs(p.y) * 3.2) + exp(-abs(p.y) * 14.) * exp(-abs(p.x) * 3.2) + exp(-r * r * 40.);
  else v = exp(-r * r * 22.) + .28 * exp(-r * 4.5);
  v *= smoothstep(1., .75, r) * a;
  vec3 c = tint < .55 ? vec3(1., .82, .48) : tint < .8 ? vec3(1., .60, .62) : vec3(.72, .60, 1.);
  c = mix(c, vec3(1., .97, .9), clamp(v - .45, 0., 1.) * .8);
  o = vec4(c * v, v * .55);
}`;
  Site.magic.shaders = { quad, surface, dustV, dustF };
})();
