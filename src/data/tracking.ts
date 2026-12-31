import type { GameDataInput } from './schema';

// Reading her body through the camera. Copied from RuneSweat, where the numbers were tuned on an
// adult. Lengths are in torsos (shoulders to hips), so they fit a small child too.

export const tracking = {
  camera: { widthPx: 1280, heightPx: 720 },
  model: {
    file: 'models/pose_landmarker_lite.task',
    runtime: 'wasm',
    // 30 looks a second: more only slows the drawing.
    minIntervalMs: 33,
    maxFailures: 10,
  },
  smoothing: { minCutoffHz: 1.5, beta: 0.3, slopeCutoffHz: 1 },
  torsoSettleS: 2,
  seen: { minVisibility: 0.5, graceMs: 600, frozenMs: 2000 },
  start: { stillS: 0.8, stillTorsos: 0.25, edgeTorsos: 0.7, forgetAfterS: 6 },
} satisfies GameDataInput['tracking'];
