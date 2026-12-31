// Puts the pose model and its runtime in public/, so the game serves them itself and the camera
// never needs another site. Runs by itself before `npm run dev` and `npm run build`; the files are
// git-ignored (5.8 MB of model, 29 MB of runtime). MediaPipe is Apache 2.0.
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../../', import.meta.url);
const model = {
  url: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
  file: new URL('public/models/pose_landmarker_lite.task', root),
  sha256: '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a',
};
const tries = 4;

const matches = (bytes) => createHash('sha256').update(bytes).digest('hex') === model.sha256;

async function download() {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(model.url, { signal: AbortSignal.timeout(120_000) });
      if (!response.ok) throw new Error(`the server said ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (!matches(bytes)) throw new Error('the file is not the one we expect (sha256)');
      return bytes;
    } catch (error) {
      if (attempt === tries) throw new Error(`Couldn't download the pose model: ${error.message}`);
      await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt));
    }
  }
}

const have = await readFile(model.file).catch(() => null);
if (!have || !matches(have)) {
  console.log('Downloading the pose model (5.8 MB)…');
  await mkdir(new URL('.', model.file), { recursive: true });
  await writeFile(model.file, await download());
}
await cp(
  fileURLToPath(new URL('node_modules/@mediapipe/tasks-vision/wasm', root)),
  fileURLToPath(new URL('public/wasm', root)),
  { recursive: true },
);
