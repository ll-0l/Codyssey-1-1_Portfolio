/* 컵 속 물 겉면의 물결. 그림에서 물 자리만 떼어, 손끝이 닿은 곳에서 퍼지는 물결만큼 휘어 다시 그린다(WebGL).
   물결이 없으면 원래 그림과 똑같다. 소용돌이는 연속 그림(js/core/unfold.js)에 들어 있다 */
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
uniform vec4 drops[${DROPS}];   // 손끝이 닿은 자리, 지난 때, 세기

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
      draw({ crop, plane, lip, sun, sunColor, drops }) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform4f(spot('crop'), ...crop);
        gl.uniformMatrix3fv(spot('plane'), false, upright(plane));
        gl.uniformMatrix3fv(spot('back'), false, upright(inverse(plane)));
        gl.uniform3f(spot('lip'), ...lip);
        Object.entries({ sun, sunColor }).forEach(([name, value]) => gl.uniform3f(spot(name), ...value));
        gl.uniform4fv(spot('drops'), drops.flat());
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    };
  };
  Site.three.water = { make, DROPS };
})();
