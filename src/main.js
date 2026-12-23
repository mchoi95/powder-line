import * as THREE from 'three';
import { MOUNTAINS } from './data/mountains.js'; import { loadElevation } from './world/tiles.js'; import { Terrain, project } from './world/terrain.js'; import { Forest } from './world/forest.js';
import { Rider } from './sim/rider.js'; import { Bot } from './sim/bot.js'; import { GEAR } from './sim/gear.js';
import { Engine } from './render/engine.js'; import { QUALITY, guessQuality } from './render/quality.js'; import { RiderView } from './render/rider-view.js'; import { Fx } from './render/fx.js'; import { Chase } from './render/camera.js'; import { Scenery } from './render/scenery.js';
import { Sound } from './audio/sound.js'; import { UI, fmt } from './ui/ui.js'; import { Input } from './ui/input.js'; import { linePlot, BestLine } from './ui/lines.js';
import { clamp, smooth } from './world/noise.js';

const KEY = 'powder-line:v1', store = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })(); store.best ??= {}; const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* private mode */ } };
const qs = new URLSearchParams(location.search), canvas = document.getElementById('view'), ui = new UI(document.getElementById('ui')), input = new Input(document.getElementById('ui'));
const quality = qs.get('q') || store.quality || guessQuality(), q = { ...QUALITY[quality] }; let assist = store.assist || 'light', gear = store.gear || 'ski', runId = store.run || 'mellow', muted = !!store.muted;
const G = (window.PL = { state: 'load', ui, store }); let E, T, F, R, view, fx, chase, scen, sound, best, bot = null; const m = MOUNTAINS[0], runOf = () => m.runs.find((r) => r.id === runId), bestOf = (r, g = gear) => store.best[`${m.id}/${r}/${g}`];
ui.cb.reload = () => location.reload();

async function boot() {
  try {
    const elev = await loadElevation(m.terrain, (p) => ui.progress(p * 0.6)).catch((e) => { throw Object.assign(e, { net: 1 }); }); ui.progress(0.65, 'Laying down last night’s snow'); await tick();
    T = new Terrain(m, elev); ui.progress(0.76, 'Growing two hundred thousand trees'); await tick(); F = new Forest(T, q.density); ui.progress(0.84); await tick();
    E = new Engine(canvas, q); E.build(T, F); ui.progress(0.93, 'Waxing up'); await tick(); view = await RiderView.load(E.U, window.RIDER_URL || `${import.meta.env.BASE_URL}assets/rider.bin`); E.scene.add(view.group); E.shadowScene.add(view.shadow); fx = new Fx(E); chase = new Chase(E.camera); scen = new Scenery(E, T, F); best = new BestLine(E, T);
    R = new Rider(T, F, gear, assist); Object.assign(G, { E, T, F, R, view, fx, chase, scen }); ui.setup(m, MOUNTAINS, stats()); onsize(); toMenu(); await tick(); frame(performance.now()); ui.loaded(); G.ready = true;
  } catch (e) { console.error(e); ui.fail(e.net ? 'The elevation survey server did not answer. The mountain is built live from it, so please check your connection and try again.' : /WebGL|context/i.test(e.message) ? 'This browser could not start 3D graphics (WebGL 2). Try a current version of Chrome, Edge, Safari or Firefox.' : 'Something went wrong while building the mountain.'); }
}
const tick = () => new Promise((r) => setTimeout(r, 16));
function stats() { const o = {}; for (const r of m.runs) { const t = T.routes[r.id], y = t.profile, L = t.length, d = y[0] - y[y.length - 1]; let mx = 0; for (let i = 0; i + 25 < t.n; i++) mx = Math.max(mx, (y[i] - y[i + 25]) / 50); o[r.id] = { length: L, drop: Math.round(d), avg: Math.round(Math.atan(d / L) * 57.3), max: Math.round(Math.atan(mx) * 57.3) }; } return o; }
let sized = ''; function onsize() { const k = [innerWidth, innerHeight, devicePixelRatio].join(); if (E && k !== sized) { sized = k; E.resize(innerWidth, innerHeight, devicePixelRatio || 1); mapDirty = true; } } let mapDirty = true; addEventListener('resize', onsize);

