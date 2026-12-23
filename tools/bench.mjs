// Controlled experiments on a perfect slope: how each gear turns, stops, slides and falls.
import { Rider } from '../src/sim/rider.js';
export class Plane {
  constructor(deg, s) { this.a = Math.tan(deg / 57.2958); this.s = { groom: 1, ice: 0, powder: 0.035, forest: 0, ...s }; }
  height(x) { return -this.a * x; } normal(x, z, o) { const l = Math.hypot(this.a, 1); o[0] = this.a / l; o[1] = 1 / l; o[2] = 0; return o; } surface(x, z, o) { return Object.assign(o, this.s); }
}
export const SNOW = { groomed: {}, ice: { ice: 1 }, powder: { groom: 0, powder: 0.46 } };
const E = Math.PI / 2;
export function run(gear, snow, deg, v0, T, f, assist = 'light', yaw = E) {
  const R = new Rider(new Plane(deg, SNOW[snow]), null, gear, assist); R.reset(0, 0, yaw, v0); const log = [];
  for (let t = 0; t < T; t += 1 / 120) { const i = { steer: 0, brake: 0, tuck: 0, jump: false, aft: 0, ...f(t, R) }; R.step(1 / 120, i); const travel = Math.atan2(R.vx, -R.vz); log.push({ t, v: R.speed, yaw: R.yaw, travel, lean: R.lean, edge: R.edge, slip: R.slip, lat: R.lat / 9.81, load: R.load, sink: R.sink, x: R.x, z: R.z, mode: R.mode, air: !R.contact, leg: R.leg, h: R.y - R.ground, risk: R.catchRisk }); if (R.mode === 'fall') { log.why = R.fallWhy; break; } }
  return log;
}
const f1 = (v, n = 1) => v.toFixed(n), deg = (r) => f1(r * 57.3, 0);
if (import.meta.url === 'file://' + process.argv[1]) for (const gear of ['ski', 'board']) for (const snow of Object.keys(SNOW)) {
  console.log(`\n== ${gear} on ${snow}`);
  for (const v0 of [6, 12, 18, 24]) {
    const L = run(gear, snow, 14, v0, 1.6, () => ({ steer: 1 }));
    const at = (k, th) => L.find((e) => Math.abs(e[k]) > th)?.t, mid = L.filter((e) => e.t > 0.8), a = mid[0], b = mid.at(-1); let turn = 0; for (let i = 1; i < mid.length; i++) turn += mid[i].travel - mid[i - 1].travel; const dist = mid.reduce((s, e) => s + e.v / 120, 0);
    console.log(`full turn v=${v0}: 20°edge@${f1(at('edge', 0.35) ?? 9, 2)}s  .5g@${f1(at('lat', 0.5) ?? 9, 2)}s  R=${f1(dist / Math.abs(turn))}m peakLat=${f1(Math.max(...L.map((e) => Math.abs(e.lat))), 2)} lean=${deg(Math.max(...L.map((e) => Math.abs(e.lean))))} edge=${deg(b?.edge ?? 0)} slip=${deg(b?.slip ?? 0)} vEnd=${f1(b?.v ?? 0)} ${L.why || ''}`);
  }
  { const L = run(gear, snow, 14, 14, 6, (t) => ({ steer: Math.sin(t * 2 * Math.PI / 2.6) > 0 ? 1 : -1 })); const x = []; for (let i = 1; i < L.length; i++) if (Math.sign(L[i].edge) !== Math.sign(L[i - 1].edge)) x.push(L[i].t); console.log('linked turns 14 m/s: edge flips at', x.map((q) => f1(q, 2)).join(' '), ' v', f1(L.at(-1).v), L.why || 'ok', 'maxrisk', f1(Math.max(...L.map((e) => e.risk)), 2)); }
  { const L = run(gear, snow, 14, 15, 9, () => ({ brake: 1 })), s = L.find((e) => e.v < 0.6); console.log('stop from 15 m/s:', s ? `${f1(s.t)} s, ${f1(s.x, 0)} m` : `no (v=${f1(L.at(-1).v)})`, 'slip', deg(Math.max(...L.map((e) => Math.abs(e.slip)))), L.why || ''); }
  { const L = run(gear, snow, 14, 13, 2.4, (t) => ({ steer: t < 1 ? 1 : t < 1.05 ? 0 : -1, brake: t < 1 ? 1 : 0 })); console.log('skid then whip to other edge:', L.why || 'ok', 'risk', f1(Math.max(...L.map((e) => e.risk)), 2), ' assist off:', run(gear, snow, 14, 13, 2.4, (t) => ({ steer: t < 1 ? 1 : t < 1.05 ? 0 : -1, brake: t < 1 ? 1 : 0 }), 'off').why || 'ok'); }
  { const o = [6, 10, 14, 20, 26].map((d) => { const L = run(gear, snow, d, 3, 40, () => ({})); return `${d}°:${f1(L.at(-1).v * 3.6, 0)}`; }), k = [14, 26].map((d) => `${d}°:${f1(run(gear, snow, d, 3, 40, () => ({ tuck: 0.6 })).at(-1).v * 3.6, 0)}`); console.log('straight-line speed km/h', o.join(' '), '| tucked', k.join(' ')); }
  { const L = run(gear, snow, 12, 10, 2, (t) => ({ jump: t > 0.2 && t < 0.7 })), a = L.filter((e) => e.air); console.log('jump: air', f1(a.length / 120, 2), 's, height', f1(Math.max(...L.map((e) => e.h)) - L[0].h, 2)); }
}
