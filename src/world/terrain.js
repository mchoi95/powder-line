// The mountain surface: real elevation, plus winter snowpack, groomed trails and snow types.
// The whole mountain is one grid of 1.7 m cells, far too big to hold at once, so it is built in square
// sections around the rider. Finished sections live in fixed arrays that wrap round (cell i sits in column
// i modulo N), and the GPU textures use the same layout. A coarse overview of everything is always there.
// Pure JS so the simulation can be tested without a browser.
import { bilinear } from './tiles.js';
import { fbm, vnoise, clamp, lerp, smooth } from './noise.js';
import { Network } from './network.js';
export { buildRoute, project } from './route.js';

export const OFFPISTE_DEPTH = 0.46; // m of fresh snow, PLACEHOLDER – VERIFY
export const S = 128, P = 10; // cells per section side, and the margin worked out around it so sections join up
const PS = S + 2 * P;

// smooths a profile and keeps both ends exactly where they were, so lines still meet at their junctions
const relax = (a, sigma) => {
  const n = a.length, r = Math.min(Math.ceil(sigma * 2.6), n - 1), o = new Float32Array(n), k = []; let s = 0; for (let i = -r; i <= r; i++) { const w = Math.exp(-(i * i) / (2 * sigma * sigma)); k.push(w); s += w; }
  for (let i = 0; i < n; i++) { let v = 0; for (let j = -r; j <= r; j++) { const q = i + j; v += k[j + r] * (q < 0 ? 2 * a[0] - a[-q] : q >= n ? 2 * a[n - 1] - a[2 * (n - 1) - q] : a[q]); } o[i] = v / s; } return o;
};
const bs = (t) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6], B0 = bs(0.75), B1 = bs(0.25);

export class Terrain {
  // o: { trails (json), open (Uint8Array, two 4-bit values per byte), window: cells kept in memory (power of two) }
  constructor(mountain, elev, o) {
    const t = mountain.terrain; this.mountain = mountain; this.elev = elev; this.N = o.window || 2048; this.M = this.N - 1; this.ns = this.N / S;
    this.mpp = t.metresPerPx; this.cx = t.worldCenterPx[0]; this.cz = t.worldCenterPx[1]; const n0 = 256 * 2 ** 15;
    this.toWorld = ([px, py]) => [(px - this.cx) * this.mpp, (py - this.cz) * this.mpp];
    this.fromLonLat = ([lo, la]) => this.toWorld([((lo + 180) / 360) * n0 - t.pxOrigin[0], (0.5 - Math.asinh(Math.tan((la * Math.PI) / 180)) / (2 * Math.PI)) * n0 - t.pxOrigin[1]]);
    const cpx = t.core.x0 * 256 - t.pxOrigin[0], cpy = t.core.y0 * 256 - t.pxOrigin[1];
    this.w = elev.core.w * 2; this.h = elev.core.h * 2; this.cell = this.mpp / 2; this.sw = this.w / S; this.sh = this.h / S; this.sec = S * this.cell;
    this.x0 = (cpx + 0.25 - this.cx) * this.mpp; this.z0 = (cpy + 0.25 - this.cz) * this.mpp; this.x1 = this.x0 + (this.w - 1) * this.cell; this.z1 = this.z0 + (this.h - 1) * this.cell; // world position of cell (0,0) and the last one
    this.ring = {}; for (const k of ['mid', 'far']) { const r = t[k], s = 2 ** (t.core.z - r.z); this.ring[k] = { m: elev[k], s: 1 / (this.mpp * s), ox: (t.pxOrigin[0] + this.cx) / s - r.x0 * 256 - 0.5, oz: (t.pxOrigin[1] + this.cz) / s - r.y0 * 256 - 0.5 }; }
    this.net = new Network(o.trails, this.fromLonLat); this.lifts = this.net.lifts; this.buildPads(); this.net.pieces.forEach((p) => this.shape(p)); this.buildOverview(o.open);
    const Q = this.N * this.N; this.H = new Float32Array(Q); this.groom = new Uint8Array(Q); this.ice = new Uint8Array(Q); this.pow = new Uint8Array(Q); this.forest = new Uint8Array(Q);
    this.owner = new Int32Array(this.ns * this.ns).fill(-1); this.byBox = this.pieceIndex(); this.onLoad = []; this.onDrop = []; this.win = [];
  }

