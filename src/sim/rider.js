// Ride physics. The rider is an inverted pendulum balanced over an edge, on sprung legs,
// on a surface whose grip depends on how far the edge is tipped and what the snow is.
//
//   lean   (theta)  body inclination from the snow normal, + = right
//   edge   (phi)    ski/board angle on the snow, + = right edge down
//   slip   (beta)   angle from travel direction to gear heading
//
// Grip = load x tan(edge) x snow hold. Ask for more than that and the edge lets go.
import { GEAR, ASSIST } from './gear.js';
import { clamp, lerp, smooth, vnoise } from '../world/noise.js';
const G = 9.81, D = Math.PI / 180;
const wrap = (a) => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };

export class Rider {
  constructor(terrain, forest, gear = 'ski', assist = 'light') {
    this.t = terrain; this.forest = forest; this.setGear(gear, assist);
    this.n = [0, 1, 0]; this.surf = {}; this.events = [];
    this.reset(0, 0, 0);
  }
  setGear(g, a) { this.gear = GEAR[g]; this.assist = ASSIST[a]; }

  reset(x, z, yaw, speed = 0) {
    const h = this.t.height(x, z), g = this.gear; this.t.normal(x, z, this.n);
    Object.assign(this, {
      x, z, y: h + g.stand / this.n[1], ground: h, vx: Math.sin(yaw) * speed, vy: 0, vz: -Math.cos(yaw) * speed,
      yaw, yawRate: 0, lean: 0, leanV: 0, edge: 0, edgeV: 0, leg: g.stand, legTarget: g.stand, legV: 0,
      sink: 0, sinkV: 0, slip: 0, speed, vf: speed, vl: 0, load: 1, lat: 0, steer: 0, brake: 0, tuckAmt: 0, aft: 0,
      contact: true, airTime: 0, offT: 0, mode: 'ride', modeT: 0, wedge: 0, charge: 0, wobble: 0, brakeSide: 1, tip: 0,
      switch: false, scrub: 0, carve: 0, rough: 0, dist: 0, topSpeed: 0, falls: 0, pushT: 0, imbalance: 0, badT: 0, lastBrake: 0, spin: 0, catchRisk: 0, overload: 0, gripN: 0, popT: 0, brush: 0,
    });
    { const n = this.n, q = this.vx * n[0] + this.vz * n[2]; this.vx -= q * n[0]; this.vy -= q * n[1]; this.vz -= q * n[2]; } // start along the slope
    this.t.surface(x, z, this.surf); this.sink = this.surf.powder * 0.9; this.events.length = 0;
  }

  emit(type, power = 1) { this.events.push({ type, power }); }

