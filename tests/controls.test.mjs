import assert from 'node:assert/strict';
import { loadControls, saveControls, nextSensitivity, CONTROLS_KEY, DEFAULT_CONTROLS, SENSITIVITIES } from '../src/controls/controlSettings.js';

const mem = (initial = null) => {
  const m = new Map(initial ? [[CONTROLS_KEY, initial]] : []);
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) };
};

// Defaults: webcam off, preview on, normal sensitivity
assert.deepEqual(loadControls(mem()), DEFAULT_CONTROLS);
assert.equal(DEFAULT_CONTROLS.webcam, false, 'webcam is opt-in');

// Save and load round-trip
const s = mem();
saveControls({ webcam: true, webcamPreview: false, sensitivity: 1.25 }, s);
assert.deepEqual(loadControls(s), { webcam: true, webcamPreview: false, sensitivity: 1.25 });

// Bad values are replaced with defaults
assert.deepEqual(loadControls(mem('{"webcam":"yes","sensitivity":9}')), DEFAULT_CONTROLS);
assert.deepEqual(loadControls(mem('{broken')), DEFAULT_CONTROLS);
assert.deepEqual(loadControls(null), DEFAULT_CONTROLS);

// Sensitivity cycles through its options and wraps
let v = SENSITIVITIES[0]; const seen = [];
for (let i = 0; i < SENSITIVITIES.length; i++) { seen.push(v); v = nextSensitivity(v); }
assert.deepEqual(seen, SENSITIVITIES);
assert.equal(v, SENSITIVITIES[0]);

console.log('controls.test.mjs: all assertions passed');
