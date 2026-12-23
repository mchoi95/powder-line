// HDR pipeline: scene -> spray (half res, soft against depth) -> bloom -> grade.
import * as THREE from 'three';
const VS = `out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
export class Pass {
  constructor(fs, uniforms, o = {}) { this.u = uniforms; this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, vertexShader: VS, fragmentShader: 'precision highp float; in vec2 vUv; out vec4 o;\n' + fs, depthTest: false, depthWrite: false, ...o }); this.scene = new THREE.Scene(); const m = new THREE.Mesh(tri, this.mat); m.frustumCulled = false; this.scene.add(m); this.cam = new THREE.Camera(); }
  render(r, rt) { r.setRenderTarget(rt); r.render(this.scene, this.cam); }
}
const hdr = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
export class Post {
  constructor(r, q) {
    this.r = r; this.q = q; const v = (x) => ({ value: x });
    this.down = new Pass(`uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c=texture(t,vUv).rgb*4.; for(int i=0;i<4;i++){ vec2 d=vec2(i<2?-1.:1.,(i&1)==0?-1.:1.); c+=texture(t,vUv+d*px).rgb*2.; } c+=texture(t,vUv+vec2(2.,0.)*px).rgb+texture(t,vUv-vec2(2.,0.)*px).rgb+texture(t,vUv+vec2(0.,2.)*px).rgb+texture(t,vUv-vec2(0.,2.)*px).rgb; c/=16.; if(k>0.){ c=min(c,vec3(24.)); float l=max(c.r,max(c.g,c.b)); c*=smoothstep(k,k*2.2,l); } o=vec4(c,1.); }`, { t: v(null), px: v(new THREE.Vector2()), k: v(0) });
    this.upP = new Pass(`uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) c+=texture(t,vUv+vec2(x,y)*px).rgb*float((2-abs(x))*(2-abs(y))); o=vec4(c/16.,1.); }`, { t: v(null), px: v(new THREE.Vector2()) }, { blending: THREE.AdditiveBlending, transparent: true });
    this.final = new Pass(`uniform sampler2D tS,tB,tP; uniform float uBloom,uExp,uSpeed,uTime,uFade; uniform vec2 uSunS,uRes; uniform float uSunV;
      vec3 tone(vec3 x){ // filmic shoulder that keeps snow creamy instead of clipped
        x=max(x,0.); vec3 a=x*(x*2.51*.62+.03*1.2), b=x*(x*2.43*.62+.59)+.14; vec3 f=clamp(a/b*1.02,0.,1.); float l=dot(f,vec3(.2126,.7152,.0722)); return mix(vec3(l),f,1.08); }
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      void main(){ vec2 c=vUv-.5; float r=dot(c,c); vec3 s;
        if(uSpeed>.01){ s=vec3(0.); float w=uSpeed*.028*smoothstep(.05,.42,r); for(int i=0;i<6;i++){ float k=(float(i)+h(gl_FragCoord.xy))/6.; vec2 u=vUv-c*w*k; vec4 p=texture(tP,u); s+=texture(tS,u).rgb*(1.-p.a)+p.rgb; } s/=6.; }
        else { vec4 p=texture(tP,vUv); s=texture(tS,vUv).rgb*(1.-p.a)+p.rgb; }
        s+=texture(tB,vUv).rgb*uBloom; 
        float as=uRes.x/uRes.y; vec2 d=(vUv-uSunS)*vec2(as,1.); s+=uSunV*vec3(1.,.80,.55)*(.10*exp(-length(d)*3.4)+.03*exp(-abs(d.y)*26.)*exp(-abs(d.x)*2.));
        s*=uExp; s*=1.-.42*smoothstep(.12,.62,r); s=tone(s); s=mix(s*12.92,1.055*pow(s,vec3(1./2.4))-.055,step(.0031308,s));
        s=mix(s,s*s*(3.-2.*s),.22); s+= (h(gl_FragCoord.xy+fract(uTime)*91.)-.5)/160.; o=vec4(s*uFade,1.); }`,
      { tS: v(null), tB: v(null), tP: v(null), uBloom: v(0.09), uExp: v(0.86), uSpeed: v(0), uTime: v(0), uFade: v(1), uSunS: v(new THREE.Vector2()), uSunV: v(0), uRes: v(new THREE.Vector2(1, 1)) });
  }
  resize(w, h) {
    this.main?.dispose(); this.spray?.dispose(); this.mips?.forEach((m) => m.dispose());
    const d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.main = hdr(w, h, { depthBuffer: true, depthTexture: d, samples: this.q.msaa }); this.spray = hdr(Math.ceil(w / 2), Math.ceil(h / 2));
    this.mips = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(4, a >> 1); b = Math.max(4, b >> 1); this.mips.push(hdr(a, b)); } this.final.u.uRes.value.set(w, h);
  }
  render(target = null) {
    const { r, mips, down, upP } = this, ac = r.autoClear; r.autoClear = false; let src = this.main;
    mips.forEach((m, i) => { down.u.t.value = src.texture; down.u.px.value.set(1 / src.width, 1 / src.height); down.u.k.value = i ? 0 : 1.15; down.render(r, m); src = m; });
    for (let i = mips.length - 1; i > 0; i--) { upP.u.t.value = mips[i].texture; upP.u.px.value.set(1 / mips[i].width, 1 / mips[i].height); upP.render(r, mips[i - 1]); }
    this.final.u.tS.value = this.main.texture; this.final.u.tB.value = mips[0].texture; this.final.u.tP.value = this.spray.texture; this.final.render(r, target); r.autoClear = ac;
  }
}
