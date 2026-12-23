// The live run map. Draws any run from its route alone, so new mountains need nothing extra.
// The whole run is shown with the start at the top. Leave the run and the view closes in on you,
// with a dashed line back to the nearest point, so you can see how far off you really are.
import { clamp, lerp, smooth } from '../world/noise.js';
const BIN = 10, NEAR = 34; // metres: size of a covered piece, and how close counts as on the run
export class MiniMap {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.zoom = 0; this.mid = [0, 0]; this.t = 1; }
  setRun(route, color) {
    this.r = route; this.color = color; this.done = new Uint8Array(Math.ceil(route.length / BIN) + 1); this.zoom = 0; this.last = -1; this.t = 1; this.off = 0;
    // turn the map so the finish sits straight below the start
    const n = route.n - 1, a = Math.atan2(route.x[n] - route.x[0], route.z[n] - route.z[0]); this.cs = Math.cos(a); this.sn = Math.sin(a);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; this.pts = []; for (let i = 0; i <= n; i += 3) this.pts.push(this.turn(route.x[Math.min(i, n)], route.z[Math.min(i, n)])); this.pts.push(this.turn(route.x[n], route.z[n]));
    for (const [x, y] of this.pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } this.box = [(x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0]; this.mid = [this.box[0], this.box[1]];
  }
  turn(x, z) { return [x * this.cs - z * this.sn, x * this.sn + z * this.cs]; }
  // p: { s, d, i } from project(); heading in radians, 0 = north, clockwise
  update(dt, x, z, heading, p, counting) {
    if (!this.r) return;
    if (counting && Math.abs(p.d) < NEAR && p.s >= 0) { const b = clamp(Math.floor(p.s / BIN), 0, this.done.length - 1); if (this.last >= 0 && b > this.last && b - this.last < 6) for (let k = this.last; k < b; k++) this.done[k] = 1; this.done[b] = 1; this.last = b; } else if (counting) this.last = -1;
    const gap = Math.hypot(this.r.x[p.i] - x, this.r.z[p.i] - z); this.off = gap; this.zoom += ((gap > NEAR ? 1 : gap < NEAR * 0.7 ? 0 : Math.round(this.zoom)) - this.zoom) * (1 - Math.exp(-dt * 3.2));
    if ((this.t += dt) < 1 / 30) return; this.t = 0; this.draw(x, z, heading, p);
  }
  draw(x, z, heading, p) {
    const { c, g, r } = this, k = Math.min(devicePixelRatio || 1, 2), W = c.clientWidth, H = c.clientHeight; if (!W) return; if (c.width !== Math.round(W * k)) { c.width = Math.round(W * k); c.height = Math.round(H * k); }
    const me = this.turn(x, z), pad = 15, whole = Math.max(this.box[2] / (W - pad * 2), this.box[3] / (H - pad * 2)), close = Math.min(whole, Math.max(1.6, (this.off * 2.9) / Math.min(W, H))), q = smooth(0, 1, this.zoom), scale = Math.exp(lerp(Math.log(whole), Math.log(close), q));
    const near = this.turn(r.x[p.i], r.z[p.i]), cx = lerp(this.box[0], (me[0] + near[0]) / 2, q), cy = lerp(this.box[1], (me[1] + near[1]) / 2, q), X = (a) => (a[0] - cx) / scale + W / 2, Y = (a) => (a[1] - cy) / scale + H / 2;
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round';
    const wide = lerp(1, 1.5, q), line = (pts, style, w) => { g.beginPath(); pts.forEach((a, i) => (i ? g.lineTo(X(a), Y(a)) : g.moveTo(X(a), Y(a)))); g.strokeStyle = style; g.lineWidth = w; g.stroke(); };
    line(this.pts, '#0d1b2c', 8 * wide); line(this.pts, '#8fa6bd', 3 * wide); // still to come: thin and pale
    let seg = []; const flush = () => { if (seg.length > 1) line(seg, this.color, 5.5 * wide); seg = []; }; for (let b = 0; b < this.done.length; b++) { if (!this.done[b]) { flush(); continue; } for (let m = 0; m <= BIN; m += 5) { const s = Math.min(b * BIN + m, b === this.last ? Math.max(p.s, b * BIN) : 1e9), i = clamp(Math.floor(s / r.step), 0, r.n - 1); seg.push(this.turn(r.x[i], r.z[i])); } } flush(); // covered: thick and bright
    const a = this.pts[0], e = this.pts[this.pts.length - 1], ends = [[a, 0], [e, 1]];
    for (const [v, fin] of ends) { const u = clamp(X(v), 9, W - 9), w = clamp(Y(v), 9, H - 9), far = Math.hypot(u - X(v), w - Y(v)) > 2; g.globalAlpha = far ? 0.65 : 1; if (!fin) { g.beginPath(); g.arc(u, w, 5.5, 0, 7); g.fillStyle = '#f3f7fb'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#0d1b2c'; g.stroke(); } else { g.fillStyle = '#0d1b2c'; g.fillRect(u - 7, w - 7, 14, 14); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { g.fillStyle = (i + j) % 2 ? '#0d1b2c' : '#f3f7fb'; g.fillRect(u - 6 + i * 4, w - 6 + j * 4, 4, 4); } } g.globalAlpha = 1; }
    if (this.off > NEAR * 0.7) { g.setLineDash([4, 5]); line([me, near], '#f3f7fb', 2); g.setLineDash([]); }
    // you: an arrow that points where you are heading
    const h = Math.atan2(...this.turn(Math.sin(heading), -Math.cos(heading))), mx = X(me), my = Y(me); g.save(); g.translate(mx, my); g.rotate(-h); g.beginPath(); g.moveTo(0, 13); g.lineTo(8.5, -8); g.lineTo(0, -3.5); g.lineTo(-8.5, -8); g.closePath(); g.lineWidth = 5; g.strokeStyle = '#0d1b2c'; g.stroke(); g.fillStyle = '#ffd23d'; g.fill(); g.restore(); this.at = [mx, my, scale];
    if (this.off > NEAR) { const t = `${Math.round(this.off / 5) * 5} m off`; g.font = "600 14px 'Barlow Semi Condensed', sans-serif"; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#0d1b2c'; g.strokeText(t, W / 2, H - 8); g.fillStyle = '#ffd23d'; g.fillText(t, W / 2, H - 8); }
  }
}
