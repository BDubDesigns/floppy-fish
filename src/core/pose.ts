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
  leftShoulder: 11,
  rightShoulder: 12,
  leftWrist: 15,
  rightWrist: 16,
  leftHip: 23,
  rightHip: 24,
} as const;
