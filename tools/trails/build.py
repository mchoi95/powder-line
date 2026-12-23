"""Builds src/data/trails/<mountain>.json (an ODbL extract of OpenSkiData) and public/assets/<mountain>-open.bin (open ground, from GSI photos).
Usage: build.py <furano|niseko> <osd dir with runs.json lifts.json ski_areas.json> <photo.json> <open.npy> <repo>"""
import json, math, sys, numpy as np
from scipy import ndimage as N
from tables import *
k, osd, pj, op, repo = sys.argv[1:]
R, L, A = [json.load(open(f'{osd}/{n}.json'))[k] for n in ('runs', 'lifts', 'ski_areas')]
X0, Y0, _, _ = json.load(open(pj)); O = np.load(op).astype(np.float32) / 255; Z = 16; X0 /= 2; Y0 /= 2
def px(p):
    n = 256 * 2 ** Z; s = math.sin(math.radians(p[1])); return ((p[0] + 180) / 360 * n - X0, (.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * n - Y0)
MPP = 156543.03392 * math.cos(math.radians(A[-1]['geometry']['coordinates'][0][0][1] if k == 'furano' else 42.86)) / 2 ** Z
en = lambda n: (n or '').split(', ')[-1].strip() if n else None
sid = lambda f: [s['id'].split('/')[-1] for s in f['properties']['sources']]
inside = '富良野' if k == 'furano' else 'ユナイテッド'
own = [f for f in R if 'downhill' in f['properties']['uses'] and f['geometry']['type'] == 'LineString' and any(inside in (a['properties'].get('name') or '') for a in f['properties']['skiAreas'])]
LV = {'novice': 'easy', 'easy': 'easy', 'intermediate': 'mid', 'advanced': 'hard', 'expert': 'hard', 'freeride': 'hard', None: 'easy'}
def ident(f, mid):
    """(key, trail record) or None for an unnamed link"""
    n = en(f['properties']['name']); ss = set(sid(f))
    if k == 'furano':
        for c, (lv, o, ok) in F_NAMES.items():
            if (c in F_WAYS and ss & set(F_WAYS[c])) or (c not in F_WAYS and o and n == o): return dict(name=c, level=lv, ok=ok)
        return None
    if not n: return None
    out = []
    for m in n.split(';'):
        m = N_FIX.get(m.strip(), m.strip()); c = [a for a in N_NAMES if m in N_NAMES[a]]
        if len(c) > 1: c = ['Annupuri'] if mid[0] < 140.6615 else [a for a in c if a != 'Annupuri']
        if c: out.append(dict(name=m, area=c[0], level=N_NAMES[c[0]][m], ok=int(m != 'Stomping Ground')))
    return out[0] if out else None
def widths(pts, named):
    P = np.array([px(p) for p in pts]); seg = np.hypot(*np.diff(P, axis=0).T) * MPP; s = np.concatenate([[0], np.cumsum(seg)]); n = max(2, round(s[-1] / 14) + 1); t = np.linspace(0, s[-1], n)
    x, y = np.interp(t, s, P[:, 0]), np.interp(t, s, P[:, 1]); tx, ty = np.gradient(N.gaussian_filter1d(x, 1, mode='nearest')), np.gradient(N.gaussian_filter1d(y, 1, mode='nearest')); l = np.hypot(tx, ty) + 1e-9; tx /= l; ty /= l
    d = np.arange(-60, 60.1, 1.5); w = np.full((2, n), np.nan)
    for i in range(n):
        v = N.map_coordinates(O, [y[i] + tx[i] * d / MPP, x[i] - ty[i] * d / MPP], order=1, mode='nearest') > .5; c = 40; r = [q for q in sorted(range(-7, 8), key=abs) if v[c + q]]
        if not r: continue
        for side, sg in ((0, -1), (1, 1)):
            j = c + r[0]; last = j
            while 0 <= j < len(d) and (v[j] or abs(j - last) < 3): last = j if v[j] else last; j += sg
            w[side, i] = max(0, sg * d[last])
    seen = np.mean(~np.isnan(w[0])); lo, dflt, hi = (6.5, 9, 34) if named else (4.5, 5.5, 14)
    for q in range(2): v = np.where(np.isnan(w[q]), dflt, w[q]); w[q] = N.gaussian_filter1d(np.clip(N.median_filter(v, 5, mode='nearest'), lo, hi), 1.2, mode='nearest')
    return t, w, seen
trails, index, pieces = [], {}, []
for f in sorted(own, key=lambda f: sid(f)[0]):
    if sid(f)[0] in N_LEAVE_OUT: continue
    c = f['geometry']['coordinates']; pr = f['properties']
    if c[0][2] < c[-1][2] - 8: print('  turned round:', sid(f)[0], round(c[-1][2] - c[0][2], 1), 'm'); c = c[::-1]  # lines are mapped the way they are ridden; only a clear climb is turned round
    for i, new in sorted(BENDS.get(sid(f)[0], {}).items(), reverse=True): c = c[:i] + [[*(q or c[i][:2]), c[i][2]] for q in new] + c[i + 1:]
    r = ident(f, c[len(c) // 2]); ti = -1
    if r:
        key = (r.get('area'), r['name'])
        if key not in index: index[key] = len(trails); trails.append(r)
        ti = index[key]
    un = pr['grooming'] == 'backcountry' or (k == 'furano' and r and r['name'] in F_UNGROOMED)
    if k == 'furano' and r and r['name'] == 'A4': un = False
    lit = (k == 'furano' and bool(pr['lit'])) or (k == 'niseko' and r and (r['area'], r['name']) in N_LIT)
    t, w, seen = widths(c, bool(r)); P = np.array([p[:2] for p in c]); q = np.array([px(p) for p in c]); s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(q, axis=0).T) * MPP)])
    pieces.append(dict(way=sid(f)[0], t=ti, level=r['level'] if r else LV[pr['difficulty']], groom=int(not un), **({'lit': 1} if lit else {}), pts=[[round(p[0], 6), round(p[1], 6)] for p in c],
        w=[[int(round(v)) for v in w[0]], [int(round(v)) for v in w[1]]], seen=round(float(seen), 2)))
