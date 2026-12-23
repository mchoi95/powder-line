import * as THREE from 'three';
import { MOUNTAINS } from './data/mountains.js'; import { loadMountain } from './world/load.js'; import { project } from './world/terrain.js'; import { buildSigns } from './world/signs.js';
import { Rider } from './sim/rider.js'; import { Bot } from './sim/bot.js'; import { GEAR } from './sim/gear.js'; import { Lap } from './sim/lap.js';
import { Engine } from './render/engine.js'; import { QUALITY, guessQuality } from './render/quality.js'; import { RiderView } from './render/rider-view.js'; import { Fx } from './render/fx.js'; import { Chase } from './render/camera.js'; import { Scenery } from './render/scenery.js'; import { Gate } from './render/gate.js';
import { Sound } from './audio/sound.js'; import { UI, chip } from './ui/ui.js'; import { Input } from './ui/input.js'; import { BestLine } from './ui/lines.js'; import { TrailMap, MapControl, liftName } from './ui/map.js';
import { clamp, smooth } from './world/noise.js';
import { Weather } from './world/weather.js'; import { Snowfall } from './render/snowfall.js';

const KEY = 'powder-line:v1', store = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })(); store.best ??= {}; store.tricks ??= {}; store.start ??= {}; store.ridden ??= {}; const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* private mode */ } };
const qs = new URLSearchParams(location.search), canvas = document.getElementById('view'), ui = new UI(document.getElementById('ui')), input = new Input(document.getElementById('ui')), coarse = () => document.body.classList.contains('coarse');
const quality = qs.get('q') || store.quality || guessQuality(), q = { ...QUALITY[quality] }; let assist = store.assist || 'light', gear = store.gear || 'ski', stance = store.stance || 'regular', muted = !!store.muted;
// the mountain: from the link (?m=niseko), else the last one ridden
const m = MOUNTAINS.find((o) => o.terrain && o.id === (qs.get('m') || store.mountain)) || MOUNTAINS[0];
let sky = m.weather ? store.sky || 'storm' : 'clear', sel = null; // what is picked on the start map: a lift, or a trail for a timed run
const wx = new Weather(), G = (window.PL = { m, wx, state: 'load', ui, store }); let E, T, F, R, view, fx, chase, scen, sound, best, flakes, gate, signs, map, menuMap, fullMap, lap, bot = null, ms = 0;
ui.cb.reload = () => location.reload();
const tick = () => new Promise((r) => setTimeout(r, 16)), wait = (t) => new Promise((r) => setTimeout(r, qs.has('fast') ? 1 : t));

async function boot() {
  try {
    ({ T, F } = await loadMountain(m, q, import.meta.env.BASE_URL, (p) => ui.progress(p * 0.6))); ui.progress(0.68, 'Laying down last night’s snow'); await tick(); T.lifts.forEach((l) => { [l.y0, l.y1] = [0, 1].map((i) => T.pads.find((p) => p.lift === l && p.top === !!i).y); });
    E = new Engine(canvas, q); E.build(T, F); ui.progress(0.76, 'Starting the lifts'); await tick(); signs = buildSigns(T.net); scen = new Scenery(E, T, signs, q); map = new TrailMap(T, quality === 'high'); ui.progress(0.84, 'Waxing up'); await tick();
    view = await RiderView.load(E.U, window.RIDER_URL || `${import.meta.env.BASE_URL}assets/rider.bin`); E.scene.add(view.group); E.shadowScene.add(view.shadow); fx = new Fx(E); chase = new Chase(E.camera); best = new BestLine(E, T); flakes = new Snowfall(E); gate = new Gate(E); lap = new Lap(T.net); R = new Rider(T, F, gear, assist);
    menuMap = new MapControl(ui.cv.menu, map, { change: () => (dirty = true), tap: (x, y) => { const c = ui.cv.menu, o = map.pick(menuMap.v, c.clientWidth, c.clientHeight, x, y); if (!o) return; audio(); sound?.event('tap'); if (o.pieces || open(o)) choose(o); } });
    fullMap = new MapControl(ui.cv.full, map, { change: () => (dirty = true), tap: (x, y) => { const c = ui.cv.full; G.info = map.pick(fullMap.v, c.clientWidth, c.clientHeight, x, y); ui.info(G.info); dirty = true; } });
    Object.assign(G, { E, T, F, R, view, fx, chase, scen, map, lap, signs, menuMap, fullMap, best, gate }); ui.setup(m, MOUNTAINS, T.net); sel = T.lifts.find((l) => liftName(l) === store.start[m.id] && open(l)) || first(); onsize(); wx.start(sky);
    // draw one frame behind the loading screen so every shader is ready before you drop in
    const s = T.net.startAt(sel); near(s.p.x[s.i], s.p.z[s.i], 260); R.reset(s.p.x[s.i], s.p.z[s.i], 0); view.setGear(gear); view.update(R, 1 / 60, T); chase.snap(); chase.update(R, view, 1 / 60, T, F); E.setWeather(wx, R); scen.update(0, E.camera.position); scen.props.update(R.x, R.z); ui.progress(0.94); await tick(); focus.set(R.x, R.ground, R.z); E.render(focus); ui.progress(1);
    toMenu(); await tick(); last = performance.now(); frame(last); ui.loaded(); G.ready = true;
  } catch (e) { console.error(e); ui.fail(e.net ? 'The elevation survey server did not answer. The mountain is built live from it, so please check your connection and try again.' : /WebGL|context/i.test(e.message) ? 'This browser could not start 3D graphics (WebGL 2). Try a current version of Chrome, Edge, Safari or Firefox.' : 'Something went wrong while building the mountain.'); }
}
let sized = ''; function onsize() { const k = [innerWidth, innerHeight, devicePixelRatio].join(); if (E && k !== sized) { sized = k; E.resize(innerWidth, innerHeight, devicePixelRatio || 1); if (G.state === 'menu') frameMenu(); if (G.state === 'map') whole(fullMap, false); dirty = true; } } addEventListener('resize', onsize); let dirty = true;
// at night only the floodlit trails are open, so only lifts with one at the top
const litTop = new Map(), open = (l) => { if (sky !== 'night') return true; if (!litTop.has(l)) litTop.set(l, !!T.net.startAt(l)?.p.lit); return litTop.get(l); }, first = () => T.lifts.find((l) => (l.code || l.name) === m.first && open(l)) || T.lifts.find(open);
// sections around a point, right now (behind a fade); the rest follow while you ride
function near(x, z, reach = 420) { while (T.stream(x, z, 4, reach) > 0); }

