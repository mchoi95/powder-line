// Procedural snow-loaded fir and birch. Near trees are real geometry, the rest are baked
// billboards that keep per-pixel normals, so the whole forest answers to the same sun.
import * as THREE from 'three';
import { COMMON, SHADOW } from './glsl.js';
import { rng, lerp, clamp, vnoise } from '../world/noise.js';

class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; }
  v(p, n, c, ao, u = 0.5, v = 0.98, sway = 0) { const l = 1 / Math.hypot(...n); this.p.push(...p); this.n.push(n[0] * l, n[1] * l, n[2] * l); this.c.push(...c, ao); this.u.push(u, v, sway); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  geometry() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aCol', new THREE.Float32BufferAttribute(this.c, 4)); g.setAttribute('aUv', new THREE.Float32BufferAttribute(this.u, 3)); g.setIndex(this.i); return g;
  }
}
const SNOWC = [0.9, 0.93, 0.96];
// atlas: x 0-.5 fir spray, .5-1 birch twigs; the top 4% strip is solid
export function foliageTexture() {
  const S = 512, c = document.createElement('canvas'); c.width = S * 2; c.height = S; const g = c.getContext('2d'), r = rng(11);
  g.lineCap = 'round';
  // fir: central stem with rows of needled side shoots, tips dusted
  const shoot = (x, y, a, L, w, d) => {
    const x2 = x + Math.cos(a) * L, y2 = y + Math.sin(a) * L; g.strokeStyle = '#2b2a20'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
    const n = L / 2.6 | 0;
    for (let i = 0; i < n; i++) { const t = i / n, nx = lerp(x, x2, t), ny = lerp(y, y2, t); for (const s of [-1, 1]) { const na = a + s * (0.75 + r() * 0.4), nl = (15 + r() * 9) * (1 - t * 0.35), k = r(); g.strokeStyle = k < 0.24 ? '#c7d3d6' : k < 0.62 ? '#24402f' : '#31533a'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(nx, ny); g.lineTo(nx + Math.cos(na) * nl, ny + Math.sin(na) * nl); g.stroke(); } }
    if (d) for (let i = 1; i < 9; i++) { const t = i / 9.5; for (const s of [-1, 1]) shoot(lerp(x, x2, t), lerp(y, y2, t), a + s * (0.95 - t * 0.3), L * 0.46 * (1 - t * 0.72), 3, 0); }
  };
  g.save(); g.beginPath(); g.rect(0, S * 0.05, S, S); g.clip(); shoot(S / 2, S - 4, -Math.PI / 2, S * 0.84, 8, 1); g.restore();
  // birch: fine arching twigs, rime on the upper side
  const twig = (x, y, a, L, w, d) => {
    let px = x, py = y; const n = 10; for (let i = 0; i < n; i++) { a += (r() - 0.5) * 0.2; const nx = px + Math.cos(a) * L / n, ny = py + Math.sin(a) * L / n, ww = w * (1 - i / n * 0.6); g.strokeStyle = '#6d6068'; g.lineWidth = ww; g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke(); g.strokeStyle = '#eef3f8'; g.lineWidth = ww * 0.8; g.beginPath(); g.moveTo(px - ww * 0.25, py - ww * 0.4); g.lineTo(nx - ww * 0.25, ny - ww * 0.4); g.stroke(); px = nx; py = ny; if (d && i > 1 && i % 2) twig(px, py, a + (i % 4 > 1 ? -1 : 1) * (0.35 + r() * 0.4), L * (0.34 + r() * 0.2) * (1.15 - i / n * 0.5), Math.max(3.4, ww * 0.7), d - 1); }
  };
  g.save(); g.beginPath(); g.rect(S, S * 0.05, S, S); g.clip(); for (let k = -1; k <= 1; k++) twig(S * 1.5 + k * 8, S - 2, -Math.PI / 2 + k * 0.42, S * (0.82 - Math.abs(k) * 0.14), 7, 2); g.restore();
  g.fillStyle = '#fff'; g.fillRect(0, 0, S * 2, S * 0.04);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}

