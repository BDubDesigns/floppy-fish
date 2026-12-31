import type { GameData } from '../data';

/** What the player is asking for this frame, whatever is reading her (a camera or the keyboard). */
export interface Controls {
  /** How hard she's swimming: 0 holds still, 1 is flat out. */
  swim: number;
}

/** The whole game state: plain data, no rendering, so it's easy to test and replay. */
export interface GameState {
  /** Metres swum up the river. */
  distanceM: number;
  speedMps: number;
  /** Time played (s). */
  elapsedS: number;
}

export function newGame(): GameState {
  return { distanceM: 0, speedMps: 0, elapsedS: 0 };
}

/** Moves `from` toward `to` by at most `by`, never past it. */
export function approach(from: number, to: number, by: number): number {
  return from < to ? Math.min(from + by, to) : Math.max(from - by, to);
}

/**
 * Advances the rules by one frame. The step is clamped so a long hitch can't jump the game.
 * Nothing here moves by itself: if she holds still, the river waits.
 */
export function step(state: GameState, controls: Controls, dtS: number, data: GameData): GameState {
  const dt = Math.min(Math.max(dtS, 0), data.timing.maxStepS);
  const { maxSpeedMps, speedUpMps2, slowDownMps2 } = data.swim;
  const wanted = Math.min(Math.max(controls.swim, 0), 1) * maxSpeedMps;
  const rate = wanted > state.speedMps ? speedUpMps2 : slowDownMps2;
  const speedMps = approach(state.speedMps, wanted, rate * dt);
  return {
    distanceM: state.distanceM + speedMps * dt,
    speedMps,
    elapsedS: state.elapsedS + dt,
  };
}
