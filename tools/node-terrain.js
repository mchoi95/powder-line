// Loads the mountain in Node from the local tile cache (.cache/gsi), for tests and tuning.
import fs from 'node:fs'; import { PNG } from 'pngjs';
import { decodeRGBA, loadElevation, GSI } from '../src/world/tiles.js';
import { Terrain } from '../src/world/terrain.js';
import { MOUNTAINS } from '../src/data/mountains.js';
const at = (p) => new URL('../' + p, import.meta.url);
export async function loadNode(id = 'furano', window = 2048) {
  const m = MOUNTAINS.find((q) => q.id === id);
  const elev = await loadElevation(m.terrain, () => {}, async (u) => decodeRGBA(PNG.sync.read(fs.readFileSync(at('.cache/gsi' + u.slice(GSI.length)))).data));
  return new Terrain(m, elev, { window, trails: JSON.parse(fs.readFileSync(at(`src/data/trails/${id}.json`))), open: new Uint8Array(fs.readFileSync(at(`public/assets/${id}-open.bin`))) });
}