// ---------- screens
function toMenu() { G.state = 'menu'; ui.show('menu'); sound?.quiet(); view.group.visible = view.shadow.visible = false; pick(); mapDirty = true; best.show(null); }
function pick() { ui.select(runId, gear, bestOf, T.routes[runId]); store.gear = gear; store.run = runId; save(); }
function toTop() {
  audio(); G.state = 'ready'; const r = T.routes[runId]; R.setGear(gear, assist); R.reset(r.x[4], r.z[4], Math.atan2(r.tx[4], -r.tz[4])); view.setGear(gear); view.group.visible = view.shadow.visible = true; view.u.uSnowy.value = 0.05; view.update(R, 1 / 60, T); fx.prev.length = 0; chase.snap(); E.casReady = false; G.t0 = 0; G.time = 0; G.hint = -1; G.s = 0; G.line = []; G.lineT = 0; G.distSum = 0; G.falls = 0; G.maxS = 0; ui.show('ride'); ui.tick(0, 0, 0, bestOf(runId) ? `Best ${fmt(bestOf(runId).time)}` : ''); input.active = true; best.show(store.showLine ? bestOf(runId)?.line : null);
  const seen = store.seen?.[gear]; ui.hint(`<span><kbd>← →</kbd>edge and turn</span><span><kbd>↑</kbd>push, tuck</span><span><kbd>↓</kbd>brake</span><span><kbd>Space</kbd>jump</span>`); ui.say(document.body.classList.contains('coarse') ? 'Hold Tuck to push off' : 'Press ↑ to drop in', 60000); G.showHint = !seen; bot = qs.get('auto') || G.auto ? new Bot(T, runId, { vmax: runId === 'powder' ? 11 : 17, sway: runId === 'powder' ? 3 : 8, wave: runId === 'powder' ? 44 : 64, ...G.botOpts }) : null;
}
function finish() {
  G.state = 'done'; const r = runOf(), k = `${m.id}/${runId}/${gear}`, prev = store.best[k], time = G.time, isBest = !prev || time < prev.time, line = G.line.slice(); if (isBest) store.best[k] = { time, top: R.topSpeed * 3.6, falls: R.falls, line: line.map((p) => [+p[0].toFixed(1), +p[1].toFixed(1)]) }; store.seen = { ...store.seen, [gear]: 1 }; save(); sound?.event('finish'); ui.say(isBest && prev ? 'New best' : 'Finish', 1600);
  setTimeout(() => { if (G.state !== 'done') return; ui.show('sheet'); ui.results({ name: r.name, gear: GEAR[gear].label, note: isBest ? (prev ? `Your fastest yet, by ${(prev.time - time).toFixed(2)} s.` : 'First time logged. This is the line to beat.') : `${(time - prev.time).toFixed(2)} s off your best.`, time, isBest, top: Math.round(R.topSpeed * 3.6), avg: Math.round((T.routes[runId].length / time) * 3.6), falls: R.falls, bestTime: store.best[k].time, other: gear === 'ski' ? 'Try snowboard' : 'Try ski' }, (c) => linePlot(c, T, runId, line, isBest ? (prev ? line.map((p) => [p[0], p[1]]) : null) : prev.line)); }, qs.has('fast') ? 50 : 2100);
}
function pause(on = G.state === 'ride' || G.state === 'ready') { if (on) { G.was = G.state; G.state = 'pause'; sound?.quiet(); settings(true); } else if (G.state === 'pause') { G.state = G.was; ui.sheet.hidden = true; last = performance.now(); } }
function settings(inRun) {
  const row = (a, t, v) => `<button data-a="${a}">${t}<span>${v}</span></button>`; ui.panel(inRun ? 'Paused' : 'Settings and controls', `<div class="rows">${row('assist', 'Riding assist', assist === 'light' ? 'Light: helps you balance' : 'Off: full physics')}${row('quality', 'Graphics', `${QUALITY[quality].name} (switching reloads)`)}${row('mute', 'Sound', muted ? 'Off' : 'On')}${row('line', 'Show my best line on the snow', store.showLine ? 'On' : 'Off')}</div>${document.body.classList.contains('coarse') ? '<p>Slide your left thumb to set your edge: a little to steer, all the way to carve. Hold <b>Tuck</b> to push off and go faster. Hold <b>Brake</b> for a hockey stop. Hold <b>Jump</b> to crouch, release to pop.</p>' : `<p><b>←</b> <b>→</b> set your edge. Tap to steer, hold to carve.<br><b>↑</b> push off, then tuck for speed. <b>↓</b> brake: hold for a hockey stop, or feather it with a turn to skid.<br><b>Space</b> hold to crouch, release to pop. <b>Q</b> lean back, useful in deep snow.<br><b>C</b> camera, <b>R</b> back to the run, <b>M</b> sound, <b>Esc</b> pause. Gamepads work too.</p>`}<br><div class="acts">${inRun ? '<button class="go" data-a="resume">Keep riding</button><button class="alt" data-a="again">Restart</button><button class="alt" data-a="home">Mountain map</button>' : '<button class="go" data-a="close" style="grid-column:1/-1">Done</button>'}</div>`);
}
function about() { ui.panel('Credits', `<p>The terrain is built live from elevation tiles by the <a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">Geospatial Information Authority of Japan (国土地理院, 地理院タイル)</a>, reshaped for this game with groomed corridors and snow cover.</p><p>Snow, trees, rider, equipment and every sound are generated by original code. Built with Three.js (MIT) and the Barlow typeface (SIL Open Font License).</p><p>This is an independent game. It is not connected with any resort, and must not be used for navigation or avalanche safety.</p><p>Run names, slope stats and physics numbers: PLACEHOLDER – VERIFY</p><br><div class="acts"><button class="go" data-a="close" style="grid-column:1/-1">Done</button></div>`); }
function audio() { if (sound) { sound.c.resume?.(); return; } try { const A = window.AudioContext || window.webkitAudioContext; sound = G.sound = new Sound(new A({ latencyHint: 'interactive' })); sound.mute(muted); sound.quiet(); } catch { /* silent */ } }
Object.assign(ui.cb, { tap: () => { audio(); sound?.event('tap'); }, gear: (g) => { gear = g; pick(); }, run: (r) => { if (r === runId && G.state === 'menu' && G.tapped === r) return toTop(); G.tapped = r; runId = r; pick(); }, drop: toTop, again: toTop, swap: () => { gear = gear === 'ski' ? 'board' : 'ski'; pick(); toTop(); }, home: toMenu, settings: () => settings(false), about, close: () => (ui.sheet.hidden = true), pause: () => pause(true), resume: () => pause(false),
  assist: () => { assist = store.assist = assist === 'light' ? 'off' : 'light'; save(); R.setGear(gear, assist); settings(G.state === 'pause'); }, mute: () => { mute(); settings(G.state === 'pause'); }, line: () => { store.showLine = !store.showLine; save(); if (G.state === 'pause') best.show(store.showLine ? bestOf(runId)?.line : null); settings(G.state === 'pause'); }, quality: () => { store.quality = quality === 'high' ? 'light' : 'high'; save(); const u = new URL(location.href); u.searchParams.delete('q'); location.replace(u); } });
