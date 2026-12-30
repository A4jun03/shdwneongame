// Quality presets. Each one sets how much visual work the game does.
// Player toggles (particles, shadows) sit on top of these and always win.
//   sparkCount  : impact sparks per hit (doubled for big impacts)
//   casings     : whether spent shell casings are drawn
//   fog         : whether atmospheric fog layers are drawn
//   shake       : multiplier on screen shake strength
//   muzzleScale : multiplier on muzzle flash size
//   tracerAlpha : opacity of bullet tracers
export const PRESETS = {
  low:    { sparkCount: 2,  casings: false, fog: false, shake: 0.3, muzzleScale: 0.6, tracerAlpha: 0.6 },
  medium: { sparkCount: 5,  casings: true,  fog: true,  shake: 0.7, muzzleScale: 1.0, tracerAlpha: 0.85 },
  high:   { sparkCount: 10, casings: true,  fog: true,  shake: 1.0, muzzleScale: 1.3, tracerAlpha: 1.0 },
};

export const QUALITY_OPTIONS = ['auto', 'low', 'medium', 'high'];

// Thresholds for Auto. Measured frame rate decides, not device type.
const HIGH_FPS = 50;
const MEDIUM_FPS = 30;
const MIN_SAMPLES = 30;
const MIN_WINDOW_MS = 3000;

// frameMs: wall-clock gaps between game updates, in milliseconds.
// Returns 'low' | 'medium' | 'high', or null if there is not enough data yet.
export function decideAutoQuality(frameMs) {
  if (frameMs.length < MIN_SAMPLES) return null;
  const total = frameMs.reduce((a, b) => a + b, 0);
  if (total < MIN_WINDOW_MS) return null;
  const fps = frameMs.length / (total / 1000);
  if (fps >= HIGH_FPS) return 'high';
  if (fps >= MEDIUM_FPS) return 'medium';
  return 'low';
}