// ---------- start screen
const bestKey = (t, g = gear) => `${m.id}/${t.area ? `${t.area}: ` : ''}${t.name}/${g}`;
function toMenu() { G.state = 'menu'; ui.show('menu'); ui.fade(false); sound?.quiet(); bot = null; G.timed = null; gate.hide(); best.show(null); input.active = false; view.group.visible = view.shadow.visible = false; E.U.uRider.value.w = 0; frameMenu(); choose(sel, true); }
function pads(c) { const p = ui.menu.querySelector('.panel').getBoundingClientRect(), side = innerWidth > 760; return side ? [p.width + 40, 56, innerWidth > 1100 ? 70 : 60, 50] : [24, 34, 24, innerHeight - p.top + 44]; }
function whole(ctl, menu) { const c = ctl.cv, W = c.clientWidth, H = c.clientHeight; if (!W) return; ctl.v = map.fit(W, H, menu ? pads() : [40, 84, 80, 60]); ctl.min = ctl.v.s; dirty = true; }
const frameMenu = () => whole(menuMap, true);
function route(t) { return (t.route ??= T.net.trailRoute(t)); }
function facts(t) { const r = route(t); return { length: r.length, drop: T.raw(r.x[0], r.z[0]) - T.raw(r.x[r.n - 1], r.z[r.n - 1]) }; }
const closed = (t) => (sky === 'night' && !t.pieces.some((p) => p.lit) ? 'Not floodlit, so closed at night.' : facts(t).drop < 10 ? 'A flat practice slope, too short for a timed run.' : '');
function choose(o, scroll) { sel = o; G.sel = o; if (!o.pieces) store.start[m.id] = liftName(o); store.gear = gear; save(); ui.select({ gear, stance, sky, sel, ok: open, best: o.pieces ? store.best[bestKey(o)] : null, info: o.pieces ? facts(o) : null, shut: (G.shut = o.pieces ? closed(o) : ''), scroll: scroll !== false }); dirty = true; }

// ---------- dropping in
async function drop() { if (G.shut) return; if (sel.pieces) return timed(sel); return dropFrom(sel); }
async function behind(fn, state = 'load') { G.state = state; ui.fade(true); await wait(300); fn(); if (!G.manual) await tick(); ui.fade(false); }
// stand at a point of a line, ready to go
function place(p, i, fresh = true) {
  near(p.x[i], p.z[i]); R.setGear(gear, assist); R.goofy = gear === 'board' && stance === 'goofy'; R.reset(p.x[i], p.z[i], Math.atan2(p.tx[i], -p.tz[i])); view.setGear(gear); view.group.visible = view.shadow.visible = true; view.u.uSnowy.value = 0.05; view.update(R, 1 / 60, T); fx.prev.length = 0; chase.snap(); E.casReady = false; scen.near = null; scen.props.at[0] = 1e9;
  if (fresh) { lap.reset(R.x, R.z, R.ground); best.show(null); } else { lap.x = R.x; lap.z = R.z; lap.hi = R.ground; lap.settle(T.net.locate(R.x, R.z)); } ui.show('ride'); ui.where(lap); lap.changed = false; ui.score(lap.tricks); ui.board(null); ui.ahead(null); input.active = true; G.slow = G.far = G.still = G.stall = 0; G.walk = null; G.state = 'ready'; dirty = true;
  ui.say(coarse() ? 'Hold Tuck to push off' : 'Press ↑ to drop in', 60000); G.showHint = !store.seen?.[gear]; ui.hint(G.showHint ? `<span><kbd>← →</kbd>edge and turn</span><span><kbd>↑</kbd>push, tuck</span><span><kbd>↓</kbd>brake</span><span><kbd>Space</kbd>hold, release to jump</span>${gear === 'board' ? '<span><kbd>X</kbd>swing round to switch</span>' : ''}<span><kbd>In air</kbd>← → spin, ↑ ↓ flip, X grab</span><span><kbd>M</kbd>map</span>` : ''); G.hintT = 0;
}
async function dropFrom(l, fresh = true) { audio(); G.timed = null; gate.hide(); ui.best(''); if (fresh) wx.start(sky); await behind(() => { const s = T.net.startAt(l); G.from = l; place(s.p, Math.min(s.i, s.p.n - 8), fresh); }); }
async function timed(t) { audio(); wx.start(sky); await behind(() => { const r = route(t), b = store.best[bestKey(t)]; G.timed = { trail: t, r, hint: -1, s: 0, time: 0, away: 0, line: [], lineT: 0, end: Math.max(20, r.length - 14), falls: 0, tricks: 0, topTrick: null }; ui.best(b ? `Best ${fmtBest(b)}` : 'First timed run'); place(r, 3); gate.show(T, r, (r.length - 14) >> 1); best.show(store.showLine ? b?.line : null); }); }
const fmtBest = (b) => { const c = Math.round(b.time * 100); return `${Math.floor(c / 6000)}:${((c % 6000) / 100).toFixed(2).padStart(5, '0')}`; };
function untime(msg) { G.timed = null; gate.hide(); best.show(null); ui.best(''); ui.score(lap.tricks); if (msg) ui.say(msg, 3500); }

