/* 컵 속 물 겉면(WebGL). 그림에서 물 자리만 떼어, 머들러가 지나간 곳에서 퍼지는 물결만큼 휘어 다시 그린다. 물결이 없으면 원래 그림과 똑같다.
   젓는 동안의 소용돌이는 연속 그림(js/core/unfold.js)에 들어 있고, 다 저은 뒤의 보라와 크림빛 소용돌이(galaxy)는 여기서 그려 머들러와 같은 쪽으로 계속 돈다 */
(() => {
  'use strict';
  if (!Site.three) return;
  const DROPS = 6;
  const VERTEX = `attribute vec2 a; varying vec2 v; void main() { v = a * .5 + .5; v.y = 1. - v.y; gl_Position = vec4(a, 0., 1.); }`;
  const FRAGMENT = `precision highp float;
varying vec2 v;
uniform sampler2D img;
uniform vec4 crop;          // 그림에서 떼어 낸 자리(x, y, 너비, 높이)
uniform mat3 plane, back;   // 그림 → 물 겉면, 물 겉면 → 그림
uniform vec3 lip;           // 앞쪽 테가 가리는 둥근 선
uniform vec3 sun, sunColor;
uniform vec4 drops[${DROPS}];   // 물결이 시작된 자리, 지난 때, 세기
uniform vec4 whirl;             // 소용돌이: 비치는 만큼, 돈 각(라디안), 가운데로 빨려 든 만큼, 패인 깊이
uniform vec4 tint;              // 그때의 빛 색, 뒤쪽 벽의 그늘
const vec2 EYE = vec2(0., .1);  // 소용돌이의 한가운데
const float TAU = 6.2831853;

vec2 through(mat3 m, vec2 p) { vec3 q = m * vec3(p, 1.); return q.xy / q.z; }
float height(vec2 p) {
  float h = 0.;
  for (int i = 0; i < ${DROPS}; i++) {
    vec4 d = drops[i];
    float far = length(p - d.xy) - .62 * d.z;
    h += d.w * .030 * exp(-2.1 * d.z) * cos(26. * far) * exp(-far * far * 70.);
  }
  return h;
}
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
/* 결. x는 둘레를 도는 쪽이라 n칸마다 처음과 이어진다 */
float grain(vec2 p, float n) {
  p.x *= n;
  vec2 i = floor(p), f = p - i;
  f = f * f * (3. - 2. * f);
  float a = mod(i.x, n), b = mod(i.x + 1., n);
  return mix(mix(hash(vec2(a, i.y)), hash(vec2(b, i.y)), f.x), mix(hash(vec2(a, i.y + 1.)), hash(vec2(b, i.y + 1.)), f.x), f.y);
}
/* 나선을 따라 편 자리: x는 어느 갈래인가(0~1), y는 갈래를 따라 안쪽으로 얼마나 들어왔나 */
vec2 wind(vec2 c, float tight) { float l = log(length(c) + .07); return vec2((atan(c.y, c.x) + tight * l - whirl.y) / TAU, l + whirl.z); }
/* 크림이 감긴 만큼 */
float cream(vec2 c) {
  vec2 s = wind(c, 3.);
  float soft = grain(vec2(s.x, s.y * 1.3), 5.) - .5;
  float mid = grain(vec2(s.x + soft * .05, s.y * 1.1 + 7.), 17.) - .5;
  float fine = grain(vec2(s.x + soft * .04 + mid * .012, s.y * 1.5 + 19.), 46.) - .5;
  float arm = .5 + .5 * cos(2. * TAU * s.x + soft * 1.5 + mid * .9);
  float calm = smoothstep(.02, .26, length(c));                  // 가운데에서는 결이 너무 촘촘해지므로 풀어 준다
  return arm * (1.25 - .35 * arm) - .02 + (mid * .55 + fine * .42) * calm;
}
float hollow(vec2 c) { float q = length(c) / .30; return whirl.w / (1. + q * q); }
/* 금가루: 소용돌이를 타고 가운데로 빨려 들며 반짝인다 */
float dust(vec2 c, float n, float m, float seed) {
  vec2 s = wind(c, 2.4);
  vec2 g = vec2(s.x * n, s.y * m + seed), i = floor(g), f = g - i;
  i.x = mod(i.x, n);
  float pick = hash(i + seed);
  if (pick < .72) return 0.;
  vec2 o = .25 + .5 * vec2(hash(i + seed + 3.1), hash(i + seed + 9.7));
  float r = length(c) + .07;
  vec2 d = (f - o) * vec2(TAU * r / n, r / m);                   // 물 겉면의 길이로
  float glint = .35 + .65 * pow(.5 + .5 * sin(whirl.y * 5. + pick * 90.), 3.);
  float size = .006 + .008 * hash(i + seed + 5.3);
  return glint * (exp(-dot(d, d) / (size * size)) + .25 * exp(-dot(d, d) / (size * size * 9.)));
}
vec3 galaxy(vec2 p) {
  /* 비스듬히 내려다보므로 패인 만큼 더 먼 쪽이 보인다 */
  vec2 c = p - EYE;
  float deep = 0.;
  for (int i = 0; i < 4; i++) deep = hollow(c + vec2(0., 2.3 * deep));
  c += vec2(0., 2.3 * deep);
  float r = length(c), e = .010;
  float m = cream(c);
  float lay = hollow(c);
  vec2 slope = vec2(cream(c + vec2(e, 0.)) - m, cream(c + vec2(0., e)) - m) / e * .016 - vec2(hollow(c + vec2(e, 0.)) - lay, hollow(c + vec2(0., e)) - lay) / e * .9;
  vec3 n = normalize(vec3(-slope, 1.));
  float under = grain(vec2(wind(c * 1.25, 3.6).x, wind(c, 3.).y * 1.2 + 31.), 9.);   // 크림 아래 깊은 물의 결
  float fade = 1. - .5 * smoothstep(.55, 1., r);
  float core = exp(-r * r / .026);
  float k = clamp(m * fade + core * .9, 0., 1.3);
  vec3 color = mix(vec3(.25, .12, .60), vec3(.54, .33, .87), smoothstep(.1, .9, under));
  color = mix(color, vec3(.90, .58, .86), smoothstep(.20, .58, k));
  color = mix(color, vec3(.99, .83, .86), smoothstep(.48, .80, k));
  color = mix(color, vec3(1., .96, .87), smoothstep(.70, 1.08, k));
  float lit = dot(n, sun) - sun.z;
  color *= 1. + clamp(lit, -.45, .6) * 1.15;
  color *= 1. - .42 * smoothstep(.0, .16, lay) * (1. - core);
  vec3 mid = normalize(normalize(vec3(0., -1.3, 1.)) + sun);
  color += sunColor * .34 * pow(max(dot(n, mid), 0.), 42.) * smoothstep(.02, .10, length(slope));
  color += vec3(1., .84, .52) * (dust(c, 19., 5., 1.) + dust(c, 31., 8., 40.)) * (1.15 - .6 * k);
  color += vec3(1., .80, .74) * core * .22;
  color *= tint.rgb * (1. - tint.a * smoothstep(.35, 1., dot(p, normalize(vec2(.55, .8)))));
  return color;
}
void main() {
  vec2 at = crop.xy + v * crop.zw;
  vec2 p = through(plane, at);
  float inside = smoothstep(.995, .95, length(p)) * smoothstep(lip.z + .002, lip.z - .05, length(p - lip.xy));
  if (inside <= 0.) { gl_FragColor = vec4(0.); return; }
  float e = .012;
  float h = height(p);
  vec2 slope = vec2(height(p + vec2(e, 0.)) - h, height(p + vec2(0., e)) - h) / e;
  vec3 n = normalize(vec3(-slope, 1.));

  /* 비친 것과 비쳐 보이는 것이 기운 만큼 밀린다 */
  vec2 look = p + n.xy * vec2(.42, .34) * (1. - .35 * length(p));
  look = look / max(1., length(look) / .93);
  look = lip.xy + (look - lip.xy) / max(1., length(look - lip.xy) / (lip.z - .05));
  vec3 color = texture2D(img, (through(back, look) - crop.xy) / crop.zw).rgb;
  if (whirl.x > 0.) color = mix(color, galaxy(mix(p, look, .3)), whirl.x);

  vec3 level = vec3(0., 0., 1.);
  float lit = dot(n, sun) - dot(level, sun);
  color *= 1. + clamp(lit, -.6, .9) * .85;
  vec3 mid = normalize(normalize(vec3(-normalize(lip.xy) * 1.55, 1.)) + sun);
  float shine = pow(max(dot(n, mid), 0.), 60.) - pow(max(mid.z, 0.), 60.);
  color += sunColor * max(shine, 0.) * .75 * min(1., length(slope) * 3.);
  gl_FragColor = vec4(color, 1.) * inside;
}`;

  const inverse = ([a, b, c, d, e, f, g, h, i]) => {
    const [A, B, C] = [e * i - f * h, f * g - d * i, d * h - e * g];
    const k = 1 / (a * A + b * B + c * C);
    return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((x) => x * k);
  };
  const upright = ([a, b, c, d, e, f, g, h, i]) => [a, d, g, b, e, h, c, f, i];   // WebGL은 세로 줄 순서로 받는다

  const make = (canvas) => {
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
    if (!gl) return null;
    const shader = (kind, text) => { const one = gl.createShader(kind); gl.shaderSource(one, text); gl.compileShader(one); return one; };
    const program = gl.createProgram();
    [shader(gl.VERTEX_SHADER, VERTEX), shader(gl.FRAGMENT_SHADER, FRAGMENT)].forEach((one) => gl.attachShader(program, one));
    gl.linkProgram(program);
    const places = {};
    const spot = (name) => (places[name] ??= gl.getUniformLocation(program, name));
    const ready = Site.linked(gl, program).then(() => {
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(program, 'a');
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]].forEach(([k, x]) => gl.texParameteri(gl.TEXTURE_2D, k, x));
    });
    return {
      ready,
      get lost() { return gl.isContextLost(); },
      picture(source) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source); },
      draw({ crop, plane, lip, sun, sunColor, tint, drops, whirl }) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform4f(spot('crop'), ...crop);
        gl.uniformMatrix3fv(spot('plane'), false, upright(plane));
        gl.uniformMatrix3fv(spot('back'), false, upright(inverse(plane)));
        gl.uniform3f(spot('lip'), ...lip);
        Object.entries({ sun, sunColor }).forEach(([name, value]) => gl.uniform3f(spot(name), ...value));
        gl.uniform4f(spot('tint'), ...tint);
        gl.uniform4f(spot('whirl'), ...whirl);
        gl.uniform4fv(spot('drops'), drops.flat());
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    };
  };
  Site.three.water = { make, DROPS };
})();
