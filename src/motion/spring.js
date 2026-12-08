// Damped springs: values that overshoot a little and settle, so objects read as having mass.
// k = stiffness, c = damping. Lower c → more overshoot. step() sub-steps so long frames stay stable.
export function spring(x = 0, { k = 120, c = 14 } = {}) {
  return {
    x, v: 0, k, c,
    step(target, dt) {
      let n = Math.max(1, Math.ceil(dt / (1 / 120))); const h = dt / n;
      while (n--) { const a = this.k * (target - this.x) - this.c * this.v; this.v += a * h; this.x += this.v * h; }
      return this.x;
    },
    kick(dv) { this.v += dv; },
    set(v) { this.x = v; this.v = 0; },
    resting(target, eps = .002) { return Math.abs(this.v) < eps * 10 && Math.abs(target - this.x) < eps; },
  };
}

// Closed-form landing curve for scrubbed (non-simulated) motion: 0 → 1 with one soft overshoot (~17%).
export const land = u => u <= 0 ? 0 : u >= 1 ? 1 : 1 - Math.exp(-5 * u) * Math.cos(9 * u);
// Back-out easing: arrives fast and overshoots slightly before settling at 1.
export const backOut = (x, s = 1.25) => { const c3 = s + 1; return 1 + c3 * (x - 1) ** 3 + s * (x - 1) ** 2; };
