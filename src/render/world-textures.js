// Packs the simulated mountain into GPU textures.
import * as THREE from 'three';
import { rng, clamp } from '../world/noise.js';
import { S, P } from '../world/terrain.js';
const { FloatType, HalfFloatType, UnsignedByteType, RedFormat, RGBAFormat, RGFormat, NearestFilter, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, ClampToEdgeWrapping, DataTexture, DataUtils } = THREE;
export function dataTex(d, w, h, fmt, type, filter = LinearFilter, wrap = ClampToEdgeWrapping, mips = false) {
  const t = new DataTexture(d, w, h, fmt, type); t.minFilter = mips ? LinearMipmapLinearFilter : filter; t.magFilter = filter; t.wrapS = t.wrapT = wrap; t.generateMipmaps = mips; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
// Fixed-size GPU textures that wrap round, filled one section at a time as you move over the mountain,
// plus a coarse picture of the whole mountain for everything further away.
export class WorldTextures {
  constructor(T, renderer, sunDir) {
    this.T = T; this.r = renderer; const N = T.N, O = T.over, half = (this.half = DataUtils.toHalfFloat), v2 = () => new THREE.Vector2(); this.at = v2();
    this.height = dataTex(T.H, N, N, RedFormat, FloatType, NearestFilter, RepeatWrapping); this.norm = dataTex(new Uint16Array(N * N * 4), N, N, RGBAFormat, HalfFloatType, LinearFilter, RepeatWrapping); this.snow = dataTex(new Uint8Array(N * N * 4), N, N, RGBAFormat, UnsignedByteType, LinearFilter, RepeatWrapping);
    this.own = dataTex(new Uint8Array(T.ns * T.ns * 4), T.ns, T.ns, RGBAFormat, UnsignedByteType, NearestFilter, RepeatWrapping); void half;
    this.sH = new Float32Array(S * S); this.sN = new Uint16Array(S * S * 4); this.sS = new Uint8Array(S * S * 4); this.srcH = dataTex(this.sH, S, S, RedFormat, FloatType); this.srcN = dataTex(this.sN, S, S, RGBAFormat, HalfFloatType); this.srcS = dataTex(this.sS, S, S, RGBAFormat, UnsignedByteType);
    // whole mountain: trails, forest, how far the ground is below the sun's shadow line, open ground
    const sh = shadowLine(O, sunDir), d = new Uint8Array(O.w * O.h * 4); for (let q = 0; q < O.w * O.h; q++) { d[q * 4] = Math.max(O.groom[q], O.clear[q] * 0.6); d[q * 4 + 1] = O.forest[q]; d[q * 4 + 2] = Math.min(255, ((sh[q] - O.H[q]) / 60) * 255); d[q * 4 + 3] = O.open[q] * 255; }
    this.over = dataTex(d, O.w, O.h, RGBAFormat, UnsignedByteType); this.overH = dataTex(O.H, O.w, O.h, RedFormat, FloatType, NearestFilter);
    this.noise = noiseTex(); const mid = T.ring.mid; this.mid = dataTex(mid.m.data, mid.m.w, mid.m.h, RedFormat, FloatType, NearestFilter); this.midP = [mid.ox, mid.oz, mid.s]; this.midN = [mid.m.w, mid.m.h];
    this.ready = new Uint8Array(T.ns * T.ns); this.fresh = new Set(); this.queue = []; T.onLoad.push((b) => this.queue.push(b)); T.onDrop.push((id, k) => { this.fresh.delete(k); if (this.ready[k]) { this.ready[k] = 0; this.own.image.data[k * 4 + 2] = 0; this.own.needsUpdate = true; } });
  }
  put(src, dst, si, sj) { this.at.set((si % this.T.ns) * S, (sj % this.T.ns) * S); this.r.copyTextureToTexture(src, dst, null, this.at); }
  // sends finished sections to the GPU. A section is shown once its neighbours are there too, so its edges are always sound.
  flush(shade) {
    const { T, queue: Q } = this, half = this.half, W = S + 2 * P; let any = Q.length; if (!any && !this.fresh.size) return;
    for (const b of Q) {
      if (!T.loaded(b.si, b.sj)) continue; const H = b.H, k2 = 1 / (2 * T.cell); for (let j = 0, o = 0; j < S; j++) for (let i = 0; i < S; i++, o++) { const q = (j + P) * W + i + P, a = (H[q - 1] - H[q + 1]) * k2, c = (H[q - W] - H[q + W]) * k2, k = 1 / Math.hypot(a, 1, c), e = o * 4; this.sH[o] = H[q]; this.sN[e] = half(a * k); this.sN[e + 1] = half(c * k); this.sN[e + 2] = half(b.lat[q]); this.sN[e + 3] = half(clamp(b.along[q], -5e4, 5e4) / 8); this.sS[e] = b.groom[q]; this.sS[e + 1] = b.ice[q]; this.sS[e + 2] = b.pow[q]; this.sS[e + 3] = b.forest[q]; }
      this.put(this.srcH, this.height, b.si, b.sj); this.put(this.srcN, this.norm, b.si, b.sj); this.put(this.srcS, this.snow, b.si, b.sj); this.fresh.add(b.slot);
    }
    Q.length = 0; for (const k of [...this.fresh]) { const id = T.owner[k], si = id % T.sw, sj = (id / T.sw) | 0; let ok = true; for (let a = -1; a <= 1 && ok; a++) for (let c = -1; c <= 1; c++) if (si + a >= 0 && sj + c >= 0 && si + a < T.sw && sj + c < T.sh && !T.loaded(si + a, sj + c)) { ok = false; break; } if (!ok) continue; shade(si, sj); this.fresh.delete(k); this.ready[k] = 1; this.own.image.data.set([si, sj, 255, 255], k * 4); any++; }
    // a section on the rim whose neighbour was replaced must step back to the coarse view
    for (let k = 0; k < this.ready.length; k++) if (this.ready[k]) { const id = T.owner[k], si = id % T.sw, sj = (id / T.sw) | 0; for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) if (this.ready[k] && si + a >= 0 && sj + c >= 0 && si + a < T.sw && sj + c < T.sh && !T.loaded(si + a, sj + c)) { this.ready[k] = 0; this.own.image.data[k * 4 + 2] = 0; this.fresh.add(k); any++; } }
    if (any) this.own.needsUpdate = true;
  }
}
// height of the sun's shadow line, swept along the light
function shadowLine({ w, h, H, c }, sunDir) {
  const tan = Math.tan(Math.asin(sunDir[1])), len = Math.hypot(sunDir[0], sunDir[2]), sx = sunDir[0] / len, sz = sunDir[2] / len, sh = new Float32Array(w * h), major = Math.max(Math.abs(sx), Math.abs(sz)), stepX = sx / major, stepZ = sz / major, drop = (c / major) * tan;
  const js = sz > 0 ? [h - 1, -1, -1] : [0, h, 1], is = sx > 0 ? [w - 1, -1, -1] : [0, w, 1];
  for (let j = js[0]; j !== js[1]; j += js[2]) for (let i = is[0]; i !== is[1]; i += is[2]) {
    const q = j * w + i, u = i + stepX, v = j + stepZ; let s = H[q];
    if (u >= 0 && v >= 0 && u < w - 1 && v < h - 1) { const a = u | 0, b = v | 0, f = u - a, g = v - b, k = b * w + a; s = Math.max(s, (sh[k] * (1 - f) + sh[k + 1] * f) * (1 - g) + (sh[k + w] * (1 - f) + sh[k + w + 1] * f) * g - drop); }
    sh[q] = s;
  }
  return sh;
}
// tiling snow micro-relief: RG normal, B height, A white noise
function noiseTex(S = 512) {
  const r = rng(7), h = new Float32Array(S * S);
  let amp = 1;
  for (const c of [8, 16, 32, 64, 128, 256]) {
    const g = Float32Array.from({ length: c * c }, () => r() * 2 - 1), k = c / S;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x * k, v = y * k, i = u | 0, j = v | 0; let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const i1 = (i + 1) % c, j1 = (j + 1) % c; h[y * S + x] += amp * ((g[j * c + i] * (1 - a) + g[j * c + i1] * a) * (1 - b) + (g[j1 * c + i] * (1 - a) + g[j1 * c + i1] * a) * b); }
    amp *= 0.52;
  }
  const o = new Uint8Array(S * S * 4), W = (v) => (v + S) % S;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const q = (y * S + x) * 4, dx = (h[y * S + W(x + 1)] - h[y * S + W(x - 1)]) * 2.2, dy = (h[W(y + 1) * S + x] - h[W(y - 1) * S + x]) * 2.2;
    o[q] = Math.max(0, Math.min(255, 128 - dx * 127)); o[q + 1] = Math.max(0, Math.min(255, 128 - dy * 127)); o[q + 2] = Math.max(0, Math.min(255, 128 + h[y * S + x] * 60)); o[q + 3] = r() * 255;
  }
  const t = dataTex(o, S, S, RGBAFormat, UnsignedByteType, LinearFilter, RepeatWrapping, true); t.anisotropy = 8; return t;
}
