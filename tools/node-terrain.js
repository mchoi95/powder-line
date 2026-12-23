// Loads the mountain in Node from the local tile cache (.cache/gsi), for tests and tuning.
import fs from 'node:fs'; import { PNG } from 'pngjs';
import { decodeRGBA, loadElevation, GSI } from '../src/world/tiles.js';
import { Terrain } from '../src/world/terrain.js';
import { MOUNTAINS } from '../src/data/mountains.js';
export async function loadNode() {
  const m = MOUNTAINS[0];
  const elev = await loadElevation(m.terrain, () => {}, async (u) => decodeRGBA(PNG.sync.read(fs.readFileSync(new URL('../.cache/gsi' + u.slice(GSI.length), import.meta.url))).data));
  return new Terrain(m, elev);
}
