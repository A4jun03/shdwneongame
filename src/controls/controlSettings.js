// Control settings for webcam play, saved to LocalStorage. Storage is injectable for tests.
export const CONTROLS_KEY = 'shadowshooter.controls.v1';
export const DEFAULT_CONTROLS = { webcam: false, webcamPreview: true, sensitivity: 1 };
export const SENSITIVITIES = [0.75, 1, 1.25];

function defaultStorage() {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
}

export function loadControls(storage = defaultStorage()) {
  try {
    const raw = storage?.getItem(CONTROLS_KEY);
    const data = raw ? JSON.parse(raw) : null;
    if (data && typeof data === 'object') {
      return {
        webcam: typeof data.webcam === 'boolean' ? data.webcam : DEFAULT_CONTROLS.webcam,
        webcamPreview: typeof data.webcamPreview === 'boolean' ? data.webcamPreview : DEFAULT_CONTROLS.webcamPreview,
        sensitivity: SENSITIVITIES.includes(data.sensitivity) ? data.sensitivity : DEFAULT_CONTROLS.sensitivity,
      };
    }
  } catch { /* corrupt: defaults */ }
  return { ...DEFAULT_CONTROLS };
}

export function saveControls(c, storage = defaultStorage()) {
  try { storage?.setItem(CONTROLS_KEY, JSON.stringify(c)); } catch { /* blocked: session only */ }
}

export function nextSensitivity(current) {
  const i = SENSITIVITIES.indexOf(current);
  return SENSITIVITIES[(i + 1) % SENSITIVITIES.length];
}
