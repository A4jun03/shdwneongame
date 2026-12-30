import assert from 'node:assert/strict';
import { clampVolume, loadAudio, saveAudio, AUDIO_KEY, DEFAULT_AUDIO } from '../src/audio/settings.js';
import { SHOT_SOUNDS } from '../src/audio/soundParams.js';
import { WEAPON_DEFS } from '../src/weapons/weaponDefs.js';

const mem = (initial = null) => {
  const m = new Map(initial ? [[AUDIO_KEY, initial]] : []);
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) };
};

// Volumes are clamped to 0..1 and bad values become 0
assert.equal(clampVolume(1.7), 1);
assert.equal(clampVolume(-0.2), 0);
assert.equal(clampVolume(NaN), 0);
assert.equal(clampVolume(0.42), 0.42);

// Defaults when nothing is saved
assert.deepEqual(loadAudio(mem()), DEFAULT_AUDIO);

// Save and load round-trip, with clamping on save
const s = mem();
saveAudio({ music: 2, sfx: 0.3 }, s);
assert.deepEqual(loadAudio(s), { music: 1, sfx: 0.3 });

// Corrupt or unavailable storage falls back to defaults without throwing
assert.deepEqual(loadAudio(mem('{bad json')), DEFAULT_AUDIO);
assert.deepEqual(loadAudio(null), DEFAULT_AUDIO);
assert.doesNotThrow(() => saveAudio({ music: 0.5, sfx: 0.5 }, null));

// Every weapon has a sound profile, so no weapon falls back silently
for (const id of Object.keys(WEAPON_DEFS)) {
  assert.ok(SHOT_SOUNDS[id], `sound profile for ${id}`);
  assert.ok(SHOT_SOUNDS[id].decay > 0 && SHOT_SOUNDS[id].peak <= 1);
}

console.log('audio.test.mjs: all assertions passed');
