// Weather for a run. Pure numbers, no graphics, so it can be tested.
// run.weather: { storm: 0..1, open: 'long' | 'glimpse', night: 0 | 1 }. A run without it rides in clear sun.
// The cloud opens at a different moment every ride. Usually it stays open a while, sometimes only seconds.
import { clamp, lerp, smooth, vnoise } from './noise.js';
export class Weather {
  constructor(rnd = Math.random) { this.rnd = rnd; this.t = 0; this.open = 0; this.storm = 0; this.night = 0; this.snow = 0; this.fog = 0; this.gust = 0; this.plan = []; this.force = null; }
  menu(run) { const w = run.weather; this.plan = []; this.menuView = true; this.storm = w ? 0.4 : 0; this.night = w?.night || 0; this.open = this.want = w && !w.night ? 1 : 0; this.snow = 0; this.fog = w ? (w.night ? 1 / 9000 : 1 / 16000) : 0; }
  start(run) {
    const w = run.weather, r = this.rnd; this.menuView = false; this.storm = w?.storm || 0; this.night = w?.night || 0; this.open = this.want = 0; this.left = 0; this.plan = []; this.opened = 0; if (!w) { this.snow = this.fog = 0; return; }
    // [how far down the run, seconds it stays open]
    if (w.open === 'long') { const brief = r() < 0.28; this.plan.push([0.05 + r() * (brief ? 0.35 : 0.5), brief ? 5 + r() * 4 : 18 + r() * 26]); if (brief || r() < 0.45) this.plan.push([Math.min(0.9, this.plan[0][0] + 0.26 + r() * 0.2), brief ? 12 + r() * 16 : 4 + r() * 8]); }
    if (w.open === 'glimpse') this.plan.push([0.08 + r() * 0.62, r() < 0.35 ? 4 + r() * 3 : 8 + r() * 11]);
    this.update(1e-3, 0);
  }
  update(dt, along) {
    this.t += dt; if (this.menuView || !this.storm) return this;
    if (this.plan.length && along >= this.plan[0][0]) { this.left = this.plan.shift()[1]; this.opened++; }
    this.left = Math.max(0, this.left - dt); this.want = this.left > 0 ? 1 : 0; if (this.force !== null) this.want = this.open = this.force;
    this.open += clamp(this.want - this.open, -dt / 6, dt / 4.2); // cloud tears open quicker than it closes
    this.gust = 0.5 + 0.5 * vnoise(this.t / 7, 3.1, 5) + 0.25 * vnoise(this.t / 2.3, 8.7, 6); const o = smooth(0, 1, this.open);
    this.fog = this.storm * lerp(this.night ? 1 / 260 : 1 / 185, 1 / 1100, o) * (0.75 + 0.5 * clamp(this.gust)); this.snow = this.storm * lerp(0.82 + 0.18 * clamp(this.gust), 0.24, o); return this;
  }
}
