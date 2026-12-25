/* 움직이는 그림(GIF) 만들기. 바깥 라이브러리 없이 색 고르기(중앙값 자르기)와 압축(LZW)을 직접 한다 */
Site.ending.GIF = (() => {
  'use strict';
  /* 색 256칸 가운데 하나는 "앞 장면 그대로"를 뜻하는 투명 칸으로 남긴다 */
  const COLORS = 255,
    CLEAR = 255,
    bin = (r, g, b) => ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
  const palette = (list) => {
    const n = new Float64Array(32768),
      sum = [0, 1, 2].map(() => new Float64Array(32768));
    list.forEach((d) => {
      for (let i = 0; i < d.length; i += 4) {
        const k = bin(d[i], d[i + 1], d[i + 2]);
        n[k]++;
        sum[0][k] += d[i];
        sum[1][k] += d[i + 1];
        sum[2][k] += d[i + 2];
      }
    });
    const all = [];
    for (let k = 0; k < 32768; k++) if (n[k]) all.push({ w: Math.pow(n[k], 0.7), c: sum.map((s) => s[k] / n[k]) });
    /* 색이 가장 넓게 퍼진 상자부터 반으로 나눈다 */
    const box = (p) => {
      let W = 0;
      const m = [0, 0, 0],
        v = [0, 0, 0];
      p.forEach((q) => {
        W += q.w;
        q.c.forEach((x, i) => {
          m[i] += x * q.w;
        });
      });
      m.forEach((x, i) => {
        m[i] = x / W;
      });
      p.forEach((q) =>
        q.c.forEach((x, i) => {
          v[i] += q.w * (x - m[i]) ** 2;
        })
      );
      const ax = v.indexOf(Math.max(...v));
      return { p, m, ax, e: p.length > 1 ? v[ax] : 0 };
    };
    const B = [box(all)];
    while (B.length < COLORS) {
      let k = 0;
      B.forEach((b, i) => {
        if (b.e > B[k].e) k = i;
      });
      const b = B[k];
      if (!b.e) break;
      const lo = b.p.filter((q) => q.c[b.ax] <= b.m[b.ax]),
        hi = b.p.filter((q) => q.c[b.ax] > b.m[b.ax]);
      if (!lo.length || !hi.length) {
        b.e = 0;
        continue;
      }
      B[k] = box(lo);
      B.push(box(hi));
    }
    const pal = new Uint8Array(768);
    B.forEach((b, i) =>
      b.m.forEach((x, j) => {
        pal[i * 3 + j] = Math.round(x);
      })
    );
    pal.size = B.length;
    return pal;
  };
  /* 가장 가까운 색을 찾고, 모자란 만큼은 옆 점으로 넘겨 하늘에 띠가 지지 않게 한다 */
  const mapper = (pal) => {
    const memo = new Int16Array(65536).fill(-1),
      near = (r, g, b) => {
        const k = ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3);
        if (memo[k] >= 0) return memo[k];
        let best = 0,
          d = 1e9;
        for (let i = 0; i < pal.size; i++) {
          const x = pal[i * 3] - r,
            y = pal[i * 3 + 1] - g,
            z = pal[i * 3 + 2] - b,
            e = x * x * 2 + y * y * 4 + z * z * 1.5;
          if (e < d) {
            d = e;
            best = i;
          }
        }
        memo[k] = best;
        return best;
      };
    return (d, w, h, same) => {
      const out = new Uint8Array(w * h);
      let a = new Float32Array(w * 3 + 6),
        b = new Float32Array(w * 3 + 6);
      const fit = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4,
            j = x * 3 + 3;
          if (same && d[i] === same[i] && d[i + 1] === same[i + 1] && d[i + 2] === same[i + 2]) {
            out[y * w + x] = CLEAR;
            continue;
          }
          const r = fit(d[i] + a[j]),
            g = fit(d[i + 1] + a[j + 1]),
            l = fit(d[i + 2] + a[j + 2]),
            p = near(r, g, l);
          out[y * w + x] = p;
          for (let k = 0; k < 3; k++) {
            const e = ((k ? (k > 1 ? l : g) : r) - pal[p * 3 + k]) * 0.8;
            a[j + 3 + k] += e * 0.4375;
            b[j - 3 + k] += e * 0.1875;
            b[j + k] += e * 0.3125;
            b[j + 3 + k] += e * 0.0625;
          }
        }
        [a, b] = [b, a];
        b.fill(0);
      }
      return out;
    };
  };
  const start = (w, h, pal, delay) => {
    let buf = new Uint8Array(1 << 20),
      n = 0;
    const byte = (v) => {
        if (n === buf.length) {
          const t = new Uint8Array(n * 2);
          t.set(buf);
          buf = t;
        }
        buf[n++] = v;
      },
      two = (v) => {
        byte(v & 255);
        byte((v >> 8) & 255);
      },
      text = (s) => [...s].forEach((c) => byte(c.charCodeAt(0)));
    text('GIF89a');
    two(w);
    two(h);
    byte(0xf7);
    byte(0);
    byte(0);
    for (let i = 0; i < 768; i++) byte(pal[i]);
    byte(0x21);
    byte(0xff);
    byte(11);
    text('NETSCAPE2.0');
    byte(3);
    byte(1);
    two(0);
    byte(0);
    const lzw = (px) => {
      byte(8);
      const key = new Int32Array(8192),
        val = new Int16Array(8192),
        sub = new Uint8Array(255);
      let used = 0,
        bits = 0,
        acc = 0,
        size = 9,
        next = 258;
      const push = (v) => {
          sub[used++] = v;
          if (used === 255) {
            byte(255);
            sub.forEach(byte);
            used = 0;
          }
        },
        put = (c) => {
          acc |= c << bits;
          bits += size;
          while (bits >= 8) {
            push(acc & 255);
            acc >>>= 8;
            bits -= 8;
          }
        };
      key.fill(-1);
      put(256);
      let cur = px[0];
      for (let i = 1; i < px.length; i++) {
        const c = px[i],
          k = (cur << 8) | c;
        let s = ((k * 40503) >>> 4) & 8191;
        while (key[s] !== -1 && key[s] !== k) s = (s + 1) & 8191;
        if (key[s] === k) {
          cur = val[s];
          continue;
        }
        put(cur);
        if (next < 4096) {
          if (next === 1 << size) size++;
          key[s] = k;
          val[s] = next++;
        } else {
          put(256);
          key.fill(-1);
          size = 9;
          next = 258;
        }
        cur = c;
      }
      put(cur);
      if (next === 1 << size && size < 12) size++;
      put(257);
      if (bits) push(acc & 255);
      if (used) {
        byte(used);
        for (let i = 0; i < used; i++) byte(sub[i]);
      }
      byte(0);
    };
    return {
      add: (px, x, y, fw, fh, wait = delay) => {
        byte(0x21);
        byte(0xf9);
        byte(4);
        byte(0x05);
        two(wait);
        byte(CLEAR);
        byte(0);
        byte(0x2c);
        two(x);
        two(y);
        two(fw);
        two(fh);
        byte(0);
        lzw(px);
      },
      end: () => {
        byte(0x3b);
        return buf.slice(0, n);
      }
    };
  };
  return { palette, mapper, start };
})();