// ---------- lifts
// the lift you could board here
function boardable() { let b = null; for (const l of T.lifts) { const d = Math.hypot(R.x - l.a[0], R.z - l.a[1]); if (d < 45 && Math.abs(R.ground - l.y0) < 20 && open(l) && (!b || d < b.d)) b = { l, d }; } return b?.l || null; }
const SHOT = 6.2; // seconds per view
async function rideUp(l) {
  if (!l || G.state === 'lift') return; audio(); untime(); bot = null; const L = scen.lifts[l.id], up = G.up = { l, L, t: 0, shot: -1, busy: true }; G.state = 'load'; input.active = false; ui.fade(true); await wait(300); if (G.up !== up) return; view.group.visible = view.shadow.visible = false; ui.show('lift'); ui.liftRide(l, 0); sound?.quiet(); G.state = 'lift'; shot(0); await tick(); up.busy = false; ui.fade(false);
}
// three views on the way up: leaving, half way (looking across the valley), and arriving
function shot(n) { const { L } = G.up, v = L.l.kind === 'chair' ? 4.2 : L.l.kind === 'gondola' ? 6 : 7, len = v * SHOT; G.up.shot = n; G.up.v = v; G.up.s0 = [Math.min(16, L.D * 0.1), clamp(L.D * 0.5 - len / 2, 0, L.D), Math.max(0, L.D - len - 14)][n]; const p = L.at(G.up.s0 + len / 2, 1); near(p.x, p.z, 380); E.casReady = false; }
const eye = new THREE.Vector3(), tgt = new THREE.Vector3();
function liftStep(dt) {
  const u = G.up, L = u.L; if (!u.busy) { u.t += dt; const n = Math.floor(u.t / SHOT); if (n > 2) return landed(); if (n !== u.shot && !u.cut) { u.cut = 1; ui.fade(true); u.cutT = 0; } if (u.cut && (u.cutT += dt) > 0.28) { shot(n); u.cut = 0; ui.fade(false); } if (u.t > SHOT * 3 - 0.3) ui.fade(true); }
  const s = clamp(u.s0 + u.v * (u.t - Math.max(0, u.shot) * SHOT), 1, L.D - 1), drop_ = { chair: 2.12, gondola: 2.3, tram: 5.6 }[L.l.kind], swing = Math.sin(E.U.uTime.value * 0.7) * 0.012; L.at(s, 1, eye); const yaw = Math.atan2(L.dx, -L.dz) + [0.16, L.side ??= valley(L), -0.1][Math.max(0, u.shot)] + swing; L.at(s, 1, eye); scen.seat = { L, s }; eye.x += L.dx * 0.2; eye.z += L.dz * 0.2; eye.y -= drop_ - (u.shot === 1 && L.l.kind === 'chair' ? 0.62 : 0); { const k = L.l.kind === 'tram' ? 1.1 : L.l.seats === 1 ? 0 : 0.26; eye.x -= L.dz * k; eye.z += L.dx * k; } E.camera.position.copy(eye); tgt.set(eye.x + Math.sin(yaw) * 10, eye.y + [1.6, L.l.kind === 'chair' ? -0.2 : -0.9, 0.6][Math.max(0, u.shot)], eye.z - Math.cos(yaw) * 10); E.camera.up.set(0, 1, 0); if (E.camera.fov !== 62) { E.camera.fov = 62; E.camera.updateProjectionMatrix(); } E.camera.lookAt(tgt); ui.liftRide(null, clamp((u.shot === 0 ? u.t / SHOT * 0.2 : u.shot === 1 ? 0.4 + (u.t / SHOT - 1) * 0.2 : 0.8 + (u.t / SHOT - 2) * 0.2)));
}
// the half-way view turns towards the open valley, whichever side that is on
const valley = (L) => { const p = L.at(L.D / 2, 1, new THREE.Vector3()), a = Math.atan2(L.dx, -L.dz); let b = null; for (const d of [-2.3, -1.9, 1.9, 2.3]) { let y = 0; for (const r of [150, 400, 1200, 3000]) y += T.coarse(p.x + Math.sin(a + d) * r, p.z - Math.cos(a + d) * r) / r; if (!b || y < b.y) b = { y, d }; } return b.d; };
async function landed(skip) { const u = G.up; if (!u || u.busy) return; u.busy = true; G.up = null; scen.seat = null; G.state = 'load'; const s = T.net.startAt(u.l); G.from = u.l; if (skip) { ui.fade(true); await wait(280); } place(s.p, Math.min(s.i, s.p.n - 8), !!G.fresh); G.fresh = false; await tick(); ui.fade(false); }

