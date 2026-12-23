import * as THREE from 'three';
import { COMMON } from './glsl.js';
import { WorldTextures } from './world-textures.js'; import { S } from '../world/terrain.js';
import { SnowField } from './snow.js';
import { Trees } from './trees.js';
import { Tracks } from './tracks.js';
import { Post } from './post.js';
import { Lamps } from './lamps.js';
import { clamp, lerp, smooth } from '../world/noise.js';
const v = (x) => ({ value: x }), V3 = THREE.Vector3;

export class Engine {
  constructor(canvas, q) {
    this.q = q; const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false })); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false; r.setClearColor(0, 1);
    this.scene = new THREE.Scene(); this.shadowScene = new THREE.Scene(); this.sprayScene = new THREE.Scene();
    [this.scene, this.shadowScene, this.sprayScene].forEach((s) => (s.matrixWorldAutoUpdate = true));
    this.camera = new THREE.PerspectiveCamera(56, 1, 0.12, 70000); this.post = new Post(r, q); this.scale = 1; this.frame = 0; this.camera.position.set(0, 0, 0);
  }
  build(T, forest) {
    const m = T.mountain, az = THREE.MathUtils.degToRad(m.sun.azimuth), el = THREE.MathUtils.degToRad(m.sun.elevation), sun = new V3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); this.sun = sun; this.T = T;
    const w = new WorldTextures(T, this.r, sun.toArray()), q = this.q, O = T.over; this.world = w;
    const U = (this.U = { uSun: v(sun), uSunCol: v(new V3(1.0, 0.82, 0.61).multiplyScalar(2.5)), uSkyAmb: v(new V3(0.15, 0.285, 0.62).multiplyScalar(0.74)), uGroundAmb: v(new V3(0.22, 0.27, 0.38).multiplyScalar(0.5)), uCam: v(new V3()), uTime: v(0),
      tHeight: v(w.height), tNorm: v(w.norm), tSnow: v(w.snow), tShade: v(null), tNoise: v(w.noise), uCore: v(new THREE.Vector4(T.x0, T.z0, 1 / T.cell, T.cell)), uCoreN: v(new THREE.Vector2(T.N, T.N)), tOwn: v(w.own), tOver: v(w.over), tOverH: v(w.overH), uOver: v(new THREE.Vector4(O.x0, O.z0, 1 / O.c, O.c)), uOverN: v(new THREE.Vector2(O.w, O.h)), uSec: v(new THREE.Vector4(T.sw, T.sh, T.ns, 0)), tMid: v(w.mid), uMid: v(new THREE.Vector4(...w.midP, 0)), uMidN: v(new THREE.Vector2(...w.midN)),
      tCas0: v(null), tCas1: v(null), uCasM0: v(new THREE.Matrix4()), uCasM1: v(new THREE.Matrix4()), uCasP: v(new THREE.Vector4(1 / q.shadow, 1 / q.shadow, 46, 58)), tTrack0: v(null), tTrack1: v(null), uTrack: v(new THREE.Vector4(0, 0, q.trackSize, q.trackSize * 5)), uPix: v(0.001), uGlint: v(q.glint), uRes: v(new THREE.Vector2()),
      uWx: v(new THREE.Vector4()), uGap: v(new V3(1, 0, 0)), uFogCol: v(new V3()), uFlood: v(new V3()), tFlood: v(null), uRider: v(new THREE.Vector4(0, -1e5, 0, 0)) });
    this.clear = { sun: U.uSunCol.value.clone(), sky: U.uSkyAmb.value.clone(), ground: U.uGroundAmb.value.clone(), dir: sun.clone() };
    this.lamps = new Lamps(T, this.r); U.tFlood.value = this.lamps.texture(); if (this.lamps.list.length) this.scene.add(this.lamps.glow(this));
    this.cas = [11, 60].map((R, i) => { const d = new THREE.DepthTexture(q.shadow, q.shadow, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; const rt = new THREE.WebGLRenderTarget(q.shadow, q.shadow, { depthTexture: d }); U['tCas' + i].value = d; const cam = new THREE.OrthographicCamera(-R, R, R, -R, 1, 420); return { R, rt, cam }; });
    this.tracks = new Tracks(this.r, q); this.tracks.uni.tNoise.value = w.noise; U.tTrack0.value = this.tracks.levels[0].rt.texture; U.tTrack1.value = this.tracks.levels[1].rt.texture;
    this.trees = new Trees(U, forest, q, this.r, m.load); this.buildShade(T);
    this.snow = new SnowField(U, w, T, q); this.scene.add(this.snow.mesh, this.snow.far, this.trees.group); this.shadowScene.add(this.trees.shadowGroup);
    this.snow.mesh.renderOrder = 2; this.snow.far.children.forEach((c) => (c.renderOrder = 3)); this.scene.add(this.sky());
  }
  // Static shade: the mountain's own shadow line and every tree's long shadow, drawn once per section
  buildShade(T) {
    const k = this.q.shade, sun = this.sun, l = Math.hypot(sun.x, sun.z), rt = (this.shade = new THREE.WebGLRenderTarget(T.N * k, T.N * k, { depthBuffer: false, format: THREE.RGFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping })); this.U.tShade.value = rt.texture;
    const uB = (this.shadeBox = v(new THREE.Vector3())); this.shadeCam = new THREE.Camera(); this.shadeScene = new THREE.Scene(); const own = `uniform vec3 uBox; vec4 toBox(vec2 p){ return vec4((p-uBox.xy)*uBox.z*2.-1.,0.,1.); }`;
    this.shadeBase = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { ...this.U, uBox: uB }, vertexShader: COMMON + own + `out vec2 u; void main(){ vec2 p=uBox.xy+(position.xy*.5+.5)/uBox.z; u=overUV(p); gl_Position=vec4(position.xy,0.,1.); }`, fragmentShader: COMMON + `in vec2 u; out vec4 o; void main(){ o=vec4(texture(tOver,u).b,1.,0.,1.); }` })); this.shadeBase.frustumCulled = false; this.shadeBase.renderOrder = -1; this.shadeScene.add(this.shadeBase);
    this.shadeMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendEquation: THREE.AddEquation,
      uniforms: { ...this.U, uBox: uB, uD: v(new THREE.Vector3(-sun.x / l, -sun.z / l, sun.y / l)) }, vertexShader: COMMON + own + `uniform sampler2D tOverH; uniform vec3 uD; in vec4 iA; in vec2 iB; out vec2 vU; flat out float vK;
        float hh(vec2 p){ vec2 u=(p-uOver.xy)*uOver.z, i=clamp(floor(u),vec2(0.),uOverN-2.), f=clamp(u-i,0.,1.); ivec2 q=ivec2(i); return mix(mix(texelFetch(tOverH,q,0).r,texelFetch(tOverH,q+ivec2(1,0),0).r,f.x),mix(texelFetch(tOverH,q+ivec2(0,1),0).r,texelFetch(tOverH,q+ivec2(1,1),0).r,f.x),f.y); }
        void main(){ float iK=iB.y, H=(iK<3.?13.4:11.6)*iA.w, L=H/uD.z; vec2 b=iA.xz; float h0=iA.y-hh(b); for(int i=0;i<5;i++){ float h=hh(b+uD.xy*L)+h0; L=mix(L,clamp((iA.y+H-h)/uD.z,H*.4,H*7.),.6); } vec2 s=vec2(-uD.y,uD.x); float W=(iK<3.?2.9:2.7)*iA.w; vU=vec2(position.x*2.,position.y+.5); vK=iK; gl_Position=toBox(b+uD.xy*L*vU.y+s*vU.x*W); }`,
      fragmentShader: COMMON + `in vec2 vU; flat in float vK; out vec4 o; void main(){ float x=abs(vU.x),y=vU.y,a; if(vK<3.) a=(1.-smoothstep(.55,1.02,x/max(1.-y,.02)))*.96; else { float w=.35+.65*smoothstep(.2,.55,y)*(1.-smoothstep(.72,1.,y)); a=(1.-smoothstep(.4,1.,x/w))*.52*smoothstep(.12,.4,y); a=max(a,(1.-smoothstep(.02,.09,x))*.7*(1.-y)); } o=vec4(1.,1.-a,1.,1.); }` });
    this.stamps = Array.from({ length: 9 }, () => { const m = new THREE.Mesh(this.shadeBase.geometry, this.shadeMat); m.frustumCulled = false; this.shadeScene.add(m); return m; });
  }
  shadeSection(si, sj) {
    const T = this.T, px = S * this.q.shade, rt = this.shade, x = (si % T.ns) * px, y = (sj % T.ns) * px; this.shadeBox.value.set(T.x0 + (si - 0.5 / S) * T.sec, T.z0 + (sj - 0.5 / S) * T.sec, 1 / T.sec);
    let n = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const m = this.stamps[n++], c = T.loaded(si + a, sj + b) ? this.trees.chunks[T.slot(si + a, sj + b)] : null; m.visible = !!c?.n; if (c) m.geometry = c.g; }
    const r = this.r, old = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false; rt.viewport.set(x, y, px, px); rt.scissor.set(x, y, px, px); rt.scissorTest = true; r.setRenderTarget(rt); r.render(this.shadeScene, this.shadeCam); r.setRenderTarget(old); r.autoClear = ac;
  }
  // turns the weather into light: how much sun gets through, how bright the cloud is, how far you can see
  setWeather(w, R) {
    const U = this.U, C = this.clear, mix = (o, a, b, k) => o.copy(a).lerp(b, k); this.wx = w;
    if (!w.storm) { if (U.uWx.value.x) { U.uWx.value.set(0, 0, 0, 0); U.uSunCol.value.copy(C.sun); U.uSkyAmb.value.copy(C.sky); U.uGroundAmb.value.copy(C.ground); this.sun.copy(C.dir); this.sunOpen = 1; this.post.final.u.uExp.value = 0.86; this.post.final.u.uBloom.value = 0.09; this.treeFar = 0; } return; }
    const o = smooth(0, 1, w.open), n = w.night, P = this.T.mountain.peak, f = this.post.final.u;
    U.uWx.value.set(n ? 1 : w.storm * lerp(1, 0.86, o), w.fog, n, n ? 0 : w.open);
    if (P) { const [px, pz] = (this.peak ??= this.T.toWorld(P.px)), dx = px - this.camera.position.x, dz = pz - this.camera.position.z, l = Math.hypot(dx, dz); U.uGap.value.set(dx / l, dz / l, Math.min(P.cloud ?? 330, this.camera.position.y - 190)); }
    if (n) {
      U.uSunCol.value.setScalar(0); const e = w.menuView ? 2.6 : 1; U.uSkyAmb.value.set(0.056, 0.071, 0.116).multiplyScalar(e); U.uGroundAmb.value.set(0.030, 0.036, 0.055).multiplyScalar(e); U.uFogCol.value.set(0.013, 0.023, 0.050); U.uFlood.value.set(1, 0.88, 0.70).multiplyScalar(1.65); f.uExp.value = 1; f.uBloom.value = 0.15; this.sunOpen = 0;
      // shadows swing round as you pass from one lamp to the next
      const d = (this._d ??= new V3()); if (R && this.lamps.at(R.x, R.z, d) > 0.02) { d.y = Math.max(d.y, 0.34); this.sun.lerp(d.normalize(), 0.12).normalize(); } return;
    }
    this.sun.copy(C.dir); const s = this._s ??= { sky: new V3(0.66, 0.74, 0.88), ground: new V3(0.37, 0.42, 0.51) };
    U.uSunCol.value.copy(C.sun).multiplyScalar(lerp(1, lerp(0.035, 0.80, o * o), w.storm)); mix(U.uSkyAmb.value, C.sky, s.sky, w.storm * lerp(1, 0.42, o)); mix(U.uGroundAmb.value, C.ground, s.ground, w.storm * lerp(1, 0.4, o)); U.uFogCol.value.set(0.465, 0.53, 0.635).multiplyScalar(lerp(1, 1.5, o));
    f.uExp.value = 0.86; f.uBloom.value = lerp(0.06, 0.09, o); this.sunOpen = o * o;
  }
  sky() {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, uniforms: this.U, vertexShader: COMMON + `out vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*1000.,1.); gl_Position=p.xyww; gl_Position.z=p.w*.9999999; }`,
      fragmentShader: COMMON + `in vec3 vD; out vec4 o; float nz(vec2 p){ return texture(tNoise,p).b; }
        void main(){ vec3 d=normalize(vD); vec3 c=uWx.z>.5?vec3(0.):clearSky(d); float m=dot(d,uSun);
          if(d.y>.01){ vec2 p=d.xz/(d.y+.09); float w=nz(p*.021+vec2(.3,.1)+nz(p*.05)*.03), s=nz(p*vec2(.05,.16)+w*.2); float ci=smoothstep(.50,.78,w*.75+s*.38)*smoothstep(.02,.16,d.y)*.42; c=mix(c,vec3(1.02,1.05,1.12)+vec3(.9,.6,.35)*pow(max(m,0.),12.),ci); }
          float g=0.;
          if(uWx.x>0.){ g=gapAt(d); vec2 p=d.xz/(abs(d.y)+.20); float n=nz(p*.045+uTime*.0012)*.6+nz(p*.13-uTime*.002)*.4; float cov=mix(uWx.x,1.,uWx.z)*(1.-g); if(uWx.w>0.) cov=mix(cov,sat(cov*(.55+.95*n)),uWx.w*.8); c=mix(c,stormSky(d)*mix(1.,uWx.z>.5?.75+.5*n:.82+.36*n,smoothstep(.06,.34,d.y)),cov)+uSunCol*.16*g*(1.-g)*n*4.*(1.-uWx.z); }
          c+=vec3(1.,.86,.66)*(smoothstep(.99992,.99998,m)*160.+pow(max(m,0.),900.)*5.)*(uWx.x>0.?(1.-uWx.z)*uWx.w*uWx.w*.5:1.); o=vec4(c,1.); }` })); m.frustumCulled = false; m.renderOrder = 10; return m;
  }
  resize(w, h, dpr) { this.size = [w, h, dpr]; const k = Math.min(dpr, this.q.dpr) * this.scale; this.r.setPixelRatio(1); this.r.setSize(Math.round(w * k), Math.round(h * k), false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.post.resize(Math.round(w * k), Math.round(h * k)); this.pxH = Math.round(h * k); this.U?.uRes.value.set(Math.round(w * k), Math.round(h * k)); }
  shadows(focus) {
    if (this.wx?.storm && !this.wx.night && this.wx.open < 0.05 && this.casReady) return; // no sun, no shadows to draw
    const B = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.cas.forEach((c, i) => {
      if (i === 1 && this.frame % this.q.shadowEvery && this.casReady) return;
      const f = new V3().copy(focus); if (i) f.add(this.fwd.clone().multiplyScalar(34)); const cam = c.cam; cam.position.copy(f).addScaledVector(this.sun, 260); cam.up.set(0, 1, 0); cam.lookAt(f); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      const p = f.clone().applyMatrix4(cam.matrixWorldInverse), t = (2 * c.R) / this.q.shadow; const rt = new V3().setFromMatrixColumn(cam.matrixWorld, 0), up = new V3().setFromMatrixColumn(cam.matrixWorld, 1), fx = f.dot(rt), fy = f.dot(up); cam.position.addScaledVector(rt, Math.round(fx / t) * t - fx).addScaledVector(up, Math.round(fy / t) * t - fy); cam.updateMatrixWorld(); void p;
      this.r.setRenderTarget(c.rt); this.r.clear(); this.r.render(this.shadowScene, cam); this.U['uCasM' + i].value.multiplyMatrices(B, cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    }); this.casReady = true;
  }
  render(focus, dt = 0.016, target = null) {
    const r = this.r, U = this.U, cam = this.camera; r.info.reset(); this.world.flush((a, b) => this.shadeSection(a, b)); cam.updateMatrixWorld(); U.uCam.value.copy(cam.position); U.uPix.value = (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))) / this.pxH; this.fwd = new V3(); cam.getWorldDirection(this.fwd); this.fwd.y = 0; this.fwd.normalize();
    this.snow.uni.uCentre.value.set(focus.x, focus.z); U.uTrack.value.x = focus.x; U.uTrack.value.y = focus.z; this.tracks.update(focus.x, focus.z); this.trees.update(cam.position); cam.updateMatrixWorld(); for (const c of this.snow.country) c.update(cam);
    r.autoClear = true; this.shadows(focus); r.setRenderTarget(this.post.main); r.render(this.scene, cam);
    this.beforeSpray?.(this.post.main.depthTexture); r.setClearColor(0, 0); r.setRenderTarget(this.post.spray); r.clear(); r.render(this.sprayScene, cam); r.setClearColor(0, 1);
    const f = this.post.final.u, s = this.sun.clone().multiplyScalar(5e4).add(cam.position).project(cam); f.uSunS.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5); const on = s.z < 1 && this.fwd.dot(this.sun) > 0 ? 1 : 0; f.uSunV.value = on * THREE.MathUtils.smoothstep(1.7 - Math.max(Math.abs(s.x), Math.abs(s.y)), 0, 1) * (this.sunOpen ?? 1); f.uTime.value = U.uTime.value; this.post.render(target); this.frame++;
  }
}
