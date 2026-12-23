// The mountain surface: real elevation, plus winter snowpack, groomed corridors and snow types.
// Pure JS so the simulation can be tested without a browser.
import { bilinear } from './tiles.js';
import { fbm, vnoise, clamp, lerp, smooth } from './noise.js';

export const OFFPISTE_DEPTH = 0.46; // m of fresh snow, PLACEHOLDER – VERIFY

export function buildRoute(pts, toWorld) {
  const p = pts.map(toWorld), q = [ext(p[0], p[1]), ...p, ext(p.at(-1), p.at(-2))];
  const raw = [];
  for (let i = 1; i < q.length - 2; i++) for (let k = 0; k < 40; k++) {
    const t = k / 40, [a, b, c, d] = [q[i - 1], q[i], q[i + 1], q[i + 2]];
    raw.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)));
  }
  raw.push(p.at(-1));
  // resample at a constant 2 m
  const xs = [], zs = []; let acc = 0; xs.push(raw[0][0]); zs.push(raw[0][1]);
  for (let i = 1; i < raw.length; i++) {
    let [ax, az] = raw[i - 1]; const [bx, bz] = raw[i]; let L = Math.hypot(bx - ax, bz - az);
    while (acc + L >= 2) { const t = (2 - acc) / L; ax += (bx - ax) * t; az += (bz - az) * t; xs.push(ax); zs.push(az); L = Math.hypot(bx - ax, bz - az); acc = 0; }
    acc += L;
  }
  const n = xs.length, tx = new Float32Array(n), tz = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 3), b = Math.min(n - 1, i + 3), dx = xs[b] - xs[a], dz = zs[b] - zs[a], l = Math.hypot(dx, dz);
    tx[i] = dx / l; tz[i] = dz / l;
  }
  return { n, step: 2, length: (n - 1) * 2, x: Float32Array.from(xs), z: Float32Array.from(zs), tx, tz };
}
function ext(a, b) { return [2 * a[0] - b[0], 2 * a[1] - b[1]]; }

// nearest point on a route; `hint` is the previous index (local search) or -1 for a full search
export function project(route, x, z, hint = -1, out = {}) {
  let lo = 0, hi = route.n - 1, step = 8;
  if (hint >= 0) { lo = Math.max(0, hint - 25); hi = Math.min(route.n - 1, hint + 40); step = 1; }
  let best = 1e18, bi = lo;
  for (let i = lo; i <= hi; i += step) { const d = (route.x[i] - x) ** 2 + (route.z[i] - z) ** 2; if (d < best) { best = d; bi = i; } }
  if (step > 1) for (let i = Math.max(0, bi - 8); i <= Math.min(route.n - 1, bi + 8); i++) { const d = (route.x[i] - x) ** 2 + (route.z[i] - z) ** 2; if (d < best) { best = d; bi = i; } }
  const dx = x - route.x[bi], dz = z - route.z[bi];
  out.i = bi; out.s = bi * route.step + dx * route.tx[bi] + dz * route.tz[bi];
  out.d = -dx * route.tz[bi] + dz * route.tx[bi]; // + is right of travel
  return out;
}

const gauss1 = (a, sigma) => {
  const r = Math.ceil(sigma * 3), n = a.length, k = [], o = new Float32Array(n); let s = 0;
  for (let i = -r; i <= r; i++) { const w = Math.exp(-(i * i) / (2 * sigma * sigma)); k.push(w); s += w; }
  for (let i = 0; i < n; i++) { let v = 0; for (let j = -r; j <= r; j++) v += k[j + r] * a[clamp(i + j, 0, n - 1)]; o[i] = v / s; }
  return o;
};