function tube(B, a, b, ra, rb, sides, colA, colB, ao, bark) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); d.forEach((_, i) => (d[i] /= l));
  const up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let u = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; const ul = Math.hypot(...u); u = u.map((x) => x / ul); const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
  const s = B.p.length / 3;
  for (let k = 0; k <= sides; k++) { const t = k / sides * Math.PI * 2, n = [0, 1, 2].map((i) => u[i] * Math.cos(t) + w[i] * Math.sin(t)); B.v(a.map((x, i) => x + n[i] * ra), n, colA, ao, 0.25 + 0.5 * k / sides, 0.98, bark); B.v(b.map((x, i) => x + n[i] * rb), n, colB, ao, 0.25 + 0.5 * k / sides, 0.98, bark); }
  for (let k = 0; k < sides; k++) { const q = s + k * 2; B.quad(q, q + 2, q + 3, q + 1); }
}

function fir(seed) {
  const B = new Builder(), r = rng(seed), H = 14, whorls = 19, bend = (y) => [0.12 * Math.sin(y * 0.5 + seed), 0.12 * Math.cos(y * 0.4 + seed * 2)];
  const brown = [0.13, 0.1, 0.085];
  for (let k = 0; k < 5; k++) { const y0 = k * 2.75, y1 = y0 + 2.75; tube(B, [bend(y0)[0], y0, bend(y0)[1]], [bend(y1)[0], y1, bend(y1)[1]], 0.19 * (1 - y0 / 14.6), 0.19 * (1 - y1 / 14.6), 6, brown, brown, 0.55, 0); }
  for (let k = 0; k < whorls; k++) {
    const f = k / (whorls - 1), y = 0.75 + 12.6 * f ** 0.93, R = 2.75 * (1 - f) ** 0.8 + 0.22, n = Math.round(lerp(8, 5, f)), a0 = r() * 6.28;
    for (let b = 0; b < n; b++) {
      const a = a0 + (b / n) * 6.283 + (r() - 0.5) * 0.45, L = R * (0.8 + r() * 0.32), ca = Math.cos(a), sa = Math.sin(a), [bx, bz] = bend(y), droop = (0.3 + r() * 0.24) * (0.65 + 0.5 * (1 - f)), y0 = y + (r() - 0.5) * 0.3, load = 0.68 + r() * 0.5;
      const at = (t, side, up) => { const h = y0 + 0.12 * L * Math.sin(t * 2) - droop * L * t ** 1.55; return [bx + ca * L * t - sa * side, h + up, bz + sa * L * t + ca * side]; };
      const seg = 3, W = L * 0.52 + 0.14, aoB = lerp(0.42, 0.8, f);
      // needle sprays: one flat, one hanging, so boughs have depth from any angle
      for (const mode of [0, 1]) {
        const s = B.p.length / 3;
        for (let q = 0; q <= seg; q++) { const t = 0.06 + (q / seg) * 1.02, w = W * (mode ? 0.42 : 0.62), v = 0.94 * (1 - q / seg) + 0.002; for (const sd of [-1, 1]) { const p = mode ? at(t, 0, sd * w * 0.8 - w * 0.55) : at(t, sd * w, -0.06 - Math.abs(sd) * 0.13 * L * 0.5); const nr = mode ? [-sa * 0.8 + ca * 0.4, 0.25, ca * 0.8 + sa * 0.4] : [ca * 0.45 - sa * sd * 0.35, 0.75, sa * 0.45 + ca * sd * 0.35]; B.v(p, nr, [1, 1, 1], aoB * (0.5 + 0.5 * t) * (mode ? 0.75 : 1), sd * 0.245 + 0.25, 0.006 + 0.938 * (q / seg), t * 0.3 + 0.001); } }
        for (let q = 0; q < seg; q++) { const o = s + q * 2; B.quad(o, o + 1, o + 3, o + 2); }
      }
      // the snow pillow riding on the bough
      const sg = 6, cs = 6, s = B.p.length / 3, wob = Array.from({ length: 7 }, r), sd0 = r() * 99;
      for (let q = 0; q <= sg; q++) {
        const t = 0.1 + (q / sg) * 0.9, taper = Math.sin(Math.min(1, (1.06 - t) * 1.7) * 1.57) * (0.72 + 0.55 * wob[q]), w = W * 0.52 * taper * load, h = (0.1 + 0.13 * L * 0.42) * taper * load;
        for (let c = 0; c <= cs; c++) { const e = (c / cs) * 2 - 1, lump = 1 + 0.42 * vnoise(t * 5 + sd0, e * 2.6, seed), arch = Math.sqrt(Math.max(0, 1 - e * e)) * lump, p = at(t + 0.03 * vnoise(e * 3 + sd0, t * 4, 7), e * w * (0.82 + 0.3 * lump * (0.6 + 0.8 * r() * (Math.abs(e) > 0.9 ? 1 : 0.5))), h * arch - 0.03 - 0.1 * w * e * e - Math.abs(e) * 0.05); B.v(p, [ca * (0.25 + 0.7 * t * t) - sa * e * 0.95, 0.38 + arch * 0.8, sa * (0.25 + 0.7 * t * t) + ca * e * 0.95], SNOWC, lerp(0.72, 1, t) * lerp(0.86, 1, f), 0.5, 0.02, 0); }
      }
      for (let q = 0; q < sg; q++) for (let c = 0; c < cs; c++) { const o = s + q * (cs + 1) + c; B.quad(o, o + 1, o + cs + 2, o + cs + 1); }
    }
  }
  // snowy leader
  const [tx, tz] = bend(13.4); const s = B.p.length / 3; for (let k = 0; k <= 6; k++) { const a = k / 6 * 6.283; B.v([tx + Math.cos(a) * 0.24, 13.1, tz + Math.sin(a) * 0.24], [Math.cos(a), 0.35, Math.sin(a)], SNOWC, 1, 0.5, 0.02, 0); } const top = B.v([tx, 14.2, tz], [0, 1, 0], SNOWC, 1, 0.5, 0.02, 0); for (let k = 0; k < 6; k++) B.tri(s + k, top, s + k + 1);
  return B.geometry();
}

