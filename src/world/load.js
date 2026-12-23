// Fetches everything a mountain is made of: survey heights (live, from GSI), trails and lifts, and the clearings seen from the air.
import { loadElevation } from './tiles.js'; import { Terrain } from './terrain.js'; import { Forest } from './forest.js';
import Builder from './builder.js?worker&inline';
// sections are built on another thread while you ride; if that is not possible they are built on this one
function helper(T, m, elev, trails, open) {
  try {
    const w = new Builder(), W = (T.worker = { busy: new Set(), done: [], ready: false, failed: false, post: (q) => w.postMessage({ q }) }); w.onmessage = ({ data }) => { if (data.ready) W.ready = true; else W.done.push(data.b); }; w.onerror = () => { W.failed = true; w.terminate(); }; w.postMessage({ id: m.id, elev, trails, open });
  } catch { T.worker = null; }
}
export async function loadMountain(m, q, base = '/', progress = () => {}) {
  const net = (e) => { throw Object.assign(e, { net: 1 }); };
  const [elev, trails, open] = await Promise.all([loadElevation(m.terrain, progress).catch(net), import(`../data/trails/${m.id}.json`).then((o) => o.default), window.OPEN_GROUND?.[m.id] ?? fetch(`${base}assets/${m.id}-open.bin`).then((r) => { if (!r.ok) throw new Error('open ground ' + r.status); return r.arrayBuffer(); }).then((b) => new Uint8Array(b)).catch(net)]);
  const T = new Terrain(m, elev, { trails, open, window: q.window }), F = new Forest(T, q.density); helper(T, m, elev, trails, open); return { T, F };
}
