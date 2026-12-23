// Weather for a day on the mountain. Pure numbers, no graphics, so it can be tested.
// kind: 'storm' (heavy snow, the cloud opens now and then), 'clear' (sun), 'night' (floodlit trails, still snowing).
// Every storm is different: the cloud opens at another moment, usually for a while, sometimes only for seconds.
import { clamp, lerp, smooth, vnoise } from './noise.js';
export class Weather {
  constructor(rnd = Math.random) { this.rnd = rnd; this.t = 0; this.open = 0; this.storm = 0; this.night = 0; this.snow = 0; this.fog = 0; this.gust = 0; this.next = Infinity; this.left = 0; this.force = null; }
  start(kind = 'clear') {
    this.kind = kind; this.storm = kind === 'clear' ? 0 : 1; this.night = kind === 'night' ? 1 : 0; this.open = this.want = this.left = 0; this.opened = 0; this.snow = this.fog = 0;
    this.next = kind === 'storm' ? 15 + this.rnd() * 95 : Infinity; if (this.storm) this.update(1e-3); return this; // seconds until the next opening
  }
  update(dt) {
    this.t += dt; if (!this.storm) return this; const r = this.rnd;
    if (this.left > 0) { this.left = Math.max(0, this.left - dt); if (!this.left) this.next = 45 + r() * 130; }
    else if ((this.next -= dt) <= 0) { this.left = r() < 0.28 ? 5 + r() * 4 : 18 + r() * 30; this.opened++; }
    this.want = this.left > 0 ? 1 : 0; if (this.force !== null) this.want = this.open = this.force;
    this.open += clamp(this.want - this.open, -dt / 6, dt / 4.2); // cloud tears open quicker than it closes
    this.gust = 0.5 + 0.5 * vnoise(this.t / 7, 3.1, 5) + 0.25 * vnoise(this.t / 2.3, 8.7, 6); const o = smooth(0, 1, this.open);
    this.fog = lerp(this.night ? 1 / 260 : 1 / 185, 1 / 1100, o) * (0.75 + 0.5 * clamp(this.gust)); this.snow = lerp(0.82 + 0.18 * clamp(this.gust), 0.24, o); return this;
  }
}
