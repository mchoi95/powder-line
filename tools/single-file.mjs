// Packs the single-script build into one HTML file that opens with a double click. Elevation still loads live.
import fs from 'node:fs'; import path from 'node:path';
const D = 'release/build', b64 = (f, t) => `data:${t};base64,${fs.readFileSync(path.join(D, f)).toString('base64')}`; let h = fs.readFileSync(D + '/index.html', 'utf8');
h = h.replace(/<link[^>]+href="\.\/(assets\/[^"]+\.css)"[^>]*>/, (_, f) => `<style>${fs.readFileSync(path.join(D, f), 'utf8').replace(/,\s*url\([^)]*\.woff\)\s*format\("?woff"?\)/g, '').replace(/url\(([^)]*\.woff2)\)/g, (_, u) => `url(${b64('assets/' + path.basename(u.replace(/["']/g, '')), 'font/woff2')})`)}</style>`);
let js = ''; h = h.replace(/<script[^>]+src="\.\/(assets\/[^"]+\.js)"[^>]*><\/script>/, (_, f) => { js = fs.readFileSync(path.join(D, f), 'utf8').replace(/<\/script/g, '<\\/script'); return ''; });
if (!js) throw new Error('script not found'); const tail = `<script>window.RIDER_URL="${b64('assets/rider.bin', 'application/octet-stream')}";window.OPEN_GROUND={${['furano', 'niseko'].map((m) => `${m}:"${b64(`assets/${m}-open.bin`, 'application/octet-stream')}"`).join(',')}}</script><script type="module">${js}</script>`; h = h.replace('</body>', () => tail + '</body>');
fs.mkdirSync('release', { recursive: true }); fs.writeFileSync('release/powder-line.html', h); console.log((h.length / 1e6).toFixed(1) + ' MB');