function birch(seed, load = 0) {
  const B = new Builder(), r = rng(seed), white = [0.74, 0.72, 0.69], grey = [0.42, 0.37, 0.37], H = 12.5;
  const trunk = (x, z, h, r0, lx, lz) => {
    let p = [x, -0.2, z]; const N = 8, pts = [p];
    for (let k = 1; k <= N; k++) { const y = (k / N) * h; const q = [x + lx * (y / h) ** 1.4 + Math.sin(y * 0.7 + seed) * 0.13, y, z + lz * (y / h) ** 1.4 + Math.cos(y * 0.6 + seed) * 0.13]; tube(B, p, q, r0 * (1 - (k - 1) / N * 0.86), r0 * (1 - k / N * 0.86), 7, white, k > 6 ? grey : white, 0.9, k > 6 ? 0 : 2); p = q; pts.push(q); }
    const nb = 17;
    for (let b = 0; b < nb; b++) {
      const f = 0.24 + 0.76 * (b / nb) + r() * 0.03, y = f * N, i = Math.min(N - 1, y | 0), t = y - i, o = [0, 1, 2].map((q) => lerp(pts[i][q], pts[i + 1][q], t)), a = b * 2.4 + r() * 0.8, L = (3.1 * (1 - f) ** 0.75 + 0.55) * (0.8 + r() * 0.4) * h / H, up = 0.55 + 0.5 * f;
      let c = o, dir = [Math.cos(a), up, Math.sin(a)]; const segs = 3, rr = 0.055 * (1.15 - f) + 0.012;
      for (let s = 0; s < segs; s++) {
        const dl = Math.hypot(...dir), e = c.map((v, q) => v + (dir[q] / dl) * L / segs); tube(B, c, e, rr * (1 - s / segs * 0.7), rr * (1 - (s + 1) / segs * 0.75), 4, grey, grey, 0.85, 0);
        if (load && dir[1] / dl < 0.93) { const q = 0.03 + rr * (1.5 - 0.3 * s), up = (v) => [v[0], v[1] + q * 0.75, v[2]]; tube(B, up(c), up(e), q * (s ? 1 : 0.7), q * (s === segs - 1 ? 0.45 : 0.95), 5, SNOWC, SNOWC, 1, 0); }
        const fans = s ? 3 : 1; for (let k = 0; k < fans; k++) spray(e, a + (r() - 0.5) * 2.1, L * (0.42 + r() * 0.24), 0.42 + r() * 0.75);
        c = e; dir = [dir[0] + (r() - 0.5) * 0.4, dir[1] - 0.12 + (r() - 0.5) * 0.2, dir[2] + (r() - 0.5) * 0.4];
      }
      spray(c, a, L * 0.62, 0.6);
    }
  };
  const spray = (o, a, L, up) => { // curved card of fine twigs, two crossed
    const dl = Math.hypot(1, up), d = [Math.cos(a) / dl, up / dl, Math.sin(a) / dl], roll = r() * 3.14;
    for (const k of [0, 1.57]) { const ph = roll + k, s1 = [-Math.sin(a), 0, Math.cos(a)], s2 = [-Math.cos(a) * d[1], Math.hypot(d[0], d[2]), -Math.sin(a) * d[1]], sd = s1.map((v, q) => v * Math.cos(ph) + s2[q] * Math.sin(ph)), s = B.p.length / 3, W = L * 0.5;
      for (let q = 0; q <= 2; q++) { const t = q / 2, c = o.map((v, w) => v + d[w] * L * t - (w === 1 ? 0.16 * L * t * t : 0)); for (const e of [-1, 1]) B.v(c.map((v, w) => v + sd[w] * e * W), [d[0] * 0.6 + sd[0] * e * 0.4, 0.7, d[2] * 0.6 + sd[2] * e * 0.4], [1, 1, 1], 0.95, 0.75 + e * 0.245, 0.004 + 0.94 * t, 0.2 + t); }
      for (let q = 0; q < 2; q++) { const z = s + q * 2; B.quad(z, z + 1, z + 3, z + 2); } }
  };
  if (seed % 3 === 2) { trunk(0.1, 0, 12, 0.15, 1.0, 0.3); trunk(-0.12, 0.05, 10.6, 0.13, -1.1, -0.4); } else trunk(0, 0, H, 0.17, r() * 1.2 - 0.6, r() * 1.2 - 0.6);
  return B.geometry();
}