  step(dt, inp) {
    this.modeT += dt;
    if (this.mode === 'fall') return this.stepFall(dt);
    if (this.mode === 'up') { if (this.modeT > 1.15) { this.mode = 'ride'; this.modeT = 0; } inp = { steer: 0, tuck: 0, brake: 0, jump: false, aft: 0 }; }
    const g = this.gear, A = this.assist, S = this.surf, n = this.n;
    const h = this.t.height(this.x, this.z); this.t.normal(this.x, this.z, n); this.t.surface(this.x, this.z, S);
    this.ground = h;
    const pw = smooth(0.09, 0.26, S.powder), ice = S.ice * (1 - pw);

    // --- frame on the snow
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    let fx = sy, fy = 0, fz = -cy; const fn = fx * n[0] + fz * n[2];
    fx -= fn * n[0]; fy -= fn * n[1]; fz -= fn * n[2]; const fl = 1 / Math.hypot(fx, fy, fz); fx *= fl; fy *= fl; fz *= fl;
    const rx = fy * n[2] - fz * n[1], ry = fz * n[0] - fx * n[2], rz = fx * n[1] - fy * n[0];
    let { vx, vy, vz } = this;
    const vn = vx * n[0] + vy * n[1] + vz * n[2];
    const vf = vx * fx + vy * fy + vz * fz, vl = vx * rx + vy * ry + vz * rz, v = Math.hypot(vf, vl);
    const slip = v > 0.6 ? Math.atan2(-vl, vf) : 0; // + : heading is right of travel
    const gl = -G * ry, gf = -G * fy;

    // --- input shaping: muscles are quick, not instant
    const rate = this.contact ? lerp(5.2, 3.6, smooth(8, 26, v)) * (g.id === 'ski' ? 1 : 0.86) : 4;
    this.steer += clamp(inp.steer - this.steer, -rate * dt, rate * dt) * (inp.analog ? 2 : 1);
    this.brake += clamp(inp.brake - this.brake, -4.5 * dt, 2.6 * dt);
    this.tuckAmt += clamp(inp.tuck - this.tuckAmt, -3 * dt, 2.2 * dt);
    this.aft += clamp((inp.aft || 0) - this.aft, -3 * dt, 3 * dt);
    const steer = this.steer, brake = this.brake;

    // --- legs
    const L = (this.y - h) * n[1];
    let target = lerp(g.stand, g.tuck, this.tuckAmt * (g.id === 'ski' ? 1 : 0.8)) - 0.1 * Math.abs(this.lean)  - 0.14 * smooth(4, 16, this.speed) * (1 - this.tuckAmt) - 0.09 * brake - 0.05 * pw;
    if (inp.jump && this.contact) { this.charge = Math.min(1, this.charge + dt * 3.2); target = lerp(target, g.crouch, this.charge); }
    let pop = 0;
    if (!inp.jump && this.charge > 0) {
      if (this.contact && this.charge > 0.12) { this.popT = 0.26; this.popK = this.charge; this.emit('pop', this.charge); }
      this.charge = 0;
    }
    if (this.popT > 0) { this.popT -= dt; pop = this.popK; target = g.stand + 0.08; }
    this.legTarget += clamp(target - this.legTarget, -2.6 * dt, (pop ? 9 : 1.8) * dt);
    // small-scale snow texture: corduroy buzz, ice chatter, wind crust
    const bumpF = lerp(1.7, 0.45, pw), bumpA = (0.006 + 0.012 * ice + 0.004 * S.groom) * (1 - pw) + 0.05 * pw + 0.014 * (1 - S.groom) * (1 - pw);
    const bump = bumpA * (vnoise(this.dist * bumpF, 1.5, 2) + 0.6 * vnoise(this.dist * bumpF * 3.1, 8.5, 2) * (1 - pw));
    this.rough = bump;
    const K = g.mass * 175, C = g.mass * 17;
    let N = 0;
    if (L < this.legTarget + 0.14) {
      N = g.mass * G * n[1] + K * (this.legTarget - L + bump * 1.4) - C * vn;
      const cap = pop ? 1.15 + 2.6 * pop : 2.4;
      const ext = g.mass * G * (cap + (vn < 0 ? -vn * 1.7 : 0)); N = clamp(N, 0, Math.min(ext, g.mass * G * 7));
    }
    const was = this.contact;
    if (N <= 0) { this.offT += dt; if (this.offT > 0.05) this.contact = false; } else {
      if (!was) { this.land(-vn, slip, v, pw); }
      this.contact = true; this.offT = 0;
    }
    if (!this.contact) this.airTime += dt; else if (was) this.airTime = 0;
    const load = N / (g.mass * G); this.load += (load - this.load) * Math.min(1, dt * 22);

    // --- float in deep snow: a planing hull that porpoises
    const tipIn = clamp(this.tuckAmt * 0.8 - this.aft, -1, 1);
    const want = this.contact ? S.powder * clamp(0.35 + 0.65 * load, 0, 1.6) / (1 + (v / g.floatV) ** 2) * (1 + 0.3 * Math.abs(tipIn)) : 0;
    this.sinkV += ((want - this.sink) * 62 - this.sinkV * 6.2) * dt; this.sink = clamp(this.sink + this.sinkV * dt, 0, 0.7);
    if (!this.contact) this.sink *= 1 - 5 * dt;

    // --- what the rider is trying to do
    const latG = g.latG * A.lat * lerp(1, lerp(1, 0.55, A.iceRead), ice) * lerp(1, 0.72, pw) * G;
    const vv = Math.max(v, 2.5);
    const kMax = Math.min(1 / (g.pivotR * lerp(1, 1.35, pw)), latG / (vv * vv));
    let kDes = steer * kMax;
    // with hands off, gravity draws the tips toward the fall line
    kDes += clamp((gl / (vv * vv)) * 0.42 * (1 - Math.abs(steer)) * (1 - brake), -kMax * 0.5, kMax * 0.5);

    // brake: wedge for slow skis, otherwise throw it sideways
    if (brake > 0.02 && this.lastBrake <= 0.02) { this.useWedge = g.id === 'ski' && v < 6.5; this.brakeSide = Math.abs(steer) > 0.15 ? Math.sign(steer) : Math.abs(slip) > 0.12 ? Math.sign(slip) : (gl > 0.25 ? 1 : gl < -0.25 ? -1 : this.brakeSide) * -1 || 1; }
    if (!this.useWedge && Math.abs(steer) > 0.12 && Math.sign(steer) !== this.brakeSide && (brake < 0.75 || Math.abs(steer) > 0.7)) this.brakeSide = Math.sign(steer);
    this.lastBrake = brake;
    const wedge = this.useWedge ? brake : 0; this.wedge += (wedge - this.wedge) * Math.min(1, dt * 7);
    const throwB = this.useWedge ? 0 : brake;

    // lateral force needed to follow that path, and to hold against the slope
    let Fdes = vf * Math.abs(vf) * kDes - gl;
    // edge: enough to hold it
    const eng = smooth(3 * D, 20 * D, Math.abs(this.edge));
    const kCarve = eng / (g.sidecut * Math.max(0.3, Math.cos(this.edge))) * (1 + 0.1 * tipIn);
    const ratio = Math.abs(kDes) / Math.max(kCarve, 0.012);
    let skid = Math.abs(steer) > 0.05 ? clamp((ratio - 1) * 0.3, 0, g.skidMax) * Math.min(1, Math.abs(steer) * 1.6) : 0;
    skid = Math.max(skid * smooth(1, 4, v), 0.1 * Math.abs(steer) * pw);
    let slipDes = Math.sign(kDes) * skid;
    const hold = lerp(lerp(g.holdGroom * lerp(0.86, 1, S.groom), g.holdIce, ice), 1.05, pw);
    if (throwB > 0) {
      const full = lerp(g.brakeAngle, 48 * D, Math.min(1, Math.abs(steer)));
      slipDes = lerp(slipDes, this.brakeSide * full, throwB);
      const bf = this.brakeSide * g.brakeG * G * lerp(1, 0.8, pw);
      Fdes = lerp(Fdes, bf, throwB * smooth(0.12, 0.6, Math.abs(slip)));
      if (v < 1.2) Fdes = lerp(-gl, Fdes, v / 1.2);
    }
    const ov = this.contact ? smooth(1.05, 1.7, Math.abs(Fdes) * g.mass / Math.max(60, this.gripN || 1e9)) : 0; this.overload += (ov - this.overload) * Math.min(1, dt * 14);
    const leanWant = Math.atan2(lerp(Fdes, this.lat, this.overload * lerp(0.25, 0.8, A.iceRead)), Math.max(3, load * G));
    const holdRead = lerp(1, hold, lerp(0.45, 1, A.iceRead));
    const margin = skid > 0.06 || throwB > 0.3 ? 2.5 * D : g.holdMargin;
    let edgeWant = Math.abs(Fdes) < 0.02 ? 0 : Math.sign(Fdes) * (Math.atan(Math.abs(Fdes) / (Math.max(4, load * G) * Math.min(1.1, holdRead))) + margin * smooth(0.1, 1.2, Math.abs(Fdes)));
    if (this.wedge > 0.1) edgeWant *= 1 - this.wedge * 0.7;
    // light assist waits for the gear to line up before committing to the new edge
    if (edgeWant * vl > 0) edgeWant *= 1 - A.guard * smooth(0.7, 2.2, Math.abs(vl)) * (1 - pw);

    // --- balance
    const leanLimit = 68 * D;
    const leanDes = this.contact ? clamp(leanWant, -leanLimit, leanLimit) : 0;
    const eq = this.contact ? Math.atan2(this.lat, Math.max(2.5, load * G)) : this.lean;
    const w0 = this.contact ? g.leanFreq * lerp(1, 0.82, pw) : 3.2;
    const uMax = g.leanMax * A.lean * (this.contact ? 1 : 0.4);
    const grav = this.contact ? (G * Math.max(0.4, load) / 0.95) * Math.sin(this.lean - eq) : 0;
    const u = clamp(w0 * w0 * (leanDes - this.lean) - 2 * 0.82 * w0 * this.leanV - grav * 0.85, -uMax, uMax);
    this.leanV += (grav + u) * dt; this.lean += this.leanV * dt;
    this.imbalance = this.lean - eq;
    // edge follows ankles and hips, but can only differ from the lean so far
    const ew = clamp(edgeWant, this.lean - g.angulation, this.lean + g.angulation), ef = g.edgeFreq * lerp(1, 0.7, pw);
    this.edgeV += (ef * ef * (ew - this.edge) - 2 * 0.9 * ef * this.edgeV) * dt; this.edge = clamp(this.edge + this.edgeV * dt, -78 * D, 78 * D);

    // --- snow forces
    let ax = 0, ay = -G, az = 0;
    if (this.contact && N > 0) {
      const tanE = Math.tan(Math.min(Math.abs(this.edge), 72 * D));
      const cap = lerp(lerp(g.capGroom * lerp(0.8, 1, S.groom), g.capIce, ice), g.capPowder * (0.45 + 0.55 * smooth(2, 9, v)), pw);
      const grip = Math.min(tanE * hold, cap) + lerp(0.035, 0.2, pw);
      // chatter: on ice the edge grabs and releases
      const chat = 1 - ice * 0.38 * (0.5 + 0.5 * Math.sin(this.dist * 9)) * smooth(0.2, 0.8, Math.abs(this.lat) / G);
      const Fm = N * grip * chat, wantF = -vl * g.mass * lerp(30, 11, pw);
      let F = clamp(wantF, -Fm, Fm);
      this.gripN = Fm;
      // an edge tipped into the direction of slide bites and trips you
      const lead = this.edge * Math.sign(vl), sideways = Math.abs(vl);
      const risk = sideways * smooth(-7 * D, 5 * D, lead) * (1 - pw) * smooth(0.25, 0.8, load) / (g.catchV * A.catch);
      this.catchRisk = risk;
      if (risk > 0.55) { this.wobble = Math.min(1, this.wobble + dt * 9 * risk); this.leanV += Math.sign(vl) * risk * 9 * dt; if (!this.warned) { this.emit('catch', risk); this.warned = true; } }
      else if (risk < 0.2) this.warned = false;
      if (risk > 1) return this.fall('caught an edge', Math.sign(vl));
      const Fa = F / g.mass; this.lat += (Fa - this.lat) * Math.min(1, dt * 30);
      ax += rx * Fa; ay += ry * Fa; az += rz * Fa;
      // legs push along the snow normal
      const Na = N / g.mass; ax += n[0] * Na; ay += n[1] * Na; az += n[2] * Na;
      // glide: base friction, ploughing, wedge
      let res = N * lerp(lerp(g.mu, 0.021, ice), 0.05, pw) + N * 0.012 * Math.abs(Math.sin(this.edge)) * (1 - pw);
      if (pw > 0) res += g.mass * g.drag * pw * this.sink * (0.95 + 0.085 * v * v) * (1 + 0.6 * Math.abs(Math.sin(slip)));
      res += N * 0.34 * this.wedge * lerp(1, 0.55, ice);
      if (v > 0.02) { const r = Math.min(res / g.mass, v / dt * 0.5); ax -= r * (fx * Math.sign(vf)); ay -= r * fy * Math.sign(vf); az -= r * fz * Math.sign(vf); }
      this.scrub = Math.abs(F * vl) / g.mass; // W/kg going into the snow
      this.carve = smooth(8 * D, 30 * D, Math.abs(this.edge)) * (1 - smooth(0.06, 0.25, Math.abs(slip))) * smooth(3, 9, v);

      // --- steering the gear itself
      const kAct = clamp((Fa * Math.cos(slip) + gl) / Math.max(4, v * v), -0.3, 0.3);
      const kUse = lerp(kDes, kAct, lerp(1 - A.washout, 0.2, throwB) * this.overload);
      // an edge that is dug in cannot pivot: release it first, or it will trip you
      const locked = (1 - throwB) * smooth(8 * D, 26 * D, Math.abs(this.edge)) * smooth(0.18, 0.5, Math.abs(slip)) * (1 - pw);
      const align = g.slipGain * lerp(1, 0.75, pw) * (1 - 0.72 * this.overload) * (1 - 0.8 * locked);
      let wDes = v * kUse * (1 - throwB) + align * wrap(slipDes - slip) * smooth(0.5, 3, v);
      if (v < 3.2) wDes += steer * 1.5 * (1 - smooth(1.2, 3.2, v)) * Math.sign(vf + 0.4);
      // a flat board hunts for an edge at speed
      if (g.wander) wDes += g.wander * vnoise(this.dist / 9, 4, 6) * (1 - smooth(2 * D, 9 * D, Math.abs(this.edge))) * smooth(9, 20, v) * (1 - pw);
      const wMax = lerp(3.6, 2.7, pw) * (g.id === 'ski' ? 1 : 0.88);
      this.yawRate += (clamp(wDes, -wMax, wMax) - this.yawRate) * Math.min(1, dt / (g.yawTau * lerp(1, g.powderYaw, pw)));
      this.spin = 0;
      // push off or skate from slow speeds
      if (inp.tuck > 0.5 && vf < 4.2 && brake < 0.1 && this.mode === 'ride') { const p = g.push * (1 - smooth(2.6, 4.2, vf)) + (pw > 0.3 ? 0.9 : 0.35) * (1 - smooth(2, 4, vf)); ax += fx * p; ay += fy * p; az += fz * p; this.pushT = Math.min(1, this.pushT + dt * 4); }
      else this.pushT = Math.max(0, this.pushT - dt * 2.5);
      // deep-snow nose dive
      this.tip += ((smooth(0.45, 1, tipIn) * smooth(6, 13, v) * pw * smooth(0.05, 0.12, this.sink)) - this.tip) * dt * (1.1 / A.catch);
      if (this.tip > 0.72) return this.fall('buried the tips', 0);
    } else {
      this.lat *= 1 - 6 * dt; this.scrub = 0; this.carve = 0; this.catchRisk = 0;
      const w = steer * (this.airTime > 0.12 ? 3.4 : 1.5); this.yawRate += (w - this.yawRate) * Math.min(1, dt * 2.4); this.spin += this.yawRate * dt;
      this.leanV *= 1 - 3 * dt;
    }
    // air
    const sp3 = Math.hypot(vx, vy, vz), cda = lerp(g.cda, g.cdaTuck, this.tuckAmt), dr = 0.5 * 1.12 * cda * sp3 / g.mass;
    ax -= dr * vx; ay -= dr * vy; az -= dr * vz;

    vx += ax * dt; vy += ay * dt; vz += az * dt;
    if (this.contact && v < 0.25 && brake > 0.3) { const q = 1 - 9 * dt; vx *= q; vz *= q; }
    this.x += vx * dt; this.y += vy * dt; this.z += vz * dt; this.yaw = wrap(this.yaw + this.yawRate * dt);
    // legs bottom out
    const h2 = this.t.height(this.x, this.z), min = 0.42 / n[1];
    if (this.y - h2 < min) { this.y = h2 + min; const q = vx * n[0] + vy * n[1] + vz * n[2]; if (q < 0) { vx -= q * n[0]; vy -= q * n[1]; vz -= q * n[2]; if (q < -4.5) { this.vx = vx; this.vy = vy; this.vz = vz; return this.fall('landed hard', 0); } } }
    Object.assign(this, { vx, vy, vz, vf, vl, slip, speed: v });
    this.leg = clamp((this.y - h2) * n[1], 0.4, 1.3); this.dist += v * dt; if (v > this.topSpeed) this.topSpeed = v;
    this.wobble *= 1 - 2.2 * dt;

    // lost it?
    const bad = this.contact && v > 3 && Math.abs(this.imbalance) > 46 * D; this.badT = bad ? this.badT + dt : Math.max(0, this.badT - dt * 2);
    if (this.badT > 0.3 || Math.abs(this.lean) > 80 * D) return this.fall(Math.sign(this.lean) === Math.sign(this.imbalance) ? 'edge washed out' : 'thrown over', Math.sign(this.lean));
    this.trees(dt);
  }

