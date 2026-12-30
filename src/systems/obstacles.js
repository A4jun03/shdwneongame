// Obstacle collision for the player and bullets. Pure functions, unit-testable.
// An obstacle blocks movement and shots in its depth band, up to its height.
const LANE_BAND = 0.15;          // depth band that an obstacle occupies
const PLAYER_HALF_WIDTH = 22;    // px, matches the player hitbox

// Returns the x the player can actually reach. Stops at an obstacle's edge
// when moving into it from the side it was approached from.
export function resolvePlayerX(prevX, nextX, player, obstacles = []) {
  for (const ob of obstacles) {
    if (Math.abs(player.depth - ob.depth) > LANE_BAND) continue;
    if (player.altitude >= ob.height) continue; // jumping clears it
    const left = ob.x - ob.halfWidth - PLAYER_HALF_WIDTH;
    const right = ob.x + ob.halfWidth + PLAYER_HALF_WIDTH;
    if (nextX > left && nextX < right) {
      if (prevX <= left) return left;
      if (prevX >= right) return right;
      return prevX;
    }
  }
  return nextX;
}

// True if a bullet is inside an obstacle (it is stopped by it).
export function bulletBlocked(b, obstacles = []) {
  for (const ob of obstacles) {
    if (Math.abs(b.depth - ob.depth) > LANE_BAND) continue;
    if (b.height >= ob.height) continue;
    if (Math.abs(b.x - ob.x) < ob.halfWidth) return true;
  }
  return false;
}
