import type { GameData } from '../data';
import type { Lane } from './lanes';
import { bonkZone, nextObstacle, type Obstacle } from './obstacles';

/** What the player is asking for this frame, whatever is reading her (a camera or the keyboard). */
export interface Controls {
  /** How hard she's swimming: 0 holds still, 1 is flat out. */
  swim: number;
  /** How bananas the fish goes: 0 to 1. */
  wild: number;
  lane: Lane;
  /** True for the one frame she jumps. */
  jump: boolean;
}

/** The whole game state: plain data, no rendering, so it's easy to test and replay. */
export interface GameState {
  /** Metres swum up the river. */
  distanceM: number;
  /** Below zero while it bounces or washes back. */
  speedMps: number;
  /** How bananas the fish is going, 0 to 1. */
  wild: number;
  /** The lane the fish is in, or sliding to. */
  lane: Lane;
  /** Where the fish is across the river: 0 is the middle, more is right. */
  xM: number;
  /** Jumping: how long until it's back in the water (s), and how fast it flies over a log. */
  airS: number;
  leapMps: number;
  /** Held up at a log, about to bonk, for this long (s). */
  heldS: number;
  /** The one thing in the way now. */
  obstacle: Obstacle;
  /** Obstacles left behind so far. */
  passed: number;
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
    wild: 0,
    lane: 0,
    xM: 0,
    airS: 0,
    leapMps: 0,
    heldS: 0,
    obstacle: nextObstacle(0, 0, data.obstacles.firstAheadM, data),
    passed: 0,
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

/** Whether the fish is up against the obstacle. Once its middle is past, it's got by. */
function touches(state: GameState, data: GameData): boolean {
  const { alongM, fromX, toX } = bonkZone(state.obstacle, data);
  const aheadM = state.obstacle.atM - state.distanceM;
  return aheadM > 0 && aheadM < alongM && state.xM > fromX && state.xM < toX;
}

/** How fast a jump from here has to fly to land past the log, or 0 if there's none near enough. */
function overLogMps(state: GameState, data: GameData): number {
  const aheadM = state.obstacle.atM - state.distanceM;
  if (state.obstacle.kind !== 'log' || aheadM <= 0 || aheadM > data.jump.reachM) return 0;
  const { alongM } = bonkZone(state.obstacle, data);
  return Math.max(state.speedMps, (aheadM + alongM) / data.jump.airS);
}

/** How high the fish is above the water in its jump. */
export function jumpHeightM(state: GameState, data: GameData): number {
  const share = state.airS / data.jump.airS;
  return 4 * share * (1 - share) * data.jump.highM;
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

  const { maxSpeedMps, wildSpeedMps, wildUpS, wildDownS, speedUpMps2, slowDownMps2 } = data.swim;
  const washing = state.washS > 0;
  const wildWanted = washing ? 0 : Math.min(Math.max(controls.wild, 0), 1);
  const wildS = wildWanted > state.wild ? wildUpS : wildDownS;
  next.wild = approach(state.wild, wildWanted, dt / wildS);
  const topMps = maxSpeedMps + (wildSpeedMps - maxSpeedMps) * next.wild;
  const wanted = washing ? -data.hearts.washMps : Math.min(Math.max(controls.swim, 0), 1) * topMps;
  const rate = wanted > state.speedMps ? speedUpMps2 : slowDownMps2;
  next.speedMps = approach(state.speedMps, wanted, rate * dt);

  if (controls.jump && state.airS === 0 && !washing) {
    next.airS = data.jump.airS;
    next.leapMps = overLogMps(state, data);
  } else {
    next.airS = Math.max(0, state.airS - dt);
  }
  if (next.airS === 0) next.leapMps = 0;
  if (next.leapMps > 0) next.speedMps = next.leapMps;
  // Landing from a leap, it swims on no faster than it could have.
  else if (state.leapMps > 0) next.speedMps = Math.min(next.speedMps, topMps);
  next.distanceM = state.distanceM + next.speedMps * dt;

  next.safeS = Math.max(0, state.safeS - dt);
  next.washS = Math.max(0, state.washS - dt);
  if (washing && next.washS === 0) next.hearts = data.hearts.count;

  // Obstacles are solid, hearts or no hearts. On its way back out, the fish has already bounced.
  const inTheWay = touches(next, data) && !(next.obstacle.kind === 'log' && next.airS > 0);
  // The camera sees her a beat late, so a log holds the fish a moment before it's a bonk. If she
  // has stopped swimming, it just waits there.
  const atLog = inTheWay && next.obstacle.kind === 'log';
  next.heldS = atLog && controls.swim > 0 ? state.heldS + dt : 0;
  if (atLog && next.speedMps >= 0 && next.heldS <= data.jump.lateS) {
    next.speedMps = 0;
    next.distanceM = state.distanceM;
  } else if (next.speedMps >= 0 && inTheWay) {
    next.speedMps = -data.obstacles.bounceMps;
    next.wild = 0;
    next.airS = 0;
    next.leapMps = 0;
    next.heldS = 0;
    if (next.safeS === 0) {
      next.hearts = Math.max(0, next.hearts - 1);
      next.safeS = data.hearts.safeS;
      if (next.hearts === 0) next.washS = data.hearts.washS;
    }
  }

  if (next.distanceM - next.obstacle.atM > data.obstacles.behindM) {
    next.passed++;
    const atM = next.distanceM + data.obstacles.nextAheadM;
    next.obstacle = nextObstacle(next.passed, next.lane, atM, data);
  }
  return next;
}