const mute = () => { muted = store.muted = !muted; save(); sound?.mute(muted); };
const rescue = () => { if (G.state === 'ride') { const r = T.routes[runId]; R.rescue(r, clamp(G.maxS - 6, 4, r.length - 60)); G.hint = -1; fx.prev.length = 0; chase.snap(); E.casReady = false; ui.say('Back on the run'); } };
Object.assign(input.on, { Escape: () => (G.state === 'pause' ? pause(false) : G.state === 'menu' ? (ui.sheet.hidden = true) : pause()), KeyP: () => pause(G.state !== 'pause'), KeyM: mute, KeyC: () => { chase.view ^= 1; }, KeyR: rescue, Enter: (e) => { if (e.target.closest?.('button')) return; if (G.state === 'menu') toTop(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.state === 'ride') pause(true); sound?.c.suspend?.(); } else sound?.c.resume?.(); });

// ---------- the ride
function simulate(dt) {
  let inp = input.read(); const done = G.state === 'done'; if (bot && !done) inp = { ...bot.drive(R, F), analog: true }; if (G.force) inp = { ...inp, ...G.force }; if (done) inp = { steer: 0, brake: 1, tuck: 0, jump: false, aft: 0 };
  if (G.state === 'ready') { if (inp.tuck > 0.5 || inp.jump || Math.abs(inp.steer) > 0.9) { G.state = 'ride'; ui.say('', 1); sound?.event('go'); if (!G.showHint) ui.hint(''); } else inp = { steer: 0, brake: 1, tuck: 0, jump: false, aft: 0 }; }
  G.inp = inp; const n = Math.max(1, Math.ceil(dt / (1 / 120) - 0.01)), h = dt / n; for (let i = 0; i < n; i++) { R.step(h, inp); scen.collide(R); }
  const r = T.routes[runId], p = project(r, R.x, R.z, G.hint, (G.p ??= {})); G.hint = p.i; if (Math.abs(p.d) > 120 && G.hint >= 0) G.hint = -1; G.s = p.s; if (Math.abs(p.d) < 40) G.maxS = Math.max(G.maxS, p.s);
  if (G.state === 'ride') {
    G.time += dt; if ((G.lineT += dt) > 0.12) { G.lineT = 0; G.line.push([R.x, R.z, R.speed]); } if (G.time > 14 && G.showHint) { ui.hint(''); G.showHint = false; }
    if (p.s > scen.finish[runId] && Math.abs(p.d) < 45) finish(); const lost = Math.abs(p.d) > 75; G.lost = lost ? (G.lost || 0) + dt : 0; if (G.lost > 4 && G.lost - dt <= 4) ui.say('Off the run. Press R to return', 3500);
    G.slow = R.speed < 0.8 && R.mode === 'ride' && G.time > 4 ? (G.slow || 0) + dt : 0; if (G.slow > 5 && G.slow - dt <= 5) ui.say(document.body.classList.contains('coarse') ? 'Hold Tuck to push off' : 'Hold ↑ to push off, or R to return to the run', 3500);
  }
  const ev = R.events.splice(0); if (view.pose.planted) { view.pose.planted = false; ev.push({ type: 'plant', power: Math.sign(R.edge) }); }
  for (const e of ev) { if (e.type === 'fall') { ui.say({ 'caught an edge': 'Caught an edge', 'edge washed out': 'The edge washed out', 'thrown over': 'Thrown over', 'hit a tree': 'Hit a tree', 'hit a post': 'Hit a post', 'buried the tips': 'Buried the tips', 'landed hard': 'Landed too hard' }[R.fallWhy] || 'Down'); chase.kick = 1; fx.burst(R.x, R.ground + 0.3, R.z, R.vx, R.vz, 110, 1.2); } if (e.type === 'land') { chase.kick = e.power; fx.burst(R.x, R.ground + 0.1, R.z, R.vx, R.vz, 60 + 120 * e.power, e.power); } if (e.type === 'tree') fx.burst(R.x, R.ground + 2.2, R.z, R.vx * 0.2, R.vz * 0.2, 220, 0.9); }
  let tr = 0, tp = 0; F.each(R.x, R.z, 5, (i) => { const o = i * 6, dx = F.data[o] - R.x, dz = F.data[o + 2] - R.z, k = 1 - Math.hypot(dx, dz) / 5; if (k > tr) { tr = k; tp = clamp((dx * Math.cos(R.yaw) + dz * Math.sin(R.yaw)) / 3, -0.9, 0.9); } }); sound?.update(R, dt, { events: ev, tree: tr, treePan: tp });
  view.update(R, dt, T); fx.ride(R, view, dt, T);
}
const focus = new THREE.Vector3(); let last = 0, slowT = 0, slowN = 0, mapT = 0;
function mapCam(dt) {
  mapT += dt; const c = E.camera, W = innerWidth, side = W > 760 ? 392 : 0, portrait = c.aspect < 0.9; c.fov = portrait ? 68 : 35; const k = Math.sin(mapT * 0.05) * 60, tgt = new THREE.Vector3(...[-90, 505, -70]); c.position.set(portrait ? 4300 : 3700, portrait ? 2550 : 1950, 740 + k); c.updateProjectionMatrix(); c.lookAt(tgt); if (side) c.setViewOffset(W + side, innerHeight, 0, 0, W, innerHeight); else c.setViewOffset(W, innerHeight, 0, innerHeight * 0.3, W, innerHeight); c.updateMatrixWorld(); focus.set(150, 500, 60);
  const L = {}, v = new THREE.Vector3(); for (const r of m.runs) { const t = T.routes[r.id], a = []; for (let i = 0; i < t.n; i += 10) { v.set(t.x[i], t.profile[i] + 3, t.z[i]).project(c); a.push([(v.x * 0.5 + 0.5) * W, (0.5 - v.y * 0.5) * innerHeight]); } L[r.id] = a; } ui.drawMap(L);
}
// Trades resolution for smoothness, cautiously climbs back, and gives up if resolution is not the bottleneck.
const ad = { base: 0, good: 0, wait: 6, off: qs.has('noscale') };
function adapt(ms) {
  if (ad.off || document.hidden) return; slowT += ms; if (++slowN < 45) return; const a = slowT / slowN; slowT = slowN = 0; G.ms = a; const s = E.scale; let k = s;
  if (a > 21) { if (s === 1) ad.base = a; if (ad.good) ad.wait = Math.min(60, ad.wait * 2); ad.good = 0; k = Math.max(0.5, s * 0.86); if (s === 0.5 && ad.base && a > ad.base * 0.88) { k = 0.85; ad.off = true; } }
  else if (s < 1 && ++ad.good > ad.wait) k = Math.min(1, s * 1.1);
  if (k !== s) { E.scale = k; E.resize(innerWidth, innerHeight, devicePixelRatio || 1); }
}
function frame(now) {
  if (!G.manual) requestAnimationFrame(frame); const ms = now - last; last = now; const dt = clamp(ms / 1000, 0.001, 0.05); if (ms < 200) adapt(ms); step(dt);
}
function step(dt) {
  const st = G.state, menu = st === 'menu'; if (st !== 'pause') E.U.uTime.value += dt; scen.update(dt); E.snow.uni.uScale.value = menu ? 2.2 : 1; E.trees.q.treeFar = menu ? 9000 : q.treeFar;
  if (menu) { mapCam(dt); E.post.final.u.uSpeed.value = 0; if (menu && !mapDirty && G.menuSkip && (G.mf = (G.mf || 0) + 1) % 2) return; mapDirty = false; }
  else { if (E.camera.view?.enabled) E.camera.clearViewOffset(); if (st !== 'pause') { simulate(dt); fx.update(dt, T); chase.update(R, view, dt, T, F); } focus.set(R.x, R.ground, R.z); E.post.final.u.uSpeed.value = smooth(13, 34, R.speed) * 0.9; if (st !== 'load') ui.tick(G.time, R.speed * 3.6, G.s); }
  menu ? E.trees.subject.set(1e5, 0, 0) : E.trees.subject.copy(view.pose.com);
  E.render(focus, dt);
}
Object.assign(G, { step, toTop, toMenu, rescue, set: (r, g) => { runId = r; gear = g; pick(); }, input, finish });
boot();
