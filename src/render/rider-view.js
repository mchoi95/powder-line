// Draws the rider and equipment. Colours are painted in bind space so seams stay crisp.
import * as THREE from 'three';
import { COMMON, SHADOW } from './glsl.js';
import { Pose } from './pose.js';
const v = (x) => ({ value: x });
async function loadBin(url) {
  const b = await (await fetch(url)).arrayBuffer(), n = new DataView(b).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = 4 + n, out = {};
  for (const m of meta) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(b, o + m.pos, m.n * 3), 3)); g.setAttribute('aN', new THREE.BufferAttribute(new Int8Array(b, o + m.nor, m.n * 4), 4)); g.setAttribute('aI', new THREE.BufferAttribute(new Uint8Array(b, o + m.si, m.n * 4), 4)); g.setAttribute('aW', new THREE.BufferAttribute(new Uint8Array(b, o + m.sw, m.n * 4), 4)); g.setIndex(new THREE.BufferAttribute(m.n > 65535 ? new Uint32Array(b, o + m.idx, m.t) : new Uint16Array(b, o + m.idx, m.t), 1)); out[m.name] = g; } return out;
}
// lathe-like strip builder for skis and board
function plank({ L, tip, waist, tail, th, rise, riseT, seg = 48, twin }) {
  const p = [], n = [], u = [], idx = [], half = (z) => { const k = z / (L / 2), a = Math.abs(k), end = z < 0 ? tip : tail; let w = waist + (end - waist) * Math.pow(Math.min(1, a / 0.86), 1.9); const c = twin ? 0.80 : z < 0 ? 0.90 : 0.965; if (a > c) { const q = Math.min(1, (a - c) / (1 - c)); w *= Math.sqrt(Math.max(0, 1 - q ** (twin ? 2.1 : 2.3))); } return Math.max(w / 2, 0.0015); };
  const y = (z) => { const k = z / (L / 2), a = Math.abs(k), s = z < 0 ? 0.78 : twin ? 0.78 : 0.93, r = z < 0 ? rise : riseT; return a > s ? r * ((a - s) / (1 - s)) ** 1.8 : 0; };
  const add = (x, yy, z, nx, ny, nz, uu) => { p.push(x, yy, z); n.push(nx, ny, nz); u.push(uu, z); return p.length / 3 - 1; };
  let prev = null; for (let i = 0; i <= seg; i++) { const t = -1 + (2 * i) / seg, z = Math.sign(t) * (1 - (1 - Math.abs(t)) ** 1.35) * (L / 2), w = half(z), h = y(z), T = th * (0.55 + 0.45 * (1 - Math.abs(t) ** 3)); const c = [add(-w, h + T, z, 0, 1, 0, -1), add(w, h + T, z, 0, 1, 0, 1), add(w, h + T, z, 1, 0.2, 0, 2), add(w, h, z, 1, -0.2, 0, 2.2), add(w, h, z, 0, -1, 0, 3), add(-w, h, z, 0, -1, 0, 3), add(-w, h, z, -1, -0.2, 0, 2.2), add(-w, h + T, z, -1, 0.2, 0, 2)]; if (prev) for (let k = 0; k < 8; k += 2) { idx.push(prev[k], c[k], prev[k + 1], prev[k + 1], c[k], c[k + 1]); } prev = c; }
  return { p, n, u, idx };
}
function box(G, c, h, col, bev = 0.004) { const s = G.p.length / 3, g = new THREE.BoxGeometry(h[0] * 2, h[1] * 2, h[2] * 2), P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { G.p.push(P.getX(i) + c[0], P.getY(i) + c[1], P.getZ(i) + c[2]); G.n.push(N.getX(i), N.getY(i), N.getZ(i)); G.u.push(col, P.getZ(i) + c[2]); } for (const i of g.index.array) G.idx.push(i + s); void bev; }
function cyl(G, a, b, ra, rb, col, k = 10) { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), g = new THREE.CylinderGeometry(rb, ra, l, k, 1), M = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); g.applyMatrix4(M); const s = G.p.length / 3; G.p.push(...g.attributes.position.array); G.n.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) G.u.push(col, g.attributes.position.getZ(i)); for (const i of g.index.array) G.idx.push(i + s); }
const geo = (G) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(G.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(G.n, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(G.u, 2)); g.setIndex(G.idx); return g; };
// colour codes in aU.x: <1.5 top sheet, 2 sidewall/edge, 3 base, 10 black, 11 metal, 12 accent, 13 dark grey
function skiGeo() { const G = plank({ L: 1.74, tip: 0.126, waist: 0.088, tail: 0.113, th: 0.019, rise: 0.075, riseT: 0.018 }); box(G, [0, 0.026, -0.02], [0.036, 0.008, 0.19], 13); box(G, [0, 0.043, -0.225], [0.032, 0.022, 0.032], 10); box(G, [0, 0.052, 0.155], [0.03, 0.03, 0.036], 10); box(G, [0, 0.074, 0.178], [0.012, 0.008, 0.045], 12); return geo(G); }
function boardGeo() { const G = plank({ L: 1.56, tip: 0.298, waist: 0.254, tail: 0.298, th: 0.011, rise: 0.055, riseT: 0.055, twin: 1 }); for (const [z, a] of [[-0.265, 0.3], [0.265, -0.1]]) { box(G, [0, 0.016, z], [0.105, 0.008, 0.055], 10); const hb = [[-0.115, 0.018, z - 0.045], [-0.105, 0.2, z - 0.035]], s = Math.sin(a) * 0; void s; cyl(G, [-0.1, 0.02, z - 0.055], [-0.06, 0.2, z - 0.04], 0.011, 0.009, 10); cyl(G, [-0.1, 0.02, z + 0.055], [-0.06, 0.2, z + 0.04], 0.011, 0.009, 10); void hb; box(G, [-0.092, 0.12, z], [0.009, 0.085, 0.045], 12); box(G, [0.055, 0.1, z], [0.03, 0.006, 0.062], 10); box(G, [0.105, 0.055, z], [0.022, 0.006, 0.058], 10); } return geo(G); }
function poleGeo() { const G = { p: [], n: [], u: [], idx: [] }; cyl(G, [0, 0.06, 0], [0, -0.1, 0], 0.0155, 0.017, 10); cyl(G, [0, 0.05, 0], [0, 0.072, 0], 0.019, 0.015, 10); cyl(G, [0, -1.1, 0], [0, -0.09, 0], 0.0058, 0.0085, 11, 8); cyl(G, [0, -1.045, 0], [0, -1.055, 0], 0.036, 0.03, 10, 14); cyl(G, [0, -1.15, 0], [0, -1.09, 0], 0.002, 0.006, 11, 6); return geo(G); }

