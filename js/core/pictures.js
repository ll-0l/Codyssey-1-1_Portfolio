/* WebGL과 캔버스가 쓰는 그림과 셰이더를 스크롤을 멈추지 않고 준비한다.
   Site.picture(주소): 그림을 받아 다른 일꾼에게 풀게 한다. 풀린 그림(ImageBitmap)이 돌아온다. 2D 캔버스에 쓸 때는 두 번째에 {}를 넣는다
   Site.turn(): 차례를 기다린다. 한 화면에 한 번씩만 차례가 오므로, 큰 그림을 하나 올릴 때마다 부르면 한꺼번에 올라가지 않는다
   Site.linked(gl, 프로그램들): 셰이더가 다 만들어질 때까지 기다린다. 기다리는 동안에도 화면은 움직인다 */
(() => {
  'use strict';
  const RAW = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };   // WebGL에 올릴 때의 값
  const picture = async (src, how = RAW) => {
    const answer = await fetch(src);
    if (!answer.ok) throw new Error(src);
    return createImageBitmap(await answer.blob(), how);
  };

  /* 다른 탭에 가 있어도 이어지도록 60ms가 지나면 화면을 기다리지 않는다 */
  const frame = () => new Promise((done) => {
    const late = setTimeout(done, 60);
    requestAnimationFrame(() => { clearTimeout(late); done(); });
  });
  let line = Promise.resolve();
  const turn = () => { line = line.then(frame); return line; };

  const linked = async (gl, ...programs) => {
    const side = gl.getExtension('KHR_parallel_shader_compile');
    while (side && !gl.isContextLost() && !programs.every((one) => gl.getProgramParameter(one, side.COMPLETION_STATUS_KHR))) await frame();
    programs.forEach((one) => {
      if (gl.getProgramParameter(one, gl.LINK_STATUS)) return;
      throw new Error([gl.getProgramInfoLog(one), ...gl.getAttachedShaders(one).map((shader) => gl.getShaderInfoLog(shader))].filter(Boolean).join(' ') || 'webgl');
    });
  };

  Object.assign(Site, { picture, turn, linked });
})();
