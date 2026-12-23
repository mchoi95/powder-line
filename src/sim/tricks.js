// Names and scores for what happened in the air.
// All point values and thresholds: PLACEHOLDER – VERIFY
const D = Math.PI / 180;

export const LANDING = {
  // how far from straight (degrees) still counts, and how much force the legs can take (m/s into the snow)
  light: { clean: 26, sketchy: 60, flipClean: 32, flipSketchy: 62, firm: 9.2 },
  off: { clean: 15, sketchy: 40, flipClean: 20, flipSketchy: 42, firm: 8 },
};
export const POINTS = { half: 120, flip: 420, grab: 90, grabSecond: 110, airSecond: 60, switch: 1.15, sketchy: 0.6, minAir: 0.42 };

const GRABS = { board: { base: 'Indy', front: 'Melon', nose: 'Nose Grab', tail: 'Tail Grab' }, ski: { base: 'Safety', front: 'Mute', nose: 'Tip Grab', tail: 'Tail Grab' } };
export const grabName = (gear, type) => GRABS[gear][type];

// air: { gear, spin, flip (radians, signed), grab, grabT, airT, fromSwitch, facing } -> { name, points, half, flips } or null
export function describe(air, quality) {
  const half = Math.round(Math.abs(air.spin) / Math.PI), flips = Math.round(Math.abs(air.flip) / (2 * Math.PI)), deg = half * 180;
  const grab = air.grabT > 0.18 ? grabName(air.gear, air.grab) : '';
  if (!half && !flips && !grab && air.airT < 0.75) return null;
  const part = [];
  if (air.fromSwitch) part.push('Switch');
  if (flips) part.push(`${['', '', 'Double ', 'Triple '][Math.min(3, flips)]}${air.flip > 0 ? 'Front Flip' : 'Back Flip'}`);
  // frontside opens the chest down the hill first; skiers just call it left or right
  if (half) part.push(air.gear === 'board' ? (air.spin * air.facing < 0 ? 'Frontside' : 'Backside') : air.spin < 0 ? 'Left' : 'Right', String(deg));
  if (grab) part.push(grab);
  if (!half && !flips && !grab) part.push(air.airT > 1.3 ? 'Huge Air' : 'Big Air');
  const P = POINTS;
  let points = P.airSecond * air.airT * air.airT + P.half * half * (1 + 0.22 * Math.max(0, half - 1)) + P.flip * flips * (1 + 0.5 * Math.max(0, flips - 1));
  if (flips && half) points *= 1.2;
  if (grab) points += P.grab + P.grabSecond * Math.min(2, air.grabT);
  if (air.fromSwitch) points *= P.switch;
  if (quality === 'sketchy') points *= P.sketchy;
  return { name: part.join(' '), points: Math.max(10, Math.round(points / 10) * 10), half, flips, grab, quality };
}

// how good was that landing? yawErr and flipErr in radians
export function judge(assist, yawErr, flipErr, impact, grabbing, soft) {
  const L = LANDING[assist], y = Math.abs(yawErr) / D - soft * 8, f = Math.abs(flipErr) / D - soft * 8;
  if (f > L.flipSketchy) return { q: 'crash', why: flipErr > 0 ? 'over the front' : 'on your back' };
  if (y > L.sketchy) return { q: 'crash', why: 'landed sideways' };
  if (y > L.clean || f > L.flipClean || impact > L.firm + soft * 3 || grabbing) return { q: 'sketchy' };
  return { q: 'clean' };
}
