// Downloads the MediaPipe Hand Landmarker model into public/models/ so the game serves it
// from its own origin. Never fails the build: if the download is impossible, hand tracking
// shows a clear message in the game and keyboard, mouse and touch keep working.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dest = join(root, 'public/models/hand_landmarker.task');
const URL_ = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

if (existsSync(dest)) {
  console.log('fetch-model: model already present');
} else {
  try {
    const res = await fetch(URL_, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
    console.log('fetch-model: downloaded hand_landmarker.task');
  } catch (e) {
    console.warn(`fetch-model: could not download the model (${e.message}). Webcam tracking will show a message until it is placed in public/models/.`);
  }
}
