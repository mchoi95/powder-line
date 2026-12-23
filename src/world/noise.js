// Small deterministic noise helpers shared by terrain, forest and physics.
export function hash2(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function vnoise(x, y, s = 0) {
  const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j;
  a = a * a * a * (a * (a * 6 - 15) + 10); b = b * b * b * (b * (b * 6 - 15) + 10);
  const p = hash2(i, j, s), q = hash2(i + 1, j, s), r = hash2(i, j + 1, s), t = hash2(i + 1, j + 1, s);
  return (p + (q - p) * a + (r - p) * b + (p - q - r + t) * a * b) * 2 - 1;
}
export function fbm(x, y, oct = 4, s = 0) {
  let v = 0, a = 0.5;
  for (let i = 0; i < oct; i++) { v += a * vnoise(x, y, s + i * 17); const t = x * 1.6 - y * 1.2; y = x * 1.2 + y * 1.6; x = t; a *= 0.5; }
  return v;
}
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
