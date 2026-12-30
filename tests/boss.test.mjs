import assert from 'node:assert/strict';
import Boss, { BOSS } from '../src/enemies/Boss.js';
import { bulletHitsEnemy } from '../src/systems/collision.js';
import Enemy from '../src/enemies/Enemy.js';

const zero = () => 0.5;
const player = (x = 1000, depth = 0.5) => ({ x, depth, altitude: 0 });
const step = (b, p, secs, dt = 0.02) => {
  const shots = [];
  for (let t = 0; t < secs - 1e-9; t += dt) shots.push(...b.update(dt, p));
  return shots;
};

// Intro: no fire, becomes active after the intro timer
{
  const b = new Boss(0, 1600, 0.5, zero);
  assert.equal(b.state, 'intro');
  assert.equal(step(b, player(), 2).length, 0, 'no fire during intro');
  step(b, player(), 1);
  assert.equal(b.state, 'fight');
}

// Invulnerable during intro: damage ignored
{
  const b = new Boss(0, 1600, 0.5, zero);
  assert.equal(b.takeDamage(100), false);
  assert.equal(b.hp, BOSS.maxHp);
}

// Phase 2 at ~66%, then transition: invulnerable and silent while transitioning
{
  const b = new Boss(0, 1600, 0.5, zero);
  step(b, player(), 3);
  b.takeDamage(BOSS.maxHp * 0.34 + 1); // drops below 66%
  assert.equal(b.phase, 2);
  assert.equal(b.state, 'transition');
  assert.equal(b.invulnerable, true);
  assert.equal(step(b, player(), 1).length, 0, 'silent during transition');
  step(b, player(), 1);
  assert.equal(b.state, 'fight');
}

// Phase 3 below 33%
{
  const b = new Boss(0, 1600, 0.5, zero);
  step(b, player(), 3);
  b.takeDamage(BOSS.maxHp * 0.7);
  step(b, player(), 2);
  b.takeDamage(BOSS.maxHp * 0.2);
  assert.equal(b.phase, 3);
}

// Phase 1 volley is a 3-shot fan aimed at the player
{
  const b = new Boss(0, 1600, 0.5, zero);
  step(b, player(), 3);
  const shots = step(b, player(), 1.5);
  assert.ok(shots.length >= 3, `volley of ${shots.length}`);
  assert.equal(shots[0].dir, -1, 'fires toward player on the left');
  assert.equal(shots[0].height, BOSS.shotHeight);
}

// Phase 3 sweep is telegraphed: windup first, then a 7-pellet fan
{
  const b = new Boss(0, 1600, 0.5, zero);
  step(b, player(), 3);
  b.takeDamage(BOSS.maxHp * 0.8); // to phase 3
  step(b, player(), 1.5);
  let sawCharging = false; let sweep = null;
  for (let t = 0; t < 12 && !sweep; t += 0.02) {
    if (b.charging) sawCharging = true;
    const out = b.update(0.02, player());
    const fan = out.filter((s) => s.range === 1000);
    if (fan.length) sweep = fan;
  }
  assert.ok(sawCharging, 'telegraph shown before sweep');
  assert.equal(sweep.length, 7, '7-pellet sweep');
}

// Keeps a preferred distance: closes in when far, backs off when too close
{
  const far = new Boss(0, 3000, 0.5, zero);
  step(far, player(1000), 3); // intro
  const d0 = Math.abs(1000 - far.x);
  step(far, player(1000), 5);
  assert.ok(Math.abs(1000 - far.x) < d0, 'closes distance when far');
  step(far, player(1000), 25);
  assert.ok(Math.abs(1000 - far.x) <= BOSS.preferredDistance + 61, 'settles near preferred range');
}

// Depth: converges to the player's lane
{
  const b = new Boss(0, 1600, 0.2, zero);
  step(b, player(1000, 0.8), 8); // 2.5s intro, then about 5.5s of closing
  assert.ok(Math.abs(b.depth - 0.8) < 0.05, `depth converged: ${b.depth}`);
}

// Death: no more fire, death timer runs, damage after death is ignored
{
  const b = new Boss(0, 1600, 0.5, zero);
  step(b, player(), 3);
  b.takeDamage(BOSS.maxHp);
  assert.equal(b.dead, true);
  assert.equal(b.state, 'dead');
  assert.equal(step(b, player(), 1).length, 0);
  assert.ok(b.deathTimer < 1.2);
  assert.equal(b.takeDamage(10), false);
}

// Hit detection: boss hitbox is wider and taller than a regular enemy
{
  const b = new Boss(0, 1600, 0.5, zero);
  step(b, player(), 3);
  const { x, depth } = b;
  assert.equal(bulletHitsEnemy({ x: x + 20, depth, height: 180 }, b), true, 'wide, tall hit');
  assert.equal(bulletHitsEnemy({ x: x + 60, depth, height: 60 }, b), false, 'outside half-width');
  const e = new Enemy(0, 'basic', 1600, 0.5, zero);
  assert.equal(bulletHitsEnemy({ x: 1600, depth: 0.5, height: 180 }, e), false, 'regular enemy is shorter');
}

// Bullets pass through an invulnerable boss
{
  const b = new Boss(0, 1600, 0.5, zero);
  assert.equal(bulletHitsEnemy({ x: 1600, depth: 0.5, height: 60 }, b), false, 'no hit during intro');
}

console.log('boss.test.mjs: all assertions passed');