const LIT = /* glsl */ `
vec3 lit(vec3 alb, vec3 n, vec3 wp, float ao, float rough, float spec, float fuzz){ vec3 SC,SD; key(wp,1.,SC,SD); 
  vec3 V=normalize(uCam-wp), H=normalize(V+SD); float ndl=dot(n,SD), vis=sunVis(wp,n,1.), nv=sat(dot(n,V));
  vec3 c=alb*(SC*(max(ndl,0.)*.92+.08*sat(ndl+.35))*vis+mix(uGroundAmb*1.9+SC*.10,uSkyAmb,n.y*.5+.5)*ao); // snow bounce from below
  float a=rough*rough, nh=sat(dot(n,H)), d=nh*nh*(a*a-1.)+1.; c+=SC*vis*sat(ndl)*spec*min(a*a/(3.14*d*d),6.);
  c+=skyColor(reflect(-V,n)*vec3(1.,1.,1.))*spec*pow(1.-nv,4.)*ao*.8; c+=fuzz*alb*pow(1.-nv,2.5)*(uSkyAmb+SC*vis*.35)*ao; return c; }`;

export class RiderView {
  static async load(U, url) { return new RiderView(U, await loadBin(url)); }
  constructor(U, g) {
    this.pose = new Pose(); this.group = new THREE.Group(); this.shadow = new THREE.Group(); this.meshes = {}; const depth = { glslVersion: THREE.GLSL3, fragmentShader: 'precision highp float; out vec4 o; void main(){ o=vec4(1.); }', side: THREE.DoubleSide };
    this.u = { ...U, uB: v(this.pose.m), uFlap: v(0), uWind: v(new THREE.Vector3()), uSnowy: v(0), uPart: v(0) };
    const SK = `in vec4 aN, aI, aW; uniform mat4 uB[17]; uniform float uFlap, uPart; uniform vec3 uWind; out vec3 vW,vN,vB; out float vA;
      void main(){ vec3 p=position/16384.; vB=p; vA=(aN.w+128.)/255.; vec3 n=normalize(aN.xyz); ivec4 I=ivec4(aI); vec4 w=aW/255.; mat4 M=uB[I.x]*w.x+uB[I.y]*w.y+uB[I.z]*w.z+uB[I.w]*w.w; vec4 q=M*vec4(p,1.); vec3 N=normalize(mat3(M)*n);
        if(uPart<1.5){ float hem=smoothstep(1.02,.8,p.y)*step(abs(p.x),.3), sl=smoothstep(.24,.5,abs(p.x))*.75, cuff=uPart>.5?smoothstep(.62,.2,p.y):0., hood=smoothstep(.09,.17,p.z)*smoothstep(1.4,1.47,p.y); float m=uPart>.5?cuff*.7:max(max(hem*1.25,sl),max(hood*.9,.22));
          float ph=uTime*(15.+uFlap*26.); float a=sin(p.y*34.+p.x*21.-ph)*.5+sin(p.y*19.-p.z*31.+ph*.73+p.x*13.)*.35+sin(p.x*47.+p.z*40.+ph*1.31)*.25; q.xyz+=N*a*m*uFlap*.0145+uWind*m*(.35+.25*a)*uFlap; N=normalize(N+cross(N,vec3(.3,1.,.2))*a*m*uFlap*.30); }
        vW=q.xyz; vN=N; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
    const FS = COMMON + SHADOW + LIT + `in vec3 vW,vN,vB; in float vA; uniform float uPart,uSnowy; out vec4 o;
      float ln(float x,float w){ float a=fwidth(x); return 1.-smoothstep(w-a,w+a,abs(x)); }
      void main(){ vec3 n=normalize(vN), a; float ro=.62, sp=.05, fz=.5; vec3 b=vB; float ax=abs(b.x); int P=int(uPart+.5); vec3 t1=texture(tNoise,vec2(b.x+b.z*.7,b.y)*3.1).rgb-.5, t2=texture(tNoise,vec2(b.x-b.z,b.y+b.z)*17.).rgb-.5;
        if(P==0){ // shell jacket: persimmon body, ink yoke and side panels
          vec3 main_=vec3(.72,.150,.028), ink=vec3(.018,.030,.052); float al=length(b.xy-vec2(.185*sign(b.x),1.435)); float yoke=b.y-(1.355-.055*smoothstep(0.,.2,ax)+.03*step(b.z,0.)); float w=fwidth(b.y)*1.2; float ink_=smoothstep(-w,w,yoke)*step(ax,.6); float side=smoothstep(-w,w,ax-(.150+.018*sin(b.y*9.)))*step(ax,.24)*step(b.y,1.30)*smoothstep(.09,.03,abs(b.z-.012)); ink_=max(ink_*step(al,.17+.0*b.z)+ink_*step(.17,al)*step(b.y,0.),side);
          a=mix(main_,ink,ink_); float cuff=smoothstep(.525,.531,ax); a=mix(a,ink*1.2,cuff);
          float seam=ln(yoke,.0016)*step(al,.17)+ln(ax-.0,.0022)*step(0.,-b.z)+ln(b.y-.862,.0014)*step(ax,.3)+ln(b.y-.845,.0014)*step(ax,.3); a*=1.-.45*sat(seam); a=mix(a,vec3(.75,.78,.8),ln(b.y-1.300,.0024)*step(ax,.055)*step(0.,b.z)); // reflective tab
          n=normalize(n+t1*.20+t2*.07); ro=.55; sp=.045; }
        else if(P==1){ a=vec3(.052,.058,.066); float s=ln(b.z-.02+.02*sin(b.y*7.),.0016)*step(.13,ax); a*=1.-.5*s; a=mix(a,vec3(.72,.150,.028)*.8,ln(b.z-.045,.0035)*step(.13,ax)*step(b.y,.80)*step(.56,b.y)); float seat=smoothstep(.93,.90,b.y)*0.; a*=1.-seat; n=normalize(n+t1*.22+t2*.08); ro=.66; sp=.035; }
        else if(P==2){ a=vec3(.70,.69,.66); float band=ln(ax-.036,.0085)*step(1.69,b.y); a=mix(a,vec3(.02,.03,.05),band*.0+smoothstep(1.632,1.628,b.y)); ro=.34; sp=.055; fz=0.; n=normalize(n+t2*.02); }
        else if(P==3){ float strap=step(-.07,b.z); a=mix(vec3(.02),vec3(.016,.024,.04),strap); if(strap>.5){ float y=b.y-(1.668+.02*smoothstep(0.,.14,b.z)); a=mix(a,vec3(.02,.36,.40),ln(y,.0055)); a=mix(a,vec3(.6),ln(ax,.011)*step(.05,b.z)*.35); a*=.85+.3*step(.5,fract((b.x+b.z)*210.)); } else if(abs(b.y-1.664)<.036&&ax<.092&&n.z*0.<1.){ a=vec3(.05,.02,.01); ro=.12; sp=.6; fz=0.; } }
        else if(P==4){ a=vec3(.03,.26,.30); a*=.72+.5*step(.5,fract(b.y*46.)); a*=.86+.28*step(.5,fract(b.x*230.+b.z*170.)); ro=.9; sp=.0; fz=1.3; }
        else { a=vec3(.030,.032,.036); ro=.58; sp=.06; float k=length(b-vec3(.6*sign(b.x),1.03,0.)); a=mix(a,vec3(.72,.150,.028)*.8,ln(k-.045,.006)); n=normalize(n+t1*.12+t2*.10); }
        float dust=uSnowy*smoothstep(.62-.5*uSnowy,1.05-.4*uSnowy,n.y*.55+.5*texture(tNoise,b.xy*2.3+b.z).b+.25*texture(tNoise,b.xy*9.+b.z*4.).b); if(P==3) dust*=.3; a=mix(a,vec3(.86,.89,.93),sat(dust)*.92); ro=mix(ro,.8,dust);
        o=vec4(aerial(lit(a,n,vW,vA*vA,ro,sp,fz),vW),1.); }`;
    const part = { jacket: 0, pants: 1, helmet: 2, goggles: 3, buff: 4, glovesR: 5, glovesL: 5 };
    for (const [k, id] of Object.entries(part)) { const u = { ...this.u, uPart: v(id) }, m = new THREE.Mesh(g[k], new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: COMMON + SK, fragmentShader: FS })), s = new THREE.Mesh(g[k], new THREE.ShaderMaterial({ ...depth, uniforms: u, vertexShader: COMMON + SK })); m.frustumCulled = s.frustumCulled = false; this.group.add(m); this.shadow.add(s); }
    // rigid pieces
    const RV = (bin) => COMMON + `${bin ? 'in vec4 aN;' : 'in vec2 aU;'} uniform mat4 uM; uniform float uFlex; out vec3 vW,vN,vB; out vec2 vU; out float vA; void main(){ vec3 p=position${bin ? '/16384.' : ''}; vB=p; ${bin ? 'vA=(aN.w+128.)/255.; vU=vec2(20.,0.); vec3 n=normalize(aN.xyz);' : 'vA=1.; vU=aU; vec3 n=normalize(normal);'} p.y+=uFlex*p.z*p.z*1.35; n=normalize(n-vec3(0.,0.,2.7*uFlex*p.z)*n.y); vW=(uM*vec4(p,1.)).xyz; vN=mat3(uM)*n; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
    const RF = COMMON + SHADOW + LIT + `in vec3 vW,vN,vB; in vec2 vU; in float vA; uniform float uKind,uSnowy; out vec4 o; void main(){ vec3 n=normalize(vN), a=vec3(.03); float ro=.4, sp=.06, c=vU.x, z=vU.y; vec3 per=vec3(.72,.150,.028), teal=vec3(.02,.30,.34), bone=vec3(.74,.72,.67), ink=vec3(.018,.028,.05);
        if(c<1.5){ if(uKind<.5){ a=ink; float d=z+c*.055; a=mix(a,per,step(.36,abs(d))*step(abs(d),.60)); a=mix(a,bone,step(.60,abs(d))*step(abs(d),.625)); a=mix(a,teal,step(.625,abs(d))); }
            else { float r=length(vec2(c*.127,z*.62+.12)); a=bone; a=mix(a,per,step(r,.21)); a=mix(a,ink,step(.0,sin(c*2.2+z*7.)*.09+z-.22)); a=mix(a,teal,step(.0,sin(c*2.2+z*7.+.7)*.09+z-.36)); } ro=.22; sp=.08; }
        else if(c<2.6){ a=c>2.1?vec3(.55):vec3(.05); ro=.3; sp=.5; } else if(c<5.){ a=uKind<.5?vec3(.05,.055,.06):per*.9; ro=.3; sp=.08; } else if(c<10.5){ a=vec3(.022); ro=.45; } else if(c<11.5){ a=vec3(.42,.44,.46); ro=.3; sp=.45; } else if(c<12.5){ a=per; } else if(c<13.5) a=vec3(.09); else { a=uKind<.5?mix(vec3(.60,.59,.56),vec3(.03),smoothstep(-.085,-.088,vB.y)):mix(vec3(.10,.095,.09),vec3(.42,.38,.32),smoothstep(-.10,-.104,vB.y)); if(uKind<.5) a=mix(a,vec3(.05),step(.053,vB.x)*.9); ro=.42; }
        float dust=uSnowy*smoothstep(.55-.35*uSnowy,.95,n.y*.6+.6*texture(tNoise,vB.xz*1.7).b); a=mix(a,vec3(.88,.91,.95),sat(dust)); ro=mix(ro,.85,dust); o=vec4(aerial(lit(a,n,vW,vA*vA,ro,sp,0.),vW),1.); }`;
    const rigid = (geom, key, kind, bin) => { const u = { ...this.u, uM: v(this.pose.gear[key]), uFlex: v(0), uKind: v(kind) }, o = { glslVersion: THREE.GLSL3, uniforms: u, vertexShader: RV(bin) }, m = new THREE.Mesh(geom, new THREE.ShaderMaterial({ ...o, fragmentShader: RF, side: THREE.DoubleSide })), s = new THREE.Mesh(geom, new THREE.ShaderMaterial({ ...depth, ...o })); m.frustumCulled = s.frustumCulled = false; this.group.add(m); this.shadow.add(s); return { m, s, u }; };
    const sk = skiGeo(), po = poleGeo(); this.kit = { ski: [rigid(sk, 'skiR', 0), rigid(sk, 'skiL', 0), rigid(po, 'poleR', 0), rigid(po, 'poleL', 0), rigid(g.bootSki, 'bootR', 0, 1), rigid(g.bootSki, 'bootL', 0, 1)], board: [rigid(boardGeo(), 'board', 1), rigid(g.bootBoard, 'bootR', 1, 1), rigid(g.bootBoard, 'bootL', 1, 1)] };
    this.setGear('ski');
  }
  setGear(k) { this.kind = k; for (const [n, l] of Object.entries(this.kit)) l.forEach((o) => (o.m.visible = o.s.visible = n === k)); this.pose = Object.assign(new Pose(), { m: this.pose.m, gear: this.pose.gear }); }
  update(R, dt, terrain) {
    this.pose.update(R, dt, this.kind, terrain); const s = Math.hypot(R.vx, R.vy, R.vz); this.u.uFlap.value = THREE.MathUtils.clamp((s - 3) / 20, 0, 1.15); this.u.uWind.value.set(-R.vx, -R.vy * 0.5 + 0.4, -R.vz).multiplyScalar(0.0016);
    const pw = R.surf.powder || 0, t = R.mode === 'fall' ? 0.6 : R.mode === 'up' ? 0.5 : pw > 0.2 ? 0.34 : 0.1, k = this.u.uSnowy; k.value += (t - k.value) * dt * (R.mode === 'fall' ? 3 : t > k.value ? 0.25 : 0.09); this.kit[this.kind].slice(0, this.kind === 'ski' ? 2 : 1).forEach((o) => (o.u.uFlex.value = this.pose.s.flex.x));
  }
}
