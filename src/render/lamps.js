// Floodlights for night skiing, along the trails that are really lit. Every lamp is added into one light map over
// the terrain (strength and direction), so snow, trees, rider, spray and falling flakes all pick up the same light
// at a fixed cost. The map is baked with each terrain section and wraps round like the terrain textures.
import * as THREE from 'three';
import { COMMON } from './glsl.js';
import { gap } from '../world/signs.js';
import { S } from '../world/terrain.js';
import { dataTex } from './world-textures.js';
const HEIGHT = 10.5, POWER = 250, REACH = 62, L = S / 2, BIN = 64; // metres, brightness, metres. PLACEHOLDER – VERIFY
export class Lamps {
  constructor(T, renderer) {
    this.list = []; this.T = T; this.r = renderer; this.bins = new Map(); if (!T.mountain.weather) return;
    for (const p of T.net.pieces) if (p.lit) for (let i = 6, k = 0; i < p.n - 4; i += 16, k++) {
      const q = k % 2 ? 1 : -1; let ok = false, x, z; for (const e of [2.6, 4.5, 7]) { const w = (q < 0 ? p.wl : p.wr)[i] + e; x = p.x[i] - p.tz[i] * w * q; z = p.z[i] + p.tx[i] * w * q; if (gap(T.net, x, z) > 1.5) { ok = true; break; } }
      if (!ok || this.near(x, z, 20).length) continue; const j = Math.min(p.n - 1, i + 5), y = T.height(x, z), a = [p.x[j] - x, T.height(p.x[j], p.z[j]) - y - HEIGHT, p.z[j] - z], l = Math.hypot(...a), o = { x, y, z, top: y + HEIGHT, aim: a.map((v) => v / l), yaw: Math.atan2(a[0], a[2]), id: this.list.length };
      this.list.push(o); const b = Math.floor(x / BIN) + ',' + Math.floor(z / BIN); if (!this.bins.has(b)) this.bins.set(b, []); this.bins.get(b).push(o);
    }
    if (!this.list.length) return; const W = (this.W = T.N / 2); this.data = new Float32Array(W * W * 4); this.tex = dataTex(new Uint16Array(W * W * 4), W, W, THREE.RGBAFormat, THREE.HalfFloatType, THREE.LinearFilter, THREE.RepeatWrapping); this.src = dataTex(new Uint16Array(L * L * 4), L, L, THREE.RGBAFormat, THREE.HalfFloatType); this.at2 = new THREE.Vector2(); this.todo = [];
    T.onLoad.push((b) => this.bake(b));
  }
  near(x, z, r) { const o = []; for (let i = Math.floor((x - r) / BIN); i <= Math.floor((x + r) / BIN); i++) for (let j = Math.floor((z - r) / BIN); j <= Math.floor((z + r) / BIN); j++) for (const l of this.bins.get(i + ',' + j) || []) if (Math.hypot(l.x - x, l.z - z) < r) o.push(l); return o; }
  bake(b) {
    const T = this.T, c = T.cell * 2, X = T.x0 + b.si * T.sec, Z = T.z0 + b.sj * T.sec, D = new Float32Array(L * L * 4), near = this.near(X + T.sec / 2, Z + T.sec / 2, T.sec * 0.71 + REACH);
    for (const l of near) {
      if (T.inCore(l.x, l.z)) { const y = T.gridHeight(l.x, l.z); if (Math.abs(y - l.y) > 0.01) { l.y = y; l.top = y + HEIGHT; this.moved = true; } }
      const i0 = Math.max(0, Math.floor((l.x - REACH - X) / c)), i1 = Math.min(L - 1, Math.ceil((l.x + REACH - X) / c)), j0 = Math.max(0, Math.floor((l.z - REACH - Z) / c)), j1 = Math.min(L - 1, Math.ceil((l.z + REACH - Z) / c));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = X + (i + 0.25) * c, z = Z + (j + 0.25) * c, dx = l.x - x, dy = l.top - b.H[(j * 2 + 10) * (S + 20) + i * 2 + 10], dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2); if (d > REACH || dy < 0.5) continue;
        const spot = Math.max(0, -(dx * l.aim[0] + dy * l.aim[1] + dz * l.aim[2]) / d) ** 1.4 + 0.12, e = (POWER * spot * (1 - (d / REACH) ** 2) ** 2) / (d2 + 30), o = (j * L + i) * 4; D[o] += e; D[o + 1] += (e * dx) / d; D[o + 2] += (e * dz) / d; D[o + 3] += (e * dy) / d;
      }
    }
    const h = THREE.DataUtils.toHalfFloat, U = this.src.image.data, oi = (b.si % T.ns) * L, oj = (b.sj % T.ns) * L; for (let o = 0; o < D.length; o += 4) { const l = Math.hypot(D[o + 1], D[o + 2], D[o + 3]) || 1; D[o + 1] /= l; D[o + 2] /= l; D[o + 3] = l === 1 && !D[o] ? 1 : D[o + 3] / l; for (let e = 0; e < 4; e++) U[o + e] = h(D[o + e]); }
    for (let j = 0; j < L; j++) this.data.set(D.subarray(j * L * 4, (j + 1) * L * 4), ((oj + j) * this.W + oi) * 4); this.r.copyTextureToTexture(this.src, this.tex, null, this.at2.set(oi, oj));
  }
  texture() { if (this.tex) return this.tex; const t = new THREE.DataTexture(new Uint16Array([0, 0, 0, THREE.DataUtils.toHalfFloat(1)]), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType); t.needsUpdate = true; return t; }
  // strength and direction of the light at a point, for the rider's shadow
  at(x, z, o) { if (!this.data || !this.T.inCore(x, z)) return 0; const c = this.T.cell * 2, M = this.W - 1, i = Math.round((x - this.T.x0) / c - 0.25) & M, j = Math.round((z - this.T.z0) / c - 0.25) & M, q = (j * this.W + i) * 4; o.set(this.data[q + 1], this.data[q + 3], this.data[q + 2]); return this.data[q]; }
  heads() { return Float32Array.from(this.list.flatMap((l) => [l.x + l.aim[0] * 0.5, l.top - 0.15, l.z + l.aim[2] * 0.5, (Math.abs(l.x) * 7.3) % 1])); }
  sync() { if (!this.moved || !this.mesh) return; this.moved = false; const a = this.mesh.geometry.attributes.iA; a.array.set(this.heads()); a.needsUpdate = true; this.posts?.(); }
  // glowing head, halo in the snowy air and the beam falling from it
  glow(E) {
    const n = this.list.length, base = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('iA', new THREE.InstancedBufferAttribute(this.heads(), 4)); g.instanceCount = n;
    const m = (this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: E.U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: COMMON + `in vec4 iA; out vec2 vU; out float vD,vS; void main(){ vec3 b=iA.xyz, to=uCam-b; float d=length(to); to/=d; vec4 c=viewMatrix*vec4(b+to*min(1.2,d*.3),1.); vU=position.xy*2.; vS=iA.w; vD=exp(-d*uWx.y*.62)*smoothstep(1.5,7.,d)*step(.5,uWx.z); c.xy+=(position.xy*vec2(20.,22.)+vec2(0.,-3.)); gl_Position=vD<.002?vec4(2.,2.,2.,1.):projectionMatrix*c; }`,
      fragmentShader: COMMON + `in vec2 vU; in float vD,vS; out vec4 o; void main(){ vec2 p=vU*vec2(10.,11.)+vec2(0.,-3.); float r=length(p), e=1.-smoothstep(.7,1.,length(vU)); float n=texture(tNoise,p*vec2(.045,.03)+vec2(vS,uTime*.045+vS)).b; float core=exp(-r*r*7.)*13.+exp(-r*2.6)*.9, halo=.22/(1.+r*r*.32), down=max(-p.y,0.), w=.35+down*.62; float beam=exp(-p.x*p.x/(w*w))*exp(-down*.20)*step(p.y,.0)*.10*smoothstep(0.,1.,down); float a=(core+halo*(.7+.6*n)+beam*(.35+1.3*n))*e*vD; o=vec4(uFlood*a*.62,1.); }` }))); m.frustumCulled = false; m.renderOrder = 19; return m;
  }
}
