// Depth-aware hit tests. Bullets only hit targets in the same depth lane.
// Pure functions so they can be unit-tested in Node.
export const LANE_TOL = 0.08;      // max depth difference for a hit
const DEFAULT_HALF_WIDTH = 24;     // px, regular enemy and player hitbox
const DEFAULT_BODY_HEIGHT = 110;   // px, standing silhouette height

export function bulletHitsEnemy(b, e) {
  if (e.dead || e.invulnerable) return false;
  const hw = e.halfWidth ?? DEFAULT_HALF_WIDTH;
  const bh = e.bodyHeight ?? DEFAULT_BODY_HEIGHT;
  return Math.abs(b.depth - e.depth) < LANE_TOL &&
    Math.abs(b.x - e.x) < hw &&
    b.height >= 0 && b.height <= bh;
}

export function bulletHitsPlayer(b, p) {
  if (p.dead) return false;
  return Math.abs(b.depth - p.depth) < LANE_TOL &&
    Math.abs(b.x - p.x) < DEFAULT_HALF_WIDTH &&
    b.height >= p.altitude && b.height <= p.altitude + DEFAULT_BODY_HEIGHT;
}
