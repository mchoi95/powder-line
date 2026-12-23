// Turns physics state into a living body. Two different athletes: a skier who faces down the
// hill over two independent legs, and a snowboarder who stands sideways and tips toe to heel.
import * as THREE from 'three';
import { J, BONES, BI } from './skeleton.js';
import { clamp, lerp, smooth, vnoise } from '../world/noise.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), B = Object.fromEntries(Object.entries(J).map(([k, v]) => [k, V(...v)]));
const len = (a, b) => B[a].distanceTo(B[b]);
const hintOf = (n) => (n.startsWith('hand') ? V(0, 0, -1) : n.startsWith('foot') ? V(0, 1, 0) : V(0, 0, 1));
function frame(o, y, hint, m) { const Y = y.clone().normalize(), Z = hint.clone().addScaledVector(Y, -hint.dot(Y)); if (Z.lengthSq() < 1e-8) Z.set(Y.y, Y.z, Y.x).addScaledVector(Y, -Z.dot(Y)); Z.normalize(); const X = V().crossVectors(Y, Z); return m.makeBasis(X, Y, Z).setPosition(o); }
const INV = BONES.map(([n, a, b]) => frame(B[a], B[b].clone().sub(B[a]), hintOf(n), new THREE.Matrix4()).invert());
const lin = (o, ...t) => { const r = o.clone(); for (let i = 0; i < t.length; i += 2) r.addScaledVector(t[i], t[i + 1]); return r; };
// critically-ish damped spring, used wherever muscle or cloth should lag
class Sp { constructor(x = 0, f = 6, z = 0.8) { this.x = x; this.v = 0; this.f = f * 6.283; this.z = z; } to(t, dt) { const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) { this.v += (this.f * this.f * (t - this.x) - 2 * this.z * this.f * this.v) * h; this.x += this.v * h; } return this.x; } }
class SpV { constructor(f, z) { this.s = [0, 1, 2].map(() => new Sp(0, f, z)); this.o = V(); this.first = true; } to(t, dt) { const a = t.toArray(); this.s.forEach((s, i) => { if (this.first) s.x = a[i]; s.to(a[i], dt); }); this.first = false; return this.o.set(this.s[0].x, this.s[1].x, this.s[2].x); } }

export class Pose {
  constructor() {
    this.m = BONES.map(() => new THREE.Matrix4()); this.p = {}; this.hint = {}; this.gear = { skiR: new THREE.Matrix4(), skiL: new THREE.Matrix4(), board: new THREE.Matrix4(), poleR: new THREE.Matrix4(), poleL: new THREE.Matrix4(), bootR: new THREE.Matrix4(), bootL: new THREE.Matrix4() };
    this.s = { turn: new Sp(0, 1.9, 0.9), look: new Sp(0, 1.5, 0.95), leg: new Sp(0.9, 5, 0.75), pitch: new Sp(0.3, 1.7, 0.85), bob: new Sp(0, 3.2, 0.35), sway: new Sp(0, 2.2, 0.45), slip: new Sp(0, 2.4, 0.9), lead: new Sp(1, 1.7, 0.85), back: new Sp(0, 1.6, 0.9), tuckUp: new Sp(0, 3.2, 0.8), lean: new Sp(0, 5, 0.9), arms: new Sp(0, 2.2, 0.6), flex: new Sp(0, 6, 0.6), pitchSki: new Sp(0, 2.5, 0.6), breathe: 0 };
    this.hR = new SpV(3.0, 0.62); this.hL = new SpV(3.0, 0.62); this.plant = { R: 0, L: 0, pR: V(), pL: V() }; this.lastSign = 0; this.t = 0; this.rag = null; this.blend = 1; this.f = V(); this.r = V(); this.n = V(0, 1, 0); this.contacts = []; this.pushPhase = 0; this.head = V(); this.com = V();
  }
  ik(a, c, l1, l2, hint) { const d = c.clone().sub(a); let L = d.length(); const mx = (l1 + l2) * 0.998; if (L > mx) { d.multiplyScalar(mx / L); L = mx; } const e = a.clone().add(d), u = d.clone().normalize(), k = clamp((l1 * l1 + L * L - l2 * l2) / (2 * L * l1), -1, 1), h = hint.clone().addScaledVector(u, -hint.dot(u)).normalize(); return [a.clone().addScaledVector(u, l1 * k).addScaledVector(h, l1 * Math.sqrt(1 - k * k)), e]; }

