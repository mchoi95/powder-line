// Which sign stands at which junction: only real names, taken from the trail network. Pure data, no graphics.
import { project } from './route.js';
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const at = (e, m) => { const i = m >= 0 ? Math.min(e.i1, e.i0 + (m >> 1)) : Math.max(e.i0, e.i1 + (m >> 1)); return [e.p.x[i], e.p.z[i]]; };
// free ground: metres outside the nearest trail edge (negative = on a trail)
export function gap(net, x, z) { let g = 99; for (const p of net.near(x, z, 60)) { const q = project(p, x, z), D = Math.hypot(p.x[q.i] - x, p.z[q.i] - z); g = Math.min(g, D - (q.d < 0 ? p.wl : p.wr)[q.i]); } return g; }
// follow an unnamed link down to the trail it feeds
export function leadsTo(e, from = null, max = 700) {
  let q = [[e, 0]]; const seen = new Set(); while (q.length) { const [c, d] = q.shift(); if (seen.has(c) || d > max) continue; seen.add(c); if (c.p.trail && c.p.trail !== from) return c.p.trail; if (c.p.trail) continue; for (const o of c.to.out) q.push([o, d + c.length]); q.sort((a, b) => a[1] - b[1]); } return null;
}
// an unnamed link can end where two trails start: show both
function leads(e, from) {
  const t = leadsTo(e, from); if (!t) return []; if (e.p.trail || e.to.out.length < 2 || !e.to.out.some((o) => o.p.trail === t)) return [t]; return [...new Set([t, ...e.to.out.map((o) => o.p.trail).filter((o) => o && o !== from)])].slice(0, 2);
}
export function buildSigns(net) {
  const out = [];
  const make = (x, z, yaw, outs, came, kind, ref) => {
    const by = new Map(); for (const e of outs) for (const t of leads(e, e.p.trail ? null : came)) { const [ax, az] = at(e, 44), a = wrap(Math.atan2(ax - x, -(az - z)) - yaw), old = by.get(t); if (!old || (e.p.trail && !old.own)) by.set(t, { trail: t, turn: a, own: !!e.p.trail }); }
    let L = [...by.values()]; if (!L.length || (kind === 'node' && L.length === 1 && L[0].trail === came)) return null; L.sort((a, b) => a.turn - b.turn);
    return { x, z, yaw, kind, ref, boards: L.slice(0, 5).map((b) => ({ text: b.trail.name, level: b.trail.level, turn: Math.round(b.turn / (Math.PI / 4)) * 45 })) };
  };
  const place = (s, spots) => { let best = null; for (const [x, z, pen] of spots) { const g = gap(net, x, z), near = out.some((o) => Math.hypot(o.x - x, o.z - z) < 7) ? 50 : 0, c = pen + near + (g < 1 ? 12 + (1 - g) * 1.4 : g > 8 ? (g - 8) * 0.5 : 0); if (!best || c < best.c) best = { c, x, z }; } s.x = best.x; s.z = best.z; out.push(s); };
  for (const n of net.nodes) {
    if (!n.out.length || !n.in.length) continue; const inc = [...n.in].sort((a, b) => (b.p.trail ? 1e4 : 0) + b.length - (a.p.trail ? 1e4 : 0) - a.length)[0], [bx, bz] = at(inc, -36), yaw = Math.atan2(n.x - bx, -(n.z - bz)), s = make(n.x, n.z, yaw, n.out, inc.p.trail, 'node', n.id); if (!s) continue;
    const sx = Math.sin(yaw), sz = -Math.cos(yaw), spots = []; for (let f = -26; f <= 64; f += 6) for (let d = -40; d <= 40; d += 4) { const x = n.x + sx * f - sz * d, z = n.z + sz * f + sx * d; spots.push([x, z, Math.abs(d) * 0.35 + (f < 0 ? -f * 0.25 : f * 0.16)]); } place(s, spots);
  }
  for (const l of net.lifts) {
    const st = net.startAt(l); if (!st) continue; const es = net.edgesNear(l.b[0], l.b[1], Math.max(75, st.D + 12)).filter((b) => b.i < b.e.i1 - 12 || (!b.e.p.trail && b.e.to.out.length)).slice(0, 9).map((b) => b.e); const yaw = Math.atan2(l.b[0] - l.pts[l.pts.length - 2][0], -(l.b[1] - l.pts[l.pts.length - 2][1]));
    const s = make(l.b[0], l.b[1], yaw, es, null, 'lift', l.id); if (!s) continue; const spots = []; for (let a = 0; a < 24; a++) for (const r of [15, 20, 26, 34, 44]) { const q = (a / 24) * 2 * Math.PI; spots.push([l.b[0] + Math.sin(q) * r, l.b[1] - Math.cos(q) * r, Math.abs(wrap(q - yaw)) * 3 + r * 0.1]); }
    const p0 = s.boards; place(s, spots); s.boards = p0; const sp = st.p; s.yaw = Math.atan2(s.x - l.b[0], -(s.z - l.b[1])); const again = make(l.b[0], l.b[1], s.yaw, es, null, 'lift', l.id); if (again) s.boards = again.boards; void sp;
  }
  return out;
}
