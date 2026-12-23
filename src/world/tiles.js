// Loads GSI (Geospatial Information Authority of Japan) elevation tiles live.
// Encoding: x = 65536 R + 256 G + B; h = 0.01x (x < 2^23) or 0.01(x - 2^24); 2^23 = no data.
export const GSI = 'https://cyberjapandata.gsi.go.jp/xyz';

export function decodeRGBA(px, out = new Float32Array(65536)) {
  for (let i = 0, j = 0; i < 65536; i++, j += 4) {
    const v = px[j] * 65536 + px[j + 1] * 256 + px[j + 2];
    out[i] = v === 8388608 || px[j + 3] === 0 ? NaN : v < 8388608 ? v * 0.01 : (v - 16777216) * 0.01;
  }
  return out;
}

async function browserFetchTile(url) {
  let lastErr;
  for (let k = 0; k < 4; k++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`${r.status} for elevation tile`);
      // colour management would corrupt the packed heights, so switch it off
      const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(bmp, 0, 0); bmp.close?.();
      return decodeRGBA(g.getImageData(0, 0, 256, 256).data);
    } catch (e) { lastErr = e; await new Promise((s) => setTimeout(s, 350 * 2 ** k)); }
  }
  throw lastErr;
}

function mosaic(nx, ny) { return { w: nx * 256, h: ny * 256, data: new Float32Array(nx * ny * 65536).fill(NaN) }; }
function blit(m, tile, tx, ty) {
  for (let y = 0; y < 256; y++) m.data.set(tile.subarray(y * 256, y * 256 + 256), (ty * 256 + y) * m.w + tx * 256);
}

export async function loadElevation(terrain, onProgress = () => {}, fetchTile = browserFetchTile) {
  const jobs = [];
  const { core, mid, far } = terrain;
  const layers = {};
  for (const [name, rows] of Object.entries(core.layers)) {
    layers[name] = mosaic(core.nx, core.ny);
    rows.forEach((row, ty) => [...row].forEach((c, tx) => c === '1' && jobs.push([name, core.z, core.x0 + tx, core.y0 + ty, layers[name], tx, ty])));
  }
  const f = 2 ** (core.z - core.fallback.z);
  const fx0 = Math.floor(core.x0 / f), fy0 = Math.floor(core.y0 / f);
  const fnx = Math.floor((core.x0 + core.nx - 1) / f) - fx0 + 1, fny = Math.floor((core.y0 + core.ny - 1) / f) - fy0 + 1;
  const fb = mosaic(fnx, fny);
  for (let y = 0; y < fny; y++) for (let x = 0; x < fnx; x++) jobs.push([core.fallback.layer, core.fallback.z, fx0 + x, fy0 + y, fb, x, y]);
  const rings = {};
  for (const [k, r] of Object.entries({ mid, far })) {
    rings[k] = mosaic(r.nx, r.ny);
    for (let y = 0; y < r.ny; y++) for (let x = 0; x < r.nx; x++) jobs.push([r.layer, r.z, r.x0 + x, r.y0 + y, rings[k], x, y]);
  }
  let done = 0, next = 0;
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (next < jobs.length) {
      const [l, z, x, y, m, tx, ty] = jobs[next++];
      blit(m, await fetchTile(`${GSI}/${l}/${z}/${x}/${y}.png`), tx, ty);
      onProgress(++done / jobs.length);
    }
  }));
  // merge the core: 5 m sources feathered over the 10 m base so survey seams disappear
  const w = core.nx * 256, h = core.ny * 256;
  const base = new Float32Array(w * h);
  const ox = core.x0 / f - fx0, oy = core.y0 / f - fy0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = ox * 256 + (x + 0.5) / f - 0.5, v = oy * 256 + (y + 0.5) / f - 0.5;
    base[y * w + x] = bilinear(fb, u, v);
  }
  let out = base;
  for (const name of Object.keys(core.layers).reverse()) out = feather(out, layers[name].data, w, h, 14);
  return { core: { w, h, data: out }, mid: fillVoid(rings.mid), far: fillVoid(rings.far) };
}

export function bilinear(m, u, v) {
  const x = Math.max(0, Math.min(m.w - 1.001, u)), y = Math.max(0, Math.min(m.h - 1.001, v));
  const i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * m.w + i, d = m.data;
  return (d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + m.w] * (1 - a) + d[k + m.w + 1] * a) * b;
}

function fillVoid(m) { let last = 200; for (let i = 0; i < m.data.length; i++) { if (Number.isNaN(m.data[i])) m.data[i] = last; else last = m.data[i]; } return m; }

function feather(base, top, w, h, r) {
  // two-pass chamfer distance to the nearest missing sample
  const d = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = Number.isNaN(top[i]) ? 0 : 1e6;
  const s2 = Math.SQRT2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; let v = d[i];
    if (x) v = Math.min(v, d[i - 1] + 1);
    if (y) { v = Math.min(v, d[i - w] + 1); if (x) v = Math.min(v, d[i - w - 1] + s2); if (x < w - 1) v = Math.min(v, d[i - w + 1] + s2); }
    d[i] = v;
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x; let v = d[i];
    if (x < w - 1) v = Math.min(v, d[i + 1] + 1);
    if (y < h - 1) { v = Math.min(v, d[i + w] + 1); if (x < w - 1) v = Math.min(v, d[i + w + 1] + s2); if (x) v = Math.min(v, d[i + w - 1] + s2); }
    d[i] = v;
  }
  const o = new Float32Array(w * h);
  for (let i = 0; i < o.length; i++) {
    let t = Math.min(1, Math.max(0, (d[i] - 1) / r)); t = t * t * (3 - 2 * t);
    o[i] = t > 0 ? base[i] + (top[i] - base[i]) * t : base[i];
  }
  return o;
}
