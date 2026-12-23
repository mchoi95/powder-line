// The carving feel of v1.0-furano was approved by the player. These rides must stay the same.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { Rider } from '../src/sim/rider.js'; import { SCRIPTS, slope } from './carve-scripts.mjs';
const ref = JSON.parse(fs.readFileSync(new URL('./reference/v1-carving.json', import.meta.url)));
for (const gear of ['board', 'ski']) test(`${gear}: carving matches the approved version exactly`, () => {
  for (const s of SCRIPTS.filter((q) => q.name.startsWith(gear))) assert.deepEqual(s.ride(Rider, slope), ref[s.name], s.name);
});
