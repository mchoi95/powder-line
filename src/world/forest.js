// Deterministic tree placement plus a spatial index for collisions. Trees come and go with the terrain sections,
// but the same tree always stands in the same place.
import { hash2, clamp, lerp, smooth, vnoise } from './noise.js';
import { S, P } from './terrain.js';
const CELL = 5.4, HC = 28, PS = S + 2 * P; // tree spacing in metres, index squares per section side
export const KINDS = ['fir', 'fir', 'fir', 'birch', 'birch', 'birch'];
export class Forest {
  constructor(t, density = 1) {
    this.t = t; this.density = density; this.cap = Math.ceil(t.sec / CELL + 1) ** 2; this.data = new Float32Array(t.ns * t.ns * this.cap * 6); this.count = new Uint16Array(t.ns * t.ns); this.start = new Uint16Array(t.ns * t.ns * (HC * HC + 1)); this.hs = t.sec / HC; this.onPlant = [];
    t.onLoad.push((b) => this.plant(b)); t.onDrop.push((id, k) => { this.count[k] = 0; });
  }
  get n() { return this.count.reduce((a, b) => a + b, 0); }
  plant(b) {
    const t = this.t, X = t.x0 + b.si * t.sec, Z = t.z0 + b.sj * t.sec, a = [], [t0, t1] = t.mountain.treeLine, bk = t.mountain.birch, c = t.cell, ox = t.x0 + 6, oz = t.z0 + 6;
    const at = (F, x, z) => { const u = (x - b.X0) / c, v = (z - b.Z0) / c, i = u | 0, j = v | 0, p = u - i, q = v - j, k = j * PS + i; return (F[k] * (1 - p) + F[k + 1] * p) * (1 - q) + (F[k + PS] * (1 - p) + F[k + PS + 1] * p) * q; };
    for (let j = Math.floor((Z - oz) / CELL) - 1; j <= (Z + t.sec - oz) / CELL; j++) for (let i = Math.floor((X - ox) / CELL) - 1; i <= (X + t.sec - ox) / CELL; i++) {
      const x = ox + (i + 0.08 + 0.84 * hash2(i, j, 1)) * CELL, z = oz + (j + 0.08 + 0.84 * hash2(i, j, 2)) * CELL; if (x < X || z < Z || x >= X + t.sec || z >= Z + t.sec || !t.inBounds(x, z)) continue;
      if (hash2(i, j, 3) > (at(b.forest, x, z) / 255) * 0.98 * this.density) continue;
      const y = at(b.H, x, z), birchy = clamp(0.46 + 0.6 * vnoise(x / 140, z / 140, 41) + 0.35 * smooth(700, 950, y)), birch = hash2(i, j, 4) < (bk ? clamp(bk + 0.5 * vnoise(x / 110, z / 110, 41)) : birchy), k = (birch ? 3 : 0) + Math.floor(hash2(i, j, 5) * 2.999);
      let s = birch ? lerp(0.72, 1.2, hash2(i, j, 6)) : lerp(0.42, 1.25, hash2(i, j, 6) ** 0.8); s *= lerp(1, 0.68, smooth(t0, t1, y)); a.push([Math.min(HC - 1, ((z - Z) / this.hs) | 0) * HC + Math.min(HC - 1, ((x - X) / this.hs) | 0), x, y, z, s, k, hash2(i, j, 7) * 6.2832]);
    }
    a.sort((p, q) => p[0] - q[0]); const n = Math.min(a.length, this.cap), o = b.slot * this.cap, st = b.slot * (HC * HC + 1); let h = 0; for (let i = 0; i < n; i++) { while (h <= a[i][0]) this.start[st + h++] = i; for (let e = 0; e < 6; e++) this.data[(o + i) * 6 + e] = a[i][e + 1]; } while (h <= HC * HC) this.start[st + h++] = n;
    this.count[b.slot] = n; b.trees = n; for (const f of this.onPlant) f(b);
  }
  each(x, z, r, fn) {
    const t = this.t, h = this.hs, i0 = Math.max(0, Math.floor((x - r - t.x0) / h)), i1 = Math.min(t.sw * HC - 1, Math.floor((x + r - t.x0) / h)), j0 = Math.max(0, Math.floor((z - r - t.z0) / h)), j1 = Math.min(t.sh * HC - 1, Math.floor((z + r - t.z0) / h));
    for (let j = j0; j <= j1; j++) { const sj = (j / HC) | 0; for (let i = i0; i <= i1; i++) { const si = (i / HC) | 0; if (!t.loaded(si, sj)) continue; const k = t.slot(si, sj), q = k * (HC * HC + 1) + (j - sj * HC) * HC + (i - si * HC), o = k * this.cap; if (!this.count[k]) continue; for (let e = this.start[q]; e < this.start[q + 1]; e++) fn(o + e); } }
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
