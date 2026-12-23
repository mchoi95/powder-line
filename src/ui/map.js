// The trail map: relief worked out from the elevation data, with every real trail and lift on top, drawn from the
// same network you ride on. One class draws the start screen, the small map while riding, the full-screen map and
// the picture of your ride at the base. World x,z in metres; turned so the mountain is up, as you see it from the valley.
import { clamp, smooth } from '../world/noise.js';
const INK = '#0d1b2c', LIFT = '#8a2f7d', LINK = '#7d92a8', FONT = "'Barlow Semi Condensed', sans-serif";
const hash = (i, j) => { let h = (i * 374761393 + j * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const liftKind = (l) => (l.kind === 'tram' ? 'Ropeway' : l.kind === 'gondola' ? 'Gondola' : l.seats === 1 ? 'Single chair' : l.seats ? `${{ 2: 'Pair', 4: 'Quad', 6: 'Six-seat' }[l.seats] || l.seats + '-seat'} chair` : 'Chair');
export const liftName = (l) => (l.code ? `${l.code} ${l.name}` : l.name);

export class TrailMap {
  constructor(T, fine = true) {
    this.T = T; this.net = T.net; const a = (T.mountain.up * Math.PI) / 180; this.c = Math.cos(a); this.s = Math.sin(a); this.colors = T.mountain.colors;
    const path = (x, z, n, st = 3) => { const P = new Path2D(); for (let i = 0; i < n; i += i + st < n || i === n - 1 ? st : n - 1 - i) i ? P.lineTo(x[i], z[i]) : P.moveTo(x[i], z[i]); return P; };
    this.lines = this.net.pieces.map((p) => ({ p, path: path(p.x, p.z, p.n) })); this.ropes = this.net.lifts.map((l) => { const P = new Path2D(); l.pts.forEach((q, i) => (i ? P.lineTo(...q) : P.moveTo(...q))); return { l, path: P }; });
    this.edge = new Path2D(); for (const R of this.net.boundary) { R.forEach((q, i) => (i ? this.edge.lineTo(...q) : this.edge.moveTo(...q))); this.edge.closePath(); }
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const add = (x, z) => { const [u, v] = this.turn(x, z); x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }; for (const p of this.net.pieces) for (let i = 0; i < p.n; i += 10) add(p.x[i], p.z[i]); for (const l of this.net.lifts) l.pts.forEach((q) => add(...q)); this.box = [x0, y0, x1, y1];
    this.wide = new Map(); this.relief(fine ? 2 : 1);
  }
  turn(x, z) { return [x * this.c + z * this.s, -x * this.s + z * this.c]; }
  back(u, v) { return [u * this.c - v * this.s, u * this.s + v * this.c]; }
  // lit from the top left of the map, trees as fine stipple, a contour every 100 m
  relief(k) {
    const o = this.T.over, W = o.w * k, H = o.h * k, cv = (this.pic = document.createElement('canvas')); cv.width = W; cv.height = H; const g = cv.getContext('2d'), im = g.createImageData(W, H), d = im.data, [lx, lz] = this.back(-0.62, -0.62), F = o.H, w = o.w, c = o.c, rim = 320 / (c / k);
    for (let j = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, q += 4) {
      const u = clamp((i + 0.5) / k - 0.5, 0, w - 1.01), v = clamp((j + 0.5) / k - 0.5, 0, o.h - 1.01), a = u | 0, b = v | 0, fu = u - a, fv = v - b, n = b * w + a, h00 = F[n], h10 = F[n + 1], h01 = F[n + w], h11 = F[n + w + 1], gx = ((h10 - h00) * (1 - fv) + (h11 - h01) * fv) / c, gz = ((h01 - h00) * (1 - fu) + (h11 - h10) * fu) / c, y = (h00 * (1 - fu) + h10 * fu) * (1 - fv) + (h01 * (1 - fu) + h11 * fu) * fv;
      const lit = (0.70 - 1.15 * (gx * lx + gz * lz)) / Math.hypot(gx, 1, gz), sh = clamp(lit * 1.12, 0.2, 1.06), near = Math.round(u) + Math.round(v) * w, fo = o.forest[near] / 255, tree = hash(i, j) < fo * 0.62 ? 1 : 0, out = 1 - o.inside[near] / 255, gr = Math.hypot(gx, gz), con = gr > 0.02 && Math.abs(y / 100 - Math.round(y / 100)) * 100 < (gr * c) / k * 0.42 ? 0.13 : 0;
      let r = 138 + 113 * sh, gg = 160 + 92 * sh, bb = 194 + 60 * sh; const t = 0.60 + 0.40 * sh, w1 = clamp(fo * 1.15) * 0.42 + (tree ? 0.26 : 0); r += (128 * t - r) * w1; gg += (158 * t - gg) * w1; bb += (156 * t - bb) * w1;
      const f = 0.5 * out; r = (r + (216 - r) * f) * (1 - con); gg = (gg + (225 - gg) * f) * (1 - con); bb = (bb + (234 - bb) * f) * (1 - con * 0.6);
      d[q] = r; d[q + 1] = gg; d[q + 2] = bb; d[q + 3] = 255 * smooth(0, 1, Math.min(i, j, W - 1 - i, H - 1 - j) / rim);
    }
    g.putImageData(im, 0, 0);
  }
  // the view that shows the whole mountain in a canvas, leaving room for panels: pad = [left, top, right, bottom] in px
  fit(W, H, pad = [30, 30, 30, 30], box = this.box) { const s = Math.min((W - pad[0] - pad[2]) / (box[2] - box[0]), (H - pad[1] - pad[3]) / (box[3] - box[1])); return { cx: (box[0] + box[2]) / 2 - (pad[0] - pad[2]) / 2 / s, cy: (box[1] + box[3]) / 2 - (pad[1] - pad[3]) / 2 / s, s }; }
  begin(cv, bg = '#d6e0ea') { const k = Math.min(devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return null; if (cv.width !== Math.round(W * k) || cv.height !== Math.round(H * k)) { cv.width = Math.round(W * k); cv.height = Math.round(H * k); } const g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.globalAlpha = 1; g.fillStyle = bg; g.fillRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round'; return { g, k, W, H }; }
  screen(v, W, H, x, z) { const [a, b] = this.turn(x, z); return [(a - v.cx) * v.s + W / 2, (b - v.cy) * v.s + H / 2]; }
  world(v, W, H, px, py) { return this.back((px - W / 2) / v.s + v.cx, (py - H / 2) / v.s + v.cy); }

  // o: { sel: lift or trail, me: {x,z,yaw}, line: ridden points, tops: show start points, labels: 'all' | 'near', on: trail you are on, dim(trail or lift) }
  draw(cv, v, o = {}) {
    const S = this.begin(cv); if (!S) return; const { g, k, W, H } = S, s = v.s, px = 1 / s, toWorld = () => g.setTransform(this.c * s * k, -this.s * s * k, this.s * s * k, this.c * s * k, (W / 2 - v.cx * s) * k, (H / 2 - v.cy * s) * k), flat = () => g.setTransform(k, 0, 0, k, 0, 0), O = this.T.over;
    toWorld(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(this.pic, O.x0 - O.c / 2, O.z0 - O.c / 2, O.w * O.c, O.h * O.c);
    g.strokeStyle = '#c98a00'; g.lineWidth = 1.6 * px; g.setLineDash([7 * px, 5 * px]); g.stroke(this.edge); g.setLineDash([]);
    const small = o.labels === 'near', w = clamp(12 * s, small ? 3.4 : 3, 15), on = o.on, sel = o.sel, dim = (t) => o.dim?.(t) || (sel && sel.pieces && t !== sel);
    const thick = (p) => (p.trail ? w : w * 0.62) * (p.trail && (p.trail === sel || p.trail === on) ? 1.45 : 1);
    for (const { p, path } of this.lines) { g.strokeStyle = '#ffffff'; g.globalAlpha = 0.95; g.lineWidth = (thick(p) + 3) * px; g.stroke(path); }
    const top = (a) => (a.p.trail ? 1 : 0) + (a.p.trail && (a.p.trail === sel || a.p.trail === on) ? 2 : 0); for (const { p, path } of [...this.lines].sort((a, b) => top(a) - top(b))) { g.globalAlpha = p.trail && dim(p.trail) ? 0.38 : 1; g.strokeStyle = p.trail ? this.colors[p.level] : LINK; g.lineWidth = thick(p) * px; if (!p.groom) g.setLineDash([thick(p) * 0.2 * px, thick(p) * 1.45 * px]); g.stroke(path); g.setLineDash([]); } g.globalAlpha = 1;
    for (const { l, path } of this.ropes) { g.globalAlpha = o.dim?.(l) ? 0.3 : 1; const b = l === sel ? 1.8 : 1; g.strokeStyle = '#fff'; g.lineWidth = (2 * b + 3) * px; g.stroke(path); g.strokeStyle = LIFT; g.lineWidth = 2 * b * px; g.stroke(path); } g.globalAlpha = 1;
    if (o.line?.length > 1) { g.beginPath(); o.line.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.strokeStyle = INK; g.lineWidth = 5 * px; g.stroke(); g.strokeStyle = '#ffd23d'; g.lineWidth = 2.6 * px; g.stroke(); }
    flat(); const boxes = []; if (o.me) { const m = this.screen(v, W, H, o.me.x, o.me.z); boxes.push([m[0] - 13, m[1] - 13, m[0] + 13, m[1] + 13]); }
    for (const { l } of this.ropes) { const a = this.screen(v, W, H, ...l.a), b = this.screen(v, W, H, ...l.b), pick = o.tops && !o.dim?.(l), r = pick ? (l === sel ? 9.5 : 7) : small ? 3.6 : 4.6; g.globalAlpha = o.dim?.(l) ? 0.35 : 1; this.dot(g, a, small ? 2.6 : 3.4, LIFT, '#fff'); this.dot(g, b, r, pick && l === sel ? '#ff7a3d' : '#fff', l === sel ? INK : LIFT, true); if (!o.dim?.(l)) boxes.push([b[0] - r, b[1] - r, b[0] + r, b[1] + r]); } g.globalAlpha = 1;
    o.under?.(S); this.labels(g, v, W, H, o, boxes, small); if (o.me) this.arrow(g, this.screen(v, W, H, o.me.x, o.me.z), o.me.yaw, small ? 0.9 : 1.1); return S;
  }
  dot(g, [x, y], r, fill, ring, tri) { if (!isFinite(x)) return; g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); g.lineWidth = r > 5 ? 2.6 : 1.8; g.strokeStyle = ring; g.stroke(); if (tri && r > 5) { g.beginPath(); g.moveTo(x, y - r * 0.5); g.lineTo(x + r * 0.5, y + r * 0.34); g.lineTo(x - r * 0.5, y + r * 0.34); g.closePath(); g.fillStyle = ring; g.fill(); } }
  // names, biggest first, only where there is room; zoom in for the rest
  labels(g, v, W, H, o, boxes, small) {
    const size = small ? 12 : 13.5, font = `600 ${size}px ${FONT}`, hit = (b) => b[0] < 3 || b[1] < 3 || b[2] > W - 3 || b[3] > H - 3 || boxes.some((q) => b[0] < q[2] + 2 && b[2] > q[0] - 2 && b[1] < q[3] + 1 && b[3] > q[1] - 1), len = (t) => { const k = size + t; let w = this.wide.get(k); if (!w) { g.font = font; this.wide.set(k, (w = g.measureText(t).width)); } return w; };
    const put = (text, pts, bg, fg, ring, mark, force) => { const w = len(text) + (mark ? size + 9 : 10), h = size + 5; for (const [x, y, ax = 0.5, ay = 0.5] of pts) { const b = [x - w * ax, y - h * ay, x + w * (1 - ax), y + h * (1 - ay)]; if (hit(b) && !(force && b[0] > 3 && b[1] > 3 && b[2] < W - 3 && b[3] < H - 3)) continue; boxes.push(b); g.beginPath(); g.roundRect(b[0], b[1], w, h, 3.5); g.fillStyle = bg; g.fill(); g.lineWidth = 1.5; g.strokeStyle = ring; g.stroke(); g.font = font; g.textAlign = 'left'; g.textBaseline = 'middle'; if (mark) this.mark(g, b[0] + size * 0.5 + 3, y - h * ay + h / 2, size * 0.34, mark, bg === '#fff' ? this.colors[mark] : '#fff'); g.fillStyle = fg; g.fillText(text, b[0] + (mark ? size + 4 : 5), b[1] + h / 2 + 0.8); return true; } return false; };
    const along = (t) => { const P = [...t.pieces].sort((a, b) => b.length - a.length), r = []; for (const p of P.slice(0, 4)) for (const f of [0.5, 0.36, 0.64, 0.22, 0.78, 0.1, 0.9]) { const i = Math.round(f * (p.n - 1)); r.push(this.screen(v, W, H, p.x[i], p.z[i])); } return r; };
    const trail = (t, f) => put(t.name, along(t), t === o.sel || t === o.on ? this.colors[t.level] : '#fff', t === o.sel || t === o.on ? '#fff' : INK, t === o.sel || t === o.on ? '#fff' : this.colors[t.level], t.level, f);
    const lift = (l, f) => { const [bx, by] = this.screen(v, W, H, ...l.b), [ax, ay] = this.screen(v, W, H, ...l.a), full = liftName(l), P = (d) => [[bx, by - d, 0.5, 1], [bx + d, by, 0, 0.5], [bx - d, by, 1, 0.5], [bx + d, by - d, 0, 1], [bx - d, by - d, 1, 1], [bx, by + d, 0.5, 0], [(ax + bx) / 2, (ay + by) / 2]]; return put(full, P(12), l === o.sel ? INK : '#fff', l === o.sel ? '#fff' : '#5f1c56', LIFT, null, f) || (l.code && put(l.code, P(10), '#fff', '#5f1c56', LIFT)); };
    if (o.sel?.pieces) trail(o.sel, true); else if (o.sel) lift(o.sel, true); if (o.on && o.on !== o.sel) trail(o.on, true); if (small && !o.on) void 0;
    const T = this.net.trails.filter((t) => t !== o.sel && t !== o.on && !o.dim?.(t)).sort((a, b) => b.length - a.length), L = this.net.lifts.filter((l) => l !== o.sel && !o.dim?.(l)).sort((a, b) => b.length - a.length); if (o.tops) { L.forEach((l) => lift(l)); T.forEach((t) => trail(t)); } else { T.forEach((t) => trail(t)); L.forEach((l) => lift(l)); }
  }
  // level shape as well as colour, so it does not depend on colour vision: dot, square, diamond
  mark(g, x, y, r, level, col) { g.beginPath(); if (level === 'easy') g.arc(x, y, r, 0, 7); else if (level === 'mid') g.rect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8); else { g.moveTo(x, y - r * 1.25); g.lineTo(x + r * 1.25, y); g.lineTo(x, y + r * 1.25); g.lineTo(x - r * 1.25, y); g.closePath(); } g.fillStyle = col; g.fill(); }
  arrow(g, [x, y], yaw, k) { const [a, b] = this.turn(Math.sin(yaw), -Math.cos(yaw)); g.save(); g.translate(x, y); g.rotate(Math.atan2(a, -b)); g.scale(k, k); g.beginPath(); g.moveTo(0, -13); g.lineTo(8.5, 8); g.lineTo(0, 3.5); g.lineTo(-8.5, 8); g.closePath(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); g.fillStyle = '#ffd23d'; g.fill(); g.restore(); this.at = [x, y]; }
  north(g, x, y) { const [a, b] = this.turn(0, -1); g.save(); g.translate(x, y); g.rotate(Math.atan2(a, -b)); g.beginPath(); g.moveTo(0, -15); g.lineTo(7, 9); g.lineTo(0, 4); g.lineTo(-7, 9); g.closePath(); g.fillStyle = INK; g.fill(); g.font = `700 14px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', 0, -24); g.restore(); }
  bar(g, v, x, y) { const m = [100, 200, 500, 1000, 2000].find((q) => q * v.s > 70) || 2000, w = m * v.s; g.fillStyle = INK; g.fillRect(x, y, w, 3); g.fillRect(x, y - 5, 2, 8); g.fillRect(x + w - 2, y - 5, 2, 8); g.font = `600 13px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(m < 1000 ? `${m} m` : `${m / 1000} km`, x + 6, y - 6); }
  // what is under a finger: a lift top first, then a trail or lift line
  pick(v, W, H, px, py, tops = true) {
    let b = null; if (tops) for (const l of this.net.lifts) { const [x, y] = this.screen(v, W, H, ...l.b), d = Math.hypot(x - px, y - py); if (d < 20 && (!b || d < b.d)) b = { d, o: l }; } if (b) return b.o;
    const [x, z] = this.world(v, W, H, px, py), r = 16 / v.s; for (const p of this.net.near(x, z, Math.min(r, 400) + 12)) { if (!p.trail) continue; for (let i = 0; i < p.n; i += 2) { const d = Math.hypot(p.x[i] - x, p.z[i] - z); if (d < r && (!b || d < b.d)) b = { d, o: p.trail }; } }
    for (const l of this.net.lifts) for (let i = 1; i < l.pts.length; i++) { const [a, c] = [l.pts[i - 1], l.pts[i]], dx = c[0] - a[0], dz = c[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)), d = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); if (d < r * 0.8 && (!b || d < b.d - 3 / v.s)) b = { d, o: l }; } return b?.o || null;
  }
  // your ride, coloured from slow to fast, on a close-up of the relief
  plot(cv, line, best, names = []) {
    if (line.length < 2) return; let b = [1e9, 1e9, -1e9, -1e9]; for (const q of line) { const [u, w] = this.turn(q[0], q[1]); b = [Math.min(b[0], u), Math.min(b[1], w), Math.max(b[2], u), Math.max(b[3], w)]; } const grow = 60; b = [b[0] - grow, b[1] - grow, b[2] + grow, b[3] + grow]; const W = cv.clientWidth, H = cv.clientHeight, v = this.fit(W, H, [26, 18, 26, 18], b); v.s = Math.min(v.s, 0.6);
    const set = new Set(names), under = ({ g }) => { const P = line.map((q) => this.screen(v, W, H, q[0], q[1])); g.lineCap = g.lineJoin = 'round';
    g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.strokeStyle = '#fff'; g.lineWidth = 7.5; g.stroke(); const mx = Math.max(...line.map((p) => p[2] || 0), 8); for (let i = 1; i < P.length; i++) { const t = clamp((line[i][2] - 3) / (mx - 3)), A = [43, 111, 214], B = [255, 122, 61]; g.strokeStyle = `rgb(${A.map((q, j) => Math.round(q + (B[j] - q) * t))})`; g.lineWidth = 4.2; g.beginPath(); g.moveTo(...P[i - 1]); g.lineTo(...P[i]); g.stroke(); }
    if (best) { g.beginPath(); best.forEach((q, i) => { const p = this.screen(v, W, H, q[0], q[1]); i ? g.lineTo(...p) : g.moveTo(...p); }); g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke(); }
    this.dot(g, P[0], 5, '#fff', INK); this.dot(g, P[P.length - 1], 5, INK, '#fff'); };
    return this.draw(cv, v, { labels: 'plot', dim: (t) => (t.pieces ? !set.has(t) : true), under }) && v;
  }
}

// Moves a map about: drag, wheel, pinch, double tap, plus and minus. Calls tap(x, y) for a plain click.
export class MapControl {
  constructor(cv, map, o) {
    this.cv = cv; this.map = map; this.o = o; this.v = null; this.goal = null; const P = new Map(); let moved = 0, d0 = 0, last = 0;
    const lim = () => { const v = this.v, b = map.box, f = this.min || 0.05; v.s = clamp(v.s, f * 0.8, 1.6); v.cx = clamp(v.cx, b[0] - 200 / v.s, b[2] + 200 / v.s); v.cy = clamp(v.cy, b[1] - 200 / v.s, b[3] + 200 / v.s); this.goal = null; o.change(); };
    const zoom = (k, x, y) => { const v = this.v, W = cv.clientWidth, H = cv.clientHeight, s = clamp(v.s * k, (this.min || 0.05) * 0.8, 1.6); v.cx += (x - W / 2) * (1 / v.s - 1 / s); v.cy += (y - H / 2) * (1 / v.s - 1 / s); v.s = s; lim(); }; this.zoom = (k) => zoom(k, cv.clientWidth / 2, cv.clientHeight / 2);
    const at = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener('wheel', (e) => { if (!this.v) return; e.preventDefault(); zoom(Math.exp(-clamp(e.deltaY, -120, 120) * 0.0022), ...at(e)); }, { passive: false });
    cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, at(e)); moved = P.size > 1 ? 99 : 0; d0 = 0; });
    cv.addEventListener('pointermove', (e) => { const p = P.get(e.pointerId); if (!p || !this.v) return; const q = at(e); if (P.size === 1) { moved += Math.hypot(q[0] - p[0], q[1] - p[1]); if (moved > 6) { this.v.cx -= (q[0] - p[0]) / this.v.s; this.v.cy -= (q[1] - p[1]) / this.v.s; lim(); } P.set(e.pointerId, q); } else { P.set(e.pointerId, q); const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d0) zoom(d / d0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); d0 = d; } });
    const up = (e) => { if (!P.has(e.pointerId)) return; P.delete(e.pointerId); d0 = 0; if (e.type === 'pointerup' && moved <= 6 && !P.size) { const t = performance.now(), q = at(e); if (t - last < 280 && this.lx && Math.hypot(q[0] - this.lx[0], q[1] - this.lx[1]) < 24) { zoom(1.9, ...q); last = 0; } else { last = t; this.lx = q; o.tap?.(...q); } } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  }
}