export const TREE_W = 3.75, TREE_H = 14.6;
const TREE_LIGHT = /* glsl */ `
vec3 shadeTree(vec3 alb, float snow, vec3 n, float ao, vec3 wp, float up, float treeH){ vec3 SC,SD; key(wp,up,SC,SD); 
  vec3 V=normalize(uCam-wp); float vis=sunVis(wp,n,up); vec2 oe=coreUV(wp.xz); oe=min(oe,1.-oe); if(min(oe.x,oe.y)<0.) vis*=.35+.4*sat(up/10.); float ndl=dot(n,SD);
  vec3 wrap=mix(vec3(.18),vec3(.16,.20,.30),snow); vec3 d=max((ndl+wrap)/(1.+wrap),0.);
  vec2 uv=coreUV(wp.xz); float dens=texture(tSnow,clamp(uv,0.,1.)).a; float deep=mix(1.,.42+.58*sat(up/9.),dens);
  vec3 amb=mix(uGroundAmb*1.15,uSkyAmb,n.y*.5+.5)*deep; if(uWx.z>.5) amb+=SC*.07;
  vec3 c=alb*(SC*d*vis+amb)*ao;
  float back=pow(sat(dot(-V,SD)),4.); c+=SC*vis*back*(.10+.22*snow)*alb*(1.-.5*ao)*vec3(1.,.92,.8);
  return c;
}`;

