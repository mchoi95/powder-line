// The country around the resort, out to the horizon. One small square of mesh is drawn many times: fine squares close by,
// coarse ones far away, and nothing outside the view. The slopes come from a texture at full detail, so the light on far
// hills does not depend on how coarse the mesh is.
import * as THREE from 'three';
import { COMMON } from './glsl.js';
const G = 32, MAX = 700; // squares per side of a tile; most tiles in one view
function tileGeometry() {
  const p = [], ix = [], at = (i, j) => j * (G + 1) + i; for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) p.push(i, j, 0);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) ix.push(at(i, j), at(i, j + 1), at(i + 1, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1));
  // a hanging edge all round hides the cracks between fine and coarse tiles
  const edge = (f) => { const o = p.length / 3; for (let k = 0; k <= G; k++) p.push(...f(k), 1); for (let k = 0; k < G; k++) { const [a, b] = [f(k), f(k + 1)].map((q) => at(...q)); ix.push(a, o + k, b, b, o + k, o + k + 1); } };
  edge((k) => [k, 0]); edge((k) => [k, G]); edge((k) => [0, k]); edge((k) => [G, k]); const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); return g;
}
export class Country {
  // cutIn: half size of the detailed snow around the rider (0 = none); hole: [x0, z0, x1, z1] covered by a finer map
  constructor(T, k, uni, FAR_FS, cutIn, hole) {
    const r = (this.r = T.ring[k]), w = (this.w = r.m.w), h = (this.h = r.m.h), ws = (this.ws = 1 / r.s), H = new Float32Array(w * h), N = new Uint16Array(w * h * 2), half = THREE.DataUtils.toHalfFloat; this.uni = uni; this.cut = cutIn; this.hole = hole;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = (i - r.ox) * ws, z = (j - r.oz) * ws; H[j * w + i] = k === 'mid' && T.inBounds(x, z) ? T.coarse(x, z) : r.m.data[j * w + i]; }
    let nx = new Float32Array(w * h), nz = new Float32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = Math.max(0, i - 1), b = Math.min(w - 1, i + 1), c = Math.max(0, j - 1), d = Math.min(h - 1, j + 1); nx[j * w + i] = (H[j * w + a] - H[j * w + b]) / ((b - a) * ws); nz[j * w + i] = (H[c * w + i] - H[d * w + i]) / ((d - c) * ws); }
    // the slopes, with smaller copies so far hills do not shimmer
    const mips = []; for (let W = w, Q = h; ; ) { const o = W === w && Q === h ? N : new Uint16Array(W * Q * 2); for (let q = 0; q < W * Q; q++) { o[q * 2] = half(nx[q]); o[q * 2 + 1] = half(nz[q]); } mips.push({ data: o, width: W, height: Q }); if (W === 1 && Q === 1) break; const W2 = Math.max(1, W >> 1), Q2 = Math.max(1, Q >> 1), a = new Float32Array(W2 * Q2), b = new Float32Array(W2 * Q2); for (let j = 0; j < Q2; j++) for (let i = 0; i < W2; i++) { const u = Math.min(W - 1, i * 2 + 1), v = Math.min(Q - 1, j * 2 + 1), s = [j * 2 * W + i * 2, j * 2 * W + u, v * W + i * 2, v * W + u]; a[j * W2 + i] = (nx[s[0]] + nx[s[1]] + nx[s[2]] + nx[s[3]]) / 4; b[j * W2 + i] = (nz[s[0]] + nz[s[1]] + nz[s[2]] + nz[s[3]]) / 4; } nx = a; nz = b; W = W2; Q = Q2; }
    const tH = new THREE.DataTexture(H, w, h, THREE.RedFormat, THREE.FloatType), tN = new THREE.DataTexture(N, w, h, THREE.RGFormat, THREE.HalfFloatType); tN.mipmaps = mips; tN.minFilter = THREE.LinearMipmapLinearFilter; tN.magFilter = THREE.LinearFilter; tN.anisotropy = 4; tH.needsUpdate = tN.needsUpdate = true;
    // lowest and highest ground in every tile, for the view test
    let L = 0; while (G << L < Math.max(w, h)) L++; this.top = L; this.box = []; for (let l = 0; l <= L; l++) { const S = G << l, nw = Math.ceil((w - 1) / S), nh = Math.ceil((h - 1) / S), b = new Float32Array(nw * nh * 2); for (let v = 0; v < nh; v++) for (let u = 0; u < nw; u++) { let lo = 1e9, hi = -1e9; if (!l) { for (let j = v * S; j <= Math.min(h - 1, v * S + S); j++) for (let i = u * S; i <= Math.min(w - 1, u * S + S); i++) { const q = H[j * w + i]; if (q < lo) lo = q; if (q > hi) hi = q; } } else { const P = this.box[l - 1]; for (let j = v * 2; j < Math.min(P.nh, v * 2 + 2); j++) for (let i = u * 2; i < Math.min(P.nw, u * 2 + 2); i++) { lo = Math.min(lo, P.b[(j * P.nw + i) * 2]); hi = Math.max(hi, P.b[(j * P.nw + i) * 2 + 1]); } } b[(v * nw + u) * 2] = lo; b[(v * nw + u) * 2 + 1] = hi; } this.box.push({ nw, nh, b }); }
    const g = (this.g = tileGeometry()); this.a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); this.a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iT', this.a); g.instanceCount = 0;
    const HV = hole || [0, 0, 0, 0], mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...uni, uCut: { value: cutIn }, tH: { value: tH }, tSlope: { value: tN }, uRing: { value: new THREE.Vector4(r.ox, r.oz, ws, 0) }, uHole: { value: new THREE.Vector4(...HV) } },
      vertexShader: COMMON + /* glsl */ `uniform highp sampler2D tH; uniform vec4 uRing; uniform vec2 uCentre; uniform float uCut,uScale; in vec3 iT; out vec3 vP; void main(){ ivec2 S=textureSize(tH,0); vec2 c=min(iT.xy+position.xy*iT.z,vec2(S-1)); vP=vec3((c.x-uRing.x)*uRing.z,texelFetch(tH,ivec2(c),0).r-position.z*iT.z*uRing.z*.5,(c.y-uRing.y)*uRing.z);
        float d=max(abs(vP.x-uCentre.x),abs(vP.z-uCentre.y)); float k=uCut*uScale; if(uCut>0.) vP.y-=60.*(1.-smoothstep(k*.97,k*1.03,d)); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragmentShader: COMMON + FAR_FS + /* glsl */ `in vec3 vP; out vec4 o; uniform sampler2D tSlope; uniform vec4 uRing,uHole; uniform float uCut,uScale; uniform vec2 uCentre;
        void main(){ if(uCut>0.&&max(abs(vP.x-uCentre.x),abs(vP.z-uCentre.y))<uCut*uScale*.96) discard; if(uHole.z>uHole.x&&vP.x>uHole.x&&vP.x<uHole.z&&vP.z>uHole.y&&vP.z<uHole.w) discard;
          vec2 s=texture(tSlope,(vP.xz/uRing.z+uRing.xy+.5)/vec2(textureSize(tSlope,0))).rg;
          vec3 c=shadeFar(vP,normalize(vec3(s.x,1.,s.y)));
          o=vec4(aerial(c,vP),1.); }` });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.sp = new THREE.Sphere();
  }
  update(cam) {
    this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const { x, y, z } = cam.position, r = this.r, ws = this.ws, C = this.uni.uCentre.value, k = this.cut * this.uni.uScale.value * 0.9, H = this.hole, A = this.a.array; let n = 0;
    const go = (l, u, v) => {
      const B = this.box[l], S = G << l; if (u >= B.nw || v >= B.nh || n >= MAX) return; const q = (v * B.nw + u) * 2, lo = B.b[q], hi = B.b[q + 1], x0 = (u * S - r.ox) * ws, z0 = (v * S - r.oz) * ws, s = S * ws, x1 = x0 + s, z1 = z0 + s;
      if (k && x0 > C.x - k && x1 < C.x + k && z0 > C.y - k && z1 < C.y + k) return; if (H && x0 > H[0] && x1 < H[2] && z0 > H[1] && z1 < H[3]) return;
      this.sp.center.set((x0 + x1) / 2, (lo + hi) / 2 - 15, (z0 + z1) / 2); this.sp.radius = Math.hypot(s * 0.7072, (hi - lo) / 2 + 45); if (!this.fr.intersectsSphere(this.sp)) return;
      const d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(lo - y, 0, y - hi), Math.max(z0 - z, 0, z - z1)); if (l && d < s * 3.2) { go(l - 1, u * 2, v * 2); go(l - 1, u * 2 + 1, v * 2); go(l - 1, u * 2, v * 2 + 1); go(l - 1, u * 2 + 1, v * 2 + 1); return; }
      A[n * 3] = u * S; A[n * 3 + 1] = v * S; A[n * 3 + 2] = 1 << l; n++;
    };
    go(this.top, 0, 0); this.g.instanceCount = n; this.a.needsUpdate = true; return n;
  }
}
