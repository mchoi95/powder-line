// The finish of a timed run: two poles and a banner across the trail. Only there during a timed run.
import * as THREE from 'three';
import { COMMON } from './glsl.js';
export class Gate {
  constructor(E) { this.E = E; this.m = null; }
  show(T, r, i) {
    this.hide(); if (!r) return; const x = r.x[i], z = r.z[i], w = Math.min(14, r.wl[i], r.wr[i]) + 1, sx = -r.tz[i], sz = r.tx[i], P = [], C = [], U = [], I = [];
    const box = (cx, y0, y1, half, thick, along, col, uv) => { const o = P.length / 3; for (const [a, y, b] of [[-1, 0, -1], [1, 0, -1], [1, 1, -1], [-1, 1, -1], [-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]]) { const d = cx + a * half, e = b * thick, X = x + sx * d + r.tx[i] * e, Z = z + sz * d + r.tz[i] * e; P.push(X, (along ? Math.max(gy(-1), gy(1)) : T.height(X, Z)) + (y ? y1 : y0), Z); C.push(...col); U.push(uv ? (b < 0 ? (1 + a) / 2 : (1 - a) / 2) : -1, y); } for (const f of [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7]]) I.push(o + f[0], o + f[1], o + f[2], o + f[0], o + f[2], o + f[3]); };
    const gy = (q) => T.height(x + sx * w * q, z + sz * w * q); for (const q of [-1, 1]) box(q * w, -0.5, 5.2, 0.13, 0.13, false, [0.62, 0.13, 0.03]); box(0, 3.9, 5.1, w, 0.03, true, [0.9, 0.93, 0.96], true);
    const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#f4f7fa'; g.fillRect(0, 0, 1024, 64); g.fillStyle = '#0d1b2c'; for (let k = 0; k < 64; k++) for (let j = 0; j < 4; j++) if ((k + j) % 2 && Math.abs(k - 31.5) > 6) g.fillRect(k * 16, j * 16, 16, 16); g.font = "700 50px 'Barlow Semi Condensed', sans-serif"; g.textAlign = 'center'; g.fillText('FINISH', 512, 50); const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); G.setAttribute('aT', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I);
    this.m = new THREE.Mesh(G, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...this.E.U, tB: { value: t } }, vertexShader: COMMON + 'in vec3 aC; in vec2 aT; out vec3 vW,vC; out vec2 vT; void main(){ vW=position; vC=aC; vT=aT; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }', fragmentShader: COMMON + 'in vec3 vW,vC; in vec2 vT; uniform sampler2D tB; out vec4 o; void main(){ vec3 a=vT.x<0.?vC:texture(tB,vT).rgb*.92; o=vec4(aerial(a*(uSkyAmb*1.5+uSunCol*.32+uFlood*.25),vW),1.); }' })); this.m.frustumCulled = false; this.E.scene.add(this.m);
  }
  hide() { if (this.m) { this.E.scene.remove(this.m); this.m.geometry.dispose(); this.m.material.uniforms.tB.value.dispose(); this.m.material.dispose(); this.m = null; } }
}
