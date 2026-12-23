// Scripted rides on synthetic snow, shared by the reference recorder and the regression test.
export const slope = (deg, surf) => {
  const k = Math.tan((deg * Math.PI) / 180), c = 1 / Math.hypot(k, 1); // falls towards +x
  return {
    height: (x, z) => 1000 - k * x + 0.12 * Math.sin(x / 9) * Math.cos(z / 13),
    normal: (x, z, o) => {
      const a = -(-k + (0.12 / 9) * Math.cos(x / 9) * Math.cos(z / 13)), b = (0.12 / 13) * Math.sin(x / 9) * Math.sin(z / 13), l = 1 / Math.hypot(a, 1, b);
      o[0] = a * l; o[1] = l; o[2] = b * l; return o;
    },
    surface: (x, z, o) => Object.assign(o, { groom: 1, ice: 0, powder: 0, forest: 0 }, surf), c,
  };
};
const idle = { steer: 0, brake: 0, tuck: 0, jump: false, aft: 0 };
const SNOW = { groomed: { groom: 1 }, ice: { ice: 1 }, powder: { groom: 0, powder: 0.45 } };
const INPUT = {
  linked: (t) => ({ steer: Math.sin(t * 1.7) > 0 ? 1 : -1 }),
  gentle: (t) => ({ steer: 0.55 * Math.sin(t * 1.3), analog: true }),
  hold: (t) => ({ steer: t > 0.5 && t < 3.2 ? 0.9 : t > 4 ? -0.9 : 0 }),
  tuck: (t) => ({ tuck: 1, steer: 0.3 * Math.sin(t) }),
  scrub: (t) => ({ steer: Math.sin(t * 1.4) > 0 ? 1 : -1, brake: t % 2 > 1.3 ? 0.6 : 0 }),
};
export const SCRIPTS = [];
for (const gear of ['board', 'ski']) for (const snow in SNOW) for (const deg of [12, 24]) for (const inp in INPUT) for (const assist of ['light', 'off']) {
  if (gear === 'ski' && inp === 'scrub') continue; // ski braking was changed on purpose in v2
  SCRIPTS.push({
    name: `${gear} ${snow} ${deg} ${inp} ${assist}`,
    ride(Rider, mk) {
      const R = new Rider(mk(deg, SNOW[snow]), null, gear, assist), log = []; R.reset(0, 0, Math.PI / 2, 9);
      for (let i = 0; i < 1080; i++) { // nine seconds, or until a fall
        R.step(1 / 120, { ...idle, ...INPUT[inp](i / 120) }); if (R.mode !== 'ride') { log.push(['fall', R.fallWhy, i]); break; }
        if (i % 60 === 59) log.push([R.x, R.z, R.speed, R.yaw, R.lean, R.edge, R.slip, R.sink].map((q) => +q.toFixed(6) + 0));
      }
      return log;
    },
  });
}
