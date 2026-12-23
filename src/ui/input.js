export class Input {
  constructor(root) {
    this.k = new Set(); this.on = {}; this.t = { steer: 0, brake: 0, tuck: 0, jump: false, trick: false, used: false };
    addEventListener('keydown', (e) => { if (e.target.closest?.('input,select')) return; const c = e.code; if (/^(Arrow|Space)/.test(c) && this.active) e.preventDefault(); if (e.repeat) return; this.k.add(c); this.on[c]?.(e); this.touch = false; });
    addEventListener('keyup', (e) => this.k.delete(e.code)); addEventListener('blur', () => this.k.clear());
    this.root = root; this.bindTouch();
  }
  bindTouch() {
    const pad = this.root.querySelector('.steer'), knob = pad.querySelector('i'); let id = null, x0 = 0;
    pad.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; x0 = e.clientX; pad.setPointerCapture(id); this.touch = true; pad.classList.add('on'); knob.style.setProperty('--x', 0); pad.style.setProperty('--cx', `${e.clientX - pad.getBoundingClientRect().left}px`); pad.style.setProperty('--cy', `${e.clientY - pad.getBoundingClientRect().top}px`); });
    pad.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const v = Math.max(-1, Math.min(1, (e.clientX - x0) / 62)); this.t.steer = Math.sign(v) * Math.abs(v) ** 1.25; knob.style.setProperty('--x', v); });
    const end = (e) => { if (e.pointerId !== id) return; id = null; this.t.steer = 0; pad.classList.remove('on'); }; pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
    for (const [c, k, v] of [['.b-brake', 'brake', 1], ['.b-tuck', 'tuck', 1], ['.b-jump', 'jump', true], ['.b-trick', 'trick', true]]) { const b = this.root.querySelector(c), z = typeof v === 'boolean' ? false : 0; b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); this.t[k] = v; b.classList.add('on'); this.touch = true; }); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => { this.t[k] = z; b.classList.remove('on'); }); }
  }
  read() {
    const h = (...c) => c.some((x) => this.k.has(x)); let steer = (h('ArrowRight', 'KeyD') ? 1 : 0) - (h('ArrowLeft', 'KeyA') ? 1 : 0), brake = h('ArrowDown', 'KeyS') ? 1 : 0, tuck = h('ArrowUp', 'KeyW') ? 1 : 0, jump = h('Space'), trick = h('KeyX', 'KeyF'), analog = false, aft = (h('KeyQ') ? 1 : 0) - (h('KeyE') ? 1 : 0);
    const g = navigator.getGamepads?.().find((p) => p?.connected && p.axes.length > 1); if (g) { const x = g.axes[0]; if (Math.abs(x) > 0.12) { steer = Math.sign(x) * ((Math.abs(x) - 0.12) / 0.88) ** 1.3; analog = true; } brake = Math.max(brake, g.buttons[6]?.value || 0, g.buttons[1]?.value || 0); tuck = Math.max(tuck, g.buttons[7]?.value || 0); jump = jump || g.buttons[0]?.pressed; trick = trick || g.buttons[2]?.pressed || g.buttons[5]?.pressed; if (Math.abs(g.axes[1]) > 0.3) aft = g.axes[1]; }
    if (this.touch) { steer = this.t.steer; brake = this.t.brake; tuck = this.t.tuck; jump = this.t.jump; trick = this.t.trick; analog = true; }
    return { steer, brake, tuck, jump: !!jump, trick: !!trick, aft, analog };
  }
}
