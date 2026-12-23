// Every number here is a tuned estimate. PLACEHOLDER – VERIFY
const D = Math.PI / 180;
export const GEAR = {
  ski: {
    id: 'ski', label: 'Ski',
    mass: 82, sidecut: 17, pivotR: 5.6, latG: 1.55,
    leanFreq: 6.6, leanMax: 30, edgeFreq: 15, angulation: 30 * D, holdMargin: 11 * D,
    slipGain: 7.0, yawTau: 0.075, skidMax: 0.42, brakeG: 0.78, brakeAngle: 74 * D,
    holdGroom: 1.18, holdIce: 0.5, capGroom: 1.75, capIce: 0.66, capPowder: 1.02,
    catchV: 5.6, cda: 0.56, cdaTuck: 0.27, mu: 0.043, floatV: 6.4, drag: 1, powderYaw: 1.5,
    stand: 0.93, tuck: 0.66, crouch: 0.6, push: 1.9, wander: 0,
  },
  board: {
    id: 'board', label: 'Snowboard',
    mass: 80, sidecut: 8.6, pivotR: 6.4, latG: 1.32,
    leanFreq: 5.0, leanMax: 23, edgeFreq: 9.5, angulation: 21 * D, holdMargin: 9 * D,
    slipGain: 4.6, yawTau: 0.13, skidMax: 0.55, brakeG: 0.68, brakeAngle: 82 * D,
    holdGroom: 1.1, holdIce: 0.42, capGroom: 1.55, capIce: 0.56, capPowder: 1.12,
    catchV: 3.1, cda: 0.6, cdaTuck: 0.4, mu: 0.046, floatV: 4.7, drag: 0.86, powderYaw: 1.18,
    stand: 0.9, tuck: 0.7, crouch: 0.58, push: 1.2, wander: 0.5,
  },
};
export const ASSIST = {
  light: { catch: 1.45, lean: 1, iceRead: 0.55, washout: 0.35, lat: 1, guard: 0.92 },
  off: { catch: 0.85, lean: 0.78, iceRead: 0, washout: 0.9, lat: 1.12, guard: 0 },
};
