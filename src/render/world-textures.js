// Packs the simulated mountain into GPU textures.
import * as THREE from 'three';
import { rng } from '../world/noise.js';
const { FloatType, HalfFloatType, UnsignedByteType, RedFormat, RGBAFormat, RGFormat, NearestFilter, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, ClampToEdgeWrapping, DataTexture, DataUtils } = THREE;
export function dataTex(d, w, h, fmt, type, filter = LinearFilter, wrap = ClampToEdgeWrapping, mips = false) {
  const t = new DataTexture(d, w, h, fmt, type); t.minFilter = mips ? LinearMipmapLinearFilter : filter; t.magFilter = filter; t.wrapS = t.wrapT = wrap; t.generateMipmaps = mips; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
export function buildWorldTextures(T, sunDir) {
  const { w, h, H, cell } = T, N = w * h, half = DataUtils.toHalfFloat;
  const nrm = new Uint16Array(N * 4), snow = new Uint8Array(N * 4);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const q = j * w + i, l = i ? q - 1 : q, r = i < w - 1 ? q + 1 : q, u = j ? q - w : q, d = j < h - 1 ? q + w : q;
    const a = (H[l] - H[r]) / (2 * cell), b = (H[u] - H[d]) / (2 * cell), k = 1 / Math.hypot(a, 1, b), o = q * 4;
    nrm[o] = half(a * k); nrm[o + 1] = half(b * k); nrm[o + 2] = half(T.lat[q]); nrm[o + 3] = half(T.along[q] / 8);
    snow[o] = T.groom[q]; snow[o + 1] = T.ice[q]; snow[o + 2] = T.pow[q]; snow[o + 3] = T.forest[q];
  }
  // height of the sun's shadow line above ground, swept along the light
  const tan = Math.tan(Math.asin(sunDir[1])), len = Math.hypot(sunDir[0], sunDir[2]), sx = sunDir[0] / len, sz = sunDir[2] / len;
  const sh = new Float32Array(N), major = Math.max(Math.abs(sx), Math.abs(sz)), stepX = sx / major, stepZ = sz / major, drop = (cell / major) * tan;
  const js = sz > 0 ? [h - 1, -1, -1] : [0, h, 1], is = sx > 0 ? [w - 1, -1, -1] : [0, w, 1];
  for (let j = js[0]; j !== js[1]; j += js[2]) for (let i = is[0]; i !== is[1]; i += is[2]) {
    const q = j * w + i, u = i + stepX, v = j + stepZ; let s = H[q];
    if (u >= 0 && v >= 0 && u < w - 1 && v < h - 1) { const a = u | 0, b = v | 0, f = u - a, g = v - b, k = b * w + a; const up = (sh[k] * (1 - f) + sh[k + 1] * f) * (1 - g) + (sh[k + w] * (1 - f) + sh[k + w + 1] * f) * g; s = Math.max(s, up - drop); }
    sh[q] = s;
  }
  const clear = new Uint8Array(N); for (let q = 0; q < N; q++) clear[q] = Math.min(255, ((sh[q] - H[q]) / 60) * 255);
  const mid = T.ring.mid, far = T.ring.far;
  return {
    height: dataTex(H, w, h, RedFormat, FloatType, NearestFilter),
    norm: dataTex(nrm, w, h, RGBAFormat, HalfFloatType),
    snow: dataTex(snow, w, h, RGBAFormat, UnsignedByteType),
    clear: dataTex(clear, w, h, RedFormat, UnsignedByteType), noise: noiseTex(),
    mid: dataTex(mid.m.data, mid.m.w, mid.m.h, RedFormat, FloatType, NearestFilter), midP: [mid.ox, mid.oz, mid.s], midN: [mid.m.w, mid.m.h],
    far: far.m, farP: far,
  };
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
