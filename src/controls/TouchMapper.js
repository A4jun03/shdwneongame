// Touch layout and multi-touch state. Pure logic, no Phaser, so it can be unit-tested.
// Coordinates are game-space pixels (the 1280x720 logical canvas).
//
// Left thumb: virtual stick (move left/right, push up to go deeper, down to come forward).
// Right side: hold FIRE, tap JUMP / RELOAD / SWAP, drag in the aim zone to aim.
// Every pointer is tracked by id, so two thumbs can move and shoot at once.
export const LAYOUT = {
  stick: { x: 150, y: 560, r: 90 },
  buttons: [
    { name: 'fire', x: 1130, y: 560, r: 70, kind: 'hold' },
    { name: 'jump', x: 1000, y: 630, r: 50, kind: 'tap' },
    { name: 'reload', x: 1130, y: 420, r: 46, kind: 'tap' },
    { name: 'switchWeapon', x: 1000, y: 490, r: 46, kind: 'tap' },
  ],
  aimZone: { x: 520, y: 40, w: 740, h: 420 },
};

const STICK_DEAD = 0.15;   // fraction of the stick radius ignored as dead zone
const RUN_AT = 0.9;        // push past this and the character runs

export function inCircle(x, y, c) {
  return Math.hypot(x - c.x, y - c.y) <= c.r;
}

export function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

// Converts a knob offset into a vector with magnitude 0..1, with a dead zone
// and rescaling so that just past the dead zone starts at 0, not a jump.
export function stickVector(dx, dy, radius) {
  const len = Math.hypot(dx, dy);
  const frac = len / radius;
  if (frac <= STICK_DEAD) return { x: 0, y: 0, mag: 0 };
  const mag = Math.min(1, (frac - STICK_DEAD) / (1 - STICK_DEAD));
  const k = mag / len;
  return { x: dx * k, y: dy * k, mag };
}

export class TouchMapper {
  constructor(layout = LAYOUT) {
    this.layout = layout;
    this.active = new Map();   // pointer id -> { kind, name? }
    this.stick = { x: 0, y: 0, mag: 0 };
    this.knob = { x: layout.stick.x, y: layout.stick.y };
    this.aim = null;
    this.oneShot = { jump: false, reload: false, switchWeapon: false };
  }

  down(id, x, y) {
    if (inCircle(x, y, this.layout.stick)) {
      this.active.set(id, { kind: 'stick' });
      this._setStick(x, y);
      return;
    }
    for (const b of this.layout.buttons) {
      if (!inCircle(x, y, b)) continue;
      this.active.set(id, { kind: 'button', name: b.name, hold: b.kind === 'hold' });
      if (b.kind === 'tap') this.oneShot[b.name] = true;
      return;
    }
    if (inRect(x, y, this.layout.aimZone)) {
      this.active.set(id, { kind: 'aim' });
      this.aim = { x, y };
    }
  }

  move(id, x, y) {
    const p = this.active.get(id);
    if (!p) return;
    if (p.kind === 'stick') this._setStick(x, y);
    if (p.kind === 'aim') this.aim = { x, y };
  }

  up(id) {
    const p = this.active.get(id);
    if (!p) return;
    this.active.delete(id);
    if (p.kind === 'stick') {
      this.stick = { x: 0, y: 0, mag: 0 };
      this.knob = { x: this.layout.stick.x, y: this.layout.stick.y };
    }
    if (p.kind === 'aim' && ![...this.active.values()].some((q) => q.kind === 'aim')) {
      this.aim = null; // no finger in the aim zone: fall back to the mouse
    }
  }

  isPressed(name) {
    for (const p of this.active.values()) if (p.kind === 'button' && p.name === name) return true;
    return false;
  }

  _setStick(x, y) {
    const c = this.layout.stick;
    const dx = x - c.x;
    const dy = y - c.y;
    this.stick = stickVector(dx, dy, c.r);
    const len = Math.hypot(dx, dy);
    const scale = len > c.r ? c.r / len : 1;
    this.knob = { x: c.x + dx * scale, y: c.y + dy * scale };
  }

  // Intent for this frame. One-shot taps are returned once, then cleared.
  read() {
    const hold = [...this.active.values()].some((p) => p.kind === 'button' && p.hold);
    const out = {
      stickX: this.stick.x,
      moveDepth: -this.stick.y || 0,   // stick up (negative y on screen) = deeper; || 0 avoids -0
      stickRun: this.stick.mag >= RUN_AT,
      fire: hold,
      aim: this.aim ? { ...this.aim } : null,
      jump: this.oneShot.jump,
      reload: this.oneShot.reload,
      switchWeapon: this.oneShot.switchWeapon,
    };
    this.oneShot = { jump: false, reload: false, switchWeapon: false };
    return out;
  }
}
