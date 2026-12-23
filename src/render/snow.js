// Snow surface: a clipmap that follows the rider, plus the mountains beyond.
import * as THREE from 'three';
import { COMMON, SHADOW, HEIGHT_VS } from './glsl.js';

const SNOW_FS = /* glsl */ `
uniform sampler2D tTrack0, tTrack1; uniform vec4 uTrack; // centre xz, size0, size1
uniform float uGlint; uniform vec4 uRider, uBase; // centre of the base area and the direction it is groomed in
vec3 trackAt(vec2 xz, out vec2 g){ // depth, pile, churn and its gradient
  vec2 d=abs(xz-uTrack.xy); float m=max(d.x,d.y); g=vec2(0.);
  if(m<uTrack.z*.47){ vec2 uv=xz/uTrack.z; float e=1./2048., s=uTrack.z*e; vec3 c=texture(tTrack0,uv).rgb;
    vec3 a=texture(tTrack0,uv+vec2(e,0)).rgb-texture(tTrack0,uv-vec2(e,0)).rgb,b=texture(tTrack0,uv+vec2(0,e)).rgb-texture(tTrack0,uv-vec2(0,e)).rgb;
    g=vec2(a.g-a.r,b.g-b.r)/(2.*s); return c; }
  if(m<uTrack.w*.47){ vec2 uv=xz/uTrack.w; float e=1./2048., s=uTrack.w*e; vec3 c=texture(tTrack1,uv).rgb;
    vec3 a=texture(tTrack1,uv+vec2(e,0)).rgb-texture(tTrack1,uv-vec2(e,0)).rgb,b=texture(tTrack1,uv+vec2(0,e)).rgb-texture(tTrack1,uv-vec2(0,e)).rgb;
    g=vec2(a.g-a.r,b.g-b.r)/(2.*s); return c; }
  return vec3(0.);
}
float glints(vec2 xz, vec3 h, vec3 n, float px){
  // each cell holds one tiny mirror; cell size follows the pixel so sparkle stays pin-sharp
  float lod=max(log2(px*330.),0.), l=floor(lod), f=lod-l, r=0.;
  for(int i=0;i<2;i++){ float s=330.*exp2(-(l+float(i))); vec2 c=floor(xz*s); vec3 k=hash32(c+l*17.+float(i)*17.);
    vec3 m=normalize(n+(k-.5)*1.5); float a=pow(sat(dot(m,h)),900.); vec2 q=fract(xz*s)-.5-(k.xy-.5)*.5; a*=smoothstep(.42,.1,length(q));
    r+=a*(i==0?1.-f:f); }
  return r;
}
vec3 shadeSnow(vec3 wp, vec3 n0, vec4 S, vec4 N, float isCore){ vec3 SC,SD; key(wp,0.,SC,SD); 
  vec3 V=normalize(uCam-wp); float dist=distance(uCam,wp); float px=dist*uPix;
  float groom=S.r, ice=S.g*S.r, pow_=S.b, forest=S.a; vec2 xz=wp.xz;
  vec3 n=n0; vec2 g=vec2(0.); float ao=1., rough=1.;
  // multi-scale relief
  vec3 a=texture(tNoise,xz*.043).rgb-.5, b=texture(tNoise,xz*.21+.3).rgb-.5, c=texture(tNoise,xz*1.35).rgb-.5; vec4 fine=texture(tNoise,xz*6.3);
  float soft=1.-groom;
  g+=a.xy*(.34*soft+.10)+b.xy*(.40*soft+.13)*smoothstep(120.,20.,dist);
  g+=c.xy*(.24*soft+.16*groom)*smoothstep(34.,5.,dist)+(fine.xy-.5)*.26*smoothstep(12.,1.5,dist);
  vec2 tg; vec3 tr=trackAt(xz,tg); float dug=sat(tr.r*9.+tr.b*1.2);
  float cord=0.;
  if(groom>.02&&isCore>.5){
    vec2 uv=coreUV(xz), e=1./uCoreN; float d=N.z; vec2 gd=vec2(texture(tNorm,uv+vec2(e.x,0)).z-texture(tNorm,uv-vec2(e.x,0)).z,texture(tNorm,uv+vec2(0,e.y)).z-texture(tNorm,uv-vec2(0,e.y)).z);
    float slope1=length(gd)/(2.*uCore.w); gd/=max(length(gd),1e-4);
    float bd=distance(xz,uBase.xy), merge=smoothstep(4.,12.,abs(bd-118.)); if(bd<118.){ gd=vec2(-uBase.w,uBase.z); d=dot(xz-uBase.xy,gd); slope1=1.; }
    float keep=merge*(bd<118.?1.:smoothstep(33.,25.,abs(d)))*smoothstep(.72,.9,slope1)*smoothstep(1.3,1.12,slope1)*groom*(1.-ice)*(1.-dug)*(1.-.55*smoothstep(.065,.12,pow_))*(.55+.45*smoothstep(-.12,.1,a.z+b.z*.5));
    float ph=d*6.2832/.072, fw=.072/max(px*2.2,1e-4);
    cord=keep*smoothstep(1.8,4.6,fw); g+=gd*sin(ph+c.z*1.6)*.40*cord; ao-=.10*cord*(.5+.5*cos(ph));
    // machine passes: a low seam every 5.4 m, and each pass brushed slightly differently
    float pass=d/5.4+.12*a.z, pf=fract(pass), id=floor(pass); float seam=exp(-pow((pf-.5)*5.4/.10,2.));
    g+=gd*(pf-.5)*-seam*8.*.22*keep*smoothstep(140.,40.,dist);
    g+=gd*(hash12(vec2(id,3.))-.5)*.07*keep; rough=mix(1.,.86+.2*hash12(vec2(id,9.)),keep);
  }
  g*=1.-.75*ice; g+=ice*(c.xy*.05+b.xy*.03);
  g+=clamp(tg,-1.6,1.6)*.9; g+=(fine.xy-.5)*tr.b*.9*smoothstep(26.,4.,dist)+c.xy*tr.b*.7*smoothstep(60.,10.,dist);
  n=normalize(n-vec3(g.x,0.,g.y));
  float vis=sunVis(wp,n0,0.);
  float ndl=dot(n,SD), ndl0=dot(n0,SD);
  // light bleeds through snow grains: soft terminator, warm edge, blue depths
  vec3 wrap=vec3(.03,.05,.11)*mix(1.,.35,ice); vec3 dif=max((ndl+wrap)/(1.+wrap),0.); dif*=dif*.25+.75;
  float open=1.-.55*forest*isCore; 
  float up=n.y*.5+.5; vec3 amb=mix(uGroundAmb,uSkyAmb,up)*open*ao; 
  if(uWx.x>0.){ // flat light: the sky is a touch brighter towards the hidden sun, and the rider shades the snow underneath
    if(uWx.z<.5) amb*=1.+uWx.x*.62*dot(n.xz,normalize(uSun.xz)); else amb+=SC*.05*open; vec3 rd=wp-uRider.xyz; amb*=1.-.55*uRider.w*exp(-dot(rd.xz,rd.xz)*2.1)*exp(-abs(rd.y)*1.6); }
  amb*=1.-.55*sat(tr.r*2.2); amb+=vec3(.02,.05,.10)*sat(tr.r*3.);
  // polished ice is streaked along the trail; where trails meet there is no single direction, so the streaks give way to plain patches
  float iceN=.5; if(ice>.01){ iceN=texture(tNoise,xz*.055+a.xy*.05).b; if(isCore>.5){ vec2 uv=coreUV(xz), e=1./uCoreN; vec2 gx=texture(tNorm,uv+vec2(e.x,0)).zw-texture(tNorm,uv-vec2(e.x,0)).zw, gy=texture(tNorm,uv+vec2(0,e.y)).zw-texture(tNorm,uv-vec2(0,e.y)).zw; vec2 k=vec2(length(vec2(gx.x,gy.x)),length(vec2(gx.y,gy.y))*8.)/(2.*uCore.w); k=smoothstep(.6,.85,k)*smoothstep(1.4,1.15,k); iceN=mix(iceN,texture(tNoise,vec2(N.z*.11,N.w*.16)+a.xy*.05).b,k.x*k.y); } }
  vec3 alb=mix(vec3(.905,.93,.955),mix(vec3(.27,.41,.55),vec3(.55,.67,.78),smoothstep(.42,.62,iceN)),ice*.9); alb=mix(alb,vec3(.93,.95,.965),sat(tr.b));
  vec3 col=alb*(SC*dif*vis*ao+amb);
  // sun reflecting off lit snow lifts nearby shade
  col+=alb*SC*.035*(1.-vis)*open;
  vec3 H=normalize(V+SD); float nh=sat(dot(n,H)), fr=pow(1.-sat(dot(n,V)),5.);
  col+=SC*vis*(pow(nh,18.)*.05*rough+ice*(pow(nh,260.)*2.4+pow(nh,40.)*.20));
  vec3 R=reflect(-V,n); col+=skyColor(vec3(R.x,abs(R.y),R.z))*(fr*(.10+.50*ice)+ice*.05)*(.35+.65*vis);
  // forward scatter: fresh snow glows looking into a low sun
  float fs=pow(sat(dot(-V,SD)),5.); col+=SC*vis*fs*.10*(1.-ice)*vec3(1.,.93,.84);
  float gl=glints(xz,H,n,px)*uGlint*(1.-ice)*(1.-.55*groom); col+=SC*vis*gl*11.*vec3(1.,.97,.93)+gl*uSkyAmb*(1.-vis)*.8;
  return col;
}
`;

