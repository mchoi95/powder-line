import test from 'node:test'; import assert from 'node:assert/strict';
import { Weather } from '../src/world/weather.js'; import { MOUNTAINS } from '../src/data/mountains.js'; import { rng } from '../src/world/noise.js';
const [furano, niseko] = ['furano', 'niseko'].map((i) => MOUNTAINS.find((m) => m.id === i)), run = (id) => niseko.runs.find((r) => r.id === id);
const ride = (r, seed, sec = 170) => { const w = new Weather(rng(seed)); w.start(r); const o = { spans: [], fog: [], w }; let on = 0; for (let t = 0; t < sec; t += 1 / 30) { w.update(1 / 30, t / sec); o.fog.push(w.fog); if (w.open > 0.6) on += 1 / 30; else if (on) { o.spans.push([t - on, on]); on = 0; } } if (on) o.spans.push([sec - on, on]); return o; };
test('Furano stays clear', () => { for (const r of furano.runs) { const o = ride(r, 1); assert.ok(!o.w.storm && o.fog.every((f) => f === 0) && !o.spans.length); } });
test('the cloud opens on every groomer ride, at different moments, sometimes briefly', () => {
  const all = Array.from({ length: 60 }, (_, i) => ride(run('cruise'), i + 1).spans); assert.ok(all.every((s) => s.length >= 1)); const at = all.map((s) => s[0][0]), long = all.map((s) => Math.max(...s.map((q) => q[1])));
  assert.ok(Math.max(...at) - Math.min(...at) > 50, 'start varies'); assert.ok(all.flat().some((s) => s[1] < 7) && long.filter((l) => l > 14).length > 30, 'brief and long both happen');
});
test('the birch run gets one glimpse, the night run none', () => { for (let i = 1; i < 30; i++) { assert.equal(ride(run('birch'), i, 130).spans.length, 1); const n = ride(run('night'), i, 100); assert.ok(!n.spans.length && n.w.night === 1 && n.fog.every((f) => f > 0)); } });
test('cloud never jumps: it opens and closes over seconds', () => { const w = new Weather(rng(4)); w.start(run('cruise')); let p = 0; for (let t = 0; t < 170; t += 1 / 30) { w.update(1 / 30, t / 170); assert.ok(Math.abs(w.open - p) < 0.02); p = w.open; } });
