// Lines on the snow: smooth routes through points, and where you are along them.
export function buildRoute(pts, toWorld) {
  const p = pts.map(toWorld), q = [ext(p[0], p[1]), ...p, ext(p.at(-1), p.at(-2))];
  const raw = [];
  for (let i = 1; i < q.length - 2; i++) for (let k = 0; k < 40; k++) {
    const t = k / 40, [a, b, c, d] = [q[i - 1], q[i], q[i + 1], q[i + 2]];
    raw.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)));
  }
  raw.push(p.at(-1));
  // resample at a constant 2 m
  const xs = [], zs = []; let acc = 0; xs.push(raw[0][0]); zs.push(raw[0][1]);
  for (let i = 1; i < raw.length; i++) {
    let [ax, az] = raw[i - 1]; const [bx, bz] = raw[i]; let L = Math.hypot(bx - ax, bz - az);
    while (acc + L >= 2) { const t = (2 - acc) / L; ax += (bx - ax) * t; az += (bz - az) * t; xs.push(ax); zs.push(az); L = Math.hypot(bx - ax, bz - az); acc = 0; }
    acc += L;
  }
  const n = xs.length, tx = new Float32Array(n), tz = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 3), b = Math.min(n - 1, i + 3), dx = xs[b] - xs[a], dz = zs[b] - zs[a], l = Math.hypot(dx, dz);
    tx[i] = dx / l; tz[i] = dz / l;
  }
  return { n, step: 2, length: (n - 1) * 2, x: Float32Array.from(xs), z: Float32Array.from(zs), tx, tz };
}
function ext(a, b) { return [2 * a[0] - b[0], 2 * a[1] - b[1]]; }

// nearest point on a route; `hint` is the previous index (local search) or -1 for a full search
export function project(route, x, z, hint = -1, out = {}) {
  let lo = 0, hi = route.n - 1, step = 8;
  if (hint >= 0) { lo = Math.max(0, hint - 25); hi = Math.min(route.n - 1, hint + 40); step = 1; }
  let best = 1e18, bi = lo;
  for (let i = lo; i <= hi; i += step) { const d = (route.x[i] - x) ** 2 + (route.z[i] - z) ** 2; if (d < best) { best = d; bi = i; } }
  if (step > 1) for (let i = Math.max(0, bi - 8); i <= Math.min(route.n - 1, bi + 8); i++) { const d = (route.x[i] - x) ** 2 + (route.z[i] - z) ** 2; if (d < best) { best = d; bi = i; } }
  const dx = x - route.x[bi], dz = z - route.z[bi];
  out.i = bi; out.s = bi * route.step + dx * route.tx[bi] + dz * route.tz[bi];
  out.d = -dx * route.tz[bi] + dz * route.tx[bi]; // + is right of travel
  return out;
}
