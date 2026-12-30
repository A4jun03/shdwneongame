import assert from 'node:assert/strict';
import { PRESETS, decideAutoQuality, QUALITY_OPTIONS } from '../src/graphics/presets.js';
import { loadGraphics, saveGraphics, nextQuality, GFX_KEY, DEFAULT_GFX } from '../src/graphics/settings.js';

const mem = (initial = null) => {
  const m = new Map(initial ? [[GFX_KEY, initial]] : []);
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) };
};
const frames = (n, ms) => Array(n).fill(ms);

// Presets get heavier from low to high
assert.ok(PRESETS.low.sparkCount < PRESETS.medium.sparkCount && PRESETS.medium.sparkCount < PRESETS.high.sparkCount);
assert.ok(PRESETS.low.shake < PRESETS.high.shake);
assert.equal(PRESETS.low.fog, false, 'low turns fog off');
assert.equal(PRESETS.low.casings, false, 'low turns casings off');

// Auto: needs enough samples and a long enough window first
assert.equal(decideAutoQuality(frames(10, 16)), null, 'too few samples');
assert.equal(decideAutoQuality(frames(40, 16)), null, '40 samples but only 0.64 s');

// Auto: measured frame rate decides
assert.equal(decideAutoQuality(frames(200, 16)), 'high', '~60 fps over 3.2 s is high');
assert.equal(decideAutoQuality(frames(100, 33)), 'medium', '~30 fps over 3.3 s is medium');
assert.equal(decideAutoQuality(frames(60, 100)), 'low', '~10 fps over 6 s is low');
assert.equal(decideAutoQuality(frames(160, 20)), 'high', '50 fps boundary counts as high');

// Settings: defaults, save and load, and sanitising of bad values
assert.deepEqual(loadGraphics(mem()), DEFAULT_GFX);
const s = mem();
saveGraphics({ quality: 'low', particles: false, shadows: true, fullscreen: true }, s);
assert.deepEqual(loadGraphics(s), { quality: 'low', particles: false, shadows: true, fullscreen: true });
assert.deepEqual(loadGraphics(mem('{"quality":"ultra","particles":"yes"}')), DEFAULT_GFX, 'bad values reset');
assert.deepEqual(loadGraphics(mem('{broken')), DEFAULT_GFX);
assert.deepEqual(loadGraphics(null), DEFAULT_GFX);

// Quality cycles through all options and wraps around
let q = 'auto'; const seen = [];
for (let i = 0; i < QUALITY_OPTIONS.length; i++) { seen.push(q); q = nextQuality(q); }
assert.deepEqual(seen, QUALITY_OPTIONS);
assert.equal(q, 'auto', 'wraps back to auto');

console.log('graphics.test.mjs: all assertions passed');
