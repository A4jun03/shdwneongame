import assert from 'node:assert/strict';
import Enemy from '../src/enemies/Enemy.js';
import { bulletHitsEnemy, bulletHitsPlayer } from '../src/systems/collision.js';
import Player from '../src/characters/Player.js';

const zero = () => 0.5; // no accuracy jitter
const run = (e, player, secs, dt = 0.1) => {
  const shots = [];
  for (let t = 0; t < secs - 1e-9; t += dt) shots.push(...e.update(dt, player));
  return shots;
};

// Patrol stays near spawn and reverses
{
  const e = new Enemy(0, 'basic', 1000, 0.5, zero);
  const far = { x: 3000, depth: 0.5, altitude: 0 };
  run(e, far, 20);
  assert.equal(e.state, 'patrol');
  assert.ok(Math.abs(e.x - e.spawnX) <= 260 + 1e-6, `patrol bounded: ${e.x}`);
}

// Detection in the same lane leads to alert, then approach
{
  const e = new Enemy(0, 'basic', 1000, 0.5, zero);
  const player = { x: 1300, depth: 0.5, altitude: 0 };
  run(e, player, 0.1);
  assert.equal(e.state, 'alert');
  run(e, player, 0.8);
  assert.ok(['approach', 'attack'].includes(e.state), `engaged: ${e.state}`);
}

// No detection in a different depth lane
{
  const e = new Enemy(0, 'basic', 1000, 0.5, zero);
  run(e, { x: 1300, depth: 0.9, altitude: 0 }, 2);
  assert.equal(e.state, 'patrol', 'ignores player in another lane');
}

// No detection beyond sight range
{
  const e = new Enemy(0, 'basic', 1000, 0.5, zero);
  run(e, { x: 1000 + 1100, depth: 0.5, altitude: 0 }, 2); // beyond sight + patrol range
  assert.equal(e.state, 'patrol', 'ignores player beyond sight range');
}

// Attack fires at range with cooldown
{
  const e = new Enemy(0, 'basic', 1000, 0.5, zero);
  const player = { x: 1300, depth: 0.5, altitude: 0 };
  const shots = run(e, player, 2);
  assert.equal(e.state, 'attack');
  assert.ok(shots.length >= 1, 'fired at least once');
  assert.equal(shots[0].damage, 8);
  assert.equal(shots[0].dir, 1, 'fires toward player');
  // Cooldown: consecutive shots must be at least fireCooldown apart
  const fire = [];
  for (let t = 0; t < 6; t += 0.1) {
    for (const sh of e.update(0.1, player)) fire.push(t);
  }
  assert.ok(fire.length >= 2, 'keeps firing while in attack range');
  for (let i = 1; i < fire.length; i++) {
    assert.ok(fire[i] - fire[i - 1] >= 1.1 - 0.1 - 1e-9, `gap ${fire[i] - fire[i - 1]} respects cooldown`);
  }
}

// Retreat when badly hurt (basic retreatAt = 0.25)
{
  const e = new Enemy(0, 'basic', 1000, 0.5, zero);
  const player = { x: 1300, depth: 0.5, altitude: 0 };
  run(e, player, 0.1);
  e.takeDamage(45); // 15/60 left = 25%
  run(e, player, 0.1);
  assert.equal(e.state, 'retreat');
  const before = e.x;
  run(e, player, 0.5);
  assert.ok(e.x < before, 'retreats away from player');
}

// Heavy and fast do not retreat
{
  const h = new Enemy(0, 'heavy', 1000, 0.5, zero);
  const player = { x: 1300, depth: 0.5, altitude: 0 };
  run(h, player, 0.1);
  h.takeDamage(200);
  run(h, player, 0.1);
  assert.notEqual(h.state, 'retreat');
}

// Death: state, no more shots, fade timer runs down
{
  const e = new Enemy(0, 'basic', 1000, 0.5, zero);
  e.takeDamage(999);
  assert.equal(e.dead, true);
  assert.equal(e.state, 'dead');
  const shots = run(e, { x: 1300, depth: 0.5, altitude: 0 }, 0.3);
  assert.equal(shots.length, 0);
  assert.ok(e.deathTimer < 0.6, 'death fade running');
}

// Taking damage on patrol triggers alert (reacts to attacks)
{
  const e = new Enemy(0, 'basic', 1000, 0.5, zero);
  e.takeDamage(5);
  assert.equal(e.state, 'alert');
}

// Hit detection: same lane and in x range hits; other lane misses
{
  const e = new Enemy(0, 'basic', 1000, 0.5, zero);
  assert.equal(bulletHitsEnemy({ x: 1010, depth: 0.5, height: 60 }, e), true);
  assert.equal(bulletHitsEnemy({ x: 1010, depth: 0.9, height: 60 }, e), false, 'other lane misses');
  assert.equal(bulletHitsEnemy({ x: 1100, depth: 0.5, height: 60 }, e), false, 'too far in x');
  assert.equal(bulletHitsEnemy({ x: 1010, depth: 0.5, height: 400 }, e), false, 'too high');
  e.takeDamage(999);
  assert.equal(bulletHitsEnemy({ x: 1010, depth: 0.5, height: 60 }, e), false, 'dead enemy not hit');
}

// Hit detection on player: respects jump altitude
{
  const p = new Player(500, 0.5);
  assert.equal(bulletHitsPlayer({ x: 505, depth: 0.5, height: 60 }, p), true);
  p.altitude = 300;
  assert.equal(bulletHitsPlayer({ x: 505, depth: 0.5, height: 60 }, p), false, 'jumped over shot');
  p.altitude = 0; p.hp = 0;
  assert.equal(bulletHitsPlayer({ x: 505, depth: 0.5, height: 60 }, p), false, 'dead player not hit');
}

// Player health
{
  const p = new Player(0, 0.5);
  p.takeDamage(30);
  assert.equal(p.hp, 70);
  p.takeDamage(500);
  assert.equal(p.hp, 0);
  assert.equal(p.dead, true);
}

console.log('enemies.test.mjs: all assertions passed');
