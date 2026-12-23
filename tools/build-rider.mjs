// Sculpts the rider from signed distance fields and writes public/assets/rider.bin. Original work, no source assets.
import fs from 'node:fs'; import { J, BONES, BI } from '../src/render/skeleton.js'; import { fbm, vnoise, clamp, lerp, smooth } from '../src/world/noise.js';
const len = Math.hypot, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const smin = (a, b, k) => { const h = clamp(0.5 + (0.5 * (b - a)) / k); return lerp(b, a, h) - k * h * (1 - h); }, smax = (a, b, k) => -smin(-a, -b, k);
const segT = (p, a, b) => { const d = sub(b, a); return clamp(dot(sub(p, a), d) / dot(d, d)); };
const cap = (p, a, b, ra, rb, sx = 1, sz = 1) => { const t = segT(p, a, b), c = [0, 1, 2].map((i) => lerp(a[i], b[i], t)); return len((p[0] - c[0]) / sx, p[1] - c[1], (p[2] - c[2]) / sz) - lerp(ra, rb, t); };
const ell = (p, c, r) => { const q = [0, 1, 2].map((i) => (p[i] - c[i]) / r[i]), k = len(...q), g = len(q[0] / r[0], q[1] / r[1], q[2] / r[2]); return k < 1e-6 ? -Math.min(...r) : (k * (k - 1)) / g; };
const rbox = (p, c, h, r) => { const q = [0, 1, 2].map((i) => Math.abs(p[i] - c[i]) - h[i] + r); return len(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(...q), 0) - r; };
const mir = (p) => [Math.abs(p[0]), p[1], p[2]];
const wr = (p, f, s) => vnoise(p[0] * f + s, p[1] * f * 0.5 + p[2] * f * 0.4, s) + 0.5 * vnoise(p[2] * f + 3 + s, p[1] * f + p[0] * f * 0.6, s + 5); // soft cloth noise
const ridge = (x) => { const s = Math.sin(x); return Math.sign(s) * Math.abs(s) ** 0.75; };