// Country beyond the simulated mountain: snow-loaded forest on the hills, white fields and
// windbreaks on the valley floor, bare snow and rock on the high peaks.
const FAR_FS = /* glsl */ `
vec3 shadeFar(vec3 vP, vec3 n){
  float h=vP.y, steep=1.-n.y; vec2 xz=vP.xz; float dist=distance(vP,uCam);
  float n1=texture(tNoise,xz*.00021).b, n2=texture(tNoise,xz*.0011).b, n3=texture(tNoise,xz*.006).b;
  float hill=smoothstep(.0008,.0062,steep+.004*(n2-.5)); float line=smoothstep(1420.,1120.,h+260.*(n1-.5)+120.*(n2-.5));
  float wood=hill*line*(.80+.5*(n3-.5));
  vec2 f=vec2(dot(xz,vec2(.97,.24)),dot(xz,vec2(-.24,.97))); vec2 id=floor(f/vec2(420.,260.)); vec2 q=fract(f/vec2(420.,260.)); float fk=hash12(id);
  float hedge=(1.-smoothstep(.0,.045,min(q.x,1.-q.x)))*step(.45,fk)+(1.-smoothstep(0.,.05,min(q.y,1.-q.y)))*step(.72,fk);
  float flat_=1.-smoothstep(.0008,.005,steep); float copse=smoothstep(.60,.68,n2+.25*(n3-.5))*flat_;
  wood=sat(max(wood,flat_*line*max(hedge*.75*step(.35,n3),copse*.8)));
  float rock=smoothstep(.20,.40,steep+.16*(n3-.5))*smoothstep(1050.,1400.,h);
  // on the resort itself the real clearings and trails take over
  vec2 ou=overUV(xz), oe=min(ou,1.-ou); float known=smoothstep(0.,.02,min(oe.x,oe.y)), run=0., dark=1.; if(known>0.){ vec4 m=texture(tOver,ou); wood=mix(wood,smoothstep(.10,.62,m.g+.22*(n3-.5))*.96,known); run=m.r*known; rock*=1.-known; dark=mix(1.,1.-smoothstep(-.8,6.,m.b*60.),known); }
  vec3 g=vec3(n2-.5,0.,n3-.5)*.12*(1.-flat_); n=normalize(n+g);
  // canopy grain: snowy crowns against dark gaps, fading to its average with distance
  float gr=.5,cf=1.-smoothstep(2500.,7000.,dist);
  if(cf>0.){ vec2 cu=xz/6.5, ci=floor(cu); float best=9.; for(int i=0;i<4;i++){ vec2 cc=ci+vec2(i&1,i>>1)-step(fract(cu),vec2(.5)); vec3 k=hash32(cc); best=min(best,distance(cu,cc+.25+.5*k.xy)/(.55+.5*k.z)); } gr=mix(.5,1.-smoothstep(.35,.95,best),cf); }
  vec3 crown=mix(vec3(.03,.045,.06),vec3(.47,.50,.55),gr*.94);
  vec3 alb=mix(vec3(.90,.93,.955)*(1.-.035*fk*flat_),crown,wood*.94); alb=mix(alb,vec3(.20,.20,.22),rock*.65); alb=mix(alb,vec3(.915,.935,.955),run*.9); wood*=1.-run;
  float ndl=max(dot(n,uSun)*.93+.07,0.)*dark; return alb*(uSunCol*ndl*(1.-.42*wood)+mix(uGroundAmb,uSkyAmb,n.y*.5+.5));
}
`;

