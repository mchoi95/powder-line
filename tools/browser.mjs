// Headless browser helper: serves GSI tiles from the local cache so tests never hammer the real server.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = createRequire('/opt/')('playwright'); }
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export async function open(url, { w = 1120, h = 630, dsf = 1, mobile = false } = {}) {
  const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dsf, hasTouch: mobile, isMobile: mobile }); const p = await c.newPage(); const errs = [];
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|ReadPixels/i.test(m.text())) { errs.push(m.text().slice(0, 1500)); } }); p.on('pageerror', (e) => { if (!p.evaluatedOnce) { console.log('PAGEERROR while loading:', e.message); process.exit(1); } }); setTimeout(() => { p.evaluatedOnce = true; }, 60000).unref();
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message + '\n' + (e.stack || '').slice(0, 400)));
  await p.route('https://cyberjapandata.gsi.go.jp/**', (r) => { const f = path.join(root, '.cache/gsi', new URL(r.request().url()).pathname.replace('/xyz/', '')); fs.existsSync(f) ? r.fulfill({ path: f, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } }) : r.fulfill({ status: 404 }); });
  p.setDefaultTimeout(180000); await p.goto(url); return { b, p, errs };
}