const parts = {
  jacket: { cell: 0.0115, box: [[-0.72, 0.68, -0.32], [0.72, 1.64, 0.34]], bones: ['pelvis', 'spine', 'chest', 'neck', 'uarmR', 'farmR', 'uarmL', 'farmL'], sdf(p) {
    const q = mir(p); let d = cap(p, [0, 1.36, 0.02], [0, 1.1, 0.012], 0.152, 0.158, 1.3, 0.94); d = smin(d, cap(p, [0, 1.12, 0.012], [0, 0.8, 0.012], 0.158, 0.168, 1.24, 1.02), 0.05);
    d = smin(d, cap(q, [0, 1.47, 0.022], [0.17, 1.425, 0.022], 0.088, 0.09), 0.06);
    let s = smin(cap(q, J.shoR, J.elbR, 0.095, 0.082), cap(q, J.elbR, [0.565, 1.07, 0.005], 0.082, 0.07), 0.035); s = smin(s, cap(q, [0.555, 1.08, 0.006], [0.58, 1.055, 0.001], 0.071, 0.066), 0.01);
    const tA = segT(q, J.shoR, J.elbR), tF = segT(q, J.elbR, J.wriR), along = len(q[0] - J.shoR[0], q[1] - J.shoR[1]);
    const el = Math.exp(-(((along - 0.29) / 0.085) ** 2)), cu = Math.exp(-(((along - 0.52) / 0.06) ** 2)); s -= 0.0075 * el * ridge(along * 150 + q[2] * 26 + 1.5 * vnoise(q[2] * 14, along * 9, 3)) + 0.006 * cu * ridge(along * 135 + q[2] * 22) + 0.007 * wr(p, 13, 3); void tA; void tF;
    d = smin(d, s, 0.055);
    // blouson folds gathering above the hem, drag lines from shoulder to waist
    const w = Math.exp(-(((p[1] - 0.93) / 0.1) ** 2)); d -= 0.009 * w * ridge(p[1] * 78 + 1.6 * vnoise(p[0] * 7, p[2] * 7, 2) + p[0] * 5) + 0.009 * wr(p, 8.5, 1) + 0.0045 * ridge(q[0] * 48 - p[1] * 30 + 2 * vnoise(p[0] * 6, p[1] * 6, 8)) * smooth(1.42, 1.25, p[1]) * smooth(0.95, 1.1, p[1]);
    // hood resting on the back, and a tall collar
    let h = ell(p, [0, 1.475, 0.135], [0.135, 0.085, 0.08]); h = smin(h, cap(q, [0.02, 1.52, 0.1], [0.105, 1.505, 0.035], 0.042, 0.036), 0.04); h -= 0.008 * wr(p, 16, 9) + 0.004 * ridge(p[1] * 90 + p[0] * 20); d = smin(d, h, 0.02);
    const c = Math.max(Math.abs(len(p[0], (p[2] - 0.005) * 0.95) - 0.083) - 0.014, Math.abs(p[1] - 1.5) - 0.075); d = smin(d, c, 0.02);
    // hem: cinched, then cut
    const hem = 0.775 + 0.018 * Math.cos(p[2] * 9) - (p[2] > 0 ? 0.03 * smooth(0, 0.15, p[2]) : 0); d = smax(d, hem - p[1], 0.012); return d;
  } },
  pants: { cell: 0.0125, box: [[-0.34, 0.06, -0.26], [0.34, 1.06, 0.28]], bones: ['pelvis', 'thighR', 'shinR', 'thighL', 'shinL'], sdf(p) {
    const q = mir(p); let d = cap(p, [0, 1.0, 0.015], [0, 0.93, 0.02], 0.14, 0.15, 1.16, 0.95);
    let l = smin(cap(q, [0.095, 0.92, 0.015], J.kneR, 0.125, 0.098, 1, 1.04), cap(q, J.kneR, [0.135, 0.24, 0.025], 0.097, 0.106), 0.05); l = smin(l, cap(q, [0.135, 0.27, 0.025], [0.135, 0.12, 0.02], 0.108, 0.114), 0.03);
    const kn = Math.exp(-(((p[1] - 0.5) / 0.1) ** 2)), an = Math.exp(-(((p[1] - 0.25) / 0.075) ** 2)), side = p[0] > 0 ? 0 : 2.1;
    l -= 0.0095 * kn * ridge(p[1] * 82 + p[2] * 24 + side + 1.4 * vnoise(q[0] * 12, p[2] * 12, 4)) + 0.012 * an * ridge(p[1] * 72 + side + 1.8 * vnoise(q[0] * 9 + side, p[2] * 9, 6)) + 0.009 * wr(p, 9, 5) + 0.004 * ridge(p[1] * 26 + q[0] * 50 + side);
    d = smin(d, l, 0.045); d = smax(d, 0.092 - p[1], 0.012); return smax(d, -(q[0] - 0.006 + 0.12 * smooth(0.6, 0.86, p[1]) * 0), 0.004);
  } },
  helmet: { cell: 0.0072, box: [[-0.16, 1.5, -0.19], [0.16, 1.85, 0.18]], bones: ['head'], sdf(p) {
    let d = ell(p, [0, 1.685, 0.005], [0.119, 0.127, 0.147]); d = smin(d, ell(p, [0, 1.65, 0.06], [0.112, 0.105, 0.098]), 0.03);
    const q = mir(p); d = smin(d, ell(q, [0.096, 1.6, 0.0], [0.026, 0.06, 0.055]), 0.018);
    const cut = 1.578 + 0.03 * smooth(0.03, 0.13, p[2]); d = smax(d, cut - p[1], 0.01); // open face and lower rim
    d = smax(d, -Math.max(p[2] + 0.052, p[1] - 1.712, Math.abs(p[0]) - 0.105), 0.012); d = smin(d, Math.max(ell(p, [0, 1.702, -0.05], [0.112, 0.03, 0.118]), 1.704 - p[1]), 0.01);
    for (const x of [0.03, 0.074]) d = smax(d, -rbox([q[0], p[1], p[2]], [x, 1.81 - x * 0.35, 0.03], [0.008, 0.05, 0.055 - x * 0.2], 0.007), 0.006); return smax(d, -rbox(q, [0.036, 1.745, 0.148], [0.02, 0.008, 0.03], 0.006), 0.005);
  } },
  goggles: { cell: 0.0062, box: [[-0.16, 1.58, -0.2], [0.16, 1.77, 0.19]], bones: ['head'], sdf(p) {
    const front = ell(p, [0, 1.662, -0.03], [0.108, 0.082, 0.128]); let d = Math.max(front, p[2] + 0.055, Math.abs(p[1] - 1.664) - 0.05); d = smax(d, -(p[2] + 0.14 - 0) * 0 - 1, 0.01);
    // strap around the shell
    const s = ell(p, [0, 1.685, 0.005], [0.119, 0.127, 0.147]), s2 = ell(p, [0, 1.65, 0.06], [0.112, 0.105, 0.098]), sh = smin(s, s2, 0.03); const strap = smax(Math.abs(sh - 0.0025) - 0.0045, Math.abs(p[1] - (1.668 + 0.02 * smooth(0, 0.14, p[2]))) - 0.02, 0.003); return Math.min(smax(d, -1, 0.01), Math.max(strap, -p[2] - 0.075)); } },
  buff: { cell: 0.0095, box: [[-0.13, 1.42, -0.17], [0.13, 1.7, 0.13]], bones: ['neck', 'head'], sdf(p) { let d = cap(p, [0, 1.46, 0.01], [0, 1.6, -0.005], 0.072, 0.088, 1, 1.05); d = smin(d, ell(p, [0, 1.625, -0.035], [0.082, 0.08, 0.1]), 0.03); return d - 0.004 * ridge(p[1] * 120 + p[0] * 12) * smooth(1.6, 1.52, p[1]); } },
  gloves: { cell: 0.0062, box: [[0.5, 0.86, -0.12], [0.76, 1.13, 0.1]], mirror: true, bones: ['farmR', 'handR'], sdf(p) {
    const a = J.wriR, b = J.hanR, d0 = sub(b, a), L = len(...d0), y = d0.map((v) => v / L), z = [0, 0, -1], zz = (() => { const k = dot(z, y), r = sub(z, y.map((v) => v * k)), l = len(...r); return r.map((v) => v / l); })(), x = [y[1] * zz[2] - y[2] * zz[1], y[2] * zz[0] - y[0] * zz[2], y[0] * zz[1] - y[1] * zz[0]];
    const r = sub(p, a), u = [dot(r, x), dot(r, y), dot(r, zz)]; // hand space: y to the knuckles, x across palm normal, z toward thumb side
    let d = cap(u, [0, -0.055, 0], [0, 0.0, 0], 0.056, 0.05); d = smin(d, rbox(u, [0, 0.055, 0], [0.03, 0.05, 0.046], 0.026), 0.02);
    for (let k = 0; k < 4; k++) { const zf = -0.034 + k * 0.0225; d = smin(d, cap(u, [0.006, 0.098, zf], [-0.026, 0.112, zf], 0.0155, 0.0145), 0.008); d = smin(d, cap(u, [-0.026, 0.112, zf], [-0.05, 0.085, zf], 0.0145, 0.013), 0.007); d = smin(d, cap(u, [-0.05, 0.085, zf], [-0.044, 0.055, zf], 0.0135, 0.0125), 0.007); }
    d = smin(d, cap(u, [-0.006, 0.025, 0.045], [-0.036, 0.062, 0.05], 0.0175, 0.0145), 0.012); return d - 0.0016 * ridge(u[1] * 170) * smooth(0.0, -0.05, u[1]);
  } },
};
// rigid boots, in foot space: origin at the ankle, -z toe
const boot = (kind) => ({ cell: 0.0085, box: [[-0.09, -0.15, -0.24], [0.09, 0.24, 0.15]], rigid: true, sdf(p) {
  let d = rbox(p, [0, -0.078, -0.055], [0.049, 0.045, 0.148], 0.035); d = smin(d, ell(p, [0, -0.06, -0.14], [0.053, 0.05, 0.07]), 0.03);
  if (kind === 'ski') { d = smin(d, cap(p, [0, -0.03, 0.025], [0, 0.085, -0.002], 0.066, 0.07, 0.92, 1.06), 0.045); d = smin(d, rbox(p, [0, -0.118, -0.055], [0.034, 0.014, 0.172], 0.006), 0.004); for (const y of [-0.055, -0.01, 0.05]) d = Math.min(d, Math.max(rbox(p, [0.058, y, -0.045 + (y > 0 ? 0.012 : -0.03)], [0.02, 0.008, 0.034], 0.004), d - 0.009)); return d; }
  d = smin(d, cap(p, [0, -0.03, 0.03], [0, 0.1, 0.018], 0.062, 0.066, 0.95, 1.08), 0.06); d = smin(d, rbox(p, [0, -0.118, -0.045], [0.05, 0.014, 0.155], 0.012), 0.006); return d - 0.0025 * ridge(p[1] * 110 + p[2] * 60) * smooth(0.05, -0.02, p[2]); } });
