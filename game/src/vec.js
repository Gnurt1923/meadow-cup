// Tiny 2D vector helpers on plain {x, y} objects.

export const len = (x, y) => Math.hypot(x, y);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;

/** Unit vector from a to b, or {x: 1, y: 0} when they meet. */
export function dirTo(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  return d < 1e-6 ? { x: 1, y: 0 } : { x: dx / d, y: dy / d };
}

/** Distance from point p to the segment a-b, and how far along it (0..1) the nearest point lies. */
export function segmentDistance(p, a, b) {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const l2 = abx * abx + aby * aby;
  const t = l2 < 1e-9 ? 0 : clamp(((p.x - a.x) * abx + (p.y - a.y) * aby) / l2, 0, 1);
  return { d: Math.hypot(a.x + abx * t - p.x, a.y + aby * t - p.y), t };
}
