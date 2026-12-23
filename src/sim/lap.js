// Keeps track of one descent: which trail you are on, the trails you linked together, distance, vertical and top speed.
// Pure data, no graphics, so it can be tested.
const HOLD = 0.35; // seconds on a new line before its name is shown, so names do not flicker at junctions
export class Lap {
  constructor(net) { this.net = net; this.reset(); }
  reset(x, z, y) {
    this.now = null; this.piece = null; this.cand = null; this.candT = 0; this.off = false; this.out = false; this.seq = []; this.dist = 0; this.vert = 0; this.top = 0; this.time = 0; this.line = []; this.lineT = 1; this.wait = 0; this.x = x; this.z = z; this.hi = y; this.changed = true; this.tricks = 0; this.bestTrick = null; this.falls = 0;
    if (x !== undefined) this.settle(this.net.locate(x, z)); return this;
  }
  settle(q) { this.piece = q ? q.p : null; this.now = q ? q.p.trail : null; this.off = !q; this.spot = q; this.changed = true; }
  update(x, z, y, speed, dt) {
    this.time += dt; const d = Math.hypot(x - this.x, z - this.z); if (d > 40) { this.x = x; this.z = z; this.hi = y; return this; } // put back on the trail, not ridden
    this.x = x; this.z = z; this.dist += d; if (speed > this.top) this.top = speed; if (y < this.hi - 1.5) { this.vert += this.hi - y; this.hi = y; } else if (y > this.hi) this.hi = y;
    if ((this.lineT += dt) > 0.25) { this.lineT = 0; this.line.push([x, z, speed]); }
    if ((this.wait -= dt) <= 0) {
      this.wait = 0.1; const q = this.net.locate(x, z, this.piece), p = q ? q.p : null, t = q ? q.p.trail : null, id = p ? t || 'link' : 'off', cur = this.piece ? this.now || 'link' : 'off'; this.spot = q; if (id === cur) { this.piece = p; this.cand = null; }
      else { if (this.cand !== id) { this.cand = id; this.candT = 0; } this.candT += 0.1; if (this.candT > HOLD) { this.piece = p; this.now = t; this.off = !p; this.changed = true; this.cand = null; } }
      this.out = !this.net.inside(x, z);
    }
    const key = this.piece ? this.now : 'off'; if (key) { let s = this.seq[this.seq.length - 1]; if (!s || s.key !== key) this.seq.push((s = { key, d: 0, t: 0 })); s.d += d; s.t += dt; }
    return this;
  }
  // the trails that count: long enough on each to say you rode it. Off-trail stretches show up as null.
  linked() {
    const o = []; for (const s of this.seq) { const ok = s.key === 'off' ? s.d > 120 : s.d > 60 || (s.t > 3 && s.d > 25); if (!ok) continue; const v = s.key === 'off' ? null : s.key; if (!o.length || o[o.length - 1] !== v) o.push(v); } return o;
  }
}
