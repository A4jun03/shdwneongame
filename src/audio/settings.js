// Audio volume settings, saved to LocalStorage. Storage is injectable for tests.
export const AUDIO_KEY = 'shadowshooter.audio.v1';
export const DEFAULT_AUDIO = { music: 0.6, sfx: 0.8 };

export function clampVolume(v) {
  if (!Number.isFinite(v)) return 0;
  return Math.min(1, Math.max(0, v));
}

function defaultStorage() {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
}

export function loadAudio(storage = defaultStorage()) {
  try {
    const raw = storage?.getItem(AUDIO_KEY);
    const data = raw ? JSON.parse(raw) : null;
    if (data && typeof data === 'object') {
      return {
        music: clampVolume(data.music ?? DEFAULT_AUDIO.music),
        sfx: clampVolume(data.sfx ?? DEFAULT_AUDIO.sfx),
      };
    }
  } catch { /* corrupt: fall back to defaults */ }
  return { ...DEFAULT_AUDIO };
}

export function saveAudio(settings, storage = defaultStorage()) {
  try {
    storage?.setItem(AUDIO_KEY, JSON.stringify({
      music: clampVolume(settings.music),
      sfx: clampVolume(settings.sfx),
    }));
  } catch { /* quota or blocked: settings still apply for this session */ }
}
