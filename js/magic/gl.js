/* WebGL2를 쓰는 데 되풀이되는 일: 프로그램 만들기(program, slots), 그림 올리기, 거리 그림 읽기 */
(() => {
  'use strict';
  const program = (gl, vertex, fragment) => {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].forEach(([kind, code]) => {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      gl.attachShader(p, shader);
    });
    gl.linkProgram(p);
    return p;
  };
  /* 다 만들어진 프로그램의 값 자리들. Site.linked(js/core/pictures.js)로 기다린 뒤에 부른다 */
  const slots = (gl, p) => {
    const at = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i += 1) {
      const name = gl.getActiveUniform(p, i).name.replace('[0]', '');
      at[name] = gl.getUniformLocation(p, name);
    }
    return { p, at };
  };
  const skin = (gl, image) => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  };
  /* 거리 그림(맨 아래 셋째 칸)을 작게 읽어 두고, 손 아래 겉면이 얼마나 가까운지 셈한다 */
  const relief = (image) => {
    const w = 160;
    const h = Math.round(w * image.height / 3 / image.width);
    const pen = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
    pen.drawImage(image, 0, image.height * 2 / 3, image.width, image.height / 3, 0, 0, w, h);
    const { data } = pen.getImageData(0, 0, w, h);
    const cell = (value, size) => Math.min(size - 1, Math.max(0, Math.floor(value * size)));
    return (x, y) => data[(cell(y, h) * w + cell(x, w)) * 4] / 255;
  };

  Site.magic.gl = { program, slots, skin, relief };
})();
