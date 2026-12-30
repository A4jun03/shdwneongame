import assert from 'node:assert/strict';
import { GestureProcessor, GESTURE } from '../src/ai/gestures.js';

// Builds a synthetic upright hand. Palm centre (landmark 9) at (cx, cy).
// Fingers: extended = tip well above the joint; folded = tip below it.
function hand({ cx = 0.5, cy = 0.5, index = true, middle = true, ring = true, pinky = true,
  pinch = 0.6, aim = null, score = 0.95 } = {}) {
  const lm = Array.from({ length: 21 }, () => ({ x: cx, y: cy, z: 0 }));
  lm[0] = { x: cx, y: cy + 0.1, z: 0 };          // wrist, so hand size = 0.1
  const fingers = [
    { mcp: 5, pip: 6, tip: 8, up: index },
    { mcp: 9, pip: 10, tip: 12, up: middle },
    { mcp: 13, pip: 14, tip: 16, up: ring },
    { mcp: 17, pip: 18, tip: 20, up: pinky },
  ];
  fingers.forEach((f, i) => {
    const x = cx + (i - 1.5) * 0.03;
    lm[f.mcp] = { x, y: cy, z: 0 };
    lm[f.pip] = { x, y: cy - 0.04, z: 0 };
    lm[f.tip] = f.up ? { x, y: cy - 0.1, z: 0 } : { x, y: cy + 0.01, z: 0 };
  });
  lm[9] = { x: cx, y: cy, z: 0 };
  if (aim && index) {
    lm[8] = { x: lm[5].x + aim.dx, y: lm[5].y + aim.dy, z: 0 };
  }
  // Thumb tip sits pinch * hand size away from the index tip, so pinching never folds the index finger.
  lm[4] = { x: lm[8].x - pinch * 0.1, y: lm[8].y, z: 0 };
  return { landmarks: lm, score };
}

const frames = (g, h, n, startMs = 0, step = 33) => {
  let out = null;
  for (let i = 0; i < n; i++) out = g.update([h], startMs + i * step);
  return out;
};

// Neutral hand at centre: no movement
{
  const g = new GestureProcessor();
  const r = frames(g, hand(), 5);
  assert.equal(r.moveX, 0); assert.equal(r.moveDepth, 0);
  assert.equal(r.tracking, true);
}

// Mirrored horizontal: hand moved to the user's right (raw x smaller) moves right
{
  const g = new GestureProcessor();
  const r = frames(g, hand({ cx: 0.35 }), 8);
  assert.ok(r.moveX > 0.5, `moves right: ${r.moveX}`);
  const l = new GestureProcessor();
  assert.ok(frames(l, hand({ cx: 0.65 }), 8).moveX < -0.5, 'moves left');
}

// Hand up = deeper (forward), hand down = closer
{
  const g = new GestureProcessor();
  assert.ok(frames(g, hand({ cy: 0.3 }), 8).moveDepth > 0.5, 'up is deeper');
  const h = new GestureProcessor();
  assert.ok(frames(h, hand({ cy: 0.7 }), 8).moveDepth < -0.5, 'down is closer');
}

// Dead zone: a tiny drift does nothing
{
  const g = new GestureProcessor();
  const r = frames(g, hand({ cx: 0.49 }), 8);
  assert.equal(r.moveX, 0, 'inside dead zone');
}

// Calibration sets the neutral point
{
  const g = new GestureProcessor();
  assert.equal(g.calibrate([{ x: 0.3, y: 0.4 }, { x: 0.32, y: 0.42 }]), true);
  const r = frames(g, hand({ cx: 0.31, cy: 0.41 }), 8);
  assert.equal(r.moveX, 0, 'calibrated centre is neutral');
  assert.equal(r.moveDepth, 0);
  assert.equal(g.calibrate([]), false);
}

// Pinch: starts below pinchOn, holds through the hysteresis band, ends above pinchOff
{
  const g = new GestureProcessor();
  assert.equal(frames(g, hand({ pinch: 0.2 }), 1).fire, true, 'pinch starts');
  assert.equal(frames(g, hand({ pinch: 0.35 }), 1, 40).fire, true, 'holds inside band');
  assert.equal(frames(g, hand({ pinch: 0.6 }), 1, 80).fire, false, 'releases past pinchOff');
}

// Jump: two fingers, debounced, fires once, cooldown respected, re-armed by releasing the pose
{
  const g = new GestureProcessor();
  const two = hand({ index: true, middle: true, ring: false, pinky: false });
  const open = hand({ index: false, middle: false, ring: false, pinky: false });
  let fired = 0;
  for (let i = 0; i < 6; i++) if (g.update([two], i * 33).jump) fired++;
  assert.equal(fired, 1, 'debounced to one jump');
  for (let i = 6; i < 20; i++) if (g.update([two], i * 33).jump) fired++;
  assert.equal(fired, 1, 'no repeat while held');
  g.update([open], 700);
  let second = false;
  for (let i = 0; i < 6; i++) if (g.update([two], 1000 + i * 33).jump) second = true;
  assert.equal(second, true, 'fires again after release, past cooldown');
}

// Two-finger jump requires the other two fingers folded (open palm is not a jump)
{
  const g = new GestureProcessor();
  let jumped = false;
  for (let i = 0; i < 6; i++) if (g.update([hand()], i * 33).jump) jumped = true;
  assert.equal(jumped, false, 'open palm does not jump');
}

// Reload: open palm, debounced
{
  const g = new GestureProcessor();
  let reloaded = false;
  for (let i = 0; i < 6; i++) if (g.update([hand()], i * 33).reload) reloaded = true;
  assert.equal(reloaded, true, 'open palm reloads');
  const f = new GestureProcessor();
  let folded = false;
  for (let i = 0; i < 6; i++) if (f.update([hand({ index: false, middle: false, ring: false, pinky: false })], i * 33).reload) folded = true;
  assert.equal(folded, false, 'fist does not reload');
}

// Confidence: low-score detections are ignored
{
  const g = new GestureProcessor();
  const r = g.update([hand({ score: GESTURE.minScore - 0.1 })], 0);
  assert.equal(r.tracking, false);
}

// Hand loss: pinch survives a brief dropout, releases after lostAfterMs
{
  const g = new GestureProcessor();
  g.update([hand({ pinch: 0.2 })], 0);
  assert.equal(g.update([], 150).fire, true, 'brief dropout keeps fire');
  assert.equal(g.update([], 600).fire, false, 'long dropout releases fire');
  assert.equal(g.update([], 650).tracking, false);
}

// Aim: index finger direction, mirrored; the palm still moves at the same time
{
  const g = new GestureProcessor();
  const r = frames(g, hand({ cx: 0.4, aim: { dx: -0.05, dy: -0.1 } }), 8);
  assert.ok(r.aim, 'aim present when pointing');
  assert.ok(r.aim.ax > 0, 'pointing left in raw image aims right (mirror)');
  assert.ok(r.aim.ay < 0, 'pointing up aims up');
  assert.ok(r.moveX > 0, 'movement continues during aim');
}

// Folded index: no aim
{
  const g = new GestureProcessor();
  const r = frames(g, hand({ index: false }), 3);
  assert.equal(r.aim, null);
}

console.log('gestures.test.mjs: all assertions passed');
