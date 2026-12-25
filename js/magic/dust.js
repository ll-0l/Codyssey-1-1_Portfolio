/* 빛가루: 빛 한 알이 지나간 자리에 남고, 깨어난 ㅇ에서는 감겨 오른다. 자리와 크기만 셈하고 그리기는 light.js가 한다 */
(() => {
  'use strict';
  const COUNT = 110;
  const mix = (a, b, t) => a + (b - a) * t;
  const chance = (a, b) => mix(a, b, Math.random());

  Site.magic.dust = () => {
    const grains = Array.from({ length: COUNT }, () => ({ at: [0, 0, -7], go: [0, 0, 0], life: 1, long: 1, size: 0, kind: 0, ring: -1 }));
    const spots = new Float32Array(COUNT * 6);
    let store = 0;                                            // 아직 뿌리지 않은 빛가루의 수

    /* from: 빛의 자리, pull: 빛의 빠르기, ring: 깨어난 ㅇ의 번호(-1이면 없음) */
    const sow = (g, { from, pull, reach, size, ring, spill, star }, burst) => {
      const round = ring >= 0 && Math.random() < 0.62;
      Object.assign(g, { life: 0, long: chance(1.2, 3.2), size: size * mix(0.5, 2.1, Math.random() ** 3), kind: star && round ? chance(0.73, 0.83) : Math.random(), ring: -1 });
      if (g.kind > 0.72) g.size *= 1.7;
      if (round) {
        Object.assign(g, { ring, turn: Math.random() * 6.28, wide: chance(...spill.wide), lift: chance(...spill.from), rise: spill.rise * chance(0.4, 1.2), spin: spill.spin * chance(0.5, 1.1), grow: spill.grow });
      } else {
        g.at = from.map((v) => v + (Math.random() - 0.5) * size * 1.6);
        g.go = [0, 1, 2].map((i) => (Math.random() - 0.5) * reach * (burst ? 1.5 : 0.22) + pull[i] * 0.16);
      }
    };

    return {
      COUNT,
      spots,
      clear() { grains.forEach((g) => { g.life = 1; }); },
      burst(now) { grains.forEach((g, i) => { if (i % 2) sow(g, now, true); }); },
      step(dt, now, around) {
        const speed = Math.hypot(...now.pull) / now.reach;
        store = Math.min(6, store + dt * (16 + (now.ring >= 0 ? 26 : 0) + Math.min(50, speed * 26)));
        grains.forEach((g, i) => {
          g.life += dt / g.long;
          if (g.life >= 1) {
            if (store > 1) { store -= 1; sow(g, now); }
          } else if (g.ring >= 0) {
            g.turn += dt * g.spin;
            g.lift += dt * g.rise;
            g.wide += dt * g.grow;
            g.at = around(g.ring, g.turn, g.wide, g.lift) ?? g.at;
          } else {
            g.go[1] += dt * now.reach * 0.05;
            g.go = g.go.map((v) => v * Math.exp(-dt * 1.1));
            g.at = g.at.map((v, n) => v + g.go[n] * dt + (n < 2 ? Math.sin(now.t * 1.7 + g.kind * 40 + n * 2) * now.size * 0.72 * dt : 0));
          }
          const shine = g.life < 1 ? Math.min(1, g.life * 7) * (1 - g.life) ** 1.3 * (0.75 + 0.25 * Math.sin(now.t * 7 + g.kind * 60)) : 0;
          spots.set([...g.at, shine, g.size * 2.4, g.kind], i * 6);
        });
        return spots;
      }
    };
  };
})();