  update(R, dt, kind, terrain) {
    if (this.sw === undefined) this.sw = R.switch;
    if (this.sw !== R.switch) { // the frame turned end for end: keep every limb where it was
      this.sw = R.switch; if (kind === 'board') { for (const k of ['turn', 'lean', 'sway', 'look']) { this.s[k].x *= -1; this.s[k].v *= -1; } this.s.lead.x *= -1; for (const h of [this.hR, this.hL]) { h.s[0].x *= -1; h.s[0].v *= -1; } }
    }
    if (kind === 'ski' && R.switch) { const q = Object.create(R); Object.assign(q, { edge: -R.edge, lat: -R.lat, lean: -R.lean, imbalance: -R.imbalance, steer: -R.steer, real: R, yaw: R.yaw + Math.PI }); R = q; }
    this.t += dt; const s = this.s, n = this.n.set(...R.n), up0 = V(0, 1, 0), t = this.t;
    if (!R.contact) n.lerp(up0, 0.4).normalize();
    const f = this.f.set(Math.sin(R.yaw), 0, -Math.cos(R.yaw)); f.addScaledVector(n, -f.dot(n)).normalize(); const r = this.r.crossVectors(f, n);
    const turn = s.turn.to(clamp(R.lat / 11, -1.2, 1.2), dt), lean = s.lean.to(R.lean, dt), slip = s.slip.to(clamp(R.slip, -1.4, 1.4), dt), speed = R.speed;
    s.lead.to(1, dt); const airy = R.contact ? 0 : smooth(0.1, 0.4, R.airTime), want = R.contact ? R.leg : lerp(Math.min(R.leg, 1), (R.flipDir ? 0.6 : lerp(0.76, 0.56, R.grabAmt)) + 0.26 * smooth(0.34, 0.08, R.eta) * (1 - 0.6 * R.grabAmt), airy);
    const bump = R.contact ? R.rough * 1.1 : 0, bob = s.bob.to(clamp((R.load - 1) * 0.055, -0.08, 0.12), dt), wob = R.wobble, L = s.leg.to(want, dt); s.tuckUp.to(R.contact ? 0 : R.flipDir ? 1 : R.grabAmt * 0.8, dt);
    const sway = s.sway.to(clamp(R.imbalance * 0.5 + (wob > 0.05 ? Math.sin(t * 17) * wob * 0.35 : 0), -0.6, 0.6), dt), flex = clamp((0.94 - L) / 0.36), breathe = Math.sin(t * (1.5 + speed * 0.03)) * 0.006;
    const g0 = terrain.height(R.x, R.z); if (R.contact) { this.lift = Math.max(0, (this.lift || 0) - dt * (1.2 + 9 * (this.lift || 0))); } else this.lift = Math.max(0, R.y - L - g0);
    const M = V(R.x, g0 + this.lift, R.z); if (R.contact) M.addScaledVector(n, -R.sink * 0.86 * smooth(0.03, 0.12, R.sink)); this.M = M;
    s.flex.to(R.contact ? clamp(Math.abs(R.edge) * 0.05 * R.load, 0, 0.09) : 0, dt);
    const st = { n, f, r, M, turn, lean, slip, L, flex, bump, bob, sway, wob, breathe, speed, dt, t, up: lin(V(), n, Math.cos(lean), r, Math.sin(lean)).normalize() };
    this.legacyJoints = this.rag ? this.snapshot() : null;
    if (R.mode === 'fall') { if (!this.rag) this.startRag(R); this.ragStep(R, dt, terrain, kind); }
    else { if (this.rag) { this.from = this.snapshot(); this.blend = 0; this.rag = null; } if (kind === 'ski') this.skier(R, st, terrain); else this.boarder(R, st, terrain); if (Math.abs(R.flip) > 0.002) this.tumble(R); if (this.blend < 1) { this.blend = Math.min(1, this.blend + dt / 0.95); const k = smooth(0, 1, this.blend); for (const q in this.from) if (this.p[q]) this.p[q].lerpVectors(this.from[q], this.p[q], k); } }
    this.bones(kind, R);
  }
  // flips turn the whole rider, kit included, about the hips
  tumble(R) {
    const v = Math.hypot(R.vx, R.vz) || 1, axis = V(-R.vz / v, 0, R.vx / v), c = this.p.pelvis.clone().lerp(this.p.chest, 0.25).lerp(this.p.ankR.clone().lerp(this.p.ankL, 0.5), 0.12), q = new THREE.Quaternion().setFromAxisAngle(axis, -R.flip);
    for (const k in this.p) this.p[k].sub(c).applyQuaternion(q).add(c); for (const k in this.hint) this.hint[k] = this.hint[k].clone().applyQuaternion(q);
    const T = new THREE.Matrix4().makeTranslation(c.x, c.y, c.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)); for (const m of Object.values(this.gear)) m.premultiply(T);
  }
  snapshot() { return Object.fromEntries(Object.entries(this.p).map(([k, v]) => [k, v.clone()])); }

  // torso chain; dir(pitch, side) returns the spine direction, face() the way each segment looks
  torso(pel, dirs, faces) {
    const p = this.p, h = this.hint; p.pelvis = pel; p.spine = lin(pel, dirs[0], len('pelvis', 'spine')); p.chest = lin(p.spine, dirs[1], len('spine', 'chest')); p.neck = lin(p.chest, dirs[2], len('chest', 'neck')); p.head = lin(p.neck, dirs[3], len('neck', 'head')); p.top = lin(p.head, dirs[4], len('head', 'top'));
    ['pelvis', 'spine', 'chest', 'neck', 'head'].forEach((k, i) => (h[k] = faces[i].clone().negate()));
    const T = new THREE.Matrix4(), at = (bone, a, b, j) => B[j].clone().applyMatrix4(frame(p[a], p[b].clone().sub(p[a]), h[bone], T).multiply(INV[BI[bone]]));
    p.hipR = at('pelvis', 'pelvis', 'spine', 'hipR'); p.hipL = at('pelvis', 'pelvis', 'spine', 'hipL'); p.shoR = at('chest', 'chest', 'neck', 'shoR'); p.shoL = at('chest', 'chest', 'neck', 'shoL');
  }
  leg(S, ankle, hint, toe) { const p = this.p, [k, e] = this.ik(p['hip' + S], ankle, len('hipR', 'kneR'), len('kneR', 'ankR'), hint); p['kne' + S] = k; p['ank' + S] = e; p['toe' + S] = lin(e, toe, 0.2); this.hint['thigh' + S] = hint.clone().negate(); this.hint['shin' + S] = hint.clone().negate(); }
  arm(S, hand, hint, handDir, thumb) { const p = this.p, w = lin(hand, handDir, -len('wriR', 'hanR')), [k, e] = this.ik(p['sho' + S], w, len('shoR', 'elbR'), len('elbR', 'wriR'), hint); p['elb' + S] = k; p['wri' + S] = e; p['han' + S] = lin(e, handDir, len('wriR', 'hanR')); this.hint['uarm' + S] = hint; this.hint['farm' + S] = hint; this.hint['hand' + S] = thumb; }

  skier(R, st, terrain) {
    const { n, f, r, M, turn, lean, slip, flex, bump, bob, sway, breathe, speed, dt, t, up } = st, s = this.s, g = this.gear, abs = Math.abs(turn), sg = Math.sign(R.edge) || 1;
    const air = R.contact ? 0 : smooth(0.08, 0.35, R.airTime), pw = smooth(0.1, 0.28, R.surf.powder || 0), tuck = R.tuckAmt * smooth(3, 7, speed), wedge = R.wedge, push = R.pushT, rv = s.back.to(R.switch ? 1 : 0, dt), tk = s.tuckUp.x, spin = R.contact ? 0 : clamp(R.yawRate * 0.1, -0.7, 0.7), side = (this.lookSide = R.switch && Math.abs(R.steer) > 0.35 ? -Math.sign(R.steer) : this.lookSide || 1);
    this.contacts.length = 0; const ank = {}, skis = {};
    // each ski follows its own patch of snow
    for (const [S, q] of [['R', 1], ['L', -1]]) {
      const inside = q === sg ? 1 : 0, ed = Math.abs(R.edge), w = lerp(0.125, 0.1, pw) + 0.075 * smooth(0.2, 1, ed) + 0.16 * wedge + 0.03 * air, lead = (inside ? 0.075 : -0.02) * smooth(0.15, 0.8, ed);
      const yaw = -q * 0.27 * wedge + (push > 0.05 ? q * 0.2 * push * Math.max(0, Math.sin(this.pushPhase + (q > 0 ? 0 : Math.PI))) : 0), e = R.edge * (inside ? 0.96 : 1) - q * 0.3 * wedge + sway * 0.15;
      const c = lin(M, r, q * w, f, lead), h = R.contact ? clamp(terrain.height(c.x, c.z) - R.sink * 0.86 - c.y + (c.y - M.y) * 0, -0.22, 0.22) : 0; c.y += R.contact ? h * 0.85 : 0;
      const ff = lin(V(), f, Math.cos(yaw), r, Math.sin(yaw)), rr = lin(V(), r, Math.cos(yaw), f, -Math.sin(yaw)); const nose = s.pitchSki.x + (air ? 0.06 * air : 0); const fp = lin(V(), ff, Math.cos(nose), n, Math.sin(nose)).normalize(), nn = V().crossVectors(rr, fp).normalize();
      const eu = lin(V(), nn, Math.cos(e), rr, Math.sin(e)).normalize(), er = V().crossVectors(fp, eu); c.addScaledVector(nn, 0.045 * Math.abs(Math.sin(e)) + 0.006 + bump * 0.6 * (inside ? 0.6 : 1));
      if (push > 0.05) c.addScaledVector(nn, 0.05 * push * Math.max(0, -Math.sin(this.pushPhase + (q > 0 ? 0 : Math.PI)))).addScaledVector(rr, q * 0.13 * push * Math.max(0, Math.sin(this.pushPhase + (q > 0 ? 0 : Math.PI))));
      g['ski' + S].makeBasis(er, eu, fp.clone().negate()).setPosition(c); ank[S] = lin(c, eu, 0.045 + 0.132, fp, -0.02); skis[S] = { eu, fp, er, c }; g['boot' + S].makeBasis(er, eu, fp.clone().negate()).setPosition(ank[S]);
      this.contacts.push({ c, f: R.switch ? fp.clone().negate() : fp, r: er, w: 0.05, len: 0.84, inside, q, e });
    }
    this.pushPhase += dt * (push > 0.05 ? 5.2 : 0); s.pitchSki.to(R.contact ? pw * (0.03 + 0.10 * (1 - smooth(3, 12, speed)) + R.aft * 0.05 + R.sinkV * 0.05) : -0.03, dt);
    // hips lead into the turn, shoulders stay quiet and face down the hill
    const Hp = clamp(st.L - 0.055 + breathe * 0.4 - bump, 0.5, 0.99) - 0.05 * abs + 0.02 * air, back = 0.06 + 0.5 * Math.max(0, 0.93 - st.L) * 0.62 + 0.05 * R.brake;
    const pel = lin(M, up, Hp, f, -back + R.tuckAmt * 0.02, r, sway * 0.12);
    const counter = clamp(-slip * 0.78 * (1 - rv) - turn * 0.34 * smooth(3, 9, speed) + spin + rv * side * 0.72, -1.15, 1.15), pitch = s.pitch.to(0.5 - 0.2 * rv + tk * 0.42 + flex * 0.5 + tuck * 0.62 + abs * 0.12 + 0.12 * R.brake - 0.12 * pw + 0.14 * push + bob * 1.2, dt);
    const dir = (pt, ln, yw) => { const fy = lin(V(), f, Math.cos(yw), r, Math.sin(yw)); return [lin(V(), n, Math.cos(pt) * Math.cos(ln), fy, Math.sin(pt), r, Math.sin(ln) * Math.cos(pt)).normalize(), fy]; };
    const hl = lean * 0.72 + sway * 0.4, tl = lean * 0.36 - sway * 0.5, look = s.look.to(clamp((-slip * 0.85 + R.steer * 0.42 - turn * 0.12) * (1 - rv) + spin * 1.6 + rv * side * 1.95, -2, 2), dt);
    const a = [dir(pitch * 0.62, hl, counter * 0.42), dir(pitch * 0.95, lerp(hl, tl, 0.5), counter * 0.72), dir(pitch * 1.18, tl, counter), dir(pitch * 0.62, tl * 0.7, lerp(counter, look, 0.5)), dir(pitch * 0.1 - 0.05 + tuck * 0.05, lean * 0.22, look)];
    this.torso(pel, a.map((x) => x[0]), a.map((x) => x[1]));
    const kh = (S, q) => { const o = skis[S]; return lin(V(), o.fp, 1, o.er, q * 0.06 + turn * 0.24, n, 0.15).normalize(); };
    for (const [S, q] of [['R', 1], ['L', -1]]) this.leg(S, ank[S], kh(S, q), skis[S].fp);
    // pole plants mark the start of each new turn
    const sign = Math.abs(R.edge) > 0.1 ? Math.sign(R.edge) : this.lastSign; if (sign !== this.lastSign && this.lastSign && speed > 3.5 && speed < 21 && R.contact && tuck < 0.5 && !R.switch && R.brake < 0.3) { const S = sign > 0 ? 'R' : 'L'; this.plant[S] = 1; this.plant['p' + S].copy(lin(M, f, 0.75 + speed * 0.045, r, sign * 0.5)); this.plant['p' + S].y = terrain.height(this.plant['p' + S].x, this.plant['p' + S].z); this.planted = true; } this.lastSign = sign;
    const cf = a[2][1], cr = V().crossVectors(cf, n), cu = lin(V(), a[2][0], 0.45, up, 0.55).normalize(), arms = s.arms.to(Math.abs(sway) * 0.9 + air * 0.55 + st.wob * 0.5, dt);
    for (const [S, q] of [['R', 1], ['L', -1]]) {
      const P = (this.plant[S] = Math.max(0, this.plant[S] - dt * 2.5)), pp = Math.sin(clamp(P) * Math.PI), out = q === Math.sign(turn) ? 0 : 1, ph = Math.sin(this.pushPhase * 0.5) * push;
      let o = V(q * (0.33 + 0.08 * out * abs + 0.26 * arms), -0.17 - 0.03 * out + 0.16 * arms + 0.1 * pp - bob * 0.8 + breathe, 0.43 + 0.13 * pp - 0.05 * abs * (1 - out));
      o.lerp(V(q * 0.1, -0.13, 0.52), tuck); if (push > 0.02) o.add(V(0.02 * q, 0.12 * ph, 0.24 * ph - 0.12 * push)); if (R.brake > 0.05 && !wedge) o.add(V(q * 0.05, 0.05 * R.brake, 0)); if (rv > 0.05) o.add(V(q * 0.07, 0.03, -0.08).multiplyScalar(rv)); if (tk > 0.02 && R.flipDir) o.lerp(V(q * 0.2, -0.3, 0.42), tk);
      const l = (S === 'R' ? this.hR : this.hL).to(o, dt), hand = lin(this.p.chest, cr, l.x, cu, l.y + 0.05, cf, l.z);
      if (R.grabAmt > 0.01 && S === 'R') { const o1 = skis[R.grab === 'front' ? 'L' : 'R'], e1 = R.grab === 'front' ? -1 : 1; hand.lerp(R.grab === 'tail' ? lin(o1.c, o1.fp, -0.62, o1.eu, 0.05) : R.grab === 'nose' ? lin(o1.c, o1.fp, 0.72, o1.eu, 0.07) : lin(o1.c, o1.er, 0.07 * e1, o1.fp, 0.16, o1.eu, 0.02), smooth(0, 1, R.grabAmt)); }
      let pd = lin(V(), n, -0.78 + tuck * 0.55, cf, -0.52 - 0.45 * tuck + 0.25 * ph, cr, q * (0.14 + 0.1 * arms + sway * q * 0.2)).normalize(); if (pp > 0.02) pd.lerp(this.plant['p' + S].clone().sub(hand).normalize(), smooth(0, 0.6, pp)).normalize();
      if (R.contact) { const tip = lin(hand, pd, 1.12), th = terrain.height(tip.x, tip.z) + 0.01; if (tip.y < th) pd.y += (th - tip.y) / 1.12; pd.normalize(); }
      const hd = lin(V(), cf, 0.86, cr, -q * 0.22, cu, 0.05 - 0.2 * tuck).normalize(); this.arm(S, hand, lin(V(), cr, q * 0.75 - 0.35 * tuck * q, cf, -0.45, n, -0.62), hd, pd.clone().negate());
      const px = V().crossVectors(pd, cf).normalize(), pz = V().crossVectors(px, pd.clone().negate()); g['pole' + S].makeBasis(px, pd.clone().negate(), pz).setPosition(lin(this.p['han' + S], pd, -0.045));
    }
  }

  boarder(R, st, terrain) {
    const { n, f, r, M, turn, lean, slip, flex, bump, bob, sway, breathe, speed, dt, up } = st, s = this.s, g = this.gear, F = R.facing, N = R.switch ? -1 : 1, fc = r.clone().multiplyScalar(F), lead = s.lead.x, sw = s.back.to(R.switch ? 1 : 0, dt), tk = s.tuckUp.x, spin = R.contact && !R.rev ? 0 : clamp(-R.yawRate * F * 0.085, -0.75, 0.75);
    const air = R.contact ? 0 : smooth(0.08, 0.35, R.airTime), pw = smooth(0.1, 0.28, R.surf.powder || 0), toe = clamp(lean * F * 1.35, 0, 1), heel = clamp(-lean * F * 1.35, 0, 1), tuck = R.tuckAmt * smooth(3, 7, speed), push = R.pushT; this.contacts.length = 0;
    const nose = s.pitchSki.to(R.contact ? pw * (0.05 + 0.12 * (1 - smooth(3, 11, speed)) + R.sinkV * 0.06) : 0.08, dt) + push * 0.05 * Math.sin(this.pushPhase); this.pushPhase += dt * (push > 0.05 ? 7 : 0);
    const fp = lin(V(), f, Math.cos(nose), n, Math.sin(nose)).normalize(), nn = V().crossVectors(r, fp).normalize(), e = R.edge + sway * 0.12, eu = lin(V(), nn, Math.cos(e), r, Math.sin(e)).normalize(), er = V().crossVectors(fp, eu), c = lin(M, nn, 0.125 * Math.abs(Math.sin(e)) + 0.006 + bump * 0.6);
    const gu = R.grabAmt > 0.01 && (R.grab === 'nose' || R.grab === 'tail') ? smooth(0, 1, R.grabAmt) * 0.32 * (R.grab === 'nose' ? 1 : -1) : 0; if (gu) { const f0 = fp.clone(), u0 = eu.clone(); fp.multiplyScalar(Math.cos(gu)).addScaledVector(u0, Math.sin(gu)); eu.multiplyScalar(Math.cos(gu)).addScaledVector(f0, -Math.sin(gu)); }
    g.board.makeBasis(er.clone().multiplyScalar(F), eu, fp.clone().multiplyScalar(-N)).setPosition(c); this.contacts.push({ c, f: fp, r: er, w: 0.127, len: 0.72, inside: 0, q: 0, e });
    const front = F > 0 ? 'L' : 'R', back = F > 0 ? 'R' : 'L', ftoe = er.clone().multiplyScalar(F), ank = {}, td = {};
    for (const [S, d, a] of [[front, 0.265, N > 0 ? 0.3 : 0.1], [back, -0.265, N > 0 ? -0.1 : -0.3]]) { td[S] = lin(V(), ftoe, Math.cos(a), fp, Math.sin(a)).normalize(); ank[S] = lin(c, fp, d, eu, 0.022 + 0.132 + s.flex.x * 0.05, td[S], -0.035); const x = V().crossVectors(td[S], eu); g['boot' + S].makeBasis(x, eu, td[S].clone().negate()).setPosition(ank[S]); }
    // toeside: hips over the edge, knees driving. heelside: sit into it like a chair.
    const Hp = clamp(st.L - 0.015 + breathe * 0.4 - bump, 0.48, 0.93) - 0.03 * heel - 0.03 * Math.abs(turn) + 0.02 * air;
    const pel = lin(M, up, Hp, fc, -0.05 - 0.2 * heel - 0.17 * flex + 0.075 * toe, f, -0.015 - 0.07 * pw - 0.05 * R.brake + 0.02 * tuck);
    const tw = clamp(turn * F * 0.24, -0.35, 0.35), pitch = s.pitch.to(0.2 - 0.05 * sw + tk * (R.grab === 'front' && !R.flipDir ? 0.5 : 0.62) + flex * 0.62 + heel * 0.5 - toe * 0.05 + tuck * 0.55 + bob, dt), look = s.look.to(clamp(1.24 + slip * F * 0.75 - (R.contact ? R.steer * F * 0.28 : 0) + spin * 1.5, 0.1, 2.2), dt), brk = clamp(slip * F * 0.5, -0.6, 0.7);
    const dir = (pt, ln, yw) => { const fy = lin(V(), fc, Math.cos(yw), f, Math.sin(yw)); return [lin(V(), n, Math.cos(pt) * Math.cos(ln), fy, Math.sin(pt), r, Math.sin(ln) * Math.cos(pt)).normalize(), fy]; };
    const hl = lean * 0.75 + sway * 0.4, tl = lean * (0.42 - 0.12 * heel) - sway * 0.6;
    const op = lead * (1 - 0.24 * sw), gl = R.grabAmt * (R.grab === 'nose' ? 0.95 : R.grab === 'tail' ? -1.25 : R.grab === 'front' ? 0.35 : -0.45); // in switch the shoulders stay more closed; reaching for a grab folds towards it
    const a = [dir(pitch * 0.6, hl, op * 0.42 - tw * 0.4 + brk * 0.3 + spin * 0.4 + gl * 0.4), dir(pitch, lerp(hl, tl, 0.5), op * 0.6 - tw * 0.8 + brk * 0.6 + spin * 0.75 + gl * 0.8), dir(pitch * 1.1, tl, op * 0.82 - tw * 1.3 + brk + spin + gl), dir(pitch * 0.5, tl * 0.7, lerp(op * 0.82, look, 0.55)), dir(0.02 + pitch * 0.08, lean * 0.2, look)];
    this.torso(pel, a.map((x) => x[0]), a.map((x) => x[1]));
    for (const [S, q] of [[front, 1], [back, -1]]) this.leg(S, ank[S], lin(V(), fc, 0.86 + 0.2 * toe, fp, q * 0.34, n, 0.2).normalize(), td[S]);
    const arms = s.arms.to(Math.abs(sway) * 1.1 + 0.16 * sw + air * 0.6 * (1 - 0.7 * tk) + st.wob * 0.6 + 0.1 * Math.abs(turn), dt), cu = lin(V(), a[2][0], 0.5, up, 0.5).normalize();
    for (const [S, q] of [[front, 1], [back, -1]]) {
      const o = V(q * (0.4 + 0.15 * arms - 0.12 * tuck + (q < 0 ? 0.02 : 0)), -0.27 + 0.3 * arms + 0.07 * heel * (q > 0 ? 1 : 0.4) - bob * 0.8 + breathe, (q > 0 ? 0.24 : 0.12) + 0.17 * heel - 0.04 * toe + 0.1 * tuck);
      const l = (S === 'R' ? this.hR : this.hL).to(o, dt), hand = lin(this.p.chest, f, l.x, cu, l.y + 0.03, fc, l.z + pitch * 0.12), grabber = R.grabAmt > 0.01 && S === (R.grab === 'front' || R.grab === 'nose' ? front : back); if (grabber) hand.lerp(R.grab === 'nose' ? lin(c, fp, 0.7, eu, 0.08) : R.grab === 'tail' ? lin(c, fp, -0.7, eu, 0.08) : R.grab === 'front' ? lin(c, er, -0.135 * F, fp, 0.06, eu, 0.03) : lin(c, er, 0.135 * F, fp, -0.03, eu, 0.03), smooth(0, 1, R.grabAmt)); const hd = lin(V(), f, q * 0.72, fc, 0.42, n, -0.42).normalize(); this.arm(S, hand, lin(V(), fc, -0.62, n, -0.55, f, q * 0.35), hd, lin(V(), fc, 0.55, n, 0.75).normalize());
    }
    g.poleR.makeScale(0, 0, 0); g.poleL.makeScale(0, 0, 0);
  }

  startRag(R) {
    const v = V(R.vx, R.vy, R.vz), q = (this.rag = { v: {}, links: [] }), up = this.n, side = this.r.clone().multiplyScalar(R.fallSide || 1);
    const pts = ['pelvis', 'chest', 'neck', 'top', 'shoR', 'shoL', 'elbR', 'elbL', 'wriR', 'wriL', 'hipR', 'hipL', 'kneR', 'kneL', 'ankR', 'ankL']; q.pts = pts;
    for (const k of pts) { const o = this.p[k].clone().sub(this.p.ankR), h = o.dot(up); q.v[k] = v.clone().addScaledVector(side, h * 2.6).addScaledVector(v.clone().normalize(), h * clamp(R.fallSpeed * 0.2, 0.5, 3.2)).add(V(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(1.4)); }
    const L = (a, b, s = 1) => q.links.push([a, b, len(a, b), s]); for (const [a, b] of [['pelvis', 'chest'], ['chest', 'neck'], ['neck', 'top'], ['pelvis', 'neck'], ['chest', 'top'], ['shoR', 'shoL'], ['shoR', 'chest'], ['shoL', 'chest'], ['shoR', 'neck'], ['shoL', 'neck'], ['shoR', 'pelvis'], ['shoL', 'pelvis'], ['hipR', 'hipL'], ['hipR', 'pelvis'], ['hipL', 'pelvis'], ['hipR', 'chest'], ['hipL', 'chest'], ['hipR', 'shoL'], ['hipL', 'shoR'], ['shoR', 'elbR'], ['elbR', 'wriR'], ['shoL', 'elbL'], ['elbL', 'wriL'], ['hipR', 'kneR'], ['kneR', 'ankR'], ['hipL', 'kneL'], ['kneL', 'ankL']]) L(a, b);
    q.links.push(['kneR', 'kneL', 0.24, 0.3, 'min'], ['ankR', 'ankL', 0.3, 0.3, 'min'], ['hipR', 'ankR', 0.45, 1, 'min'], ['hipL', 'ankL', 0.45, 1, 'min'], ['wriR', 'chest', 0.3, 1, 'min'], ['wriL', 'chest', 0.3, 1, 'min'], ['kneR', 'chest', 0.42, 1, 'min'], ['kneL', 'chest', 0.42, 1, 'min'], ['ankR', 'ankL', 0.75, 0.5, 'max']);
  }
  ragStep(R, dt, terrain, kind) {
    const q = this.rag, p = this.p, N = 3, h = dt / N, body = V(R.x, R.y, R.z);
    for (let s = 0; s < N; s++) {
      const old = {}; for (const k of q.pts) { old[k] = p[k].clone(); const v = q.v[k]; v.y -= 9.8 * h; v.multiplyScalar(1 - 0.35 * h); p[k].addScaledVector(v, h); }
      const c = V(); for (const k of q.pts) c.addScaledVector(p[k], 1 / q.pts.length); const pull = body.clone().sub(c).multiplyScalar(Math.min(1, h * 9)); for (const k of q.pts) p[k].add(pull);
      for (let i = 0; i < 7; i++) { for (const [a, b, l, st, m] of q.links) { const d = p[b].clone().sub(p[a]), D = d.length() || 1e-4; if ((m === 'min' && D > l) || (m === 'max' && D < l)) continue; d.multiplyScalar(((D - l) / D) * 0.5 * st); p[a].add(d); p[b].sub(d); }
        if (kind === 'board') { const d = p.ankL.clone().sub(p.ankR), D = d.length() || 1e-4; d.multiplyScalar(((D - 0.53) / D) * 0.5); p.ankR.add(d); p.ankL.sub(d); }
        for (const k of q.pts) { const g = terrain.height(p[k].x, p[k].z) - R.surf.powder * 0.35 + (k === 'pelvis' || k === 'chest' || k === 'top' ? 0.13 : k.startsWith('ank') ? 0.14 : 0.07); if (p[k].y < g) { p[k].y = g; const o = old[k]; p[k].x = lerp(p[k].x, o.x + R.vx * h, 0.25); p[k].z = lerp(p[k].z, o.z + R.vz * h, 0.25); } } }
      for (const k of q.pts) { q.v[k].copy(p[k]).sub(old[k]).divideScalar(h); if (q.v[k].length() > 30) q.v[k].setLength(30); }
    }
    const h_ = this.hint, right = p.shoR.clone().sub(p.shoL).normalize(), sp = p.neck.clone().sub(p.pelvis).normalize(), back = V().crossVectors(right, sp).normalize(), hr = p.hipR.clone().sub(p.hipL).normalize(), hb = V().crossVectors(hr, sp).normalize();
    p.spine = p.pelvis.clone().lerp(p.chest, 0.48); p.head = p.neck.clone().lerp(p.top, 0.26); h_.pelvis = hb; h_.spine = back; h_.chest = back; h_.neck = back; h_.head = back;
    for (const S of ['R', 'L']) { const sh = p['kne' + S].clone().sub(p['ank' + S]).normalize(), k = lin(V(), hb, -1).addScaledVector(sh, hb.dot(sh)).normalize(), fw = k; h_['thigh' + S] = hb; h_['shin' + S] = hb; p['toe' + S] = lin(p['ank' + S], fw, 0.2); const ax = p['wri' + S].clone().sub(p['elb' + S]).normalize(); p['han' + S] = lin(p['wri' + S], ax, 0.1); h_['uarm' + S] = back; h_['farm' + S] = back; h_['hand' + S] = back.clone().negate(); }
    const g = this.gear;
    if (kind === 'ski') for (const S of ['R', 'L']) { const eu = p['kne' + S].clone().sub(p['ank' + S]).normalize(), fw = p['toe' + S].clone().sub(p['ank' + S]).normalize(), er = V().crossVectors(fw, eu).normalize(); fw.crossVectors(eu, er); const b = new THREE.Matrix4().makeBasis(er, eu, fw.clone().negate()); g['boot' + S].copy(b).setPosition(p['ank' + S]); g['ski' + S].copy(b).setPosition(lin(p['ank' + S], eu, -0.177)); const ax = p['han' + S].clone().sub(p['wri' + S]).normalize(), pd = V().crossVectors(ax, back).normalize(), z = V().crossVectors(ax, pd); g['pole' + S].makeBasis(ax, pd.clone().negate(), z.negate()).setPosition(p['han' + S]); }
    else { const F = R.facing, N = R.switch ? -1 : 1, fw = p.ankL.clone().sub(p.ankR).normalize().multiplyScalar(F), mid = p.kneR.clone().add(p.kneL).sub(p.ankR).sub(p.ankL), eu = mid.addScaledVector(fw, -mid.dot(fw)).normalize(), er = V().crossVectors(fw, eu); g.board.makeBasis(er.clone().multiplyScalar(F), eu, fw.clone().multiplyScalar(-N)).setPosition(lin(p.ankL.clone().lerp(p.ankR, 0.5), eu, -0.155)); for (const S of ['R', 'L']) { const td = er.clone().multiplyScalar(F); g['boot' + S].makeBasis(V().crossVectors(td, eu), eu, td.clone().negate()).setPosition(p['ank' + S]); p['toe' + S] = lin(p['ank' + S], td, 0.2); } g.poleR.makeScale(0, 0, 0); g.poleL.makeScale(0, 0, 0); }
    this.contacts.length = 0;
  }
  bones() { const T = new THREE.Matrix4(); BONES.forEach(([n, a, b], i) => { this.m[i].multiplyMatrices(frame(this.p[a], this.p[b].clone().sub(this.p[a]), n.startsWith('foot') ? this.p['kne' + n.at(-1)].clone().sub(this.p[a]) : this.hint[n], T), INV[i]); }); this.head.copy(this.p.head); this.com.copy(this.p.pelvis).lerp(this.p.chest, 0.4); }
}
