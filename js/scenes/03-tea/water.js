/* 찻물의 겉면. 멈춘 그림에서 찻물 자리만 떼어, 가운데가 파이는 소용돌이와 물결만큼 휘어 다시 그린다(WebGL).
   아무 일도 없으면 원래 그림과 똑같다. 이어지는 동안에는 이음 그림 위에서 같은 일을 한다 */
(() => {
  'use strict';
  if (!Site.three) return;
  const DROPS = 6;
  const VERTEX = `attribute vec2 a; varying vec2 v; void main() { v = a * .5 + .5; v.y = 1. - v.y; gl_Position = vec4(a, 0., 1.); }`;
  const FRAGMENT = `precision highp float;
varying vec2 v;
uniform sampler2D img;
uniform vec4 crop;          // 그림에서 떼어 낸 자리(x, y, 너비, 높이)
uniform mat3 plane, back;   // 그림 → 찻물 판, 찻물 판 → 그림
uniform vec3 lip;           // 앞쪽 테가 가리는 둥근 선
uniform float whirl, turn, eye;
uniform vec3 sun, sunColor, sky;
uniform vec4 drops[${DROPS}];   // 물방울이 떨어진 자리, 지난 때, 세기

vec2 through(mat3 m, vec2 p) { vec3 q = m * vec3(p, 1.); return q.xy / q.z; }
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }

/* 보는 사람에게서 먼 쪽. 소용돌이의 가운데는 앞쪽 테에 가리지 않게 그쪽으로 조금 물러난다 */
vec2 beyond() { return normalize(lip.xy); }
vec2 heart() { return beyond() * .17; }
/* 소용돌이가 만드는 높낮이. 가운데가 파이고 팔 두 갈래가 돈다 */
float swirl(vec2 p) {
  p -= heart();
  float r = length(p);
  float a = atan(p.y, p.x);
  float hole = whirl * (.50 / (1. + pow(r / .24, 2.)) - .03) * smoothstep(0.96, .66, r);
  float arm = whirl * .022 * sin(2. * a + 7. * log(r + .12) - 2. * turn) * smoothstep(.06, .3, r) * smoothstep(.9, .6, r);
  float arm2 = whirl * .010 * sin(3. * a + 13. * log(r + .2) - 3. * turn * 1.3 + 1.) * smoothstep(.2, .5, r) * smoothstep(.9, .65, r);
  return arm + arm2 - hole;
}
float height(vec2 p) {
  float h = swirl(p);
  for (int i = 0; i < ${DROPS}; i++) {
    vec4 d = drops[i];
    float far = length(p - d.xy) - .62 * d.z;
    h += d.w * .030 * exp(-2.1 * d.z) * cos(26. * far) * exp(-far * far * 70.);
  }
  return h;
}
/* 돌면서 감긴 결. 가운데로 갈수록 앞서 도는 나선이다 */
float grain(vec2 p, float r) {
  float a = atan(p.y, p.x) + 3.4 * log(r + .1) - turn;
  vec2 way = vec2(cos(a), sin(a));
  return noise(way * 3.2 + r * 5.) * .55 + noise(way * 8. + r * 11.) * .45;
}
void main() {
  vec2 at = crop.xy + v * crop.zw;
  vec2 p = through(plane, at);
  float inside = smoothstep(.995, .95, length(p)) * smoothstep(lip.z + .002, lip.z - .05, length(p - lip.xy));
  if (inside <= 0.) { gl_FragColor = vec4(0.); return; }
  /* 비스듬히 내려다보므로, 겉면이 내려간 만큼 더 먼 곳이 보인다 */
  vec2 way = beyond() * 1.55;
  float s = -.04, stride = .035 * whirl + .004;
  for (int i = 0; i < 18; i++) { if (swirl(p + way * s) + s >= 0.) break; s += stride; }
  float lo = s - stride;
  for (int i = 0; i < 5; i++) { float mid = (lo + s) * .5; if (swirl(p + way * mid) + mid >= 0.) s = mid; else lo = mid; }
  vec2 q = p + way * s;
  float e = .012;
  float h = height(q);
  vec2 slope = vec2(height(q + vec2(e, 0.)) - h, height(q + vec2(0., e)) - h) / e;
  vec3 n = normalize(vec3(-slope, 1.));
  vec2 c = q - heart();
  float r = length(c);

  /* 비친 것과 비쳐 보이는 것이 기운 만큼 밀린다 */
  vec2 look = q + n.xy * vec2(.42, .34) * (1. - .35 * r);
  look = look / max(1., length(look) / .93);
  float gap = length(look - lip.xy) / (lip.z - .05);
  look = lip.xy + (look - lip.xy) / max(1., gap);
  vec3 color = texture2D(img, (through(back, look) - crop.xy) / crop.zw).rgb;
  float amount = clamp(length(slope) * 2.2, 0., 1.);
  float depth = whirl * smoothstep(.55, .0, r);

  float fine = smoothstep(.52, .78, grain(c, r)) * whirl * smoothstep(.04, .22, r) * smoothstep(.9, .7, r);
  color = mix(color, color * vec3(.62, .46, .42), depth * .75);
  color += color * fine * .55 + vec3(.10, .05, .02) * fine;

  vec3 view = normalize(vec3(-way, 1.));
  vec3 level = vec3(0., 0., 1.);
  float lit = dot(n, sun) - dot(level, sun);
  color *= 1. + clamp(lit, -.6, .9) * .85;
  vec3 mid = normalize(view + sun);
  float shine = pow(max(dot(n, mid), 0.), 60.) - pow(max(mid.z, 0.), 60.);
  color += sunColor * max(shine, 0.) * .75 * min(1., amount * 1.4 + .15);
  float edge = pow(1. - max(dot(n, view), 0.), 3.);
  color += sky * edge * .35 * amount;

  /* 소용돌이의 눈 속으로 다음 장면의 하늘이 비친다 */
  float open = smoothstep(.05 + .30 * eye, .30 * eye - .03, r + .02 * sin(3. * atan(c.y, c.x) - turn * 2.)) * smoothstep(0., .12, eye);
  color = mix(color, sky * (1. + .25 * lit), open);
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
      draw({ crop, plane, lip, whirl, turn, eye, sun, sunColor, sky, drops }) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform4f(spot('crop'), ...crop);
        gl.uniformMatrix3fv(spot('plane'), false, upright(plane));
        gl.uniformMatrix3fv(spot('back'), false, upright(inverse(plane)));
        gl.uniform3f(spot('lip'), ...lip);
        Object.entries({ whirl, turn, eye }).forEach(([name, value]) => gl.uniform1f(spot(name), value));
        Object.entries({ sun, sunColor, sky }).forEach(([name, value]) => gl.uniform3f(spot(name), ...value));
        gl.uniform4fv(spot('drops'), drops.flat());
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    };
  };
  Site.three.water = { make, DROPS };
})();
