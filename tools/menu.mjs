// Menu pictures: node tools/menu.mjs out.png mountain run gear [w h mobile q dsf]
import { open } from './browser.mjs';
const [, , out, m, run, gear, W = 1280, H = 760, mob = '', q = 'light', dsf = 1] = process.argv, { b, p, errs } = await open(`http://localhost:5173/?noscale&q=${q}&m=${m}`, { w: +W, h: +H, mobile: !!mob, dsf: +dsf });
await p.waitForFunction(() => window.PL?.ready, null, { timeout: 90000 }); await p.evaluate(([r, g]) => { PL.manual = true; PL.set(r, g); PL.step(1 / 60); PL.step(1 / 60); PL.E.r.getContext().finish(); }, [run, gear]); await p.waitForTimeout(1000); await p.screenshot({ path: out }); if (errs.length) console.log([...new Set(errs)].slice(0, 3).join('\n')); await b.close();
