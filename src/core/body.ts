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
  /** Down the picture, like the model's own points. */
  hipsY: number;
  shouldersX: number;
  /** Down the picture, like the model's own points. */
  shouldersY: number;
  /** Shoulders to hips: the ruler everything else is measured with. */
  torso: number;
  /** Null when a hand is out of the picture or hidden, which is fine. */
  leftWrist: { x: number; y: number } | null;
  rightWrist: { x: number; y: number } | null;
}

/** Whether a point is surely in the picture. The model also guesses at points outside it. */
export function isClear(point: Landmark, seen: GameData['tracking']['seen']): boolean {
  const inside = point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1;
  return inside && point.visibility >= seen.minVisibility;
}

/** Reads her body, or null unless both shoulders and both hips are clearly in the picture. */
export function readBody(frame: PoseFrame, seen: GameData['tracking']['seen']): Body | null {
  const points = frame.landmarks;
  if (!points) return null;
  const clear = (index: number): Landmark | null => {
    const point = points[index];
    return point && isClear(point, seen) ? point : null;
  };
  const leftShoulder = clear(POINT.leftShoulder);
  const rightShoulder = clear(POINT.rightShoulder);
  const leftHip = clear(POINT.leftHip);
  const rightHip = clear(POINT.rightHip);
  if (!leftShoulder || !rightShoulder || !leftHip || !rightHip) return null;

  const across = (a: Landmark, b: Landmark): number => (1 - (a.x + b.x) / 2) * frame.aspect;
  const hipsX = across(leftHip, rightHip);
  const shouldersX = across(leftShoulder, rightShoulder);
  const shouldersY = (leftShoulder.y + rightShoulder.y) / 2;
  const hipsY = (leftHip.y + rightHip.y) / 2;
  const torso = Math.hypot(hipsX - shouldersX, hipsY - shouldersY);
  if (torso <= 0) return null;
  const wrist = (index: number): Body['leftWrist'] => {
    const point = clear(index);
    return point && { x: across(point, point), y: point.y };
  };
  return {
    tS: frame.timeMs / 1000,
    aspect: frame.aspect,
    hipsX,
    hipsY,
    shouldersX,
    shouldersY,
    torso,
    leftWrist: wrist(POINT.leftWrist),
    rightWrist: wrist(POINT.rightWrist),
  };
}