  land(impact, slip, v, pw) {
    const air = this.airTime;
    if (air < 0.12) return;
    this.emit('land', clamp(impact / 6)); this.lastAir = air;
    if (this.gear.id === 'board' && Math.abs(slip) > 115 * D) { this.yaw = wrap(this.yaw + Math.PI); this.switch = !this.switch; }
    if (impact > lerp(9.5, 13, pw)) this.fall('landed hard', 0);
  }

  trees(dt) {
    this.brush = Math.max(0, this.brush - dt * 3);
    if (!this.forest) return;
    const k = this.forest.hit(this.x, this.z, 0.34, this.y - this.ground);
    if (!k) return;
    if (k.d < k.r + 0.34) {
      const nx = (this.x - k.x) / k.d, nz = (this.z - k.z) / k.d, vn = this.vx * nx + this.vz * nz;
      this.x = k.x + nx * (k.r + 0.35); this.z = k.z + nz * (k.r + 0.35);
      if (vn < 0) { this.vx -= 1.25 * vn * nx; this.vz -= 1.25 * vn * nz; this.emit('tree', clamp(-vn / 10)); if (-vn > 3.2) { this.vx *= 0.35; this.vz *= 0.35; this.fall('hit a tree', 0); } }
    } else if (k.brush) { this.brush = Math.max(this.brush, k.brush * smooth(2, 8, this.speed)); const q = 1 - 0.5 * k.brush * dt; this.vx *= q; this.vz *= q; }
  }

