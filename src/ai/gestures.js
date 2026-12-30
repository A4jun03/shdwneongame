// Hand gestures from MediaPipe hand landmarks. Pure logic, no camera and no Phaser,
// so every rule can be unit-tested with synthetic hands.
//
// Landmarks are MediaPipe's 21 points, normalised to 0..1 in the camera image.
// The preview is mirrored, so the code flips x to match what the player sees.
//   0 wrist · 4 thumb tip · 5/6/8 index MCP/PIP/tip · 9/10/12 middle · 13/14/16 ring · 17/18/20 pinky
import { applyDeadZone, clamp } from './math.js';

export const GESTURE = {
  deadZone: 0.12,        // fraction of full deflection ignored near the calibrated centre
  range: 0.22,           // hand offset (normalised) that counts as full deflection
  minScore: 0.6,         // detection confidence below this is treated as no hand
  pinchOn: 0.3,          // thumb-index distance / hand size to start a pinch
  pinchOff: 0.4,         // ...and to end it (hysteresis stops flicker)
  debounceFrames: 3,     // consecutive frames a pose must hold before it counts
  cooldownMs: 450,       // minimum gap between repeated jump or reload triggers
  lostAfterMs: 300,      // how long a hand may disappear before fire is released
  aimGain: 2.2,          // index-finger direction to aim vector scale
};

const PALM = 9;          // middle-finger knuckle, a stable palm centre
const FINGER_MARGIN = 0.02;

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const handSize = (lm) => dist(lm[0], lm[PALM]) || 1e-6;

// A finger is extended when its tip sits clearly above its middle joint (upright hand).
export function extended(lm, tip, pip) {
  return lm[tip].y < lm[pip].y - FINGER_MARGIN;
}

export function pinchRatio(lm) {
  return dist(lm[4], lm[8]) / handSize(lm);
}

export function poses(lm) {
  return {
    index: extended(lm, 8, 6),
    middle: extended(lm, 12, 10),
    ring: extended(lm, 16, 14),
    pinky: extended(lm, 20, 18),
  };
}

export function isTwoFingers(p) {
  return p.index && p.middle && !p.ring && !p.pinky;
}

export function isOpenPalm(p) {
  return p.index && p.middle && p.ring && p.pinky;
}

// Frame-to-frame state machine. Feed it the detector's hands every frame.
export class GestureProcessor {
  constructor(opts = {}) {
    this.g = { ...GESTURE, ...opts };
    this.center = { x: 0.5, y: 0.5 };
    this.smoothed = null;
    this.pinching = false;
    this.lastSeen = -Infinity;
    this.lastTrigger = { jump: -Infinity, reload: -Infinity };
    this.streak = { jump: 0, reload: 0 };
    this.armed = { jump: true, reload: true };   // a pose must be released before it re-triggers
  }

  // Sets the neutral point to the average palm position over calibration frames.
  calibrate(palms) {
    if (!palms.length) return false;
    const sum = palms.reduce((a, p) => ({ x: a.x + p.x, y: a.y + p.y }), { x: 0, y: 0 });
    this.center = { x: sum.x / palms.length, y: sum.y / palms.length };
    return true;
  }

  neutral(now) {
    const hold = this.pinching && now - this.lastSeen <= this.g.lostAfterMs;
    return { moveX: 0, moveDepth: 0, fire: hold, jump: false, reload: false, aim: null, tracking: false };
  }

  // hands: [{ landmarks, score }] from the detector. now: milliseconds.
  update(hands, now) {
    const hand = hands.find((h) => h.score >= this.g.minScore);
    if (!hand) {
      if (now - this.lastSeen > this.g.lostAfterMs) {
        this.pinching = false;
        this.smoothed = null;
      }
      return this.neutral(now);
    }

    const lm = hand.landmarks;
    this.lastSeen = now;
    const palm = { x: lm[PALM].x, y: lm[PALM].y };
    // Light smoothing removes jitter without adding much lag.
    this.smoothed = this.smoothed
      ? { x: this.smoothed.x + (palm.x - this.smoothed.x) * 0.5, y: this.smoothed.y + (palm.y - this.smoothed.y) * 0.5 }
      : palm;

    // Movement: palm offset from the centre. Mirrored x; hand up is deeper.
    const moveX = clamp(applyDeadZone((this.center.x - this.smoothed.x) / this.g.range, this.g.deadZone), -1, 1);
    const moveDepth = clamp(applyDeadZone((this.center.y - this.smoothed.y) / this.g.range, this.g.deadZone), -1, 1);

    // Pinch with hysteresis: fire while the thumb and index stay together.
    const ratio = pinchRatio(lm);
    if (!this.pinching && ratio < this.g.pinchOn) this.pinching = true;
    else if (this.pinching && ratio > this.g.pinchOff) this.pinching = false;

    const p = poses(lm);
    const jump = this._trigger('jump', isTwoFingers(p), now);
    const reload = this._trigger('reload', isOpenPalm(p), now);

    // Aim: index finger direction, mirrored. Independent of the palm, so it does not disturb movement.
    let aim = null;
    if (p.index) {
      const dx = lm[8].x - lm[5].x;
      const dy = lm[8].y - lm[5].y;
      aim = { ax: clamp(-dx * this.g.aimGain, -1, 1), ay: clamp(dy * this.g.aimGain, -1, 1) };
    }

    return { moveX, moveDepth, fire: this.pinching, jump, reload, aim, tracking: true };
  }

  // A pose must hold for a few frames, respect the cooldown, and be released before it can fire again.
  _trigger(name, pose, now) {
    if (!pose) {
      this.streak[name] = 0;
      this.armed[name] = true;
      return false;
    }
    this.streak[name] += 1;
    const ready = this.streak[name] >= this.g.debounceFrames && this.armed[name] &&
      now - this.lastTrigger[name] >= this.g.cooldownMs;
    if (ready) {
      this.lastTrigger[name] = now;
      this.armed[name] = false;
      return true;
    }
    return false;
  }
}
