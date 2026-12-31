import type { Landmark, PoseFrame } from '../../src/core/pose';

/** Where a pretend player is, in picture heights and mirrored, as the rules see her. */
export interface Stance {
  hipsX: number;
  shouldersX?: number;
  torso?: number;
  visibility?: number;
  /** How far both hands are above where they hang. */
  handsUp?: number;
  /** How far all of her is off the floor. */
  up?: number;
}

/** A frame as the pose model would give it: 0 to 1 across the picture, not mirrored. */
export function personFrame(tS: number, stance: Stance, aspect = 16 / 9): PoseFrame {
  const { hipsX, shouldersX = hipsX, torso = 0.25, visibility = 0.9, handsUp = 0, up = 0 } = stance;
  const point = (x: number, y: number): Landmark => ({
    x: 1 - x / aspect,
    y: y - up,
    visibility,
  });
  const landmarks = Array.from({ length: 33 }, () => point(hipsX, 0.5));
  const half = torso * 0.35;
  // Her left is on the left of a mirror.
  landmarks[11] = point(shouldersX - half, 0.35);
  landmarks[12] = point(shouldersX + half, 0.35);
  landmarks[15] = point(shouldersX - half * 1.5, 0.35 + torso - handsUp);
  landmarks[16] = point(shouldersX + half * 1.5, 0.35 + torso - handsUp);
  landmarks[23] = point(hipsX - half * 0.7, 0.35 + torso);
  landmarks[24] = point(hipsX + half * 0.7, 0.35 + torso);
  return { timeMs: tS * 1000, aspect, landmarks };
}
