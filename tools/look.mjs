// node tools/look.mjs out.png '[["mellow",300,{}], ...]'
import { open } from './browser.mjs'; const [, , out, spec, q = 'high'] = process.argv; const { b, p, errs } = await open('http://localhost:5173/dev.html?q=' + q);
try { await p.waitForFunction(() => window.ready, null, { timeout: 90000 }); console.log('ready ms', await p.evaluate(() => Math.round(window.ready))); for (const [i, a] of JSON.parse(spec).entries()) { const t = Date.now(); const s = await p.evaluate((a) => window.shot(...a), a); await p.screenshot({ path: out.replace('.png', `-${i}.png`) }); console.log(JSON.stringify(a), JSON.stringify(s), Date.now() - t, 'ms'); } } catch (e) { console.log('ERR', e.message.slice(0, 300)); }
console.log([...new Set(errs)].slice(0, 6).join('\n---\n')); await b.close();
