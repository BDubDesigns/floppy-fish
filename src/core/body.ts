import type { GameData } from '../data';
import { POINT, type Landmark, type PoseFrame } from './pose';

/**
 * Her body in one frame, measured in picture heights both ways and mirrored, so more x is more to
 * her right, as in a mirror. Only this file reads the model's points.
 */
export interface Body {
  tS: number;
  aspect: number;
  hipsX: number;
  shouldersX: number;
  /** Shoulders to hips: the ruler everything else is measured with. */
  torso: number;
}

/** Reads her body, or null unless both shoulders and both hips are clearly in the picture. */
export function readBody(frame: PoseFrame, seen: GameData['tracking']['seen']): Body | null {
  const points = frame.landmarks;
  if (!points) return null;
  const clear = (index: number): Landmark | null => {
    const point = points[index];
    if (!point || point.visibility < seen.minVisibility) return null;
    // The model also guesses at points outside the picture.
    return point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1 ? null : point;
  };
  const leftShoulder = clear(POINT.leftShoulder);
  const rightShoulder = clear(POINT.rightShoulder);
  const leftHip = clear(POINT.leftHip);
  const rightHip = clear(POINT.rightHip);
  if (!leftShoulder || !rightShoulder || !leftHip || !rightHip) return null;

  const across = (a: Landmark, b: Landmark): number => (1 - (a.x + b.x) / 2) * frame.aspect;
  const hipsX = across(leftHip, rightHip);
  const shouldersX = across(leftShoulder, rightShoulder);
  const down = (leftHip.y + rightHip.y - leftShoulder.y - rightShoulder.y) / 2;
  const torso = Math.hypot(hipsX - shouldersX, down);
  if (torso <= 0) return null;
  return { tS: frame.timeMs / 1000, aspect: frame.aspect, hipsX, shouldersX, torso };
}
