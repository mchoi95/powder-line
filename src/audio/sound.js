// All sound is synthesised live from the physics. No recordings.
// Works with an OfflineAudioContext too, so every surface can be measured without speakers.
import { clamp, lerp, smooth, rng } from '../world/noise.js';
export class Sound {
  constructor(ctx) {
    this.c = ctx; const c = ctx, r = rng(5), sr = c.sampleRate; this.r = r;
    this.out = c.createGain(); this.out.gain.value = 0.9; const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 5; lim.attack.value = 0.004; lim.release.value = 0.18; this.out.connect(lim).connect(c.destination);
    // deep snow swallows sound: the whole world passes through this filter
    this.hush = c.createBiquadFilter(); this.hush.type = 'lowpass'; this.hush.frequency.value = 17000; this.hush.Q.value = 0.3; this.hush.connect(this.out);
    this.bus = c.createGain(); this.bus.connect(this.hush);
    const buf = (s, f) => { const b = c.createBuffer(2, s * sr, sr); for (let k = 0; k < 2; k++) f(b.getChannelData(k), k); return b; };
    this.white = buf(5, (d) => { for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1; });
    this.pink = buf(7, (d) => { let a = 0, b = 0, e = 0; for (let i = 0; i < d.length; i++) { const w = r() * 2 - 1; a = 0.99765 * a + w * 0.099; b = 0.963 * b + w * 0.2965; e = 0.57 * e + w * 1.0527; d[i] = (a + b + e + w * 0.1848) * 0.16; } });
    // grains: thousands of tiny snow crystals breaking
    this.grain = buf(4, (d) => { for (let k = 0; k < 5200; k++) { const p = (r() * (d.length - 400)) | 0, a = r() ** 3, l = 18 + r() * 110; for (let i = 0; i < l; i++) d[p + i] += (r() * 2 - 1) * a * Math.exp(-i / (l * 0.24)); } });
    // stick-slip chatter for ice
    this.chat = buf(3, (d) => { let p = 0; while (p < d.length - 3000) { const l = 700 + r() * 1100, a = 0.35 + r() * 0.65; for (let i = 0; i < l; i++) d[p + i] += (r() * 2 - 1) * a * Math.exp(-i / (l * 0.32)); p += (sr / 34) * (0.6 + r() * 0.8) | 0; } });
    this.flap = buf(4, (d) => { let p = 0; while (p < d.length - 4000) { const l = 1200 + r() * 1800, a = 0.3 + r() * 0.7; for (let i = 0; i < l; i++) d[p + i] += (r() * 2 - 1) * a * Math.sin(Math.PI * i / l) ** 2; p += (sr / 15) * (0.5 + r()) | 0; } });
    this.rev = c.createConvolver(); this.rev.normalize = true; this.rev.buffer = (() => { const b = c.createBuffer(2, sr * 1.1, sr); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let z = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; z += ((r() * 2 - 1) - z) * lerp(0.5, 0.07, clamp(t / 0.6)); d[i] = z * Math.exp(-t * 6.2) * (t < 0.018 ? 0 : 1); } } return b; })(); const rg = c.createGain(); rg.gain.value = 0.5; this.rev.connect(rg).connect(this.hush);
    const L = (this.L = {}), layer = (n, b, filters, o = {}) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.start(0, r() * 2); const g = c.createGain(); g.gain.value = 0; const p = c.createStereoPanner ? c.createStereoPanner() : null, fs = filters.map(([type, f, q, dB]) => { const k = c.createBiquadFilter(); k.type = type; k.frequency.value = f; k.Q.value = q ?? 0.7; if (dB) k.gain.value = dB; return k; }); let h = s; if (o.parallel) { const m = c.createGain(); fs.forEach((k) => { s.connect(k); k.connect(m); }); h = m; } else fs.forEach((k) => { h.connect(k); h = k; }); h.connect(g); if (p) { g.connect(p); p.connect(o.dry ? this.out : this.bus); } else g.connect(this.bus); L[n] = { s, g, f: fs, p }; };
    layer('air', this.pink, [['lowpass', 420, 0.4]], { dry: 1 }); // body of the wind
    layer('wind', this.pink, [['bandpass', 620, 0.55], ['highshelf', 3000, 0.7, -8]], { dry: 1 }); // past the helmet
    layer('ear', this.pink, [['bandpass', 1150, 5]], { dry: 1 }); layer('ear2', this.pink, [['bandpass', 1720, 7]], { dry: 1 }); // vents whistling
    layer('glide', this.white, [['highpass', 900, 0.5], ['lowpass', 5200, 0.5]]); // base on snow
    layer('cord', this.grain, [['bandpass', 2300, 0.7]]); // corduroy ticking past
    layer('carve', this.white, [['bandpass', 4300, 0.9], ['highshelf', 7000, 0.7, -7]]); // clean edge slicing
    layer('bite', this.grain, [['bandpass', 1500, 0.6], ['lowpass', 5200, 0.5]]); // crunch under load
    layer('scrape', this.white, [['bandpass', 1350, 0.65], ['peaking', 2600, 1.2, 5]]); layer('scrapeG', this.grain, [['bandpass', 950, 0.5]]);
    layer('ice', this.white, [['bandpass', 1870, 11], ['bandpass', 2790, 13], ['bandpass', 4120, 15], ['bandpass', 5650, 13]], { parallel: 1 }); // steel on glass
    layer('chat', this.chat, [['bandpass', 1250, 0.8], ['peaking', 3300, 2, 7]]); layer('rumble', this.pink, [['lowpass', 130, 1.1]]);
    layer('powder', this.white, [['lowpass', 1500, 0.35], ['highpass', 170, 0.5]]); layer('float', this.pink, [['lowpass', 260, 0.7]]); layer('sift', this.grain, [['bandpass', 5200, 0.6]]); // crystals sifting back
    layer('flap', this.flap, [['bandpass', 430, 0.8]], { dry: 1 }); layer('trees', this.pink, [['bandpass', 780, 0.9]], { dry: 1 });
    layer('calm', this.pink, [['lowpass', 520, 0.3]], { dry: 1 }); this.set('calm', 0.035);
    this.gust = 0; this.gt = 0; this.t = 0; this.bird = 4; this.s = {};
  }
  set(n, g, f, pan, q = 0) { const t = this.c.currentTime, L = this.L[n], k = 0.045; L.g.gain.setTargetAtTime(Math.max(0, g), t, k); if (f) L.f[q].frequency.setTargetAtTime(f, t, k * 1.6); if (pan !== undefined && L.p) L.p.pan.setTargetAtTime(clamp(pan, -1, 1), t, 0.08); }
  update(R, dt, o = {}) {
    this.t += dt; const v = R.speed, on = R.contact ? 1 : 0, S = R.surf, pw = smooth(0.1, 0.28, S.powder || 0), ice = (S.ice || 0) * (1 - pw), hard = 1 - pw, lat = Math.abs(R.lat) / 9.81, load = clamp(R.load, 0, 2.6), scr = clamp(R.scrub / 95), pan = clamp(R.lat / 26, -0.4, 0.4), slip = clamp(Math.abs(R.slip) / 0.5), tuck = R.tuckAmt || 0, fall = R.mode === 'fall';
    if ((this.gt -= dt) < 0) { this.gt = 0.5 + this.r() * 1.6; this.gust = this.r(); } this.gs = (this.gs ?? 0.5) + (this.gust - (this.gs ?? 0.5)) * dt * 1.4;
    // thick falling snow soaks up sound: less wind, softer edges, the world a step further away
    const W = this.wx, st = W?.storm ? W.storm * (1 - 0.85 * W.open) : 0, far = 1 - 0.52 * st; this.bus.gain.setTargetAtTime(1 - 0.36 * st, this.c.currentTime, 0.4);
    const va = Math.hypot(R.vx, R.vy, R.vz) / 25, w = va ** 1.75 * lerp(1, 0.86, tuck) * lerp(0.82, 1.2, this.gs), head = clamp((R.slip || 0) * 0.5, -0.5, 0.5);
    this.set('air', w * 0.62 * far, 240 + va * 420, -pan * 0.4); const whirl = on ? 0 : clamp((Math.abs(R.yawRate) + Math.abs(R.flipV || 0)) / 9) * 0.3; this.set('wind', (w * 0.60 + whirl * va) * far, 380 + va * 900 + this.gs * 140, head * 0.6 - pan * 0.3); this.set('ear', w * va * 0.34 * far * far, 860 + va * 520 + this.gs * 120, -0.55 - head); this.set('ear2', w * va * 0.22 * far * far, 1300 + va * 700, 0.55 - head);
    const vs = clamp(v / 22), g = on * hard; this.set('glide', g * (1 - ice * 0.75) * vs ** 1.2 * 0.075 * (0.6 + 0.4 * load), 700 + v * 40, pan); this.L.cord.s.playbackRate.setTargetAtTime(clamp(0.35 + v / 15, 0.3, 2.1), this.c.currentTime, 0.08); this.set('cord', g * S.groom * (1 - ice) * vs ** 0.8 * 0.26 * load ** 0.5, 1500 + v * 90, pan);
    const edge = smooth(0.12, 0.8, Math.abs(R.edge)) * on * hard, cv = R.carve * clamp(lat, 0, 1.6) * vs; this.set('carve', cv * (1 - ice) * 0.30, 3300 + v * 70 + lat * 500, pan * 1.4); this.L.bite.s.playbackRate.setTargetAtTime(clamp(0.5 + v / 17), this.c.currentTime, 0.08); this.set('bite', edge * lat * load * vs * (1 - ice) * 0.42, 1100 + v * 40, pan * 1.2);
    const sk = scr ** 0.75 * hard * on; this.set('scrape', sk * (1 - ice) * 0.62, 780 + v * 42, pan * 1.2); this.L.scrapeG.s.playbackRate.setTargetAtTime(clamp(0.4 + v / 14, 0.3, 2), this.c.currentTime, 0.08); this.set('scrapeG', sk * (1 - ice) * 0.9, 600 + v * 30, pan * 1.2);
    const ic = ice * on * (0.10 * vs + 0.95 * clamp(sk * 1.2 + edge * lat * vs * 0.9)), wob = 1 + 0.05 * Math.sin(this.t * 23) + 0.03 * Math.sin(this.t * 37.3); [1870, 2790, 4120, 5650].forEach((f, i) => this.set('ice', ic * 1.5, f * lerp(0.82, 1.14, vs) * wob * (1 + 0.012 * i), pan * 1.5, i)); this.L.chat.s.playbackRate.setTargetAtTime(clamp(0.5 + v / 20, 0.4, 1.7), this.c.currentTime, 0.06); this.set('chat', ic * 0.95, 1000 + v * 34, pan * 1.4); this.set('rumble', on * hard * (vs ** 1.5 * 0.34 + ice * vs * 0.5) * load, 95 + v * 2.5);
    const pd = pw * on * clamp(v / 11) ** 1.1; this.set('powder', pd * (0.36 + 0.26 * clamp(lat, 0, 1.3) + 0.14 * slip), 1150 + v * 80 + lat * 600, pan * 1.2); this.set('float', pd * (0.18 + 0.26 * clamp(load - 0.8, 0, 1.4)), 150 + v * 9); this.set('sift', pd * (0.10 + 0.18 * lat), 4300 + v * 60, -pan * 1.5);
    this.L.flap.s.playbackRate.setTargetAtTime(clamp(0.55 + va * 0.75, 0.4, 1.6), this.c.currentTime, 0.1); this.set('flap', va ** 2 * 0.62 * lerp(1, 0.35, tuck), 320 + va * 260, 0.12); const tr = o.tree || 0; this.set('trees', tr * clamp(v / 14) * 0.9, 480 + v * 34, o.treePan || 0);
    if (fall) { const k = clamp(v / 12); this.set('powder', k * 0.95, 900 + v * 40); this.set('scrape', k * 0.4 * (1 - pw), 700); this.set('float', k * 0.9, 190); }
    this.set('calm', 0.045 * (1 - clamp(v / 8) * 0.7) * (1 - 0.45 * st) + st * 0.05 * (W?.gust || 0), st ? lerp(520, 300, st) : 520); this.hush.frequency.setTargetAtTime(lerp(17000, 6800, pw * 0.8) * (1 - 0.74 * st), this.c.currentTime, 0.25);
    for (const e of o.events || []) this.event(e.type, e.power, pan);
    if ((this.bird -= dt) < 0) { this.bird = 9 + this.r() * 22; if (v < 9 && st < 0.4 && !W?.night) this.chirp(); }
  }
  hit(b, { type = 'bandpass', f = 400, f2, q = 1, g = 0.5, a = 0.004, d = 0.2, pan = 0, rate = 1, send = 0.35, delay = 0 }) {
    const c = this.c, t = c.currentTime + delay, s = c.createBufferSource(), k = c.createBiquadFilter(), e = c.createGain(), p = c.createStereoPanner(); s.buffer = b; s.playbackRate.value = rate; k.type = type; k.frequency.setValueAtTime(f, t); if (f2) k.frequency.exponentialRampToValueAtTime(f2, t + d); k.Q.value = q; e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + a + d); p.pan.value = clamp(pan, -1, 1); s.connect(k).connect(e).connect(p); p.connect(this.bus); if (send) { const z = c.createGain(); z.gain.value = send; p.connect(z).connect(this.rev); } s.start(t, this.r() * 2); s.stop(t + a + d + 0.05);
  }
  tone(f, f2, g, d, { type = 'sine', delay = 0, pan = 0, a = 0.004, send = 0.3 } = {}) { const c = this.c, t = c.currentTime + delay, o = c.createOscillator(), e = c.createGain(), p = c.createStereoPanner(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + d); p.pan.value = pan; o.connect(e).connect(p); p.connect(this.bus); if (send) { const z = c.createGain(); z.gain.value = send; p.connect(z).connect(this.rev); } o.start(t); o.stop(t + d + 0.05); }
  event(type, k = 1, pan = 0) {
    const W = this.white, P = this.pink, G = this.grain;
    if (type === 'land') { this.tone(92, 44, 0.55 * k + 0.12, 0.2); this.hit(P, { type: 'lowpass', f: 700, f2: 160, g: 0.9 * k + 0.2, d: 0.26 }); this.hit(G, { f: 1700, g: 0.6 * k + 0.1, d: 0.2, delay: 0.01 }); }
    else if (type === 'pop') { this.hit(W, { f: 1900, f2: 700, g: 0.16 * k, d: 0.11 }); this.tone(150, 80, 0.14 * k, 0.09); }
    else if (type === 'swing') { this.hit(W, { f: 900, f2: 2100, g: 0.2, a: 0.12, d: 0.32, pan }); this.hit(G, { f: 1300, g: 0.34, a: 0.1, d: 0.34, pan }); }
    else if (type === 'flip') this.hit(P, { f: 300, f2: 760, q: 0.8, g: 0.4, a: 0.22, d: 0.5 });
    else if (type === 'grab') { this.hit(P, { type: 'lowpass', f: 900, f2: 260, g: 0.3, d: 0.07 }); this.hit(W, { f: 1700, q: 1.5, g: 0.05, d: 0.04 }); }
    else if (type === 'plant') { this.hit(W, { f: 3600, q: 2, g: 0.09, d: 0.035, pan: pan || 0.3 * k }); this.tone(1350, 1100, 0.018, 0.05, { pan: 0.3 * k }); this.hit(G, { f: 1500, g: 0.13, d: 0.07, pan: 0.3 * k }); }
    else if (type === 'catch') { this.hit(W, { f: 2300, f2: 900, q: 1.4, g: 0.5, d: 0.12, pan }); this.tone(170, 70, 0.3, 0.12); }
    else if (type === 'fall') { this.tone(80, 36, 0.75, 0.32); this.hit(P, { type: 'lowpass', f: 900, f2: 140, g: 1.1, d: 0.6 }); for (let i = 1; i < 5; i++) { this.hit(P, { type: 'lowpass', f: 520 - i * 50, f2: 120, g: 0.75 * (0.5 + 0.5 * k) / i ** 0.5, d: 0.3, delay: i * (0.2 + this.r() * 0.12), pan: (this.r() - 0.5) * 0.8 }); this.hit(W, { f: 1100 + this.r() * 900, g: 0.2 / i, d: 0.2, delay: i * 0.24 }); } this.hit(G, { f: 3600, g: 0.4, d: 1.3, a: 0.12, delay: 0.25 }); }
    else if (type === 'tree') { this.tone(118, 70, 0.7 * k + 0.15, 0.16); this.hit(W, { f: 900, f2: 300, g: 0.5 * k + 0.1, d: 0.12 }); this.hit(P, { type: 'lowpass', f: 1500, f2: 300, g: 0.7, d: 1.1, a: 0.2, delay: 0.16 }); }
    else if (type === 'up') { this.hit(G, { f: 1500, g: 0.25, d: 0.22, a: 0.05 }); this.hit(G, { f: 1200, g: 0.22, d: 0.2, a: 0.05, delay: 0.42 }); }
    else if (type === 'go') { this.hit(W, { f: 2600, q: 2, g: 0.12, d: 0.05 }); this.hit(G, { f: 1300, g: 0.3, d: 0.3, a: 0.03 }); }
    else if (type === 'tap') this.hit(W, { f: 2100, f2: 1500, q: 3, g: 0.07, d: 0.03, send: 0.1 });
    else if (type === 'finish') [392, 587.3, 784].forEach((f, i) => { this.tone(f, f, 0.09, 1.7, { delay: i * 0.11, send: 0.8, a: 0.02 }); this.tone(f * 2.76, f * 2.76, 0.014, 0.7, { delay: i * 0.11, send: 0.8 }); });
  }
  chirp() { // a tit somewhere in the birches
    const p = this.r() * 1.6 - 0.8, f = 4300 + this.r() * 700, n = 2 + (this.r() * 3 | 0); for (let i = 0; i < n; i++) { this.tone(f, f * 0.96, 0.011, 0.13, { delay: i * 0.3, pan: p, send: 1.2, a: 0.02 }); this.tone(f * 0.78, f * 0.76, 0.012, 0.16, { delay: i * 0.3 + 0.15, pan: p, send: 1.2, a: 0.02 }); }
  }
  // a storm shuts the world out; when the cloud opens you can hear the mountain again
  weather(w) { this.wx = w; }
  quiet() { for (const k of Object.keys(this.L)) if (k !== 'calm') this.set(k, 0); this.set('calm', 0.05); this.hush.frequency.setTargetAtTime(17000, this.c.currentTime, 0.3); }
  mute(m) { this.out.gain.setTargetAtTime(m ? 0 : 0.9, this.c.currentTime, 0.05); }
}
