import type { GameDataInput } from './schema';

/** The three lanes: in the river, and on the floor in front of the camera. */
export const lanes = {
  spacingM: 2.5,
  slidePerS: 7,
  leanDeg: 28,
  cameraFollow: 0.6,
  marks: { gapM: 5, radiusM: 0.1, colour: 0xfff3b0 },
  // One pillow to the next: about 45 cm for a five-year-old, 70 cm for a grown-up.
  stepTorsos: 1.4,
  // Past halfway, so a wiggle on the spot, or on the line, doesn't switch lanes.
  switchAt: 0.65,
} satisfies GameDataInput['lanes'];