// ---------- at the base
function atBase() { let b = null; for (const l of T.lifts) { if (!l.base) continue; const d = Math.hypot(R.x - l.a[0], R.z - l.a[1]); if (d < 130 && Math.abs(R.ground - l.y0) < 30 && (!b || d < b.d)) b = { l, d }; } return b?.l || null; }
function base(l) {
  G.state = 'base'; input.active = false; ui.board(null); ui.ahead(null); ui.say('', 1); ui.hint(''); G.showHint = false; const linked = lap.linked(), seen = (store.ridden[m.id] ??= []); for (const t of linked) if (t && !seen.includes(t.id)) seen.push(t.id); store.seen = { ...store.seen, [gear]: 1 }; save(); sound?.event('finish'); const near_ = T.lifts.filter((o) => Math.hypot(o.a[0] - R.x, o.a[1] - R.z) < 260 && open(o)).sort((a, b) => Math.hypot(a.a[0] - R.x, a.a[1] - R.z) - Math.hypot(b.a[0] - R.x, b.a[1] - R.z)).slice(0, 4), day = { storm: ', in the storm', night: ', by floodlight', clear: m.weather ? ', clear sky' : '' }[sky];
  G.summary = { base: l.base, linked: linked.map((t) => t?.name ?? null), dist: lap.dist, vert: lap.vert, top: lap.top * 3.6, tricks: lap.tricks };
  const c = ui.base({ title: m.bases[l.base], sub: `${GEAR[gear].label}, from the top of ${liftName(G.from)}${day}.`, linked, dist: lap.dist, vert: lap.vert, top: lap.top * 3.6, tricks: lap.tricks, trick: lap.bestTrick?.name, lifts: near_.length ? near_ : [l], count: `${seen.length} of ${T.net.trails.length} trails ridden so far` }); map.plot(c, lap.line, null, linked.filter(Boolean));
}
function keepOn() { ui.sheet.hidden = true; if (G.state !== 'base' && G.state !== 'done') return; G.state = 'ride'; G.stay = true; input.active = true; last = performance.now(); }
function finish() {
  const t = G.timed, k = bestKey(t.trail), prev = store.best[k], time = t.time, isBest = !prev || time < prev.time, line = t.line.slice(); if (isBest) store.best[k] = { time, top: t.top * 3.6, falls: t.falls, line: line.map((p) => [+p[0].toFixed(1), +p[1].toFixed(1)]) }; store.seen = { ...store.seen, [gear]: 1 }; const tk = store.tricks[k], trickBest = t.tricks > (tk?.score || 0); if (trickBest) store.tricks[k] = { score: t.tricks, name: t.topTrick.name, points: t.topTrick.points }; save(); sound?.event('finish'); ui.say(isBest && prev ? 'New best' : 'Finish', 1600); G.state = 'done'; G.timed = null; G.lastTimed = t.trail; ui.tick(R.speed * 3.6, null);
  setTimeout(() => { if (G.state !== 'done') return; best.show(null); const c = ui.results({ trail: t.trail, gear: GEAR[gear].label, note: isBest ? (prev ? `Your fastest yet, by ${(prev.time - time).toFixed(2)} s.` : 'First time logged. This is the line to beat.') : `${(time - prev.time).toFixed(2)} s off your best.`, time, isBest, top: Math.round(t.top * 3.6), avg: Math.round((t.r.length / time) * 3.6), tricks: t.tricks, trickBest, trickPrev: tk?.score, trickName: t.topTrick?.name, bestTime: store.best[k].time }); map.plot(c, line, isBest ? prev?.line : prev.line, [t.trail]); }, qs.has('fast') ? 50 : 2100);
}