for c, lv in JOINS.get(k, []):
    t, w, seen = widths(c, False); pieces.append(dict(way='joined', t=-1, level=lv, groom=0, pts=[[round(p[0], 6), round(p[1], 6)] for p in c], w=[[int(round(v)) for v in w[0]], [int(round(v)) for v in w[1]]], seen=round(float(seen), 2)))
lifts = []
for row in (F_LIFTS if k == 'furano' else N_LIFTS):
    if k == 'furano': code, name, kind, seats, way, base = row; rec = dict(code=code, name=name, kind=kind, seats=seats, base=base)
    else: name, kind, seats, way, area, b = row; rec = dict(name=name, kind=kind, seats=seats, area=area, base=area if b else None)
    f = next(f for f in L if way in sid(f)); c = f['geometry']['coordinates']
    if c[0][2] > c[-1][2]: c = c[::-1]
    if name in N_UNSURE_LIFTS and k == 'niseko': rec['note'] = N_UNSURE_LIFTS[name]
    lifts.append({**{q: v for q, v in rec.items() if v is not None}, 'way': way, 'pts': [[round(p[0], 6), round(p[1], 6)] for p in c]})
area = next(a for a in A if a['geometry']['type'] == 'Polygon' and inside in a['properties']['name'])
out = dict(note='Extract of OpenSkiData (openskidata.org), 23 December 2026. Data from OpenSkiData / OpenSkiMap.org, © OpenStreetMap contributors (ODbL), Skimap.org, Who\'s On First, © Mapterhorn. This file is offered under the Open Database License 1.0. Trail codes, levels and lift list checked against the resort map; widths (w, metres left and right of the line, evenly spaced) measured on GSI aerial photos.' + (' Changed: the start of F2 (way 507322344) follows the road seen on the GSI photo.' if k == 'furano' else ' Added: one unnamed join (way "joined") from the top of the Country Road Chair to the start of Superstition and Zangi, which the resort map shows starting there.'),
    trails=trails, pieces=pieces, lifts=lifts, boundary=[[[round(p[0], 6), round(p[1], 6)] for p in r] for r in area['geometry']['coordinates']])
s = json.dumps(out, ensure_ascii=False, separators=(',', ':')).replace('{"way"', '\n{"way"').replace('{"name"', '\n{"name"').replace('{"code"', '\n{"code"')
open(f'{repo}/src/data/trails/{k}.json', 'w').write(s + '\n')
# open ground on the zoom-14 pixel grid of the game's core area, 0..15, two values per byte
core = {'furano': (29337, 11997, 6, 4), 'niseko': (29185, 12053, 7, 8)}[k]; bx, by, nx, ny = core; g = np.zeros((ny * 128, nx * 128), np.float32); oy, ox = Y0 - by * 512, X0 - bx * 512
F4 = N.uniform_filter(O, 4); yy, xx = np.mgrid[0:g.shape[0], 0:g.shape[1]]; u, v = (xx + .5) * 4 - .5 - ox, (yy + .5) * 4 - .5 - oy; g = N.map_coordinates(F4, [v, u], order=1, mode='constant', cval=-1); g[g < 0] = .25
q = np.clip(np.round(g * 15), 0, 15).astype(np.uint8); (q[:, ::2] | q[:, 1::2] << 4).tofile(f'{repo}/public/assets/{k}-open.bin')
print(k, 'trails', len(trails), 'pieces', len(pieces), 'lifts', len(lifts), 'bytes', len(s), 'grid', g.shape, 'photo saw', round(float(np.mean([p['seen'] for p in pieces])), 2))
for p in pieces:
    if p['seen'] < .5: print('  not visible in photo:', p['way'], trails[p['t']]['name'] if p['t'] >= 0 else '-', p['seen'])
for i, t in enumerate(trails): w = [a + b for p in pieces if p['t'] == i for a, b in zip(*p['w'])]; print('  ', t.get('area', ''), t['name'], 'width', min(w), sorted(w)[len(w) // 2], max(w), end=';')
print()
