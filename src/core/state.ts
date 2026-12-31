import type { GameData } from '../data';
import type { Lane } from './lanes';

/** What the player is asking for this frame, whatever is reading her (a camera or the keyboard). */
export interface Controls {
  /** How hard she's swimming: 0 holds still, 1 is flat out. */
  swim: number;
  lane: Lane;
}

/** The whole game state: plain data, no rendering, so it's easy to test and replay. */
export interface GameState {
  /** Metres swum up the river. */
  distanceM: number;
  /** Below zero while it bounces or washes back. */
  speedMps: number;
  /** The lane the fish is in, or sliding to. */
  lane: Lane;
  /** Where the fish is across the river: 0 is the middle, more is right. */
  xM: number;
  /** The one rock: its lane, and how far up the river it is. */
  rock: { lane: Lane; atM: number };
  /** Rocks left behind so far. */
  rocksPassed: number;
  hearts: number;
  /** After a bonk, nothing costs a heart for this long (s). */
  safeS: number;
  /** Out of hearts: washing back for this long (s), and then they're all back. */
  washS: number;
  /** Time played (s). */
  elapsedS: number;
}

export function newGame(data: GameData): GameState {
  return {
    distanceM: 0,
    speedMps: 0,
    lane: 0,
    xM: 0,
    rock: { lane: data.rock.firstLane, atM: data.rock.firstAheadM },
    rocksPassed: 0,
    hearts: data.hearts.count,
    safeS: 0,
    washS: 0,
    elapsedS: 0,
  };
}

/** Moves `from` toward `to` by at most `by`, never past it. */
export function approach(from: number, to: number, by: number): number {
  return from < to ? Math.min(from + by, to) : Math.max(from - by, to);
}

/** How near the middles of the fish and the rock get before it's a bonk: both sizes, and a bit off. */
export function bonkReach(data: GameData): { alongM: number; acrossM: number } {
  const { radiusM, forgive } = data.rock;
  return {
    alongM: (radiusM + data.fish.lengthM / 2) * forgive,
    acrossM: (radiusM + data.fish.heightM / 2) * forgive,
  };
}

/** Whether the fish is up against the rock. Once its middle is past the rock's, it's got by. */
function touchesRock(state: GameState, data: GameData): boolean {
  const reach = bonkReach(data);
  const aheadM = state.rock.atM - state.distanceM;
  const asideM = Math.abs(state.rock.lane * data.lanes.spacingM - state.xM);
  return aheadM > 0 && aheadM < reach.alongM && asideM < reach.acrossM;
}

/**
 * Advances the rules by one frame. The step is clamped so a long hitch can't jump the game.
 * Nothing here comes at her: if she holds still, the river waits.
 */
export function step(state: GameState, controls: Controls, dtS: number, data: GameData): GameState {
  const dt = Math.min(Math.max(dtS, 0), data.timing.maxStepS);
  const next: GameState = { ...state, lane: controls.lane, elapsedS: state.elapsedS + dt };

  // Changing lanes works standing still too: she steps, the fish slides over.
  const laneX = controls.lane * data.lanes.spacingM;
  next.xM = laneX + (state.xM - laneX) * Math.exp(-data.lanes.slidePerS * dt);

  const { maxSpeedMps, speedUpMps2, slowDownMps2 } = data.swim;
  const washing = state.washS > 0;
  const wanted = washing
    ? -data.hearts.washMps
    : Math.min(Math.max(controls.swim, 0), 1) * maxSpeedMps;
  const rate = wanted > state.speedMps ? speedUpMps2 : slowDownMps2;
  next.speedMps = approach(state.speedMps, wanted, rate * dt);
  next.distanceM = state.distanceM + next.speedMps * dt;

  next.safeS = Math.max(0, state.safeS - dt);
  next.washS = Math.max(0, state.washS - dt);
  if (washing && next.washS === 0) next.hearts = data.hearts.count;

  // The rock is solid, hearts or no hearts. On its way back out, the fish has already bounced.
  if (next.speedMps >= 0 && touchesRock(next, data)) {
    next.speedMps = -data.rock.bounceMps;
    if (next.safeS === 0) {
      next.hearts = Math.max(0, next.hearts - 1);
      next.safeS = data.hearts.safeS;
      if (next.hearts === 0) next.washS = data.hearts.washS;
    }
  }

  if (next.distanceM - next.rock.atM > data.rock.behindM) {
    next.rock = { lane: next.lane, atM: next.distanceM + data.rock.nextAheadM };
    next.rocksPassed++;
  }
  return next;
}
