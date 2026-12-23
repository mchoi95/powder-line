// Deterministic tree placement plus a spatial index for collisions.
import { hash2, clamp, lerp, smooth, vnoise } from './noise.js';
const CELL = 5.4, HASH = 8;
export const KINDS = ['fir', 'fir', 'fir', 'birch', 'birch', 'birch'];
export class Forest {
  constructor(t, density = 1) {
    const nx = Math.floor((t.x1 - t.x0 - 12) / CELL), nz = Math.floor((t.z1 - t.z0 - 12) / CELL), a = [], [t0, t1] = t.mountain.treeLine, bk = t.mountain.birch;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = t.x0 + 6 + (i + 0.08 + 0.84 * hash2(i, j, 1)) * CELL, z = t.z0 + 6 + (j + 0.08 + 0.84 * hash2(i, j, 2)) * CELL;
      const f = t.field(t.forest, x, z); if (hash2(i, j, 3) > f * 0.98 * density) continue;
      const y = t.gridHeight(x, z), birchy = clamp(0.46 + 0.6 * vnoise(x / 140, z / 140, 41) + 0.35 * smooth(700, 950, y));
      const birch = hash2(i, j, 4) < (bk ? clamp(bk + 0.5 * vnoise(x / 110, z / 110, 41)) : birchy), k = (birch ? 3 : 0) + Math.floor(hash2(i, j, 5) * 2.999);
      let s = birch ? lerp(0.72, 1.2, hash2(i, j, 6)) : lerp(0.42, 1.25, hash2(i, j, 6) ** 0.8); s *= lerp(1, 0.68, smooth(t0, t1, y));
      a.push(x, y, z, s, k, hash2(i, j, 7) * 6.2832);
    }
    this.data = Float32Array.from(a); this.n = a.length / 6; this.index(t);
  }
  // scenery-only trees on the slopes around the simulated area, so the forest has no edge
  outside(t, reach = 800, cell = 7.6) {
    const a = [], nx = Math.floor((t.x1 - t.x0 + 2 * reach) / cell), nz = Math.floor((t.z1 - t.z0 + 2 * reach) / cell), h = (x, z) => t.ringHeight('mid', x, z), [t0, t1] = t.mountain.treeLine, bk = t.mountain.birch ?? 0.45;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = t.x0 - reach + (i + hash2(i, j, 31)) * cell, z = t.z0 - reach + (j + hash2(i, j, 32)) * cell; if (x > t.x0 + 6 && x < t.x1 - 6 && z > t.z0 + 6 && z < t.z1 - 6) continue;
      const e = Math.max(t.x0 - x, x - t.x1, t.z0 - z, z - t.z1), g = Math.hypot(h(x + 25, z) - h(x - 25, z), h(x, z + 25) - h(x, z - 25)) / 50;
      if (hash2(i, j, 33) > smooth(0.05, 0.13, g + 0.05 * vnoise(x / 90, z / 90, 8)) * smooth(reach, reach * 0.55, e) * 0.97) continue;
      const y = h(x, z), birch = hash2(i, j, 34) < bk + 0.5 * vnoise(x / 140, z / 140, 41), s = (birch ? lerp(0.8, 1.25, hash2(i, j, 36)) : lerp(0.55, 1.3, hash2(i, j, 36) ** 0.8)) * lerp(1, 0.68, smooth(t0, t1, y));
      a.push(x, y, z, s, (birch ? 3 : 0) + Math.floor(hash2(i, j, 35) * 2.999), hash2(i, j, 37) * 6.2832);
    }
    return Float32Array.from(a);
  }
  index(t) {
    this.hx = t.x0; this.hz = t.z0; this.hw = Math.ceil((t.x1 - t.x0) / HASH); this.hh = Math.ceil((t.z1 - t.z0) / HASH);
    const c = new Uint32Array(this.hw * this.hh + 1), k = (i) => ((this.data[i * 6 + 2] - this.hz) / HASH | 0) * this.hw + ((this.data[i * 6] - this.hx) / HASH | 0);
    for (let i = 0; i < this.n; i++) c[k(i) + 1]++; for (let i = 0; i < c.length - 1; i++) c[i + 1] += c[i];
    this.start = c; const p = c.slice(); this.items = new Uint32Array(this.n); for (let i = 0; i < this.n; i++) this.items[p[k(i)]++] = i;
  }
  each(x, z, r, fn) {
    const i0 = Math.max(0, (x - r - this.hx) / HASH | 0), i1 = Math.min(this.hw - 1, (x + r - this.hx) / HASH | 0), j0 = Math.max(0, (z - r - this.hz) / HASH | 0), j1 = Math.min(this.hh - 1, (z + r - this.hz) / HASH | 0);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * this.hw + i; for (let e = this.start[q]; e < this.start[q + 1]; e++) fn(this.items[e]); }
  }
  hit(x, z, r, up) {
    let best = null, bd = 1e9; const d = this.data;
    this.each(x, z, 2.6, (i) => {
      const o = i * 6, D = Math.hypot(d[o] - x, d[o + 2] - z), s = d[o + 3], fir = d[o + 4] < 3, tr = 0.17 * s + 0.04;
      if (D - tr < bd) { bd = D - tr; best = { i, x: d[o], z: d[o + 2], d: Math.max(D, 1e-3), r: tr, fir, brush: fir ? 1 - smooth(0.9 * s, 1.9 * s, D) : 0 }; }
    });
    return best && (best.d < best.r + r || best.brush > 0) ? best : null;
  }
  crowding(x, z, r) { let c = 0; const d = this.data; this.each(x, z, r, (i) => { const D = Math.hypot(d[i * 6] - x, d[i * 6 + 2] - z); if (D < r) c += (1 - D / r) * 9; }); return c; }
}