  fall(why, side) {
    this.mode = 'fall'; this.modeT = 0; this.falls++; this.fallWhy = why; this.fallSide = side || (Math.random() < 0.5 ? -1 : 1);
    this.fallSpeed = Math.hypot(this.vx, this.vz); this.contact = true; this.scrub = 0; this.carve = 0; this.tip = 0; this.badT = 0; this.wobble = 0;
    this.emit('fall', clamp(this.fallSpeed / 18));
  }

  // body slides and tumbles; limbs are handled by the renderer's ragdoll
  stepFall(dt) {
    const S = this.surf, n = this.n; this.t.normal(this.x, this.z, n); this.t.surface(this.x, this.z, S);
    const h = this.t.height(this.x, this.z); this.ground = h; let { vx, vy, vz } = this;
    vy -= G * dt; const L = this.y - h, v = Math.hypot(vx, vy, vz);
    if (L < 0.48) {
      const q = vx * n[0] + vy * n[1] + vz * n[2]; if (q < 0) { const b = q < -3 ? 1.18 : 1; vx -= b * q * n[0]; vy -= b * q * n[1]; vz -= b * q * n[2]; }
      this.y = h + Math.max(0.3, L - 3 * dt); const mu = lerp(lerp(0.72, 0.42, S.ice), 1.0, smooth(0.1, 0.3, S.powder)) * (1 + this.modeT * 0.4), dv = Math.min(v, mu * G * n[1] * dt); if (v > 1e-3) { vx -= vx / v * dv; vy -= vy / v * dv; vz -= vz / v * dv; }
    }
    this.x += vx * dt; this.y += vy * dt; this.z += vz * dt; Object.assign(this, { vx, vy, vz, speed: v, vf: v, vl: 0 });
    this.yaw = wrap(this.yaw + this.fallSide * Math.min(4, v * 0.4) * dt); this.dist += v * dt;
    const k = this.forest?.hit(this.x, this.z, 0.4, 0.4); if (k && k.d < k.r + 0.4) { const nx = (this.x - k.x) / k.d, nz = (this.z - k.z) / k.d; this.x = k.x + nx * (k.r + 0.42); this.z = k.z + nz * (k.r + 0.42); const q = this.vx * nx + this.vz * nz; if (q < 0) { this.vx -= 1.3 * q * nx; this.vz -= 1.3 * q * nz; } }
    if ((this.modeT > 1.3 && v < 0.9) || this.modeT > 5) this.getUp();
  }
  // back onto the run at a given distance, facing down it
  rescue(route, s) {
    const i = clamp(Math.round(s / 2), 1, route.n - 2), keep = { dist: this.dist, topSpeed: this.topSpeed, falls: this.falls, switch: this.switch };
    this.reset(route.x[i], route.z[i], Math.atan2(route.tx[i], -route.tz[i]), 1.5); Object.assign(this, keep); this.emit('up');
  }
  getUp() {
    const keep = { dist: this.dist, topSpeed: this.topSpeed, falls: this.falls, brakeSide: this.brakeSide, switch: this.switch };
    this.t.normal(this.x, this.z, this.n); const fall = Math.atan2(this.n[0], -this.n[2]);
    // face across the slope, on whichever side is closer, ready to go
    this.reset(this.x, this.z, wrap(fall + (wrap(this.yaw - fall) > 0 ? 1 : -1) * 0.9)); Object.assign(this, keep, { mode: 'up', modeT: 0 }); this.emit('up');
  }
}
export { wrap };
