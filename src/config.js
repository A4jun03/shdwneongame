// Central tunables. Keep gameplay numbers here so they are easy to balance.
export const GAME = {
  width: 1280,
  height: 720,
  title: 'SHADOW SHOOTER – AI EDITION',
};

export const PHYSICS = {
  gravity: 2200,        // px/s^2 applied to jump height axis
  jumpVelocity: 820,    // px/s initial upward velocity
  walkSpeed: 220,       // px/s horizontal
  runSpeed: 380,        // px/s horizontal while running
  accel: 2600,          // px/s^2 toward target speed
  decel: 2200,          // px/s^2 when no input (smooth stop)
  depthSpeed: 150,      // px/s along depth axis (forward/backward)
  depthMin: 0,          // farthest background lane
  depthMax: 1,          // nearest foreground lane (normalized)
  groundY: 560,         // screen y of the ground line at depth 0
  depthGroundSpread: 120, // extra screen y across depth range (deeper = higher on screen)
};