export class Terrain {
  constructor(mountain, elev, onProgress = () => {}) {
    const t = mountain.terrain; this.mountain = mountain; this.elev = elev;
    this.mpp = t.metresPerPx; this.cx = t.worldCenterPx[0]; this.cz = t.worldCenterPx[1];
    this.toWorld = ([px, py]) => [(px - this.cx) * this.mpp, (py - this.cz) * this.mpp];
    const cpx = t.core.x0 * 256 - t.pxOrigin[0], cpy = t.core.y0 * 256 - t.pxOrigin[1];
    this.w = elev.core.w * 2; this.h = elev.core.h * 2; this.cell = this.mpp / 2;
    // world position of sample (0,0)
    this.x0 = (cpx + 0.25 - this.cx) * this.mpp; this.z0 = (cpy + 0.25 - this.cz) * this.mpp;
    this.x1 = this.x0 + (this.w - 1) * this.cell; this.z1 = this.z0 + (this.h - 1) * this.cell;
    this.ring = {};
    for (const k of ['mid', 'far']) {
      const r = t[k], s = 2 ** (t.core.z - r.z);
      this.ring[k] = { m: elev[k], s: 1 / (this.mpp * s), ox: (t.pxOrigin[0] + this.cx) / s - r.x0 * 256 - 0.5, oz: (t.pxOrigin[1] + this.cz) / s - r.y0 * 256 - 0.5 };
    }
    this.routes = {}; for (const r of mountain.runs) this.routes[r.id] = buildRoute(r.route, this.toWorld);
    this.lifts = this.buildLifts();
    this.buildBase(); onProgress(0.3);
    this.buildRuns(); onProgress(0.8);
    this.buildJumps(); this.buildSnow(); onProgress(1);
  }

  ringHeight(k, x, z) { const r = this.ring[k]; return bilinear(r.m, x * r.s + r.ox, z * r.s + r.oz); }

  buildLifts() {
    const W = this.toWorld;
    return [
      { name: 'Valley chair', a: W([1344, 1270]), b: W([720, 1181]) },
      { name: 'North chair', a: W([912, 1236]), b: W([891, 1086]) },
      { name: 'Bowl chair', a: W([905, 1266]), b: W([570, 1290]) },
    ];
  }

