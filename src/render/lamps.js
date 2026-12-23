// Floodlights for a night run. Every lamp is added into one light map over the terrain (strength and
// direction), so snow, trees, rider, spray and falling flakes all pick up the same light at a fixed cost.
import * as THREE from 'three';
import { COMMON } from './glsl.js';
const HEIGHT = 10.5, POWER = 250, REACH = 62; // metres, brightness, metres. PLACEHOLDER – VERIFY
export class Lamps {
  constructor(T, run) {
    this.list = []; if (!run) return; const R = T.routes[run.id];
    for (let i = 8, k = 0; i < R.n - 6; i += 15, k++) { const q = k % 2 ? 1 : -1; let w = R.halfWidth[i] + 2.6, x, z, ok = false; for (let e = 0; e < 5 && !ok; e++, w += 3) { x = R.x[i] - R.tz[i] * w * q; z = R.z[i] + R.tx[i] * w * q; ok = T.field(T.groom, x, z) < 0.1; } if (!ok) continue; const y = T.height(x, z), j = Math.min(R.n - 1, i + 5), a = [R.x[j] - x, T.height(R.x[j], R.z[j]) - y - HEIGHT, R.z[j] - z], l = Math.hypot(...a); this.list.push({ x, y, z, top: y + HEIGHT, aim: a.map((v) => v / l), yaw: Math.atan2(a[0], a[2]) }); }
    this.bake(T);
  }
  bake(T) {
    const w = (this.w = T.w >> 1), h = (this.h = T.h >> 1), c = T.cell * 2, D = (this.data = new Float32Array(w * h * 4)); this.T = T;
    for (const L of this.list) {
      const i0 = Math.max(0, Math.floor((L.x - REACH - T.x0) / c)), i1 = Math.min(w - 1, Math.ceil((L.x + REACH - T.x0) / c)), j0 = Math.max(0, Math.floor((L.z - REACH - T.z0) / c)), j1 = Math.min(h - 1, Math.ceil((L.z + REACH - T.z0) / c));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = T.x0 + (i + 0.25) * c, z = T.z0 + (j + 0.25) * c, dx = L.x - x, dy = L.top - T.H[Math.min(T.h - 1, j * 2) * T.w + Math.min(T.w - 1, i * 2)], dz = L.z - z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2); if (d > REACH || dy < 0.5) continue;
        const spot = Math.max(0, -(dx * L.aim[0] + dy * L.aim[1] + dz * L.aim[2]) / d) ** 1.4 + 0.12, e = (POWER * spot * (1 - (d / REACH) ** 2) ** 2) / (d2 + 30), o = (j * w + i) * 4; D[o] += e; D[o + 1] += (e * dx) / d; D[o + 2] += (e * dz) / d; D[o + 3] += (e * dy) / d;
      }
    }
    for (let o = 0; o < D.length; o += 4) { const l = Math.hypot(D[o + 1], D[o + 2], D[o + 3]) || 1; D[o + 1] /= l; D[o + 2] /= l; D[o + 3] = l === 1 && !D[o] ? 1 : D[o + 3] / l; }
  }
  texture() {
    const has = this.list.length, half = THREE.DataUtils.toHalfFloat, d = has ? Uint16Array.from(this.data, half) : new Uint16Array([0, 0, 0, half(1)]), t = new THREE.DataTexture(d, has ? this.w : 1, has ? this.h : 1, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  }
  // strength and direction of the light at a point, for the rider's shadow
  at(x, z, o) { if (!this.data) return 0; const c = this.T.cell * 2, i = Math.round((x - this.T.x0) / c - 0.25), j = Math.round((z - this.T.z0) / c - 0.25); if (i < 0 || j < 0 || i >= this.w || j >= this.h) return 0; const q = (j * this.w + i) * 4; o.set(this.data[q + 1], this.data[q + 3], this.data[q + 2]); return this.data[q]; }
  // glowing head, halo in the snowy air and the beam falling from it
  glow(E) {
    const n = this.list.length, base = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('iA', new THREE.InstancedBufferAttribute(Float32Array.from(this.list.flatMap((l) => [l.x + l.aim[0] * 0.5, l.top - 0.15, l.z + l.aim[2] * 0.5, (l.x * 7.3) % 1])), 4)); g.instanceCount = n;
    const m = (this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: E.U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: COMMON + `in vec4 iA; out vec2 vU; out float vD,vS; void main(){ vec3 b=iA.xyz, to=uCam-b; float d=length(to); to/=d; vec4 c=viewMatrix*vec4(b+to*min(1.2,d*.3),1.); vU=position.xy*2.; vS=iA.w; vD=exp(-d*uWx.y*.62)*smoothstep(1.5,7.,d)*step(.5,uWx.z); c.xy+=(position.xy*vec2(20.,22.)+vec2(0.,-3.)); gl_Position=projectionMatrix*c; }`,
      fragmentShader: COMMON + `in vec2 vU; in float vD,vS; out vec4 o; void main(){ vec2 p=vU*vec2(10.,11.)+vec2(0.,-3.); float r=length(p), e=1.-smoothstep(.7,1.,length(vU)); float n=texture(tNoise,p*vec2(.045,.03)+vec2(vS,uTime*.045+vS)).b; float core=exp(-r*r*7.)*13.+exp(-r*2.6)*.9, halo=.22/(1.+r*r*.32), down=max(-p.y,0.), w=.35+down*.62; float beam=exp(-p.x*p.x/(w*w))*exp(-down*.20)*step(p.y,.0)*.10*smoothstep(0.,1.,down); float a=(core+halo*(.7+.6*n)+beam*(.35+1.3*n))*e*vD; o=vec4(uFlood*a*.62,1.); }` }))); m.frustumCulled = false; m.renderOrder = 19; return m;
  }
}
