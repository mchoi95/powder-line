import * as THREE from 'three';
import { COMMON } from './glsl.js';
import { buildWorldTextures } from './world-textures.js';
import { SnowField } from './snow.js';
import { Trees } from './trees.js';
import { Tracks } from './tracks.js';
import { Post } from './post.js';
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
    const w = buildWorldTextures(T, sun.toArray()), q = this.q; this.world = w;
    const U = (this.U = { uSun: v(sun), uSunCol: v(new V3(1.0, 0.82, 0.61).multiplyScalar(2.5)), uSkyAmb: v(new V3(0.15, 0.285, 0.62).multiplyScalar(0.74)), uGroundAmb: v(new V3(0.22, 0.27, 0.38).multiplyScalar(0.5)), uCam: v(new V3()), uTime: v(0),
      tHeight: v(w.height), tNorm: v(w.norm), tSnow: v(w.snow), tShade: v(null), tNoise: v(w.noise), uCore: v(new THREE.Vector4(T.x0, T.z0, 1 / T.cell, T.cell)), uCoreN: v(new THREE.Vector2(T.w, T.h)), tMid: v(w.mid), uMid: v(new THREE.Vector4(...w.midP, 0)), uMidN: v(new THREE.Vector2(...w.midN)),
      tCas0: v(null), tCas1: v(null), uCasM0: v(new THREE.Matrix4()), uCasM1: v(new THREE.Matrix4()), uCasP: v(new THREE.Vector4(1 / q.shadow, 1 / q.shadow, 46, 58)), tTrack0: v(null), tTrack1: v(null), uTrack: v(new THREE.Vector4(0, 0, q.trackSize, q.trackSize * 5)), uPix: v(0.001), uGlint: v(q.glint), uRes: v(new THREE.Vector2()) });
    this.cas = [11, 60].map((R, i) => { const d = new THREE.DepthTexture(q.shadow, q.shadow, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; const rt = new THREE.WebGLRenderTarget(q.shadow, q.shadow, { depthTexture: d }); U['tCas' + i].value = d; const cam = new THREE.OrthographicCamera(-R, R, R, -R, 1, 420); return { R, rt, cam }; });
    this.tracks = new Tracks(this.r, q); this.tracks.uni.tNoise.value = w.noise; U.tTrack0.value = this.tracks.levels[0].rt.texture; U.tTrack1.value = this.tracks.levels[1].rt.texture;
    this.trees = new Trees(U, forest, q, this.r, q.outerTrees ? forest.outside(T) : null); this.bakeShade(w, T);
    this.snow = new SnowField(U, w, T, q); this.scene.add(this.snow.mesh, this.snow.far, this.trees.group); this.shadowScene.add(this.trees.shadowGroup);
    this.snow.mesh.renderOrder = 2; this.snow.far.children.forEach((c) => (c.renderOrder = 3)); this.scene.add(this.sky());
  }
  bakeShade(w, T) {
    const r = this.r, k = this.q.shade, rt = (this.shade = new THREE.WebGLRenderTarget(T.w * k, T.h * k, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })), sc = new THREE.Scene(), cam = new THREE.Camera(), sun = this.sun, l = Math.hypot(sun.x, sun.z);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, uniforms: { t: v(w.clear) }, vertexShader: `out vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }`, fragmentShader: `precision highp float; in vec2 u; uniform sampler2D t; out vec4 o; void main(){ o=vec4(texture(t,u).r,1.,0.,1.); }` })); quad.frustumCulled = false; sc.add(quad);
    r.setRenderTarget(rt); r.render(sc, cam); sc.remove(quad);
    const g = this.trees.stampGeometry(), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendEquation: THREE.AddEquation,
      uniforms: { ...this.U, uD: v(new THREE.Vector3(-sun.x / l, -sun.z / l, sun.y / l)) }, vertexShader: COMMON + `uniform vec3 uD; in vec4 iA; in float iK; out vec2 vU; flat out float vK; 
        float hh(vec2 p){ vec2 u=(p-uCore.xy)*uCore.z; return texelFetch(tHeight,ivec2(clamp(u,vec2(0.),uCoreN-1.)),0).r; }
        void main(){ float H=(iK<3.?13.4:11.6)*iA.w, L=H/uD.z; vec2 b=iA.xz; for(int i=0;i<5;i++){ float h=hh(b+uD.xy*L); L=mix(L,clamp((iA.y+H-h)/uD.z,H*.4,H*7.),.6); } vec2 s=vec2(-uD.y,uD.x); float W=(iK<3.?2.9:2.7)*iA.w; vU=vec2(position.x*2.,position.y+.5); vK=iK; vec2 p=b+uD.xy*L*vU.y+s*vU.x*W; vec2 uv=coreUV(p); gl_Position=vec4(uv*2.-1.,0.,1.); }`,
      fragmentShader: COMMON + `in vec2 vU; flat in float vK; out vec4 o; void main(){ float x=abs(vU.x),y=vU.y,a; if(vK<3.) a=(1.-smoothstep(.55,1.02,x/max(1.-y,.02)))*.96; else { float w=.35+.65*smoothstep(.2,.55,y)*(1.-smoothstep(.72,1.,y)); a=(1.-smoothstep(.4,1.,x/w))*.52*smoothstep(.12,.4,y); a=max(a,(1.-smoothstep(.02,.09,x))*.7*(1.-y)); } o=vec4(1.,1.-a,1.,1.); }` })); m.frustumCulled = false; sc.add(m); r.autoClear = false; r.render(sc, cam); r.autoClear = true; r.setRenderTarget(null); this.U.tShade.value = rt.texture;
  }
  sky() {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, uniforms: this.U, vertexShader: COMMON + `out vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*1000.,1.); gl_Position=p.xyww; gl_Position.z=p.w*.9999999; }`,
      fragmentShader: COMMON + `in vec3 vD; out vec4 o; float nz(vec2 p){ return texture(tNoise,p).b; }
        void main(){ vec3 d=normalize(vD); vec3 c=skyColor(d); float m=dot(d,uSun);
          if(d.y>.01){ vec2 p=d.xz/(d.y+.09); float w=nz(p*.021+vec2(.3,.1)+nz(p*.05)*.03), s=nz(p*vec2(.05,.16)+w*.2); float ci=smoothstep(.50,.78,w*.75+s*.38)*smoothstep(.02,.16,d.y)*.42; c=mix(c,vec3(1.02,1.05,1.12)+vec3(.9,.6,.35)*pow(max(m,0.),12.),ci); }
          c+=vec3(1.,.86,.66)*(smoothstep(.99992,.99998,m)*160.+pow(max(m,0.),900.)*5.); o=vec4(c,1.); }` })); m.frustumCulled = false; m.renderOrder = 10; return m;
  }
  resize(w, h, dpr) { this.size = [w, h, dpr]; const k = Math.min(dpr, this.q.dpr) * this.scale; this.r.setPixelRatio(1); this.r.setSize(Math.round(w * k), Math.round(h * k), false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.post.resize(Math.round(w * k), Math.round(h * k)); this.pxH = Math.round(h * k); this.U?.uRes.value.set(Math.round(w * k), Math.round(h * k)); }
  shadows(focus) {
    const B = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.cas.forEach((c, i) => {
      if (i === 1 && this.frame % this.q.shadowEvery && this.casReady) return;
      const f = new V3().copy(focus); if (i) f.add(this.fwd.clone().multiplyScalar(34)); const cam = c.cam; cam.position.copy(f).addScaledVector(this.sun, 260); cam.up.set(0, 1, 0); cam.lookAt(f); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      const p = f.clone().applyMatrix4(cam.matrixWorldInverse), t = (2 * c.R) / this.q.shadow; const rt = new V3().setFromMatrixColumn(cam.matrixWorld, 0), up = new V3().setFromMatrixColumn(cam.matrixWorld, 1), fx = f.dot(rt), fy = f.dot(up); cam.position.addScaledVector(rt, Math.round(fx / t) * t - fx).addScaledVector(up, Math.round(fy / t) * t - fy); cam.updateMatrixWorld(); void p;
      this.r.setRenderTarget(c.rt); this.r.clear(); this.r.render(this.shadowScene, cam); this.U['uCasM' + i].value.multiplyMatrices(B, cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    }); this.casReady = true;
  }
  render(focus, dt = 0.016, target = null) {
    const r = this.r, U = this.U, cam = this.camera; r.info.reset(); cam.updateMatrixWorld(); U.uCam.value.copy(cam.position); U.uPix.value = (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))) / this.pxH; this.fwd = new V3(); cam.getWorldDirection(this.fwd); this.fwd.y = 0; this.fwd.normalize();
    this.snow.uni.uCentre.value.set(focus.x, focus.z); U.uTrack.value.x = focus.x; U.uTrack.value.y = focus.z; this.tracks.update(focus.x, focus.z); this.trees.update(cam.position);
    r.autoClear = true; this.shadows(focus); r.setRenderTarget(this.post.main); r.render(this.scene, cam);
    this.beforeSpray?.(this.post.main.depthTexture); r.setClearColor(0, 0); r.setRenderTarget(this.post.spray); r.clear(); r.render(this.sprayScene, cam); r.setClearColor(0, 1);
    const f = this.post.final.u, s = this.sun.clone().multiplyScalar(5e4).add(cam.position).project(cam); f.uSunS.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5); const on = s.z < 1 && this.fwd.dot(this.sun) > 0 ? 1 : 0; f.uSunV.value = on * THREE.MathUtils.smoothstep(1.7 - Math.max(Math.abs(s.x), Math.abs(s.y)), 0, 1) * (this.sunOpen ?? 1); f.uTime.value = U.uTime.value; this.post.render(target); this.frame++;
  }
}
