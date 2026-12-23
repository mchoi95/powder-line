// Heavy snow: thousands of soft flakes in a box that travels with the camera, smeared by your own speed.
import * as THREE from 'three';
import { COMMON } from './glsl.js';
export class Snowfall {
  constructor(E) {
    const n = (this.n = E.q.flakes || 6000), base = new THREE.PlaneGeometry(1, 1), g = (this.g = new THREE.InstancedBufferGeometry()); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('iA', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, Math.random), 4)); g.instanceCount = 0; this.E = E; this.last = new THREE.Vector3();
    this.u = { ...E.U, uVel: { value: new THREE.Vector3() }, uDrift: { value: new THREE.Vector3() }, uFwd: { value: new THREE.Vector3() } };
    const m = (this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: COMMON + `uniform float uPix; uniform vec3 uVel,uDrift,uFwd; in vec4 iA; out vec2 vU; out vec4 vC;
        void main(){ float deep=step(.62,fract(iA.w*7.31)); vec3 B=mix(vec3(17.,11.,17.),vec3(52.,26.,52.),deep), off=uFwd*B.x*.42;
          vec3 fall=vec3(0.,-.95-.75*iA.w,0.); vec3 w=iA.xyz*B+uDrift+fall*uTime+vec3(sin(uTime*.9+iA.w*50.),0.,cos(uTime*.8+iA.y*60.))*.3; vec3 q=mod(w-uCam-off,B)-B*.5+off, p=uCam+q;
          vec4 a=viewMatrix*vec4(p,1.), b=viewMatrix*vec4(p-(fall-uVel)*.0135,1.); float z=-a.z; vec2 ax=b.xy-a.xy*(b.z/a.z); float L=length(ax); vec2 d=L>1e-4?ax/L:vec2(1.,0.); float s=mix(.0078,.0205,iA.w*iA.w)*mix(1.,1.9,deep), W=max(s,z*uPix*.62);
          a.xy+=d*(position.x*(2.*W+L)+L*.5)+vec2(-d.y,d.x)*position.y*2.*W; vU=position.xy*2.; float r=length((q-off)/B)*2.; float al=min(1.,s*s/(W*W)*1.6)*(2.*W)/(2.*W+L*.55)*smoothstep(.45,1.5,z)*(1.-smoothstep(.75,1.,r))*step(.3,z);
          vec3 C,D; key(p,2.5,C,D); vec3 c=uWx.z>.5?C*(.75+.45*iA.x)+uSkyAmb*1.3:uSkyAmb*1.5+uGroundAmb*.45+uSunCol*.30; vC=vec4(c,al*.96); gl_Position=projectionMatrix*a; if(z<.3) gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: `precision highp float; in vec2 vU; in vec4 vC; out vec4 o; void main(){ float a=smoothstep(1.,.25,length(vU))*vC.a; o=vec4(vC.rgb*a,a); }` }))); m.frustumCulled = false; m.renderOrder = 22; E.scene.add(m);
  }
  update(dt, wx, wind = [0.5, 0.25]) {
    this.g.instanceCount = Math.round(this.n * Math.min(1, wx.snow)); this.mesh.visible = this.g.instanceCount > 0; const c = this.E.camera, v = this.u.uVel.value, k = 1 + 2.2 * wx.gust; this.u.uDrift.value.x += wind[0] * k * dt; this.u.uDrift.value.z += wind[1] * k * dt;
    const n = c.position.clone().sub(this.last).divideScalar(Math.max(dt, 1e-3)); this.last.copy(c.position); if (n.length() < 60) v.lerp(n, 0.35); else v.set(0, 0, 0); c.getWorldDirection(this.u.uFwd.value);
  }
}
