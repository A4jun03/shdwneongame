import { QUALITY_OPTIONS } from './presets.js';

// Graphics settings, saved to LocalStorage. Storage is injectable for tests.
export const GFX_KEY = 'shadowshooter.graphics.v1';
export const DEFAULT_GFX = { quality: 'auto', particles: true, shadows: true, fullscreen: false };

function defaultStorage() {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
}

export function loadGraphics(storage = defaultStorage()) {
  try {
    const raw = storage?.getItem(GFX_KEY);
    const data = raw ? JSON.parse(raw) : null;
    if (data && typeof data === 'object') {
      return {
        quality: QUALITY_OPTIONS.includes(data.quality) ? data.quality : DEFAULT_GFX.quality,
        particles: typeof data.particles === 'boolean' ? data.particles : DEFAULT_GFX.particles,
        shadows: typeof data.shadows === 'boolean' ? data.shadows : DEFAULT_GFX.shadows,
        fullscreen: typeof data.fullscreen === 'boolean' ? data.fullscreen : DEFAULT_GFX.fullscreen,
      };
    }
  } catch { /* corrupt: use defaults */ }
  return { ...DEFAULT_GFX };
}

export function saveGraphics(g, storage = defaultStorage()) {
  try { storage?.setItem(GFX_KEY, JSON.stringify(g)); } catch { /* blocked: session only */ }
}

export function nextQuality(current) {
  const i = QUALITY_OPTIONS.indexOf(current);
  return QUALITY_OPTIONS[(i + 1) % QUALITY_OPTIONS.length];
}
