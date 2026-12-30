// Copies the MediaPipe WebAssembly runtime into public/ so the game never loads it from a CDN.
// Runs automatically before `npm run build` (see the prebuild script).
import { copyFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'node_modules/@mediapipe/tasks-vision/wasm');
const dest = join(root, 'public/mediapipe/wasm');
const files = [
  'vision_wasm_internal.js', 'vision_wasm_internal.wasm',
  'vision_wasm_nosimd_internal.js', 'vision_wasm_nosimd_internal.wasm',
];

if (!existsSync(src)) {
  console.warn('copy-mediapipe: @mediapipe/tasks-vision is not installed; hand tracking will be unavailable.');
} else {
  mkdirSync(dest, { recursive: true });
  for (const f of files) copyFileSync(join(src, f), join(dest, f));
  console.log(`copy-mediapipe: copied ${files.length} runtime files to public/mediapipe/wasm`);
}
