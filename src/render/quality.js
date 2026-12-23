export const QUALITY = {
  high: { name: 'High', dpr: 1.75, clipN: 160, clipLevels: 8, clipBase: 0.125, trackSize: 80, trackRes: 2048, treeTex: 256, treeNear: 34, treeFar: 3000, shadow: 2048, shadowEvery: 2, msaa: 4, spray: 5200, flakes: 16000, bloom: true, shade: 2, density: 1, glint: 1, window: 2048, props: 240 },
  light: { name: 'Light', dpr: 1.25, clipN: 88, clipLevels: 8, clipBase: 0.22, trackSize: 60, trackRes: 1024, treeTex: 128, treeNear: 16, treeFar: 1500, shadow: 1024, shadowEvery: 3, msaa: 0, spray: 1600, flakes: 6500, bloom: true, shade: 2, density: 1, glint: 0.8, window: 1024, props: 150 },
};
export function guessQuality() {
  const m = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  return m ? 'light' : 'high';
}
