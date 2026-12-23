// The real mountain as one connected network: every trail, link and lift from OpenSkiData, in game metres.
// A "piece" is one line from the map (part of a trail, or a link without a name). Pieces meet at nodes.
import { clamp } from './noise.js';
import { project } from './route.js';
const CELL = 40;
export const LEVELS = ['easy', 'mid', 'hard'];

export class Network {
  // toWorld turns [lon, lat] into [x, z] metres
  constructor(data, toWorld) {
    this.toWorld = toWorld; this.trails = data.trails.map((t, id) => ({ id, ...t, pieces: [], length: 0 }));
    this.pieces = data.pieces.map((p, id) => this.piece(p, id)); for (const p of this.pieces) if (p.trail) { p.trail.pieces.push(p); p.trail.length += p.length; }
    this.lifts = data.lifts.map((l, id) => { const pts = l.pts.map(toWorld), a = pts[0], b = pts[pts.length - 1]; let D = 0; for (let i = 1; i < pts.length; i++) D += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return { ...l, id, pts, a, b, length: D }; });
    this.boundary = data.boundary.map((r) => r.map(toWorld));
    this.hash = new Map(); for (const p of this.pieces) for (let i = 0; i < p.n; i += 6) { const k = Math.floor(p.x[i] / CELL) + ',' + Math.floor(p.z[i] / CELL); let s = this.hash.get(k); if (!s) this.hash.set(k, (s = new Set())); s.add(p); }
    this.nodes = this.buildNodes(data); this.buildGraph();
  }

