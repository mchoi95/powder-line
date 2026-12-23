// README pictures at 2x. node tools/hero.mjs [names]
import { open } from './browser.mjs'; import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; fs.mkdirSync('docs', { recursive: true });
// [mountain, sky, gear, lift, [trails to follow], start metres, start speed, seconds ridden, show the screen text]
const RIDE = {
  furano: ['furano', 'clear', 'ski', 'K', 'K1', 150, 14, 1.9, true], groomer: ['furano', 'clear', 'ski', 'A', 'D1', 330, 16, 3.2, false],
  yotei: ['niseko', 'clear', 'board', 'Ace Pair #4', 'Large', 200, 13, 2, false], birch: ['niseko', 'storm', 'board', 'King Gondola', 'Miharashi', 260, 10, 3, false],
  night: ['niseko', 'night', 'ski', 'King Gondola', 'Green', 330, 14, 3.2, false],
};
const shoot = async (name, m, w, h, f, arg) => { const { b, p, errs } = await open(`http://localhost:5173/?noscale&q=high&m=${m}`, { w, h, dsf: 2 }); await p.waitForFunction(() => window.PL?.ready, null, { timeout: 90000 }); await p.evaluate(() => { PL.manual = true; }); await p.addStyleTag({ content: '*{animation:none!important;transition:none!important}' }); await p.waitForTimeout(900); await f(p, arg); await p.screenshot({ path: `shots/${name}.png` }); if (errs.length) throw new Error(errs[0]); await b.close(); execFileSync('python3', ['-c', `from PIL import Image;Image.open('shots/${name}.png').convert('RGB').resize((${w * 1.5 | 0},${h * 1.5 | 0}),Image.LANCZOS).save('docs/${name}.jpg',quality=86,optimize=True)`]); console.log(name); };
const ride = async (p, [, sky, gear, lift, trail, at, v, secs, ui]) => {
  await p.evaluate(([sky, gear, lift]) => { PL.sky = sky; PL.gear = gear; PL.dropFrom(PL.T.lifts.find((l) => (l.code || l.name) === lift)); }, [sky, gear, lift]); await p.waitForTimeout(1600);
  await p.evaluate(([trail, at, v, secs, ui]) => { const n = PL.T.net, r = n.trailRoute(n.trails.find((t) => t.name === trail)), i = at >> 1; PL.near(r.x[i], r.z[i], 900); PL.R.reset(r.x[i], r.z[i], Math.atan2(r.tx[i], -r.tz[i]), v); PL.lap.x = r.x[i]; PL.lap.z = r.z[i]; PL.lap.settle(n.locate(r.x[i], r.z[i])); PL.ui.where(PL.lap); PL.state = 'ride'; PL.ui.say('', 1); PL.ui.hint(''); PL.bot(r); if (!ui) document.getElementById('ui').style.display = 'none'; const E = PL.E, f = E.render; E.render = () => {}; PL.fx.prev.length = 0; PL.chase.snap(); for (let t = 0; t < secs; t += 1 / 60) PL.step(1 / 60); E.render = f; E.casReady = false; PL.step(1 / 60); }, [trail, at, v, secs, ui]); await p.waitForTimeout(1800);
};
const map = async (p) => { await p.evaluate(() => PL.step(0.016)); await p.waitForTimeout(300); await p.evaluate(() => PL.step(0.016)); };
const lift = async (p) => { await p.evaluate(() => { PL.sky = 'clear'; PL.rideUp(PL.T.lifts.find((l) => l.code === 'B')); }); await p.waitForTimeout(1600); await p.evaluate(() => { const E = PL.E, f = E.render; E.render = () => {}; for (let i = 0; i < 8 * 60; i++) PL.step(1 / 60); E.render = f; PL.step(1 / 60); }); await p.waitForTimeout(700); await p.evaluate(() => PL.step(1 / 60)); };
const want = process.argv.slice(2), all = [...Object.entries(RIDE).map(([k, a]) => [k, a[0], 1280, 720, ride, a]), ['map', 'niseko', 1280, 720, map], ['map-furano', 'furano', 1280, 720, map], ['lift', 'furano', 1280, 720, lift]];
for (const j of all) if (!want.length || want.includes(j[0])) await shoot(...j);
