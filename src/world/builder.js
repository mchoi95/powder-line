// Background thread: the same terrain code, used only to build sections ahead of the rider.
import { Terrain } from './terrain.js'; import { MOUNTAINS } from '../data/mountains.js';
let T = null;
self.onmessage = ({ data }) => {
  if (data.q) { const b = T.build(...data.q); self.postMessage({ b }, [...new Set(Object.values(b).filter((v) => v?.buffer).map((v) => v.buffer))]); return; }
  T = new Terrain(MOUNTAINS.find((m) => m.id === data.id), data.elev, { trails: data.trails, open: data.open, window: 128 }); self.postMessage({ ready: 1 });
};