// ---------- pause, map, settings
function pause(on = G.state === 'ride' || G.state === 'ready') { if (on) { if (G.state !== 'ride' && G.state !== 'ready') return; G.was = G.state; G.state = 'pause'; sound?.quiet(); settings(true); } else if (G.state === 'pause') { G.state = G.was; ui.sheet.hidden = true; last = performance.now(); } }
function openMap() { if (G.state !== 'ride' && G.state !== 'ready') return; G.was = G.state; G.state = 'map'; sound?.quiet(); ui.show('map'); G.info = null; ui.info(null); whole(fullMap, false); ui.full.querySelector('.here').innerHTML = `You are ${lap.out ? 'outside the ski area' : lap.off ? 'off the trails' : lap.now ? `on ${chip(lap.now, m.colors)}` : 'on a link without a name'}`; }
function closeMap() { if (G.state !== 'map') return; ui.show('ride'); G.state = G.was; last = performance.now(); }
function settings(inRun) {
  const row = (a, t, v) => `<button data-a="${a}">${t}<span>${v}</span></button>`; ui.panel(inRun ? 'Paused' : 'Settings and controls', `<div class="rows">${row('assist', 'Riding assist', assist === 'light' ? 'Light: helps you balance' : 'Off: full physics')}${row('quality', 'Graphics', `${QUALITY[quality].name} (switching reloads)`)}${row('mute', 'Sound', muted ? 'Off' : 'On')}${row('line', 'Show my best line on timed runs', store.showLine ? 'On' : 'Off')}</div>${coarse() ? '<p>Slide your left thumb to set your edge: a little to steer, all the way to carve. Hold <b>Tuck</b> to push off and go faster. Hold <b>Brake</b> for a hockey stop. Hold <b>Jump</b> to crouch, release to pop: longer is higher.</p><p>In the air, slide your thumb to spin. The buttons change to <b>Grab</b>, <b>Front flip</b> and <b>Back flip</b>. On snow, <b>Switch</b> swings the snowboard round. Tap the small map for the whole mountain.</p>' : `<p><b>←</b> <b>→</b> set your edge. Tap to steer, hold to carve.<br><b>↑</b> push off, then tuck for speed. <b>↓</b> brake: hold for a hockey stop, or feather it with a turn to skid.<br><b>Space</b> hold to crouch, release to pop: longer is higher. In the air, <b>←</b> <b>→</b> spin, <b>↑</b> front flip, <b>↓</b> back flip, <b>X</b> grab.<br><b>X</b> on snow swings the snowboard round to switch. <b>Q</b> lean back, useful in deep snow.<br><b>M</b> map, <b>L</b> ride the lift you are standing at, <b>R</b> back to the nearest trail, or walk on when you have stopped on a flat stretch, <b>C</b> camera, <b>N</b> sound, <b>Esc</b> pause. Gamepads work too.</p>`}<br><div class="acts">${inRun ? '<button class="go" data-a="resume">Resume</button><button class="alt" data-a="rescue">Back to the nearest trail</button><button class="alt" data-a="home">Choose another start</button>' : '<button class="go" data-a="close">Done</button>'}</div>`);
}
function about() { ui.panel('Credits', `<p><b>Trails and lifts</b>: data from <a href="https://openskidata.org" target="_blank" rel="noopener">OpenSkiData</a> / <a href="https://openskimap.org" target="_blank" rel="noopener">OpenSkiMap.org</a>, © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> (<a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL</a>), Skimap.org, Who’s On First, © Mapterhorn. The part used here is in the project’s repository under the same licence.</p><p><b>Terrain</b>: built live from elevation tiles by the <a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">Geospatial Information Authority of Japan (国土地理院, 地理院タイル)</a>, reshaped for this game with groomed trails and snow cover. Trail widths and clearings were measured on GSI aerial photos.</p><p>Snow, trees, rider, equipment, buildings, map drawing and every sound are made by original code. Built with Three.js (MIT) and the Barlow typeface (SIL Open Font License).</p><p>This is an independent game. It is not connected with any resort. Do not use it for navigation or avalanche safety: real trails open, close and change.</p><p>Trail widths, buildings, snow depths and physics numbers: PLACEHOLDER – VERIFY</p><br><div class="acts"><button class="go" data-a="close">Done</button></div>`); }
function audio() { if (sound) { sound.c.resume?.(); return; } try { const A = window.AudioContext || window.webkitAudioContext; sound = G.sound = new Sound(new A({ latencyHint: 'interactive' })); sound.mute(muted); sound.quiet(); } catch { /* silent */ } }
const mute = () => { muted = store.muted = !muted; save(); sound?.mute(muted); };
// back on the nearest trail, a little above where you left it
// stalled on a flat or uphill stretch: walk on to where it runs downhill again. On a timed run the walk costs its real time.
const WALK = 1.3; // m/s in boots
function walkable() { const q = lap.spot || T.net.nearest(R.x, R.z); if (!q || q.D > 70) return null; const w = T.net.onward(q.p, q.i); if (!w || (w.D < 12 && lap.spot)) return null; w.D += q.D; return w; }
function walk() { const w = G.walk; if (!w) return false; G.walk = null; if (G.timed) G.timed.time += w.D / WALK; rescue(`You walked ${Math.round(w.D / 10) * 10} m to the next downhill`, w); return true; }
function rescue(msg = 'Back on the trail', to = null) { if (G.state === 'pause') pause(false); if (G.state !== 'ride') return; const n = to || T.net.nearest(R.x, R.z); if (!n) return; near(n.p.x[n.i], n.p.z[n.i], 260); R.rescue(n.p, n.i * 2); lap.x = R.x; lap.z = R.z; lap.hi = R.ground; lap.out = !T.net.inside(R.x, R.z); lap.settle(T.net.locate(R.x, R.z)); if (G.timed) G.timed.hint = -1; fx.prev.length = 0; chase.snap(); E.casReady = false; scen.near = null; G.slow = 0; ui.say(msg, 2600); }
const board = () => { const l = G.state === 'ride' || G.state === 'ready' ? boardable() : null; if (!l) return; if (l.base && lap.dist > 200 && G.state === 'ride' && !G.stay) { base(l); return; } rideUp(l); };
const press = { reload: 0 }; void press;
Object.assign(ui.cb, { tap: () => { audio(); sound?.event('tap'); }, gear: (g) => { gear = g; choose(sel, false); }, stance: (s) => { stance = store.stance = s; choose(sel, false); }, sky: (s) => { sky = store.sky = s; if (!sel.pieces && !open(sel)) sel = first(); choose(sel); }, mountain: (id) => { if (id === m.id) return; store.mountain = id; save(); const u = new URL(location.href); u.searchParams.delete('m'); location.href = u; }, lift: (i) => choose(T.lifts[i], false), drop, again: () => timed(G.lastTimed), up: (b, i) => { G.fresh = true; rideUp(T.lifts[+i]); }, on: keepOn, home: toMenu, map: openMap, unmap: closeMap, skip: () => landed(true), board,
  zoomin: () => (G.state === 'map' ? fullMap : menuMap).zoom(1.6), zoomout: () => (G.state === 'map' ? fullMap : menuMap).zoom(1 / 1.6), zoomall: () => (G.state === 'map' ? whole(fullMap, false) : frameMenu()), settings: () => settings(false), about, close: () => (ui.sheet.hidden = true), pause: () => pause(true), resume: () => pause(false), rescue: () => rescue(), walk,
  assist: () => { assist = store.assist = assist === 'light' ? 'off' : 'light'; save(); R.setGear(gear, assist); settings(G.state === 'pause'); }, mute: () => { mute(); settings(G.state === 'pause'); }, line: () => { store.showLine = !store.showLine; save(); if (G.timed) best.show(store.showLine ? store.best[bestKey(G.timed.trail)]?.line : null); settings(G.state === 'pause'); }, quality: () => { store.quality = quality === 'high' ? 'light' : 'high'; save(); const u = new URL(location.href); u.searchParams.delete('q'); location.replace(u); } });
