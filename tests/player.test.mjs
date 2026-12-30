import assert from 'node:assert/strict';
import Player from '../src/characters/Player.js';

const bounds = { minX: 40, maxX: 3960 };
const idle = { moveX: 0, moveDepth: 0, run: false, jump: false };
const step = (p, intent, secs) => { const n = Math.round(secs * 60); for (let i = 0; i < n; i++) p.update(intent, 1 / 60, bounds); };

// 1. Walking right accelerates toward walkSpeed and does not exceed it.
let p = new Player(400);
step(p, { ...idle, moveX: 1 }, 1);
assert.ok(p.vx > 200 && p.vx <= 220 + 1e-6, `walk speed ${p.vx}`);
assert.equal(p.facing, 1);

// 2. Running is faster than walking.
let r = new Player(400);
step(r, { ...idle, moveX: 1, run: true }, 1);
assert.ok(r.vx > p.vx, 'run faster than walk');

// 3. Smooth stop: velocity decays to zero, does not snap instantly.
step(p, idle, 0.05);
assert.ok(p.vx > 0 && p.vx < 220, 'decelerating, not snapped');
step(p, idle, 2);
assert.equal(p.vx, 0, 'fully stopped');

// 4. Depth moves forward/back and clamps to [0,1].
let d = new Player(400, 0.5);
step(d, { ...idle, moveDepth: 1 }, 10);
assert.equal(d.depth, 1, 'clamped at near lane');
step(d, { ...idle, moveDepth: -1 }, 10);
assert.equal(d.depth, 0, 'clamped at far lane');

// 5. Jump: leaves ground, peaks, lands, does not change depth.
let j = new Player(400, 0.5);
j.update({ ...idle, jump: true }, 1 / 60, bounds);
assert.equal(j.grounded, false, 'airborne after jump');
let peak = 0; let airborneFrames = 0;
for (let i = 0; i < 600 && !j.grounded || i === 0; i++) {
  j.update(idle, 1 / 60, bounds);
  peak = Math.max(peak, j.altitude);
  airborneFrames++;
  if (j.grounded && airborneFrames > 1) break;
}
assert.ok(peak > 20 && peak < 200, `jump peak ${peak.toFixed(1)}px sane`);
assert.equal(j.altitude, 0, 'landed on ground');
assert.equal(j.depth, 0.5, 'depth unchanged by jump');

// 6. Jump is not repeatable in air (no double jump).
let k = new Player(400, 0.5);
k.update({ ...idle, jump: true }, 1 / 60, bounds);
const vBefore = k.vAlt;
k.update({ ...idle, jump: true }, 1 / 60, bounds);
assert.ok(k.vAlt < vBefore, 'no mid-air re-jump');

// 7. Clamping to world bounds.
let c = new Player(bounds.maxX - 5);
step(c, { ...idle, moveX: 1, run: true }, 3);
assert.equal(c.x, bounds.maxX, 'clamped to right bound');

console.log('player.test.mjs: 7/7 passed');
