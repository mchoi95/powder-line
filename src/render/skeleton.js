// Shared by the offline sculptor and the live animator. Metres, y up, facing -z, right is +x.
export const J = {
  pelvis: [0, 0.97, 0.01], spine: [0, 1.13, 0.015], chest: [0, 1.3, 0.02], neck: [0, 1.49, 0.01], head: [0, 1.57, -0.005], top: [0, 1.8, -0.01],
  shoR: [0.185, 1.435, 0.02], elbR: [0.4, 1.235, 0.05], wriR: [0.585, 1.05, 0.0], hanR: [0.66, 0.975, -0.02],
  hipR: [0.1, 0.93, 0.01], kneR: [0.125, 0.52, -0.015], ankR: [0.135, 0.13, 0.03], toeR: [0.135, 0.05, -0.16],
};
for (const k of Object.keys(J)) if (k.endsWith('R')) J[k.slice(0, -1) + 'L'] = [-J[k][0], J[k][1], J[k][2]];
// name, from, to, hint axis (roughly "forward" for that bone)
export const BONES = [
  ['pelvis', 'pelvis', 'spine'], ['spine', 'spine', 'chest'], ['chest', 'chest', 'neck'], ['neck', 'neck', 'head'], ['head', 'head', 'top'],
  ['uarmR', 'shoR', 'elbR'], ['farmR', 'elbR', 'wriR'], ['handR', 'wriR', 'hanR'], ['uarmL', 'shoL', 'elbL'], ['farmL', 'elbL', 'wriL'], ['handL', 'wriL', 'hanL'],
  ['thighR', 'hipR', 'kneR'], ['shinR', 'kneR', 'ankR'], ['footR', 'ankR', 'toeR'], ['thighL', 'hipL', 'kneL'], ['shinL', 'kneL', 'ankL'], ['footL', 'ankL', 'toeL'],
];
export const BI = Object.fromEntries(BONES.map((b, i) => [b[0], i]));
