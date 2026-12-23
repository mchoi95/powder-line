// Lasting tracks. Every metre you ride is remembered and redrawn whenever it comes near,
// so your line is still there on the next lap.
import * as THREE from 'three';
const N = 8, STRIDE = 10, MAX = 60000;
export class Tracks {
  constructor(renderer, q) {
    this.r = renderer; this.data = new Float32Array(MAX * STRIDE); this.count = 0; this.head = 0; this.pending = [];
    this.levels = [[q.trackSize, q.trackRes], [q.trackSize * 5, q.trackRes]].map(([size, res]) => ({ size, res, tile: size / N, map: new Map(), owner: new Array(N * N).fill(null),
      rt: new THREE.WebGLRenderTarget(res, res, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }) }));
    const base = new THREE.PlaneGeometry(2, 1), g = (this.g = new THREE.InstancedBufferGeometry()); g.index = base.index; g.setAttribute('position', base.attributes.position);
    this.cap = 4096; const buf = (this.buf = new THREE.InstancedInterleavedBuffer(new Float32Array(this.cap * STRIDE), STRIDE)); buf.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iP', new THREE.InterleavedBufferAttribute(buf, 4, 0)); g.setAttribute('iQ', new THREE.InterleavedBufferAttribute(buf, 4, 4)); g.setAttribute('iR', new THREE.InterleavedBufferAttribute(buf, 2, 8));
    this.uni = { uO: { value: new THREE.Vector4() }, tNoise: { value: null } };
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.uni, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: `precision highp float; in vec4 iP, iQ; in vec2 iR; uniform vec4 uO; out vec2 vU; out vec2 vW; flat out vec4 vQ; flat out vec2 vR; void main(){ vec2 a=iP.xy,b=iP.zw,d=b-a; float l=max(length(d),1e-4); d/=l; vec2 s=vec2(-d.y,d.x); float hw=iQ.x, m=max(hw*2.2,hw+.12); hw=max(hw,uO.w*.7); m=max(m,uO.w*2.); vec2 p=mix(a-d*.03,b+d*.03,position.y+.5)+s*position.x*m; vU=vec2(position.x*m/hw,position.y); vW=p; vQ=iQ; vR=iR; gl_Position=vec4((p-uO.xy)*uO.z*2.-1.,0.,1.); }`,
      fragmentShader: `precision highp float; in vec2 vU; in vec2 vW; flat in vec4 vQ; flat in vec2 vR; uniform sampler2D tNoise; out vec4 o; void main(){ float x=vU.x, a=abs(x); float n=texture(tNoise,vW*1.9).b-.5, n2=texture(tNoise,vW*.55).b-.5; float dep=vQ.y*(1.-smoothstep(mix(.82,.35,vR.y),mix(1.08,1.25,vR.y),a+n*.35*vR.y)); float side=x>0.?vQ.w:vQ.z; float pile=side*exp(-pow((a-1.35-n2*.5)/.38,2.))*(.75+1.1*n); o=vec4(max(dep,0.),max(pile,0.),vR.x*(1.-smoothstep(.9,2.,a)),1.); }` });
    this.scene = new THREE.Scene(); const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; this.scene.add(m); this.cam = new THREE.Camera(); this.v = new THREE.Vector4();
  }
  // a: start xz, b: end xz, half width, depth, pile left/right, churn, softness
  add(ax, az, bx, bz, hw, depth, pl, pr, churn, soft) {
    const i = this.head; this.head = (this.head + 1) % MAX; this.count = Math.min(MAX, this.count + 1); this.data.set([ax, az, bx, bz, hw, depth, pl, pr, churn, soft], i * STRIDE); this.pending.push(i);
    for (const L of this.levels) { const k = Math.floor(bx / L.tile) + ',' + Math.floor(bz / L.tile); let l = L.map.get(k); if (!l) L.map.set(k, (l = [])); l.push(i); }
  }
  draw(L, list, ox, oz) {
    for (let s = 0; s < list.length; s += this.cap) { const part = list.slice(s, s + this.cap); part.forEach((i, k) => this.buf.array.set(this.data.subarray(i * STRIDE, i * STRIDE + STRIDE), k * STRIDE)); this.buf.needsUpdate = true; this.g.instanceCount = part.length; this.uni.uO.value.set(ox, oz, 1 / L.size, L.size / L.res); this.r.render(this.scene, this.cam); }
  }
  update(cx, cz) {
    const r = this.r, old = r.getRenderTarget(), ac = r.autoClear, cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(); r.autoClear = false; r.setClearColor(0, 0);
    for (const L of this.levels) {
      const T = L.tile, i0 = Math.round(cx / T) - N / 2, j0 = Math.round(cz / T) - N / 2, px = L.res / N, mod = (v) => ((v % N) + N) % N, fresh = this.pending; let any = 0;
      for (let j = j0; j < j0 + N; j++) for (let i = i0; i < i0 + N; i++) {
        const mi = mod(i), mj = mod(j), slot = mj * N + mi, k = i + ',' + j, isNew = L.owner[slot] !== k; let list;
        if (isNew) { L.owner[slot] = k; list = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = L.map.get(i + a + ',' + (j + b)); if (q) list.push(...q); } }
        else { if (!fresh.length) continue; const x0 = i * T - 1.5, x1 = x0 + T + 3, z0 = j * T - 1.5, z1 = z0 + T + 3; list = fresh.filter((q) => { const x = this.data[q * STRIDE + 2], z = this.data[q * STRIDE + 3]; return x > x0 && x < x1 && z > z0 && z < z1; }); if (!list.length) continue; }
        L.rt.scissorTest = true; L.rt.scissor.set(mi * px, mj * px, px, px); L.rt.viewport.set(0, 0, L.res, L.res); r.setRenderTarget(L.rt); if (isNew) r.clear(true, false, false); if (list.length) this.draw(L, list, (i - mi) * T, (j - mj) * T); any++;
      }
    }
    this.pending.length = 0; r.setRenderTarget(old); r.autoClear = ac; r.setClearColor(cc, ca);
  }
}
