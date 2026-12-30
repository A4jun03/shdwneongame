import { PHYSICS } from '../config.js';

// Player state for 2.5D movement.
//   x          : horizontal world position (px)
//   depth      : 0 (far background) .. 1 (near foreground)
//   altitude   : jump height above ground (px, >= 0)
// Depth and altitude are independent axes, as required by the spec.
export default class Player {
  constructor(x, depth = 0.5) {
    this.x = x;
    this.vx = 0;
    this.depth = depth;
    this.altitude = 0;
    this.vAlt = 0;
    this.grounded = true;
    this.facing = 1; // 1 = right, -1 = left
    this.state = 'idle';
    this.maxHp = 100;
    this.hp = 100;
  }

  get dead() { return this.hp <= 0; }

  takeDamage(amount) {
    if (this.dead) return;
    this.hp = Math.max(0, this.hp - amount);
  }

  update(intent, dt, bounds) {
    const P = PHYSICS;
    const target = intent.moveX * (intent.run ? P.runSpeed : P.walkSpeed);

    // Acceleration / deceleration toward target velocity (momentum + smooth stop).
    if (target !== 0) {
      const rate = P.accel * dt;
      this.vx = moveToward(this.vx, target, rate);
      this.facing = intent.moveX > 0 ? 1 : -1;
    } else {
      this.vx = moveToward(this.vx, 0, P.decel * dt);
    }
    this.x = Math.min(bounds.maxX, Math.max(bounds.minX, this.x + this.vx * dt));

    // Depth movement (forward = deeper / further away, back = toward camera).
    this.depth = Math.min(P.depthMax, Math.max(P.depthMin,
      this.depth + intent.moveDepth * (P.depthSpeed / 600) * dt));

    // Jump physics on the altitude axis.
    if (intent.jump && this.grounded) {
      this.vAlt = P.jumpVelocity;
      this.grounded = false;
    }
    if (!this.grounded) {
      this.vAlt -= P.gravity * dt;
      this.altitude += this.vAlt * dt;
      if (this.altitude <= 0) {
        this.altitude = 0;
        this.vAlt = 0;
        this.grounded = true;
      }
    }

    this._updateState(intent);
  }

  _updateState(intent) {
    if (!this.grounded) this.state = this.vAlt > 0 ? 'jump' : 'fall';
    else if (Math.abs(this.vx) > 260) this.state = 'run';
    else if (Math.abs(this.vx) > 15) this.state = 'walk';
    else this.state = 'idle';
  }
}

// Local helper to avoid pulling in a utility dependency.
function moveToward(current, target, maxDelta) {
  if (Math.abs(target - current) <= maxDelta) return target;
  return current + Math.sign(target - current) * maxDelta;
}
