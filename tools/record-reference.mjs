// Records how a version of the game carves, so later versions can be compared with it.
// node tools/record-reference.mjs <source root> <out.json>
// The reference in test/reference/ was recorded from the tagged release v1.0-furano.
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { SCRIPTS, slope } from '../test/carve-scripts.mjs';
const [, , root, out] = process.argv;
const { Rider } = await import(pathToFileURL(path.resolve(root, 'src/sim/rider.js')));
const ref = {};
for (const s of SCRIPTS) ref[s.name] = s.ride(Rider, slope);
fs.writeFileSync(out, JSON.stringify(ref));
console.log(Object.keys(ref).length, 'rides recorded');
