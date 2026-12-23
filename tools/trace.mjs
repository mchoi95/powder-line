// node tools/trace.mjs run gear n  — prints the moments before the nth fall
import { loadNode } from './node-terrain.js'; import { Rider } from '../src/sim/rider.js'; import { Bot } from '../src/sim/bot.js'; import { Forest } from '../src/world/forest.js';
const [, , run, gear, nth] = process.argv, t = await loadNode(), forest = new Forest(t), r = t.routes[run], R = new Rider(t, forest, gear), b = new Bot(t, run, { vmax: run === 'powder' ? 11 : 17, sway: run === 'powder' ? 3 : 9, wave: run === 'powder' ? 45 : 70 });
R.reset(r.x[2], r.z[2], Math.atan2(r.tx[2], -r.tz[2])); const log = []; let c = 0; const d = (x) => (x * 57.3).toFixed(0).padStart(4);
for (let k = 0; k < 60000; k++) { const i = b.drive(R, forest); R.step(1 / 120, i); R.step(1 / 120, i);
  log.push(`s${i.s.toFixed(0)} d${i.d.toFixed(0)} v${R.speed.toFixed(1)} st${i.steer.toFixed(2)}/${R.steer.toFixed(2)} br${R.brake.toFixed(1)} lean${d(R.lean)} edge${d(R.edge)} slip${d(R.slip)} lat${(R.lat / 9.8).toFixed(2)} load${R.load.toFixed(2)} ice${R.surf.ice.toFixed(1)} pw${R.surf.powder.toFixed(2)} ov${R.overload.toFixed(2)} imb${d(R.imbalance)} yr${R.yawRate.toFixed(1)} risk${R.catchRisk.toFixed(2)}`);
  if (R.events.some((e) => e.type === 'fall') && ++c == (nth || 1)) { console.log(log.slice(-66).filter((_, i) => i % 5 === 0).join('\n'), '\n', R.fallWhy); break; } R.events.length = 0; }