  ringHeight(k, x, z) { const r = this.ring[k]; return bilinear(r.m, x * r.s + r.ox, z * r.s + r.oz); }
  edge(x, z) { return smooth(0, 90, Math.min(x - this.x0, z - this.z0, this.x1 - x, this.z1 - z)); } // 0 at the rim of the detailed area, where it melts into the country around
  // survey height, lightly smoothed
  raw(x, z) { const m = this.elev.core, u = (x - this.x0) / this.mpp - 0.25, v = (z - this.z0) / this.mpp - 0.25; return 0.4 * bilinear(m, u, v) + 0.15 * (bilinear(m, u - 1.6, v) + bilinear(m, u + 1.6, v) + bilinear(m, u, v - 1.6) + bilinear(m, u, v + 1.6)); }

  // Level ground where people get on and off
  buildPads() {
    this.pads = []; const e = 14; for (const l of this.lifts) l.pts.forEach(([x, z], i) => { if (i && i < l.pts.length - 1) return; const y = this.raw(x, z), gx = (this.raw(x + e, z) - this.raw(x - e, z)) / (2 * e), gz = (this.raw(x, z + e) - this.raw(x, z - e)) / (2 * e), g = Math.hypot(gx, gz), k = Math.min(1, 0.07 / (g + 1e-6)); this.pads.push({ x, z, y, gx: gx * k, gz: gz * k, r: i ? 9 : 13, lift: l, top: i > 0 }); });
  }

  // The height line of a trail, and how steeply the ground falls across it
  shape(r) {
    const n = r.n; let hc = new Float32Array(n), cs = new Float32Array(n); const q = 10; for (let i = 0; i < n; i++) { hc[i] = this.raw(r.x[i], r.z[i]); cs[i] = (this.raw(r.x[i] - r.tz[i] * q, r.z[i] + r.tx[i] * q) - this.raw(r.x[i] + r.tz[i] * q, r.z[i] - r.tx[i] * q)) / (2 * q); }
    const h0 = relax(hc, 8); cs = relax(cs, 10);
    if (r.groom && h0[0] > h0[n - 1] + 1) { // snow fills small dips so you rarely have to push; real climbs stay
      hc = Float32Array.from(h0); for (let i = 1; i < n; i++) hc[i] = Math.min(hc[i], hc[i - 1] - 0.05); for (let i = 0; i < n; i++) hc[i] = lerp(h0[i], Math.max(hc[i], h0[i] - 2.2), smooth(0, 30, i) * smooth(0, 30, n - 1 - i)); hc = relax(hc, 6);
    } else hc = h0;
    r.profile = hc; r.cross = cs;
    r.steep = new Float32Array(n); for (let i = 0; i < n; i++) { const a = Math.max(0, i - 8), b = Math.min(n - 1, i + 8); r.steep[i] = (hc[a] - hc[b]) / Math.max(1, (b - a) * 2); }
  }

  pieceIndex() { const o = Array.from({ length: this.sw * this.sh }, () => []), R = 58 + P * this.cell; this.net.pieces.forEach((p) => { for (let j = Math.max(0, Math.floor((p.box[1] - R - this.z0) / this.sec)); j <= Math.min(this.sh - 1, Math.floor((p.box[3] + R - this.z0) / this.sec)); j++) for (let i = Math.max(0, Math.floor((p.box[0] - R - this.x0) / this.sec)); i <= Math.min(this.sw - 1, Math.floor((p.box[2] + R - this.x0) / this.sec)); i++) o[j * this.sw + i].push(p); }); return o; }