parts.bootSki = boot('ski'); parts.bootBoard = boot('board');

function nets(P) { // surface nets, then pull vertices onto the true surface
  const [lo, hi] = P.box, c = P.cell, n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / c) + 1), F = new Float32Array(n[0] * n[1] * n[2]), id = (i, j, k) => (k * n[1] + j) * n[0] + i;
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) F[id(i, j, k)] = P.sdf([lo[0] + i * c, lo[1] + j * c, lo[2] + k * c]);
  const vi = new Int32Array(F.length).fill(-1), V = [], T = [];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let m = 0, s = [0, 0, 0], e = 0; const g = []; for (let q = 0; q < 8; q++) { g[q] = F[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; if (g[q] < 0) m |= 1 << q; } if (m === 0 || m === 255) continue;
    for (let a = 0; a < 8; a++) for (const ax of [1, 2, 4]) { const b = a | ax; if (b === a || (g[a] < 0) === (g[b] < 0)) continue; const t = g[a] / (g[a] - g[b]); s[0] += (a & 1) + (ax === 1 ? t : 0); s[1] += ((a >> 1) & 1) + (ax === 2 ? t : 0); s[2] += (a >> 2) + (ax === 4 ? t : 0); e++; }
    vi[id(i, j, k)] = V.length; V.push([lo[0] + (i + s[0] / e) * c, lo[1] + (j + s[1] / e) * c, lo[2] + (k + s[2] / e) * c]);
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) { const a = F[id(i, j, k)] < 0; for (let ax = 0; ax < 3; ax++) { const o = [0, 0, 0]; o[ax] = 1; if ((F[id(i + o[0], j + o[1], k + o[2])] < 0) === a) continue; const u = [0, 0, 0], v = [0, 0, 0]; u[(ax + 1) % 3] = 1; v[(ax + 2) % 3] = 1; const q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => vi[id(i - x * u[0] - y * v[0], j - x * u[1] - y * v[1], k - x * u[2] - y * v[2])]); if (q.some((z) => z < 0)) continue; if (a) T.push(q[0], q[1], q[2], q[0], q[2], q[3]); else T.push(q[0], q[2], q[1], q[0], q[3], q[2]); } }
  const grad = (p, h = 0.0025) => { const g = [0, 1, 2].map((i) => { const a = [...p], b = [...p]; a[i] += h; b[i] -= h; return P.sdf(a) - P.sdf(b); }), l = len(...g) || 1; return g.map((v) => v / l); };
  const N = V.map((p) => { for (let q = 0; q < 2; q++) { const d = clamp(P.sdf(p), -c * 0.6, c * 0.6), g = grad(p); for (let i = 0; i < 3; i++) p[i] -= g[i] * d * 0.9; } return grad(p, 0.004); });
  const A = V.map((p, i) => { let a = 0; for (const s of [0.015, 0.04, 0.09]) a += clamp(P.sdf(p.map((v, q) => v + N[i][q] * s)) / s); return Math.round(255 * (0.25 + 0.75 * a / 3)); });
  return { V, N, T, A };
}
const segD = (p, b) => { const [, f, t] = BONES[b], T = segT(p, J[f], J[t]); return len(...sub(p, J[f].map((v, i) => lerp(v, J[t][i], T)))); };
const RAD = { pelvis: 0.15, spine: 0.15, chest: 0.15, neck: 0.075, head: 0.1, uarmR: 0.085, farmR: 0.07, handR: 0.05, thighR: 0.11, shinR: 0.1 }; for (const k of Object.keys(RAD)) if (k.endsWith('R')) RAD[k.slice(0, -1) + 'L'] = RAD[k];
function skin(p, bones, sig) { const w = bones.map((b) => [BI[b], Math.exp(-(segD(p, BI[b]) - RAD[b]) / sig)]).sort((a, b) => b[1] - a[1]).slice(0, 4); const s = w.reduce((a, b) => a + b[1], 0); while (w.length < 4) w.push([0, 0]); const q = w.map((x) => [x[0], Math.round((x[1] / s) * 255)]); q[0][1] += 255 - q.reduce((a, b) => a + b[1], 0); return q; }
const meta = [], bufs = []; let off = 0; const push = (b) => { const u = Buffer.from(b.buffer, b.byteOffset, b.byteLength), pad = (4 - (u.length % 4)) % 4; bufs.push(u, Buffer.alloc(pad)); const o = off; off += u.length + pad; return o; };
for (const [name, P] of Object.entries(parts)) {
  const m = nets(P), n = m.V.length; const put = (nm, flip) => {
    const pos = new Int16Array(n * 3), nor = new Int8Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4);
    m.V.forEach((p, i) => { pos.set([(flip ? -p[0] : p[0]) * 16384, p[1] * 16384, p[2] * 16384].map(Math.round), i * 3); const k = m.N[i]; nor.set([(flip ? -k[0] : k[0]) * 127, k[1] * 127, k[2] * 127, m.A[i] - 128].map(Math.round), i * 4); if (!P.rigid) skin(p, P.bones, name === 'jacket' ? 0.026 : 0.022).forEach(([b, w], q) => { si[i * 4 + q] = flip ? (b >= 5 && b <= 7 ? b + 3 : b >= 11 && b <= 13 ? b + 3 : b) : b; sw[i * 4 + q] = w; }); });
    const T = m.T.slice(); if (flip) for (let i = 0; i < T.length; i += 3) [T[i + 1], T[i + 2]] = [T[i + 2], T[i + 1]];
    meta.push({ name: nm, n, t: T.length, pos: push(pos), nor: push(nor), si: push(si), sw: push(sw), idx: push(n > 65535 ? new Uint32Array(T) : new Uint16Array(T)), rigid: !!P.rigid }); };
  if (P.mirror) { put(name + 'R', false); put(name + 'L', true); } else put(name, false); console.log(name, n, 'verts', m.T.length / 3, 'tris');
}
const h = Buffer.from(JSON.stringify(meta)), hp = Buffer.concat([h, Buffer.alloc((4 - (h.length % 4)) % 4, 32)]), l = Buffer.alloc(4); l.writeUInt32LE(hp.length); fs.writeFileSync('public/assets/rider.bin', Buffer.concat([l, hp, ...bufs])); console.log('bytes', off);
