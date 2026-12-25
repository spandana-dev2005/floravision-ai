import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, '..');
const srcDir = path.join(webRoot, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const destDir = path.join(webRoot, 'public', 'wasm');

if (fs.existsSync(srcDir)) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const file of fs.readdirSync(srcDir)) {
    fs.copyFileSync(path.join(srcDir, file), path.join(destDir, file));
  }
  console.log(`[copy-wasm] Copied MediaPipe WASM runtime files to public/wasm`);
} else {
  console.warn('[copy-wasm] @mediapipe/tasks-vision/wasm not found — skipping');
}
