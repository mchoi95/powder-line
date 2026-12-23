// Automated runs: node tools/ride.mjs [run] [gear] [vmax] [mountain]
import { loadNode } from './node-terrain.js'; import { Rider } from '../src/sim/rider.js'; import { Bot } from '../src/sim/bot.js'; import { Forest } from '../src/world/forest.js';
const [, , rr, gg, vm, mm = 'furano'] = process.argv, t = await loadNode(mm), forest = new Forest(t); console.log('trees', forest.n);
for (const run of rr && rr !== 'all' ? [rr] : t.mountain.runs.map((r) => r.id)) for (const gear of gg && gg !== 'all' ? [gg] : ['ski', 'board']) {
  const pw = !t.mountain.runs.find((r) => r.id === run).groom, r = t.routes[run], R = new Rider(t, forest, gear), b = new Bot(t, run, { vmax: vm && +vm ? +vm : pw ? 11 : 17, sway: pw ? 3 : 9, wave: pw ? 45 : 70 });
  R.reset(r.x[2], r.z[2], Math.atan2(r.tx[2], -r.tz[2])); let T = 0, inp, a = { v: 0, lat: 0, lean: 0, edge: 0, slip: 0, n: 0, air: 0, scrub: 0, sink: 0 }, why = [], stuck = [], slow = 0, best = 0;
  while (T < 500) { inp = b.drive(R, forest); for (let k = 0; k < 2; k++) R.step(1 / 120, inp); T += 1 / 60; for (const e of R.events) if (e.type === 'fall') why.push(R.fallWhy + '@' + Math.round(inp.s)); R.events.length = 0;
    best = Math.max(best, inp.s); slow = R.speed < 1.2 && R.mode === 'ride' ? slow + 1 : 0; if (slow > 240) { R.rescue(r, best); b.hint = -1; stuck.push(Math.round(inp.s)); slow = 0; }
    a.n++; a.v += R.speed; a.lat = Math.max(a.lat, Math.abs(R.lat) / 9.8); a.lean = Math.max(a.lean, Math.abs(R.lean)); a.edge = Math.max(a.edge, Math.abs(R.edge)); a.slip += Math.abs(R.slip); a.air += !R.contact; a.scrub += R.scrub; a.sink += R.sink; if (inp.s > r.length - 12) break; }
  console.log(run, gear, 'T', T.toFixed(1), 'avg', (a.v / a.n * 3.6).toFixed(0), 'top', (R.topSpeed * 3.6).toFixed(0), 'km/h  maxlat', a.lat.toFixed(2), 'g lean', (a.lean * 57.3).toFixed(0), 'edge', (a.edge * 57.3).toFixed(0), 'avgslip', (a.slip / a.n * 57.3).toFixed(1), 'air%', (a.air / a.n * 100).toFixed(1), 'sink', (a.sink / a.n).toFixed(2), 'falls', R.falls, why.join('; '), stuck.length ? 'STUCK@' + stuck : '');
}
