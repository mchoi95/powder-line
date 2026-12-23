// Everything the snow does in reply: spray off the edges, powder plumes, tracks, drifting flakes.
import * as THREE from 'three';
import { COMMON, SHADOW } from './glsl.js';
import { clamp, lerp, smooth } from '../world/noise.js';
const v = (x) => ({ value: x }), V = () => new THREE.Vector3();
export class Fx {
  constructor(E) {
    this.E = E; const N = (this.N = E.q.spray), U = E.U; this.p = new Float32Array(N * 3); this.vel = new Float32Array(N * 3); this.life = new Float32Array(N); this.max = new Float32Array(N).fill(1); this.kind = new Uint8Array(N); this.size = new Float32Array(N); this.seed = new Float32Array(N).map(() => Math.random()); this.head = 0; this.acc = {}; this.prev = []; this.stampD = 0; this.shed = 0;
    const base = new THREE.PlaneGeometry(1, 1), g = (this.g = new THREE.InstancedBufferGeometry()); g.index = base.index; g.setAttribute('position', base.attributes.position); this.a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); [this.a, this.b].forEach((x) => x.setUsage(THREE.DynamicDrawUsage)); g.setAttribute('iA', this.a); g.setAttribute('iB', this.b); g.instanceCount = 0;
    this.u = { ...U, tDepth: v(null), uP: v(new THREE.Vector2()), uHalf: v(new THREE.Vector2()) };
    const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      vertexShader: COMMON + SHADOW.replace('float th=hash12(gl_FragCoord.xy)*6.283;', 'float th=1.;') + `in vec4 iA,iB; out vec2 vU; out vec4 vC; out float vD,vS; void main(){ // iB: size, alpha, stretch, seed
        vec4 c=viewMatrix*vec4(iA.xyz,1.); float a=iB.w*6.283, k=cos(a), s=sin(a); vec2 q=mat2(k,s,-s,k)*position.xy; c.xy+=q*iB.x*2.; vU=position.xy*2.; vD=-c.z; vS=iB.w; vec3 SC,SD; key(iA.xyz,1.,SC,SD); float vis=sunVis(iA.xyz,vec3(0.,1.,0.),.6); vec3 V=normalize(iA.xyz-uCam); float m=max(dot(V,SD),0.);
        vec3 col=(uSkyAmb*1.25+uGroundAmb*.7)*(1.-.55*uWx.z)+SC*vis*(.47+.60*pow(m,3.)+1.6*pow(m,14.)); vC=vec4(aerial(col*.95,iA.xyz),iB.y); gl_Position=projectionMatrix*c; if(iB.y<=0.) gl_Position=vec4(2.); }`,
      fragmentShader: COMMON + `in vec2 vU; in vec4 vC; in float vD,vS; uniform sampler2D tDepth; uniform vec2 uP,uHalf; out vec4 o; void main(){ float r=dot(vU,vU); if(r>1.) discard; float z=texture(tDepth,gl_FragCoord.xy/uHalf).r; float lz=uP.x/(uP.y-z*1.); lz=uP.x*uP.y/(uP.y-z*(uP.y-uP.x)); float n=texture(tNoise,vU*.16+vS*7.).b; float d=pow(1.-r,1.5)*smoothstep(.22,.66,n+.30*(1.-r)); float a=vC.a*d*sat((lz-vD)*3.5+.15)*smoothstep(.35,1.,vD)*(.14+.86*smoothstep(1.2,3.9,vD)); o=vec4(vC.rgb*a,a); }` });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; E.sprayScene.add(m);
    // bright crystals live in the main pass so they stay needle sharp
    const cg = (this.cg = new THREE.InstancedBufferGeometry()); cg.index = base.index; cg.setAttribute('position', base.attributes.position); this.C = Math.floor(N * 0.6); this.ca = new THREE.InstancedBufferAttribute(new Float32Array(this.C * 4), 4); this.ca.setUsage(THREE.DynamicDrawUsage); cg.setAttribute('iA', this.ca); cg.instanceCount = 0; this.cp = new Float32Array(this.C * 8); this.ch = 0;
    const cm = new THREE.Mesh(cg, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: COMMON + SHADOW.replace('float th=hash12(gl_FragCoord.xy)*6.283;', 'float th=1.;') + `uniform float uPix; in vec4 iA; out vec2 vU; out vec4 vC; void main(){ vec4 c=viewMatrix*vec4(iA.xyz,1.); float s=abs(iA.w), px=-c.z*uPix; float w=max(s,px*.8); c.xy+=position.xy*w*2.; vU=position.xy*2.; float vis=sunVis(iA.xyz,vec3(0.,1.,0.),.6); vec3 SC,SD; key(iA.xyz,1.,SC,SD); float tw=pow(.5+.5*sin(uTime*31.*fract(iA.w*9e3+.3)+iA.w*8e4),6.); vC=vec4(uSkyAmb*1.2+SC*vis*(.55+2.6*tw),min(1.,s/w*s/w*1.6)); gl_Position=projectionMatrix*c; vC.a*=smoothstep(.8,2.4,-c.z); if(iA.w<=0.) gl_Position=vec4(2.); }`, fragmentShader: `precision highp float; in vec2 vU; in vec4 vC; out vec4 o; void main(){ float a=smoothstep(1.,.35,length(vU))*vC.a; o=vec4(vC.rgb*a,a); }` })); cm.frustumCulled = false; cm.renderOrder = 20; E.scene.add(cm);
    this.flakes();
  }
  flakes() { // loose crystals drifting in still, cold air
    const n = this.E.q.spray > 3000 ? 1500 : 500, base = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('iA', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, Math.random), 4)); g.instanceCount = n;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.E.U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: COMMON + SHADOW.replace('float th=hash12(gl_FragCoord.xy)*6.283;', 'float th=1.;') + `uniform float uPix; in vec4 iA; out vec2 vU; out vec3 vC; void main(){ vec3 B=vec3(26.,15.,26.); vec3 w=iA.xyz*B+vec3(.35,-.42-.3*iA.w,.2)*uTime+vec3(sin(uTime*.6+iA.w*40.),0.,cos(uTime*.5+iA.w*70.))*.35; vec3 q=mod(w-uCam,B)-B*.5; vec3 p=uCam+q; vec4 c=viewMatrix*vec4(p,1.); float s=.0035+.0045*iA.w, z=max(-c.z,.1), W=max(s,z*uPix*.75); c.xy+=position.xy*2.*W; vU=position.xy*2.; float vis=sunVis(p,vec3(0.,1.,0.),3.), m=max(dot(normalize(q),uSun),0.); float tw=pow(.5+.5*sin(uTime*(2.+5.*iA.w)+iA.x*90.),10.); float f=smoothstep(.5,1.6,z)*(1.-smoothstep(8.,12.5,length(q))); vC=(uSkyAmb*.35+uSunCol*vis*(.10+.5*pow(m,4.)+2.6*tw))*f*(1.-uWx.x)*min(1.,s*s/(W*W)*1.4); gl_Position=projectionMatrix*c; }`, fragmentShader: `precision highp float; in vec2 vU; in vec3 vC; out vec4 o; void main(){ o=vec4(vC*smoothstep(1.,.2,length(vU)),1.); }` })); m.frustumCulled = false; m.renderOrder = 21; this.E.scene.add(m);
  }
  puff(x, y, z, vx, vy, vz, size, life, kind) { const i = this.head; this.head = (i + 1) % this.N; this.p.set([x, y, z], i * 3); this.vel.set([vx, vy, vz], i * 3); this.life[i] = life; this.max[i] = life; this.size[i] = size; this.kind[i] = kind; }
  bit(x, y, z, vx, vy, vz, size, life) { const i = this.ch; this.ch = (i + 1) % this.C; this.cp.set([x, y, z, vx, vy, vz, size, life], i * 8); }
  rate(k, r, dt) { this.acc[k] = (this.acc[k] || 0) + r * dt * (this.N / 5200); const n = this.acc[k] | 0; this.acc[k] -= n; return Math.min(n, 90); }

  ride(R, view, dt, T) {
    const c = view.pose.contacts, n = view.pose.n, rnd = Math.random, S = R.surf, sp = R.speed, pw = smooth(0.08, 0.26, S.powder || 0);
    if (R.mode === 'fall') { const k = this.rate('fall', clamp(sp * 7, 0, 85), dt); for (let i = 0; i < k; i++) { const a = rnd() * 6.28, q = 0.3 + rnd() * 0.8; this.puff(R.x + Math.cos(a) * 0.5, R.ground + 0.1, R.z + Math.sin(a) * 0.5, R.vx * (0.1 + 0.4 * rnd()) + Math.cos(a) * q * 2, 0.6 + rnd() * 1.8, R.vz * (0.1 + 0.4 * rnd()) + Math.sin(a) * q * 2, 0.16 + rnd() * 0.35, 0.8 + rnd() * 1.1, 1); if (rnd() < 0.7) this.bit(R.x, R.ground + 0.2, R.z, R.vx * 0.7 + (rnd() - 0.5) * 5, 1 + rnd() * 4, R.vz * 0.7 + (rnd() - 0.5) * 5, 0.006 + rnd() * 0.02, 1.2); }
      if (this.last) { this.dist = (this.dist || 0) + sp * dt; if (this.dist > 0.25) { this.dist = 0; this.E.tracks.add(this.last[0], this.last[1], R.x, R.z, 0.34, 0.03 + S.powder * 0.4, 0.04, 0.04, 1, 0.9); this.last = [R.x, R.z]; } } else this.last = [R.x, R.z]; this.prev.length = 0; return; }
    this.last = null;
    if (!R.contact || !c.length) { this.prev.length = 0; return; }
    const slipDir = Math.sign(R.vl) || 1, side = -Math.sign(R.edge) || 1, r = view.pose.r, f = view.pose.f, hard = 1 - pw, out = Math.abs(R.slip) > 0.1 ? slipDir : side;
    for (const [i, k] of c.entries()) {
      const wt = c.length > 1 ? (k.inside ? 0.28 : 0.72) : 1;
      // skidding throws a fan sideways, a clean carve only a fine rooster tail behind the foot
      const skid = clamp(R.scrub * 0.016, 0, 3.2) * (c.length > 1 ? 1 + 0.9 * R.brake * (1 - R.wedge) : 1),  carve = R.carve * Math.abs(R.lat) * sp * 0.0042, loose = lerp(1, 0.2, S.ice);
      let m = this.rate('m' + i, (skid * 1500 + carve * 620) * wt * hard * loose + pw * clamp(sp - 1.5, 0, 14) * (0.7 + 1.9 * Math.abs(R.lat) / 8 + 1.4 * Math.abs(Math.sin(R.slip))) * 58 * wt, dt);
      while (m--) {
        const t = pw > 0.5 ? lerp(-0.2, 0.75, rnd()) : Math.abs(R.slip) > 0.12 ? lerp(-0.85, 0.75, rnd()) : lerp(-0.85, 0.05, rnd() ** 1.6), e = pw > 0.4 && rnd() < 0.36 ? -out : out, h = Math.abs(R.vl), j = rnd();
        const px = k.c.x + k.f.x * k.len * t + r.x * e * k.w, py = k.c.y + k.f.y * k.len * t + 0.03, pz = k.c.z + k.f.z * k.len * t + r.z * e * k.w;
        const lat = (h * (0.35 + 0.75 * j) + sp * (0.05 + 0.13 * pw) * (0.3 + j) + 0.3) * e, up = (h * 0.34 + sp * (0.035 + 0.12 * pw) + 0.35) * (0.3 + rnd()), keep = lerp(0.42, 0.62, pw) * (0.7 + 0.5 * rnd());
        const vx = R.vx * keep + r.x * lat + (rnd() - 0.5) * 0.7, vy = R.vy * keep + r.y * lat + up * n.y, vz = R.vz * keep + r.z * lat + (rnd() - 0.5) * 0.7;
        this.puff(px, py, pz, vx, vy, vz, lerp(0.055, 0.15, pw) * (0.6 + rnd()) * (1 + skid * 0.35), lerp(0.5, 1.05, pw) * (0.6 + rnd() * 0.8), pw > 0.5 ? 1 : 0);
        if (rnd() < 0.75) this.bit(px, py, pz, vx * 1.05 + (rnd() - 0.5), vy * 1.25 + rnd() * 0.5, vz * 1.05 + (rnd() - 0.5), 0.0028 + rnd() * rnd() * 0.010, 0.5 + rnd() * 0.5);
      }
    }
    if (pw > 0.3 && sp > 5) { let m = this.rate('trail', sp * 7 * pw, dt); while (m--) this.puff(R.x - f.x * 0.8 + (rnd() - 0.5) * 0.5, R.ground + 0.05, R.z - f.z * 0.8 + (rnd() - 0.5) * 0.5, R.vx * 0.22, 0.5 + rnd() * 0.9, R.vz * 0.22, 0.2 + rnd() * 0.22, 1 + rnd() * 1.1, 1); }
    if (R.brush > 0.05) { let m = this.rate('brush', R.brush * 130, dt); while (m--) this.puff(R.x + (rnd() - 0.5) * 2, R.ground + 1 + rnd() * 2, R.z + (rnd() - 0.5) * 2, R.vx * 0.3, -0.4, R.vz * 0.3, 0.1 + rnd() * 0.2, 0.9 + rnd(), 1); }
    // tracks
    this.stampD += sp * dt; if (this.stampD > (pw > 0.5 ? 0.22 : 0.16) || this.prev.length !== c.length) {
      const ok = this.prev.length === c.length; this.stampD = 0; const sl = Math.abs(Math.sin(R.slip)), T_ = this.E.tracks;
      c.forEach((k, i) => { const w = k.w, cut = smooth(0.12, 0.6, Math.abs(k.e)), x = k.c.x + (sl < 0.15 ? r.x * -side * w * 0.8 * cut : 0), z = k.c.z + (sl < 0.15 ? r.z * -side * w * 0.8 * cut : 0), q = this.prev[i];
        if (ok && Math.hypot(q[0] - x, q[1] - z) < 3) { const hw = lerp(Math.max(k.len * sl * 0.9, lerp(w * 0.95, 0.03, cut)), w + 0.085 + k.len * sl * 0.7, pw), dep = lerp((0.012 + 0.026 * cut * (1 - sl)) * (k.inside ? 0.6 : 1) * lerp(1, 0.35, S.ice), Math.max(0.05, R.sink * 0.92), pw), pile = lerp((0.012 + 0.05 * sl + 0.012 * cut) * loose_(S), 0.05, pw), o = out; T_.add(q[0], q[1], x, z, hw, dep, o < 0 ? pile : pile * 0.25, o > 0 ? pile : pile * 0.25, lerp(0.25 + 0.75 * smooth(0.05, 0.4, sl), 0.55, pw), lerp(0.25, 1, pw)); }
        this.prev[i] = [x, z]; }); this.prev.length = c.length;
    }
  }
  // a ring of snow kicked out along the ground, low enough to keep the rider in view
  land(R, pow) {
    const pw = smooth(0.08, 0.3, R.surf.powder || 0), n = (24 + 60 * pow) * (1 + 1.1 * pw) * (this.N / 5200), sp = R.speed || 1, fx = R.vx / sp, fz = R.vz / sp;
    for (let i = 0; i < n; i++) { const q = Math.random() < 0.5 ? -1 : 1, out = (1.2 + 3.4 * Math.random()) * (0.4 + pow) * q, keep = 0.55 + 0.35 * Math.random(), a = (Math.random() - 0.4) * 1.1; this.puff(R.x + fx * a - fz * q * 0.18, R.ground + 0.05, R.z + fz * a + fx * q * 0.18, R.vx * keep - fz * out, R.vy * keep + 0.3 + Math.random() * (0.8 + 1.2 * pw) * (0.5 + pow), R.vz * keep + fx * out, 0.07 + Math.random() * (0.1 + 0.1 * pw), 0.45 + Math.random() * (0.35 + 0.5 * pw), pw > 0.5 ? 1 : 0); if (i % 2) this.bit(R.x, R.ground + 0.05, R.z, R.vx * 0.8 - fz * out * 1.3, 0.8 + Math.random() * 2.2 * pow, R.vz * 0.8 + fx * out * 1.3, 0.004 + Math.random() * 0.01, 0.8); }
  }
  burst(x, y, z, vx, vz, n, pow = 1) { for (let i = 0; i < n * (this.N / 5200); i++) { const a = Math.random() * 6.28, q = Math.random() * 2.6 * pow; this.puff(x + Math.cos(a) * 0.3, y, z + Math.sin(a) * 0.3, vx * (0.05 + 0.4 * Math.random()) + Math.cos(a) * q, 0.4 + Math.random() * 2 * pow, vz * (0.05 + 0.4 * Math.random()) + Math.sin(a) * q, 0.12 + Math.random() * 0.25, 0.7 + Math.random() * 0.9, 1); if (i % 2) this.bit(x, y, z, vx * 0.6 + Math.cos(a) * q * 1.6, 1 + Math.random() * 3 * pow, vz * 0.6 + Math.sin(a) * q * 1.6, 0.005 + Math.random() * 0.012, 0.9); } }
  update(dt, T) {
    const { p, vel, life, max, size, kind, seed } = this, A = this.a.array, B = this.b.array; let n = 0;
    for (let i = 0; i < this.N; i++) { if (life[i] <= 0) continue; life[i] -= dt; const o = i * 3, k = kind[i], d = Math.exp(-(k ? 2.1 : 3.2) * dt); vel[o] *= d; vel[o + 1] = vel[o + 1] * d - (k ? 1.7 : 3.4) * dt; vel[o + 2] *= d; p[o] += (vel[o] + 0.35) * dt; p[o + 1] += vel[o + 1] * dt; p[o + 2] += (vel[o + 2] + 0.2) * dt; const t = 1 - Math.max(0, life[i]) / max[i], s = size[i] * (1 + t * (k ? 3.1 : 3.6)), a = (k ? 0.42 : 0.55) * Math.min(1, t * 16) * (1 - t) ** 1.35; A[n * 4] = p[o]; A[n * 4 + 1] = p[o + 1]; A[n * 4 + 2] = p[o + 2]; A[n * 4 + 3] = 0; B[n * 4] = s; B[n * 4 + 1] = a; B[n * 4 + 2] = 0; B[n * 4 + 3] = seed[i]; n++; }
    this.g.instanceCount = n; for (const x of [this.a, this.b]) { x.clearUpdateRanges(); x.addUpdateRange(0, n * 4); x.needsUpdate = true; }
    const C = this.cp, CA = this.ca.array; let m = 0; for (let i = 0; i < this.C; i++) { const o = i * 8; if (C[o + 7] <= 0) continue; C[o + 7] -= dt; const d = Math.exp(-0.9 * dt); C[o + 3] *= d; C[o + 4] = C[o + 4] * d - 9 * dt; C[o + 5] *= d; C[o] += C[o + 3] * dt; C[o + 1] += C[o + 4] * dt; C[o + 2] += C[o + 5] * dt; if (C[o + 1] < T.height(C[o], C[o + 2]) - 0.02) { C[o + 7] = 0; continue; } CA[m * 4] = C[o]; CA[m * 4 + 1] = C[o + 1]; CA[m * 4 + 2] = C[o + 2]; CA[m * 4 + 3] = C[o + 6] * Math.min(1, C[o + 7] * 4); m++; }
    this.cg.instanceCount = m; this.ca.clearUpdateRanges(); this.ca.addUpdateRange(0, m * 4); this.ca.needsUpdate = true; this.count = n;
    const c = this.E.camera; this.u.tDepth.value = this.E.post.main.depthTexture; this.u.uP.value.set(c.near, c.far); this.u.uHalf.value.set(this.E.post.spray.width, this.E.post.spray.height);
  }
}
const loose_ = (S) => 1 - 0.7 * S.ice;