  // Everything at 7 m: heights, open ground, trails, forest. Used for the map, the far view, and wherever no section is loaded.
  buildOverview(open) {
    const w = this.w / 4, h = this.h / 4, c = this.cell * 4, src = this.elev.core, H = new Float32Array(w * h), O = new Float32Array(w * h), G = new Uint8Array(w * h), C = new Uint8Array(w * h), IN = new Uint8Array(w * h), ox = this.x0 + this.cell * 1.5, oz = this.z0 + this.cell * 1.5;
    this.over = { w, h, c, x0: ox, z0: oz, H, open: O, groom: G, clear: C, inside: IN };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = j * w + i, a = j * 2 * src.w + i * 2, x = ox + i * c, z = oz + j * c, y = (src.data[a] + src.data[a + 1] + src.data[a + src.w] + src.data[a + src.w + 1]) / 4, e = this.edge(x, z); H[q] = e < 1 ? lerp(this.ringHeight('mid', x, z), y, e) : y; O[q] = open ? ((open[q >> 1] >> (q & 1 ? 4 : 0)) & 15) / 15 : 0.2; }
    const disc = (x, z, r, f) => { const i0 = Math.max(0, Math.floor((x - r - ox) / c)), i1 = Math.min(w - 1, Math.ceil((x + r - ox) / c)), j0 = Math.max(0, Math.floor((z - r - oz) / c)), j1 = Math.min(h - 1, Math.ceil((z + r - oz) / c)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const X = ox + i * c - x, Z = oz + j * c - z; f(j * w + i, X, Z, Math.hypot(X, Z)); } };
    for (const p of this.net.pieces) for (let i = 0; i < p.n; i += 2) disc(p.x[i], p.z[i], Math.max(p.wl[i], p.wr[i]) + c, (q, X, Z, D) => { const W = -X * p.tz[i] + Z * p.tx[i] < 0 ? p.wl[i] : p.wr[i], k = 255 * (1 - smooth(W - c * 0.5, W + c * 0.5, D)); if (k > C[q]) C[q] = k; if (p.groom && k > G[q]) G[q] = k; });
    for (const l of this.lifts) for (let k = 1; k < l.pts.length; k++) { const [a, b] = [l.pts[k - 1], l.pts[k]], D = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 0; s <= D; s += 5) disc(a[0] + (b[0] - a[0]) * s / D, a[1] + (b[1] - a[1]) * s / D, 9, (q, X, Z, d) => { C[q] = Math.max(C[q], 230 * (1 - smooth(5, 10, d))); }); }
    // inside the ski area? scanline over the boundary polygon
    for (let j = 0; j < h; j++) { const z = oz + j * c, X = []; for (const R of this.net.boundary) for (let i = 0, k = R.length - 1; i < R.length; k = i++) if (R[i][1] > z !== R[k][1] > z) X.push(((R[k][0] - R[i][0]) * (z - R[i][1])) / (R[k][1] - R[i][1]) + R[i][0]); X.sort((a, b) => a - b); for (let k = 0; k + 1 < X.length; k += 2) for (let i = Math.max(0, Math.ceil((X[k] - ox) / c)); i <= Math.min(w - 1, Math.floor((X[k + 1] - ox) / c)); i++) IN[j * w + i] = 255; }
    const F = (this.over.forest = new Uint8Array(w * h)); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = j * w + i; F[q] = 255 * this.woods(ox + i * c, oz + j * c, H[q], O[q], IN[q] / 255, C[q] / 255); }
  }
  // chance of a tree: the clearings seen from the air, thinner up high, tighter outside the ski area
  woods(x, z, y, open, inside, clear) {
    const m = this.mountain, [t0, t1] = m.treeLine, f = 0.70 + 0.45 * fbm(x / 120, z / 120, 2, 31) + 0.22 * (1 - inside);
    return clamp(f * smooth(0.86, 0.3, open) * (1 - (m.treeThin ?? 0.6) * smooth(t0, t1, y + 40 * vnoise(x / 60, z / 60, 13))) * (1 - clear));
  }
  over1(f, x, z) { const o = this.over, u = clamp((x - o.x0) / o.c, 0, o.w - 1.001), v = clamp((z - o.z0) / o.c, 0, o.h - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, q = j * o.w + i, w = o.w; return (f[q] * (1 - a) + f[q + 1] * a) * (1 - b) + (f[q + w] * (1 - a) + f[q + w + 1] * a) * b; }
  inBounds(x, z) { return x > this.x0 + 8 && z > this.z0 + 8 && x < this.x1 - 8 && z < this.z1 - 8; }
  coarse(x, z) { return this.inBounds(x, z) ? this.over1(this.over.H, x, z) : this.ringHeight('mid', x, z); }

  // ---------- sections
  slot(si, sj) { return (sj % this.ns) * this.ns + (si % this.ns); }
  loaded(si, sj) { return si >= 0 && sj >= 0 && si < this.sw && sj < this.sh && this.owner[this.slot(si, sj)] === sj * this.sw + si; }
  secOf(x, z) { return [Math.floor((x - this.x0) / this.sec), Math.floor((z - this.z0) / this.sec)]; }
  // sections wanted around a point, nearest first
  wanted(x, z, reach = 1e9) {
    const n = this.ns, at = (v, max, k) => { const w = clamp(v - n / 2, 0, Math.max(0, max - n)), old = this.win[k]; return (this.win[k] = old !== undefined && Math.abs(w - old) < 0.8 ? old : Math.round(w)); }; // the window moves only once you are well past the middle, so it never flips back and forth
    const ci = at((x - this.x0) / this.sec, this.sw, 0), cj = at((z - this.z0) / this.sec, this.sh, 1), o = [];
    for (let j = cj; j < Math.min(this.sh, cj + n); j++) for (let i = ci; i < Math.min(this.sw, ci + n); i++) { if (this.loaded(i, j)) continue; const d = Math.hypot(this.x0 + (i + 0.5) * this.sec - x, this.z0 + (j + 0.5) * this.sec - z); if (d < reach + this.sec * 0.71) o.push([d, i, j]); } return o.sort((a, b) => a[0] - b[0]);
  }
  // build up to `max` missing sections; returns how many are still missing
  stream(x, z, max = 1, reach) { const o = this.wanted(x, z, reach), n = Math.min(max, o.length); for (let k = 0; k < n; k++) this.load(o[k][1], o[k][2]); return o.length - n; }
  // the same without holding up the picture: a background worker does the building, one finished section is taken in per frame
  streamSoft(x, z) {
    const W = this.worker; if (!W || W.failed) return this.stream(x, z, 1); if (W.ready) for (const [, i, j] of this.wanted(x, z)) { if (W.busy.size > 2) break; const id = j * this.sw + i; if (!W.busy.has(id)) { W.busy.add(id); W.post([i, j]); } }
    const b = W.done.shift(); if (b) { W.busy.delete(b.sj * this.sw + b.si); const [ci, cj] = this.win; if (b.si >= ci && b.sj >= cj && b.si < ci + this.ns && b.sj < cj + this.ns && !this.loaded(b.si, b.sj)) this.take(b); } return W.busy.size;
  }
  load(si, sj) { this.take(this.build(si, sj)); }
  take(b) {
    const { si, sj } = b, k = this.slot(si, sj), { N } = this; if (this.owner[k] >= 0) for (const f of this.onDrop) f(this.owner[k], k); this.owner[k] = sj * this.sw + si;
    const oi = (si % this.ns) * S, oj = (sj % this.ns) * S; for (let j = 0; j < S; j++) { const a = (j + P) * PS + P, q = (oj + j) * N + oi; this.H.set(b.H.subarray(a, a + S), q); for (const f of ['groom', 'ice', 'pow', 'forest']) this[f].set(b[f].subarray(a, a + S), q); }
    b.slot = k; for (const f of this.onLoad) f(b);
  }

  build(si, sj) {
    const c = this.cell, i0 = si * S - P, j0 = sj * S - P, X0 = this.x0 + i0 * c, Z0 = this.z0 + j0 * c, src = this.elev.core, Q = PS * PS, H = new Float32Array(Q);
    // cubic B-spline upsample x2 (smooths survey noise the way a deep snowpack would)
    const n2 = PS / 2 + 4, sx = (i0 >> 1) - 2, sy = (j0 >> 1) - 2, tmp = new Float32Array(n2 * PS), W = src.w - 1, HH = src.h - 1;
    for (let y = 0; y < n2; y++) { const r = clamp(sy + y, 0, HH) * src.w; for (let i = 0; i < PS; i++) { const g = i0 + i, k = g & 1 ? B1 : B0, b = (g >> 1) - (g & 1 ? 0 : 1); tmp[y * PS + i] = k[0] * src.data[r + clamp(b - 1, 0, W)] + k[1] * src.data[r + clamp(b, 0, W)] + k[2] * src.data[r + clamp(b + 1, 0, W)] + k[3] * src.data[r + clamp(b + 2, 0, W)]; } }
    for (let j = 0; j < PS; j++) { const g = j0 + j, k = g & 1 ? B1 : B0, b = (g >> 1) - (g & 1 ? 0 : 1) - sy, a = (b - 1) * PS; for (let i = 0; i < PS; i++) H[j * PS + i] = k[0] * tmp[a + i] + k[1] * tmp[a + PS + i] + k[2] * tmp[a + 2 * PS + i] + k[3] * tmp[a + 3 * PS + i]; }
    const groom = new Float32Array(Q), ice = new Float32Array(Q), clear = new Float32Array(Q), lat = new Float32Array(Q).fill(99), along = new Float32Array(Q), sumW = new Float32Array(Q), sumH = new Float32Array(Q), wmax = new Float32Array(Q), near = new Float32Array(Q).fill(99);
    const bestD = new Float32Array(Q), bi = new Int32Array(Q), wet = this.mountain.iceScale ?? 1;
    for (const r of this.byBox[sj * this.sw + si] || []) {
      let a = -1, z = -1; const X1 = X0 + PS * c, Z1 = Z0 + PS * c; bestD.fill(1e9); bi.fill(-1); const iced = [0.12, 0.45, 1][['easy', 'mid', 'hard'].indexOf(r.level)] * wet;
      for (let i = 0; i < r.n; i += i + 2 < r.n || i === r.n - 1 ? 2 : 1) { const R = Math.max(r.wl[i], r.wr[i]) + 20; if (r.x[i] < X0 - R || r.x[i] > X1 + R || r.z[i] < Z0 - R || r.z[i] > Z1 + R) continue; if (a < 0) a = i; z = i; const ci = (r.x[i] - X0) / c, cj = (r.z[i] - Z0) / c, rc = R / c; for (let j = Math.max(0, Math.ceil(cj - rc)); j <= Math.min(PS - 1, cj + rc); j++) { const dz = (j - cj) * c, d2 = dz * dz; for (let k = Math.max(0, Math.ceil(ci - rc)), q = j * PS + k; k <= Math.min(PS - 1, ci + rc); k++, q++) { const dx = (k - ci) * c, d = dx * dx + d2; if (d < bestD[q]) { bestD[q] = d; bi[q] = i; } } } }
      if (a < 0) continue;
      for (let q = 0; q < Q; q++) {
        let i = bi[q]; if (i < 0) continue; const X = X0 + (q % PS) * c, Z = Z0 + ((q / PS) | 0) * c; let b = bestD[q]; for (const k of [i - 1, i + 1]) if (k >= 0 && k < r.n) { const d = (r.x[k] - X) ** 2 + (r.z[k] - Z) ** 2; if (d < b) { b = d; i = k; } }
        const dx = X - r.x[i], dz = Z - r.z[i], t = clamp((dx * r.tx[i] + dz * r.tz[i]) / 2, i ? -1 : -30, i < r.n - 1 ? 1 : 30), d = -dx * r.tz[i] + dz * r.tx[i], D = Math.hypot(d, Math.max(0, Math.abs(t) - 1) * 2), W0 = d < 0 ? r.wl[i] : r.wr[i], Wn = W0 + 1.6 * vnoise(X / 11, Z / 11, 9), s = i * 2 + t * 2; near[q] = Math.min(near[q], D - W0);
        clear[q] = Math.max(clear[q], r.groom ? 1 - smooth(Wn, Wn + 5, D) : 0.96 * (1 - smooth(Wn * 0.62, Wn + 4, D))); if (!r.groom) continue;
        const wt = 1 - smooth(Wn - 2, Wn + 12, D); if (wt > 0) { const j = clamp(i + Math.sign(t), 0, r.n - 1), f = Math.min(1, Math.abs(t)), fl = lerp(0.8, 0.22, smooth(9, 26, W0)), lift = Math.abs(t) > 1 ? (r.profile[i] - r.profile[clamp(i - Math.sign(t) * 6, 0, r.n - 1)]) / 12 * (Math.abs(t) - 1) * 2 : 0; sumW[q] += wt; sumH[q] += wt * (lerp(r.profile[i], r.profile[j], f) + lift + d * r.cross[i] * (1 - fl)); if (wt > wmax[q]) wmax[q] = wt; }
        const g = 1 - smooth(Wn - 2.4, Wn - 0.2, D); if (g > groom[q]) groom[q] = g; if (Math.abs(d) < Math.abs(lat[q]) && D < W0 + 12) { lat[q] = d; along[q] = s - r.length; }
        if (g > 0.05 && iced) { const p = fbm(d / 9, s / 30, 2, 21) + 0.1 * iced - 0.02 + smooth(0.24, 0.5, r.steep[i]) * 0.2 * iced - (0.16 * Math.abs(d)) / W0; ice[q] = Math.max(ice[q], smooth(0.16, 0.34, p) * g * lerp(0.6, 1, iced)); } // scraped, wind-polished patches where it is steep and exposed
      }
    }
    for (const p of this.pads) { const R = p.r + 14; if (p.x < X0 - R || p.x > X0 + PS * c + R || p.z < Z0 - R || p.z > Z0 + PS * c + R) continue; for (let q = 0; q < Q; q++) { const X = X0 + (q % PS) * c - p.x, Z = Z0 + ((q / PS) | 0) * c - p.z, D = Math.hypot(X, Z); if (D > R) continue; const wt = 3 * (1 - smooth(p.r, R, D)), h = p.y + X * p.gx + Z * p.gz; sumW[q] += wt; sumH[q] += wt * h; wmax[q] = Math.max(wmax[q], wt / 3); near[q] = Math.min(near[q], D - p.r); clear[q] = Math.max(clear[q], 1 - smooth(p.r + 2, R, D)); groom[q] = Math.max(groom[q], 1 - smooth(p.r + 1, p.r + 4, D)); ice[q] *= smooth(p.r, R, D); } }
    // wind rolls and pillows off the trails, then the groomed shape on top
    const o = this.over; for (let j = 0, q = 0; j < PS; j++) for (let i = 0; i < PS; i++, q++) { const x = (i0 + i) * c, z = (j0 + j) * c, k = 1 - 0.9 * wmax[q]; H[q] += k * (0.55 * vnoise(x / 23, z / 31, 3) + 0.2 * vnoise(x / 9, z / 12, 5)); if (sumW[q] > 0) H[q] = lerp(H[q], sumH[q] / sumW[q], wmax[q]); }
    const T = new Float32Array(Q); for (let it = 0; it < 6; it++) { T.set(H); for (let j = 1; j < PS - 1; j++) for (let i = 1, q = j * PS + 1; i < PS - 1; i++, q++) if (near[q] < 22) H[q] = T[q] * 0.4 + 0.15 * (T[q - 1] + T[q + 1] + T[q - PS] + T[q + PS]); }
    const G = new Uint8Array(Q), I = new Uint8Array(Q), Pw = new Uint8Array(Q), Fo = new Uint8Array(Q), deep = this.mountain.snowDepth ?? OFFPISTE_DEPTH, fresh = this.mountain.fresh ?? 0.035, lines = this.lifts.flatMap((l) => l.pts.slice(1).map((b, k) => [l.pts[k], b])).filter(([a, b]) => Math.max(a[0], b[0]) > X0 - 14 && Math.min(a[0], b[0]) < X0 + PS * c + 14 && Math.max(a[1], b[1]) > Z0 - 14 && Math.min(a[1], b[1]) < Z0 + PS * c + 14);
    for (let j = 0, q = 0; j < PS; j++) for (let i = 0; i < PS; i++, q++) {
      const x = X0 + i * c, z = Z0 + j * c, g = groom[q]; if (g < 0.98) H[q] += 0.28 * g * (1 - g) * 4 * (0.6 + 0.4 * vnoise(x / 7, z / 7, 4)); // soft berm the groomer pushes to the side
      const e = this.edge(x, z); if (e < 1) H[q] = lerp(this.ringHeight('mid', x, z), H[q], e);
      Pw[q] = (clamp(lerp(deep * (0.85 + 0.3 * vnoise(x / 26, z / 26, 11)), fresh, g)) / 0.6) * 255; G[q] = g * 255; I[q] = Math.min(255, ice[q] * 255);
      let cl = clear[q]; for (const [a, b] of lines) { const lx = b[0] - a[0], lz = b[1] - a[1], u = clamp(((x - a[0]) * lx + (z - a[1]) * lz) / (lx * lx + lz * lz)); cl = Math.max(cl, 1 - smooth(6, 10, Math.hypot(x - a[0] - u * lx, z - a[1] - u * lz))); }
      Fo[q] = cl >= 1 ? 0 : 255 * this.woods(x, z, H[q], this.over1(o.open, x, z), this.over1(o.inside, x, z) / 255, cl);
    }
    return { si, sj, i0, j0, X0, Z0, H, groom: G, ice: I, pow: Pw, forest: Fo, lat, along };
  }

  // ---------- questions the rider asks
  inCore(x, z) { if (!this.inBounds(x, z)) return false; const u = (x - this.x0) / this.cell, v = (z - this.z0) / this.cell, k = (((v / S) | 0) % this.ns) * this.ns + (((u / S) | 0) % this.ns); return this.owner[k] === ((v / S) | 0) * this.sw + ((u / S) | 0); }
  // quadratic B-spline: continuous slope, so nothing jolts at cell borders
  gridHeight(x, z) {
    const { N, M, H } = this, u = (x - this.x0) / this.cell, v = (z - this.z0) / this.cell, i = clamp(Math.round(u), 1, this.w - 2), j = clamp(Math.round(v), 1, this.h - 2), a = clamp(u - i, -0.5, 0.5), b = clamp(v - j, -0.5, 0.5);
    const xa = 0.5 * (0.5 - a) ** 2, xb = 0.75 - a * a, xc = 0.5 * (0.5 + a) ** 2, za = 0.5 * (0.5 - b) ** 2, zb = 0.75 - b * b, zc = 0.5 * (0.5 + b) ** 2, l = (i - 1) & M, m = i & M, r = (i + 1) & M, t = ((j - 1) & M) * N, q = (j & M) * N, d = ((j + 1) & M) * N;
    return za * (xa * H[t + l] + xb * H[t + m] + xc * H[t + r]) + zb * (xa * H[q + l] + xb * H[q + m] + xc * H[q + r]) + zc * (xa * H[d + l] + xb * H[d + m] + xc * H[d + r]);
  }
  height(x, z) { return this.inCore(x, z) ? this.gridHeight(x, z) : this.coarse(x, z); }
  normal(x, z, o = [0, 1, 0]) {
    const e = 0.6, a = this.height(x - e, z) - this.height(x + e, z), b = this.height(x, z - e) - this.height(x, z + e), l = 1 / Math.hypot(a, 2 * e, b);
    o[0] = a * l; o[1] = 2 * e * l; o[2] = b * l; return o;
  }
  field(f, x, z) {
    const { N, M } = this, u = clamp((x - this.x0) / this.cell, 0, this.w - 1.001), v = clamp((z - this.z0) / this.cell, 0, this.h - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, l = i & M, r = (i + 1) & M, t = (j & M) * N, d = ((j + 1) & M) * N;
    return ((f[t + l] * (1 - a) + f[t + r] * a) * (1 - b) + (f[d + l] * (1 - a) + f[d + r] * a) * b) / 255;
  }
  surface(x, z, o = {}) {
    if (!this.inCore(x, z)) { o.groom = o.ice = 0; o.powder = OFFPISTE_DEPTH; o.forest = 0.5; return o; }
    o.groom = this.field(this.groom, x, z); o.ice = this.field(this.ice, x, z); o.powder = this.field(this.pow, x, z) * 0.6; o.forest = this.field(this.forest, x, z); return o;
  }
}
