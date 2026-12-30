import assert from 'node:assert/strict';
import { resolvePlayerX, bulletBlocked } from '../src/systems/obstacles.js';
import { loadProgress, unlockedLevels, markComplete, SAVE_KEY } from '../src/systems/progress.js';
import { LEVELS, LEVEL_ORDER } from '../src/levels/index.js';

const memStorage = (initial = null) => {
  const m = new Map(initial ? [[SAVE_KEY, initial]] : []);
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) };
};

// Player is blocked by an obstacle from the left and from the right
{
  const ob = [{ x: 500, halfWidth: 40, depth: 0.5, height: 100 }];
  const p = { depth: 0.5, altitude: 0 };
  assert.equal(resolvePlayerX(400, 470, p, ob), 500 - 40 - 22, 'stops at left edge');
  assert.equal(resolvePlayerX(600, 530, p, ob), 500 + 40 + 22, 'stops at right edge');
  assert.equal(resolvePlayerX(400, 430, p, ob), 430, 'free movement away from obstacle');
}

// Jumping over an obstacle clears it
{
  const ob = [{ x: 500, halfWidth: 40, depth: 0.5, height: 100 }];
  assert.equal(resolvePlayerX(400, 500, { depth: 0.5, altitude: 120 }, ob), 500, 'clears when airborne');
}

// Other depth lanes are not blocked
{
  const ob = [{ x: 500, halfWidth: 40, depth: 0.5, height: 100 }];
  assert.equal(resolvePlayerX(400, 500, { depth: 0.9, altitude: 0 }, ob), 500, 'different lane passes');
}

// Bullets stop at an obstacle in the same lane and below its height
{
  const ob = [{ x: 500, halfWidth: 40, depth: 0.5, height: 100 }];
  assert.equal(bulletBlocked({ x: 505, depth: 0.5, height: 60 }, ob), true);
  assert.equal(bulletBlocked({ x: 505, depth: 0.5, height: 150 }, ob), false, 'flies over');
  assert.equal(bulletBlocked({ x: 505, depth: 0.9, height: 60 }, ob), false, 'other lane');
  assert.equal(bulletBlocked({ x: 700, depth: 0.5, height: 60 }, ob), false, 'beyond obstacle');
}

// Progress: first level open, later levels locked until the previous is complete
{
  const none = { completed: [] };
  assert.deepEqual(unlockedLevels(none), ['level1']);
  assert.deepEqual(unlockedLevels({ completed: ['level1'] }), ['level1', 'level2']);
  assert.deepEqual(unlockedLevels({ completed: ['level2'] }), ['level1'], 'cannot skip ahead');
}

// Progress: marking complete persists and is idempotent
{
  const s = memStorage();
  markComplete('level1', s);
  markComplete('level1', s);
  assert.deepEqual(loadProgress(s).completed, ['level1']);
}

// Progress: corrupt or unavailable storage falls back to a fresh save
{
  assert.deepEqual(loadProgress(memStorage('{not json')).completed, []);
  assert.deepEqual(loadProgress(null).completed, []);
  assert.deepEqual(loadProgress(memStorage('{"completed":["level1","bogus"]}')).completed, ['level1'], 'drops unknown ids');
}

// Every level is valid: known enemy types, obstacles and spawns inside the world and lanes
{
  const types = new Set(['basic', 'fast', 'heavy', 'sniper', 'boss']);
  for (const id of LEVEL_ORDER) {
    const lvl = LEVELS[id];
    assert.ok(lvl, `level ${id} exists`);
    assert.ok(lvl.name && lvl.theme, `${id} has name and theme`);
    for (const s of lvl.spawns) {
      assert.ok(types.has(s.type), `${id} spawn type ${s.type}`);
      assert.ok(s.x > 40 && s.x < 3960, `${id} spawn x in world`);
      assert.ok(s.depth >= 0 && s.depth <= 1, `${id} spawn depth in range`);
    }
    for (const o of lvl.obstacles) {
      assert.ok(o.x > 40 && o.x < 3960 && o.height > 0 && o.halfWidth > 0, `${id} obstacle sane`);
    }
  }
  assert.equal(LEVEL_ORDER.at(-1), 'final', 'boss level is last');
}

console.log('campaign.test.mjs: all assertions passed');
