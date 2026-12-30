export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Zero inside the dead zone, then rescaled so motion starts smoothly at its edge.
export function applyDeadZone(v, dead) {
  const a = Math.abs(v);
  if (a <= dead) return 0;
  return Math.sign(v) * (a - dead) / (1 - dead);
}
