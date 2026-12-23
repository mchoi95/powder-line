// The map must show the true position, never a snapped one, on any run shape.
import test from 'node:test'; import assert from 'node:assert/strict';
import { MiniMap } from '../src/ui/minimap.js'; import { buildRoute, project } from '../src/world/terrain.js'; import { MOUNTAINS } from '../src/data/mountains.js';
globalThis.devicePixelRatio = 1;
const ctx = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => ((t[k] = v), true) });
const live = MOUNTAINS.filter((m) => m.terrain).flatMap((m) => m.runs.map((r) => [`${m.id}/${r.id}`, buildRoute(r.route, ([a, b]) => [a * m.terrain.metresPerPx, b * m.terrain.metresPerPx]), r]));
const shapes = [...live, ['made-up zigzag', buildRoute([[0, 0], [300, 200], [-200, 500], [400, 900]], (p) => p), {}]];
for (const [name, r] of shapes) test(`map on ${name}: start on top, true position on and off the run, covered part`, () => {
  const c = { clientWidth: 168, clientHeight: 214, getContext: ctx }, m = new MiniMap(c); m.setRun(r, '#fff');
  assert.ok(m.pts[0][1] < m.pts.at(-1)[1], 'start above finish');
  const put = (i, d, n = 200) => { const x = r.x[i] - r.tz[i] * d, z = r.z[i] + r.tx[i] * d, p = project(r, x, z); for (let k = 0; k < n; k++) m.update(0.05, x, z, 0, p, true); return { x, z, p }; };
  // ride half of it
  for (let i = 0; i < r.n / 2; i++) { const p = project(r, r.x[i], r.z[i]); m.update(0.05, r.x[i], r.z[i], 0, p, true); } const got = m.done.reduce((a, b) => a + b, 0) / m.done.length; assert.ok(got > 0.45 && got < 0.55, `covered ${got}`);
  for (const i of [2, r.n >> 1, r.n - 3]) { put(i, 0); assert.ok(m.at[0] >= 6 && m.at[0] <= 162 && m.at[1] >= 6 && m.at[1] <= 208, `on screen at ${i}: ${m.at}`); }
  // 90 m off: visible gap of the right length between marker and run
  const { x, z } = put(r.n >> 1, 90), px = m.off / m.at[2]; assert.ok(m.off > NEAR_MIN, `${m.off}`); assert.ok(px > 20, `gap ${px}px`); assert.ok(m.at[0] >= 0 && m.at[0] <= 168 && m.at[1] >= 0 && m.at[1] <= 214, 'still on the map'); void x; void z;
});
const NEAR_MIN = 34;
