/* WebGL과 캔버스가 쓰는 그림과 셰이더를 스크롤을 멈추지 않고 준비한다.
   Site.picture(주소): 그림을 받아 다른 일꾼에게 풀게 한다. 풀린 그림(ImageBitmap)이 돌아온다. 2D 캔버스에 쓸 때는 두 번째에 {}를 넣는다. 이미 받아 둔 것(Blob)을 넣어도 된다
   Site.turn(): 차례를 기다린다. 한 화면에 한 번씩만 차례가 오므로, 큰 그림을 하나 올릴 때마다 부르면 한꺼번에 올라가지 않는다
   Site.lull(급한가): 스크롤이 잠깐(0.25초) 쉴 때까지 기다린다. 장면이 넘어가는 도중에 무거운 준비를 하면 화면이 멎는다. 급한가()가 참이 되거나 5초가 지나면 더 기다리지 않는다
   Site.empty(캔버스들): 다 쓴 캔버스를 바로 비운다. 사파리는 놓아준 캔버스의 메모리를 한참 뒤에야 거둔다
   Site.linked(gl, 프로그램들): 셰이더가 다 만들어질 때까지 기다린다. 기다리는 동안에도 화면은 움직인다
   Site.warm(gl, 그림 칸 수, 겹겹이 쌓은 그림 칸 수): 준비가 끝난 프로그램으로 한 점만 미리 그린다. 프로그램과 그림 칸 번호(0부터 차례로)를 정한 뒤에 부른다 */
(() => {
  'use strict';
  const RAW = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };   // WebGL에 올릴 때의 값
  const picture = async (src, how = RAW) => {
    if (src instanceof Blob) return createImageBitmap(src, how);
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

  let slid = 0;
  addEventListener('scroll', () => { slid = performance.now(); }, { passive: true });
  const lull = async (hurry = () => false, most = 5000) => {
    const since = performance.now();
    while (!hurry() && performance.now() - slid < 250 && performance.now() - since < most) await new Promise((done) => setTimeout(done, 50));
  };

  const empty = (...sheets) => sheets.forEach((one) => { if (one) one.width = one.height = 0; });

  const linked = async (gl, ...programs) => {
    const side = gl.getExtension('KHR_parallel_shader_compile');
    while (side && !gl.isContextLost() && !programs.every((one) => gl.getProgramParameter(one, side.COMPLETION_STATUS_KHR))) await frame();
    programs.forEach((one) => {
      if (gl.getProgramParameter(one, gl.LINK_STATUS)) return;
      throw new Error([gl.getProgramInfoLog(one), ...gl.getAttachedShaders(one).map((shader) => gl.getShaderInfoLog(shader))].filter(Boolean).join(' ') || 'webgl');
    });
  };

  /* 셰이더는 처음 그리는 순간 그래픽 카드가 한 번 더 준비하느라 오래 걸린다. 멀리 있을 때 빈 그림으로 한 점만 그려 그 준비를 끝낸다 */
  const warm = (gl, samplers, layered = 0) => {
    const spare = Array.from({ length: samplers + layered }, (_, i) => {
      const kind = i < samplers ? gl.TEXTURE_2D : gl.TEXTURE_2D_ARRAY;
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(kind, texture);
      if (layered && i >= samplers) gl.texImage3D(kind, 0, gl.RGBA, 1, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      else gl.texImage2D(kind, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      return texture;
    });
    gl.viewport(0, 0, 1, 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 3);
    gl.flush();   // 안 보이는 캔버스는 화면에 나올 때까지 그리기를 미룬다. 지금 그리게 한다
    spare.forEach((texture) => gl.deleteTexture(texture));
  };

  Object.assign(Site, { picture, turn, lull, empty, linked, warm });
})();
