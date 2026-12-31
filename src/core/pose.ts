/**
 * What the pose model gives us, from RuneSweat. Our own types, so the rules and their tests need no
 * MediaPipe. Points run 0 to 1 across the picture, from its top left, not mirrored.
 */
export interface Landmark {
  x: number;
  y: number;
  /** The model's own 0 to 1: how sure it is that it sees this point. */
  visibility: number;
}

/** One look at one camera picture. */
export interface PoseFrame {
  timeMs: number;
  /** The picture's width over its height. */
  aspect: number;
  /** The model's 33 points in its own order, or null when it sees nobody. */
  landmarks: readonly Landmark[] | null;
}

/** The points we use, by their place in the model's list. */
export const POINT = {
  nose: 0,
  leftShoulder: 11,
  rightShoulder: 12,
  leftElbow: 13,
  rightElbow: 14,
  leftWrist: 15,
  rightWrist: 16,
  leftHip: 23,
  rightHip: 24,
  leftKnee: 25,
  rightKnee: 26,
  leftAnkle: 27,
  rightAnkle: 28,
} as const;

/** The lines of a stick figure, from RuneSweat's skeleton. */
export const BONES: readonly (readonly [number, number])[] = [
  [POINT.leftShoulder, POINT.rightShoulder],
  [POINT.leftShoulder, POINT.leftElbow],
  [POINT.leftElbow, POINT.leftWrist],
  [POINT.rightShoulder, POINT.rightElbow],
  [POINT.rightElbow, POINT.rightWrist],
  [POINT.leftShoulder, POINT.leftHip],
  [POINT.rightShoulder, POINT.rightHip],
  [POINT.leftHip, POINT.rightHip],
  [POINT.leftHip, POINT.leftKnee],
  [POINT.leftKnee, POINT.leftAnkle],
  [POINT.rightHip, POINT.rightKnee],
  [POINT.rightKnee, POINT.rightAnkle],
];
