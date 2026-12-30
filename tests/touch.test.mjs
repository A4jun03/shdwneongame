import assert from 'node:assert/strict';
import { TouchMapper, LAYOUT, stickVector, inCircle, inRect } from '../src/controls/TouchMapper.js';

// Hit tests
assert.equal(inCircle(150, 560, LAYOUT.stick), true);
assert.equal(inCircle(300, 560, LAYOUT.stick), false);
assert.equal(inRect(600, 100, LAYOUT.aimZone), true);
assert.equal(inRect(100, 100, LAYOUT.aimZone), false);

// Stick: dead zone, rescaling, clamping
assert.equal(stickVector(5, 0, 90).mag, 0, 'inside dead zone');
const half = stickVector(45, 0, 90);
assert.ok(half.mag > 0.3 && half.mag < 0.6, `half push ${half.mag}`);
assert.equal(stickVector(500, 0, 90).mag, 1, 'clamped to 1');
assert.ok(Math.abs(stickVector(0, -90, 90).y + 1) < 1e-9, 'full up');

// Moving the stick left sets stickX negative; stick up sets moveDepth positive (deeper)
{
  const m = new TouchMapper();
  m.down(1, 150, 560);
  m.move(1, 60, 560);
  const r = m.read();
  assert.ok(r.stickX < -0.5, 'left is negative');
  assert.equal(r.moveDepth, 0);
  m.move(1, 150, 470);
  assert.ok(m.read().moveDepth > 0.5, 'up pushes deeper');
  m.up(1);
  assert.deepEqual([m.read().stickX, m.read().moveDepth], [0, 0], 'released stick returns to centre');
}

// Two thumbs at once: stick (left) and fire (right) together
{
  const m = new TouchMapper();
  m.down(1, 150, 560);
  m.move(1, 70, 560);
  m.down(2, 1130, 560);
  const r = m.read();
  assert.ok(r.stickX < -0.5, 'still moving');
  assert.equal(r.fire, true, 'and firing at the same time');
  m.up(2);
  assert.equal(m.read().fire, false, 'fire stops when its thumb lifts');
  assert.ok(m.read().stickX < -0.5, 'movement unaffected by fire release');
}

// Hold button: fire only while held, even with two fire thumbs
{
  const m = new TouchMapper();
  m.down(3, 1130, 560);
  m.down(4, 1130, 560);
  m.up(3);
  assert.equal(m.read().fire, true, 'one fire thumb still down');
  m.up(4);
  assert.equal(m.read().fire, false);
}

// Tap buttons give one-shot intents
{
  const m = new TouchMapper();
  m.down(5, 1000, 630);
  assert.equal(m.read().jump, true, 'jump on tap');
  assert.equal(m.read().jump, false, 'jump not repeated');
  m.up(5);
  m.down(6, 1130, 420);
  assert.equal(m.read().reload, true);
  m.down(7, 1000, 490);
  assert.equal(m.read().switchWeapon, true);
}

// Aim zone: tracks the finger, falls back to the mouse when lifted
{
  const m = new TouchMapper();
  m.down(8, 800, 200);
  assert.deepEqual(m.read().aim, { x: 800, y: 200 });
  m.move(8, 900, 250);
  assert.deepEqual(m.read().aim, { x: 900, y: 250 });
  m.up(8);
  assert.equal(m.read().aim, null);
}

// Moves from unknown pointers are ignored; a button press is not an aim
{
  const m = new TouchMapper();
  m.move(99, 150, 560);
  assert.equal(m.read().stickX, 0);
  m.down(10, 1130, 560);
  m.move(10, 600, 200);
  assert.equal(m.read().aim, null, 'fire thumb does not aim');
}

// Pressed state for drawing
{
  const m = new TouchMapper();
  m.down(11, 1130, 560);
  assert.equal(m.isPressed('fire'), true);
  m.up(11);
  assert.equal(m.isPressed('fire'), false);
}

console.log('touch.test.mjs: all assertions passed');