  buildBase() {
    const { w, h } = this, src = this.elev.core, H = (this.H = new Float32Array(w * h));
    // cubic B-spline upsample x2 (smooths survey noise the way a deep snowpack would)
    const bs = (t) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6];
    const pass = (inp, iw, ih, ow, horizontal) => {
      const o = new Float32Array(horizontal ? ow * ih : iw * ow), n = horizontal ? iw : ih;
      for (let i = 0; i < ow; i++) {
        const u = (i + 0.5) / 2 - 0.5, b = Math.floor(u), k = bs(u - b), ix = [-1, 0, 1, 2].map((q) => clamp(b + q, 0, n - 1));
        if (horizontal) for (let y = 0; y < ih; y++) { const r = y * iw; o[y * ow + i] = k[0] * inp[r + ix[0]] + k[1] * inp[r + ix[1]] + k[2] * inp[r + ix[2]] + k[3] * inp[r + ix[3]]; }
        else { const [a, c, d, e] = ix.map((q) => q * iw), y = i * iw; for (let x = 0; x < iw; x++) o[y + x] = k[0] * inp[a + x] + k[1] * inp[c + x] + k[2] * inp[d + x] + k[3] * inp[e + x]; }
      }
      return o;
    };
    H.set(pass(pass(src.data, src.w, src.h, w, true), w, src.h, h, false));
    // snowpack: wind rolls and pillows
    const c = this.cell;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = i * c, z = j * c, k = j * w + i;
      H[k] += 0.55 * vnoise(x / 23, z / 31, 3) + 0.2 * vnoise(x / 9, z / 12, 5);
    }
    // blend edges into the surrounding ring
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const e = Math.min(i, j, w - 1 - i, h - 1 - j) * c;
      if (e < 90) { const k = j * w + i; H[k] = lerp(this.ringHeight('mid', this.x0 + i * c, this.z0 + j * c), H[k], smooth(0, 90, e)); }
    }
  }

  buildRuns() {
    const { w, h, cell: c, H } = this, N = w * h, R = 58;
    this.groom = new Uint8Array(N); this.ice = new Uint8Array(N); this.pow = new Uint8Array(N); this.forest = new Uint8Array(N);
    this.lat = new Float32Array(N).fill(99); this.along = new Float32Array(N); this.gdx = new Float32Array(N); this.gdz = new Float32Array(N);
    const sumW = new Float32Array(N), sumH = new Float32Array(N), clear = (this.clear = new Float32Array(N));
    for (const run of this.mountain.runs) {
      const r = this.routes[run.id], n = r.n;
      let hc = new Float32Array(n), cs = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        hc[i] = this.gridHeight(r.x[i], r.z[i]);
        const q = 14; cs[i] = (this.gridHeight(r.x[i] - r.tz[i] * q, r.z[i] + r.tx[i] * q) - this.gridHeight(r.x[i] + r.tz[i] * q, r.z[i] - r.tx[i] * q)) / (2 * q);
      }
      hc = gauss1(hc, run.groom ? 9 : 7); cs = gauss1(cs, 14);
      // snow fills hollows: keep every route gently descending so nobody has to walk
      for (let i = 1; i < n; i++) { const left = (n - i) * 2, m = 2 * lerp(0.03, run.groom ? 0.1 : 0.14, smooth(60, 260, left)); hc[i] = Math.min(hc[i], hc[i - 1] - m); }
      hc = gauss1(hc, 6);
      const hw = new Float32Array(n); for (let i = 0; i < n; i++) hw[i] = run.halfWidth * (1 + 0.24 * vnoise(i / 95, 7.3, run.id.length)) * (run.id === 'powder' && i * 2 > run.groomFrom ? 0.9 : 1);
      r.profile = hc; r.halfWidth = hw;
      const bestD = new Float32Array(N).fill(1e9), bi = new Int32Array(N).fill(-1);
      const rc = Math.ceil(R / c);
      for (let i = 0; i < n; i += 1) {
        const ci = Math.round((r.x[i] - this.x0) / c), cj = Math.round((r.z[i] - this.z0) / c);
        for (let j = Math.max(0, cj - rc); j <= Math.min(h - 1, cj + rc); j++) {
          const dz = this.z0 + j * c - r.z[i];
          for (let k = Math.max(0, ci - rc), q = j * w + k; k <= Math.min(w - 1, ci + rc); k++, q++) {
            const dx = this.x0 + k * c - r.x[i], d = dx * dx + dz * dz; if (d < bestD[q]) { bestD[q] = d; bi[q] = i; }
          }
        }
      }
      for (let q = 0; q < N; q++) {
        const i = bi[q]; if (i < 0) continue;
        const X = this.x0 + (q % w) * c, Z = this.z0 + ((q / w) | 0) * c, dx = X - r.x[i], dz = Z - r.z[i];
        const t = clamp((dx * r.tx[i] + dz * r.tz[i]) / 2, i ? -1 : -30, i < n - 1 ? 1 : 30);
        const d = -dx * r.tz[i] + dz * r.tx[i], a = Math.abs(d), end = Math.max(0, Math.abs(t) - 1) * 2;
        const j = clamp(i + Math.sign(t), 0, n - 1), f = Math.min(1, Math.abs(t));
        const dist = Math.hypot(a, end), W = hw[i] + 2.2 * vnoise(X / 11, Z / 11, 9);
        const s = i * 2 + t * 2, groomed = run.groom ? 1 : smooth(run.groomFrom - 60, run.groomFrom + 20, s);
        const g = groomed * (1 - smooth(W - 1.2, W + 1.2, dist));
        const wt = lerp(0.92 * (1 - smooth(10, 44, dist)), 1 - smooth(W, W + 15, dist), groomed);
        if (wt > 0) {
          const fl = run.groom ? run.flatten : 0.62;
          const hg = lerp(hc[i], hc[j], f) + d * lerp(cs[i], cs[j], f) * (1 - fl);
          sumW[q] += wt; sumH[q] += wt * hg; r.any = 1;
          this._wmax ??= new Float32Array(N); if (wt > this._wmax[q]) this._wmax[q] = wt;
        }
        if (a < Math.abs(this.lat[q])) { this.lat[q] = d; this.along[q] = s - r.length; this.gdx[q] = -r.tz[i]; this.gdz[q] = r.tx[i]; }
        if (g * 255 > this.groom[q]) this.groom[q] = g * 255;
        clear[q] = Math.max(clear[q], run.groom || groomed > 0.5 ? 1 - smooth(W + 2, W + 9, dist) : 0.72 * (1 - smooth(run.halfWidth * 0.7, run.halfWidth * 2.1, dist)));
        if (g > 0.05 && run.ice) { // scraped, wind-polished patches where it is steep and exposed
          const i2 = Math.min(n - 1, i + 8), i1 = Math.max(0, i - 8), sl = (hc[i1] - hc[i2]) / ((i2 - i1) * 2);
          const p = fbm(d / 9, s / 30, 3, 21) + 0.1 * run.ice - 0.02 + smooth(0.24, 0.5, sl) * 0.2 * run.ice - 0.16 * Math.abs(d) / hw[i];
          this.ice[q] = Math.max(this.ice[q], 255 * smooth(0.16, 0.34, p) * g * lerp(0.6, 1, run.ice));
        }
      }
    }
    for (let q = 0; q < N; q++) if (sumW[q] > 0) H[q] = lerp(H[q], sumH[q] / sumW[q], this._wmax[q]);
    this._wmax = null;
    // relax the corridor so blends between runs and banks stay smooth
    const T = new Float32Array(N);
    for (let it = 0; it < 6; it++) {
      T.set(H);
      for (let j = 1; j < h - 1; j++) for (let i = 1, q = j * w + 1; i < w - 1; i++, q++) if (Math.abs(this.lat[q]) < 45) H[q] = T[q] * 0.4 + 0.15 * (T[q - 1] + T[q + 1] + T[q - w] + T[q + w]);
    }
    for (let q = 0; q < N; q++) if (this.groom[q] < 250) { // soft berm the groomer pushes to the side
      const e = this.groom[q] / 255; H[q] += 0.28 * e * (1 - e) * 4 * (0.6 + 0.4 * vnoise((q % w) * c / 7, ((q / w) | 0) * c / 7, 4));
    }
  }

  // Natural take-offs. Each entry in run.jumps: [distance down the run, metres right of centre, height, ramp length, half width, kind]
  // 'lip' is a wind lip that breaks away, 'roll' is a soft roller you can pump or fly off.
  buildJumps() {
    const { w, h, cell: c, H } = this; this.jumps = {};
    for (const run of this.mountain.runs) {
      const r = this.routes[run.id], list = (this.jumps[run.id] = []);
      for (const [s, d, up, len, half, kind = 'lip'] of run.jumps || []) {
        const i = clamp(Math.round(s / 2), 2, r.n - 3), tx = r.tx[i], tz = r.tz[i], x = r.x[i] - tz * d, z = r.z[i] + tx * d, back = kind === 'roll' ? len : 4.2, R = Math.ceil((Math.max(len, back) + half + 3) / c);
        const ci = Math.round((x - this.x0) / c), cj = Math.round((z - this.z0) / c); let top = -1e9;
        for (let j = Math.max(0, cj - R); j <= Math.min(h - 1, cj + R); j++) for (let k = Math.max(0, ci - R); k <= Math.min(w - 1, ci + R); k++) {
          const X = this.x0 + k * c - x, Z = this.z0 + j * c - z, a = X * tx + Z * tz, b = Math.abs(-X * tz + Z * tx) * (1 + 0.12 * vnoise(X / 3 + s, Z / 3, 5));
          let q = kind === 'roll' ? (Math.abs(a) < len ? 0.5 + 0.5 * Math.cos((Math.PI * a) / len) : 0) : a <= 0 ? (a > -len ? ((a + len) / len) ** 1.8 : 0) : a < back ? (1 - a / back) ** 1.6 : 0;
          q *= 1 - smooth(half - 0.8, half + (kind === 'roll' ? 5 : 1.8), b); if (q > 0) H[j * w + k] += up * q;
        }
        // keep the run-in and the landing free of trees, following the bend of the run
        for (let e = -14; e <= 24; e++) {
          const m = clamp(i + e, 0, r.n - 1), px = r.x[m] - r.tz[m] * d, pz = r.z[m] + r.tx[m] * d, W = half + 4 + Math.max(0, e) * 0.14, q0 = Math.ceil((W + 3) / c), ii = Math.round((px - this.x0) / c), jj = Math.round((pz - this.z0) / c);
          for (let j = Math.max(0, jj - q0); j <= Math.min(h - 1, jj + q0); j++) for (let k = Math.max(0, ii - q0); k <= Math.min(w - 1, ii + q0); k++) { const D = Math.hypot(this.x0 + k * c - px, this.z0 + j * c - pz), q = j * w + k; this.clear[q] = Math.max(this.clear[q], 1 - smooth(W, W + 3, D)); }
        }
        top = this.gridHeight(x, z); list.push({ s, d, up, len, half, kind, x, z, y: top, tx, tz });
      }
    }
  }

  buildSnow() {
    const { w, h, cell: c, H } = this;
    const lifts = this.lifts, base = this.toWorld([1375, 1285]);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const q = j * w + i, x = this.x0 + i * c, z = this.z0 + j * c, g = this.groom[q] / 255;
      const drift = 0.85 + 0.3 * vnoise(x / 26, z / 26, 11);
      this.pow[q] = clamp((lerp(OFFPISTE_DEPTH * drift, 0.035, g)) / 0.6) * 255;
      let f = 0.78 + 0.5 * fbm(x / 120, z / 120, 3, 31);
      const y = H[q]; f *= 1 - 0.62 * smooth(820, 1010, y + 40 * vnoise(x / 60, z / 60, 13)); // thinner and wind-stunted up high
      f *= 1 - clamp(this.clear[q]);
      let ld = 1e9;
      for (const l of lifts) { const dx = l.b[0] - l.a[0], dz = l.b[1] - l.a[1], L2 = dx * dx + dz * dz, t = clamp(((x - l.a[0]) * dx + (z - l.a[1]) * dz) / L2); ld = Math.min(ld, Math.hypot(x - l.a[0] - t * dx, z - l.a[1] - t * dz)); }
      f *= smooth(8, 12, ld);
      f *= smooth(70, 120, Math.hypot((x - base[0]) * 0.8, z - base[1]));
      if (x > base[0] + 40) f *= 0.35 + 0.65 * smooth(0.05, 0.3, vnoise(x / 90, z / 140, 8));
      this.forest[q] = clamp(f) * 255;
    }
    this.clear = null;
  }

  inCore(x, z) { return x > this.x0 + 4 && z > this.z0 + 4 && x < this.x1 - 4 && z < this.z1 - 4; }

  // quadratic B-spline: continuous slope, so nothing jolts at cell borders
  gridHeight(x, z) {
    const { w, H } = this, u = (x - this.x0) / this.cell, v = (z - this.z0) / this.cell;
    const i = clamp(Math.round(u), 1, w - 2), j = clamp(Math.round(v), 1, this.h - 2), a = clamp(u - i, -0.5, 0.5), b = clamp(v - j, -0.5, 0.5);
    const xa = 0.5 * (0.5 - a) ** 2, xb = 0.75 - a * a, xc = 0.5 * (0.5 + a) ** 2, za = 0.5 * (0.5 - b) ** 2, zb = 0.75 - b * b, zc = 0.5 * (0.5 + b) ** 2;
    const q = j * w + i;
    return za * (xa * H[q - w - 1] + xb * H[q - w] + xc * H[q - w + 1]) + zb * (xa * H[q - 1] + xb * H[q] + xc * H[q + 1]) + zc * (xa * H[q + w - 1] + xb * H[q + w] + xc * H[q + w + 1]);
  }
  height(x, z) { return this.inCore(x, z) ? this.gridHeight(x, z) : this.ringHeight('mid', x, z); }
  normal(x, z, o = [0, 1, 0]) {
    const e = 0.6, a = this.height(x - e, z) - this.height(x + e, z), b = this.height(x, z - e) - this.height(x, z + e), l = 1 / Math.hypot(a, 2 * e, b);
    o[0] = a * l; o[1] = 2 * e * l; o[2] = b * l; return o;
  }
  field(f, x, z) {
    const u = clamp((x - this.x0) / this.cell, 0, this.w - 1.001), v = clamp((z - this.z0) / this.cell, 0, this.h - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, q = j * this.w + i, w = this.w;
    return ((f[q] * (1 - a) + f[q + 1] * a) * (1 - b) + (f[q + w] * (1 - a) + f[q + w + 1] * a) * b) / 255;
  }
  surface(x, z, o = {}) {
    o.groom = this.field(this.groom, x, z); o.ice = this.field(this.ice, x, z);
    o.powder = this.field(this.pow, x, z) * 0.6; o.forest = this.field(this.forest, x, z); return o;
  }
}