  piece(p, id) {
    // OpenStreetMap gives corner points; round the corners off without moving the ends
    const v = p.pts.map(this.toWorld), raw = []; let acc = 0;
    for (let i = 1; i < v.length; i++) { const L = Math.hypot(v[i][0] - v[i - 1][0], v[i][1] - v[i - 1][1]), n = Math.max(1, Math.round(L / 5)); for (let k = i > 1 ? 1 : 0; k <= n; k++) raw.push([v[i - 1][0] + (v[i][0] - v[i - 1][0]) * k / n, v[i - 1][1] + (v[i][1] - v[i - 1][1]) * k / n]); acc += L; }
    const m = raw.length, odd = (j, c) => (j < 0 ? 2 * raw[0][c] - raw[Math.min(m - 1, -j)][c] : j >= m ? 2 * raw[m - 1][c] - raw[Math.max(0, 2 * (m - 1) - j)][c] : raw[j][c]), K = [0.06, 0.12, 0.2, 0.24, 0.2, 0.12, 0.06];
    const s = raw.map((q, i) => (i && i < m - 1 ? [0, 1].map((c) => K.reduce((a, w, k) => a + w * odd(i + k - 3, c), 0)) : q));
    const xs = [s[0][0]], zs = [s[0][1]]; let left = 2; for (let i = 1; i < m; i++) { let [ax, az] = s[i - 1]; const [bx, bz] = s[i]; let L = Math.hypot(bx - ax, bz - az); while (L >= left) { const t = left / L; ax += (bx - ax) * t; az += (bz - az) * t; xs.push(ax); zs.push(az); L -= left; left = 2; } left -= L; }
    if (left < 1.2 || xs.length < 3) { xs.push(s[m - 1][0]); zs.push(s[m - 1][1]); }
    const n = xs.length, tx = new Float32Array(n), tz = new Float32Array(n), wl = new Float32Array(n), wr = new Float32Array(n), wn = p.w[0].length;
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 3), b = Math.min(n - 1, i + 3), dx = xs[b] - xs[a], dz = zs[b] - zs[a], l = Math.hypot(dx, dz) || 1; tx[i] = dx / l; tz[i] = dz / l; const u = (i / (n - 1)) * (wn - 1), k = Math.min(wn - 2, u | 0), f = u - k; wl[i] = p.w[0][k] * (1 - f) + p.w[0][k + 1] * f; wr[i] = p.w[1][k] * (1 - f) + p.w[1][k + 1] * f; }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < n; i++) { x0 = Math.min(x0, xs[i]); x1 = Math.max(x1, xs[i]); z0 = Math.min(z0, zs[i]); z1 = Math.max(z1, zs[i]); }
    return { id, way: p.way, trail: p.t >= 0 ? this.trails[p.t] : null, level: p.level, groom: p.groom, lit: p.lit || 0, seen: p.seen, n, step: 2, length: (n - 1) * 2, x: Float32Array.from(xs), z: Float32Array.from(zs), tx, tz, wl, wr, box: [x0, z0, x1, z1] };
  }

  // places where lines meet: shared map points, plus loose ends that stop next to another line
  buildNodes(data) {
    const key = (q) => q[0].toFixed(6) + ',' + q[1].toFixed(6), at = new Map(), out = [];
    data.pieces.forEach((p, id) => p.pts.forEach((q, i) => { const k = key(q); if (!at.has(k)) at.set(k, []); at.get(k).push({ p: this.pieces[id], end: i === 0 ? 0 : i === p.pts.length - 1 ? 1 : -1, q }); }));
    for (const l of at.values()) if (new Set(l.map((a) => a.p)).size > 1) { const [x, z] = this.toWorld(l[0].q); out.push({ x, z, arms: l.map((a) => ({ p: a.p, i: a.end === 0 ? 0 : a.end === 1 ? a.p.n - 1 : project(a.p, x, z).i })) }); }
    const has = (p, i) => out.some((n) => n.arms.some((a) => a.p === p && Math.abs(a.i - i) < 3));
    for (const p of this.pieces) for (const i of [0, p.n - 1]) { if (has(p, i)) continue; let best = null; for (const o of this.near(p.x[i], p.z[i], 60)) { if (o === p) continue; const q = project(o, p.x[i], p.z[i]), D = Math.hypot(o.x[q.i] - p.x[i], o.z[q.i] - p.z[i]); if (D < 55 && (!best || D < best.D)) best = { o, i: q.i, D }; } if (best) { let n = out.find((v) => v.arms.some((a) => a.p === best.o && Math.abs(a.i - best.i) < 6)); if (!n) out.push((n = { x: best.o.x[best.i], z: best.o.z[best.i], arms: [{ p: best.o, i: best.i }] })); n.arms.push({ p, i }); } }
    // nodes a few metres apart are one place on the snow
    for (let a = 0; a < out.length; a++) for (let b = a + 1; b < out.length; b++) if (Math.hypot(out[a].x - out[b].x, out[a].z - out[b].z) < 14) { for (const m of out[b].arms) if (!out[a].arms.some((q) => q.p === m.p && Math.abs(q.i - m.i) < 8)) out[a].arms.push(m); out.splice(b--, 1); }
    out.forEach((n, i) => (n.id = i)); return out;
  }

  // edges run between neighbouring nodes along a piece, always in the downhill direction of the line
  buildGraph() {
    this.edges = []; for (const n of this.nodes) n.out = [], n.in = []; this.tops = []; this.ends = [];
    for (const p of this.pieces) {
      const on = this.nodes.flatMap((n) => n.arms.filter((a) => a.p === p).map((a) => ({ n, i: a.i }))).sort((a, b) => a.i - b.i); if (!on.length || on[0].i > 3) on.unshift({ n: this.loose(p, 0), i: 0 }); if (on[on.length - 1].i < p.n - 4) on.push({ n: this.loose(p, p.n - 1), i: p.n - 1 });
      for (let k = 1; k < on.length; k++) { if (on[k].i - on[k - 1].i < 2) continue; const e = { id: this.edges.length, p, i0: on[k - 1].i, i1: on[k].i, from: on[k - 1].n, to: on[k].n }; e.length = (e.i1 - e.i0) * 2; this.edges.push(e); e.from.out.push(e); e.to.in.push(e); }
    }
  }
  loose(p, i) { const n = { id: this.nodes.length, x: p.x[i], z: p.z[i], arms: [{ p, i }], out: [], in: [], loose: true }; this.nodes.push(n); return n; }

  near(x, z, r) { const s = new Set(); for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) { const h = this.hash.get(i + ',' + j); if (h) for (const p of h) s.add(p); } return s; }

  // which line you are on. `last` keeps the name steady where two trails lie side by side.
  locate(x, z, last = null) {
    let best = null, bs = 1e9, keep = null, ks = 1e9; for (const p of this.near(x, z, 60)) {
      const q = project(p, x, z), i = q.i, w = (q.d < 0 ? p.wl : p.wr)[i], D = Math.hypot(p.x[i] - x, p.z[i] - z); if (D > w + 7) continue;
      const s = D / w + (p.trail ? 0 : 0.35); if (s < bs) { bs = s; best = { p, i, d: q.d, s: q.s, D }; } if (last && (p === last || (p.trail && p.trail === last.trail)) && s < ks) { ks = s; keep = { p, i, d: q.d, s: q.s, D }; }
    }
    return keep && ks < bs + 0.38 && ks < 1 ? keep : best;
  }
  // nearest point on any line, however far
  nearest(x, z) { let best = null; for (const r of [60, 200, 600, 4000]) { for (const p of this.near(x, z, r)) { const q = project(p, x, z), D = Math.hypot(p.x[q.i] - x, p.z[q.i] - z); if (!best || D < best.D) best = { p, i: q.i, D, d: q.d }; } if (best && best.D < r) break; } return best; }

  inside(x, z) { let c = false; for (const R of this.boundary) for (let i = 0, j = R.length - 1; i < R.length; j = i++) if (R[i][1] > z !== R[j][1] > z && x < ((R[j][0] - R[i][0]) * (z - R[i][1])) / (R[j][1] - R[i][1]) + R[i][0]) c = !c; return c; }

  // where to stand after getting off a lift, and which way to face: the easiest trail that starts there
  startAt(lift) {
    let best = null; for (const p of this.near(lift.b[0], lift.b[1], 170)) { const q = project(p, ...lift.b), D = Math.hypot(p.x[q.i] - lift.b[0], p.z[q.i] - lift.b[1]), room = p.n - 1 - q.i; const s = D + (room < 30 ? 90 - room * 3 : 0) + (p.trail ? 0 : 8) + (p.level === 'hard' ? 40 : p.groom ? 0 : 25); if (!best || s < best.s) best = { s, p, i: q.i, D }; }
    // a little way down the trail, clear of the station
    if (best) { const { p } = best, D = (i) => Math.hypot(p.x[i] - lift.b[0], p.z[i] - lift.b[1]), clear = lift.kind === 'chair' ? 15 : 24; let i = best.i; while (i < p.n - 12 && D(i) < clear) i++; best.i = i; } return best;
  }
  startLine({ p, i }) { const o = []; for (let k = Math.max(0, i - 8); k < Math.min(p.n, i + 30); k += 2) o.push([p.x[k], p.z[k]]); return o; }
  // nodes you can begin a ride from at the top of a lift / finish at by its bottom station
  edgesNear(x, z, r) { return this.edges.map((e) => { let b = null; for (let i = e.i0; i <= e.i1; i += 2) { const D = Math.hypot(e.p.x[i] - x, e.p.z[i] - z); if (!b || D < b.D) b = { e, i, D }; } return b; }).filter((b) => b.D < r).sort((a, b) => a.D - b.D); }

  // a line to follow through several pieces, for the test rider and timed runs: [[piece, from, to], ...]
  join(list) {
    const X = [], Z = [], L = [], R = [], src = []; for (const [p, a, b] of list) for (let i = a; i <= b; i++) { const n = X.length; if (n && Math.hypot(p.x[i] - X[n - 1], p.z[i] - Z[n - 1]) < 1) continue; if (n && Math.hypot(p.x[i] - X[n - 1], p.z[i] - Z[n - 1]) > 3) { const D = Math.hypot(p.x[i] - X[n - 1], p.z[i] - Z[n - 1]), k = Math.floor(D / 2), ax = X[n - 1], az = Z[n - 1]; for (let q = 1; q < k; q++) { X.push(ax + (p.x[i] - ax) * q / k); Z.push(az + (p.z[i] - az) * q / k); L.push(5); R.push(5); src.push(p); } } X.push(p.x[i]); Z.push(p.z[i]); L.push(p.wl[i]); R.push(p.wr[i]); src.push(p); }
    const n = X.length, x = Float32Array.from(X), z = Float32Array.from(Z), tx = new Float32Array(n), tz = new Float32Array(n); for (let i = 0; i < n; i++) { const a = Math.max(0, i - 4), b = Math.min(n - 1, i + 4), dx = x[b] - x[a], dz = z[b] - z[a], l = Math.hypot(dx, dz) || 1; tx[i] = dx / l; tz[i] = dz / l; }
    return { n, step: 2, length: (n - 1) * 2, x, z, tx, tz, wl: Float32Array.from(L), wr: Float32Array.from(R), halfWidth: Float32Array.from(L, (v, i) => Math.min(v, R[i])), src };
  }
  // From a flat or uphill stretch: the next place along the line where it runs downhill again, for walking on.
  onward(p, i, max = 420) {
    const at = (p, i, m) => { while (i + m >= p.n) { m -= p.n - 1 - i; const e = this.edges.filter((q) => q.p === p && q.i1 >= p.n - 5)[0], o = e?.to.out.filter((q) => q.p !== p).sort((a, b) => a.p.profile[Math.min(a.p.n - 1, a.i0 + 20)] - b.p.profile[Math.min(b.p.n - 1, b.i0 + 20)])[0]; if (!o) return null; p = o.p; i = o.i0; } return { p, i: i + m }; };
    const h = (q) => q.p.profile[q.i]; for (let d = 0; d * 2 <= max; d += 2) { const a = at(p, i, d); if (!a) return null; const b = at(a.p, a.i, 16); if (!b) return null; if (h(a) - h(b) > (a.p.groom ? 1.9 : 4)) return { ...a, D: d * 2 }; } return null;
  }
  // the longest way down a single trail, for a timed run
  trailRoute(trail) {
    const own = new Set(trail.pieces), memo = new Map(), E = this.edges.filter((e) => own.has(e.p)), best = (e, seen) => { if (memo.has(e)) return memo.get(e); let b = [e.length, [e]]; for (const o of e.to.out) if (own.has(o.p) && !seen.has(o)) { const [l, c] = best(o, new Set([...seen, o])); if (l + e.length > b[0]) b = [l + e.length, [e, ...c]]; } memo.set(e, b); return b; };
    let top = [0, []]; for (const e of E) { const b = best(e, new Set([e])); if (b[0] > top[0]) top = b; } const L = top[1].map((e) => [e.p, e.i0, e.i1]);
    if (L[0]?.[0].profile) { // the clock starts where it runs downhill, not on the flat by the lift
      const h = L.flatMap(([p, a, b]) => Array.from(p.profile.subarray(a, b))), flat = h[0] - h[Math.min(h.length - 1, 80)] < 8, [m, drop] = flat ? [30, 4] : [16, 1.9]; let k = 0; while (k + m < h.length && h[k] - h[k + m] < drop) k++;
      if (k > 3 && k < h.length * 0.32) { k -= 3; while (L[0][2] - L[0][1] <= k) { const [, a, b] = L.shift(); k -= b - a; } L[0][1] += k; }
    }
    return this.join(L);
  }
  // shortest way (by weighted length) from one edge position to another; `cost` lets tests ask for different ways down
  path(from, to, cost = (e) => e.length) {
    const D = new Map(), prev = new Map(), Q = [[0, from.e]]; D.set(from.e, 0);
    while (Q.length) { Q.sort((a, b) => a[0] - b[0]); const [d, e] = Q.shift(); if (d > D.get(e)) continue; if (e === to.e && !(from.e === to.e && from.i > to.i)) { const L = []; for (let q = e; q; q = prev.get(q)) L.unshift(q); return L.map((q) => [q.p, q === from.e ? from.i : q.i0, q === to.e ? Math.max(to.i, q === from.e ? from.i : q.i0) : q.i1]); } for (const o of e.to.out) { const n = d + cost(o); if (n < (D.get(o) ?? 1e18)) { D.set(o, n); prev.set(o, e); Q.push([n, o]); } } }
    return null;
  }
}
export const widthAt = (p, i, d) => (d < 0 ? p.wl : p.wr)[clamp(i, 0, p.n - 1)];