export class Trees {
  constructor(U, forest, q, renderer, outer, load = 0) {
    this.outer = outer;
    this.U = U; this.forest = forest; this.q = q; this.group = new THREE.Group(); this.shadowGroup = new THREE.Group();
    this.geo = [fir(1), fir(5), fir(9), birch(3, load), birch(7, load), birch(8, load)]; this.load = load;
    const tex = foliageTexture(); this.tris = this.geo.map((g) => g.index.count / 3);
    this.bake(renderer, tex); this.meshes(tex); this.billboards();
  }
  bake(renderer, tex) {
    const cw = this.q.treeTex, ch = cw * 2, A = (this.angles = 8);
    const rt = (this.atlas = new THREE.WebGLRenderTarget(cw * A, ch * 6, { count: 2, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter })); rt.textures.forEach((t) => (t.anisotropy = 4));
    const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { tFol: { value: tex }, tNoise: this.U.tNoise, uLoad: { value: this.load } },
      vertexShader: `in vec4 aCol; in vec3 aUv; out vec3 vN,vP; out vec4 vC; out vec3 vU; void main(){ vN=normal; vC=aCol; vU=aUv; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `precision highp float; in vec3 vN,vP; in vec4 vC; in vec3 vU; uniform sampler2D tFol,tNoise; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
        ${TREE_ALB} void main(){ vec3 a; float s; vec3 n=normalize(vN); treeAlbedo(a,s,n); o0=vec4(sqrt(a),1.); o1=vec4(n*.5+.5,vC.a*.86+s*.12); }` });
    const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-TREE_W, TREE_W, TREE_H, -0.4, 0.1, 40), old = renderer.getRenderTarget(), oc = renderer.getClearColor(new THREE.Color()), oa = renderer.getClearAlpha();
    renderer.setRenderTarget(rt); renderer.setClearColor(new THREE.Color(0.8, 0.84, 0.87), 0); rt.scissorTest = false; rt.viewport.set(0, 0, cw * A, ch * 6); renderer.setRenderTarget(rt); renderer.clear(); const ac = renderer.autoClear; renderer.autoClear = false;
    this.geo.forEach((g, k) => { const m = new THREE.Mesh(g, mat); scene.add(m); for (let a = 0; a < A; a++) { const t = (a / A) * Math.PI * 2; cam.position.set(Math.cos(t) * 20, 1.2, Math.sin(t) * 20); cam.lookAt(0, 0, 0); cam.position.y = 1.2; rt.viewport.set(a * cw, k * ch, cw, ch); renderer.setRenderTarget(rt); renderer.render(scene, cam); } scene.remove(m); });
    renderer.setRenderTarget(old); renderer.autoClear = ac; renderer.setClearColor(oc, oa); mat.dispose();
  }
  meshes(tex) {
    const max = (this.maxNear = 420), Uu = { ...this.U, tFol: { value: tex }, uLoad: { value: this.load }, uLod: { value: new THREE.Vector2(this.q.treeNear, this.q.treeNear + 6) }, uSubject: { value: (this.subject = new THREE.Vector3(1e5, 0, 0)) } }; this.uLod = Uu.uLod;
    const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: Uu,
      vertexShader: COMMON + `uniform vec2 uLod; in vec4 aCol, iA; in vec3 aUv; in vec2 iB; out vec3 vN,vP,vW; out vec4 vC; out vec3 vU; out vec2 vL;
        void main(){ float c=cos(iB.x), s=sin(iB.x); mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c); vP=position; vec3 p=position; float sw=aUv.z*step(0.,aUv.z)*(aUv.z<1.9?1.:0.); p.xz+=sw*.035*vec2(sin(uTime*1.3+iA.x+p.y),cos(uTime*1.1+iA.z)); vW=R*p*iA.w+iA.xyz-vec3(0.,.35*iA.w,0.); vN=R*normal; vC=aCol; vU=aUv; vL=vec2(1.-smoothstep(uLod.x,uLod.y,distance(iA.xyz,uCam)),iA.y); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
      fragmentShader: COMMON + SHADOW + `in vec3 vN,vP,vW; in vec4 vC; in vec3 vU; in vec2 vL; uniform sampler2D tFol; uniform vec3 uSubject; out vec4 o; ${TREE_ALB} ${TREE_LIGHT}
        void main(){ float dn=hash12(gl_FragCoord.xy); if(dn>vL.x) discard; float bq=clamp(texture(tNoise,vP.xz*.31+vP.y*vec2(.17,.23)).b*1.5-.25,.02,.98); if(bq>smoothstep(1.,2.6,distance(vW,uCam))) discard;
          vec3 cs=uSubject-uCam; float cl=length(cs); cs/=cl; float ct=dot(vW-uCam,cs); if(ct>0.&&ct<cl-.4){ float off=length(vW-uCam-cs*ct); if(bq>smoothstep(.75,2.,off)) discard; } vec3 a; float s; vec3 n=normalize(vN); treeAlbedo(a,s,n); if(vU.y<.93&&vU.y>.05||vU.z>.001) { if(dot(n,uCam-vW)<0.) n=normalize(n+normalize(uCam-vW)*.6); }
          o=vec4(aerial(shadeTree(a,s,n,vC.a,vW,vW.y-vL.y,14.),vW),1.); }` });
    this.near = this.geo.map((g) => { const ig = new THREE.InstancedBufferGeometry(); ig.index = g.index; for (const k in g.attributes) ig.setAttribute(k, g.attributes[k]); const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); ig.setAttribute('iA', a); ig.setAttribute('iB', b); ig.instanceCount = 0; const m = new THREE.Mesh(ig, mat); m.frustumCulled = false; this.group.add(m); return { ig, a, b }; });
  }
  billboards() {
    const map = new Map(), put = (D, C, tag) => { for (let o = 0; o < D.length; o += 6) { const k = tag + Math.floor(D[o] / C) + ',' + Math.floor(D[o + 2] / C); if (!map.has(k)) map.set(k, { D, list: [], out: !!tag }); map.get(k).list.push(o); } };
    put(this.forest.data, 180, ''); if (this.outer) put(this.outer, 400, 'o');
    const base = new THREE.PlaneGeometry(1, 1), u = { ...this.U, tA: { value: this.atlas.textures[0] }, tB: { value: this.atlas.textures[1] }, uLod: this.uLod };
    const VS = (shadow) => COMMON + `uniform vec2 uLod; uniform vec3 uFwd; in vec4 iA; in vec2 iB; out vec3 vW; out vec2 vUv; out vec4 vX; flat out vec2 vCell; flat out vec2 vR;
      void main(){ vec3 b=iA.xyz-vec3(0.,.35*iA.w,0.); float s=iA.w; vec3 to=${shadow ? 'uSun' : 'uCam-b'}; float d=distance(uCam,iA.xyz); vec2 h=normalize(to.xz); vec3 rt=vec3(-h.y,0.,h.x); vec2 q=position.xy+vec2(0.,.5);
        float W=${TREE_W.toFixed(2)}, H=${(TREE_H + 0.4).toFixed(2)}; vW=b+rt*(-q.x)*2.*W*s+vec3(0.,(q.y*H-.4)*s,0.); 
        float a=atan(h.y,h.x)+iB.x; a=mod(a/6.28318*8.,8.); float f=fract(a); vCell=vec2(floor(a),f); vUv=vec2(q.x+.5,q.y); vR=vec2(iB.x,iB.y); vX=vec4(${shadow ? '0.' : '1.-smoothstep(uLod.x,uLod.y,d)'},iA.y,d,s);
        gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); ${shadow ? '' : 'if(d<uLod.x) gl_Position=vec4(2.,2.,2.,1.);'} }`;
    const cell = `uniform sampler2D tA,tB; in vec3 vW; in vec2 vUv; in vec4 vX; flat in vec2 vCell; flat in vec2 vR; vec2 cuv(float k){ return vec2((mod(vCell.x+k,8.)+clamp(vUv.x,.004,.996))/8.,(vR.y+clamp(vUv.y,.003,.997))/6.); }`;
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: u, vertexShader: VS(false),
      fragmentShader: COMMON + SHADOW + cell + TREE_LIGHT + `out vec4 o; void main(){ float dn=hash12(gl_FragCoord.xy); if(dn<vX.x) discard; float k=step(.5,vCell.y); vec2 uv=cuv(k); vec4 a=texture(tA,uv); float cut=mix(.42,.22,sat(vX.z/500.)); if(a.a<cut) discard; vec4 b=texture(tB,uv); vec3 alb=a.rgb/max(a.a,.3); alb*=alb; vec3 n=b.xyz/max(a.a,.3)*2.-1.; float c=cos(vR.x), s=sin(vR.x); n=normalize(mat3(c,0.,-s,0.,1.,0.,s,0.,c)*n+1e-4); float up=vW.y-vX.y; float snow=smoothstep(.35,.7,alb.g);
        o=vec4(aerial(shadeTree(alb,snow,n,min(b.a/max(a.a,.3),1.),vW,up,14.),vW),1.); }` });
    this.smat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: u, vertexShader: VS(true), fragmentShader: COMMON + cell + `out vec4 o; void main(){ if(texture(tA,cuv(step(.5,vCell.y))).a<.4) discard; o=vec4(1.); }` });
    this.chunks = [];
    for (const { D: d, list, out } of map.values()) {
      const n = list.length, a = new Float32Array(n * 4), b = new Float32Array(n * 2); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
      list.forEach((o, k) => { a.set([d[o], d[o + 1], d[o + 2], d[o + 3]], k * 4); b.set([d[o + 5], d[o + 4]], k * 2); x0 = Math.min(x0, d[o]); x1 = Math.max(x1, d[o]); y0 = Math.min(y0, d[o + 1]); y1 = Math.max(y1, d[o + 1]); z0 = Math.min(z0, d[o + 2]); z1 = Math.max(z1, d[o + 2]); });
      const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 2)); g.instanceCount = n;
      const c = new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2 + 7, (z0 + z1) / 2); g.boundingSphere = new THREE.Sphere(c, Math.hypot(x1 - x0, y1 - y0 + 18, z1 - z0) / 2 + 4);
      const m = new THREE.Mesh(g, this.mat), sm = new THREE.Mesh(g, this.smat); this.group.add(m); sm.visible = false; if (!out) this.shadowGroup.add(sm); this.chunks.push({ m, sm, c, r: g.boundingSphere.radius, n, full: n });
    }
    this.last = new THREE.Vector3(1e9, 0, 0);
  }
  // darkens the static shade map with every tree's long shadow
  stampGeometry() {
    const F = this.forest, a = new Float32Array(F.n * 4), b = new Float32Array(F.n); for (let i = 0; i < F.n; i++) { a.set([F.data[i * 6], F.data[i * 6 + 1], F.data[i * 6 + 2], F.data[i * 6 + 3]], i * 4); b[i] = F.data[i * 6 + 4]; }
    const base = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iK', new THREE.InstancedBufferAttribute(b, 1)); g.instanceCount = F.n; return g;
  }
  update(cam) {
    for (const c of this.chunks) { const d = Math.hypot(c.c.x - cam.x, c.c.z - cam.z); c.sm.visible = d < c.r + 130; c.m.visible = d - c.r < this.q.treeFar; }
    if (this.last.distanceToSquared(cam) < 2.2) return; this.last.copy(cam);
    const cnt = [0, 0, 0, 0, 0, 0], d = this.forest.data, R = this.uLod.value.y + 3;
    this.forest.each(cam.x, cam.z, R, (i) => { const o = i * 6, k = d[o + 4], n = this.near[k]; if (cnt[k] >= this.maxNear || Math.hypot(d[o] - cam.x, d[o + 2] - cam.z) > R) return; const j = cnt[k]++; n.a.array.set([d[o], d[o + 1], d[o + 2], d[o + 3]], j * 4); n.b.array.set([d[o + 5], 0], j * 2); });
    this.near.forEach((n, k) => { n.ig.instanceCount = cnt[k]; n.a.needsUpdate = n.b.needsUpdate = true; }); this.nearCount = cnt.reduce((a, b) => a + b);
  }
}
const TREE_ALB = /* glsl */ `
uniform float uLoad;
void treeAlbedo(out vec3 a, out float snow, inout vec3 n){
  vec4 t=texture(tFol,vec2(vU.x,1.-vU.y*0.-0.)*0.+vec2(vU.x,vU.y)); 
  bool solid=vC.r<.99; if(!solid&&t.a<.38) discard;
  a=solid?vC.rgb:t.rgb*vec3(.92); snow=solid?step(.85,vC.r):smoothstep(.35,.6,t.g); if(!solid&&uLoad>0.){ float k=uLoad*(vU.x>.5?.62:.34)*smoothstep(-.2,.7,n.y+.7*(texture(tNoise,vP.xz*.6+vP.y*.3).b-.3)); a=mix(a,vec3(.88,.91,.95),k); snow=max(snow,k); }
  if(vU.z>1.9){ // birch bark: dark lenticels and peeling bands
    vec2 q=vec2(atan(vN.z,vN.x)*.35,vP.y); float k=texture(tNoise,q*vec2(.22,.85)).b; float m=smoothstep(.60,.67,k)+smoothstep(.62,.70,texture(tNoise,q*vec2(.09,2.2)).b)*.7; a=mix(a,vec3(.10,.09,.085),sat_(m)*.85); a*=.88+.24*texture(tNoise,q*3.).b; }
  float cap=smoothstep(.45-.30*uLoad,.8-.25*uLoad,n.y+.25*(texture(tNoise,vP.xz*.4+vP.y*.13).b-.5)); if(solid&&snow<.5){ a=mix(a,vec3(.90,.93,.96),cap); snow=max(snow,cap); }
  if(snow>.5&&solid){ vec3 q=texture(tNoise,vP.xz*.35+vP.y*.21).rgb-.5; vec3 q2=texture(tNoise,vP.zx*1.3+vP.y*.6).rgb-.5; n=normalize(n+vec3(q.x,0.,q.y)*1.1+vec3(q2.x,q2.z*.5,q2.y)*.7); a*=.90+.22*(q.b+.5); }
}`.replace('sat_(m)', 'clamp(m,0.,1.)').replace('vec2(vU.x,1.-vU.y*0.-0.)*0.+vec2(vU.x,vU.y)', 'vU.xy');