Object.assign(input.on, { Escape: () => (G.state === 'pause' ? pause(false) : G.state === 'map' ? closeMap() : G.state === 'menu' ? (ui.sheet.hidden = true) : G.state === 'lift' ? landed(true) : pause()), KeyP: () => pause(G.state !== 'pause'), KeyN: mute, KeyM: () => (G.state === 'map' ? closeMap() : openMap()), KeyL: board, KeyC: () => { chase.view ^= 1; }, KeyR: () => walk() || rescue(), Space: () => { if (G.state === 'lift') landed(true); }, Enter: (e) => { if (e.target.closest?.('button')) return; if (G.state === 'menu' && ui.sheet.hidden) drop(); if (G.state === 'lift') landed(true); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.state === 'ride') pause(true); sound?.c.suspend?.(); } else sound?.c.resume?.(); });

// ---------- the ride
const HOLD = { steer: 0, brake: 1, tuck: 0, jump: false, aft: 0, trick: false }, FELL = { 'caught an edge': 'Caught an edge', 'edge washed out': 'The edge washed out', 'thrown over': 'Thrown over', 'hit a tree': 'Hit a tree', 'hit a post': 'Hit a post', 'buried the tips': 'Buried the tips', 'landed hard': 'Landed too hard', 'landed sideways': 'Landed sideways', 'on your back': 'Under-rotated the flip', 'over the front': 'Over-rotated the flip' };
function simulate(dt) {
  let inp = input.read(); const done = G.state === 'done' || G.state === 'base'; if (bot && !done) inp = { ...bot.drive(R, F), analog: true }; if (G.force) inp = { ...inp, ...G.force }; if (done) inp = { ...HOLD };
  if (G.state === 'ready') { if (inp.tuck > 0.5 || inp.jump || Math.abs(inp.steer) > 0.9) { G.state = 'ride'; G.stay = false; ui.say('', 1); sound?.event('go'); if (!G.showHint) ui.hint(''); } else inp = { ...HOLD }; }
  G.inp = inp; const n = Math.max(1, Math.ceil(dt / (1 / 120) - 0.01)), h = dt / n; for (let i = 0; i < n; i++) { R.step(h, inp); scen.collide(R); }
  if (G.state === 'ride') {
    lap.update(R.x, R.z, R.ground, R.speed, dt); if (lap.changed) { lap.changed = false; ui.where(lap); if (lap.off && !lap.saidOff) { lap.saidOff = true; } }
    if (G.timed) clock(dt); if ((G.hintT += dt) > 14 && G.showHint) { ui.hint(''); G.showHint = false; }
    G.slow = R.speed < 0.8 && R.mode === 'ride' && lap.time > 4 ? (G.slow || 0) + dt : 0; if (!G.walk && G.slow > 5 && G.slow - dt <= 5) ui.say(coarse() ? 'Hold Tuck to push off' : 'Hold ↑ to push off, or R for the nearest trail', 3500);
    limits(dt); const l = R.speed < 9 ? boardable() : null; G.at = l; G.stall = R.speed < 1.3 && R.mode === 'ride' && R.contact && lap.time > 6 ? (G.stall || 0) + dt : R.speed > 3 ? 0 : G.stall || 0; if (G.stall > 2.5 && !(l && l.base)) { if (!G.walk && (G.walkT = (G.walkT || 0) - dt) <= 0) { G.walkT = 1; G.walk = walkable(); } } else G.walk = null; ui.board(l, coarse(), l ? null : G.walk);
    if (G.stay && lap.dist - (G.stayD ??= lap.dist) > 400) { G.stay = false; G.stayD = null; } if (!G.stay) G.stayD = null;
    if (!G.stay && !G.timed && lap.dist > 200 && R.speed < 2 && R.mode === 'ride' && R.contact) { const b = atBase(); G.still = b ? (G.still || 0) + dt : 0; if (G.still > 1.1) { G.still = 0; base(b); } } else G.still = 0;
    if ((G.signT = (G.signT || 0) + dt) > 0.15) { G.signT = 0; let b = null; const dir = R.speed > 2 ? Math.atan2(R.vx, -R.vz) : R.yaw; for (const s of signs) { if (s.kind === 'edge') continue; const dx = s.x - R.x, dz = s.z - R.z, d = Math.hypot(dx, dz), a = Math.cos(Math.atan2(dx, -dz) - dir), f = Math.cos(s.yaw - dir); if (d < 110 && (a > 0.55 || d < 22) && f > 0.2 && (!b || d < b.d)) b = { d, s }; } ui.ahead(b?.s || null); }
  }
  const ev = R.events.splice(0); if (view.pose.planted) { view.pose.planted = false; ev.push({ type: 'plant', power: Math.sign(R.edge) }); }
  for (const e of ev) { if (e.type === 'trick' && G.state === 'ride') { lap.tricks += e.trick.points; if (!lap.bestTrick || e.trick.points > lap.bestTrick.points) lap.bestTrick = e.trick; const t = G.timed; if (t) { t.tricks += e.trick.points; if (!t.topTrick || e.trick.points > t.topTrick.points) t.topTrick = e.trick; } ui.trick(e.trick, t ? t.tricks : lap.tricks); } if (e.type === 'nofloat') ui.say('Not enough air to flip', 900); if (e.type === 'fall') { lap.falls++; ui.say(FELL[R.fallWhy] || 'Down'); chase.kick = 1; fx.burst(R.x, R.ground + 0.3, R.z, R.vx, R.vz, 110, 1.2); } if (e.type === 'land') { chase.kick = e.power; fx.land(R, e.power); } if (e.type === 'tree') fx.burst(R.x, R.ground + 2.2, R.z, R.vx * 0.3, R.vz * 0.3, 90, 1.4); }
  let tr = 0, tp = 0; F.each(R.x, R.z, 5, (i) => { const o = i * 6, dx = F.data[o] - R.x, dz = F.data[o + 2] - R.z, k = 1 - Math.hypot(dx, dz) / 5; if (k > tr) { tr = k; tp = clamp((dx * Math.cos(R.yaw) + dz * Math.sin(R.yaw)) / 3, -0.9, 0.9); } }); sound?.update(R, dt, { events: ev, tree: tr, treePan: tp });
  view.update(R, dt, T); fx.ride(R, view, dt, T);
}
function clock(dt) {
  const t = G.timed, p = project(t.r, R.x, R.z, t.hint, (t.p ??= {})); t.hint = p.i; if (Math.abs(p.d) > 120) t.hint = -1; t.s = p.s; t.time += dt; t.top = Math.max(t.top || 0, R.speed); if ((t.lineT += dt) > 0.12) { t.lineT = 0; t.line.push([R.x, R.z, R.speed]); }
  if (p.s > t.end && Math.abs(p.d) < 45) return finish(); t.away = Math.abs(p.d) > 70 ? t.away + dt : 0; if (t.away > 5) untime('You left the trail: timed run stopped. Ride on wherever you like');
}
// the edge of the ski area is a rope with signs, not a wall. Go far past it and ski patrol brings you back.
function limits(dt) {
  if (lap.out !== G.wasOut) { G.wasOut = lap.out; if (lap.off) ui.where(lap); } if (!lap.out) { G.far = 0; G.warned = false; return; } if (!G.warned) { G.warned = true; ui.say('You are leaving the ski area', 3200); }
  const n = T.net.nearest(R.x, R.z), rim = Math.min(R.x - T.x0, R.z - T.z0, T.x1 - R.x, T.z1 - R.z); G.far = n && n.D > 320 ? G.far + dt : 0; if (rim < 160 || G.far > 4) { G.far = 0; G.warned = false; rescue('Ski patrol brought you back inside the boundary'); }
}
const focus = new THREE.Vector3(); let last = 0, slowT = 0, slowN = 0, miniT = 0, streamT = 0;
// Drop the picture size a little when the graphics card falls behind, raise it again after a good spell. If a smaller picture does not help, the resolution is not the bottleneck.
const ad = { base: 0, good: 0, wait: 6, off: qs.has('noscale') };
function adapt(ms) {
  if (ad.off || document.hidden) return; slowT += ms; if (++slowN < 45) return; const a = slowT / slowN; slowT = slowN = 0; G.ms = a; const s = E.scale; let k = s;
  if (a > 21) { if (s === 1) ad.base = a; if (ad.good) ad.wait = Math.min(60, ad.wait * 2); ad.good = 0; k = Math.max(0.5, s * 0.86); if (s === 0.5 && ad.base && a > ad.base * 0.88) { k = 0.85; ad.off = true; } }
  else if (s < 1 && ++ad.good > ad.wait) k = Math.min(1, s * 1.1);
  if (k !== s) { E.scale = k; E.resize(innerWidth, innerHeight, devicePixelRatio || 1); }
}
function frame(now) { if (!G.manual) requestAnimationFrame(frame); ms = now - last; last = now; const dt = clamp(ms / 1000, 0.001, 0.05); if (ms < 200 && G.state !== 'menu' && G.state !== 'map') adapt(ms); step(dt); }
function step(dt) {
  const st = G.state; if (st === 'menu') { if (sel && !sel.pieces) T.streamSoft(...sel.b); if (dirty && menuMap.v) { dirty = false; if (innerWidth <= 760) ui.menu.style.setProperty('--ph', `${innerHeight - ui.menu.querySelector('.panel').getBoundingClientRect().top}px`); const S = map.draw(menuMap.cv, menuMap.v, { sel, tops: true, dim: sky === 'night' ? (o) => (o.pieces ? !o.pieces.some((p) => p.lit) : !open(o)) : null }); if (S && innerWidth > 760) { map.north(S.g, S.W - 40, 58); map.bar(S.g, menuMap.v, ui.menu.querySelector('.panel').getBoundingClientRect().right + 26, S.H - 30); } } return; }
  if (st === 'map') { if (dirty) { dirty = false; const S = map.draw(fullMap.cv, fullMap.v, { me: me(), line: lap.line, on: lap.now, sel: G.info }); if (S) { map.north(S.g, S.W - 40, 118); map.bar(S.g, fullMap.v, 20, S.H - 18); } } return; }
  if (st === 'load') return;
  if (st !== 'pause') E.U.uTime.value += dt; scen.update(st === 'pause' ? 0 : dt, E.camera.position); E.trees.q.treeFar = wx.storm && wx.open < 0.02 ? Math.min(q.treeFar, 4.4 / wx.fog) : q.treeFar;
  if (st === 'lift') { liftStep(dt); if (G.state !== 'lift') return; focus.set(E.camera.position.x, T.height(E.camera.position.x, E.camera.position.z), E.camera.position.z); E.post.final.u.uSpeed.value = 0; E.trees.subject.set(1e5, 0, 0); T.streamSoft(focus.x, focus.z); scen.props.update(focus.x, focus.z); E.U.uRider.value.w = 0; }
  else {
    if (st !== 'pause') { if ((G.groundT = (G.groundT || 0) - dt) <= 0) { G.groundT = 0.12; T.stream(R.x + R.vx * 0.5, R.z + R.vz * 0.5, 2, 100); } /* the helper normally has the ground ready long before; if it is late, never ride onto nothing */ simulate(dt); fx.update(dt, T); chase.update(R, view, dt, T, F); T.streamSoft(R.x + R.vx * 2, R.z + R.vz * 2); scen.props.update(R.x, R.z); }
    focus.set(R.x, R.ground, R.z); E.post.final.u.uSpeed.value = smooth(13, 34, R.speed) * 0.9; ui.tick((R.shown ?? R.speed) * 3.6, G.timed ? G.timed.time : null); ui.way(R); if ((miniT += dt) > 0.05 && st !== 'pause') { miniT = 0; mini(); } E.trees.subject.copy(view.pose.com); E.U.uRider.value.set(R.x, R.ground, R.z, R.contact ? 1 : 0.6);
  }
  wx.update(st === 'pause' ? 0 : dt); E.setWeather(wx, st === 'lift' ? { x: focus.x, z: focus.z } : R); if (st !== 'pause') flakes.update(dt, wx); if (sound && st !== 'lift') sound.weather(wx); E.render(focus, dt);
}
const me = () => ({ x: R.x, z: R.z, yaw: R.speed > 1.2 ? Math.atan2(R.vx, -R.vz) : R.yaw });
// small map: about 900 m across, you in the middle, uphill at the top like the big one
function mini() { const w = me(), [u, v] = map.turn(R.x, R.z), W = ui.cv.mini.clientWidth || 200; map.draw(ui.cv.mini, { cx: u, cy: v, s: W / 900 }, { me: w, labels: 'near', on: lap.now, line: lap.line.length > 1 ? [...lap.line.slice(-400), [R.x, R.z]] : null }); }
Object.defineProperties(G, { gear: { get: () => gear, set: (v) => (gear = v) }, sky: { get: () => sky, set: (v) => (sky = v) } });
Object.assign(G, { step, drop, dropFrom, race: timed, toMenu, choose, rescue: () => rescue(), rideUp, landed, base, openMap, closeMap, pause, near, route, boardable, atBase, input, place, bot: (r, o) => { bot = r ? new Bot(T, r, o) : null; return bot; } });
boot();
