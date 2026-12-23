// Test rider that hits every kicker and tries tricks. node tools/hits.mjs [mountain] [run] [gear] [vmax]
import { loadNode } from './node-terrain.js'; import { Rider } from '../src/sim/rider.js'; import { Bot } from '../src/sim/bot.js'; import { Forest } from '../src/world/forest.js';
const [, , mm = 'furano', rr = 'all', gg = 'all', vm] = process.argv, t = await loadNode(mm), forest = new Forest(t);
// [spin, seconds held, flip, grab from, grab to]
const LIST = [[0, 0, 0, 0.2, 0.7], [-1, 0.45, 0], [1, 0.8, 0], [0, 0, -1], [-1, 0.75, 0, 0.3, 0.8], [0, 0, 1], [1, 1.05, 0]];
for (const run of rr !== 'all' ? [rr] : t.mountain.runs.map((r) => r.id)) for (const gear of gg !== 'all' ? [gg] : ['ski', 'board']) {
  const pw = !t.mountain.runs.find((r) => r.id === run).groom, r = t.routes[run], R = new Rider(t, forest, gear), b = new Bot(t, run, { vmax: vm ? +vm : pw ? 12.5 : 17, sway: pw ? 3 : 7, wave: 66, tricks: LIST }); R.reset(r.x[2], r.z[2], Math.atan2(r.tx[2], -r.tz[2])); const log = []; let T = 0, score = 0, top = 0, slow = 0, best = 0, inp;
  while (T < 480) { inp = b.drive(R, forest); for (let k = 0; k < 2; k++) R.step(1 / 120, inp); T += 1 / 60; top = Math.max(top, R.contact ? 0 : R.airTime); for (const e of R.events.splice(0)) { if (e.type === 'land' && R.lastAir > 0.3) log.push(`@${inp.s.toFixed(0)} air ${R.lastAir.toFixed(2)}s v${R.speed.toFixed(0)}`); if (e.type === 'trick') { log.push(`= ${e.trick.name} ${e.trick.points} ${e.trick.quality}`); score += e.trick.points; } if (e.type === 'fall') log.push(`@${inp.s.toFixed(0)} FELL ${R.fallWhy}`); if (e.type === 'nofloat') log.push('(too little air to flip)'); } slow = R.speed < 1.2 && R.mode === 'ride' ? slow + 1 : 0; best = Math.max(best, inp.s); if (slow > 240) { R.rescue(r, best + 4); b.hint = -1; slow = 0; log.push('rescued'); } if (inp.s > r.length - 14) break; }
  console.log(`${run} ${gear}: ${T.toFixed(0)}s score ${score} falls ${R.falls} longest air ${top.toFixed(2)}s\n   ` + log.join('\n   '));
}
