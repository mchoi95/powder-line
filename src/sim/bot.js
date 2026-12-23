// A simple skier used for automated play-testing and the attract mode.
import { project } from '../world/terrain.js';
import { clamp, smooth } from '../world/noise.js';
import { wrap } from './rider.js';
export class Bot {
  constructor(terrain, runId, o = {}) { this.r = terrain.routes[runId]; this.t = terrain; this.hint = -1; this.p = {}; this.o = { vmax: 17, sway: 9, wave: 62, tuck: 0, avoid: true, ...o }; this.phase = 0; this.side = 0; }
  drive(R, forest) {
    const { r, o } = this, p = project(r, R.x, R.z, this.hint, this.p); this.hint = p.i;
    const v = Math.max(R.speed, 2), look = 5 + v * 0.75, i = Math.min(r.n - 1, p.i + Math.round(look / 2));
    const amp = Math.min(o.sway, (r.halfWidth[i] || 15) * 0.6), off = amp * Math.sin(((p.s + look) / o.wave) * 2 * Math.PI);
    const dir = R.speed > 1 ? Math.atan2(R.vx, -R.vz) : R.yaw;
    if (forest && o.avoid && v > 2 && (R.surf.groom < 0.5 || Math.abs(p.d) > r.halfWidth[i] - 3)) return this.plan(R, forest, dir, v, off, p);
    const tx = r.x[i] - r.tz[i] * off, tz = r.z[i] + r.tx[i] * off;
    const a = wrap(Math.atan2(tx - R.x, -(tz - R.z)) - dir), dist = Math.hypot(tx - R.x, tz - R.z);
    const k = (2 * Math.sin(a)) / Math.max(dist, 4), kMax = Math.min(1 / R.gear.pivotR, (R.gear.latG * 9.8) / (v * v));
    const over = v - o.vmax;
    return { steer: clamp(k / kMax * 1.05, -1, 1), brake: over > 2 ? smooth(2, 5, over) * 0.8 : 0, tuck: v < 4 ? 1 : over < -1 ? o.tuck : 0, jump: false, aft: 0, s: p.s, d: p.d };
  }
  // try a fan of arcs and keep the one that misses the trees
  plan(R, forest, dir, v, off, p) {
    const { r, o } = this, pw = R.surf.powder > 0.2, kMax = Math.min(1 / (R.gear.pivotR * (pw ? 1.35 : 1)), (R.gear.latG * (pw ? 0.72 : 1) * 9.8) / (v * v)); let best = 1e9, bs = 0; const q = {};
    for (let c = -8; c <= 8; c++) {
      const st = c / 8; let x = R.x, z = R.z, a = dir, k = R.steer * kMax, cost = Math.abs(st - R.steer) * 0.7, h = p.i;
      for (let t = 0; t < 2.3; t += 0.1) {
        k += (st * kMax - k) * 0.28; a += k * v * 0.1; x += Math.sin(a) * v * 0.1; z -= Math.cos(a) * v * 0.1;
        cost += forest.crowding(x, z, 2.1) * (2.6 - t) * 0.35;
      }
      project(r, x, z, h, q); const e = q.d - off, hd = wrap(a - Math.atan2(r.tx[q.i], -r.tz[q.i]));
      cost += Math.abs(e) * 0.22 + Math.max(0, Math.abs(q.d) - (r.halfWidth[q.i] + 4)) * 0.6 + Math.abs(hd) * 1.6;
      if (cost < best) { best = cost; bs = st; }
    }
    const over = v - o.vmax * (best > 9 ? 0.6 : 1);
    return { steer: bs, brake: over > 1.5 ? smooth(1.5, 4, over) * 0.7 : 0, tuck: v < 4 ? 1 : 0, jump: false, aft: pw ? 0.3 : 0, s: p.s, d: p.d };
  }
}
