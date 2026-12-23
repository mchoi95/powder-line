// Chase camera: a friend filming just behind you. It has weight, looks where you are going, and feels the snow.
import * as THREE from 'three';
import { clamp, lerp, smooth, vnoise } from '../world/noise.js';
export class Chase {
  constructor(cam) { this.cam = cam; this.pos = new THREE.Vector3(); this.look = new THREE.Vector3(); this.yaw = 0; this.roll = 0; this.fov = 56; this.first = true; this.t = 0; this.dist = 4.6; this.view = 0; this.kick = 0; }
  snap() { this.first = true; }
  update(R, view, dt, T, forest) {
    this.t += dt; const v = R.speed, c = view.pose.com, dir = v > 1.2 ? Math.atan2(R.vx, -R.vz) : R.yaw, blend = R.mode === 'ride' ? smooth(1, 4, v) : 0.25, want = v > 1.2 && (!R.contact || R.rev || R.grace > 0) ? dir : v > 1.2 ? dir + clamp(R.yaw - dir > 3.14 ? R.yaw - dir - 6.283 : R.yaw - dir < -3.14 ? R.yaw - dir + 6.283 : R.yaw - dir, -0.5, 0.5) * 0.25 : R.yaw;
    let d = (want - this.yaw) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; if (this.first) d = d; this.yaw += this.first ? d : d * (1 - Math.exp(-dt * lerp(1.6, 3.1, blend)));
    this.fly = (this.fly || 0) + ((R.contact ? 0 : smooth(0.25, 0.8, R.airTime)) - (this.fly || 0)) * (1 - Math.exp(-dt * 3)); const far = this.view === 1, sp = smooth(2, 26, v), dist0 = (far ? 7.4 : 4.15) + sp * 1.1 + this.fly * 1.3, up = (far ? 2.7 : 1.32) + sp * 0.22 + this.fly * 0.3, sx = Math.sin(this.yaw), sz = -Math.cos(this.yaw), slope = clamp((T.height(R.x, R.z) - T.height(R.x + sx * 9, R.z + sz * 9)) / 9, -0.1, 0.6);
    // in tight trees the camera closes in behind the rider instead of pushing through boughs
    let open = 1; if (forest) { const D = forest.data; for (const q of [1, 0.84, 0.7, 0.58, 0.48]) { open = q; let bad = false; for (const e of [1, 0.66]) { const x = c.x - sx * dist0 * q * e, z = c.z - sz * dist0 * q * e; forest.each(x, z, 2.4, (i) => { const o = i * 6, s = D[o + 3]; if (Math.hypot(D[o] - x, D[o + 2] - z) < (D[o + 4] < 3 ? 1.75 * s : 0.7)) bad = true; }); } if (!bad) break; } }
    this.open = this.first ? open : (this.open ?? 1) + (open - (this.open ?? 1)) * (1 - Math.exp(-dt * (open < this.open ? 6 : 1.3))); const dist = dist0 * this.open;
    const g = new THREE.Vector3(c.x - sx * dist, c.y + up + dist * slope * 0.42, c.z - sz * dist), out = R.lat * 0.055; g.x -= Math.cos(this.yaw) * out; g.z -= Math.sin(this.yaw) * out;
    const k = this.first ? 1 : 1 - Math.exp(-dt * 9), kv = this.first ? 1 : 1 - Math.exp(-dt * 6.5); this.vel ??= new THREE.Vector3(); if (!this.first) { this.pos.x += R.vx * dt * 0.94; this.pos.y += R.vy * dt * 0.94; this.pos.z += R.vz * dt * 0.94; } this.pos.x += (g.x - this.pos.x) * k; this.pos.z += (g.z - this.pos.z) * k; this.pos.y += (g.y - this.pos.y) * kv;
    this.pos.y = Math.max(this.pos.y, T.height(this.pos.x, this.pos.z) + 0.75);
    if (forest) { const h = forest.hit(this.pos.x, this.pos.z, 0.5, 1); if (h && h.d < h.r + 0.5) { this.pos.x = h.x + ((this.pos.x - h.x) / h.d) * (h.r + 0.52); this.pos.z = h.z + ((this.pos.z - h.z) / h.d) * (h.r + 0.52); } }
    const ahead = 5 + v * 0.35, L = new THREE.Vector3(c.x + sx * ahead, c.y - slope * ahead * 0.8 + 0.42, c.z + sz * ahead); if (this.first) this.look.copy(L); else { this.look.x += R.vx * dt * 0.97; this.look.y += R.vy * dt * 0.97; this.look.z += R.vz * dt * 0.97; this.look.lerp(L, 1 - Math.exp(-dt * 7)); }
    const ice = R.surf.ice || 0, rough = R.contact ? (0.0022 + 0.010 * ice * clamp(Math.abs(R.lat) / 6)) * smooth(4, 24, v) : 0, amp = rough + this.kick * 0.05 + R.wobble * 0.02; this.kick *= Math.exp(-dt * 7); const s = (q, f) => vnoise(this.t * f, q * 9.1, 5) * amp;
    this.cam.position.set(this.pos.x + s(1, 17), this.pos.y + s(2, 23) * 1.4, this.pos.z + s(3, 19)); this.cam.lookAt(this.look); this.roll += ((R.contact ? R.lean : 0) * 0.085 - this.roll) * (1 - Math.exp(-dt * 3.4)); this.cam.rotateZ(-this.roll + s(4, 21) * 0.4);
    const F = lerp(54, 71, smooth(5, 30, v)); this.fov = this.first ? F : lerp(this.fov, F, 1 - Math.exp(-dt * 2.2)); this.cam.fov = this.cam.aspect < 0.8 ? this.fov + 14 : this.fov; this.cam.updateProjectionMatrix(); this.first = false;
  }
}
