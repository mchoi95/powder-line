import test from 'node:test'; import assert from 'node:assert/strict';
import { Weather } from '../src/world/weather.js'; import { rng } from '../src/world/noise.js';
const day = (kind, seed, sec = 420) => { const w = new Weather(rng(seed)); w.start(kind); const o = { spans: [], fog: [], w }; let on = 0; for (let t = 0; t < sec; t += 1 / 30) { w.update(1 / 30); o.fog.push(w.fog); if (w.open > 0.6) on += 1 / 30; else if (on) { o.spans.push([t - on, on]); on = 0; } } if (on) o.spans.push([sec - on, on]); return o; };
test('a clear day has no cloud, fog or snow', () => { const o = day('clear', 1); assert.ok(!o.w.storm && !o.w.snow && o.fog.every((f) => f === 0) && !o.spans.length); });
test('a storm opens at different moments, usually for a while, sometimes briefly', () => {
  const all = Array.from({ length: 60 }, (_, i) => day('storm', i + 1).spans); assert.ok(all.every((s) => s.length >= 1), 'opens at least once in seven minutes'); const at = all.map((s) => s[0][0]); assert.ok(Math.max(...at) - Math.min(...at) > 50, 'start varies'); const len = all.flat().map((s) => s[1]); assert.ok(len.some((l) => l < 7) && len.filter((l) => l > 14).length > 60, 'brief and long both happen');
});
test('at night the cloud stays shut', () => { for (let i = 1; i < 12; i++) { const n = day('night', i, 300); assert.ok(!n.spans.length && n.w.night === 1 && n.fog.every((f) => f > 0)); } });
test('cloud never jumps: it opens and closes over seconds', () => { const w = new Weather(rng(4)); w.start('storm'); let p = 0; for (let t = 0; t < 400; t += 1 / 30) { w.update(1 / 30); assert.ok(Math.abs(w.open - p) < 0.02); p = w.open; } });
