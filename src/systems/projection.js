import { PHYSICS, GAME } from '../config.js';

// Converts world state (x, depth, altitude) into screen coordinates.
// depth 1 = nearest lane (bottom of screen, largest scale)
// depth 0 = farthest lane (higher on screen, smallest scale)
export function project(x, depth, altitude, cameraX) {
  const P = PHYSICS;
  const screenX = GAME.width / 2 + (x - cameraX);
  const groundScreenY = P.groundY - (1 - depth) * P.depthGroundSpread;
  const screenY = groundScreenY - altitude;
  const scale = 0.7 + 0.3 * depth;
  return { x: screenX, y: screenY, groundY: groundScreenY, scale };
}