export function clipmapGeometry(n, levels, base) {
  // position.xy = integer grid coords, position.z = level spacing
  const pos = [], idx = []; const h = n / 2, hole = n / 4 - 1;
  for (let l = 0; l < levels; l++) {
    const s = base * 2 ** l, start = pos.length / 3;
    for (let j = -h; j <= h; j++) for (let i = -h; i <= h; i++) pos.push(i, j, s);
    for (let j = -h; j < h; j++) for (let i = -h; i < h; i++) {
      if (l && i >= -hole && i < hole && j >= -hole && j < hole) continue;
      const a = start + (j + h) * (n + 1) + i + h, b = a + 1, c = a + n + 1, d = c + 1; if ((i + j) & 1) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9); return g;
}

export class SnowField {
  constructor(U, tex, T, q) {
    this.uni = { ...U, uCentre: { value: new THREE.Vector2() }, uGrid: { value: new THREE.Vector2(q.clipN / 2, 1) }, uScale: { value: 1 }, uBase: { value: new THREE.Vector4(1e7, 1e7, 1, 0) } };
    const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.uni,
      vertexShader: COMMON + HEIGHT_VS + /* glsl */ `
        uniform vec2 uCentre, uGrid; uniform float uScale; uniform sampler2D tTrack0; uniform vec4 uTrack; out vec3 vP;
        void main(){ float s=position.z*uScale; vec2 c=floor(uCentre/(2.*s)+.5)*2.*s; vec2 g=position.xy; float r=max(abs(g.x),abs(g.y))/uGrid.x;
          float t=smoothstep(.72,.9,r); vec2 odd=mod(abs(g),2.); vec2 w=c+(g-odd*sign(g)*t)*s; float h=terrainH(w);
          if(s<.6){ vec2 d=abs(w-uTrack.xy); if(max(d.x,d.y)<uTrack.z*.47){ vec3 k=textureLod(tTrack0,w/uTrack.z,0.).rgb; h+=(k.g-k.r)*(1.-smoothstep(14.,26.,distance(w,uCentre))); } }
          vP=vec3(w.x,h,w.y); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragmentShader: COMMON + 'uniform float uPix;' + SHADOW + SNOW_FS + HEIGHT_VS + FAR_FS + /* glsl */ `
        in vec3 vP; out vec4 o; 
        void main(){ vec2 uv=coreUV(vP.xz); float ic=ready(vP.xz); vec4 N,S; vec3 n;
          if(ic>.5){ N=texture(tNorm,uv); S=texture(tSnow,uv); n=vec3(N.x,sqrt(max(1.-dot(N.xy,N.xy),.02)),N.y); }
          else { float q=9.; vec2 p=vP.xz; n=normalize(vec3(hMid(p-vec2(q,0))-hMid(p+vec2(q,0)),2.*q,hMid(p-vec2(0,q))-hMid(p+vec2(0,q)))); o=vec4(aerial(shadeFar(vP,n),vP),1.); return; }
          vec3 c=shadeSnow(vP,n,S,N,ic); o=vec4(aerial(c,vP),1.); }` });
    this.mesh = new THREE.Mesh(clipmapGeometry(q.clipN, q.clipLevels, q.clipBase), mat); this.mesh.frustumCulled = false;
    this.radius = (q.clipN / 2) * q.clipBase * 2 ** (q.clipLevels - 1);
    this.far = this.buildFar(U, T, tex);
  }
  buildFar(U, T, tex) {
    const g = new THREE.Group(), R = this.radius;
    const make = (k, stride, cut) => {
      const r = T.ring[k], nx = Math.floor((r.m.w - 1) / stride) + 1, nz = Math.floor((r.m.h - 1) / stride) + 1, p = new Float32Array(nx * nz * 3), nn = new Float32Array(nx * nz * 3), ix = [];
      const ws = 1 / r.s, H = (i, j) => { i = Math.min(r.m.w - 1, Math.max(0, i)); j = Math.min(r.m.h - 1, Math.max(0, j)); const x = (i - r.ox) * ws, z = (j - r.oz) * ws; return k === 'mid' && T.inBounds(x, z) ? T.coarse(x, z) : r.m.data[j * r.m.w + i]; };
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = i * stride, b = j * stride, o = (j * nx + i) * 3; p[o] = (a - r.ox) * ws; p[o + 1] = H(a, b); p[o + 2] = (b - r.oz) * ws; const dx = (H(a - 1, b) - H(a + 1, b)) / (2 * ws), dz = (H(a, b - 1) - H(a, b + 1)) / (2 * ws), l = 1 / Math.hypot(dx, 1, dz); nn[o] = dx * l; nn[o + 1] = l; nn[o + 2] = dz * l; }
      for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; if (cut && cut(p[a * 3], p[a * 3 + 2])) continue; ix.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); geo.setIndex(ix); return geo;
    };
    const mr = T.ring.mid, mx0 = (0 - mr.ox) / mr.s, mx1 = (mr.m.w - mr.ox) / mr.s, mz0 = (0 - mr.oz) / mr.s, mz1 = (mr.m.h - mr.oz) / mr.s;
    const mat = (near) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...this.uni, uCut: { value: near ? R * 0.93 : 0 } },
      vertexShader: COMMON + /* glsl */ `uniform vec2 uCentre; uniform float uCut,uScale; out vec3 vP, vN; void main(){ vP=position; vN=normal;
        float d=max(abs(vP.x-uCentre.x),abs(vP.z-uCentre.y)); float k=uCut*uScale; if(uCut>0.) vP.y-=60.*(1.-smoothstep(k*.97,k*1.03,d)); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragmentShader: COMMON + FAR_FS + /* glsl */ `in vec3 vP, vN; out vec4 o; uniform float uCut,uScale; uniform vec2 uCentre;
        void main(){ if(uCut>0.&&max(abs(vP.x-uCentre.x),abs(vP.z-uCentre.y))<uCut*uScale*.96) discard;
          vec3 c=shadeFar(vP,normalize(vN));
          o=vec4(aerial(c,vP),1.); }` });
    g.add(new THREE.Mesh(make('mid', 1, null), mat(true)));
    const pad = 200, far = new THREE.Mesh(make('far', 2, (x, z) => x > mx0 + pad && x < mx1 - pad * 2 && z > mz0 + pad && z < mz1 - pad * 2), mat(false)); g.add(far);
    g.children.forEach((m) => (m.frustumCulled = false)); return g;
  }
}
