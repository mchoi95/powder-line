// Full laps in the real game with the test rider, in the browser. node tools/laps.mjs outprefix mountain run gear [tricks] [shots at metres, comma separated] [w h mobile q]
import { open } from './browser.mjs';
const [, , out, m, run, gear, tricks = '', at = '', W = 1120, H = 630, mob = '', q = 'light'] = process.argv, { b, p, errs } = await open(`http://localhost:${process.env.PORT || 5173}/?noscale&fast&q=${q}&m=${m}`, { w: +W, h: +H, mobile: !!mob });
await p.waitForFunction(() => window.PL?.ready, null, { timeout: 90000 });
const list = [[0, 0, 0, 0.2, 0.7], [-1, 0.45, 0], [1, 0.8, 0], [0, 0, -1], [-1, 0.75, 0, 0.3, 0.8], [0, 0, 1], [1, 1.05, 0]];
await p.evaluate(([run, gear, tr, open]) => { PL.manual = true; const groom = PL.m.runs.find((r) => r.id === run).groom; PL.auto = true; PL.botOpts = { ...(tr ? { tricks: tr } : {}), ...(groom ? { vmax: 17 } : { vmax: 11.5 }) }; PL.set(run, gear); PL.toTop(); if (open !== '') PL.wx.plan = JSON.parse(open); PL.log = []; const t = PL.ui.trick.bind(PL.ui); PL.ui.trick = (a, n) => { PL.log.push(`${a.name} ${a.points}${a.quality === 'sketchy' ? ' sketchy' : ''}`); PL.toast = 1; t(a, n); }; }, [run, gear, tricks ? list : null, process.env.OPEN || '']);
const marks = at ? at.split(',').map(Number) : []; let n = 0, r;
for (let k = 0; k < 160; k++) {
  r = await p.evaluate((mark) => { const real = PL.E.render; PL.E.render = () => {}; let s = 0; for (; s < 360; s++) { PL.step(1 / 60); if (PL.R.speed < 1 && PL.R.mode === 'ride' && PL.state === 'ride') { if ((PL.st = (PL.st || 0) + 1) > 300) { PL.rescue(); PL.st = 0; PL.log.push('put back on the run'); } } else PL.st = 0; if (mark === 'toast' ? PL.toast : mark && PL.s >= mark) break; if (PL.state !== 'ride' && PL.state !== 'ready') break; } PL.E.render = real; PL.toast = 0; return { st: PL.state, s: Math.round(PL.s), t: PL.time, hit: s < 360 }; }, marks[0] < 0 ? 'toast' : marks[0]);
  if (r.st === 'done' || r.st === 'sheet') break;
  if (r.hit && marks.length) { marks.shift(); await p.evaluate(() => { PL.E.casReady = false; PL.step(1 / 60); PL.step(1 / 60); PL.E.r.getContext().finish(); }); await p.waitForTimeout(260); await p.screenshot({ path: `${out}-${n++}.png` }); }
}
await p.waitForTimeout(400); await p.evaluate(() => PL.step(1 / 60)); await p.screenshot({ path: `${out}-end.png` });
const f = await p.evaluate(() => ({ time: PL.time?.toFixed(2), falls: PL.R.falls, top: Math.round(PL.R.topSpeed * 3.6), score: PL.score, covered: PL.mini.done.reduce((a, b) => a + b, 0) / PL.mini.done.length, log: PL.log, opened: PL.wx.opened }));
console.log(`${m} ${run} ${gear}: ${r.st} time ${f.time}s top ${f.top} km/h falls ${f.falls} tricks ${f.score} openings ${f.opened ?? 0} map covered ${Math.round(f.covered * 100)}%  [${f.log.join('; ')}]`, errs.length ? `ERRORS ${errs[0].slice(0, 200)}` : ''); await b.close(); if (errs.some((e) => /Shader|PAGEERROR/.test(e)) || r.st !== 'done') process.exitCode = 1;
