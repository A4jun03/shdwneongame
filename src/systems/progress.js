import { LEVEL_ORDER } from '../levels/index.js';

// Campaign progress saved to LocalStorage. Storage is injectable so the logic
// can be tested in Node. Every access is wrapped: private browsing or a
// disabled storage must never crash the game.
export const SAVE_KEY = 'shadowshooter.progress.v1';

function defaultStorage() {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
}

export function loadProgress(storage = defaultStorage()) {
  try {
    const raw = storage?.getItem(SAVE_KEY);
    const data = raw ? JSON.parse(raw) : null;
    if (data && Array.isArray(data.completed)) {
      return { completed: data.completed.filter((id) => LEVEL_ORDER.includes(id)) };
    }
  } catch { /* corrupt or unavailable: start fresh */ }
  return { completed: [] };
}

// Levels unlock in order: the first level is always open, and each next level
// opens once every level before it is complete.
export function unlockedLevels(progress) {
  let beaten = 0;
  while (beaten < LEVEL_ORDER.length && progress.completed.includes(LEVEL_ORDER[beaten])) beaten++;
  return LEVEL_ORDER.slice(0, Math.min(beaten + 1, LEVEL_ORDER.length));
}

export function markComplete(levelId, storage = defaultStorage()) {
  const progress = loadProgress(storage);
  if (!progress.completed.includes(levelId)) progress.completed.push(levelId);
  try { storage?.setItem(SAVE_KEY, JSON.stringify(progress)); } catch { /* quota or blocked */ }
  return progress;
}
